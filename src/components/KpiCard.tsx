import { cx } from '../lib/utils';
import { formatNumberId } from '../utils/format';
import { Icon, type IconName } from './Icon';
import { CategoryBar, type CategoryBarSegment } from './tremor/CategoryBar';
import { Sparkline } from './tremor/Sparkline';

export type KpiTone = 'neutral' | 'accent' | 'positive' | 'warning' | 'danger';

export interface KpiTickBarConfig {
  value: number;
  max: number;
  segments?: number;
  /** Optional threshold percentage (0-100) rendered as a darker perpendicular marker tick */
  thresholdPct?: number;
  /** Reverse semantic polarity (e.g. lower is better for retry count) */
  invertWarning?: boolean;
}

export interface KpiShareBarConfig {
  value: number;
  max: number;
}

export interface KpiDonutProgressConfig {
  value: number;
  max?: number;
  /** Optional short center label (defaults to rounded percentage) */
  label?: string;
}

export interface KpiCardProps {
  label: string;
  value: number | string;
  /** Muted target/unit suffix placed on the same baseline as the primary number (e.g. "/ 7", "/ 100") */
  targetSuffix?: string;
  /** Wordless compact baseline facts (e.g. "1 pending | 1 cloud" or "Avg 97 | target >= 90") */
  baseline?: string;
  /** Short 1-2 word semantic status pill on the baseline row */
  statusLabel?: string;
  /** Semantic tone: calm 'neutral' by default; warm 'warning'/'danger' only for real problems */
  tone?: KpiTone;
  /** Full explanation shown on hover/focus tooltip (never as a sentence inside the tile) */
  tooltip?: string;
  icon: IconName;
  /** Circular radial progress donut on the right side of the headline row */
  donutProgress?: KpiDonutProgressConfig;
  /** Vertical tick bar for goal/pacing metrics (dashboard-design target tile pattern) */
  tickBar?: KpiTickBarConfig;
  /** Slim 3px share track for part-of-total counts */
  shareBar?: KpiShareBarConfig;
  /** Segmented composition bar for multi-status totals */
  categorySegments?: CategoryBarSegment[];
  /** Word-sized sparkline without axes */
  sparkline?: number[];
  sparklineColor?: string;
  /** Active filter state when tile acts as a toggle/filter */
  selected?: boolean;
  onClick?: () => void;
}

const ICON_TONE_CLASS: Record<KpiTone, string> = {
  neutral:
    'bg-slate-100/90 text-slate-600 ring-slate-200/80 dark:bg-slate-800/90 dark:text-slate-300 dark:ring-slate-700',
  accent:
    'bg-blue-50 text-blue-700 ring-blue-200/70 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/25',
  positive:
    'bg-emerald-50 text-emerald-700 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25',
  warning:
    'bg-amber-50 text-amber-800 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25',
  danger:
    'bg-rose-50 text-rose-700 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25'
};

const PILL_TONE_CLASS: Record<KpiTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  accent: 'bg-blue-50 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200',
  positive: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200',
  warning: 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200',
  danger: 'bg-rose-100 text-rose-900 dark:bg-rose-950/80 dark:text-rose-200'
};

const BAR_FILL_CLASS: Record<KpiTone, string> = {
  neutral: 'bg-slate-600 dark:bg-slate-300',
  accent: 'bg-blue-600 dark:bg-blue-400',
  positive: 'bg-emerald-600 dark:bg-emerald-400',
  warning: 'bg-amber-600 dark:bg-amber-400',
  danger: 'bg-rose-600 dark:bg-rose-400'
};

const DONUT_STROKE_CLASS: Record<KpiTone, string> = {
  neutral: 'stroke-slate-700 dark:stroke-slate-200',
  accent: 'stroke-blue-600 dark:stroke-blue-400',
  positive: 'stroke-emerald-600 dark:stroke-emerald-400',
  warning: 'stroke-amber-600 dark:stroke-amber-400',
  danger: 'stroke-rose-600 dark:stroke-rose-400'
};

/**
 * Calm, wordless KPI Tile built on dashboard-design principles:
 * - Monochrome/quiet by default; warm hue only on genuine attention states
 * - Headline tabular number + optional target suffix on the same baseline
 * - Optional circular donut progress ring or sparkline
 * - Wordless compact facts + tooltip for explanations (zero sentences)
 * - Uniform bottom visual rail (24-tick target bar, 3px share bar, or CategoryBar)
 * - Soft tinted fill selection state with aria-pressed for interactive filter tiles
 */
