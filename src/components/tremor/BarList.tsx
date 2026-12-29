import { cx } from '../../lib/utils';

export interface BarListItem {
  key?: string;
  name: string;
  subtitle?: string;
  value: number;
  color?: string;
  href?: string;
}

export interface BarListProps {
  data: BarListItem[];
  valueFormatter?: (value: number) => string;
  onItemClick?: (item: BarListItem) => void;
  sortOrder?: 'ascending' | 'descending' | 'none';
  showShare?: boolean;
  className?: string;
}

export function BarList({
  data,
  valueFormatter = (v) => String(v),
  onItemClick,
  sortOrder = 'descending',
  showShare = true,
  className
}: BarListProps) {
  const sorted =
    sortOrder === 'none'
      ? data
      : [...data].sort((a, b) =>
          sortOrder === 'ascending' ? a.value - b.value : b.value - a.value
        );

  const maxValue = sorted.reduce((max, item) => Math.max(max, item.value), 0) || 1;
  const totalValue = sorted.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className={cx('flex w-full flex-col gap-2', className)}>
      {sorted.map((item, idx) => {
        const widthPct = item.value > 0 ? Math.max(8, (item.value / maxValue) * 100) : 0;
        const sharePct = totalValue > 0 ? Math.round((item.value / totalValue) * 100) : 0;
        const barColor = item.color ?? 'bg-blue-500/15 dark:bg-blue-500/25';
        const inner = (
          <div className="group flex w-full items-center justify-between gap-3">
            <div className="relative min-w-0 flex-1 overflow-hidden rounded-lg border border-slate-100/90 bg-slate-50/75 dark:border-slate-800/80 dark:bg-slate-800/50">
              <div
                className={cx(
                  'h-8 rounded-lg transition-all duration-300',
                  barColor,
                  onItemClick && 'group-hover:brightness-95 dark:group-hover:brightness-115'
                )}
                style={{ width: `${widthPct}%` }}
              />
              <div className="pointer-events-none absolute inset-y-0 left-3 right-2.5 flex items-center justify-between gap-2 overflow-hidden">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {item.name}
                  </span>
                  {item.subtitle ? (
                    <span className="hidden truncate text-[10.5px] text-slate-500 dark:text-slate-400 sm:inline">
                      {item.subtitle}
                    </span>
                  ) : null}
                </div>
                {showShare && item.value > 0 ? (
                  <span className="tabular-nums shrink-0 text-[10px] font-semibold text-slate-500 dark:text-slate-300">
                    {sharePct}%
                  </span>
                ) : null}
              </div>
            </div>
            <span className="tabular-nums w-12 shrink-0 text-right text-xs font-semibold text-slate-900 dark:text-slate-100">
              {valueFormatter(item.value)}
            </span>
          </div>
        );

        if (onItemClick) {
          return (
            <button
              key={item.key ?? `${item.name}-${idx}`}
              type="button"
              onClick={() => onItemClick(item)}
              className="w-full cursor-pointer rounded-lg text-left focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={item.key ?? `${item.name}-${idx}`} className="w-full">
            {inner}
          </div>
        );
      })}
    </div>
  );
}
