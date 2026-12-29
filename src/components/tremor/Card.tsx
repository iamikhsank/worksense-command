import type { ComponentPropsWithoutRef } from 'react';
import { cx } from '../../lib/utils';

export interface CardProps extends ComponentPropsWithoutRef<'div'> {
  elevated?: boolean;
}

export function Card({ className, elevated = true, ...props }: CardProps) {
  return (
    <div
      className={cx(
        'relative min-w-0 rounded-xl border border-slate-200/85 bg-white p-5 text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100',
        elevated && 'card-elevated',
        className
      )}
      {...props}
    />
  );
}
