import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';

const UPLOAD_API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_ANALYZER_API_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '');

function getUploadCandidateUrls() {
  const candidates = [UPLOAD_API_BASE];
  if (UPLOAD_API_BASE.includes('localhost')) {
    candidates.push(UPLOAD_API_BASE.replace('localhost', '127.0.0.1'));
  } else if (UPLOAD_API_BASE.includes('127.0.0.1')) {
    candidates.push(UPLOAD_API_BASE.replace('127.0.0.1', 'localhost'));
  }
  return Array.from(new Set(candidates));
}
import {
  SEED_NOTICES,
  SEED_EVENTS,
  SEED_REGISTRATIONS,
  SEED_LOST_FOUND,
} from '../data/seedData';

const STORAGE_KEYS = {
  notices: 'synorapulse_notices_v1',
  events: 'synorapulse_events_v1',
  registrations: 'synorapulse_registrations_v1',
  lostFoundReports: 'synorapulse_lostfound_v1',
  leaveApplications: 'synorapulse_leave_applications_v1',
  teacherLeaveApplications: 'synorapulse_teacher_leave_v1',
  studentMarks: 'synorapulse_student_marks_v1',
  subjectNotices: 'synorapulse_subject_notices_v1',
};

function readLocal(key, seed = []) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(seed));
      return structuredClone(seed);
    }
    return JSON.parse(raw);
  } catch {
    return structuredClone(seed);
  }
}

function writeLocal(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ---------- File Upload Helper (Cloudinary via FastAPI backend) ----------
export async function uploadFile(file, pathPrefix = 'uploads', onProgress) {
  if (!file) return { url: '', name: '' };

  if (isFirebaseConfigured && auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    const candidates = getUploadCandidateUrls();
    let lastError = null;

    for (const base of candidates) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', pathPrefix);

      try {
        // eslint-disable-next-line no-await-in-loop
        return await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `${base}/api/uploads`);
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && typeof onProgress === 'function') {
              onProgress(Math.round((event.loaded / event.total) * 100));
            }
          };

          xhr.onload = () => {
            let payload = {};
            try {
              payload = JSON.parse(xhr.responseText || '{}');
            } catch {
              // keep empty
            }
            if (xhr.status >= 200 && xhr.status < 300 && payload.secure_url) {
              resolve({
                url: payload.secure_url,
                name: payload.filename || file.name,
                publicId: payload.public_id || '',
                fileType: payload.file_type || '',
                fileSize: payload.file_size || file.size,
              });
            } else {
              const err = new Error(
                typeof payload?.detail === 'string'
                  ? payload.detail
                  : 'File upload failed. Please try again.'
              );
              err.isHttpError = true;
              reject(err);
            }
          };

          xhr.onerror = () => {
            const err = new Error(
              `Unable to reach the upload server at ${base}. Please make sure the FastAPI backend is running.`
            );
            err.isNetworkError = true;
            reject(err);
          };

          xhr.send(formData);
        });
      } catch (err) {
        lastError = err;
        if (err?.isNetworkError) continue;
        throw err;
      }
    }

    throw lastError || new Error('Unable to reach the upload server.');
  }

  // Demo/local fallback when Firebase Auth is not configured
  if (file.type.startsWith('image/') && file.size <= 1.5 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof onProgress === 'function') onProgress(100);
        resolve({ url: String(reader.result), name: file.name, isLocalPreview: true });
      };
      reader.onerror = () => reject(new Error('Could not read selected file.'));
      reader.readAsDataURL(file);
    });
  }

  return { url: '', name: file.name, isLocalPreview: true };
}

// ---------- Notices ----------
export async function getNotices() {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'notices'), orderBy('date', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  const items = readLocal(STORAGE_KEYS.notices, SEED_NOTICES);
  return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export async function getNoticeById(id) {
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'notices', id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  }
  const items = readLocal(STORAGE_KEYS.notices, SEED_NOTICES);
  return items.find((item) => item.id === id) || null;
}

