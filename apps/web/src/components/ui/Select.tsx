import { SelectHTMLAttributes } from 'react';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

/**
 * Native select dropdown styled for large mobile touch targets and high contrast.
 */
export function Select({ hasError = false, className = '', ...props }: SelectProps) {
  return (
    <select
      className={[
        'w-full rounded-xl bg-white px-4 py-3 min-h-[48px] text-base text-slate-900',
        'border-2',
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
