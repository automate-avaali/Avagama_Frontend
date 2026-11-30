import React from 'react';

// Password policy, same as the backend (VAPT WEB-01): 8–128 characters with at least one
// letter, one uppercase letter and one number. Used on sign-up, reset password and the admin
// onboarding forms. The server also rejects common passwords and passwords containing the
// email or company name; those messages are shown as the server sends them.
const CHECKS = [
  { key: 'length', label: '8–128 characters', test: (p: string) => p.length >= 8 && p.length <= 128 },
  { key: 'upper', label: 'At least one uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { key: 'number', label: 'At least one number', test: (p: string) => /\d/.test(p) },
];

/** The first rule the password breaks (same order as the server), or null when it is valid. */
export const passwordProblem = (password: string): string | null => {
  const p = password || '';
  if (p.length < 8 || p.length > 128) return 'Password must be 8–128 characters.';
  if (!/[A-Za-z]/.test(p)) return 'Password must contain at least one letter.';
  if (!/[A-Z]/.test(p)) return 'Password must contain at least one uppercase letter.';
  if (!/\d/.test(p)) return 'Password must contain at least one number.';
  return null;
};

/** The rule under a password field, each part ticked as it is met. */
export const PasswordRuleHint: React.FC<{ password: string; className?: string }> = ({ password, className = '' }) => (
  <ul className={`mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-medium ${className}`} aria-label="Password requirements">
    {CHECKS.map(c => {
      const ok = c.test(password || '');
      return (
        <li key={c.key} className={`flex items-center gap-1.5 ${ok ? 'text-emerald-600' : 'text-gray-400'}`}>
          <span
            aria-hidden="true"
            className={`inline-flex w-3.5 h-3.5 rounded-full items-center justify-center text-[9px] leading-none ${ok ? 'bg-emerald-500 text-white' : 'border border-gray-300'}`}
          >
            {ok ? '✓' : ''}
          </span>
          <span>{c.label}</span>
          <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
        </li>
      );
    })}
  </ul>
);