export async function createNotice(payload) {
  const record = {
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: payload.category,
    date: payload.date,
    attachmentName: payload.attachmentName || '',
    attachmentUrl: payload.attachmentUrl || '',
    postedBy: payload.postedBy || 'Administration',
    createdAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured && db) {
    const refDoc = await addDoc(collection(db, 'notices'), record);
    return { id: refDoc.id, ...record };
  }
  const items = readLocal(STORAGE_KEYS.notices, SEED_NOTICES);
  const created = { id: makeId('notice'), ...record, isLocalDemo: true };
  writeLocal(STORAGE_KEYS.notices, [created, ...items]);
  return created;
}

export async function updateNotice(id, payload) {
  const updates = {
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: payload.category,
    date: payload.date,
    attachmentName: payload.attachmentName || '',
    attachmentUrl: payload.attachmentUrl || '',
    updatedAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'notices', id), updates);
    return { id, ...updates };
  }
  const items = readLocal(STORAGE_KEYS.notices, SEED_NOTICES);
  const updated = items.map((n) => (n.id === id ? { ...n, ...updates } : n));
  writeLocal(STORAGE_KEYS.notices, updated);
  return updated.find((n) => n.id === id);
}

export async function deleteNotice(id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'notices', id));
    return;
  }
  const items = readLocal(STORAGE_KEYS.notices, SEED_NOTICES);
  writeLocal(
    STORAGE_KEYS.notices,
    items.filter((n) => n.id !== id)
  );
}

// ---------- Events ----------
export async function getEvents() {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'events'), orderBy('date', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  const items = readLocal(STORAGE_KEYS.events, SEED_EVENTS);
  return items.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
}

export async function getEventById(id) {
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'events', id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  }
  const items = readLocal(STORAGE_KEYS.events, SEED_EVENTS);
  return items.find((item) => item.id === id) || null;
}

export async function createEvent(payload) {
  const record = {
    name: payload.name.trim(),
    description: payload.description.trim(),
    date: payload.date,
    time: payload.time,
    venue: payload.venue.trim(),
    organiser: payload.organiser.trim(),
    registrationDeadline: payload.registrationDeadline,
    maxParticipants: Number(payload.maxParticipants) || 50,
    category: payload.category || 'Campus',
    posterUrl: payload.posterUrl || '',
    createdBy: payload.createdBy || '',
    createdByName: payload.createdByName || '',
    createdByRole: payload.createdByRole || '',
    createdAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured && db) {
    const refDoc = await addDoc(collection(db, 'events'), record);
    return { id: refDoc.id, ...record };
  }
  const items = readLocal(STORAGE_KEYS.events, SEED_EVENTS);
  const created = { id: makeId('event'), ...record, isLocalDemo: true };
  writeLocal(STORAGE_KEYS.events, [created, ...items]);
  return created;
}

export async function updateEvent(id, payload) {
  const updates = {
    name: payload.name.trim(),
    description: payload.description.trim(),
    date: payload.date,
    time: payload.time,
    venue: payload.venue.trim(),
    organiser: payload.organiser.trim(),
    registrationDeadline: payload.registrationDeadline,
    maxParticipants: Number(payload.maxParticipants) || 50,
    category: payload.category || 'Campus',
    posterUrl: payload.posterUrl || '',
    updatedAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'events', id), updates);
    return { id, ...updates };
  }
  const items = readLocal(STORAGE_KEYS.events, SEED_EVENTS);
  const updated = items.map((e) => (e.id === id ? { ...e, ...updates } : e));
  writeLocal(STORAGE_KEYS.events, updated);
  return updated.find((e) => e.id === id);
}

export async function deleteEvent(id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'events', id));
    return;
  }
  const items = readLocal(STORAGE_KEYS.events, SEED_EVENTS);
  writeLocal(
    STORAGE_KEYS.events,
    items.filter((e) => e.id !== id)
  );
}

// ---------- Event Registrations (duplicate prevented via deterministic ID) ----------
export async function getRegistrations({ eventId, userId } = {}) {
  if (isFirebaseConfigured && db) {
    const constraints = [];
    if (eventId) constraints.push(where('eventId', '==', eventId));
    if (userId) constraints.push(where('userId', '==', userId));
    const q = constraints.length
      ? query(collection(db, 'registrations'), ...constraints)
      : collection(db, 'registrations');
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  let items = readLocal(STORAGE_KEYS.registrations, SEED_REGISTRATIONS);
  if (eventId) items = items.filter((r) => r.eventId === eventId);
  if (userId) items = items.filter((r) => r.userId === userId);
  return items.sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || ''));
}

