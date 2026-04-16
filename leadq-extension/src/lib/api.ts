import axios from 'axios';
import { BACKEND_URL } from './constants';

export const api = axios.create({
  baseURL: BACKEND_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the JWT on every authenticated request.
// Read directly from chrome.storage.local (same key the background SW uses)
// — avoids the require() CommonJS call that throws "require is not defined"
// in MV3 extension contexts.
api.interceptors.request.use(async (config) => {
  try {
    const result = await chrome.storage.local.get('leadq:auth_token');
    const token = result['leadq:auth_token'] as string | undefined;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Not an extension context (e.g. unit tests) — skip silently
  }
  return config;
});

// Normalise error responses.
// FastAPI can return detail as:
//   - a plain string  (most endpoints)
//   - an object       { error_code, message }  (auth exceptions)
//   - an array        [ { loc, msg, type } ]    (422 validation)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
    let message: string;
    if (typeof detail === 'string') {
      message = detail;
    } else if (detail && typeof detail === 'object' && !Array.isArray(detail)) {
      // { error_code: '...', message: '...' } shape from InvalidCredentialsError etc.
      message = (detail as { message?: string }).message ?? JSON.stringify(detail);
    } else if (Array.isArray(detail) && detail.length > 0) {
      // 422 validation array — surface the first error message
      message = (detail[0] as { msg?: string }).msg ?? 'Validation error';
    } else {
      message = error.message ?? 'Unknown error';
    }
    return Promise.reject(new Error(message));
  },
);