export function KpiCard({
  label,
  value,
  targetSuffix,
  baseline,
  statusLabel,
  tone = 'neutral',
  tooltip,
  icon,
  donutProgress,
  tickBar,
  shareBar,
  categorySegments,
  sparkline,
  sparklineColor = '#2563eb',
  selected = false,
  onClick
}: KpiCardProps) {
  const formatted = typeof value === 'number' ? formatNumberId(value) : value;

  const tickCount = tickBar?.segments ?? 24;
  const tickRatio = tickBar && tickBar.max > 0 ? Math.max(0, Math.min(1, tickBar.value / tickBar.max)) : 0;
  const filledTicks = tickBar ? Math.round(tickRatio * tickCount) : 0;
  const thresholdIndex =
    tickBar && typeof tickBar.thresholdPct === 'number'
      ? Math.max(0, Math.min(tickCount - 1, Math.round((tickBar.thresholdPct / 100) * tickCount) - 1))
      : -1;

  const sharePct =
    shareBar && shareBar.max > 0
      ? Math.max(0, Math.min(100, Math.round((shareBar.value / shareBar.max) * 100)))
      : 0;

  const donutMax = donutProgress?.max ?? 100;
  const donutPct =
    donutProgress && donutMax > 0
      ? Math.max(0, Math.min(100, Math.round((donutProgress.value / donutMax) * 100)))
      : 0;
  const donutRadius = 17;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset = donutCircumference * (1 - donutPct / 100);

  const inner = (
    <div className="flex h-full min-h-[136px] flex-col justify-between gap-2.5 p-4 text-left">
      {/* Top row: Label + quiet icon square */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={cx(
            'truncate text-[12.5px] font-medium',
            selected ? 'text-slate-950 dark:text-white' : 'text-slate-600 dark:text-slate-300'
          )}
        >
          {label}
        </span>
        <span
          className={cx(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset',
            ICON_TONE_CLASS[tone]
          )}
        >
          <Icon name={icon} size={15} />
        </span>
      </div>

      {/* Middle row: Big tabular headline + same-baseline target suffix + optional donut progress or sparkline */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <span className="tabular-nums text-[28px] font-semibold leading-none tracking-[-0.03em] text-slate-950 dark:text-white">
            {formatted}
          </span>
          {targetSuffix ? (
            <span className="tabular-nums truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              {targetSuffix}
            </span>
          ) : null}
        </div>
        {donutProgress ? (
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center" aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
              <circle
                cx="22"
                cy="22"
                r={donutRadius}
                fill="none"
                strokeWidth="4.2"
                className="stroke-slate-200/90 dark:stroke-slate-800"
              />
              <circle
                cx="22"
                cy="22"
                r={donutRadius}
                fill="none"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeDasharray={donutCircumference}
                strokeDashoffset={donutOffset}
                className={cx('transition-[stroke-dashoffset] duration-300', DONUT_STROKE_CLASS[tone])}
              />
            </svg>
            <span className="tabular-nums absolute text-[10px] font-semibold text-slate-800 dark:text-slate-100">
              {donutProgress.label ?? `${donutPct}%`}
            </span>
          </div>
        ) : sparkline && sparkline.length > 1 ? (
          <div className="w-20 shrink-0">
            <Sparkline values={sparkline} color={sparklineColor} height={28} />
          </div>
        ) : null}
      </div>

      {/* Bottom section: Wordless baseline + status pill + uniform visual rail */}
      <div className="space-y-2">
        {baseline || statusLabel ? (
          <div className="flex items-center justify-between gap-2">
            <span className="tabular-nums truncate text-[11.5px] text-slate-600 dark:text-slate-300">
              {baseline ?? ''}
            </span>
            {statusLabel ? (
              <span
                className={cx(
                  'tabular-nums inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold',
                  PILL_TONE_CLASS[tone]
                )}
              >
                {statusLabel}
              </span>
            ) : null}
          </div>
        ) : null}

        {tickBar ? (
          <div
            aria-hidden="true"
            className="flex h-3.5 w-full items-center gap-[3px]"
          >
            {Array.from({ length: tickCount }).map((_, idx) => {
              const isFilled = idx < filledTicks;
              const isThreshold = idx === thresholdIndex;
              return (
                <span
                  key={idx}
                  className={cx(
                    'flex-1 rounded-[1.5px] transition-colors',
                    isThreshold
                      ? 'h-3.5 bg-slate-900 dark:bg-white'
                      : isFilled
                        ? cx('h-2.5', BAR_FILL_CLASS[tone])
                        : 'h-2 bg-slate-200/90 dark:bg-slate-800'
                  )}
                />
              );
            })}
          </div>
        ) : categorySegments && categorySegments.length > 0 ? (
          <CategoryBar segments={categorySegments} />
        ) : shareBar ? (
          <div
            aria-hidden="true"
            className="h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
          >
            <div
              className={cx('h-full rounded-full transition-[width]', BAR_FILL_CLASS[tone])}
              style={{ width: `${sharePct}%` }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );

  const shellClass = cx(
    'h-full w-full rounded-xl border transition-all duration-150',
    selected
      ? 'border-blue-600/40 bg-blue-600/[0.045] ring-1 ring-inset ring-blue-600/20 dark:border-blue-400/40 dark:bg-blue-500/10 dark:ring-blue-400/25'
      : 'border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900'
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        title={tooltip}
        className={cx(
          shellClass,
          'cursor-pointer hover:border-slate-300 hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
        )}
      >
        {inner}
      </button>
    );
  }

  return (
    <div title={tooltip} className={shellClass}>
      {inner}
    </div>
  );
}
