import type { ComponentPropsWithoutRef } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { cx } from '../../lib/utils';

export const badgeVariants = tv({
  base: 'inline-flex items-center gap-x-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold leading-4 tracking-tight transition-colors',
  variants: {
    variant: {
      default: 'bg-blue-700 text-white dark:bg-blue-700 dark:text-white',
      neutral: 'bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-950',
      success: 'bg-emerald-700 text-white dark:bg-emerald-700 dark:text-white',
      warning: 'bg-amber-400 text-slate-950 dark:bg-amber-400 dark:text-slate-950',
      error: 'bg-rose-700 text-white dark:bg-rose-700 dark:text-white',
      orange: 'bg-orange-700 text-white dark:bg-orange-700 dark:text-white'
    }
  },
  defaultVariants: {
    variant: 'neutral'
  }
});

const DOT_COLOR: Record<NonNullable<VariantProps<typeof badgeVariants>['variant']>, string> = {
  default: 'bg-white/95',
  neutral: 'bg-slate-200 dark:bg-slate-900',
  success: 'bg-white/95',
  warning: 'bg-slate-950/80',
  error: 'bg-white/95',
  orange: 'bg-white/95'
};

export interface BadgeProps
  extends ComponentPropsWithoutRef<'span'>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant = 'neutral', dot = false, children, ...props }: BadgeProps) {
  return (
    <span className={cx(badgeVariants({ variant }), className)} {...props}>
      {dot ? (
        <span
          aria-hidden="true"
          className={cx('h-1.5 w-1.5 shrink-0 rounded-full', DOT_COLOR[variant ?? 'neutral'])}
        />
      ) : null}
      {children}
    </span>
  );
}