export async function registerForEvent({ event, user }) {
  const regId = `${event.id}_${user.uid}`;

  if (isFirebaseConfigured && db) {
    const regRef = doc(db, 'registrations', regId);
    const existing = await getDoc(regRef);
    if (existing.exists()) {
      throw new Error('You are already registered for this event.');
    }
    const allForEvent = await getRegistrations({ eventId: event.id });
    if (event.maxParticipants && allForEvent.length >= Number(event.maxParticipants)) {
      throw new Error('This event has reached maximum participant capacity.');
    }
    const record = {
      eventId: event.id,
      eventName: event.name,
      eventDate: event.date,
      userId: user.uid,
      studentName: user.name || user.email,
      studentEmail: user.email,
      rollNumber: user.rollNumber || '',
      department: user.department || '',
      registeredAt: new Date().toISOString(),
    };
    await setDoc(regRef, record);
    return { id: regId, ...record };
  }

  const items = readLocal(STORAGE_KEYS.registrations, SEED_REGISTRATIONS);
  if (items.some((r) => r.id === regId)) {
    throw new Error('You are already registered for this event.');
  }
  const count = items.filter((r) => r.eventId === event.id).length;
  if (event.maxParticipants && count >= Number(event.maxParticipants)) {
    throw new Error('This event has reached maximum participant capacity.');
  }
  const record = {
    id: regId,
    eventId: event.id,
    eventName: event.name,
    eventDate: event.date,
    userId: user.uid,
    studentName: user.name || user.email,
    studentEmail: user.email,
    rollNumber: user.rollNumber || '',
    department: user.department || '',
    registeredAt: new Date().toISOString(),
    isLocalDemo: true,
  };
  writeLocal(STORAGE_KEYS.registrations, [record, ...items]);
  return record;
}

// ---------- Lost & Found ----------
export async function getLostFoundReports() {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'lostFoundReports'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  const items = readLocal(STORAGE_KEYS.lostFoundReports, SEED_LOST_FOUND);
  return items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function createLostFoundReport(payload, user) {
  const record = {
    type: payload.type === 'found' ? 'found' : 'lost',
    itemName: payload.itemName.trim(),
    description: payload.description.trim(),
    date: payload.date,
    location: payload.location.trim(),
    category: payload.category,
    photoUrl: payload.photoUrl || '',
    contactMethod: payload.contactMethod.trim(),
    status: 'open',
    createdBy: user.uid,
    reporterName: user.name || 'Campus Student',
    createdAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured && db) {
    const refDoc = await addDoc(collection(db, 'lostFoundReports'), record);
    return { id: refDoc.id, ...record };
  }
  const items = readLocal(STORAGE_KEYS.lostFoundReports, SEED_LOST_FOUND);
  const created = { id: makeId('lf'), ...record, isLocalDemo: true };
  writeLocal(STORAGE_KEYS.lostFoundReports, [created, ...items]);
  return created;
}

export async function updateLostFoundStatus(id, status, extra = {}) {
  const updates = { status, updatedAt: new Date().toISOString() };
  if (extra.reviewNote !== undefined) updates.reviewNote = String(extra.reviewNote).trim();
  if (extra.reviewedBy !== undefined) updates.reviewedBy = extra.reviewedBy;
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'lostFoundReports', id), updates);
    return;
  }
  const items = readLocal(STORAGE_KEYS.lostFoundReports, SEED_LOST_FOUND);
  writeLocal(
    STORAGE_KEYS.lostFoundReports,
    items.map((item) => (item.id === id ? { ...item, ...updates } : item))
  );
}

export async function deleteLostFoundReport(id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'lostFoundReports', id));
    return;
  }
  const items = readLocal(STORAGE_KEYS.lostFoundReports, SEED_LOST_FOUND);
  writeLocal(
    STORAGE_KEYS.lostFoundReports,
    items.filter((item) => item.id !== id)
  );
}

