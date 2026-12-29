import { cx } from '../../lib/utils';
import { Tooltip } from './Tooltip';

export interface TrackerBlockProps {
  key?: string;
  color: string;
  tooltip: string;
}

export interface TrackerProps {
  data: TrackerBlockProps[];
  className?: string;
}

export function Tracker({ data, className }: TrackerProps) {
  if (data.length === 0) {
    return (
      <div className={cx('flex h-7 w-full items-center gap-0.5 rounded-md bg-slate-100 px-2 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-300', className)}>
        Belum ada data status
      </div>
    );
  }
  return (
    <div className={cx('group flex h-7 w-full items-center gap-1', className)}>
      {data.map((item, idx) => (
        <Tooltip key={item.key ?? `${idx}-${item.tooltip}`} content={item.tooltip}>
          <span
            tabIndex={0}
            aria-label={item.tooltip}
            className={cx(
              'h-full flex-1 rounded-[4px] transition-all duration-150 hover:scale-y-110 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-blue-500',
              item.color
            )}
          />
        </Tooltip>
      ))}
    </div>
  );
}
