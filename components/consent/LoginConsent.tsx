// Login consent, shown after the credentials are verified and before the session starts.
// Like banking / HR portals: the notice must be scrolled to the end, the Terms and Conditions open
// in-app (no navigation away from login) and must be read to the end and confirmed, then both
// boxes are ticked. Only then does Login.tsx store the token and continue.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, Check, ChevronRight, FileText, ShieldCheck, X } from 'lucide-react';
import TermsOfService from '../../pages/TermsOfService';

/* ───────────────────────── Notice text ─────────────────────────
   Placeholder wording until the official consent clause is provided. Replace NOTICE_SECTIONS
   and bump CONSENT_VERSION, so the stored consent record shows which text was accepted.
   The Terms and Conditions shown in the second window are the /terms page (pages/TermsOfService.tsx). */
export const CONSENT_VERSION = '2026-11-draft';
export const TERMS_VERSION = 'terms-of-use-current';

type Block = string | string[];
const NOTICE_SECTIONS: { title: string; blocks: Block[] }[] = [
  {
    title: 'About this notice',
    blocks: [
      'Avagama.ai is an AI platform from Avaali Solutions that helps your organisation evaluate business processes, build AI agents and automate workflows.',
      'This notice explains what information the platform uses when you sign in and work with it, and asks for your consent before your session starts.',
    ],
  },
  {
    title: 'Information we use',
    blocks: [[
      'Account details: your name, work e-mail address, organisation, department and role.',
      'Content you provide: process descriptions, documents and files you upload, prompts, chat messages and the inputs you give to agents and workflows.',
      'Usage and device data: sign-in times, the pages and features you use, the actions you take, your browser and device type, and your IP address.',
    ]],
  },
  {
    title: 'How we use it',
    blocks: [[
      'To sign you in, keep your account secure and apply the access your organisation has granted you.',
      'To produce the results you ask for: evaluations, scores, roadmaps, agents, workflow runs and documents.',
      'To run, monitor, troubleshoot and improve the service, and to meet legal and security obligations.',
    ]],
  },
  {
    title: 'AI processing',
    blocks: [
      'Content you submit is processed by AI models to generate results. These models may be provided by third-party AI providers working on our behalf.',
      'AI-generated results can be incomplete or inaccurate. Review them before you rely on them for business, financial, legal or technical decisions.',
    ],
  },
  {
    title: 'Sharing',
    blocks: [[
      'With administrators of your organisation, who manage users, access and shared work.',
      'With service providers who host, secure and operate the platform (for example cloud hosting, AI model and e-mail delivery providers), only to provide the service.',
      'Where required by law or to protect the rights and security of users and the platform.',
    ]],
  },
  {
    title: 'Storage, security and retention',
    blocks: [
      'Information is stored on secured infrastructure with access controls. It is kept for as long as your account is active and as needed for the purposes above, unless a longer period is required by law or agreed with your organisation.',
    ],
  },
  {
    title: 'Your choices',
    blocks: [[
      'You can ask to access, correct or delete your information through your organisation administrator or the Support page.',
      'You can withdraw your consent at any time by stopping use of the platform and contacting support. Some features cannot work without the information described here.',
      'If you decline, you will not be signed in.',
    ]],
  },
  {
    title: 'Your consent',
    blocks: [
      'By ticking the boxes below you confirm that you have read this notice and the Terms and Conditions, and that you agree to your information being used as described.',
    ],
  },
];

export interface ConsentRecord {
  email?: string;
  consentVersion: string;
  termsVersion: string;
  noticeReadAt: string;
  termsReadAt: string;
  acceptedAt: string;
}

/* ───────────────────────── helpers ───────────────────────── */

// Dialog height in CSS px: the page runs with body zoom (index.html), so viewport units are scaled.
const useDialogHeight = (fraction: number) => {
  const [h, setH] = useState(640);
  useLayoutEffect(() => {
    const compute = () => {
      const zoom = parseFloat((getComputedStyle(document.body) as any).zoom) || 1;
      setH(Math.max(420, Math.floor((window.innerHeight / zoom) * fraction)));
    };
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, [fraction]);
  return h;
};

// How far a scroll box has been read. Reaching the end of a scrollable box is remembered; a box whose
// text fits without scrolling counts as read only while it fits (it can briefly "fit" before layout).
const useReadProgress = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [pct, setPct] = useState(0);
  const [reachedEnd, setReachedEnd] = useState(false);
  const [fits, setFits] = useState(false);
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el || el.clientHeight === 0) return;
    const max = el.scrollHeight - el.clientHeight;
    const noScroll = max <= 4;
    setFits(noScroll);
    setPct(noScroll ? 1 : Math.min(1, el.scrollTop / max));
    if (!noScroll && max - el.scrollTop <= 12) setReachedEnd(true);
  }, []);
  const done = reachedEnd || fits;
  useEffect(() => {
    measure();
    const el = ref.current;
    const ro = el && 'ResizeObserver' in window ? new ResizeObserver(measure) : null;
    if (ro && el) { ro.observe(el); if (el.firstElementChild) ro.observe(el.firstElementChild); }
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [measure]);
  const pageDown = () => ref.current?.scrollBy({ top: ref.current.clientHeight * 0.85, behavior: 'smooth' });
  return { ref, pct, done, measure, pageDown };
};

