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

export async function fetchClassTeacherAssignments() {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/admin/class-teachers`, { headers });
  const data = await parseJsonOrThrow(res, 'Could not load class-teacher assignments.');
  return data.assignments || [];
}

export async function createClassTeacherAssignment(payload) {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/admin/class-teachers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Could not create assignment.');
}

export async function updateClassTeacherAssignment(id, payload) {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/admin/class-teachers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Could not update assignment.');
}

export async function deleteClassTeacherAssignment(id) {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/admin/class-teachers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  return parseJsonOrThrow(res, 'Could not remove assignment.');
}

export async function fetchMyAssignedClass() {
  const apiBase = requireApiBaseUrl();
  const headers = await getAuthHeader();
  const res = await fetch(`${apiBase}/api/teacher/my-class`, { headers });
  return parseJsonOrThrow(res, 'Could not load assigned class data.');
}
