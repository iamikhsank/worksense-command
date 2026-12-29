import * as TabsPrimitives from '@radix-ui/react-tabs';
import type { ComponentPropsWithoutRef } from 'react';
import { cx, focusRing } from '../../lib/utils';

export const Tabs = TabsPrimitives.Root;
export const TabsContent = TabsPrimitives.Content;

export function TabsList({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof TabsPrimitives.List>) {
  return (
    <TabsPrimitives.List
      className={cx(
        'inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-slate-900',
        className
      )}
      {...props}
    />
  );
}

export function TabsTrigger({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof TabsPrimitives.Trigger>) {
  return (
    <TabsPrimitives.Trigger
      className={cx(
        'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-600 transition-all',
        'hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
        'data-[state=active]:bg-slate-900 data-[state=active]:text-white data-[state=active]:shadow-xs',
        'dark:data-[state=active]:bg-blue-700 dark:data-[state=active]:text-white',
        focusRing,
        className
      )}
      {...props}
    />
  );
}