// ---------- Leave Applications ----------
export async function getLeaveApplications({ studentId } = {}) {
  if (isFirebaseConfigured && db) {
    const q = studentId
      ? query(collection(db, 'leaveApplications'), where('studentId', '==', studentId))
      : query(collection(db, 'leaveApplications'), orderBy('appliedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''));
  }
  let items = readLocal(STORAGE_KEYS.leaveApplications, []);
  if (studentId) items = items.filter((item) => item.studentId === studentId);
  return items.sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''));
}

export function subscribeLeaveApplications({ studentId, department, onUpdate, onError } = {}) {
  if (isFirebaseConfigured && db) {
    let q = query(collection(db, 'leaveApplications'), orderBy('appliedAt', 'desc'));
    if (studentId) {
      q = query(collection(db, 'leaveApplications'), where('studentId', '==', studentId));
    } else if (department) {
      q = query(collection(db, 'leaveApplications'), where('department', '==', department));
    }
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''));
        onUpdate(list);
      },
      (err) => {
        if (typeof onError === 'function') onError(err);
      }
    );
  }
  getLeaveApplications({ studentId })
    .then((list) =>
      onUpdate(
        department ? list.filter((item) => item.department === department) : list
      )
    )
    .catch((err) => {
      if (typeof onError === 'function') onError(err);
    });
  return () => {};
}

export async function createLeaveApplication(payload, user, documentMeta = { url: '', name: '' }) {
  const record = {
    studentId: user.uid,
    studentName: user.name || user.email || '',
    studentEmail: user.email || '',
    department: user.department || '',
    division: user.division || '',
    engineeringYear: user.year || user.engineeringYear || '',
    semester: user.semester || '',
    rollNumber: user.rollNumber || '',
    startDate: payload.startDate,
    endDate: payload.endDate,
    reason: payload.reason,
    customReason: payload.reason === 'Other' ? (payload.customReason || '').trim() : '',
    description: (payload.description || '').trim(),
    documentUrl: documentMeta.url || '',
    documentName: documentMeta.name || '',
    status: 'Pending',
    adminRemark: '',
    reviewerRemark: '',
    appliedAt: new Date().toISOString(),
    reviewedAt: '',
    reviewedBy: '',
    reviewedByRole: '',
  };

  if (isFirebaseConfigured && db) {
    const refDoc = await addDoc(collection(db, 'leaveApplications'), record);
    return { id: refDoc.id, ...record };
  }

  const items = readLocal(STORAGE_KEYS.leaveApplications, []);
  const created = { id: makeId('leave'), ...record, isLocalDemo: true };
  writeLocal(STORAGE_KEYS.leaveApplications, [created, ...items]);
  return created;
}

export async function reviewLeaveApplication(id, status, reviewerRemark, reviewerUser) {
  if (status !== 'Approved' && status !== 'Rejected') {
    throw new Error('Invalid leave decision status.');
  }
  const cleanRemark = (reviewerRemark || '').trim();
  const updates = {
    status,
    reviewerRemark: cleanRemark,
    adminRemark: cleanRemark,
    reviewedAt: new Date().toISOString(),
    reviewedBy: reviewerUser?.name || reviewerUser?.email || reviewerUser?.uid || 'Reviewer',
    reviewedByRole: reviewerUser?.role || 'admin',
  };

  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'leaveApplications', id), updates);
    return updates;
  }

  const items = readLocal(STORAGE_KEYS.leaveApplications, []);
  writeLocal(
    STORAGE_KEYS.leaveApplications,
    items.map((item) => (item.id === id ? { ...item, ...updates } : item))
  );
  return updates;
}

// ---------- Teacher Leave Applications ----------
export async function getTeacherLeaveApplications({ teacherId } = {}) {
  if (isFirebaseConfigured && db) {
    const q = teacherId
      ? query(collection(db, 'teacherLeaveApplications'), where('teacherId', '==', teacherId))
      : query(collection(db, 'teacherLeaveApplications'), orderBy('appliedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''));
  }
  let items = readLocal(STORAGE_KEYS.teacherLeaveApplications, []);
  if (teacherId) items = items.filter((i) => i.teacherId === teacherId);
  return items.sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''));
}

