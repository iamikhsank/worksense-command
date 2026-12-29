import { cx } from '../../lib/utils';

type ProgressVariant = 'default' | 'success' | 'warning' | 'error' | 'neutral';

const TRACK_COLORS: Record<ProgressVariant, string> = {
  default: 'bg-blue-100 dark:bg-blue-500/20',
  success: 'bg-emerald-100 dark:bg-emerald-500/20',
  warning: 'bg-amber-100 dark:bg-amber-500/20',
  error: 'bg-rose-100 dark:bg-rose-500/20',
  neutral: 'bg-slate-200 dark:bg-slate-800'
};

const BAR_COLORS: Record<ProgressVariant, string> = {
  default: 'bg-blue-600 dark:bg-blue-500',
  success: 'bg-emerald-600 dark:bg-emerald-500',
  warning: 'bg-amber-500 dark:bg-amber-400',
  error: 'bg-rose-600 dark:bg-rose-500',
  neutral: 'bg-slate-500 dark:bg-slate-400'
};

export interface ProgressBarProps {
  value: number;
  max?: number;
  variant?: ProgressVariant;
  label?: string;
  className?: string;
  showTrack?: boolean;
}

export function ProgressBar({
  value,
  max = 100,
  variant = 'default',
  label,
  className,
  showTrack = true
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100));
  return (
    <div className={cx('flex w-full items-center gap-2', className)}>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(pct)}
        className={cx(
          'relative h-1.5 w-full overflow-hidden rounded-full',
          showTrack ? TRACK_COLORS[variant] : 'bg-transparent'
        )}
      >
        <div
          className={cx('h-full rounded-full transition-all duration-300', BAR_COLORS[variant])}
          style={{ width: `${pct}%` }}
        />
      </div>
      {label ? (
        <span className="tabular-nums shrink-0 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {label}
        </span>
      ) : null}
    </div>
  );
}
