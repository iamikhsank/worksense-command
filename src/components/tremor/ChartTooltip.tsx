import { cx } from '../../lib/utils';

export interface ChartTooltipItem {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipItem[];
  label?: string | number;
  subtitle?: string;
  valueFormatter?: (value: number) => string;
  labelFormatter?: (label: string) => string;
  showTotal?: boolean;
  showShare?: boolean;
  footerHint?: string;
  footerText?: string;
  className?: string;
}

export function ChartTooltip({
  active,
  payload,
  label,
  subtitle,
  valueFormatter = (v) => String(v),
  labelFormatter,
  showTotal = false,
  showShare = true,
  footerHint,
  footerText,
  className
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const firstItem = payload[0];
  const rawLabel =
    label !== undefined && label !== null && String(label).trim() !== ''
      ? String(label)
      : String(firstItem?.name ?? firstItem?.dataKey ?? '');
  const titleText = labelFormatter ? labelFormatter(rawLabel) : rawLabel;

  const numericTotal = payload.reduce((acc, item) => {
    const n = typeof item.value === 'number' ? item.value : Number(item.value ?? 0);
    return acc + (Number.isFinite(n) ? n : 0);
  }, 0);

  return (
    <div
      className={cx(
        'chart-tooltip-glass min-w-[205px] max-w-[280px] overflow-hidden rounded-xl text-xs text-slate-900 dark:text-slate-100',
        className
      )}
    >
      {titleText ? (
        <div className="border-b border-slate-200/75 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/65">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11.5px] font-semibold tracking-tight text-slate-900 dark:text-white">
              {titleText}
            </span>
            {payload.length > 1 ? (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-slate-200 dark:text-slate-950">
                {payload.length} seri
              </span>
            ) : null}
          </div>
          {subtitle ? (
            <p className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">{subtitle}</p>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-1.5 px-3 py-2.5">
        {payload.map((entry, idx) => {
          const numVal = typeof entry.value === 'number' ? entry.value : Number(entry.value ?? 0);
          const formatted = Number.isFinite(numVal) ? valueFormatter(numVal) : String(entry.value ?? '-');
          const swatch =
            entry.color ||
            (typeof entry.payload?.fill === 'string' ? entry.payload.fill : undefined) ||
            '#2563EB';
          const sharePct =
            showShare && payload.length > 1 && numericTotal > 0 && Number.isFinite(numVal)
              ? Math.round((numVal / numericTotal) * 100)
              : null;

          return (
            <div key={`${entry.dataKey ?? idx}-${idx}`} className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                  style={{ backgroundColor: swatch }}
                />
                <span className="truncate text-[11.5px] font-medium text-slate-600 dark:text-slate-300">
                  {String(entry.name ?? entry.dataKey ?? 'Nilai')}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="tabular-nums text-[12px] font-semibold text-slate-900 dark:text-white">
                  {formatted}
                </span>
                {sharePct !== null ? (
                  <span className="tabular-nums rounded bg-slate-100 px-1 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {sharePct}%
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}

        {showTotal && payload.length > 1 ? (
          <div className="mt-1.5 flex items-center justify-between border-t border-slate-200/80 pt-1.5 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Total
            </span>
            <span className="tabular-nums text-[12px] font-bold text-slate-900 dark:text-white">
              {valueFormatter(numericTotal)}
            </span>
          </div>
        ) : null}
      </div>

      {(footerHint || footerText) ? (
        <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[10px] font-medium text-slate-500 dark:border-slate-800/80 dark:bg-slate-950/45 dark:text-slate-400">
          {footerHint || footerText}
        </div>
      ) : null}
    </div>
  );
}
