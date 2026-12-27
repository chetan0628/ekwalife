import { TextareaHTMLAttributes } from 'react';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

/**
 * Multi-line text input with generous padding and clear error borders.
 */
export function Textarea({ hasError = false, className = '', ...props }: TextareaProps) {
  return (
    <textarea
      className={[
        'w-full rounded-xl bg-white px-4 py-3 text-base text-slate-900',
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
