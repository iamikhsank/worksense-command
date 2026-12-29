import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatCountId, formatPercentId } from '../../lib/chartUtils';
import { cx } from '../../lib/utils';
import { ChartTooltip } from './ChartTooltip';

export interface DonutDatum {
  name: string;
  value: number;
  color: string;
}

export interface DonutChartProps {
  data: DonutDatum[];
  centerLabel?: string;
  height?: number;
  className?: string;
  footerText?: string;
  onSelectCategory?: (name: string) => void;
}

interface LabelRenderProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  outerRadius?: number;
  name?: string;
  percent?: number;
}

const RADIAN = Math.PI / 180;

const COMPACT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'ACTIVE',
  READY_CLOUD: 'CLOUD',
  READY_LOCAL: 'LOCAL',
  STAGING_DEPLOYED: 'STAGING',
  QA_PASSED: 'PASSED',
  APPROVED_PROD: 'APPROVED',
  QA_FAILED: 'FAILED',
  NEEDS_HUMAN_REVIEW: 'REVIEW',
  MERGED_DONE: 'MERGED',
  DROPPED: 'DROPPED',
  PAUSED: 'PAUSED',
  ARCHIVED: 'ARCHIVED'
};

function compactLabel(name: string): string {
  const key = name.trim().toUpperCase();
  if (COMPACT_STATUS_LABELS[key]) return COMPACT_STATUS_LABELS[key];
  return name.length > 8 ? `${name.slice(0, 7)}..` : name;
}

/**
 * Custom 3-point elbow leader line with >= 8px horizontal gap from tip to text.
 * Rendered only when slice count <= 3 so outer labels never collide or clip.
 */
function renderExplicitLabel({
  cx = 0,
  cy = 0,
  midAngle = 0,
  outerRadius = 0,
  name = '',
  percent = 0
}: LabelRenderProps) {
  if (percent < 0.05) return null;
  const cos = Math.cos(-midAngle * RADIAN);
  const sin = Math.sin(-midAngle * RADIAN);
  const isRight = cos >= 0;
  const sx = cx + (outerRadius + 4) * cos;
  const sy = cy + (outerRadius + 4) * sin;
  const mx = cx + (outerRadius + 15) * cos;
  const my = cy + (outerRadius + 15) * sin;
  const ex = mx + (isRight ? 12 : -12);
  const ey = my;
  const tx = ex + (isRight ? 8 : -8);
  const short = compactLabel(name);
  return (
    <g>
      <path
        d={`M${sx.toFixed(1)},${sy.toFixed(1)}L${mx.toFixed(1)},${my.toFixed(1)}L${ex.toFixed(1)},${ey.toFixed(1)}`}
        fill="none"
        stroke="#94a3b8"
        strokeWidth={1.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x={tx}
        y={ey}
        textAnchor={isRight ? 'start' : 'end'}
        dominantBaseline="central"
        className="fill-slate-700 text-[10.5px] font-semibold dark:fill-slate-200"
      >
        {`${short} ${Math.round(percent * 100)}%`}
      </text>
    </g>
  );
}

/**
 * Detailed Tremor Raw DonutChart (V3 Req 6):
 * - Proportional ring radius (outerRadius ~78%, innerRadius ~56%)
 * - labelLine={false} always; custom 3-point elbow with >= 8px gap when <= 3 slices
 * - Clean legend + interactive tooltip without colliding outer labels when > 3 slices
 */
export function DonutChart({
  data,
  centerLabel = 'Total',
  height = 228,
  className,
  footerText = 'Klik segmen atau legend untuk filter cepat',
  onSelectCategory
}: DonutChartProps) {
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const activeData = data.filter((d) => d.value > 0 && !hidden.has(d.name));
  const total = activeData.reduce((sum, item) => sum + item.value, 0);
  const showOuterLabels = activeData.length > 0 && activeData.length <= 3;

  const toggleCategory = (name: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else if (activeData.length > 1) next.add(name);
      return next;
    });
  };

  return (
    <div className={cx('flex min-w-0 flex-col gap-3', className)}>
      <div className="relative w-full min-w-0" style={{ height }}>
        <ResponsiveContainer width="100%" height={height} minWidth={0}>
          <PieChart
            margin={
              showOuterLabels
                ? { top: 18, right: 44, bottom: 18, left: 44 }
                : { top: 10, right: 16, bottom: 10, left: 16 }
            }
          >
            <Pie
              data={activeData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={showOuterLabels ? '54%' : '58%'}
              outerRadius={showOuterLabels ? '74%' : '82%'}
              paddingAngle={3}
              cornerRadius={4}
              strokeWidth={1.5}
              stroke="var(--surface)"
              label={showOuterLabels ? renderExplicitLabel : false}
              labelLine={false}
              isAnimationActive={false}
              onClick={(entry) => {
                if (onSelectCategory && entry?.name) {
                  onSelectCategory(String(entry.name));
                }
              }}
            >
              {activeData.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.color}
                  className={onSelectCategory ? 'cursor-pointer transition-opacity hover:opacity-85' : undefined}
                />
              ))}
            </Pie>
            <Tooltip
              content={
                <ChartTooltip
                  subtitle="Proporsi"
                  valueFormatter={(v) =>
                    `${formatCountId(v)} item (${total > 0 ? formatPercentId((v / total) * 100) : '0%'})`
                  }
                  footerText={footerText}
                />
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {formatCountId(total)}
          </span>
          <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
            {centerLabel}
          </span>
        </div>
      </div>

      {/* Tremor Raw interactive breakdown list */}
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/55 px-3 py-1 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/50">
        {data.map((item) => {
          const isMuted = hidden.has(item.name);
          const pct = total > 0 && !isMuted ? (item.value / total) * 100 : 0;
          return (
            <button
              key={item.name}
              type="button"
              onClick={() => toggleCategory(item.name)}
              className={cx(
                'flex min-h-[36px] w-full cursor-pointer items-center justify-between gap-2 py-1.5 text-left text-[11.5px] transition',
                isMuted
                  ? 'text-slate-400 line-through opacity-60 dark:text-slate-500'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white'
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color, opacity: isMuted ? 0.35 : 1 }}
                />
                <span className="truncate font-medium">{item.name}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2.5 tabular-nums">
                <span className="font-semibold text-slate-900 dark:text-white">{item.value}</span>
                <span className="w-10 rounded bg-slate-200/80 px-1 py-0.5 text-center text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {isMuted ? '0%' : `${Math.round(pct)}%`}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
