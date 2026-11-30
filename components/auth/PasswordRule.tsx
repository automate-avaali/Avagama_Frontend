import React from 'react';

// Password policy, same as the backend (VAPT WEB-01): 8–128 characters with at least
// one letter and one number. Used on sign-up, reset password and the admin onboarding forms.
const CHECKS = [
  { key: 'length', label: '8–128 characters', test: (p: string) => p.length >= 8 && p.length <= 128 },
  { key: 'letter', label: 'At least one letter', test: (p: string) => /[A-Za-z]/.test(p) },
  { key: 'number', label: 'At least one number', test: (p: string) => /\d/.test(p) },
];

/** The first rule the password breaks, as a message, or null when it is valid. */
export const passwordProblem = (password: string): string | null => {
  const p = password || '';
  if (p.length < 8 || p.length > 128) return 'Password must be 8–128 characters.';
  if (!/[A-Za-z]/.test(p)) return 'Password must contain at least one letter.';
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
