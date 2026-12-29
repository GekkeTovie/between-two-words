import { beforeEach, describe, expect, it } from 'vitest';
import { PollinationsError } from './api';
import { clearSessionOnUnauthorized, isUnauthorized, SESSION_EXPIRED_MESSAGE } from './session';

const AUTH_KEY = 'btw_auth_v1';
const DAY_KEY = 'btw_day_v1';

function memoryStorage(seed: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(seed));
  return {
    data,
    getItem: (key: string) => (data.has(key) ? (data.get(key) ?? null) : null),
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    clear: () => data.clear(),
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    get length() {
      return data.size;
    },
  };
}

let session: ReturnType<typeof memoryStorage>;
let local: ReturnType<typeof memoryStorage>;

const savedAuth = JSON.stringify({ token: 'sk_expired_token', expiresAt: Date.now() + 3_600_000, user: { name: 'Tester' } });
const savedDay = JSON.stringify({ dateKey: '2026-12-29', phase: 'bridge', currentBridge: 1, bridges: [], buried: { status: 'open', guesses: [] } });

describe('expired sign-in cleanup', () => {
  beforeEach(() => {
    session = memoryStorage({ [AUTH_KEY]: savedAuth });
    local = memoryStorage({ [DAY_KEY]: savedDay });
    Object.defineProperty(globalThis, 'window', {
      value: { sessionStorage: session, localStorage: local },
      configurable: true,
      writable: true,
    });
  });

  it('clears the stored session on a 401 and keeps the saved game progress', () => {
    const unauthorized = new PollinationsError('unauthorized', 'Your Pollinations session has ended. Sign in again to continue.', 401);
    expect(isUnauthorized(unauthorized)).toBe(true);
    expect(clearSessionOnUnauthorized(unauthorized)).toBe(true);
    expect(session.getItem(AUTH_KEY)).toBeNull();
    // The day's progress (current round, guesses) lives in localStorage and must survive.
    expect(local.getItem(DAY_KEY)).toBe(savedDay);
    expect(SESSION_EXPIRED_MESSAGE).toMatch(/session has expired/i);
    expect(SESSION_EXPIRED_MESSAGE).toMatch(/sign in again/i);
  });

  it('leaves the session alone for errors that are not a 401', () => {
    const busy = new PollinationsError('rate_limited', 'Pollinations is busy right now.', 429);
    const network = new PollinationsError('network', 'Could not reach Pollinations.');
    expect(isUnauthorized(busy)).toBe(false);
    expect(clearSessionOnUnauthorized(busy)).toBe(false);
    expect(clearSessionOnUnauthorized(network)).toBe(false);
    expect(clearSessionOnUnauthorized(new Error('boom'))).toBe(false);
    expect(session.getItem(AUTH_KEY)).toBe(savedAuth);
    expect(local.getItem(DAY_KEY)).toBe(savedDay);
  });
});
