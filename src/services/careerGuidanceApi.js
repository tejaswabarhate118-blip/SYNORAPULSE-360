import { API_BASE_URL, requireApiBaseUrl } from './apiConfig';

export function getCareerApiUrl() {
  return API_BASE_URL;
}

export async function requestCareerGuidance(profile) {
  const apiBase = requireApiBaseUrl();
  let res;
  try {
    res = await fetch(`${apiBase}/api/career-guidance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
  } catch {
    throw new Error(
      `Cannot reach the Career Guidance backend at ${apiBase}. Please start the FastAPI server and try again.`
    );
  }

  let payload = {};
  try {
    payload = await res.json();
  } catch {
    // keep empty object
  }

  if (!res.ok) {
    throw new Error(
      payload?.detail || `Career guidance request failed (${res.status}). Please check your inputs.`
    );
  }
  return payload;
}

export async function downloadCareerPlanPdf(plan) {
  const apiBase = requireApiBaseUrl();
  let res;
  try {
    res = await fetch(`${apiBase}/api/career-guidance/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan),
    });
  } catch {
    throw new Error(
      `Cannot reach the backend at ${apiBase} to generate your PDF career plan.`
    );
  }

  if (!res.ok) {
    let message = `Could not generate PDF career plan (${res.status}).`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) message = errBody.detail;
    } catch {
      // keep default
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'SynoraPulse360_Career_Plan.pdf';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
