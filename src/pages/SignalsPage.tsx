import { useMemo, useState, type FormEvent } from 'react';
import { ChartCardHeader } from '../components/ChartCardHeader';
import { EmptyState } from '../components/EmptyState';
import { FormModal } from '../components/FormModal';
import { Icon } from '../components/Icon';
import { KpiCard } from '../components/KpiCard';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { TablePagination, paginateRows } from '../components/TablePagination';
import {
  Badge,
  BarChart,
  Button,
  Card,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRoot,
  TableRow
} from '../components/tremor';
import {
  BUILDER_OPTIONS,
  EXEC_TARGETS,
  POD_IDS,
  SIGNAL_CATEGORIES,
  SIGNAL_CATEGORY_COLORS,
  SIGNAL_PRIORITIES,
  SIGNAL_STATUS_OPTIONS
} from '../config/schema';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import type {
  ExecTarget,
  OwnerNotePrefill,
  PromoteSignalPayload,
  SignalRadarRow,
  SignalStatus
} from '../types';
import { parseWibTimestamp, safeText, safeUrl } from '../utils/format';

interface SignalsPageProps {
  signals: SignalRadarRow[];
  isAdmin: boolean;
  selectedSignal: SignalRadarRow | null;
  onSelectSignal: (item: SignalRadarRow | null) => void;
  onUpdateSignalStatus: (signalId: string, status: SignalStatus) => Promise<boolean>;
  onPromoteSignal: (payload: PromoteSignalPayload) => Promise<boolean>;
  onOpenOwnerNote: (prefill: OwnerNotePrefill) => void;
}

const ALL_SENTINEL = '__ALL__';

function getContextualPlatformLinks(category: string) {
  const key = category.toUpperCase();
  if (key === 'CONTENT') {
    return [
      { label: 'Buka LinkedIn', url: 'https://www.linkedin.com/', icon: 'linkedin' as const },
      { label: 'Buka Medium', url: 'https://medium.com/', icon: 'bookOpen' as const }
    ];
  }
  if (key === 'COMPETITOR') {
    return [
      { label: 'Buka Fastwork', url: 'https://fastwork.id/user/iamikhsan', icon: 'briefcase' as const },
      { label: 'Buka Lynk.id', url: 'https://lynk.id/', icon: 'store' as const },
      { label: 'Buka Shopee', url: 'https://shopee.co.id/', icon: 'shoppingBag' as const }
    ];
  }
  if (key === 'UI_REF') {
    return [{ label: 'Buka GitHub', url: 'https://github.com/iamikhsank', icon: 'github' as const }];
  }
  return [{ label: 'Buka GitHub', url: 'https://github.com/iamikhsank', icon: 'github' as const }];
}