export function subscribeTeacherLeaveApplications({ teacherId, onUpdate, onError } = {}) {
  if (isFirebaseConfigured && db) {
    const q = teacherId
      ? query(collection(db, 'teacherLeaveApplications'), where('teacherId', '==', teacherId))
      : query(collection(db, 'teacherLeaveApplications'), orderBy('appliedAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''));
        onUpdate(list);
      },
      (err) => {
        if (typeof onError === 'function') onError(err);
      }
    );
  }
  getTeacherLeaveApplications({ teacherId })
    .then(onUpdate)
    .catch((err) => {
      if (typeof onError === 'function') onError(err);
    });
  return () => {};
}

export async function createTeacherLeaveApplication(payload, teacher, documentMeta = { url: '', name: '' }) {
  const record = {
    teacherId: teacher.uid,
    teacherName: teacher.name || teacher.email || '',
    teacherEmail: teacher.email || '',
    department: teacher.department || '',
    employeeId: teacher.employeeId || '',
    designation: teacher.designation || '',
    startDate: payload.startDate,
    endDate: payload.endDate,
    reason: payload.reason,
    customReason: payload.reason === 'Other' ? (payload.customReason || '').trim() : '',
    description: (payload.description || '').trim(),
    documentUrl: documentMeta.url || '',
    documentName: documentMeta.name || '',
    status: 'Pending',
    adminRemark: '',
    appliedAt: new Date().toISOString(),
    reviewedAt: '',
    reviewedBy: '',
  };
  if (isFirebaseConfigured && db) {
    const refDoc = await addDoc(collection(db, 'teacherLeaveApplications'), record);
    return { id: refDoc.id, ...record };
  }
  const items = readLocal(STORAGE_KEYS.teacherLeaveApplications, []);
  const created = { id: makeId('tleave'), ...record, isLocalDemo: true };
  writeLocal(STORAGE_KEYS.teacherLeaveApplications, [created, ...items]);
  return created;
}

export async function reviewTeacherLeaveApplication(id, status, adminRemark, adminUser) {
  if (status !== 'Approved' && status !== 'Rejected') {
    throw new Error('Invalid leave decision status.');
  }
  const updates = {
    status,
    adminRemark: (adminRemark || '').trim(),
    reviewedAt: new Date().toISOString(),
    reviewedBy: adminUser?.name || adminUser?.email || adminUser?.uid || 'Admin',
  };
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'teacherLeaveApplications', id), updates);
    return updates;
  }
  const items = readLocal(STORAGE_KEYS.teacherLeaveApplications, []);
  writeLocal(
    STORAGE_KEYS.teacherLeaveApplications,
    items.map((item) => (item.id === id ? { ...item, ...updates } : item))
  );
  return updates;
}

