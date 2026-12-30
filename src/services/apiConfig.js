const PLACEHOLDER_MARKER = 'YOUR_DEPLOYED_FASTAPI_BACKEND_URL';

function cleanUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function isLocalhostUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);
}

const rawEnvUrl = cleanUrl(import.meta.env.VITE_API_BASE_URL);

export const IS_DEV_MODE = Boolean(import.meta.env.DEV);

export const API_BASE_URL = (() => {
  if (rawEnvUrl && !rawEnvUrl.includes(PLACEHOLDER_MARKER)) {
    if (!import.meta.env.DEV && isLocalhostUrl(rawEnvUrl)) {
      return '';
    }
    return rawEnvUrl;
  }
  if (import.meta.env.DEV) {
    return 'http://127.0.0.1:8000';
  }
  return '';
})();

export const isApiBaseConfigured = Boolean(API_BASE_URL);

export function getApiConfigErrorMessage() {
  return 'Production backend API URL is not configured. Please set VITE_API_BASE_URL to your deployed FastAPI backend URL in .env.production and rebuild.';
}

export function requireApiBaseUrl() {
  if (!API_BASE_URL) {
    throw new Error(getApiConfigErrorMessage());
  }
  return API_BASE_URL;
}

export function getApiCandidateUrls(base = API_BASE_URL) {
  if (!base) return [];
  if (!import.meta.env.DEV) return [base];
  const candidates = [base];
  if (base.includes('localhost')) {
    candidates.push(base.replace('localhost', '127.0.0.1'));
  } else if (base.includes('127.0.0.1')) {
    candidates.push(base.replace('127.0.0.1', 'localhost'));
  }
  return Array.from(new Set(candidates));
}
