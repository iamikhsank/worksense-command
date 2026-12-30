import { useEffect, useMemo, useState, type FormEvent } from 'react';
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
  Button,
  Card,
  CategoryBar,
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
  ATTENTION_STATUSES,
  BUILDER_OPTIONS,
  EXEC_TARGETS,
  POD_IDS,
  QUEUE_STATUS_OPTIONS
} from '../config/schema';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import type {
  ApproveProductionPayload,
  BuilderQueueRow,
  CreateQueuePayload,
  ExecTarget,
  OwnerNotePrefill,
  QaLogRow,
  QueueStatus,
  UpdateQueueStatusPayload
} from '../types';
import {
  exportQueueToCsv,
  formatNowWib,
  hasApprovedByOwnerTag,
  hasBriefReadyTag,
  hasFixRequiredTag,
  hasNotApprovedByOwnerTag,
  parseWibTimestamp,
  resolveQueueAudit,
  safeNumber,
  safeText,
  safeUrl
} from '../utils/format';

interface QueuePageProps {
  queue: BuilderQueueRow[];
  qaLogs: QaLogRow[];
  isAdmin: boolean;
  initialStatusFilter: string;
  initialPodFilter: string;
  selectedItem: BuilderQueueRow | null;
  onSelectItem: (item: BuilderQueueRow | null) => void;
  onCreateItem: (payload: CreateQueuePayload) => Promise<boolean>;
  onUpdateQueue: (payload: UpdateQueueStatusPayload) => Promise<boolean>;
  onApproveProduction: (payload: ApproveProductionPayload) => Promise<boolean>;
  onOpenOwnerNote: (prefill: OwnerNotePrefill) => void;
}

const ALL_SENTINEL = '__ALL__';

const DEFAULT_FORM: CreateQueuePayload = {
  project_name: '',
  owner_pod: 'F05-FORGE',
  target_builder: 'AppsScript_Builder',
  exec_target: 'CLOUD_F01',
  est_minutes: 0,
  staging_url: '-',
  spec_path: '',
  notes: ''
};

