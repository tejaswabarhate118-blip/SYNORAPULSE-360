const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp();
}

const ALLOWED_DEPARTMENTS = new Set([
  'Computer Science and Engineering (CSE)',
  'Information Technology (IT)',
  'Artificial Intelligence and Machine Learning (AI & ML)',
  'Artificial Intelligence and Data Science (AI & DS)',
  'Electronics and Telecommunication Engineering (ENTC)',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Temporary password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Temporary password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Temporary password must include at least one lowercase letter.';
  }
  if (!/\d/.test(password)) {
    return 'Temporary password must include at least one number.';
  }
  return '';
}

/**
 * Callable Cloud Function: createTeacherAccount
 * Only allows authenticated users whose Firestore profile users/{uid}.role === "admin".
 */
exports.createTeacherAccount = onCall(async (request) => {
  // 1. Require authentication
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError(
      'unauthenticated',
      'Authentication required. Please sign in as an administrator.'
    );
  }

  const callerUid = request.auth.uid;
  const db = admin.firestore();

  // 2. Verify caller is an admin in Firestore
  const callerSnap = await db.collection('users').doc(callerUid).get();
  const callerData = callerSnap.exists ? callerSnap.data() : null;
  if (!callerData || callerData.role !== 'admin') {
    throw new HttpsError(
      'permission-denied',
      'Unauthorized access. Only administrators can create teacher accounts.'
    );
  }

  // 3. Validate input payload
  const data = request.data || {};
  const name = String(data.name || '').trim();
  const email = String(data.email || '').trim().toLowerCase();
  const password = String(data.temporary_password || data.temporaryPassword || '');
  const department = String(data.department || '').trim();
  const designation = String(data.designation || '').trim();
  const employeeId = String(data.employee_id || data.employeeId || '').trim();
  const phone = String(data.phone || '').trim();

  if (name.length < 2) {
    throw new HttpsError('invalid-argument', 'Teacher full name is required.');
  }
  if (!EMAIL_REGEX.test(email)) {
    throw new HttpsError('invalid-argument', 'Please enter a valid email address.');
  }
  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    throw new HttpsError('invalid-argument', passwordError);
  }
  if (!ALLOWED_DEPARTMENTS.has(department)) {
    throw new HttpsError('invalid-argument', 'Please select a valid department/branch.');
  }
  if (designation.length < 2) {
    throw new HttpsError('invalid-argument', 'Designation is required.');
  }
  if (employeeId.length < 2) {
    throw new HttpsError('invalid-argument', 'Employee ID is required.');
  }

  // 4. Create Firebase Auth user using Admin SDK (never affects caller's session)
  let newUser;
  try {
    newUser = await admin.auth().createUser({
      email,
      password,
      displayName: name,
      disabled: false,
    });
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/email-already-exists') {
      throw new HttpsError(
        'already-exists',
        'An account with this email address already exists.'
      );
    }
    if (code === 'auth/invalid-email') {
      throw new HttpsError('invalid-argument', 'Please enter a valid email address.');
    }
    if (code === 'auth/invalid-password' || code === 'auth/weak-password') {
      throw new HttpsError(
        'invalid-argument',
        'Temporary password is too weak. Use at least 8 characters with uppercase, lowercase, and a number.'
      );
    }
    throw new HttpsError(
      'internal',
      'Could not create the teacher account. Please try again.'
    );
  }

  // 5. Create Firestore profile at users/{newTeacherUid} (never store plain-text password)
  const createdAt = new Date().toISOString();
  const profile = {
    name,
    email,
    role: 'teacher',
    department,
    designation,
    employeeId,
    phone,
    status: 'Active',
    mustChangePassword: true,
    createdAt,
    createdBy: callerUid,
  };

  try {
    await db.collection('users').doc(newUser.uid).set(profile, { merge: true });
  } catch (err) {
    // Roll back Auth user if Firestore profile write fails
    await admin.auth().deleteUser(newUser.uid).catch(() => {});
    throw new HttpsError(
      'internal',
      'Could not save the teacher profile. Please try again.'
    );
  }

  return {
    uid: newUser.uid,
    ...profile,
  };
});
