import { auth, isFirebaseConfigured } from '../firebase/config';

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_ANALYZER_API_URL ||
  'http://localhost:8000'
).replace(/\/+$/, '');

async function getAdminAuthHeader() {
  if (!isFirebaseConfigured || !auth?.currentUser) {
    throw new Error('Please sign in with an administrator account to continue.');
  }
  const token = await auth.currentUser.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

async function handleResponse(res, fallbackMsg) {
  let body = {};
  try {
    body = await res.json();
  } catch {
    // ignore JSON error
  }
  if (!res.ok) {
    if (res.status === 422 && Array.isArray(body?.detail) && body.detail[0]?.msg) {
      throw new Error(body.detail[0].msg.replace(/^Value error,\s*/i, ''));
    }
    throw new Error(typeof body?.detail === 'string' ? body.detail : fallbackMsg);
  }
  return body;
}

export async function fetchManagedUsers(role) {
  const headers = await getAdminAuthHeader();
  const query = role ? `?role=${encodeURIComponent(role)}` : '';
  let res;
  try {
    res = await fetch(`${API_BASE}/api/admin/users${query}`, { headers });
  } catch {
    throw new Error(`Unable to reach backend server at ${API_BASE}.`);
  }
  const data = await handleResponse(res, 'Could not load user accounts.');
  return data.users || [];
}

export async function suspendUserAccount(uid, payload) {
  const headers = await getAdminAuthHeader();
  let res;
  try {
    res = await fetch(`${API_BASE}/api/admin/users/${encodeURIComponent(uid)}/suspend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(`Unable to reach backend server at ${API_BASE}.`);
  }
  return handleResponse(res, 'Could not suspend user account.');
}

export async function extendUserSuspension(uid, payload) {
  const headers = await getAdminAuthHeader();
  let res;
  try {
    res = await fetch(
      `${API_BASE}/api/admin/users/${encodeURIComponent(uid)}/suspension/extend`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(payload),
      }
    );
  } catch {
    throw new Error(`Unable to reach backend server at ${API_BASE}.`);
  }
  return handleResponse(res, 'Could not extend suspension.');
}

export async function liftUserSuspension(uid, payload = {}) {
  const headers = await getAdminAuthHeader();
  let res;
  try {
    res = await fetch(
      `${API_BASE}/api/admin/users/${encodeURIComponent(uid)}/suspension/lift`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(payload),
      }
    );
  } catch {
    throw new Error(`Unable to reach backend server at ${API_BASE}.`);
  }
  return handleResponse(res, 'Could not lift suspension.');
}
