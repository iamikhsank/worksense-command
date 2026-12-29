import { cx } from '../../lib/utils';

export interface CategoryBarSegment {
  label: string;
  value: number;
  colorClass: string;
}

export interface CategoryBarProps {
  segments: CategoryBarSegment[];
  className?: string;
  showLabels?: boolean;
}

export function CategoryBar({ segments, className, showLabels = false }: CategoryBarProps) {
  const total = segments.reduce((sum, seg) => sum + Math.max(0, seg.value), 0);

  return (
    <div className={cx('w-full space-y-1.5', className)}>
      <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        {total === 0 ? (
          <div className="h-full w-full bg-slate-200 dark:bg-slate-700" />
        ) : (
          segments
            .filter((seg) => seg.value > 0)
            .map((seg) => {
              const pct = (seg.value / total) * 100;
              return (
                <div
                  key={seg.label}
                  title={`${seg.label}: ${seg.value} (${pct.toFixed(0)}%)`}
                  className={cx('h-full first:rounded-l-full last:rounded-r-full', seg.colorClass)}
                  style={{ width: `${Math.max(4, pct)}%` }}
                />
              );
            })
        )}
      </div>
      {showLabels ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-300">
          {segments.map((seg) => (
            <span key={seg.label} className="inline-flex items-center gap-1 tabular-nums">
              <span className={cx('h-1.5 w-1.5 rounded-full', seg.colorClass)} />
              <span>{seg.label}</span>
              <strong className="font-semibold text-slate-700 dark:text-slate-100">{seg.value}</strong>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