export function SignalsPage({
  signals,
  isAdmin,
  selectedSignal,
  onSelectSignal,
  onUpdateSignalStatus,
  onPromoteSignal,
  onOpenOwnerNote
}: SignalsPageProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [podFilter, setPodFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Promote to Queue FormModal state
  const [promoteTarget, setPromoteTarget] = useState<SignalRadarRow | null>(null);
  const [promoteName, setPromoteName] = useState('');
  const [promotePod, setPromotePod] = useState('F05-FORGE');
  const [promoteBuilder, setPromoteBuilder] = useState('AppsScript_Builder');
  const [promoteExec, setPromoteExec] = useState<ExecTarget>('CLOUD_F01');
  const [promoteEst, setPromoteEst] = useState(30);
  const [promoteNotes, setPromoteNotes] = useState('');
  const [promoting, setPromoting] = useState(false);

  useBodyScrollLock(Boolean(selectedSignal));

  const stats = useMemo(() => {
    const total = signals.length;
    const newCount = signals.filter((s) => s.status.toUpperCase() === 'NEW').length;
    const highCount = signals.filter((s) => s.priority_score.toUpperCase() === 'HIGH').length;
    const queuedCount = signals.filter((s) => s.status.toUpperCase() === 'QUEUED').length;
    const withDataset = signals.filter((s) => Boolean(safeUrl(s.dataset_url))).length;
    return { total, newCount, highCount, queuedCount, withDataset };
  }, [signals]);

  const categoryChartData = useMemo(() => {
    return SIGNAL_CATEGORIES.map((cat) => ({
      name: cat,
      value: signals.filter((s) => s.category.toUpperCase() === cat).length,
      color: SIGNAL_CATEGORY_COLORS[cat] ?? '#64748b'
    }));
  }, [signals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...signals]
      .filter((row) => {
        if (categoryFilter && row.category.toUpperCase() !== categoryFilter) return false;
        if (podFilter && row.source_pod !== podFilter) return false;
        if (priorityFilter && row.priority_score.toUpperCase() !== priorityFilter) return false;
        if (statusFilter && row.status.toUpperCase() !== statusFilter) return false;
        if (!q) return true;
        const hay = [
          row.signal_id,
          row.source_pod,
          row.category,
          row.title,
          row.key_insight,
          row.status
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort(
        (a, b) =>
          parseWibTimestamp(b.created_at_wib) - parseWibTimestamp(a.created_at_wib) ||
          safeText(b.signal_id, '').localeCompare(safeText(a.signal_id, ''))
      );
  }, [signals, search, categoryFilter, podFilter, priorityFilter, statusFilter]);

  const paginated = useMemo(() => paginateRows(filtered, page, 10), [filtered, page]);
  const hasFilters = Boolean(search || categoryFilter || podFilter || priorityFilter || statusFilter);

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setPodFilter('');
    setPriorityFilter('');
    setStatusFilter('');
    setPage(1);
  };

  const handleStatusChange = async (signalId: string, nextStatus: SignalStatus) => {
    setUpdatingId(signalId);
    await onUpdateSignalStatus(signalId, nextStatus);
    setUpdatingId(null);
  };

  const openPromoteModal = (sig: SignalRadarRow) => {
    setPromoteTarget(sig);
    setPromoteName(sig.title);
    setPromotePod(sig.category === 'DATASET' ? 'F04-QUANT' : 'F05-FORGE');
    setPromoteBuilder(
      sig.category === 'DATASET'
        ? 'GSheet_Builder'
        : sig.category === 'CONTENT'
          ? 'PitchDeck_Builder'
          : 'AppsScript_Builder'
    );
    setPromoteExec('CLOUD_F01');
    setPromoteEst(30);
    setPromoteNotes(sig.key_insight || '');
  };

  const handlePromoteSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!promoteTarget) return;
    setPromoting(true);
    const ok = await onPromoteSignal({
      signal_id: promoteTarget.signal_id,
      project_name: promoteName.trim() || promoteTarget.title,
      owner_pod: promotePod,
      target_builder: promoteBuilder,
      exec_target: promoteExec,
      est_minutes: promoteEst,
      notes: promoteNotes.trim()
    });
    setPromoting(false);
    if (ok) {
      setPromoteTarget(null);
    }
  };

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        title="Market Intelligence"
        subtitle="Radar riset terpadu dari SIGNALS_RADAR (10/10 kolom): tren konten, kompetitor, dataset publik, dan referensi UI."
      />

      {/* KPI Strip */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Sinyal"
          value={stats.total}
          targetSuffix="temuan"
          baseline={`${stats.queuedCount} dipromosikan | ${stats.newCount} baru`}
          statusLabel={`${stats.queuedCount}/${stats.total}`}
          tone="neutral"
          tooltip="Seluruh temuan riset di SIGNALS_RADAR. Klik untuk reset filter."
          icon="signals"
          shareBar={{ value: stats.queuedCount, max: Math.max(1, stats.total) }}
          onClick={() => {
            setStatusFilter('');
            setPriorityFilter('');
            setCategoryFilter('');
            setPodFilter('');
            setSearch('');
            setPage(1);
          }}
        />
        <KpiCard
          label="Sinyal Baru"
          value={stats.newCount}
          targetSuffix={`/ ${stats.total}`}
          baseline="menunggu triase"
          statusLabel={stats.newCount > 0 ? 'Perlu review' : 'Bersih'}
          tone={stats.newCount > 0 ? 'warning' : 'neutral'}
          tooltip="Sinyal berstatus NEW yang belum direview Owner. Klik untuk filter NEW."
          icon="megaphone"
          selected={statusFilter === 'NEW'}
          shareBar={{ value: stats.newCount, max: Math.max(1, stats.total) }}
          onClick={() => {
            setStatusFilter(statusFilter === 'NEW' ? '' : 'NEW');
            setPage(1);
          }}
        />
        <KpiCard
          label="Prioritas HIGH"
          value={stats.highCount}
          targetSuffix={`/ ${stats.total}`}
          baseline="peluang utama"
          statusLabel="HIGH"
          tone="accent"
          tooltip="Sinyal berdampak tinggi untuk konten, produk, atau portofolio. Klik untuk filter HIGH."
          icon="alert"
          selected={priorityFilter === 'HIGH'}
          shareBar={{ value: stats.highCount, max: Math.max(1, stats.total) }}
          onClick={() => {
            setPriorityFilter(priorityFilter === 'HIGH' ? '' : 'HIGH');
            setPage(1);
          }}
        />
        <KpiCard
          label="Siap Dataset"
          value={stats.withDataset}
          targetSuffix={`/ ${stats.total}`}
          baseline="tautan terverifikasi"
          statusLabel="F04-QUANT"
          tone="neutral"
          tooltip="Sinyal yang disertai tautan dataset langsung di Google Drive. Klik untuk filter DATASET."
          icon="database"
          selected={categoryFilter === 'DATASET'}
          shareBar={{ value: stats.withDataset, max: Math.max(1, stats.total) }}
          onClick={() => {
            setCategoryFilter(categoryFilter === 'DATASET' ? '' : 'DATASET');
            setPage(1);
          }}
        />
      </section>

      {/* Category Distribution BarChart */}
      <Card>
        <ChartCardHeader
          icon="barChart"
          iconTone="blue"
          title="Distribusi Sinyal per Kategori"
          subtitle="Jumlah temuan riset pada kategori CONTENT, COMPETITOR, DATASET, dan UI_REF (klik batang untuk filter)"
          action={
            <Badge variant="default" className="tabular-nums">
              {signals.length} sinyal
            </Badge>
          }
        />
        <BarChart
          data={categoryChartData}
          layout="horizontal"
          height={180}
          seriesLabel="Sinyal"
          valueUnit="sinyal"
          footerText="Klik kategori untuk menyaring tabel Market Intelligence"
          onBarClick={(d) => {
            setCategoryFilter(d.name);
            setPage(1);
          }}
        />
      </Card>

      {/* Main Signals Table Card */}
      <Card>
        <ChartCardHeader
          icon="signals"
          iconTone="emerald"
          title="Daftar Temuan SIGNALS_RADAR"
          subtitle="Urutan terbaru ke lama (WIB) dengan tautan langsung Dokumen, Dataset, dan aksi Promosikan ke Queue."
          action={
            <Badge variant="neutral" className="tabular-nums">
              {filtered.length} sinyal
            </Badge>
          }
        />

        {/* Search + 4 Filters */}
        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari ID, judul, insight, atau pod..."
            />
          </div>

          <Select
            value={categoryFilter || ALL_SENTINEL}
            onValueChange={(val) => {
              setCategoryFilter(val === ALL_SENTINEL ? '' : val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter kategori sinyal">
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SENTINEL}>Semua Kategori</SelectItem>
              {SIGNAL_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={podFilter || ALL_SENTINEL}
            onValueChange={(val) => {
              setPodFilter(val === ALL_SENTINEL ? '' : val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter pod sumber">
              <SelectValue placeholder="Semua Pod" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SENTINEL}>Semua Pod</SelectItem>
              {POD_IDS.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={priorityFilter || ALL_SENTINEL}
            onValueChange={(val) => {
              setPriorityFilter(val === ALL_SENTINEL ? '' : val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter prioritas">
              <SelectValue placeholder="Semua Prioritas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SENTINEL}>Semua Prioritas</SelectItem>
              {SIGNAL_PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-1.5">
            <Select
              value={statusFilter || ALL_SENTINEL}
              onValueChange={(val) => {
                setStatusFilter(val === ALL_SENTINEL ? '' : val);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter status sinyal">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_SENTINEL}>Semua Status</SelectItem>
                {SIGNAL_STATUS_OPTIONS.map((st) => (
                  <SelectItem key={st} value={st}>
                    {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Reset
              </Button>
            ) : null}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon="signals"
            title="Tidak ada sinyal yang cocok"
            description="Ubah filter pencarian atau tunggu jadwal eksekusi Scout Pod berikutnya."
            actionLabel={hasFilters ? 'Reset Filter' : undefined}
            onAction={hasFilters ? resetFilters : undefined}
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <TableRoot>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>ID &amp; Waktu WIB</TableHeaderCell>
                      <TableHeaderCell>Sumber &amp; Kategori</TableHeaderCell>
                      <TableHeaderCell>Judul &amp; Key Insight</TableHeaderCell>
                      <TableHeaderCell>Prioritas</TableHeaderCell>
                      <TableHeaderCell>Status</TableHeaderCell>
                      <TableHeaderCell className="text-right">Tautan &amp; Aksi</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paginated.items.map((row) => {
                      const docHref = safeUrl(row.file_url);
                      const dsHref = safeUrl(row.dataset_url);
                      const busy = updatingId === row.signal_id;
                      return (
                        <TableRow key={row.signal_id}>
                          <TableCell>
                            <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                              {row.signal_id}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                              {safeText(row.created_at_wib)} WIB
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                              {safeText(row.source_pod)}
                            </div>
                            <div className="mt-1">
                              <StatusBadge value={row.category} compact dot={false} />
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[320px]">
                            <div className="line-clamp-1 font-semibold text-slate-900 dark:text-white">
                              {safeText(row.title)}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                              {safeText(row.key_insight)}
                            </p>
                          </TableCell>
                          <TableCell>
                            <StatusBadge value={row.priority_score} compact dot={false} />
                          </TableCell>
                          <TableCell>
                            {isAdmin ? (
                              <select
                                aria-label={`Ubah status ${row.signal_id}`}
                                value={row.status}
                                disabled={busy}
                                onChange={(e) =>
                                  void handleStatusChange(
                                    row.signal_id,
                                    e.target.value as SignalStatus
                                  )
                                }
                                className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {SIGNAL_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <StatusBadge value={row.status} />
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {docHref ? (
                                <a
                                  href={docHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300"
                                >
                                  Dokumen
                                  <Icon name="externalLink" size={11} />
                                </a>
                              ) : null}
                              {dsHref ? (
                                <a
                                  href={dsHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                                >
                                  Dataset
                                  <Icon name="externalLink" size={11} />
                                </a>
                              ) : null}
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => onSelectSignal(row)}
                              >
                                Detail
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableRoot>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {paginated.items.map((row) => {
                const docHref = safeUrl(row.file_url);
                const dsHref = safeUrl(row.dataset_url);
                return (
                  <div
                    key={`ms-${row.signal_id}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                        {row.signal_id}
                      </span>
                      <StatusBadge value={row.status} compact />
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {safeText(row.title)}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {safeText(row.key_insight)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral">{row.source_pod}</Badge>
                      <StatusBadge value={row.category} compact dot={false} />
                      <StatusBadge value={row.priority_score} compact dot={false} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {docHref ? (
                        <a
                          href={docHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-blue-700 dark:border-slate-700 dark:bg-slate-950 dark:text-blue-300"
                        >
                          Dokumen
                          <Icon name="externalLink" size={13} />
                        </a>
                      ) : null}
                      {dsHref ? (
                        <a
                          href={dsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                        >
                          Dataset
                          <Icon name="externalLink" size={13} />
                        </a>
                      ) : null}
                      <Button
                        variant="primary"
                        size="sm"
                        className="min-h-[44px] flex-1"
                        onClick={() => onSelectSignal(row)}
                      >
                        Detail
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <TablePagination
              page={paginated.page}
              total={filtered.length}
              pageSize={10}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Signal Detail Drawer (Req 1 & Req 12 contextual links + Tambah Catatan + Promote) */}
      {selectedSignal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail sinyal ${selectedSignal.signal_id}`}
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => onSelectSignal(null)}
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl dark:bg-[#0C111D]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                    {selectedSignal.signal_id}
                  </span>
                  <StatusBadge value={selectedSignal.category} compact dot={false} />
                  <StatusBadge value={selectedSignal.priority_score} compact dot={false} />
                  <StatusBadge value={selectedSignal.status} compact />
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-slate-950 dark:text-white">
                  {safeText(selectedSignal.title)}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {safeText(selectedSignal.source_pod)} &middot; {safeText(selectedSignal.created_at_wib)} WIB
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail sinyal"
                onClick={() => onSelectSignal(null)}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="thin-scroll flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Key Insight
                </h4>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                  {safeText(selectedSignal.key_insight)}
                </p>
              </div>

              {/* Direct Links */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {safeUrl(selectedSignal.file_url) ? (
                  <a
                    href={safeUrl(selectedSignal.file_url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
                  >
                    <Icon name="file" size={15} />
                    <span>Buka Dokumen Riset</span>
                    <Icon name="externalLink" size={13} />
                  </a>
                ) : null}
                {safeUrl(selectedSignal.dataset_url) ? (
                  <a
                    href={safeUrl(selectedSignal.dataset_url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                  >
                    <Icon name="database" size={15} />
                    <span>Buka Dataset Publik</span>
                    <Icon name="externalLink" size={13} />
                  </a>
                ) : null}
              </div>

              {/* Contextual Platform Quick Launch (Req 12) */}
              <div className="rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Aksi Cepat Kanal ({selectedSignal.category})
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {getContextualPlatformLinks(selectedSignal.category).map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Icon name={item.icon} size={14} />
                      <span>{item.label}</span>
                      <Icon name="externalLink" size={12} />
                    </a>
                  ))}
                </div>
              </div>

              {/* Admin Controls */}
              {isAdmin ? (
                <div className="space-y-3 rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 dark:border-blue-900/70 dark:bg-blue-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Kontrol Admin Signal
                    </h4>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        onOpenOwnerNote({
                          target_pod: selectedSignal.source_pod,
                          related_item_id: selectedSignal.signal_id,
                          priority: 'HIGH'
                        })
                      }
                    >
                      <Icon name="notes" size={13} />
                      Tambah Catatan
                    </Button>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                      Status Triase Signal
                    </label>
                    <select
                      value={selectedSignal.status}
                      disabled={updatingId === selectedSignal.signal_id}
                      onChange={(e) =>
                        void handleStatusChange(
                          selectedSignal.signal_id,
                          e.target.value as SignalStatus
                        )
                      }
                      className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {SIGNAL_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedSignal.status.toUpperCase() !== 'QUEUED' ? (
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => openPromoteModal(selectedSignal)}
                    >
                      <Icon name="plus" size={15} />
                      Promosikan ke Delivery Pipeline (Queue)
                    </Button>
                  ) : (
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      Sinyal ini sudah dipromosikan ke BUILDER_QUEUE.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Promote Signal to Queue FormModal */}
      <FormModal
        open={Boolean(promoteTarget)}
        title="Promosikan Sinyal ke Delivery Pipeline"
        subtitle="Membuat baris baru di BUILDER_QUEUE (status PENDING) dan mengubah status sinyal menjadi QUEUED."
        onClose={() => setPromoteTarget(null)}
      >
        <form onSubmit={handlePromoteSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
              Nama Proyek Baru
            </label>
            <Input
              value={promoteName}
              onChange={(e) => setPromoteName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Owner Pod
              </label>
              <select
                value={promotePod}
                onChange={(e) => setPromotePod(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {POD_IDS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Target Builder
              </label>
              <select
                value={promoteBuilder}
                onChange={(e) => setPromoteBuilder(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {BUILDER_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Jalur Eksekusi
              </label>
              <select
                value={promoteExec}
                onChange={(e) => setPromoteExec(e.target.value as ExecTarget)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {EXEC_TARGETS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Estimasi Menit
              </label>
              <Input
                type="number"
                min={0}
                max={1440}
                value={promoteEst}
                onChange={(e) => setPromoteEst(Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
              Catatan Tambahan
            </label>
            <textarea
              rows={3}
              value={promoteNotes}
              onChange={(e) => setPromoteNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Button type="button" variant="secondary" onClick={() => setPromoteTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={promoting}>
              {promoting ? 'Memproses...' : 'Konfirmasi Promosi'}
            </Button>
          </div>
        </form>
      </FormModal>
    </div>
  );
}
