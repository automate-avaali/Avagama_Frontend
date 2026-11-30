/**
 * Session lifecycle (VAPT release).
 *
 * 1. signOut(): the user's own logout. POST /api/auth/logout runs first, with the
 *    token captured before this tab forgets it, so the server revokes it (no
 *    replay of the old token after logout).
 * 2. installSessionGuard(): wraps window.fetch once. Any 401 for a request that
 *    carried THIS tab's session token means the server ended the session
 *    (SESSION_EXPIRED / SESSION_REVOKED / INVALID_TOKEN, or no code), so the tab
 *    is cleared and sent to /login with a short notice. A 403 FEATURE_RESTRICTED
 *    tells usePermissions to refetch so the restricted feature disappears.
 *    Requests without the session token (login, public chat, API keys, triggers)
 *    are never affected, and the response itself is returned unchanged.
 * 3. endSession(): clears the tab and shows the notice on the login page.
 * 4. pingSession() / getLastSessionRequestAt(): keep-alive for the server's own idle
 *    timeout. Any request with the session token resets it on the server; IdleSignOut
 *    pings only while the user is active and the app has been quiet for a while.
 */
import { apiService } from './api';

export type SessionEndReason = 'expired' | 'ended' | 'idle' | 'inactive';

const NOTICE_KEY = 'avagama_session_notice';
export const PERMISSIONS_CHANGED_EVENT = 'avagama:permissions-changed';

const NOTICE_TEXT: Record<SessionEndReason, string> = {
  expired: 'Your session has expired. Please sign in again.',
  ended: 'Your session has ended. Please sign in again.',
  idle: 'You were signed out after 15 minutes of inactivity. Please sign in again.',
  inactive: 'You were signed out due to inactivity. Please sign in again.',
};

const readToken = (): string | null => {
  try { return sessionStorage.getItem('token'); } catch { return null; }
};

const clearLocalSession = () => {
  try {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
  } catch { /* storage unavailable */ }
};

/** The notice for the login page, if this tab was signed out by the app. */
export const peekSessionNotice = (): string | null => {
  try {
    const reason = sessionStorage.getItem(NOTICE_KEY) as SessionEndReason | null;
    return reason ? NOTICE_TEXT[reason] || NOTICE_TEXT.ended : null;
  } catch { return null; }
};

export const clearSessionNotice = () => {
  try { sessionStorage.removeItem(NOTICE_KEY); } catch { /* storage unavailable */ }
};

/** Ask the server to revoke `token`. Never throws; gives up after `timeoutMs`. */
export const revokeSession = async (token: string | null = readToken(), timeoutMs = 4000): Promise<void> => {
  if (!token) return;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    await apiService.auth.logout(token, controller?.signal);
  } catch {
    // Network error, timeout, or the token was already invalid: the tab is cleared either way.
  } finally {
    if (timer) window.clearTimeout(timer);
  }
};

/** User-initiated logout: revoke on the server first, then forget the session in this tab. */
export const signOut = (): Promise<void> => {
  const token = readToken();
  const revoked = revokeSession(token); // request (with its Authorization header) is sent now
  clearLocalSession();
  return revoked;
};

// When this tab last sent a request carrying its session token.
let lastSessionRequestAt = Date.now();
export const getLastSessionRequestAt = () => lastSessionRequestAt;

/** Keep-alive: one cheap authenticated request (GET /api/auth/ping). Never throws. */
export const pingSession = async (): Promise<void> => {
  try { await apiService.auth.ping(); } catch { /* offline, or a backend without /auth/ping */ }
};

let ending = false;

/** The server (or the idle timer) ended the session: clear the tab and go to the login page. */
export const endSession = (reason: SessionEndReason) => {
  if (ending) return;
  ending = true;
  clearLocalSession();
  try { sessionStorage.setItem(NOTICE_KEY, reason); } catch { /* storage unavailable */ }
  // Full navigation so no in-memory state of the old session survives.
  window.location.replace('/login');
};

// Authorization: Bearer <token> of a fetch call, wherever the caller put it.
const bearerOf = (input: RequestInfo | URL, init?: RequestInit): string | null => {
  const headers = init?.headers ?? (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined);
  if (!headers) return null;
  let value: string | null | undefined = null;
  if (typeof Headers !== 'undefined' && headers instanceof Headers) value = headers.get('Authorization');
  else if (Array.isArray(headers)) value = headers.find(([k]) => k.toLowerCase() === 'authorization')?.[1];
  else {
    for (const [k, v] of Object.entries(headers as Record<string, string>)) {
      if (k.toLowerCase() === 'authorization') value = v;
    }
  }
  const m = typeof value === 'string' ? /^Bearer\s+(.+)$/i.exec(value.trim()) : null;
  return m ? m[1].trim() : null;
};

const urlOf = (input: RequestInfo | URL): string => {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return (input as Request).url || '';
};

const inspect = async (response: Response) => {
  const body: any = await response.json().catch(() => ({}));
  if (response.status === 401) {
    const expired = body?.code === 'SESSION_EXPIRED';
    // The server's idle timeout uses SESSION_EXPIRED with "... due to inactivity ...".
    endSession(expired ? (/inactivity/i.test(body?.message || '') ? 'inactive' : 'expired') : 'ended');
  } else if (body?.code === 'FEATURE_RESTRICTED') {
    window.dispatchEvent(new CustomEvent(PERMISSIONS_CHANGED_EVENT, { detail: { feature: body.feature } }));
  }
};

let guardInstalled = false;

/** Install once, before the app renders (index.tsx). */
export const installSessionGuard = () => {
  if (guardInstalled || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  guardInstalled = true;
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let sent: string | null = null;
    try { sent = bearerOf(input, init); } catch { /* unreadable headers: not ours */ }
    if (sent && sent === readToken()) lastSessionRequestAt = Date.now();
    const response = await nativeFetch(input, init);
    if (response.status === 401 || response.status === 403) {
      try {
        const current = readToken();
        // Only this tab's own session token counts; the logout call handles its own result.
        if (sent && current && sent === current && !/\/auth\/logout(-all)?(\?|$)/.test(urlOf(input))) {
          void inspect(response.clone());
        }
      } catch { /* never let the guard break a request */ }
    }
    return response;
  };
};