const ProgressBar: React.FC<{ pct: number }> = ({ pct }) => (
  <div className="h-1 w-full bg-gray-100" aria-hidden="true">
    <div className="h-full bg-[#a26da8] transition-[width] duration-150" style={{ width: `${Math.round(pct * 100)}%` }} />
  </div>
);

const fmtTime = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

/* ───────────────────────── Terms and Conditions window ───────────────────────── */

const TermsWindow: React.FC<{ onBack: () => void; onConfirm: () => void }> = ({ onBack, onConfirm }) => {
  const height = useDialogHeight(0.92);
  const { ref, pct, done, measure, pageDown } = useReadProgress();
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onBack(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onBack]);
  return (
    <div className="fixed inset-0 z-[410] flex items-center justify-center bg-slate-900/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="consent-terms-title" style={{ height }}
        className="flex w-full max-w-4xl flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-gray-100 px-6 py-4">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f5ecf6] text-[#a26da8]"><FileText className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 id="consent-terms-title" className="text-lg font-bold text-gray-900">Terms and Conditions</h2>
            <p className="text-sm text-gray-500">Read to the end, then confirm at the bottom.</p>
          </div>
          <button type="button" onClick={onBack} aria-label="Back to the consent notice" className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-gray-700"><X className="h-5 w-5" /></button>
        </div>
        <ProgressBar pct={pct} />
        <div className="relative min-h-0 flex-1">
          {/* The /terms page itself, without its full-screen height so the end is reachable. */}
          <div ref={ref} onScroll={measure} className="h-full overflow-y-auto [&>div]:!min-h-0 [&>div]:!pb-8">
            <TermsOfService />
          </div>
          {!done && (
            <button type="button" onClick={pageDown} className="absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-gray-900/85 px-4 py-2 text-xs font-bold text-white shadow-lg hover:bg-gray-900">
              <ArrowDown className="h-3.5 w-3.5" /> Scroll to the end
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-6 py-4">
          <span className="text-sm text-gray-500">{done ? 'You have reached the end of the Terms and Conditions.' : `${Math.round(pct * 100)}% read`}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onBack} className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-bold text-gray-600 hover:bg-gray-50">Back</button>
            <button type="button" onClick={onConfirm} disabled={!done}
              className="rounded-xl bg-[#a26da8] px-5 py-2.5 text-sm font-bold text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:shadow-none">
              I have read the Terms and Conditions
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ───────────────────────── Consent window ───────────────────────── */

const LoginConsent: React.FC<{ open: boolean; email?: string; onAccept: (record: ConsentRecord) => void; onDecline: () => void }> = ({ open, email, onAccept, onDecline }) => {
  if (!open) return null;
  return createPortal(<ConsentDialog email={email} onAccept={onAccept} onDecline={onDecline} />, document.body);
};

const ConsentDialog: React.FC<{ email?: string; onAccept: (record: ConsentRecord) => void; onDecline: () => void }> = ({ email, onAccept, onDecline }) => {
  const height = useDialogHeight(0.92);
  const { ref, pct, done: noticeRead, measure, pageDown } = useReadProgress();
  const [noticeReadAt, setNoticeReadAt] = useState<string | null>(null);
  const [termsReadAt, setTermsReadAt] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);
  const [ackNotice, setAckNotice] = useState(false);
  const [ackTerms, setAckTerms] = useState(false);

  useEffect(() => {
    setNoticeReadAt(prev => (noticeRead ? prev || new Date().toISOString() : null));
    if (!noticeRead) setAckNotice(false);
  }, [noticeRead]);

  const canAccept = noticeRead && !!termsReadAt && ackNotice && ackTerms;
  const hint = !noticeRead ? 'Scroll to the end of the notice to continue.'
    : !termsReadAt ? 'Open and read the Terms and Conditions.'
      : !(ackNotice && ackTerms) ? 'Tick both boxes to give your consent.'
        : 'Thank you. You can continue.';

  const accept = () => {
    if (!canAccept || !noticeReadAt || !termsReadAt) return;
    onAccept({ email, consentVersion: CONSENT_VERSION, termsVersion: TERMS_VERSION, noticeReadAt, termsReadAt, acceptedAt: new Date().toISOString() });
  };

  const steps = [
    { label: 'Read the notice', done: noticeRead },
    { label: 'Read the Terms', done: !!termsReadAt },
    { label: 'Give your consent', done: ackNotice && ackTerms },
  ];

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-slate-900/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="consent-title" style={{ height }}
        className="flex w-full max-w-3xl flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl">
        {/* Header */}
        <div className="border-b border-gray-100 px-6 pb-4 pt-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f5ecf6] text-[#a26da8]"><ShieldCheck className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 id="consent-title" className="text-xl font-bold text-gray-900">Before you continue</h2>
              <p className="text-sm text-gray-500">
                Please read how Avagama.ai uses your information and accept the Terms and Conditions{email ? <> to sign in as <b className="text-gray-700">{email}</b></> : null}.
              </p>
            </div>
          </div>
          <ol className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold">
            {steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-2">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full ${s.done ? 'bg-[#6fcbbd] text-white' : 'bg-gray-100 text-gray-500'}`}>
                  {s.done ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                <span className={s.done ? 'text-gray-800' : 'text-gray-400'}>{s.label}</span>
                {i < steps.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-gray-300" />}
              </li>
            ))}
          </ol>
        </div>
        <ProgressBar pct={pct} />

        {/* Notice (scroll to the end), then the Terms link and the consent boxes */}
        <div className="relative min-h-0 flex-1">
          <div ref={ref} onScroll={measure} className="h-full overflow-y-auto px-6 py-5">
            <div className="space-y-6">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.25em] text-[#9d7bb0]">Consent notice</div>
                <h3 className="mt-1 text-2xl font-black tracking-tight text-gray-900">Data Usage &amp; Consent Notice</h3>
                <p className="mt-1 text-xs font-semibold text-gray-400">Version {CONSENT_VERSION}</p>
              </div>
              {NOTICE_SECTIONS.map((s, i) => (
                <section key={s.title} className="space-y-2">
                  <h4 className="text-sm font-black uppercase tracking-tight text-gray-900">{i + 1}. {s.title}</h4>
                  {s.blocks.map((b, j) => Array.isArray(b)
                    ? <ul key={j} className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-gray-600">{b.map(li => <li key={li}>{li}</li>)}</ul>
                    : <p key={j} className="text-[15px] leading-relaxed text-gray-600">{b}</p>)}
                </section>
              ))}

              <div className="space-y-4 border-t border-gray-100 pt-6">
                {/* Terms and Conditions: opens in-app and must be read to the end */}
                <div className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 ${termsReadAt ? 'border-[#6fcbbd]/50 bg-[#6fcbbd]/10' : 'border-gray-200 bg-gray-50'}`}>
                  <FileText className={`h-5 w-5 shrink-0 ${termsReadAt ? 'text-[#3f9f91]' : 'text-[#a26da8]'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-gray-900">Terms and Conditions</div>
                    <div className="text-xs text-gray-500">{termsReadAt ? `Read and confirmed at ${fmtTime(termsReadAt)}` : 'Open and read them to the end before you agree.'}</div>
                  </div>
                  <button type="button" onClick={() => setTermsOpen(true)} disabled={!noticeRead}
                    className="inline-flex items-center gap-1 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#a26da8] shadow-sm ring-1 ring-gray-200 hover:ring-[#a26da8] disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:ring-gray-200">
                    {termsReadAt ? 'Read again' : 'Read the Terms'} <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <label className={`flex items-start gap-3 rounded-xl p-2 ${noticeRead ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
                  <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#a26da8]" disabled={!noticeRead} checked={ackNotice} onChange={e => setAckNotice(e.target.checked)} />
                  <span className="text-sm leading-relaxed text-gray-700">I have read and understood the Data Usage &amp; Consent Notice, and I consent to my information being used as described.</span>
                </label>
                <label className={`flex items-start gap-3 rounded-xl p-2 ${termsReadAt ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
                  title={termsReadAt ? undefined : 'Read the Terms and Conditions first'}>
                  <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#a26da8]" disabled={!termsReadAt} checked={ackTerms} onChange={e => setAckTerms(e.target.checked)} />
                  <span className="text-sm leading-relaxed text-gray-700">I have read and I agree to the Terms and Conditions.</span>
                </label>
              </div>
            </div>
          </div>
          {!noticeRead && (
            <button type="button" onClick={pageDown} className="absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-gray-900/85 px-4 py-2 text-xs font-bold text-white shadow-lg hover:bg-gray-900">
              <ArrowDown className="h-3.5 w-3.5" /> Scroll to read the full notice
            </button>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-6 py-4">
          <span className={`text-sm ${canAccept ? 'font-semibold text-[#3f9f91]' : 'text-gray-500'}`}>{hint}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onDecline} className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-bold text-gray-600 hover:bg-gray-50">Decline</button>
            <button type="button" onClick={accept} disabled={!canAccept}
              className="rounded-xl bg-[#a26da8] px-5 py-2.5 text-sm font-bold text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:shadow-none">
              Agree &amp; continue
            </button>
          </div>
        </div>
      </div>

      {termsOpen && (
        <TermsWindow
          onBack={() => setTermsOpen(false)}
          onConfirm={() => { setTermsReadAt(new Date().toISOString()); setTermsOpen(false); }}
        />
      )}
    </div>
  );
};

export default LoginConsent;
