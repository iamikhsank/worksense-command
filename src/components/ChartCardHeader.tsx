import type { ReactNode } from 'react';
import { cx } from '../lib/utils';
import { Icon, type IconName } from './Icon';

interface ChartCardHeaderProps {
  icon: IconName;
  title: string;
  subtitle: string;
  action?: ReactNode;
  iconTone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<ChartCardHeaderProps['iconTone']>, string> = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  emerald:
    'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  amber:
    'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
  slate:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
};

/**
 * Standardized Chart/Section Card Header (Req 8 & Req 14):
 * - Consistent h-9 w-9 semantic Hugeicons box on the left
 * - Crisp title + mandatory 1-line descriptive subtitle (WCAG AA contrast)
 * - Mandatory horizontal divider separating header from chart/table content
 */
export function ChartCardHeader({
  icon,
  title,
  subtitle,
  action,
  iconTone = 'blue',
  className
}: ChartCardHeaderProps) {
  return (
    <div
      className={cx(
        'mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5 dark:border-slate-800',
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cx(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
            TONE_CLASSES[iconTone]
          )}
          aria-hidden="true"
        >
          <Icon name={icon} size={18} />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{subtitle}</p>
        </div>
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}
