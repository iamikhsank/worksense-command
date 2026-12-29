import type { ComponentPropsWithoutRef } from 'react';
import { cx, focusInput, hasErrorInput } from '../../lib/utils';

export interface InputProps extends ComponentPropsWithoutRef<'input'> {
  hasError?: boolean;
}

export function Input({ className, hasError = false, ...props }: InputProps) {
  return (
    <input
      className={cx(
        'min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 shadow-xs outline-none transition placeholder:text-slate-500 md:min-h-0 md:h-9 md:text-xs',
        'dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-400',
        hasError ? hasErrorInput : focusInput,
        className
      )}
      {...props}
    />
  );
}
