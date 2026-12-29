import { useMemo, useState } from 'react';
import { ChartCardHeader } from '../components/ChartCardHeader';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { KpiCard } from '../components/KpiCard';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { TablePagination, paginateRows } from '../components/TablePagination';
import {
  Badge,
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
import { NOTE_TARGET_PODS, OWNER_NOTE_STATUS_OPTIONS } from '../config/schema';
import type { OwnerNoteRow, OwnerNoteStatus } from '../types';
import { parseWibTimestamp, safeText } from '../utils/format';

interface OwnerNotesPageProps {
  ownerNotes: OwnerNoteRow[];
  isAdmin: boolean;
  onOpenOwnerNote: () => void;
  onUpdateNoteStatus: (noteId: string, status: OwnerNoteStatus) => Promise<boolean>;
}

const ALL_SENTINEL = '__ALL__';

export function OwnerNotesPage({
  ownerNotes,
  isAdmin,
  onOpenOwnerNote,
  onUpdateNoteStatus
}: OwnerNotesPageProps) {
  const [search, setSearch] = useState('');
  const [podFilter, setPodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = ownerNotes.length;
    const pending = ownerNotes.filter((n) => n.status.toUpperCase() === 'PENDING_REVIEW').length;
    const ack = ownerNotes.filter((n) => n.status.toUpperCase() === 'ACKNOWLEDGED').length;
    const done = ownerNotes.filter((n) => n.status.toUpperCase() === 'DONE').length;
    return { total, pending, ack, done };
  }, [ownerNotes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...ownerNotes]
      .filter((row) => {
        if (podFilter && row.target_pod !== podFilter) return false;
        if (statusFilter && row.status.toUpperCase() !== statusFilter) return false;
        if (!q) return true;
        const hay = [
          row.note_id,
          row.target_pod,
          row.related_item_id,
          row.note_text,
          row.reviewed_by
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort(
        (a, b) =>
          parseWibTimestamp(b.created_at_wib) - parseWibTimestamp(a.created_at_wib) ||
          safeText(b.note_id, '').localeCompare(safeText(a.note_id, ''))
      );
  }, [ownerNotes, search, podFilter, statusFilter]);

  const paginated = useMemo(() => paginateRows(filtered, page, 10), [filtered, page]);
  const hasFilters = Boolean(search || podFilter || statusFilter);

  const resetFilters = () => {
    setSearch('');
    setPodFilter('');
    setStatusFilter('');
    setPage(1);
  };

  const handleStatusChange = async (noteId: string, nextStatus: OwnerNoteStatus) => {
    setUpdatingId(noteId);
    await onUpdateNoteStatus(noteId, nextStatus);
    setUpdatingId(null);
  };

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        title="Owner Directives"
        subtitle="Kelola instruksi khusus untuk pod agent pada tab OWNER_NOTES (9/9 kolom) beserta sinkronisasi otomatis ke BUILDER_QUEUE."
        actions={
          isAdmin ? (
            <Button variant="primary" size="sm" onClick={onOpenOwnerNote}>
              <Icon name="plus" size={14} />
              Tambah Catatan Agent
            </Button>
          ) : null
        }
      />

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Directives"
          value={stats.total}
          targetSuffix="catatan"
          baseline={`${stats.done} selesai | ${stats.pending} pending`}
          statusLabel={`${stats.done}/${stats.total}`}
          tone="neutral"
          tooltip="Seluruh instruksi Owner pada tab OWNER_NOTES. Klik untuk reset filter."
          icon="notes"
          shareBar={{ value: stats.done, max: Math.max(1, stats.total) }}
          onClick={() => {
            setStatusFilter('');
            setPodFilter('');
            setSearch('');
            setPage(1);
          }}
        />
        <KpiCard
          label="Pending Review"
          value={stats.pending}
          targetSuffix={`/ ${stats.total}`}
          baseline="menunggu pod"
          statusLabel={stats.pending > 0 ? 'Aktif' : 'Bersih'}
          tone={stats.pending > 0 ? 'warning' : 'neutral'}
          tooltip="Instruksi yang belum dikonfirmasi pod target. Klik untuk menyaring."
          icon="clock"
          selected={statusFilter === 'PENDING_REVIEW'}
          shareBar={{ value: stats.pending, max: Math.max(1, stats.total) }}
          onClick={() => {
            setStatusFilter(statusFilter === 'PENDING_REVIEW' ? '' : 'PENDING_REVIEW');
            setPage(1);
          }}
        />
        <KpiCard
          label="Acknowledged"
          value={stats.ack}
          targetSuffix={`/ ${stats.total}`}
          baseline="sedang diproses"
          statusLabel="Diterima"
          tone={stats.ack > 0 ? 'accent' : 'neutral'}
          tooltip="Instruksi yang sudah diterima oleh agent terkait. Klik untuk menyaring."
          icon="activity"
          selected={statusFilter === 'ACKNOWLEDGED'}
          shareBar={{ value: stats.ack, max: Math.max(1, stats.total) }}
          onClick={() => {
            setStatusFilter(statusFilter === 'ACKNOWLEDGED' ? '' : 'ACKNOWLEDGED');
            setPage(1);
          }}
        />
        <KpiCard
          label="Selesai"
          value={stats.done}
          targetSuffix={`/ ${stats.total}`}
          baseline="eksekusi penuh"
          statusLabel="DONE"
          tone="neutral"
          tooltip="Instruksi yang telah selesai dieksekusi. Klik untuk menyaring."
          icon="checkCircle"
          selected={statusFilter === 'DONE'}
          shareBar={{ value: stats.done, max: Math.max(1, stats.total) }}
          onClick={() => {
            setStatusFilter(statusFilter === 'DONE' ? '' : 'DONE');
            setPage(1);
          }}
        />
      </section>

      <Card>
        <ChartCardHeader
          icon="notes"
          iconTone="amber"
          title="Daftar Instruksi OWNER_NOTES (9/9 Kolom)"
          subtitle="Menampilkan note_id, created_at_wib, target_pod, related_item_id, priority, note_text, status, reviewed_by, dan reviewed_at_wib."
          action={
            <Badge variant="neutral" className="tabular-nums">
              {filtered.length} catatan
            </Badge>
          }
        />

        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari ID catatan, pod, related_item_id, atau isi instruksi..."
            />
          </div>

          <Select
            value={podFilter || ALL_SENTINEL}
            onValueChange={(val) => {
              setPodFilter(val === ALL_SENTINEL ? '' : val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter target pod">
              <SelectValue placeholder="Semua Target Pod" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_SENTINEL}>Semua Target Pod</SelectItem>
              {NOTE_TARGET_PODS.map((p) => (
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
              <SelectTrigger aria-label="Filter status catatan">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_SENTINEL}>Semua Status</SelectItem>
                {OWNER_NOTE_STATUS_OPTIONS.map((st) => (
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
            icon="notes"
            title="Belum ada Owner Directives"
            description="Kirim catatan operasional untuk mengarahkan pod agent pada eksekusi berikutnya."
            actionLabel={isAdmin ? 'Tambah Catatan Agent' : undefined}
            onAction={isAdmin ? onOpenOwnerNote : undefined}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <TableRoot>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Note ID &amp; Waktu WIB</TableHeaderCell>
                      <TableHeaderCell>Target Pod &amp; Item</TableHeaderCell>
                      <TableHeaderCell>Prioritas</TableHeaderCell>
                      <TableHeaderCell>Isi Instruksi</TableHeaderCell>
                      <TableHeaderCell>Review Meta</TableHeaderCell>
                      <TableHeaderCell className="text-right">Status</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paginated.items.map((note) => {
                      const busy = updatingId === note.note_id;
                      return (
                        <TableRow key={note.note_id}>
                          <TableCell>
                            <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                              {note.note_id}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                              {safeText(note.created_at_wib)} WIB
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="default" className="text-[10.5px]">
                              {safeText(note.target_pod)}
                            </Badge>
                            <div className="mt-1 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                              {safeText(note.related_item_id)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <StatusBadge value={note.priority} compact dot={false} />
                          </TableCell>
                          <TableCell className="max-w-[360px] text-xs text-slate-800 dark:text-slate-200">
                            {safeText(note.note_text)}
                          </TableCell>
                          <TableCell>
                            <div className="text-xs text-slate-700 dark:text-slate-200">
                              {safeText(note.reviewed_by)}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                              {safeText(note.reviewed_at_wib)}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            {isAdmin ? (
                              <select
                                aria-label={`Ubah status ${note.note_id}`}
                                value={note.status}
                                disabled={busy}
                                onChange={(e) =>
                                  void handleStatusChange(
                                    note.note_id,
                                    e.target.value as OwnerNoteStatus
                                  )
                                }
                                className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {OWNER_NOTE_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <StatusBadge value={note.status} />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableRoot>
            </div>

            <div className="space-y-3 md:hidden">
              {paginated.items.map((note) => {
                const busy = updatingId === note.note_id;
                return (
                  <div
                    key={`mn-${note.note_id}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {note.note_id}
                      </span>
                      <StatusBadge value={note.priority} compact dot={false} />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                      {note.target_pod} &middot; Item: {safeText(note.related_item_id)} &middot;{' '}
                      {safeText(note.created_at_wib)} WIB
                    </p>
                    <p className="mt-2 text-slate-800 dark:text-slate-200">
                      {safeText(note.note_text)}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-300">
                      Review: {safeText(note.reviewed_by)} ({safeText(note.reviewed_at_wib)})
                    </p>
                    {isAdmin ? (
                      <div className="mt-3">
                        <select
                          aria-label={`Ubah status ${note.note_id}`}
                          value={note.status}
                          disabled={busy}
                          onChange={(e) =>
                            void handleStatusChange(
                              note.note_id,
                              e.target.value as OwnerNoteStatus
                            )
                          }
                          className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {OWNER_NOTE_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="mt-2">
                        <StatusBadge value={note.status} compact />
                      </div>
                    )}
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
    </div>
  );
}
