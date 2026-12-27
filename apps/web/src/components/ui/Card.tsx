import { HTMLAttributes } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'normal' | 'large';
}

/**
 * High-contrast surface container with clear borders for grouping content cleanly.
 */
export function Card({ padding = 'normal', className = '', ...props }: CardProps) {
  return (
    <div
      className={[
        'rounded-2xl bg-white border border-slate-200 shadow-sm',
        padding === 'large' ? 'p-6 sm:p-8' : 'p-5 sm:p-6',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  );
}