// ---------- Student Marks ----------
export async function getStudentMarks({ teacherId, studentRollNumber } = {}) {
  if (isFirebaseConfigured && db) {
    let q = collection(db, 'studentMarks');
    if (teacherId) {
      q = query(collection(db, 'studentMarks'), where('teacherId', '==', teacherId));
    } else if (studentRollNumber) {
      q = query(
        collection(db, 'studentMarks'),
        where('studentRollNumber', '==', studentRollNumber)
      );
    }
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }
  let items = readLocal(STORAGE_KEYS.studentMarks, []);
  if (teacherId) items = items.filter((m) => m.teacherId === teacherId);
  if (studentRollNumber) {
    items = items.filter(
      (m) => (m.studentRollNumber || '').toLowerCase() === studentRollNumber.toLowerCase()
    );
  }
  return items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

function getDefaultAcademicYear(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const start = month >= 6 ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

export async function saveStudentMark(payload, teacher, existingId = null) {
  const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
  const midSem = num(payload.midSemMarks ?? payload.midSem) ?? 0;
  const midSemMax = 20;
  const classTest = num(payload.classTestMarks ?? payload.classTest1) ?? 0;
  const classTestMax = 20;

  if (Number.isNaN(midSem) || midSem < 0 || midSem > 20) {
    throw new Error('MSE Marks (Out of 20) must be between 0 and 20.');
  }
  if (Number.isNaN(classTest) || classTest < 0 || classTest > 20) {
    throw new Error('Class Test Marks (Out of 20) must be between 0 and 20.');
  }

  // Internal Marks are always auto-calculated (never accepted from manual input)
  const internalMarks = Number(((midSem + classTest) / 2).toFixed(2));
  const internalMax = 20;
  const totalMarks = Number((midSem + classTest).toFixed(2));
  const totalMax = 40;

  const record = {
    studentRollNumber: payload.studentRollNumber.trim().toUpperCase(),
    studentName: payload.studentName.trim(),
    department: payload.department,
    engineeringYear: payload.engineeringYear,
    semester: payload.semester,
    academicYear: (payload.academicYear || getDefaultAcademicYear()).trim(),
    subject: payload.subject,
    division: (payload.division || 'A').trim(),
    midSemMarks: midSem,
    midSem,
    midSemMax,
    classTestMarks: classTest,
    classTest1: classTest,
    classTestMax,
    internalMarks,
    internalMax,
    totalMarks,
    totalMax,
    remarks: (payload.remarks || '').trim(),
    teacherId: teacher.uid,
    teacherName: teacher.name || teacher.email || '',
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    if (existingId) {
      await updateDoc(doc(db, 'studentMarks', existingId), record);
      return { id: existingId, ...record };
    }
    const refDoc = await addDoc(collection(db, 'studentMarks'), {
      ...record,
      createdAt: record.updatedAt,
    });
    return { id: refDoc.id, ...record };
  }

  const items = readLocal(STORAGE_KEYS.studentMarks, []);
  if (existingId) {
    const next = items.map((m) => (m.id === existingId ? { ...m, ...record } : m));
    writeLocal(STORAGE_KEYS.studentMarks, next);
    return { id: existingId, ...record };
  }
  const created = { id: makeId('mark'), ...record, createdAt: record.updatedAt };
  writeLocal(STORAGE_KEYS.studentMarks, [created, ...items]);
  return created;
}

export async function deleteStudentMark(id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'studentMarks', id));
    return;
  }
  const items = readLocal(STORAGE_KEYS.studentMarks, []);
  writeLocal(
    STORAGE_KEYS.studentMarks,
    items.filter((m) => m.id !== id)
  );
}

// ---------- Subject-Specific Notices ----------
export async function getSubjectNotices({ createdBy } = {}) {
  if (isFirebaseConfigured && db) {
    const q = createdBy
      ? query(collection(db, 'subjectNotices'), where('createdBy', '==', createdBy))
      : query(collection(db, 'subjectNotices'), orderBy('date', 'desc'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }
  let items = readLocal(STORAGE_KEYS.subjectNotices, []);
  if (createdBy) items = items.filter((n) => n.createdBy === createdBy);
  return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export async function saveSubjectNotice(payload, teacher, existingId = null) {
  const now = new Date().toISOString();
  const record = {
    title: payload.title.trim(),
    description: payload.description.trim(),
    subject: payload.subject,
    department: payload.department,
    engineeringYear: payload.engineeringYear,
    semester: payload.semester,
    date: payload.date,
    attachmentUrl: payload.attachmentUrl || '',
    attachmentName: payload.attachmentName || '',
    noticeType: 'Subject-Specific',
    createdBy: teacher.uid,
    createdByName: teacher.name || teacher.email || '',
    updatedAt: now,
  };
  if (isFirebaseConfigured && db) {
    if (existingId) {
      await updateDoc(doc(db, 'subjectNotices', existingId), record);
      return { id: existingId, ...record };
    }
    const refDoc = await addDoc(collection(db, 'subjectNotices'), {
      ...record,
      createdAt: now,
    });
    return { id: refDoc.id, ...record, createdAt: now };
  }
  const items = readLocal(STORAGE_KEYS.subjectNotices, []);
  if (existingId) {
    writeLocal(
      STORAGE_KEYS.subjectNotices,
      items.map((n) => (n.id === existingId ? { ...n, ...record } : n))
    );
    return { id: existingId, ...record };
  }
  const created = { id: makeId('snotice'), ...record, createdAt: now };
  writeLocal(STORAGE_KEYS.subjectNotices, [created, ...items]);
  return created;
}

export async function deleteSubjectNotice(id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'subjectNotices', id));
    return;
  }
  const items = readLocal(STORAGE_KEYS.subjectNotices, []);
  writeLocal(
    STORAGE_KEYS.subjectNotices,
    items.filter((n) => n.id !== id)
  );
}
