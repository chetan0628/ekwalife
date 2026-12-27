import { InputHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

/**
 * High-contrast text/number input with a 48px minimum touch target.
 */
export function Input({ hasError = false, className = '', ...props }: InputProps) {
  return (
    <input
      className={[
        'w-full rounded-xl bg-white px-4 py-3 min-h-[48px] text-base text-slate-900',
        'border-2 placeholder:text-slate-400',
        hasError ? 'border-red-600 focus:border-red-700' : 'border-slate-300 focus:border-primary-600',
        'focus:outline-none disabled:bg-slate-100 disabled:text-slate-500',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  );
}
