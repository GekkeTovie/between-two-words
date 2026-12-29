import { PollinationsError } from './api';
import { clearAuth } from './oauth';

/** Shown when Pollinations answers HTTP 401: the stored sign-in is no longer valid. */
export const SESSION_EXPIRED_MESSAGE =
  'Your Pollinations session has expired. Sign in again and your map will still be here, with every guess you already placed.';

/** True when an error is the Pollinations "unauthorized" (HTTP 401) failure. */
export function isUnauthorized(error: unknown): boolean {
  return error instanceof PollinationsError && error.code === 'unauthorized';
}

/**
 * Clear the stored sign-in after a 401. The day's progress lives in localStorage,
 * so it is left untouched and returns after the player signs in again.
 * Returns true when the session was expired and cleared.
 */
export function clearSessionOnUnauthorized(error: unknown): boolean {
  if (!isUnauthorized(error)) return false;
  clearAuth();
  return true;
}
