import { collection, getDocs, query, where } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import { requireApiBaseUrl } from './apiConfig';

async function getAdminAuthHeader() {
  if (!isFirebaseConfigured || !auth?.currentUser) {
    throw new Error('Please sign in with an administrator account to continue.');
  }
  const token = await auth.currentUser.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function createTeacherAccount(payload) {
  const apiBase = requireApiBaseUrl();
  const authHeader = await getAdminAuthHeader();

  let res;
  try {
    res = await fetch(`${apiBase}/api/admin/teachers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      `Unable to reach the backend server at ${apiBase}. Please make sure the FastAPI server is running and try again.`
    );
  }

  let body = {};
  try {
    body = await res.json();
  } catch {
    // keep empty
  }

  if (!res.ok) {
    if (res.status === 422 && Array.isArray(body?.detail) && body.detail[0]?.msg) {
      throw new Error(body.detail[0].msg.replace(/^Value error,\s*/i, ''));
    }
    throw new Error(
      typeof body?.detail === 'string'
        ? body.detail
        : 'Could not create the teacher account. Please try again.'
    );
  }

  return body;
}

export async function updateTeacherAccount(teacherUid, payload) {
  const apiBase = requireApiBaseUrl();
  const authHeader = await getAdminAuthHeader();

  let res;
  try {
    res = await fetch(`${apiBase}/api/admin/teachers/${encodeURIComponent(teacherUid)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      `Unable to reach the backend server at ${apiBase}. Please make sure the FastAPI server is running and try again.`
    );
  }

  let body = {};
  try {
    body = await res.json();
  } catch {
    // keep empty
  }

  if (!res.ok) {
    if (res.status === 422 && Array.isArray(body?.detail) && body.detail[0]?.msg) {
      throw new Error(body.detail[0].msg.replace(/^Value error,\s*/i, ''));
    }
    throw new Error(
      typeof body?.detail === 'string'
        ? body.detail
        : 'Could not update teacher information. Please try again.'
    );
  }

  return body;
}

export async function fetchTeacherAccounts() {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'users'), where('role', '==', 'teacher'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          name: data.name || '',
          email: data.email || '',
          department: data.department || '',
          engineeringYear: data.engineeringYear || '',
          semester: data.semester || '',
          subjects: Array.isArray(data.subjects) ? data.subjects : [],
          designation: data.designation || '',
          employeeId: data.employeeId || '',
          phone: data.phone || '',
          status: data.status || 'Active',
          createdAt: data.createdAt || '',
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }
  return [];
}
