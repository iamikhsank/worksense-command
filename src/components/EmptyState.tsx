import { cx } from '../lib/utils';
import { Icon, type IconName } from './Icon';
import { Button } from './tremor/Button';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  description: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  hint,
  actionLabel,
  onAction,
  className
}: EmptyStateProps) {
  return (
    <div
      className={cx(
        'flex min-h-[220px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200/90 bg-slate-50/75 px-6 py-8 text-center dark:border-slate-700/80 dark:bg-slate-900/50',
        className
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-600 shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
        <Icon name={icon} size={22} />
      </div>
      <h3 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {description}
      </p>
      {hint ? (
        <span className="mt-3 inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-300">
          {hint}
        </span>
      ) : null}
      {actionLabel && onAction ? (
        <Button variant="primary" size="sm" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
