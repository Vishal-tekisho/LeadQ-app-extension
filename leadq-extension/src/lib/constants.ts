export const BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string | undefined) ?? 'http://localhost:8000';

export const APP_VERSION = '1.0.0';

// MESSAGE_TYPES is defined in messaging.ts and re-exported here so that
// existing imports from 'constants' continue to work unchanged.
export { MESSAGE_TYPES } from './messaging';
