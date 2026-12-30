import { auth, isFirebaseConfigured } from '../firebase/config';
import { requireApiBaseUrl } from './apiConfig';

async function getAuthHeader() {
  if (!isFirebaseConfigured || !auth?.currentUser) {
    throw new Error('Please sign in to continue.');
  }
  const token = await auth.currentUser.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

async function parseJsonOrThrow(res, fallback) {
  let body = {};
  try {
    body = await res.json();
  } catch {
    // ignore
  }
  if (!res.ok) {
    if (res.status === 422 && Array.isArray(body?.detail) && body.detail[0]?.msg) {
      throw new Error(body.detail[0].msg.replace(/^Value error,\s*/i, ''));
    }
    throw new Error(typeof body?.detail === 'string' ? body.detail : fallback);
  }
  return body;
}

export async function fetchAllStudents() {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/admin/students`, { headers });
  const data = await parseJsonOrThrow(res, 'Could not load student profiles.');
  return data.students || [];
}

export async function adminUpdateStudentProfile(uid, payload) {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/admin/students/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Could not update student profile.');
}

export async function fetchTeacherStudents() {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/teacher/students`, { headers });
  return parseJsonOrThrow(res, 'Could not load assigned-class students.');
}

export async function teacherUpdateStudentProfile(uid, payload) {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/teacher/students/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Could not update student information.');
}
