import type { ComponentPropsWithoutRef } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { cx, focusRing } from '../../lib/utils';

export const buttonVariants = tv({
  base: [
    'inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium shadow-xs transition-all duration-150 md:min-h-0 md:min-w-0',
    'disabled:pointer-events-none disabled:opacity-50',
    focusRing
  ],
  variants: {
    variant: {
      primary:
        'border-transparent bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-700 dark:text-white dark:hover:bg-blue-600',
      accent:
        'border-transparent bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-700 dark:hover:bg-blue-600',
      secondary:
        'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800',
      light:
        'border-transparent bg-slate-100 text-slate-800 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700',
      ghost:
        'border-transparent bg-transparent text-slate-700 shadow-none hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
      success:
        'border-transparent bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-700 dark:hover:bg-emerald-600',
      destructive:
        'border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20'
    },
    size: {
      xs: 'px-2.5 py-1.5 text-[11px] md:px-2 md:py-1',
      sm: 'px-3 py-2 text-xs md:px-2.5 md:py-1.5',
      md: 'px-3.5 py-2 text-xs',
      icon: 'h-11 w-11 p-0 md:h-8 md:w-8'
    }
  },
  defaultVariants: {
    variant: 'secondary',
    size: 'sm'
  }
});

export interface ButtonProps
  extends ComponentPropsWithoutRef<'button'>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
