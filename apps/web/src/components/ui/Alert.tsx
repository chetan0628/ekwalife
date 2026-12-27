import { ReactNode } from 'react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<AlertVariant, string> = {
  info: 'bg-sky-50 border-sky-300 text-sky-950',
  success: 'bg-primary-50 border-primary-600 text-primary-800',
  warning: 'bg-amber-50 border-amber-400 text-amber-950',
  error: 'bg-red-50 border-red-400 text-red-950',
};

/**
 * High-contrast status banner for important notices, warnings, and API results.
 */
export function Alert({ variant = 'info', title, children, className = '' }: AlertProps) {
  return (
    <div
      role="alert"
      className={[
        'rounded-xl border-2 p-4 text-base',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {title && <p className="font-bold mb-1">{title}</p>}
      <div className="space-y-1">{children}</div>
    </div>
  );
}
