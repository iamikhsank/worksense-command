import { useEffect, useMemo, useRef, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/tremor';
import { ATTENTION_STATUSES, QUEUE_STATUS_OPTIONS } from '../config/schema';
import { cx } from '../lib/utils';
import type {
  AddOwnerNotePayload,
  AgentRosterRow,
  AppRoute,
  BuilderQueueRow,
  OwnerNotePrefill,
  OwnerNoteRow,
  QaLogRow,
  QueueStatus,
  SignalRadarRow,
  SystemAlertRow,
  UpdateQueueStatusPayload
} from '../types';

type MapMode = 'module' | 'pod';
type PipeFilter = 'all' | 'active' | 'attention';
type PipeTone = 'active' | 'positive' | 'warn' | 'danger';
type LeafEntityKind = 'queue' | 'signal' | 'roster' | 'qa' | 'alert' | 'note';

interface OpsLeafNode {
  id: string;
  label: string;
  sub: string;
  owner: string;
  status: string;
  tone: PipeTone;
  flowing: boolean;
  weight: number;
  updated: string;
  desc: string;
  meta: [string, string][];
  kind: LeafEntityKind;
  targetRoute: AppRoute;
  queueItem?: BuilderQueueRow;
  signalItem?: SignalRadarRow;
}

interface OpsBranchNode {
  id: string;
  label: string;
  sub: string;
  owner: string;
  status: string;
  tone: PipeTone;
  flowing: boolean;
  weight: number;
  updated: string;
  desc: string;
  meta: [string, string][];
  targetRoute: AppRoute;
  totalCount: number;
  children: OpsLeafNode[];
}

export interface OpsMapPageProps {
  queue: BuilderQueueRow[];
  roster: AgentRosterRow[];
  qaLogs: QaLogRow[];
  systemAlerts: SystemAlertRow[];
  signals: SignalRadarRow[];
  ownerNotes: OwnerNoteRow[];
  syncedAtWib: string;
  isAdmin: boolean;
  theme: 'light' | 'dark';
  onNavigate: (route: AppRoute) => void;
  onInspectQueue: (item: BuilderQueueRow) => void;
  onInspectSignal: (item: SignalRadarRow) => void;
  onUpdateQueue: (payload: UpdateQueueStatusPayload) => Promise<boolean>;
  onAddOwnerNote: (payload: AddOwnerNotePayload) => Promise<boolean>;
  onOpenOwnerNote: (prefill?: OwnerNotePrefill) => void;
}

const MAX_LEAVES_PER_BRANCH = 6;

const TONE_HEX = {
  light: {
    active: '#2563eb',
    positive: '#059669',
    warn: '#d97706',
    danger: '#e11d48',
    idle: '#cbd5e1',
    casing: '#e2e8f0',
    cardBg: '#ffffff',
    cardActiveBg: '#eff6ff',
    cardBorder: '#cbd5e1',
    cardActiveBorder: '#2563eb',
    textMain: '#0f172a',
    textMuted: '#475569',
    pillBg: '#f1f5f9'
  },
  dark: {
    active: '#60a5fa',
    positive: '#34d399',
    warn: '#fbbf24',
    danger: '#fb7185',
    idle: '#334155',
    casing: '#1e293b',
    cardBg: '#0f1623',
    cardActiveBg: '#172554',
    cardBorder: '#334155',
    cardActiveBorder: '#60a5fa',
    textMain: '#f8fafc',
    textMuted: '#94a3b8',
    pillBg: '#1e293b'
  }
} as const;

function truncateLabel(text: string, maxLen: number): string {
  const clean = (text || '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3)}...`;
}

function classifyQueueStatus(status: string): { tone: PipeTone; flowing: boolean; weight: number } {
  const s = (status || '').toUpperCase();
  if (s === 'QA_FAILED') return { tone: 'danger', flowing: true, weight: 4.5 };
  if (s === 'NEEDS_HUMAN_REVIEW' || s === 'READY_LOCAL' || s === 'PAUSED') {
    return { tone: 'warn', flowing: s !== 'PAUSED', weight: 3.5 };
  }
  if (s === 'QA_PASSED' || s === 'APPROVED_PROD' || s === 'MERGED_DONE' || s === 'STAGING_DEPLOYED') {
    return { tone: 'positive', flowing: false, weight: 3 };
  }
  if (s === 'DROPPED' || s === 'ARCHIVED') {
    return { tone: 'positive', flowing: false, weight: 2 };
  }
  return { tone: 'active', flowing: true, weight: 4.5 };
}

function classifySignal(signal: SignalRadarRow): { tone: PipeTone; flowing: boolean; weight: number } {
  const status = (signal.status || '').toUpperCase();
  const prio = (signal.priority_score || '').toUpperCase();
  if (status === 'NEW' && prio === 'HIGH') return { tone: 'warn', flowing: true, weight: 4.5 };
  if (status === 'NEW') return { tone: 'active', flowing: true, weight: 3.5 };
  if (status === 'QUEUED') return { tone: 'active', flowing: true, weight: 4 };
  return { tone: 'positive', flowing: false, weight: 2.5 };
}

function classifyNote(note: OwnerNoteRow): { tone: PipeTone; flowing: boolean; weight: number } {
  const status = (note.status || '').toUpperCase();
  const prio = (note.priority || '').toUpperCase();
  if (status === 'PENDING_REVIEW') {
    return { tone: 'warn', flowing: true, weight: prio === 'HIGH' ? 4.5 : 3.5 };
  }
  if (status === 'ACKNOWLEDGED') return { tone: 'active', flowing: true, weight: 3 };
  return { tone: 'positive', flowing: false, weight: 2.5 };
}

function pillToneClass(tone: PipeTone): string {
  if (tone === 'positive') {
    return 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300';
  }
  if (tone === 'warn') {
    return 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300';
  }
  if (tone === 'danger') {
    return 'bg-rose-50 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300';
  }
  return 'bg-blue-50 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300';
}

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = (x2 - x1) * 0.52;
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export function OpsMapPage({
  queue,
  roster,
  qaLogs,
  systemAlerts,
  signals,
  ownerNotes,
  syncedAtWib,
  isAdmin,
  theme,
  onNavigate,
  onInspectQueue,
  onInspectSignal,
  onUpdateQueue,
  onAddOwnerNote,
  onOpenOwnerNote
}: OpsMapPageProps) {
  const [mode, setMode] = useState<MapMode>('module');
  const [filter, setFilter] = useState<PipeFilter>('all');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('pipeline');
  const [selectedLeafId, setSelectedLeafId] = useState<string | null>(null);
  const [flowRunning, setFlowRunning] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [statusDraft, setStatusDraft] = useState<string>('READY_CLOUD');
  const [savingStatus, setSavingStatus] = useState<boolean>(false);
  const [directiveText, setDirectiveText] = useState<string>('');
  const [savingDirective, setSavingDirective] = useState<boolean>(false);
  const [localFeedback, setLocalFeedback] = useState<string | null>(null);

  const dragOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLDivElement | null>(null);

  // Build live Module-mode topology from real GAS bootstrap data
  const moduleBranches = useMemo<OpsBranchNode[]>(() => {
    const sortedQueue = [...queue].sort((a, b) => {
      const aAtt = ATTENTION_STATUSES.has(a.status) ? 0 : 1;
      const bAtt = ATTENTION_STATUSES.has(b.status) ? 0 : 1;
      if (aAtt !== bAtt) return aAtt - bAtt;
      return (b.created_at_wib || '').localeCompare(a.created_at_wib || '');
    });

    const queueLeaves: OpsLeafNode[] = sortedQueue.slice(0, MAX_LEAVES_PER_BRANCH).map((row) => {
      const cls = classifyQueueStatus(row.status);
      return {
        id: row.queue_id,
        label: row.queue_id,
        sub: truncateLabel(row.project_name || row.target_builder, 22),
        owner: row.owner_pod || 'F05',
        status: row.status,
        tone: cls.tone,
        flowing: cls.flowing,
        weight: cls.weight,
        updated: row.created_at_wib || syncedAtWib,
        desc: row.notes || `Proyek ${row.project_name} ditargetkan pada ${row.target_builder} (${row.exec_target}).`,
        meta: [
          ['Proyek', row.project_name || '-'],
          ['Builder', row.target_builder || '-'],
          ['Target Eksekusi', row.exec_target || '-'],
          ['Retry / Est', `${row.retry_count} retry | ${row.est_minutes} mnt`]
        ],
        kind: 'queue',
        targetRoute: '/queue',
        queueItem: row
      };
    });

    const queueHasDanger = queue.some((q) => q.status === 'QA_FAILED');
    const queueHasWarn = queue.some((q) => ATTENTION_STATUSES.has(q.status));
    const queueActiveCount = queue.filter(
      (q) => !['DROPPED', 'ARCHIVED', 'MERGED_DONE'].includes(q.status)
    ).length;

    const signalLeaves: OpsLeafNode[] = [...signals]
      .sort((a, b) => (b.created_at_wib || '').localeCompare(a.created_at_wib || ''))
      .slice(0, MAX_LEAVES_PER_BRANCH)
      .map((sig) => {
        const cls = classifySignal(sig);
        return {
          id: sig.signal_id,
          label: sig.signal_id,
          sub: truncateLabel(sig.title || sig.category, 22),
          owner: sig.source_pod || 'F02',
          status: sig.status,
          tone: cls.tone,
          flowing: cls.flowing,
          weight: cls.weight,
          updated: sig.created_at_wib || syncedAtWib,
          desc: sig.key_insight || sig.title || 'Sinyal intelijen pasar dari SIGNALS_RADAR.',
          meta: [
            ['Kategori', sig.category || '-'],
            ['Prioritas', sig.priority_score || '-'],
            ['Sumber Pod', sig.source_pod || '-']
          ],
          kind: 'signal',
          targetRoute: '/signals',
          signalItem: sig
        };
      });

    const newSigCount = signals.filter((s) => s.status.toUpperCase() === 'NEW').length;

    const rosterLeaves: OpsLeafNode[] = roster.slice(0, MAX_LEAVES_PER_BRANCH).map((pod) => {
      const st = (pod.status || '').toUpperCase();
      const tone: PipeTone = st === 'ACTIVE' ? 'positive' : st === 'PAUSED' ? 'warn' : 'danger';
      return {
        id: pod.pod_id,
        label: pod.pod_id,
        sub: truncateLabel(pod.web_role || pod.agy_role || pod.tier, 22),
        owner: pod.pod_id,
        status: st || 'ACTIVE',
        tone,
        flowing: st === 'ACTIVE',
        weight: st === 'ACTIVE' ? 3.5 : 2.5,
        updated: syncedAtWib,
        desc: `Peran .WEB: ${pod.web_role || '-'}. Peran .AGY: ${pod.agy_role || '-'}.`,
        meta: [
          ['Tier', pod.tier || '-'],
          ['Jadwal .WEB', pod.schedule_web_wib || '-'],
          ['Jadwal .AGY', pod.schedule_agy_wib || '-'],
          ['Slot Terproteksi', pod.v1_avoid_slots || '-']
        ],
        kind: 'roster',
        targetRoute: '/roster'
      };
    });

    const openAlerts = systemAlerts.filter((a) => a.status.toUpperCase() === 'OPEN');
    const qaAlertLeaves: OpsLeafNode[] = [
      ...openAlerts.slice(0, 3).map((al): OpsLeafNode => ({
        id: al.alert_id,
        label: al.alert_id,
        sub: truncateLabel(al.alert_type, 22),
        owner: al.pod_id || 'SYS',
        status: 'OPEN',
        tone: al.severity.toUpperCase() === 'HIGH' || al.severity.toUpperCase() === 'CRITICAL' ? 'danger' : 'warn',
        flowing: true,
        weight: 4.5,
        updated: al.created_at_wib || syncedAtWib,
        desc: al.detail || 'Peringatan sistem aktif yang perlu ditinjau.',
        meta: [
          ['Tipe Alert', al.alert_type || '-'],
          ['Severity', al.severity || '-'],
          ['Pod', al.pod_id || '-']
        ],
        kind: 'alert',
        targetRoute: '/qa-alerts'
      })),
      ...qaLogs.slice(0, Math.max(1, MAX_LEAVES_PER_BRANCH - Math.min(3, openAlerts.length))).map((qa): OpsLeafNode => {
        const failed = qa.verdict.toUpperCase().includes('FAIL');
        return {
          id: qa.qa_id,
          label: qa.qa_id,
          sub: `${qa.queue_id} | ${qa.feature_score}/100`,
          owner: qa.auditor_engine || 'QA',
          status: qa.verdict,
          tone: failed ? 'danger' : 'positive',
          flowing: false,
          weight: failed ? 4 : 3,
          updated: qa.checked_at_wib || syncedAtWib,
          desc: qa.summary || `Audit kualitas untuk ${qa.queue_id} dengan skor ${qa.feature_score}/100.`,
          meta: [
            ['Proyek', qa.queue_id || '-'],
            ['Skor Fitur', `${qa.feature_score} / 100`],
            ['Temuan Visual', String(qa.visual_issues_count)]
          ],
          kind: 'qa',
          targetRoute: '/qa-alerts'
        };
      })
    ];

    const noteLeaves: OpsLeafNode[] = [...ownerNotes]
      .sort((a, b) => (b.created_at_wib || '').localeCompare(a.created_at_wib || ''))
      .slice(0, MAX_LEAVES_PER_BRANCH)
      .map((note) => {
        const cls = classifyNote(note);
        return {
          id: note.note_id,
          label: note.note_id,
          sub: truncateLabel(note.related_item_id ? `Ref: ${note.related_item_id}` : `Target: ${note.target_pod}`, 22),
          owner: note.target_pod || 'ALL-PODS',
          status: note.status,
          tone: cls.tone,
          flowing: cls.flowing,
          weight: cls.weight,
          updated: note.created_at_wib || syncedAtWib,
          desc: note.note_text || 'Arahan operasional dari Owner.',
          meta: [
            ['Target Pod', note.target_pod || '-'],
            ['Item Terkait', note.related_item_id || '-'],
            ['Prioritas', note.priority || '-']
          ],
          kind: 'note',
          targetRoute: '/notes'
        };
      });

    const pendingNotes = ownerNotes.filter((n) => n.status.toUpperCase() === 'PENDING_REVIEW').length;

    return [
      {
        id: 'pipeline',
        label: 'Delivery Pipeline',
        sub: 'BUILDER_QUEUE',
        owner: 'F05-FORGE',
        status: `${queueActiveCount} AKTIF`,
        tone: queueHasDanger ? 'danger' : queueHasWarn ? 'warn' : 'active',
        flowing: queueActiveCount > 0,
        weight: Math.min(5.5, 2.5 + Math.min(queue.length, 6) * 0.5),
        updated: syncedAtWib,
        desc: `Menampung ${queue.length} item di BUILDER_QUEUE (${queueActiveCount} aktif). Klik proyek di kanan untuk melihat detail atau mengubah status langsung ke Spreadsheet.`,
        meta: [
          ['Total Antrean', `${queue.length} item`],
          ['Item Aktif', `${queueActiveCount} item`],
          ['Perlu Perhatian', `${queue.filter((q) => ATTENTION_STATUSES.has(q.status)).length} item`]
        ],
        targetRoute: '/queue',
        totalCount: queue.length,
        children: queueLeaves
      },
      {
        id: 'signals',
        label: 'Signals Radar',
        sub: 'SIGNALS_RADAR',
        owner: 'F02-SCOUT',
        status: newSigCount > 0 ? `${newSigCount} BARU` : `${signals.length} TOTAL`,
        tone: newSigCount > 0 ? 'warn' : 'positive',
        flowing: newSigCount > 0,
        weight: Math.min(5, 2.2 + Math.min(signals.length, 5) * 0.45),
        updated: syncedAtWib,
        desc: `Memetakan ${signals.length} temuan pasar dan referensi UI dari SIGNALS_RADAR (${newSigCount} berstatus NEW).`,
        meta: [
          ['Total Sinyal', `${signals.length} item`],
          ['Berstatus NEW', `${newSigCount} item`],
          ['Prioritas HIGH', `${signals.filter((s) => s.priority_score.toUpperCase() === 'HIGH').length} item`]
        ],
        targetRoute: '/signals',
        totalCount: signals.length,
        children: signalLeaves
      },
      {
        id: 'roster',
        label: 'Agent Operations',
        sub: 'AGENT_ROSTER',
        owner: 'F01-COMMAND',
        status: `${roster.filter((r) => r.status.toUpperCase() === 'ACTIVE').length}/${roster.length} AKTIF`,
        tone: roster.some((r) => r.status.toUpperCase() !== 'ACTIVE') ? 'warn' : 'positive',
        flowing: false,
        weight: 3.5,
        updated: syncedAtWib,
        desc: `Menampilkan ${roster.length} pod otonom lintas runtime .WEB dan .AGY beserta status operasionalnya.`,
        meta: [
          ['Total Pod', `${roster.length} pod`],
          ['Pod Aktif', `${roster.filter((r) => r.status.toUpperCase() === 'ACTIVE').length} pod`]
        ],
        targetRoute: '/roster',
        totalCount: roster.length,
        children: rosterLeaves
      },
      {
        id: 'qa_alerts',
        label: 'QA & Alerts',
        sub: 'QA_LOGS / ALERTS',
        owner: 'F06-ARCHITECT',
        status: openAlerts.length > 0 ? `${openAlerts.length} OPEN` : 'SEHAT',
        tone: openAlerts.length > 0 ? 'danger' : 'positive',
        flowing: openAlerts.length > 0,
        weight: openAlerts.length > 0 ? 4.5 : 3,
        updated: syncedAtWib,
        desc: `Gerbang kualitas dengan ${qaLogs.length} catatan QA_LOGS dan ${openAlerts.length} alert sistem berstatus OPEN.`,
        meta: [
          ['Alert OPEN', `${openAlerts.length} item`],
          ['Total QA Logs', `${qaLogs.length} audit`]
        ],
        targetRoute: '/qa-alerts',
        totalCount: openAlerts.length + qaLogs.length,
        children: qaAlertLeaves
      },
      {
        id: 'owner_notes',
        label: 'Owner Directives',
        sub: 'OWNER_NOTES',
        owner: 'OWNER',
        status: pendingNotes > 0 ? `${pendingNotes} PENDING` : `${ownerNotes.length} CATATAN`,
        tone: pendingNotes > 0 ? 'warn' : 'positive',
        flowing: pendingNotes > 0,
        weight: pendingNotes > 0 ? 3.5 : 2.5,
        updated: syncedAtWib,
        desc: `Instruksi langsung dari Owner ke pod agent (${pendingNotes} menunggu konfirmasi eksekusi).`,
        meta: [
          ['Total Directive', `${ownerNotes.length} catatan`],
          ['Pending Review', `${pendingNotes} catatan`]
        ],
        targetRoute: '/notes',
        totalCount: ownerNotes.length,
        children: noteLeaves
      }
    ];
  }, [queue, roster, qaLogs, systemAlerts, signals, ownerNotes, syncedAtWib]);

  // Build live Pod-mode topology grouping queue, signals, alerts, and notes per Pod
  const podBranches = useMemo<OpsBranchNode[]>(() => {
    const pods = roster.length > 0
      ? roster
      : [
          {
            pod_id: 'F01-COMMAND',
            email: '',
            tier: 'Core',
            web_role: 'Orchestrator',
            agy_role: 'Clasp Sync',
            schedule_web_wib: '-',
            schedule_agy_wib: '-',
            v1_avoid_slots: '-',
            status: 'ACTIVE'
          }
        ];

    return pods.slice(0, 6).map((pod) => {
      const podKey = pod.pod_id.toUpperCase();
      const shortPrefix = podKey.split('-')[0];
      const matchesPod = (val: string) => {
        const up = (val || '').toUpperCase();
        return up === podKey || up === shortPrefix || up.startsWith(`${shortPrefix}-`);
      };

      const pQueue = queue.filter((q) => matchesPod(q.owner_pod));
      const pSignals = signals.filter((s) => matchesPod(s.source_pod));
      const pAlerts = systemAlerts.filter((a) => matchesPod(a.pod_id) && a.status.toUpperCase() === 'OPEN');
      const pNotes = ownerNotes.filter((n) => matchesPod(n.target_pod) && n.status.toUpperCase() === 'PENDING_REVIEW');

      const leaves: OpsLeafNode[] = [
        ...pAlerts.map((al): OpsLeafNode => ({
          id: al.alert_id,
          label: al.alert_id,
          sub: truncateLabel(al.alert_type, 22),
          owner: pod.pod_id,
          status: 'OPEN',
          tone: 'danger',
          flowing: true,
          weight: 4.5,
          updated: al.created_at_wib || syncedAtWib,
          desc: al.detail,
          meta: [
            ['Severity', al.severity],
            ['Status', al.status]
          ],
          kind: 'alert',
          targetRoute: '/qa-alerts'
        })),
        ...pQueue.map((row): OpsLeafNode => {
          const cls = classifyQueueStatus(row.status);
          return {
            id: row.queue_id,
            label: row.queue_id,
            sub: truncateLabel(row.project_name, 22),
            owner: pod.pod_id,
            status: row.status,
            tone: cls.tone,
            flowing: cls.flowing,
            weight: cls.weight,
            updated: row.created_at_wib || syncedAtWib,
            desc: row.notes || row.project_name,
            meta: [
              ['Builder', row.target_builder],
              ['Target', row.exec_target]
            ],
            kind: 'queue',
            targetRoute: '/queue',
            queueItem: row
          };
        }),
        ...pSignals.map((sig): OpsLeafNode => {
          const cls = classifySignal(sig);
          return {
            id: sig.signal_id,
            label: sig.signal_id,
            sub: truncateLabel(sig.title, 22),
            owner: pod.pod_id,
            status: sig.status,
            tone: cls.tone,
            flowing: cls.flowing,
            weight: cls.weight,
            updated: sig.created_at_wib || syncedAtWib,
            desc: sig.key_insight || sig.title,
            meta: [
              ['Kategori', sig.category],
              ['Prioritas', sig.priority_score]
            ],
            kind: 'signal',
            targetRoute: '/signals',
            signalItem: sig
          };
        }),
        ...pNotes.map((note): OpsLeafNode => ({
          id: note.note_id,
          label: note.note_id,
          sub: truncateLabel(note.note_text, 22),
          owner: pod.pod_id,
          status: note.status,
          tone: 'warn',
          flowing: true,
          weight: 3.5,
          updated: note.created_at_wib || syncedAtWib,
          desc: note.note_text,
          meta: [
            ['Prioritas', note.priority],
            ['Item Terkait', note.related_item_id || '-']
          ],
          kind: 'note',
          targetRoute: '/notes'
        }))
      ].slice(0, MAX_LEAVES_PER_BRANCH);

      const totalWork = pQueue.length + pSignals.length + pAlerts.length + pNotes.length;
      const hasDanger = pAlerts.length > 0 || pQueue.some((q) => q.status === 'QA_FAILED');
      const hasWarn = pNotes.length > 0 || pQueue.some((q) => ATTENTION_STATUSES.has(q.status));
      const podActive = pod.status.toUpperCase() === 'ACTIVE';

      return {
        id: `pod-${pod.pod_id}`,
        label: pod.pod_id,
        sub: truncateLabel(pod.web_role || pod.agy_role || pod.tier, 22),
        owner: pod.pod_id,
        status: podActive ? `${totalWork} ITEM` : pod.status,
        tone: hasDanger ? 'danger' : hasWarn ? 'warn' : podActive ? 'active' : 'warn',
        flowing: leaves.some((l) => l.flowing),
        weight: Math.min(5, 2.2 + Math.min(totalWork, 5) * 0.5),
        updated: syncedAtWib,
        desc: `Pod ${pod.pod_id} (${pod.tier}): .WEB ${pod.web_role || '-'} | .AGY ${pod.agy_role || '-'}.`,
        meta: [
          ['Status Pod', pod.status],
          ['Jadwal .WEB', pod.schedule_web_wib || '-'],
          ['Jadwal .AGY', pod.schedule_agy_wib || '-'],
          ['Beban Terkait', `${totalWork} item`]
        ],
        targetRoute: '/roster',
        totalCount: totalWork,
        children: leaves
      };
    });
  }, [roster, queue, signals, systemAlerts, ownerNotes, syncedAtWib]);

  const activeRawBranches = mode === 'module' ? moduleBranches : podBranches;

  const filteredBranches = useMemo<OpsBranchNode[]>(() => {
    const matchLeaf = (item: { flowing: boolean; tone: PipeTone }) => {
      if (filter === 'all') return true;
      if (filter === 'active') return item.flowing;
      return item.tone === 'warn' || item.tone === 'danger';
    };

    return activeRawBranches
      .map((branch) => {
        if (filter === 'all') return branch;
        const matchedChildren = branch.children.filter(matchLeaf);
        if (matchedChildren.length > 0 || matchLeaf(branch)) {
          return {
            ...branch,
            children: matchedChildren.length > 0 ? matchedChildren : branch.children
          };
        }
        return null;
      })
      .filter((b): b is OpsBranchNode => b !== null);
  }, [activeRawBranches, filter]);

  const activeBranch = useMemo<OpsBranchNode | null>(() => {
    if (filteredBranches.length === 0) return null;
    return filteredBranches.find((b) => b.id === selectedBranchId) ?? filteredBranches[0];
  }, [filteredBranches, selectedBranchId]);

  const activeLeaf = useMemo<OpsLeafNode | null>(() => {
    if (!activeBranch || !selectedLeafId) return null;
    return activeBranch.children.find((c) => c.id === selectedLeafId) ?? null;
  }, [activeBranch, selectedLeafId]);

  // Sync status dropdown when active queue leaf changes
  useEffect(() => {
    if (activeLeaf?.queueItem) {
      setStatusDraft(activeLeaf.queueItem.status);
    }
    setLocalFeedback(null);
  }, [activeLeaf]);

  // Escape resets leaf selection back to branch
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedLeafId) {
        setSelectedLeafId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLeafId]);

  // Telemetry counts
  const telemetry = useMemo(() => {
    let nodes = filteredBranches.length > 0 ? 1 : 0;
    let flowing = 0;
    let attention = 0;
    filteredBranches.forEach((b) => {
      nodes += 1 + b.children.length;
      if (b.flowing) flowing += 1;
      b.children.forEach((c) => {
        if (c.flowing) flowing += 1;
        if (c.tone === 'warn' || c.tone === 'danger') attention += 1;
      });
    });
    return { nodes, flowing, attention };
  }, [filteredBranches]);

  const pal = theme === 'dark' ? TONE_HEX.dark : TONE_HEX.light;

  // Dynamic SVG geometry
  const canvasH = Math.max(520, (activeBranch?.children.length ?? 4) * 92 + 80);
  const rootX = 24;
  const rootW = 216;
  const rootY = canvasH / 2;
  const midX = 356;
  const midW = 224;
  const leafX = 716;
  const leafW = 280;

  const branchYMap = useMemo(() => {
    const map: Record<string, number> = {};
    const count = filteredBranches.length;
    const spacing = Math.min(112, (canvasH - 110) / Math.max(1, count - 1 || 1));
    const startY = rootY - ((count - 1) * spacing) / 2;
    filteredBranches.forEach((b, idx) => {
      map[b.id] = count === 1 ? rootY : startY + idx * spacing;
    });
    return map;
  }, [filteredBranches, canvasH, rootY]);

  const leafPositions = useMemo(() => {
    const children = activeBranch?.children ?? [];
    const count = children.length;
    const spacing = Math.min(96, (canvasH - 104) / Math.max(1, count - 1 || 1));
    const startY = rootY - ((count - 1) * spacing) / 2;
    return children.map((child, idx) => ({
      child,
      y: count === 1 ? rootY : startY + idx * spacing
    }));
  }, [activeBranch, canvasH, rootY]);

  const handleApplyStatus = async () => {
    if (!activeLeaf?.queueItem || !isAdmin) return;
    setSavingStatus(true);
    setLocalFeedback(null);
    const ok = await onUpdateQueue({
      queue_id: activeLeaf.queueItem.queue_id,
      status: statusDraft as QueueStatus
    });
    setSavingStatus(false);
    if (ok) {
      setLocalFeedback(`Status ${activeLeaf.queueItem.queue_id} diperbarui ke ${statusDraft}.`);
    }
  };

  const handleQuickDirective = async () => {
    const clean = directiveText.trim();
    if (!clean || !isAdmin) return;
    setSavingDirective(true);
    setLocalFeedback(null);
    const targetPod = activeLeaf?.owner || activeBranch?.owner || 'ALL-PODS';
    const relatedId = activeLeaf?.id || '';
    const ok = await onAddOwnerNote({
      target_pod: targetPod,
      related_item_id: relatedId || undefined,
      priority: 'HIGH',
      note_text: clean,
      syncToQueueNotes: activeLeaf?.kind === 'queue'
    });
    setSavingDirective(false);
    if (ok) {
      setDirectiveText('');
      setLocalFeedback('Owner Directive tersimpan ke tab OWNER_NOTES.');
    }
  };

  const inspectorTarget = activeLeaf ?? activeBranch;
  const inspectorType = activeLeaf
    ? activeLeaf.kind.toUpperCase()
    : activeBranch
      ? mode === 'module'
        ? 'MODUL'
        : 'POD AGENT'
      : 'ROOT HUB';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Ops Map"
        subtitle="Peta topologi mindmap dan pipa alur kerja langsung dari data Spreadsheet WorkSense Command."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher */}
            <div
              role="group"
              aria-label="Sudut pandang topologi"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => {
                  setMode('module');
                  setSelectedBranchId('pipeline');
                  setSelectedLeafId(null);
                }}
                className={cx(
                  'min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors',
                  mode === 'module'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                )}
              >
                Mode Modul
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('pod');
                  setSelectedBranchId(podBranches[0]?.id ?? '');
                  setSelectedLeafId(null);
                }}
                className={cx(
                  'min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors',
                  mode === 'pod'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                )}
              >
                Mode Pod
              </button>
            </div>

            {/* Flow Pulse Toggle */}
            <button
              type="button"
              aria-pressed={flowRunning}
              onClick={() => setFlowRunning((prev) => !prev)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span
                className={cx(
                  'h-2 w-2 rounded-full',
                  flowRunning ? 'bg-blue-600 dark:bg-blue-400' : 'bg-slate-400'
                )}
              />
              <span>{flowRunning ? 'Aliran Aktif' : 'Aliran Dijeda'}</span>
            </button>
          </div>
        }
      />

      {/* Filter + Breadcrumb + Telemetry Strip */}
      <Card className="p-3 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter pipa alur">
            {(
              [
                ['all', 'Semua Jalur'],
                ['active', 'Sedang Berjalan'],
                ['attention', 'Perlu Review / Alert']
              ] as const
            ).map(([val, label]) => {
              const active = filter === val;
              return (
                <button
                  key={val}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(val)}
                  className={cx(
                    'min-h-[34px] rounded-lg px-3 text-xs font-medium transition-colors',
                    active
                      ? 'bg-blue-700 text-white dark:bg-blue-600'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums dark:text-slate-300">
            <span>
              Node Terlihat: <strong className="font-semibold text-slate-950 dark:text-white">{telemetry.nodes}</strong>
            </span>
            <span>
              Pipa Aktif: <strong className="font-semibold text-blue-700 dark:text-blue-400">{telemetry.flowing}</strong>
            </span>
            <span>
              Perlu Review: <strong className="font-semibold text-amber-700 dark:text-amber-400">{telemetry.attention}</strong>
            </span>
          </div>
        </div>
      </Card>

      {/* Main Split Workspace: Interactive Mindmap Canvas + Detail Inspector */}
      <div className="flex flex-col gap-4 xl:flex-row">
        {/* Left: Interactive SVG Tree & Flow Pipes */}
        <Card className="flex min-w-0 flex-1 flex-col overflow-hidden p-0">
          {/* Canvas Sub-header: Breadcrumb + Zoom Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
            <nav aria-label="Breadcrumb drilldown" className="flex flex-wrap items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
              <button
                type="button"
                onClick={() => setSelectedLeafId(null)}
                className={cx(
                  'hover:text-blue-700 hover:underline dark:hover:text-blue-400',
                  !activeBranch ? 'font-semibold text-slate-950 dark:text-white' : undefined
                )}
              >
                WorkSense Hub
              </button>
              {activeBranch ? (
                <>
                  <span aria-hidden="true" className="px-0.5 text-slate-400">/</span>
                  <button
                    type="button"
                    onClick={() => setSelectedLeafId(null)}
                    className={cx(
                      'hover:text-blue-700 hover:underline dark:hover:text-blue-400',
                      !activeLeaf ? 'font-semibold text-slate-950 dark:text-white' : undefined
                    )}
                  >
                    {activeBranch.label}
                  </button>
                </>
              ) : null}
              {activeLeaf ? (
                <>
                  <span aria-hidden="true" className="px-0.5 text-slate-400">/</span>
                  <span className="font-semibold text-slate-950 dark:text-white">{activeLeaf.label}</span>
                </>
              ) : null}
            </nav>

            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                aria-label="Perkecil kanvas"
                onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
                className="flex h-7 w-7 items-center justify-center rounded text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                -
              </button>
              <span className="min-w-[44px] text-center text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Perbesar kanvas"
                onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
                className="flex h-7 w-7 items-center justify-center rounded text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="h-7 rounded border-l border-slate-200 px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Interactive SVG Canvas */}
          <div
            ref={canvasRef}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('[data-ops-node="true"]')) return;
              setIsDragging(true);
              dragOriginRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
            }}
            onPointerMove={(e) => {
              if (!isDragging) return;
              setPan({
                x: e.clientX - dragOriginRef.current.x,
                y: e.clientY - dragOriginRef.current.y
              });
            }}
            onPointerUp={() => setIsDragging(false)}
            onPointerLeave={() => setIsDragging(false)}
            onWheel={(e) => {
              if (!e.ctrlKey && !e.metaKey) return;
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.08 : -0.08;
              setZoom((z) => Math.min(1.6, Math.max(0.65, +(z + delta).toFixed(2))));
            }}
            className={cx(
              'relative min-h-[460px] flex-1 select-none overflow-hidden bg-white dark:bg-[#0F1623]',
              isDragging ? 'cursor-grabbing' : 'cursor-grab',
              !flowRunning && 'ops-flow-paused'
            )}
          >
            {filteredBranches.length === 0 ? (
              <div className="flex h-full min-h-[460px] items-center justify-center p-6">
                <EmptyState
                  icon="filter"
                  title="Tidak ada jalur yang cocok dengan filter"
                  description="Ubah filter status pipa di atas untuk menampilkan seluruh topologi WorkSense Command."
                  actionLabel="Tampilkan Semua Jalur"
                  onAction={() => setFilter('all')}
                />
              </div>
            ) : (
              <svg
                className="block h-full w-full"
                viewBox={`0 0 1020 ${canvasH}`}
                role="img"
                aria-label="Diagram pohon mindmap dan pipa alur WorkSense Command"
              >
                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                  {/* Level 0 -> Level 1 Pipes */}
                  {filteredBranches.map((branch) => {
                    const by = branchYMap[branch.id] ?? rootY;
                    const isCurrent = activeBranch?.id === branch.id;
                    const d = bezierPath(rootX + rootW, rootY, midX, by);
                    const strokeW = isCurrent ? branch.weight + 1 : Math.max(2, branch.weight - 1);
                    const pipeColor = isCurrent ? pal[branch.tone] : pal.idle;
                    const mx = (rootX + rootW + midX) / 2;
                    const my = (rootY + by) / 2;
                    const badgeLabel = `${branch.totalCount} item`;
                    const bw = Math.max(48, badgeLabel.length * 6.5 + 16);

                    return (
                      <g key={`pipe-root-${branch.id}`}>
                        <path
                          d={d}
                          fill="none"
                          stroke={pal.casing}
                          strokeWidth={strokeW + 4}
                          strokeLinecap="round"
                          opacity={isCurrent ? 0.72 : 0.22}
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke={pipeColor}
                          strokeWidth={strokeW}
                          strokeLinecap="round"
                          opacity={isCurrent ? 0.95 : 0.35}
                        />
                        {isCurrent && branch.flowing ? (
                          <path
                            d={d}
                            fill="none"
                            stroke="#ffffff"
                            strokeWidth={Math.max(1.5, strokeW * 0.36)}
                            strokeLinecap="round"
                            opacity={0.85}
                            className="ops-pipe-flow-anim"
                          />
                        ) : null}
                        {isCurrent ? (
                          <g>
                            <rect
                              x={mx - bw / 2}
                              y={my - 10}
                              width={bw}
                              height={20}
                              rx={10}
                              fill={pal.cardBg}
                              stroke={pipeColor}
                              strokeWidth={1}
                            />
                            <text
                              x={mx}
                              y={my + 0.5}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize="10.5"
                              fontWeight="600"
                              fill={pal.textMain}
                            >
                              {badgeLabel}
                            </text>
                          </g>
                        ) : null}
                      </g>
                    );
                  })}

                  {/* Level 1 -> Level 2 Pipes */}
                  {activeBranch
                    ? leafPositions.map(({ child, y: cy }) => {
                        const by = branchYMap[activeBranch.id] ?? rootY;
                        const isSelected = activeLeaf?.id === child.id;
                        const dimOther = activeLeaf !== null && !isSelected;
                        const d = bezierPath(midX + midW, by, leafX, cy);
                        const strokeW = isSelected ? child.weight + 1.5 : child.weight;
                        const pipeColor = pal[child.tone];
                        const mx = (midX + midW + leafX) / 2;
                        const my = (by + cy) / 2;
                        const badgeLabel = child.flowing ? 'Alur Aktif' : 'Selesai';
                        const bw = 66;

                        return (
                          <g key={`pipe-leaf-${child.id}`}>
                            <path
                              d={d}
                              fill="none"
                              stroke={pal.casing}
                              strokeWidth={strokeW + 4}
                              strokeLinecap="round"
                              opacity={dimOther ? 0.18 : 0.7}
                            />
                            <path
                              d={d}
                              fill="none"
                              stroke={pipeColor}
                              strokeWidth={strokeW}
                              strokeLinecap="round"
                              opacity={dimOther ? 0.25 : 0.95}
                            />
                            {child.flowing && !dimOther ? (
                              <path
                                d={d}
                                fill="none"
                                stroke="#ffffff"
                                strokeWidth={Math.max(1.5, strokeW * 0.36)}
                                strokeLinecap="round"
                                opacity={0.85}
                                className="ops-pipe-flow-anim"
                              />
                            ) : null}
                            {isSelected ? (
                              <g>
                                <rect
                                  x={mx - bw / 2}
                                  y={my - 10}
                                  width={bw}
                                  height={20}
                                  rx={10}
                                  fill={pal.cardBg}
                                  stroke={pipeColor}
                                  strokeWidth={1}
                                />
                                <text
                                  x={mx}
                                  y={my + 0.5}
                                  textAnchor="middle"
                                  dominantBaseline="central"
                                  fontSize="10.5"
                                  fontWeight="600"
                                  fill={pal.textMain}
                                >
                                  {badgeLabel}
                                </text>
                              </g>
                            ) : null}
                          </g>
                        );
                      })
                    : null}

                  {/* Level 0: Root Hub Node */}
                  <g
                    data-ops-node="true"
                    role="button"
                    tabIndex={0}
                    aria-label="WorkSense Hub Root"
                    className="cursor-pointer"
                    onClick={() => setSelectedLeafId(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedLeafId(null);
                      }
                    }}
                  >
                    <rect
                      x={rootX}
                      y={rootY - 37}
                      width={rootW}
                      height={74}
                      rx={14}
                      fill={pal.cardActiveBg}
                      stroke={pal.cardActiveBorder}
                      strokeWidth={2}
                    />
                    <circle cx={rootX + 18} cy={rootY - 10} r={4.5} fill={pal.active} />
                    <text
                      x={rootX + 30}
                      y={rootY - 10}
                      dominantBaseline="central"
                      fontSize="14"
                      fontWeight="600"
                      fill={pal.textMain}
                    >
                      WorkSense Hub
                    </text>
                    <rect
                      x={rootX + rootW - 44}
                      y={rootY - 20}
                      width={34}
                      height={19}
                      rx={6}
                      fill={pal.pillBg}
                    />
                    <text
                      x={rootX + rootW - 27}
                      y={rootY - 10}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="9.8"
                      fontWeight="600"
                      fill={pal.active}
                    >
                      LIVE
                    </text>
                    <text
                      x={rootX + 30}
                      y={rootY + 12}
                      dominantBaseline="central"
                      fontSize="11.5"
                      fill={pal.textMuted}
                    >
                      {mode === 'module' ? 'AGY_OPS_CENTER_V2' : `${roster.length} Autonomous Pods`}
                    </text>
                    <circle
                      cx={rootX + rootW}
                      cy={rootY}
                      r={3.5}
                      fill={pal.cardBg}
                      stroke={pal.cardActiveBorder}
                      strokeWidth={1.5}
                    />
                  </g>

                  {/* Level 1: Branch Nodes */}
                  {filteredBranches.map((branch) => {
                    const by = branchYMap[branch.id] ?? rootY;
                    const isSelected = activeBranch?.id === branch.id && activeLeaf === null;
                    const isCurrent = activeBranch?.id === branch.id;
                    const dotColor = pal[branch.tone];
                    const strokeCol = isCurrent ? pal.cardActiveBorder : pal.cardBorder;
                    const fillCol = isSelected ? pal.cardActiveBg : pal.cardBg;

                    return (
                      <g
                        key={`branch-${branch.id}`}
                        data-ops-node="true"
                        role="button"
                        tabIndex={0}
                        aria-label={`${branch.label} (${branch.totalCount} item)`}
                        className="cursor-pointer"
                        onClick={() => {
                          setSelectedBranchId(branch.id);
                          setSelectedLeafId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedBranchId(branch.id);
                            setSelectedLeafId(null);
                          }
                        }}
                      >
                        <rect
                          x={midX}
                          y={by - 34}
                          width={midW}
                          height={68}
                          rx={14}
                          fill={fillCol}
                          stroke={strokeCol}
                          strokeWidth={isCurrent ? 1.8 : 1.2}
                        />
                        <circle cx={midX + 18} cy={by - 10} r={4.5} fill={dotColor} />
                        <text
                          x={midX + 30}
                          y={by - 10}
                          dominantBaseline="central"
                          fontSize="13"
                          fontWeight="600"
                          fill={pal.textMain}
                        >
                          {truncateLabel(branch.label, 18)}
                        </text>
                        <text
                          x={midX + 30}
                          y={by + 11}
                          dominantBaseline="central"
                          fontSize="11.5"
                          fill={pal.textMuted}
                        >
                          {truncateLabel(branch.sub, 22)}
                        </text>
                        <rect
                          x={midX + midW - 40}
                          y={by - 11}
                          width={30}
                          height={22}
                          rx={8}
                          fill={isCurrent ? dotColor : pal.pillBg}
                        />
                        <text
                          x={midX + midW - 25}
                          y={by + 0.5}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="11"
                          fontWeight="600"
                          fill={isCurrent ? '#ffffff' : pal.textMain}
                        >
                          {branch.totalCount}
                        </text>
                        <circle
                          cx={midX}
                          cy={by}
                          r={3.5}
                          fill={pal.cardBg}
                          stroke={strokeCol}
                          strokeWidth={1.5}
                        />
                        <circle
                          cx={midX + midW}
                          cy={by}
                          r={3.5}
                          fill={pal.cardBg}
                          stroke={strokeCol}
                          strokeWidth={1.5}
                        />
                      </g>
                    );
                  })}

                  {/* Level 2: Leaf Nodes for Active Branch */}
                  {activeBranch && leafPositions.length > 0 ? (
                    leafPositions.map(({ child, y: cy }) => {
                      const isSelected = activeLeaf?.id === child.id;
                      const dotColor = pal[child.tone];
                      const strokeCol = isSelected ? pal.cardActiveBorder : pal.cardBorder;
                      const fillCol = isSelected ? pal.cardActiveBg : pal.cardBg;
                      const statusShort = truncateLabel(child.status, 14);
                      const sw = Math.min(98, statusShort.length * 6.2 + 14);

                      return (
                        <g
                          key={`leaf-${child.id}`}
                          data-ops-node="true"
                          role="button"
                          tabIndex={0}
                          aria-label={`${child.label} - ${child.status}`}
                          className="cursor-pointer"
                          onClick={() =>
                            setSelectedLeafId((curr) => (curr === child.id ? null : child.id))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedLeafId((curr) => (curr === child.id ? null : child.id));
                            }
                          }}
                        >
                          <rect
                            x={leafX}
                            y={cy - 34}
                            width={leafW}
                            height={68}
                            rx={14}
                            fill={fillCol}
                            stroke={strokeCol}
                            strokeWidth={isSelected ? 2 : 1.2}
                          />
                          <circle cx={leafX + 18} cy={cy - 10} r={4.5} fill={dotColor} />
                          <text
                            x={leafX + 30}
                            y={cy - 10}
                            dominantBaseline="central"
                            fontSize="12.5"
                            fontWeight="600"
                            fill={pal.textMain}
                          >
                            {truncateLabel(child.label, 18)}
                          </text>
                          <rect
                            x={leafX + leafW - sw - 10}
                            y={cy - 20}
                            width={sw}
                            height={19}
                            rx={6}
                            fill={pal.pillBg}
                          />
                          <text
                            x={leafX + leafW - sw / 2 - 10}
                            y={cy - 10}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="9.6"
                            fontWeight="600"
                            fill={dotColor}
                          >
                            {statusShort}
                          </text>
                          <text
                            x={leafX + 30}
                            y={cy + 12}
                            dominantBaseline="central"
                            fontSize="11.5"
                            fill={pal.textMuted}
                          >
                            {truncateLabel(child.sub, 30)}
                          </text>
                          <circle
                            cx={leafX}
                            cy={cy}
                            r={3.5}
                            fill={pal.cardBg}
                            stroke={strokeCol}
                            strokeWidth={1.5}
                          />
                        </g>
                      );
                    })
                  ) : activeBranch ? (
                    <g>
                      <rect
                        x={leafX}
                        y={rootY - 34}
                        width={leafW}
                        height={68}
                        rx={14}
                        fill={pal.cardBg}
                        stroke={pal.cardBorder}
                        strokeDasharray="4 4"
                        strokeWidth={1.2}
                      />
                      <text
                        x={leafX + leafW / 2}
                        y={rootY - 8}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="12.5"
                        fontWeight="600"
                        fill={pal.textMain}
                      >
                        Belum ada item anak
                      </text>
                      <text
                        x={leafX + leafW / 2}
                        y={rootY + 12}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="11"
                        fill={pal.textMuted}
                      >
                        Cabang ini sedang kosong
                      </text>
                    </g>
                  ) : null}
                </g>
              </svg>
            )}
          </div>

          {/* Bottom Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1 w-4 rounded-full bg-blue-600 dark:bg-blue-400" />
                Alur aktif
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1 w-4 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                Lulus QA / sehat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1 w-4 rounded-full bg-amber-600 dark:bg-amber-400" />
                Perlu review
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1 w-4 rounded-full bg-rose-600 dark:bg-rose-400" />
                Bottleneck / gagal
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Ketebalan pipa = volume / prioritas | Geser kanvas untuk pan
            </span>
          </div>
        </Card>

        {/* Right: Live Detail Inspector Drawer */}
        <Card className="flex w-full shrink-0 flex-col overflow-hidden p-0 xl:w-[360px]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {inspectorTarget ? inspectorTarget.id : 'HUB-ROOT'}
              </p>
              <h2 className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                {inspectorTarget ? inspectorTarget.label : 'WorkSense Hub'}
              </h2>
            </div>
            <span
              className={cx(
                'shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold',
                pillToneClass(inspectorTarget?.tone ?? 'active')
              )}
            >
              {inspectorTarget ? inspectorTarget.status : 'LIVE'}
            </span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {/* Compact Telemetry Strip */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-slate-200/70 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/70">
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">Tipe</p>
                <p className="mt-0.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {inspectorType}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/70 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/70">
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">Bobot Pipa</p>
                <p className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums dark:text-white">
                  {inspectorTarget ? inspectorTarget.weight.toFixed(1) : '5.0'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/70 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/70">
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">Owner</p>
                <p className="mt-0.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {inspectorTarget ? inspectorTarget.owner : 'F01-CMD'}
                </p>
              </div>
            </div>

            {/* Summary */}
            <div>
              <p className="mb-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
                Ringkasan Operasional
              </p>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {inspectorTarget
                  ? inspectorTarget.desc
                  : 'Pusat orkestrasi WorkSense Command. Pilih cabang untuk melihat pipa alur kerja secara langsung.'}
              </p>
            </div>

            {/* Metadata Key-Value List */}
            {inspectorTarget && inspectorTarget.meta.length > 0 ? (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200/80 text-xs dark:divide-slate-800 dark:border-slate-800">
                {inspectorTarget.meta.map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="shrink-0 text-slate-500 dark:text-slate-400">{k}</span>
                    <span className="truncate text-right font-medium text-slate-900 dark:text-slate-100">
                      {v}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Live Action: Jump to Full Page */}
            {inspectorTarget ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeLeaf?.queueItem) {
                      onInspectQueue(activeLeaf.queueItem);
                    } else if (activeLeaf?.signalItem) {
                      onInspectSignal(activeLeaf.signalItem);
                    } else {
                      onNavigate(inspectorTarget.targetRoute);
                    }
                  }}
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Icon name="externalLink" size={14} />
                  <span>Buka Halaman Detail</span>
                </button>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenOwnerNote({
                        target_pod: inspectorTarget.owner,
                        related_item_id: activeLeaf?.id
                      })
                    }
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <Icon name="notes" size={14} />
                    <span>Modal Directive</span>
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Live GAS Mutation: Queue Status Selector */}
            {isAdmin && activeLeaf?.queueItem ? (
              <div className="space-y-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                <label
                  htmlFor="ops-map-status-select"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Ubah Status Pipeline (Live GAS)
                </label>
                <div className="flex gap-2">
                  <select
                    id="ops-map-status-select"
                    value={statusDraft}
                    onChange={(e) => setStatusDraft(e.target.value)}
                    disabled={savingStatus}
                    className="min-h-[38px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {QUEUE_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingStatus || statusDraft === activeLeaf.queueItem.status}
                    onClick={() => void handleApplyStatus()}
                    className="min-h-[38px] rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    {savingStatus ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Live GAS Mutation: Quick Owner Directive */}
            {isAdmin ? (
              <div className="space-y-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                <label
                  htmlFor="ops-map-directive-input"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Kirim Owner Directive Cepat
                </label>
                <textarea
                  id="ops-map-directive-input"
                  rows={2}
                  value={directiveText}
                  onChange={(e) => setDirectiveText(e.target.value)}
                  disabled={savingDirective}
                  placeholder="Tulis arahan operasional untuk pod terkait..."
                  className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={savingDirective || !directiveText.trim()}
                    onClick={() => void handleQuickDirective()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <Icon name="send" size={13} />
                    <span>{savingDirective ? 'Mengirim...' : 'Kirim ke OWNER_NOTES'}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {localFeedback ? (
              <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                {localFeedback}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            <span className="tabular-nums">
              {inspectorTarget?.updated || syncedAtWib || 'Sinkron'} WIB
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedLeafId(null);
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              Reset Fokus
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
