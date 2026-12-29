import * as SelectPrimitives from '@radix-ui/react-select';
import type { ComponentPropsWithoutRef } from 'react';
import { cx, focusInput } from '../../lib/utils';

export const Select = SelectPrimitives.Root;
export const SelectValue = SelectPrimitives.Value;
export const SelectGroup = SelectPrimitives.Group;

export function SelectTrigger({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<typeof SelectPrimitives.Trigger>) {
  return (
    <SelectPrimitives.Trigger
      className={cx(
        'inline-flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-base font-medium text-slate-800 shadow-xs outline-none transition md:min-h-0 md:h-9 md:px-2.5 md:text-xs',
        'hover:bg-slate-50 data-[placeholder]:text-slate-500',
        'dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
        focusInput,
        className
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <SelectPrimitives.Icon className="shrink-0 text-slate-500 dark:text-slate-400">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </SelectPrimitives.Icon>
    </SelectPrimitives.Trigger>
  );
}

export function SelectContent({
  className,
  children,
  position = 'popper',
  ...props
}: ComponentPropsWithoutRef<typeof SelectPrimitives.Content>) {
  return (
    <SelectPrimitives.Portal>
      <SelectPrimitives.Content
        position={position}
        sideOffset={4}
        className={cx(
          'z-[130] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl',
          'dark:border-slate-700 dark:bg-slate-900',
          className
        )}
        {...props}
      >
        <SelectPrimitives.Viewport className="p-0.5">{children}</SelectPrimitives.Viewport>
      </SelectPrimitives.Content>
    </SelectPrimitives.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<typeof SelectPrimitives.Item>) {
  return (
    <SelectPrimitives.Item
      className={cx(
        'relative flex min-h-[40px] w-full cursor-pointer select-none items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 outline-none md:min-h-0 md:py-1.5 md:text-xs',
        'data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900',
        'data-[state=checked]:font-semibold data-[state=checked]:text-blue-700',
        'dark:text-slate-200 dark:data-[highlighted]:bg-slate-800 dark:data-[highlighted]:text-white dark:data-[state=checked]:text-blue-400',
        className
      )}
      {...props}
    >
      <SelectPrimitives.ItemText>{children}</SelectPrimitives.ItemText>
      <SelectPrimitives.ItemIndicator>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 13l4 4L19 7" />
        </svg>
      </SelectPrimitives.ItemIndicator>
    </SelectPrimitives.Item>
  );
}