export function QueuePage({
  queue,
  qaLogs,
  isAdmin,
  initialStatusFilter,
  initialPodFilter,
  selectedItem,
  onSelectItem,
  onCreateItem,
  onUpdateQueue,
  onApproveProduction,
  onOpenOwnerNote
}: QueuePageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [podFilter, setPodFilter] = useState(initialPodFilter);
  const [execFilter, setExecFilter] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'created'>('updated');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateQueuePayload>(DEFAULT_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Detail Drawer editable fields (Req 2)
  const [drawerStatus, setDrawerStatus] = useState<QueueStatus>('PENDING');
  const [drawerNotes, setDrawerNotes] = useState('');
  const [drawerSaving, setDrawerSaving] = useState(false);

  // 1-Click Approve for Production modal state
  const [approvalTarget, setApprovalTarget] = useState<BuilderQueueRow | null>(null);
  const [approvalNote, setApprovalNote] = useState('');
  const [approvalSaving, setApprovalSaving] = useState(false);

  // Not Approved / Rejection modal state
  const [rejectTarget, setRejectTarget] = useState<BuilderQueueRow | null>(null);
  const [rejectStatus, setRejectStatus] = useState<'NEEDS_HUMAN_REVIEW' | 'QA_FAILED'>(
    'NEEDS_HUMAN_REVIEW'
  );
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSaving, setRejectSaving] = useState(false);

  useBodyScrollLock(Boolean(selectedItem || approvalTarget || rejectTarget));

  const latestQaPassedByQueueId = useMemo(() => {
    const map = new Map<string, QaLogRow>();
    const sorted = [...qaLogs]
      .filter((log) => safeText(log.verdict, '').toUpperCase() === 'QA_PASSED')
      .sort(
        (a, b) =>
          parseWibTimestamp(b.checked_at_wib) - parseWibTimestamp(a.checked_at_wib) ||
          safeText(b.qa_id, '').localeCompare(safeText(a.qa_id, ''))
      );
    for (const log of sorted) {
      if (!map.has(log.queue_id)) {
        map.set(log.queue_id, log);
      }
    }
    return map;
  }, [qaLogs]);

  useEffect(() => {
    if (!selectedItem) return;
    setDrawerStatus((selectedItem.status as QueueStatus) || 'PENDING');
    setDrawerNotes(selectedItem.notes || '');
  }, [selectedItem]);

  const pipelineStats = useMemo(() => {
    const total = queue.length;
    const passed = queue.filter(
      (q) =>
        q.status === 'QA_PASSED' ||
        q.status === 'APPROVED_PROD' ||
        q.status === 'MERGED_DONE'
    ).length;
    const cloud = queue.filter(
      (q) => q.status === 'READY_CLOUD' || q.status === 'STAGING_DEPLOYED'
    ).length;
    const local = queue.filter((q) => q.status === 'READY_LOCAL').length;
    const pending = queue.filter((q) => q.status === 'PENDING').length;
    const attention = queue.filter((q) => ATTENTION_STATUSES.has(q.status)).length;
    const totalRetries = queue.reduce((sum, q) => sum + safeNumber(q.retry_count), 0);
    const avgRetry = total > 0 ? (totalRetries / total).toFixed(1) : '0.0';
    return { total, passed, cloud, local, pending, attention, avgRetry };
  }, [queue]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...queue]
      .filter((row) => {
        if (statusFilter && row.status !== statusFilter) return false;
        if (podFilter && row.owner_pod !== podFilter) return false;
        if (execFilter && row.exec_target !== execFilter) return false;
        if (!q) return true;
        const haystack = [
          row.queue_id,
          row.project_name,
          row.owner_pod,
          row.target_builder,
          row.spec_path,
          row.notes,
          row.updated_by
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (sortBy === 'updated') {
          const ua = resolveQueueAudit(a);
          const ub = resolveQueueAudit(b);
          return (
            ub.updatedMs - ua.updatedMs ||
            ub.createdMs - ua.createdMs ||
            safeText(b.queue_id, '').localeCompare(safeText(a.queue_id, ''))
          );
        }
        return (
          parseWibTimestamp(b.created_at_wib) - parseWibTimestamp(a.created_at_wib) ||
          safeText(b.queue_id, '').localeCompare(safeText(a.queue_id, ''))
        );
      });
  }, [queue, search, statusFilter, podFilter, execFilter, sortBy]);

  const paginated = useMemo(() => paginateRows(filtered, page, 10), [filtered, page]);
  const hasActiveFilters = Boolean(search || statusFilter || podFilter || execFilter);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPodFilter('');
    setExecFilter('');
    setPage(1);
  };

  const handleExport = () => {
    const csv = exportQueueToCsv(
      filtered.map((r) => {
        const audit = resolveQueueAudit(r);
        return {
          queue_id: r.queue_id,
          created_at_wib: r.created_at_wib,
          updated_at_wib: audit.updatedAtWib,
          updated_by: audit.updatedBy,
          project_name: r.project_name,
          owner_pod: r.owner_pod,
          target_builder: r.target_builder,
          exec_target: r.exec_target,
          status: r.status,
          est_minutes: r.est_minutes,
          retry_count: r.retry_count,
          staging_url: r.staging_url,
          spec_path: r.spec_path,
          notes: r.notes
        };
      })
    );
    if (!csv) return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'worksense-delivery-pipeline.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (form.project_name.trim().length < 3) {
      setFormError('Nama proyek minimal 3 karakter.');
      return;
    }
    setSubmitting(true);
    const ok = await onCreateItem(form);
    setSubmitting(false);
    if (ok) {
      setForm(DEFAULT_FORM);
      setCreateOpen(false);
      setPage(1);
    }
  };

  const openApprovalModal = (row: BuilderQueueRow) => {
    setApprovalTarget(row);
    setApprovalNote('');
  };

  const handleConfirmApproval = async (e: FormEvent) => {
    e.preventDefault();
    if (!approvalTarget) return;
    setApprovalSaving(true);
    const ok = await onApproveProduction({
      queue_id: approvalTarget.queue_id,
      approval_note: approvalNote.trim() || undefined
    });
    setApprovalSaving(false);
    if (ok) {
      setApprovalTarget(null);
      setApprovalNote('');
    }
  };

  const openRejectModal = (row: BuilderQueueRow) => {
    setRejectTarget(row);
    setRejectStatus(row.status === 'QA_FAILED' ? 'QA_FAILED' : 'NEEDS_HUMAN_REVIEW');
    setRejectReason('');
  };

  const handleConfirmReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setRejectSaving(true);
    const stamp = formatNowWib();
    const cleanReason = rejectReason.trim();
    const tagParts = [
      `[NOT_APPROVED_BY_OWNER ${stamp} WIB${cleanReason ? ` | ${cleanReason}` : ''}]`
    ];
    if (rejectStatus === 'QA_FAILED' && !hasFixRequiredTag(rejectTarget.notes)) {
      tagParts.push('[FIX_REQUIRED]');
    }
    const existingNotes = safeText(rejectTarget.notes, '');
    const mergedNotes =
      existingNotes && existingNotes !== '-'
        ? `${tagParts.join(' ')} ${existingNotes}`
        : tagParts.join(' ');
    const ok = await onUpdateQueue({
      queue_id: rejectTarget.queue_id,
      status: rejectStatus,
      notes: mergedNotes
    });
    setRejectSaving(false);
    if (ok) {
      setRejectTarget(null);
      setRejectReason('');
    }
  };

  const handleInlineStatusChange = async (queueId: string, nextStatus: QueueStatus) => {
    if (nextStatus === 'APPROVED_PROD') {
      const target = queue.find((item) => item.queue_id === queueId);
      if (target) {
        openApprovalModal(target);
      }
      return;
    }
    setUpdatingId(queueId);
    await onUpdateQueue({ queue_id: queueId, status: nextStatus });
    setUpdatingId(null);
  };

  const handleSaveDrawer = async (resetRetry = false) => {
    if (!selectedItem) return;
    if (drawerStatus === 'APPROVED_PROD' && selectedItem.status !== 'APPROVED_PROD') {
      openApprovalModal(selectedItem);
      return;
    }
    setDrawerSaving(true);
    await onUpdateQueue({
      queue_id: selectedItem.queue_id,
      status: drawerStatus,
      notes: drawerNotes,
      reset_retry: resetRetry
    });
    setDrawerSaving(false);
  };

  const appendQuickTag = (tag: string) => {
    setDrawerNotes((prev) => {
      if (prev.includes(tag)) return prev;
      return prev.trim() ? `${tag} ${prev.trim()}` : tag;
    });
  };

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        title="Delivery Pipeline"
        subtitle="Antrean lengkap BUILDER_QUEUE (14/14 kolom) dengan kontrol 12 status, approval produksi, catatan, dan reset retry."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={handleExport} disabled={filtered.length === 0}>
              <Icon name="download" size={14} />
              Ekspor CSV
            </Button>
            {isAdmin ? (
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                <Icon name="plus" size={14} />
                Tambah Proyek
              </Button>
            ) : null}
          </>
        }
      />

      {/* Pipeline Summary KPI Strip */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Antrean"
          value={pipelineStats.total}
          targetSuffix="item"
          baseline={`${pipelineStats.pending} pending | ${pipelineStats.passed} lolos`}
          statusLabel={`${pipelineStats.passed}/${pipelineStats.total}`}
          tone="neutral"
          tooltip="Seluruh item di BUILDER_QUEUE. Klik untuk menghapus semua filter."
          icon="queue"
          categorySegments={[
            { label: 'Passed', value: pipelineStats.passed, colorClass: 'bg-emerald-500' },
            { label: 'Cloud', value: pipelineStats.cloud, colorClass: 'bg-blue-500' },
            { label: 'Pending', value: pipelineStats.pending, colorClass: 'bg-slate-400' },
            { label: 'Attention', value: pipelineStats.attention, colorClass: 'bg-amber-500' }
          ]}
          onClick={() => clearFilters()}
        />
        <KpiCard
          label="Jalur Cloud"
          value={pipelineStats.cloud}
          targetSuffix={`/ ${pipelineStats.total}`}
          baseline="F01.AGY | staging"
          statusLabel="CLOUD_F01"
          tone={execFilter === 'CLOUD_F01' ? 'accent' : 'neutral'}
          tooltip="Item berstatus READY_CLOUD atau STAGING_DEPLOYED. Klik untuk menyaring CLOUD_F01."
          icon="activity"
          selected={execFilter === 'CLOUD_F01'}
          shareBar={{ value: pipelineStats.cloud, max: Math.max(1, pipelineStats.total) }}
          onClick={() => {
            setExecFilter(execFilter === 'CLOUD_F01' ? '' : 'CLOUD_F01');
            setPage(1);
          }}
        />
        <KpiCard
          label="Perlu Perhatian"
          value={pipelineStats.attention}
          targetSuffix={`/ ${pipelineStats.total}`}
          baseline="review | failed | lokal"
          statusLabel={pipelineStats.attention > 0 ? 'Tindakan' : 'Aman'}
          tone={pipelineStats.attention > 0 ? 'warning' : 'neutral'}
          tooltip="Item berstatus QA_PASSED, READY_LOCAL, QA_FAILED, atau NEEDS_HUMAN_REVIEW."
          icon="alert"
          shareBar={{ value: pipelineStats.attention, max: Math.max(1, pipelineStats.total) }}
        />
        <KpiCard
          label="Rata-rata Retry"
          value={pipelineStats.avgRetry}
          targetSuffix="/ 2.0 maks"
          baseline="batas circuit breaker"
          statusLabel={Number(pipelineStats.avgRetry) >= 1.5 ? 'Tinggi' : 'Stabil'}
          tone={Number(pipelineStats.avgRetry) >= 1.5 ? 'danger' : 'neutral'}
          tooltip="Rata-rata percobaan ulang build. Circuit breaker aktif pada 2x retry."
          icon="clock"
          tickBar={{ value: Number(pipelineStats.avgRetry), max: 2, thresholdPct: 75 }}
        />
      </section>

      {/* Pipeline CategoryBar Breakdown with ChartCardHeader */}
      <Card>
        <ChartCardHeader
          icon="histogram"
          iconTone="blue"
          title="Distribusi Pipeline Produksi"
          subtitle="Proporsi real-time status seluruh antrean aktif pada BUILDER_QUEUE"
          action={
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Passed ({pipelineStats.passed})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                Cloud ({pipelineStats.cloud})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Local ({pipelineStats.local})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                Pending ({pipelineStats.pending})
              </span>
            </div>
          }
        />
        <CategoryBar
          segments={[
            { label: 'Passed', value: pipelineStats.passed, colorClass: 'bg-emerald-500' },
            { label: 'Cloud', value: pipelineStats.cloud, colorClass: 'bg-blue-500' },
            { label: 'Local', value: pipelineStats.local, colorClass: 'bg-amber-500' },
            { label: 'Pending', value: pipelineStats.pending, colorClass: 'bg-slate-400' }
          ]}
        />
      </Card>

      {/* Main Queue Table Card */}
      <Card>
        <ChartCardHeader
          icon="queue"
          iconTone="slate"
          title="Daftar Antrean BUILDER_QUEUE"
          subtitle="Menampilkan 14 kolom sheet (termasuk audit updated_at_wib & updated_by) dengan urutan otomatis aktivitas terbaru."
          action={
            <div className="flex items-center gap-2">
              <Select
                value={sortBy}
                onValueChange={(val) => {
                  setSortBy(val === 'created' ? 'created' : 'updated');
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Urutkan antrean" className="w-[158px]">
                  <SelectValue placeholder="Urutkan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="updated">Terbaru Diubah</SelectItem>
                  <SelectItem value="created">Terbaru Dibuat</SelectItem>
                </SelectContent>
              </Select>
              <Badge variant="neutral" className="tabular-nums">
                {filtered.length} item
              </Badge>
            </div>
          }
        />

        {/* Filter Bar */}
        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari ID, nama proyek, builder, spec, catatan, atau pengubah..."
            />
          </div>

          <Select
            value={statusFilter || ALL_SENTINEL}
            onValueChange={(val) => {
              setStatusFilter(val === ALL_SENTINEL ? '' : val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter status antrean">
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SENTINEL}>Semua Status</SelectItem>
              {QUEUE_STATUS_OPTIONS.map((st) => (
                <SelectItem key={st} value={st}>
                  {st}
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
            <SelectTrigger aria-label="Filter pod pemilik">
              <SelectValue placeholder="Semua Pod" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SENTINEL}>Semua Pod</SelectItem>
              {POD_IDS.map((pod) => (
                <SelectItem key={pod} value={pod}>
                  {pod}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-2">
            <Select
              value={execFilter || ALL_SENTINEL}
              onValueChange={(val) => {
                setExecFilter(val === ALL_SENTINEL ? '' : val);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter jalur eksekusi">
                <SelectValue placeholder="Semua Jalur" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_SENTINEL}>Semua Jalur</SelectItem>
                {EXEC_TARGETS.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasActiveFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Reset
              </Button>
            ) : null}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon="queue"
            title="Tidak ada item yang cocok"
            description="Sesuaikan filter pencarian atau reset filter untuk melihat seluruh antrean."
            actionLabel={hasActiveFilters ? 'Reset Filter' : undefined}
            onAction={hasActiveFilters ? clearFilters : undefined}
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <TableRoot>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell className="px-2 py-2.5 2xl:px-3">ID &amp; Aktivitas</TableHeaderCell>
                      <TableHeaderCell className="px-2 py-2.5 2xl:px-3">Proyek &amp; Builder</TableHeaderCell>
                      <TableHeaderCell className="px-1.5 py-2.5 2xl:px-3">Pod &amp; Jalur</TableHeaderCell>
                      <TableHeaderCell className="px-1.5 py-2.5 2xl:px-2.5">Est / Retry</TableHeaderCell>
                      <TableHeaderCell className="px-1.5 py-2.5 2xl:px-2.5">Status</TableHeaderCell>
                      <TableHeaderCell className="px-1.5 py-2.5 text-center 2xl:px-2.5">Approval</TableHeaderCell>
                      <TableHeaderCell className="px-2 py-2.5 text-right 2xl:px-3">Aksi</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paginated.items.map((row) => {
                      const stagingHref = safeUrl(row.staging_url);
                      const busy = updatingId === row.queue_id;
                      const audit = resolveQueueAudit(row);
                      const isApproved =
                        row.status === 'APPROVED_PROD' || row.status === 'MERGED_DONE';
                      const canApprove = row.status === 'QA_PASSED';
                      const isClosed =
                        row.status === 'MERGED_DONE' ||
                        row.status === 'DROPPED' ||
                        row.status === 'ARCHIVED';
                      const isNotApproved =
                        row.status === 'NEEDS_HUMAN_REVIEW' ||
                        row.status === 'QA_FAILED' ||
                        (!isApproved && hasNotApprovedByOwnerTag(row.notes));
                      const hasOwnerApprovalTag = hasApprovedByOwnerTag(row.notes);
                      return (
                        <TableRow key={row.queue_id}>
                          <TableCell className="whitespace-nowrap px-2 py-2.5 align-middle 2xl:px-3">
                            <div className="font-mono text-[11px] font-semibold text-slate-900 2xl:text-xs dark:text-white">
                              {row.queue_id}
                            </div>
                            <div
                              className={
                                audit.hasDistinctUpdate
                                  ? 'mt-0.5 text-[10.5px] font-medium tabular-nums text-blue-700 2xl:text-[11px] dark:text-blue-400'
                                  : 'mt-0.5 text-[10.5px] tabular-nums text-slate-600 2xl:text-[11px] dark:text-slate-300'
                              }
                            >
                              Diubah {audit.updatedAtWib}
                            </div>
                            <div className="mt-0.5 max-w-[138px] truncate text-[10px] tabular-nums text-slate-500 2xl:max-w-[190px] 2xl:text-[10.5px] dark:text-slate-400">
                              {audit.hasDistinctUpdate
                                ? `${audit.updatedBy} | ${audit.createdAtWib}`
                                : `Dibuat ${audit.createdAtWib}`}
                            </div>
                          </TableCell>
                          <TableCell className="w-[155px] max-w-[155px] px-2 py-2.5 align-middle xl:w-[165px] xl:max-w-[165px] 2xl:w-auto 2xl:max-w-[240px] 2xl:px-3">
                            <div
                              className="truncate text-[11.5px] font-semibold text-slate-900 2xl:text-xs dark:text-white"
                              title={safeText(row.project_name)}
                            >
                              {safeText(row.project_name)}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1 text-[10.5px] text-slate-600 2xl:text-[11px] dark:text-slate-300">
                              <span className="max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 2xl:text-[10.5px] dark:bg-slate-800 dark:text-slate-200">
                                {safeText(row.target_builder)}
                              </span>
                              {hasBriefReadyTag(row.notes) ? (
                                <Badge variant="default" className="text-[10px]">
                                  BRIEF_READY
                                </Badge>
                              ) : null}
                              {hasFixRequiredTag(row.notes) ? (
                                <Badge variant="error" className="text-[10px]">
                                  FIX_REQUIRED
                                </Badge>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-1.5 py-2.5 align-middle 2xl:px-3">
                            <div className="text-[11px] font-semibold text-slate-800 2xl:text-xs dark:text-slate-100">
                              {safeText(row.owner_pod)}
                            </div>
                            <div className="mt-1">
                              <StatusBadge value={row.exec_target} compact dot={false} />
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-1.5 py-2.5 align-middle tabular-nums 2xl:px-2.5">
                            <div className="text-[11px] font-medium text-slate-800 2xl:text-xs dark:text-slate-100">
                              {safeNumber(row.est_minutes)} mnt
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-600 2xl:text-[11px] dark:text-slate-300">
                              Retry: {safeNumber(row.retry_count)}/2
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-1.5 py-2.5 align-middle 2xl:px-2.5">
                            {isAdmin ? (
                              <select
                                aria-label={`Ubah status ${row.queue_id}`}
                                value={row.status}
                                disabled={busy}
                                onChange={(e) =>
                                  void handleInlineStatusChange(
                                    row.queue_id,
                                    e.target.value as QueueStatus
                                  )
                                }
                                className="h-8 w-[158px] cursor-pointer rounded-lg border border-slate-200 bg-white px-1.5 text-[10.5px] font-medium text-slate-900 focus:border-blue-500 focus:outline-none disabled:opacity-60 2xl:w-[174px] 2xl:px-2 2xl:text-[11.5px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {QUEUE_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <StatusBadge value={row.status} />
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-1.5 py-2.5 align-middle 2xl:px-2.5">
                            {isAdmin ? (
                              <div className="mx-auto flex w-[104px] flex-col gap-1 2xl:w-[114px]">
                                <button
                                  type="button"
                                  disabled={busy || (!canApprove && !isApproved)}
                                  aria-pressed={isApproved}
                                  onClick={() => {
                                    if (canApprove) openApprovalModal(row);
                                  }}
                                  title={
                                    isApproved
                                      ? 'Sudah disetujui untuk rilis produksi'
                                      : canApprove
                                        ? 'Setujui rilis produksi (APPROVED_PROD)'
                                        : 'Tombol Approved aktif setelah status QA_PASSED dengan bukti di QA_LOGS'
                                  }
                                  className={
                                    isApproved
                                      ? 'inline-flex h-7 w-full items-center justify-center gap-1 rounded-md border border-emerald-700 bg-emerald-700 px-1.5 text-[10.5px] font-semibold text-white disabled:cursor-default disabled:opacity-95 2xl:px-2 2xl:text-[11px]'
                                      : canApprove
                                        ? 'inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-emerald-700 bg-emerald-700 px-1.5 text-[10.5px] font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50 2xl:px-2 2xl:text-[11px]'
                                        : 'inline-flex h-7 w-full cursor-not-allowed items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[10.5px] font-medium text-slate-400 2xl:px-2 2xl:text-[11px] dark:border-slate-700/80 dark:bg-slate-900/60 dark:text-slate-500'
                                  }
                                >
                                  <Icon name="checkCircle" size={12} />
                                  Approved
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || isClosed}
                                  aria-pressed={isNotApproved}
                                  onClick={() => openRejectModal(row)}
                                  title={
                                    isClosed
                                      ? 'Item sudah ditutup'
                                      : isNotApproved
                                        ? 'Berstatus Not Approved. Klik untuk perbarui alasan atau status.'
                                        : 'Tolak / tahan rilis dan catat [NOT_APPROVED_BY_OWNER]'
                                  }
                                  className={
                                    isClosed
                                      ? 'inline-flex h-7 w-full cursor-not-allowed items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[10.5px] font-medium text-slate-400 2xl:px-2 2xl:text-[11px] dark:border-slate-700/80 dark:bg-slate-900/60 dark:text-slate-500'
                                      : isNotApproved
                                        ? 'inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-rose-600 bg-rose-600 px-1.5 text-[10.5px] font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50 2xl:px-2 2xl:text-[11px]'
                                        : 'inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-rose-200 bg-white px-1.5 text-[10.5px] font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 2xl:px-2 2xl:text-[11px] dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20'
                                  }
                                >
                                  <Icon name="cancelCircle" size={12} />
                                  Not Approved
                                </button>
                              </div>
                            ) : (
                              <div className="flex justify-center">
                                {isApproved || hasOwnerApprovalTag ? (
                                  <Badge variant="success" className="text-[10.5px]">
                                    Approved
                                  </Badge>
                                ) : isNotApproved ? (
                                  <Badge variant="error" className="text-[10.5px]">
                                    Not Approved
                                  </Badge>
                                ) : (
                                  <span className="text-[11px] text-slate-400">-</span>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-2 py-2.5 align-middle text-right 2xl:px-3">
                            <div className="ml-auto flex w-[72px] flex-col gap-1 2xl:w-[82px]">
                              {stagingHref ? (
                                <a
                                  href={stagingHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 text-[10.5px] font-medium text-blue-700 transition hover:bg-blue-50 2xl:px-2 2xl:text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-slate-800"
                                >
                                  Staging
                                  <Icon name="externalLink" size={11} />
                                </a>
                              ) : (
                                <span
                                  aria-hidden="true"
                                  className="inline-flex h-7 w-full items-center justify-center rounded-md border border-dashed border-slate-200/80 text-[10.5px] text-slate-400 dark:border-slate-800 dark:text-slate-600"
                                >
                                  -
                                </span>
                              )}
                              <Button
                                variant="secondary"
                                size="xs"
                                className="h-7 w-full px-1.5 text-[10.5px] 2xl:px-2 2xl:text-[11px]"
                                onClick={() => onSelectItem(row)}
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
                const stagingHref = safeUrl(row.staging_url);
                const busy = updatingId === row.queue_id;
                const audit = resolveQueueAudit(row);
                const isApproved =
                  row.status === 'APPROVED_PROD' || row.status === 'MERGED_DONE';
                const canApprove = row.status === 'QA_PASSED';
                const isClosed =
                  row.status === 'MERGED_DONE' ||
                  row.status === 'DROPPED' ||
                  row.status === 'ARCHIVED';
                const isNotApproved =
                  row.status === 'NEEDS_HUMAN_REVIEW' ||
                  row.status === 'QA_FAILED' ||
                  (!isApproved && hasNotApprovedByOwnerTag(row.notes));
                return (
                  <div
                    key={`m-${row.queue_id}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                          {row.queue_id}
                        </span>
                        <p
                          className={
                            audit.hasDistinctUpdate
                              ? 'text-[11px] font-medium tabular-nums text-blue-700 dark:text-blue-400'
                              : 'text-[11px] tabular-nums text-slate-600 dark:text-slate-300'
                          }
                        >
                          Diubah {audit.updatedAtWib} WIB
                        </p>
                        <p className="text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
                          {audit.hasDistinctUpdate
                            ? `${audit.updatedBy} | Dibuat ${audit.createdAtWib}`
                            : `Dibuat ${audit.createdAtWib} WIB`}
                        </p>
                      </div>
                      <StatusBadge value={row.status} compact />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                      {safeText(row.project_name)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <Badge variant="neutral">{row.owner_pod}</Badge>
                      <Badge variant="neutral">{row.target_builder}</Badge>
                      <Badge variant="neutral">{row.exec_target}</Badge>
                      <span className="tabular-nums">
                        Est {safeNumber(row.est_minutes)}m | Retry {safeNumber(row.retry_count)}/2
                      </span>
                    </div>
                    {isAdmin ? (
                      <>
                        <div className="mt-3">
                          <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            Ubah Status
                          </label>
                          <select
                            aria-label={`Ubah status ${row.queue_id}`}
                            value={row.status}
                            disabled={busy}
                            onChange={(e) =>
                              void handleInlineStatusChange(
                                row.queue_id,
                                e.target.value as QueueStatus
                              )
                            }
                            className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          >
                            {QUEUE_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="mt-3">
                          <span className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            Approval Produksi
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              variant={isApproved || canApprove ? 'success' : 'secondary'}
                              size="sm"
                              disabled={busy || !canApprove}
                              aria-pressed={isApproved}
                              className="min-h-[44px] w-full"
                              onClick={() => {
                                if (canApprove) openApprovalModal(row);
                              }}
                            >
                              <Icon name="checkCircle" size={14} />
                              Approved
                            </Button>
                            <Button
                              variant={isNotApproved ? 'primary' : 'destructive'}
                              size="sm"
                              disabled={busy || isClosed}
                              aria-pressed={isNotApproved}
                              className={
                                isNotApproved
                                  ? 'min-h-[44px] w-full bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700'
                                  : 'min-h-[44px] w-full'
                              }
                              onClick={() => openRejectModal(row)}
                            >
                              <Icon name="cancelCircle" size={14} />
                              Not Approved
                            </Button>
                          </div>
                        </div>
                      </>
                    ) : null}
                    <div className="mt-3 flex items-center gap-2">
                      {stagingHref ? (
                        <a
                          href={stagingHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-blue-700 dark:border-slate-700 dark:bg-slate-950 dark:text-blue-300"
                        >
                          Staging
                          <Icon name="externalLink" size={14} />
                        </a>
                      ) : null}
                      <Button
                        variant="primary"
                        size="sm"
                        className="min-h-[44px] flex-1"
                        onClick={() => onSelectItem(row)}
                      >
                        Detail Lengkap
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

      {/* Create Queue Modal */}
      <FormModal
        open={createOpen}
        title="Tambah Proyek ke Delivery Pipeline"
        subtitle="Menambahkan baris baru berstatus PENDING ke BUILDER_QUEUE dengan tag [BRIEF_READY]."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleSubmitCreate} className="space-y-4">
          {formError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
              {formError}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
              Nama Proyek
            </label>
            <Input
              value={form.project_name}
              onChange={(e) => setForm({ ...form, project_name: e.target.value })}
              placeholder="Contoh: Dashboard Margin UMKM Retail"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Owner Pod
              </label>
              <select
                value={form.owner_pod}
                onChange={(e) => setForm({ ...form, owner_pod: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {POD_IDS.map((pod) => (
                  <option key={pod} value={pod}>
                    {pod}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Target Builder
              </label>
              <select
                value={form.target_builder}
                onChange={(e) => setForm({ ...form, target_builder: e.target.value })}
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
                value={form.exec_target}
                onChange={(e) => setForm({ ...form, exec_target: e.target.value as ExecTarget })}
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
                Estimasi Waktu (Menit)
              </label>
              <Input
                type="number"
                min={0}
                max={1440}
                value={form.est_minutes}
                onChange={(e) => setForm({ ...form, est_minutes: Number(e.target.value) || 0 })}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
              Spec Path / Dokumen Brief (Opsional)
            </label>
            <Input
              value={form.spec_path}
              onChange={(e) => setForm({ ...form, spec_path: e.target.value })}
              placeholder="03_ACTIVE_PROJECTS/PRJ-.../00_brief.md"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
              Catatan / Brief Singkat
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Instruksi singkat untuk builder..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Simpan Proyek'}
            </Button>
          </div>
        </form>
      </FormModal>

      {/* Queue Detail Drawer (z-50, 12/12 fields + Admin edit status/notes/reset_retry + Tambah Catatan) */}
      {selectedItem ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail antrean ${selectedItem.queue_id}`}
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            className="fixed inset-0 bg-slate-950/55"
            onClick={() => onSelectItem(null)}
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl dark:bg-[#0C111D]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                    {selectedItem.queue_id}
                  </span>
                  <StatusBadge value={selectedItem.status} compact />
                </div>
                <h3 className="mt-1 text-base font-semibold text-slate-950 dark:text-white">
                  {safeText(selectedItem.project_name)}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  Diubah {resolveQueueAudit(selectedItem).updatedAtWib} WIB ({resolveQueueAudit(selectedItem).updatedBy}) &middot; Dibuat {resolveQueueAudit(selectedItem).createdAtWib} WIB
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup panel detail"
                onClick={() => onSelectItem(null)}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="thin-scroll flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
              {/* 14/14 Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Terakhir Diubah</span>
                  <p className="mt-0.5 tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                    {resolveQueueAudit(selectedItem).updatedAtWib} WIB
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Diubah Oleh</span>
                  <p className="mt-0.5 truncate font-semibold text-slate-900 dark:text-white">
                    {resolveQueueAudit(selectedItem).updatedBy}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Owner Pod</span>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                    {safeText(selectedItem.owner_pod)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Target Builder</span>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                    {safeText(selectedItem.target_builder)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Jalur Eksekusi</span>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                    {safeText(selectedItem.exec_target)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Estimasi / Retry</span>
                  <p className="mt-0.5 tabular-nums font-semibold text-slate-900 dark:text-white">
                    {safeNumber(selectedItem.est_minutes)} mnt &middot; Retry {safeNumber(selectedItem.retry_count)}/2
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Spec Path</span>
                  <p className="mt-0.5 break-all font-mono text-[11px] text-slate-800 dark:text-slate-200">
                    {safeText(selectedItem.spec_path)}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">Staging URL</span>
                  {safeUrl(selectedItem.staging_url) ? (
                    <a
                      href={safeUrl(selectedItem.staging_url)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 break-all text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                    >
                      <span>{selectedItem.staging_url}</span>
                      <Icon name="externalLink" size={13} />
                    </a>
                  ) : (
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">-</p>
                  )}
                </div>
              </div>

              {/* 1-Click Production Approval Gate (Admin) */}
              {isAdmin && selectedItem.status === 'APPROVED_PROD' ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-900 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <div className="flex items-center gap-2 font-semibold">
                    <Icon name="checkCircle" size={15} />
                    <span>Disetujui untuk Rilis Produksi (APPROVED_PROD)</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-300">
                    Menunggu eksekusi otomatis Mode 2 oleh F01-COMMAND.AGY (buat versi immutable dan update deployment /exec atau merge PR).
                  </p>
                </div>
              ) : isAdmin && selectedItem.status === 'QA_PASSED' ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/80 dark:bg-emerald-950/35">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-emerald-950 dark:text-emerald-100">
                        Siap Rilis Produksi
                      </h4>
                      <p className="mt-0.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                        {latestQaPassedByQueueId.has(selectedItem.queue_id)
                          ? `QA_PASSED (${latestQaPassedByQueueId.get(selectedItem.queue_id)?.qa_id}) terverifikasi. Klik untuk memberi izin Mode 2.`
                          : 'Belum ada entri QA_PASSED di tab QA_LOGS.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => openRejectModal(selectedItem)}
                      >
                        <Icon name="cancelCircle" size={14} />
                        Not Approved
                      </Button>
                      <Button
                        variant="success"
                        size="sm"
                        disabled={!latestQaPassedByQueueId.has(selectedItem.queue_id)}
                        onClick={() => openApprovalModal(selectedItem)}
                      >
                        <Icon name="checkCircle" size={14} />
                        Approved
                      </Button>
                    </div>
                  </div>
                </div>
              ) : isAdmin && selectedItem.status === 'STAGING_DEPLOYED' ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                  <span>
                    Tombol Approved aktif setelah status menjadi{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">QA_PASSED</span>{' '}
                    dengan riwayat verdict di tab QA_LOGS.
                  </span>
                  <Button
                    variant="destructive"
                    size="xs"
                    onClick={() => openRejectModal(selectedItem)}
                  >
                    <Icon name="cancelCircle" size={12} />
                    Not Approved
                  </Button>
                </div>
              ) : null}

              {/* Admin Controls: 12 Status + Edit Notes + Quick Tags + Reset Retry */}
              {isAdmin ? (
                <div className="space-y-3 rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 dark:border-blue-900/70 dark:bg-blue-950/20">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                      Kontrol Admin Pipeline
                    </h4>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        onOpenOwnerNote({
                          target_pod: selectedItem.owner_pod,
                          related_item_id: selectedItem.queue_id,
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
                      Status Pipeline (12 Status Valid)
                    </label>
                    <select
                      value={drawerStatus}
                      onChange={(e) => setDrawerStatus(e.target.value as QueueStatus)}
                      className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {QUEUE_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        Catatan (notes)
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => appendQuickTag('[FIX_REQUIRED]')}
                          className="cursor-pointer rounded border border-rose-300 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
                        >
                          +[FIX_REQUIRED]
                        </button>
                        <button
                          type="button"
                          onClick={() => appendQuickTag('[HUMAN_APPROVED_RETRY]')}
                          className="cursor-pointer rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
                        >
                          +[HUMAN_APPROVED_RETRY]
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={4}
                      value={drawerNotes}
                      onChange={(e) => setDrawerNotes(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {safeNumber(selectedItem.retry_count) > 0 ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={drawerSaving}
                        onClick={() => void handleSaveDrawer(true)}
                      >
                        Reset Retry ke 0
                      </Button>
                    ) : (
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        Retry saat ini: 0
                      </span>
                    )}
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={drawerSaving}
                      onClick={() => void handleSaveDrawer(false)}
                    >
                      {drawerSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Catatan (notes)
                  </span>
                  <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                    {safeText(selectedItem.notes)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Approve for Production Confirmation Modal */}
      <FormModal
        open={Boolean(approvalTarget)}
        title="Approve for Production"
        subtitle="Mencatat persetujuan Owner [APPROVED_BY_OWNER] untuk dipromosikan otomatis oleh F01-COMMAND.AGY."
        onClose={() => {
          if (!approvalSaving) {
            setApprovalTarget(null);
            setApprovalNote('');
          }
        }}
      >
        {approvalTarget ? (
          <form onSubmit={handleConfirmApproval} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {approvalTarget.queue_id}
                </span>
                <StatusBadge value={approvalTarget.status} compact />
              </div>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {safeText(approvalTarget.project_name)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                {approvalTarget.owner_pod} | {approvalTarget.target_builder} | {approvalTarget.exec_target}
              </p>
            </div>

            {latestQaPassedByQueueId.has(approvalTarget.queue_id) ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-900 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-200">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Icon name="checkCircle" size={14} />
                  <span>
                    Evidence QA_PASSED: {latestQaPassedByQueueId.get(approvalTarget.queue_id)?.qa_id}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-emerald-800 dark:text-emerald-300">
                  Skor {latestQaPassedByQueueId.get(approvalTarget.queue_id)?.feature_score}/100 |{' '}
                  {latestQaPassedByQueueId.get(approvalTarget.queue_id)?.auditor_engine} |{' '}
                  {latestQaPassedByQueueId.get(approvalTarget.queue_id)?.checked_at_wib} WIB
                </p>
              </div>
            ) : (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
              >
                Proyek ini belum memiliki verdict QA_PASSED di tab QA_LOGS. Approval produksi diblokir sesuai SYSTEM_RULES.md.
              </div>
            )}

            <div>
              <label
                htmlFor="ws-approval-note"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Catatan Persetujuan (opsional)
              </label>
              <Input
                id="ws-approval-note"
                value={approvalNote}
                maxLength={240}
                onChange={(e) => setApprovalNote(e.target.value)}
                placeholder="Contoh: OK rilis produksi malam ini"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                disabled={approvalSaving}
                onClick={() => {
                  setApprovalTarget(null);
                  setApprovalNote('');
                }}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="success"
                disabled={approvalSaving || !latestQaPassedByQueueId.has(approvalTarget.queue_id)}
              >
                <Icon name="checkCircle" size={14} />
                {approvalSaving ? 'Menyimpan Approval...' : 'Konfirmasi Approve Production'}
              </Button>
            </div>
          </form>
        ) : null}
      </FormModal>

      {/* Not Approved Confirmation Modal */}
      <FormModal
        open={Boolean(rejectTarget)}
        title="Not Approved"
        subtitle="Tahan rilis produksi atau kembalikan ke pod owner dengan jejak [NOT_APPROVED_BY_OWNER]."
        onClose={() => {
          if (!rejectSaving) {
            setRejectTarget(null);
            setRejectReason('');
          }
        }}
      >
        {rejectTarget ? (
          <form onSubmit={handleConfirmReject} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {rejectTarget.queue_id}
                </span>
                <StatusBadge value={rejectTarget.status} compact />
              </div>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {safeText(rejectTarget.project_name)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                {rejectTarget.owner_pod} | {rejectTarget.target_builder} | {rejectTarget.exec_target}
              </p>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Status Tujuan
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setRejectStatus('NEEDS_HUMAN_REVIEW')}
                  className={
                    rejectStatus === 'NEEDS_HUMAN_REVIEW'
                      ? 'cursor-pointer rounded-xl border border-rose-500 bg-rose-50 p-3 text-left text-xs dark:border-rose-500/80 dark:bg-rose-950/40'
                      : 'cursor-pointer rounded-xl border border-slate-200 bg-white p-3 text-left text-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                  }
                >
                  <div className="font-semibold text-slate-900 dark:text-white">
                    NEEDS_HUMAN_REVIEW
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    Tahan di antrean review Owner (stop auto-deploy).
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setRejectStatus('QA_FAILED')}
                  className={
                    rejectStatus === 'QA_FAILED'
                      ? 'cursor-pointer rounded-xl border border-rose-500 bg-rose-50 p-3 text-left text-xs dark:border-rose-500/80 dark:bg-rose-950/40'
                      : 'cursor-pointer rounded-xl border border-slate-200 bg-white p-3 text-left text-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                  }
                >
                  <div className="font-semibold text-slate-900 dark:text-white">QA_FAILED</div>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    Kembalikan ke pod owner untuk revisi otomatis ([FIX_REQUIRED]).
                  </p>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="ws-reject-reason"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Alasan / Catatan Revisi (opsional)
              </label>
              <Input
                id="ws-reject-reason"
                value={rejectReason}
                maxLength={240}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Perbaiki header mobile dan label KPI sebelum rilis"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                disabled={rejectSaving}
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={rejectSaving}
                className="border-transparent bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700"
              >
                <Icon name="cancelCircle" size={14} />
                {rejectSaving ? 'Menyimpan...' : 'Konfirmasi Not Approved'}
              </Button>
            </div>
          </form>
        ) : null}
      </FormModal>
    </div>
  );
}
