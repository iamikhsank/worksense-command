import type { ReactNode } from 'react';
import { cx } from '../lib/utils';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * Standardized Page Header (Req 14):
 * Ensures every page displays a clear title + concise 1-line descriptive subtitle with WCAG AA contrast.
 */
export function PageHeader({ title, subtitle, eyebrow, actions, className }: PageHeaderProps) {
  return (
    <div className={cx('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-lg font-semibold tracking-tight text-slate-950 dark:text-white sm:text-xl">
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 sm:text-[13px]">
          {subtitle}
        </p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
