import type { ComponentPropsWithoutRef } from 'react';
import { cx } from '../../lib/utils';

export function TableRoot({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div className={cx('w-full overflow-x-auto', className)} {...props} />;
}

export function Table({ className, ...props }: ComponentPropsWithoutRef<'table'>) {
  return <table className={cx('w-full border-collapse text-left text-xs', className)} {...props} />;
}

export function TableHead({ className, ...props }: ComponentPropsWithoutRef<'thead'>) {
  return <thead className={cx('bg-slate-50/90 dark:bg-slate-800/60', className)} {...props} />;
}

export function TableHeaderCell({ className, ...props }: ComponentPropsWithoutRef<'th'>) {
  return (
    <th
      className={cx(
        'whitespace-nowrap border-b border-slate-200 px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-300',
        className
      )}
      {...props}
    />
  );
}

export function TableBody({ className, ...props }: ComponentPropsWithoutRef<'tbody'>) {
  return (
    <tbody
      className={cx('divide-y divide-slate-100 dark:divide-slate-800/80', className)}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: ComponentPropsWithoutRef<'tr'>) {
  return (
    <tr
      className={cx('transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/45', className)}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: ComponentPropsWithoutRef<'td'>) {
  return (
    <td
      className={cx('px-4 py-3 align-top text-slate-700 dark:text-slate-200', className)}
      {...props}
    />
  );
}
