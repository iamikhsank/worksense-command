import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { NOTE_TARGET_PODS, OWNER_NOTE_PRIORITY_OPTIONS } from '../config/schema';
import type {
  AddOwnerNotePayload,
  BuilderQueueRow,
  OwnerNotePrefill,
  OwnerNotePriority,
  SignalRadarRow,
  SystemAlertRow
} from '../types';
import { safeText } from '../utils/format';
import { FormModal } from './FormModal';
import { Icon } from './Icon';
import { Button } from './tremor/Button';
import { Input } from './tremor/Input';

type RelatedItemScope = 'ALL' | 'QUEUE' | 'SIGNAL' | 'ALERT' | 'CUSTOM';

interface RelatedOption {
  id: string;
  group: 'QUEUE' | 'SIGNAL' | 'ALERT';
  label: string;
}

interface OwnerNoteModalProps {
  open: boolean;
  prefill?: OwnerNotePrefill | null;
  queue: BuilderQueueRow[];
  signals: SignalRadarRow[];
  systemAlerts: SystemAlertRow[];
  onClose: () => void;
  onSubmit: (payload: AddOwnerNotePayload) => Promise<boolean>;
}

function truncateLabel(text: string, maxLen = 46): string {
  const clean = safeText(text, '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3)}...`;
}

export function OwnerNoteModal({
  open,
  prefill,
  queue,
  signals,
  systemAlerts,
  onClose,
  onSubmit
}: OwnerNoteModalProps) {
  const [targetPod, setTargetPod] = useState('ALL-PODS');
  const [itemScope, setItemScope] = useState<RelatedItemScope>('ALL');
  const [relatedItemId, setRelatedItemId] = useState('');
  const [priority, setPriority] = useState<OwnerNotePriority>('HIGH');
  const [noteText, setNoteText] = useState('');
  const [syncToQueueNotes, setSyncToQueueNotes] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const queueOptions = useMemo<RelatedOption[]>(
    () =>
      queue.map((q) => ({
        id: q.queue_id,
        group: 'QUEUE',
        label: `${q.queue_id} - ${truncateLabel(q.project_name)} [${q.status}]`
      })),
    [queue]
  );

  const signalOptions = useMemo<RelatedOption[]>(
    () =>
      signals.map((s) => ({
        id: s.signal_id,
        group: 'SIGNAL',
        label: `${s.signal_id} - ${truncateLabel(s.title)} [${s.priority_score} | ${s.status}]`
      })),
    [signals]
  );

  const alertOptions = useMemo<RelatedOption[]>(
    () =>
      systemAlerts.map((a) => ({
        id: a.alert_id,
        group: 'ALERT',
        label: `${a.alert_id} - ${truncateLabel(a.detail || a.alert_type)} [${a.severity} | ${a.status}]`
      })),
    [systemAlerts]
  );

  const allKnownIds = useMemo(
    () =>
      new Set([
        ...queueOptions.map((o) => o.id),
        ...signalOptions.map((o) => o.id),
        ...alertOptions.map((o) => o.id)
      ]),
    [queueOptions, signalOptions, alertOptions]
  );

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) {
      return;
    }
    wasOpenRef.current = true;
    const initialId = prefill?.related_item_id || '';
    setTargetPod(prefill?.target_pod || 'ALL-PODS');
    setRelatedItemId(initialId);
    setPriority(prefill?.priority || 'HIGH');
    setNoteText(prefill?.note_text || '');
    setSyncToQueueNotes(Boolean(initialId && /^(PRJ|TEST)-/i.test(initialId)));
    if (initialId && !allKnownIds.has(initialId)) {
      setItemScope('CUSTOM');
    } else if (queueOptions.some((o) => o.id === initialId)) {
      setItemScope('QUEUE');
    } else if (signalOptions.some((o) => o.id === initialId)) {
      setItemScope('SIGNAL');
    } else if (alertOptions.some((o) => o.id === initialId)) {
      setItemScope('ALERT');
    } else {
      setItemScope('ALL');
    }
    setFormError(null);
  }, [open, prefill, allKnownIds, queueOptions, signalOptions, alertOptions]);

  const looksLikeQueueId = /^(PRJ|TEST)-/i.test(relatedItemId.trim());

  const handleScopeChange = (nextScope: RelatedItemScope) => {
    setItemScope(nextScope);
    if (nextScope === 'CUSTOM') return;
    if (nextScope === 'QUEUE' && relatedItemId && !queueOptions.some((o) => o.id === relatedItemId)) {
      setRelatedItemId('');
    } else if (
      nextScope === 'SIGNAL' &&
      relatedItemId &&
      !signalOptions.some((o) => o.id === relatedItemId)
    ) {
      setRelatedItemId('');
    } else if (
      nextScope === 'ALERT' &&
      relatedItemId &&
      !alertOptions.some((o) => o.id === relatedItemId)
    ) {
      setRelatedItemId('');
    }
  };

  const handleSelectRelatedId = (nextId: string) => {
    setRelatedItemId(nextId);
    if (/^(PRJ|TEST)-/i.test(nextId)) {
      setSyncToQueueNotes(true);
    }
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const cleanNote = noteText.trim();
    if (cleanNote.length < 3) {
      setFormError('Isi instruksi atau catatan untuk agent minimal 3 karakter.');
      return;
    }
    if (cleanNote.length > 1000) {
      setFormError('Isi instruksi maksimal 1000 karakter.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const ok = await onSubmit({
        target_pod: targetPod,
        related_item_id: relatedItemId.trim() || '-',
        priority,
        note_text: cleanNote,
        syncToQueueNotes: looksLikeQueueId ? syncToQueueNotes : false
      });
      if (ok) {
        onClose();
      } else {
        setFormError('Instruksi gagal disimpan. Periksa pesan error pada notifikasi lalu coba lagi.');
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan instruksi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const scopeTabs: { id: RelatedItemScope; label: string; count?: number }[] = [
    { id: 'ALL', label: 'Semua', count: queueOptions.length + signalOptions.length + alertOptions.length },
    { id: 'QUEUE', label: 'Pipeline', count: queueOptions.length },
    { id: 'SIGNAL', label: 'Signals', count: signalOptions.length },
    { id: 'ALERT', label: 'Alerts', count: alertOptions.length },
    { id: 'CUSTOM', label: 'Manual' }
  ];

  const showQueueGroup = itemScope === 'ALL' || itemScope === 'QUEUE';
  const showSignalGroup = itemScope === 'ALL' || itemScope === 'SIGNAL';
  const showAlertGroup = itemScope === 'ALL' || itemScope === 'ALERT';

  return (
    <FormModal
      open={open}
      title="Kirim Instruksi ke Agent (Owner Directive)"
      subtitle="Catatan akan disimpan di tab OWNER_NOTES dan dapat disinkronkan ke kolom notes BUILDER_QUEUE."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
            {formError}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="owner-note-pod"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Target Pod Agent
            </label>
            <select
              id="owner-note-pod"
              value={targetPod}
              onChange={(e) => setTargetPod(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {NOTE_TARGET_PODS.map((pod) => (
                <option key={pod} value={pod}>
                  {pod}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="owner-note-priority"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Prioritas
            </label>
            <select
              id="owner-note-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as OwnerNotePriority)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {OWNER_NOTE_PRIORITY_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="owner-note-related"
              className="block text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              ID Item Terkait (Opsional)
            </label>
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter kategori item">
              {scopeTabs.map((tab) => {
                const active = itemScope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleScopeChange(tab.id)}
                    className={
                      active
                        ? 'inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-lg bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-slate-100 dark:text-slate-950'
                        : 'inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' ? (
                      <span className="tabular-nums opacity-75">({tab.count})</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {itemScope === 'CUSTOM' ? (
            <Input
              id="owner-note-related"
              value={relatedItemId}
              onChange={(e) => setRelatedItemId(e.target.value)}
              placeholder="Ketik ID manual, misalnya PRJ-20261227-01 atau SIG-20261228-02"
            />
          ) : (
            <select
              id="owner-note-related"
              value={relatedItemId}
              onChange={(e) => handleSelectRelatedId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:min-h-[38px] sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">Umum / Tidak terikat item tertentu</option>
              {showQueueGroup && queueOptions.length > 0 ? (
                <optgroup label={`Delivery Pipeline (${queueOptions.length})`}>
                  {queueOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {showSignalGroup && signalOptions.length > 0 ? (
                <optgroup label={`Market Intelligence / Signals (${signalOptions.length})`}>
                  {signalOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {showAlertGroup && alertOptions.length > 0 ? (
                <optgroup label={`System Alerts (${alertOptions.length})`}>
                  {alertOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          )}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label
              htmlFor="owner-note-text"
              className="block text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Isi Instruksi / Catatan Operasional
            </label>
            <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              {noteText.trim().length}/1000
            </span>
          </div>
          <textarea
            id="owner-note-text"
            rows={4}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Tulis arahan spesifik untuk pod terkait, misalnya fokus revisi UI, prioritas riset, atau catatan deploy..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        {looksLikeQueueId ? (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-blue-200/80 bg-blue-50/70 p-3 text-xs text-slate-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-slate-200">
            <input
              type="checkbox"
              checked={syncToQueueNotes}
              onChange={(e) => setSyncToQueueNotes(e.target.checked)}
              className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>
              <strong className="font-semibold">Sinkronkan otomatis ke BUILDER_QUEUE.notes</strong>
              <span className="mt-0.5 block text-[11px] text-slate-600 dark:text-slate-300">
                Menambahkan tag [OWNER_NOTE ...] ke baris {relatedItemId.trim()} agar agent langsung membacanya saat eksekusi berikutnya.
              </span>
            </span>
          </label>
        ) : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            <Icon name="send" size={14} />
            {submitting ? 'Menyimpan...' : 'Kirim Instruksi'}
          </Button>
        </div>
      </form>
    </FormModal>
  );
}
