export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export function paginateRows<T>(rows: T[], requestedPage: number, pageSize = 10): PaginatedResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const page = Math.min(totalPages, Math.max(1, Math.floor(requestedPage || 1)));
  const startOffset = (page - 1) * safeSize;
  const items = rows.slice(startOffset, startOffset + safeSize);
  const startIndex = total === 0 ? 0 : startOffset + 1;
  const endIndex = total === 0 ? 0 : startOffset + items.length;
  return { items, page, pageSize: safeSize, total, totalPages, startIndex, endIndex };
}

function buildPageList(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(totalPages - 1, current + 1);
  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

interface TablePaginationProps {
  page: number;
  pageSize?: number;
  total: number;
  onPageChange: (page: number) => void;
  unitLabel?: string;
}

export function TablePagination({
  page,
  pageSize = 10,
  total,
  onPageChange,
  unitLabel = 'data'
}: TablePaginationProps) {
  if (total === 0) return null;
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const safePage = Math.min(totalPages, Math.max(1, page));
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(total, safePage * pageSize);
  const pageList = buildPageList(safePage, totalPages);

  return (
    <div className="flex flex-col gap-2 border-t border-slate-100 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 sm:flex-row sm:items-center sm:justify-between">
      <p className="tabular-nums">
        Menampilkan <strong className="font-semibold text-slate-900 dark:text-white">{start}-{end}</strong> dari{' '}
        <strong className="font-semibold text-slate-900 dark:text-white">{total}</strong> {unitLabel}
      </p>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-1">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 md:min-h-[32px] md:min-w-[32px] md:px-2.5 md:py-1 ${
            safePage <= 1
              ? 'cursor-not-allowed opacity-45'
              : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          Prev
        </button>
        {pageList.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span key={`el-${idx}`} className="px-1.5 text-slate-500 dark:text-slate-400">
              ...
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              className={`tabular-nums inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border px-2.5 py-1.5 text-xs font-medium transition md:min-h-[32px] md:min-w-[32px] md:px-2 md:py-1 ${
                entry === safePage
                  ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-700 dark:bg-blue-700 dark:text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {entry}
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 md:min-h-[32px] md:min-w-[32px] md:px-2.5 md:py-1 ${
            safePage >= totalPages
              ? 'cursor-not-allowed opacity-45'
              : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          Next
        </button>
      </div>
    </div>
  );
}
