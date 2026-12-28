import { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile as firebaseUpdateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import { SAMPLE_USERS } from '../data/seedData';

const AuthContext = createContext(null);
const DEMO_SESSION_KEY = 'synorapulse_demo_session_v1';

function resolveRole(rawRole) {
  if (rawRole === 'admin') return 'admin';
  if (rawRole === 'teacher') return 'teacher';
  return 'student';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (isFirebaseConfigured && auth && db) {
      const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
        if (!fbUser) {
          setUser(null);
          setLoading(false);
          return;
        }
        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const snap = await getDoc(userDocRef);
          if (snap.exists()) {
            const data = snap.data();
            setUser({
              uid: fbUser.uid,
              email: fbUser.email,
              name: data.name || fbUser.displayName || fbUser.email,
              role: resolveRole(data.role),
              department: data.department || '',
              division: data.division || '',
              year: data.year || '',
              rollNumber: data.rollNumber || '',
              mobileNumber: data.mobileNumber || '',
              engineeringYear: data.engineeringYear || '',
              semester: data.semester || '',
              subjects: Array.isArray(data.subjects) ? data.subjects : [],
              designation: data.designation || '',
              employeeId: data.employeeId || '',
              accountStatus: data.accountStatus || 'active',
              suspensionReason: data.suspensionReason || '',
              suspensionStartDate: data.suspensionStartDate || '',
              suspensionEndDate: data.suspensionEndDate || '',
              suspensionAdminRemark: data.suspensionAdminRemark || '',
              suspendedAt: data.suspendedAt || '',
              suspendedBy: data.suspendedBy || '',
              suspensionHistory: Array.isArray(data.suspensionHistory) ? data.suspensionHistory : [],
              isDemo: false,
            });
          } else {
            // Default safely to student role if profile doc is missing
            const fallbackProfile = {
              name: fbUser.displayName || fbUser.email.split('@')[0],
              email: fbUser.email,
              role: 'student',
              department: 'General',
              year: '',
              rollNumber: '',
              createdAt: new Date().toISOString(),
            };
            await setDoc(userDocRef, fallbackProfile);
            setUser({ uid: fbUser.uid, ...fallbackProfile, isDemo: false });
          }
        } catch {
          setAuthError('Failed to verify user profile and role permissions.');
          setUser(null);
        } finally {
          setLoading(false);
        }
      });
      return unsubscribe;
    }

    // Demo/Local mode session restoration when Firebase env vars are not set
    try {
      const saved = localStorage.getItem(DEMO_SESSION_KEY);
      if (saved) {
        setUser(JSON.parse(saved));
      }
    } catch {
      localStorage.removeItem(DEMO_SESSION_KEY);
    }
    setLoading(false);
    return undefined;
  }, []);

  async function login(email, password) {
    setAuthError('');
    const normalizedEmail = email.trim().toLowerCase();

    if (isFirebaseConfigured && auth && db) {
      const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      const data = snap.exists() ? snap.data() : {};
      const profile = {
        uid: cred.user.uid,
        email: cred.user.email,
        name: data.name || cred.user.displayName || cred.user.email,
        role: resolveRole(data.role),
        department: data.department || '',
        division: data.division || '',
        year: data.year || '',
        rollNumber: data.rollNumber || '',
        mobileNumber: data.mobileNumber || '',
        engineeringYear: data.engineeringYear || '',
        semester: data.semester || '',
        subjects: Array.isArray(data.subjects) ? data.subjects : [],
        designation: data.designation || '',
        employeeId: data.employeeId || '',
        accountStatus: data.accountStatus || 'active',
        suspensionReason: data.suspensionReason || '',
        suspensionStartDate: data.suspensionStartDate || '',
        suspensionEndDate: data.suspensionEndDate || '',
        suspensionAdminRemark: data.suspensionAdminRemark || '',
        suspendedAt: data.suspendedAt || '',
        suspendedBy: data.suspendedBy || '',
        suspensionHistory: Array.isArray(data.suspensionHistory) ? data.suspensionHistory : [],
        isDemo: false,
      };
      setUser(profile);
      return profile;
    }

    // Demo mode authentication against sample profiles (never claims to be Firebase Auth)
    const match = SAMPLE_USERS.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!match) {
      throw new Error(
        'Demo mode account not found. Use student@campus.edu or admin@campus.edu (any password 6+ chars), or configure Firebase.'
      );
    }
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const demoUser = { ...match, isDemo: true };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
    return demoUser;
  }

  async function signupStudent({
    name,
    email,
    mobileNumber,
    password,
    department,
    division,
    year,
    rollNumber,
  }) {
    setAuthError('');
    const normalizedEmail = email.trim().toLowerCase();
    const cleanedMobile = String(mobileNumber || '').trim();

    const yrLower = String(year || '').toLowerCase();
    let engineeringYear = 'First Year';
    let semester = 'Semester I';
    if (yrLower.includes('2nd')) {
      engineeringYear = 'Second Year';
      semester = 'Semester III';
    } else if (yrLower.includes('3rd')) {
      engineeringYear = 'Third Year';
      semester = 'Semester V';
    } else if (yrLower.includes('4th')) {
      engineeringYear = 'Final Year';
      semester = 'Semester VII';
    }

    if (isFirebaseConfigured && auth && db) {
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      await firebaseUpdateProfile(cred.user, { displayName: name.trim() });
      const profileData = {
        name: name.trim(),
        email: normalizedEmail,
        role: 'student', // Self-registration is strictly student; admins are promoted in Firestore
        department: department.trim(),
        division: (division || '').trim(),
        year: year.trim(),
        engineeringYear,
        semester,
        rollNumber: rollNumber.trim(),
        mobileNumber: cleanedMobile,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', cred.user.uid), profileData);
      const userObj = { uid: cred.user.uid, ...profileData, isDemo: false };
      setUser(userObj);
      return userObj;
    }

    const demoUser = {
      uid: `demo-student-${Date.now()}`,
      name: name.trim(),
      email: normalizedEmail,
      role: 'student',
      department: department.trim(),
      division: (division || '').trim(),
      year: year.trim(),
      engineeringYear,
      semester,
      rollNumber: rollNumber.trim(),
      mobileNumber: cleanedMobile,
      isDemo: true,
    };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
    return demoUser;
  }

  async function updateUserProfile(updates) {
    if (!user) throw new Error('You must be signed in to update your profile.');
    const safeUpdates = {
      name: updates.name.trim(),
      department: updates.department.trim(),
      division: (updates.division || '').trim(),
      year: updates.year.trim(),
      rollNumber: updates.rollNumber.trim(),
    };
    if (updates.mobileNumber !== undefined) {
      safeUpdates.mobileNumber = String(updates.mobileNumber || '').trim();
    }
    if (isFirebaseConfigured && db && !user.isDemo) {
      await updateDoc(doc(db, 'users', user.uid), safeUpdates);
    }
    const next = { ...user, ...safeUpdates };
    setUser(next);
    if (user.isDemo) {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(next));
    }
    return next;
  }

  async function resetPassword(email) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        'Password reset is unavailable because email authentication is not configured.'
      );
    }
    try {
      await sendPasswordResetEmail(auth, normalizedEmail);
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      }
      if (code === 'auth/user-not-found') {
        throw new Error('No account found with this email address.');
      }
      if (code === 'auth/network-request-failed') {
        throw new Error('Network error. Please check your internet connection and try again.');
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Too many reset requests. Please wait a moment and try again.');
      }
      throw new Error(err?.message || 'Unable to send reset link. Please try again.');
    }
  }

  async function logout() {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    localStorage.removeItem(DEMO_SESSION_KEY);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        isFirebaseConfigured,
        isAdmin: user?.role === 'admin',
        isTeacher: user?.role === 'teacher',
        login,
        signupStudent,
        resetPassword,
        updateUserProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
