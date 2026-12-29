import { useId } from 'react';
import {
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { buildSafeMaxDomain, formatCountId } from '../../lib/chartUtils';
import { cx } from '../../lib/utils';
import { ChartTooltip } from './ChartTooltip';

export interface BarChartDatum {
  name: string;
  value: number;
  color: string;
  subtitle?: string;
}

export interface BarChartProps {
  data: BarChartDatum[];
  layout?: 'horizontal' | 'vertical';
  sortKey?: string;
  seriesLabel?: string;
  valueUnit?: string;
  footerText?: string;
  height?: number;
  showValueLabels?: boolean;
  referenceLine?: { value: number; label: string; color?: string };
  className?: string;
  onBarClick?: (datum: BarChartDatum) => void;
}

/**
 * Detailed Tremor Raw BarChart over Recharts 3.11.1:
 * - Clean gradient bars with balanced column width (no noisy tall column tracks)
 * - Direct value LabelList on bars with tabular-nums
 * - Optional ReferenceLine (e.g. QA threshold >= 90)
 * - Direct-child <Bar />, isAnimationActive={false}, callback numeric domain
 */
export function BarChart({
  data,
  layout = 'vertical',
  sortKey = 'default',
  seriesLabel = 'Jumlah',
  valueUnit = 'item',
  footerText = 'Klik batang untuk memfilter daftar',
  height = 260,
  showValueLabels = true,
  referenceLine,
  className,
  onBarClick
}: BarChartProps) {
  const uid = useId().replace(/:/g, '');
  const safeDomain = buildSafeMaxDomain(1.25, 2);
  const isVertical = layout === 'vertical';
  const computedHeight = isVertical ? Math.max(height, data.length * 46 + 44) : height;
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className={cx('w-full min-w-0', className)} style={{ height: computedHeight }}>
      <ResponsiveContainer width="100%" height={computedHeight} minWidth={0}>
        <RechartsBarChart
          key={sortKey}
          data={data}
          layout={isVertical ? 'vertical' : 'horizontal'}
          barCategoryGap={isVertical ? '24%' : '26%'}
          margin={
            isVertical
              ? { top: 8, right: 42, left: 4, bottom: 6 }
              : { top: 22, right: 20, left: -12, bottom: 8 }
          }
        >
          <defs>
            {data.map((entry, idx) => (
              <linearGradient
                key={`${uid}-grad-${idx}`}
                id={`${uid}-grad-${idx}`}
                x1="0"
                y1="0"
                x2={isVertical ? '1' : '0'}
                y2={isVertical ? '0' : '1'}
              >
                <stop offset="0%" stopColor={entry.color} stopOpacity={isVertical ? 0.82 : 1} />
                <stop offset="100%" stopColor={entry.color} stopOpacity={isVertical ? 1 : 0.78} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            className="stroke-slate-200/75 dark:stroke-slate-800"
            horizontal={!isVertical}
            vertical={isVertical}
          />
          {isVertical ? (
            <XAxis
              type="number"
              allowDecimals={false}
              domain={safeDomain}
              tick={{ fontSize: 11 }}
              className="fill-slate-500 dark:fill-slate-400"
              axisLine={false}
              tickLine={false}
            />
          ) : (
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fontWeight: 500 }}
              tickMargin={8}
              className="fill-slate-600 dark:fill-slate-300"
              axisLine={false}
              tickLine={false}
            />
          )}
          {isVertical ? (
            <YAxis
              type="category"
              dataKey="name"
              width={136}
              tick={{ fontSize: 11, fontWeight: 500 }}
              className="fill-slate-700 dark:fill-slate-200"
              axisLine={false}
              tickLine={false}
            />
          ) : (
            <YAxis
              allowDecimals={false}
              domain={referenceLine ? [0, Math.max(100, referenceLine.value)] : safeDomain}
              tick={{ fontSize: 11 }}
              className="fill-slate-500 dark:fill-slate-400"
              axisLine={false}
              tickLine={false}
            />
          )}
          {referenceLine ? (
            <ReferenceLine
              y={isVertical ? undefined : referenceLine.value}
              x={isVertical ? referenceLine.value : undefined}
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
            cursor={{ fill: 'rgba(148, 163, 184, 0.08)', radius: 8 }}
            content={
              <ChartTooltip
                subtitle={valueUnit}
                valueFormatter={(v) => {
                  const pct = total > 0 && valueUnit === 'item' ? ` (${Math.round((v / total) * 100)}%)` : '';
                  return `${formatCountId(v)} ${valueUnit}${pct}`;
                }}
                footerText={footerText}
              />
            }
          />
          <Bar
            dataKey="value"
            name={seriesLabel}
            radius={isVertical ? [0, 8, 8, 0] : [8, 8, 0, 0]}
            maxBarSize={isVertical ? 28 : 48}
            background={isVertical ? { fill: 'rgba(148, 163, 184, 0.08)', radius: 6 } : undefined}
            isAnimationActive={false}
            onClick={(entry) => {
              if (onBarClick && entry?.payload) {
                onBarClick(entry.payload as BarChartDatum);
              }
            }}
          >
            {data.map((entry, idx) => (
              <Cell
                key={`${entry.name}-${idx}`}
                fill={`url(#${uid}-grad-${idx})`}
                className={onBarClick ? 'cursor-pointer transition-opacity hover:opacity-90' : undefined}
              />
            ))}
            {showValueLabels ? (
              <LabelList
                dataKey="value"
                position={isVertical ? 'right' : 'top'}
                offset={8}
                formatter={(val: unknown) => {
                  const n = Number(val);
                  return Number.isFinite(n) ? formatCountId(n) : '';
                }}
                className="fill-slate-700 text-[11.5px] font-semibold tabular-nums dark:fill-slate-200"
              />
            ) : null}
          </Bar>
        </RechartsBarChart>
      </ResponsiveContainer>
    </div>
  );
}
