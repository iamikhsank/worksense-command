import * as TooltipPrimitives from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';
import { cx } from '../../lib/utils';

export const TooltipProvider = TooltipPrimitives.Provider;

export interface TooltipProps {
  content: ReactNode;
  description?: ReactNode;
  shortcut?: string;
  children: ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  delayDuration?: number;
  className?: string;
}

export function Tooltip({
  content,
  description,
  shortcut,
  children,
  side = 'top',
  align = 'center',
  delayDuration = 120,
  className
}: TooltipProps) {
  return (
    <TooltipPrimitives.Root delayDuration={delayDuration}>
      <TooltipPrimitives.Trigger asChild>{children}</TooltipPrimitives.Trigger>
      <TooltipPrimitives.Portal>
        <TooltipPrimitives.Content
          side={side}
          align={align}
          sideOffset={8}
          className={cx(
            'z-[140] max-w-[260px] rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11.5px] font-medium text-white shadow-xl',
            'dark:bg-slate-100 dark:text-slate-950',
            className
          )}
        >
          <div className="flex items-center justify-between gap-2.5">
            <span className="leading-snug">{content}</span>
            {shortcut ? (
              <kbd className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-tight text-slate-200 dark:bg-slate-900/15 dark:text-slate-800">
                {shortcut}
              </kbd>
            ) : null}
          </div>
          {description ? (
            <p className="mt-0.5 text-[10.5px] font-normal leading-snug text-slate-300 dark:text-slate-600">
              {description}
            </p>
          ) : null}
          <TooltipPrimitives.Arrow className="fill-slate-900 dark:fill-slate-100" />
        </TooltipPrimitives.Content>
      </TooltipPrimitives.Portal>
    </TooltipPrimitives.Root>
  );
}
