import { useId } from 'react';
import {
  Area,
  AreaChart as RechartsAreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { buildSafeMaxDomain, formatCountId } from '../../lib/chartUtils';
import { cx } from '../../lib/utils';
import { ChartTooltip } from './ChartTooltip';

export interface AreaSeriesConfig {
  key: string;
  label: string;
  color: string;
}

export interface AreaChartProps {
  data: Record<string, string | number>[];
  indexKey: string;
  series: AreaSeriesConfig[];
  height?: number;
  valueUnit?: string;
  footerText?: string;
  showTotal?: boolean;
  showLegend?: boolean;
  referenceLine?: { value: number; label: string; color?: string };
  className?: string;
}

/**
 * Detailed Tremor Raw AreaChart over Recharts 3.11.1:
 * - Built-in series legend with latest/total summary badges
 * - Multi-stop gradient fills, dashed active cursor, glowing active dots
 * - Generous X-axis padding so 2-point series never hug chart borders
 */
export function AreaChart({
  data,
  indexKey,
  series,
  height = 250,
  valueUnit = 'item',
  footerText = 'Tren aktivitas harian WIB',
  showTotal = false,
  showLegend = true,
  referenceLine,
  className
}: AreaChartProps) {
  const uid = useId().replace(/:/g, '');
  const safeDomain = buildSafeMaxDomain(1.25, 2);

  return (
    <div className={cx('w-full min-w-0', className)}>
      {showLegend && series.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {series.map((s) => {
            const sum = data.reduce((acc, row) => acc + (Number(row[s.key]) || 0), 0);
            return (
              <div
                key={s.key}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-xs dark:border-slate-800 dark:bg-slate-900/70"
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span className="font-medium text-slate-700 dark:text-slate-200">{s.label}</span>
                <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                  {formatCountId(sum)}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="w-full min-w-0" style={{ height }}>
        <ResponsiveContainer width="100%" height={height} minWidth={0}>
          <RechartsAreaChart data={data} margin={{ top: 14, right: 20, left: -12, bottom: 6 }}>
            <defs>
              {series.map((s) => (
                <linearGradient key={`${uid}-${s.key}`} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
                  <stop offset="65%" stopColor={s.color} stopOpacity={0.08} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0.01} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              className="stroke-slate-200/75 dark:stroke-slate-800"
              vertical={false}
            />
            <XAxis
              dataKey={indexKey}
              tick={{ fontSize: 11, fontWeight: 500 }}
              tickMargin={8}
              className="fill-slate-600 dark:fill-slate-300"
              axisLine={false}
              tickLine={false}
              padding={{ left: 28, right: 28 }}
            />
            <YAxis
              allowDecimals={false}
              domain={safeDomain}
              tick={{ fontSize: 11 }}
              className="fill-slate-500 dark:fill-slate-400"
              axisLine={false}
              tickLine={false}
            />
            {referenceLine ? (
              <ReferenceLine
                y={referenceLine.value}
                stroke={referenceLine.color ?? '#059669'}
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: referenceLine.label,
                  position: 'insideTopRight',
                  fill: referenceLine.color ?? '#059669',
                  fontSize: 10.5,
                  fontWeight: 600
                }}
              />
            ) : null}
            <Tooltip
              cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 4' }}
              content={
                <ChartTooltip
                  subtitle="WIB"
                  showTotal={showTotal}
                  valueFormatter={(v) => `${formatCountId(v)} ${valueUnit}`}
                  footerText={footerText}
                />
              }
            />
            {series.map((s) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2.5}
                fill={`url(#${uid}-${s.key})`}
                isAnimationActive={false}
                dot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: s.color }}
                activeDot={{ r: 6, strokeWidth: 2.5, stroke: '#ffffff', fill: s.color }}
              />
            ))}
          </RechartsAreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
