import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { endSession, getLastSessionRequestAt, pingSession, revokeSession } from '../../services/session';

// Automatic sign-out after 15 minutes without mouse, keyboard, touch or scroll activity
// (VAPT finding F). A one-minute warning comes first; any activity keeps the session.
// The token is revoked on the server before the tab is cleared.
export const IDLE_LIMIT_MS = 15 * 60 * 1000;
const WARN_MS = 60 * 1000;
const SHARE_EVERY_MS = 5000;
// The server has its own idle timeout (30 min by default) that only sees API requests.
// While the user is working in this tab (mouse/keyboard in the last 10 min) and the app
// has sent nothing for 10 min, one keep-alive ping keeps the two timeouts in step.
const KEEPALIVE_AFTER_MS = 10 * 60 * 1000;

// Tabs that share one session (e.g. "open in new tab") share their last activity, so
// working in one tab keeps the others signed in. Only a fingerprint of the token is
// stored, never the token itself.
const SHARED_KEY = 'avagama_last_activity';
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'scroll'];

const fingerprint = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
};

const IdleSignOut: React.FC = () => {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastActivity = useRef(Date.now());

  useEffect(() => {
    let token: string | null = null;
    try { token = sessionStorage.getItem('token'); } catch { /* storage unavailable */ }
    if (!token) return;
    const sid = fingerprint(token);
    let lastShared = 0;
    let signingOut = false;
    let pinging = false;

    const share = (t: number) => {
      try { localStorage.setItem(SHARED_KEY, JSON.stringify({ sid, t })); } catch { /* storage unavailable */ }
    };
    const sharedActivity = (): number => {
      try {
        const v = JSON.parse(localStorage.getItem(SHARED_KEY) || 'null');
        return v && v.sid === sid && typeof v.t === 'number' ? v.t : 0;
      } catch { return 0; }
    };

    const onActivity = () => {
      const now = Date.now();
      lastActivity.current = now;
      if (now - lastShared >= SHARE_EVERY_MS) { lastShared = now; share(now); }
    };

    const tick = async () => {
      if (signingOut) return;
      const last = Math.max(lastActivity.current, sharedActivity());
      const left = IDLE_LIMIT_MS - (Date.now() - last);
      if (left <= 0) {
        signingOut = true;
        await revokeSession(token);
        endSession('idle');
        return;
      }
      setSecondsLeft(left <= WARN_MS ? Math.ceil(left / 1000) : null);
      const now = Date.now();
      if (!pinging && now - lastActivity.current < KEEPALIVE_AFTER_MS && now - getLastSessionRequestAt() >= KEEPALIVE_AFTER_MS) {
        pinging = true;
        void pingSession().finally(() => { pinging = false; });
      }
    };

    share(lastActivity.current);
    ACTIVITY_EVENTS.forEach(e => window.addEventListener(e, onActivity, { capture: true, passive: true }));
    // Background tabs run timers late; check as soon as the tab is visible again.
    const onVisible = () => { if (document.visibilityState === 'visible') void tick(); };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => { void tick(); }, 1000);

    return () => {
      ACTIVITY_EVENTS.forEach(e => window.removeEventListener(e, onActivity, { capture: true }));
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);

  if (secondsLeft === null || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" role="alertdialog" aria-modal="true" aria-labelledby="idle-title" aria-describedby="idle-desc">
      <div className="w-full max-w-md bg-white rounded-[24px] p-8 shadow-2xl border border-gray-100">
        <h2 id="idle-title" className="text-xl font-bold text-gray-900">Are you still there?</h2>
        <p id="idle-desc" className="mt-3 text-gray-500 font-medium leading-relaxed">
          For your security, you will be signed out in <span className="font-bold text-gray-900">{secondsLeft} second{secondsLeft === 1 ? '' : 's'}</span> because there has been no activity for a while.
        </p>
        <button
          type="button"
          autoFocus
          onClick={() => { lastActivity.current = Date.now(); setSecondsLeft(null); }}
          className="mt-8 w-full bg-[#a26da8] hover:opacity-90 text-white font-bold py-3.5 rounded-xl transition-all shadow-md"
        >
          Stay signed in
        </button>
      </div>
    </div>,
    document.body
  );
};

export default IdleSignOut;
