import type {
  AlertStatus,
  ExecTarget,
  OwnerNotePriority,
  OwnerNoteStatus,
  QueueStatus,
  QuickMutableStatus,
  RosterStatus,
  SignalStatus
} from '../types';

export const APP_CONFIG = {
  appName: 'WorkSense Command',
  subtitle: 'Autonomous Operations Hub',
  spreadsheetName: 'AGY_OPS_CENTER_V2',
  spreadsheetId: '',
  canonicalScriptId: '',
  primaryAdminEmail: '',
  timezone: 'Asia/Jakarta',
  locale: 'id-ID',
  rpcTimeoutMs: 30000
} as const;

export const POD_IDS = [
  'F01-COMMAND',
  'F02-SCOUT',
  'F03-SIGNAL',
  'F04-QUANT',
  'F05-FORGE',
  'F06-ARCHITECT',
  'F07-SENTINEL'
] as const;

export const NOTE_TARGET_PODS = [
  'ALL-PODS',
  'F01-COMMAND',
  'F02-SCOUT',
  'F03-SIGNAL',
  'F04-QUANT',
  'F05-FORGE',
  'F06-ARCHITECT',
  'F07-SENTINEL'
] as const;

export const BUILDER_OPTIONS = [
  'AppsScript_Builder',
  'GSheet_Builder',
  'Excel_Builder',
  'PitchDeck_Builder',
  'GSlides_Builder',
  'PBI_Builder',
  'Tableau_Builder',
  'Portfolio_Web',
  'Document_Builder'
] as const;

export const EXEC_TARGETS: ExecTarget[] = ['CLOUD_F01', 'LOCAL_WIN'];

export const QUICK_MUTABLE_STATUSES: QuickMutableStatus[] = ['PENDING', 'PAUSED', 'DROPPED'];

export const QUEUE_STATUS_OPTIONS: QueueStatus[] = [
  'PENDING',
  'READY_CLOUD',
  'STAGING_DEPLOYED',
  'READY_LOCAL',
  'QA_PASSED',
  'APPROVED_PROD',
  'QA_FAILED',
  'NEEDS_HUMAN_REVIEW',
  'PAUSED',
  'DROPPED',
  'MERGED_DONE',
  'ARCHIVED'
];

export const SIGNAL_STATUS_OPTIONS: SignalStatus[] = [
  'NEW',
  'REVIEWED',
  'QUEUED',
  'DISMISSED',
  'ARCHIVED'
];

export const SIGNAL_CATEGORIES = ['CONTENT', 'COMPETITOR', 'DATASET', 'UI_REF'] as const;

export const SIGNAL_PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'] as const;

export const ROSTER_STATUS_OPTIONS: RosterStatus[] = ['ACTIVE', 'PAUSED', 'INACTIVE'];

export const ALERT_STATUS_OPTIONS: AlertStatus[] = ['OPEN', 'RESOLVED'];

export const OWNER_NOTE_STATUS_OPTIONS: OwnerNoteStatus[] = [
  'PENDING_REVIEW',
  'ACKNOWLEDGED',
  'DONE'
];

export const OWNER_NOTE_PRIORITY_OPTIONS: OwnerNotePriority[] = ['HIGH', 'MEDIUM', 'LOW'];

export const ATTENTION_STATUSES = new Set([
  'QA_PASSED',
  'READY_LOCAL',
  'NEEDS_HUMAN_REVIEW',
  'QA_FAILED'
]);

export const STATUS_CHART_COLORS: Record<string, string> = {
  PENDING: '#64748b',
  READY_CLOUD: '#0284c7',
  STAGING_DEPLOYED: '#2563eb',
  READY_LOCAL: '#d97706',
  QA_PASSED: '#059669',
  APPROVED_PROD: '#10b981',
  QA_FAILED: '#e11d48',
  NEEDS_HUMAN_REVIEW: '#be123c',
  PAUSED: '#ea580c',
  DROPPED: '#94a3b8',
  MERGED_DONE: '#047857',
  ARCHIVED: '#cbd5e1'
};

export const SIGNAL_CATEGORY_COLORS: Record<string, string> = {
  CONTENT: '#2563eb',
  COMPETITOR: '#d97706',
  DATASET: '#059669',
  UI_REF: '#0d9488'
};

export interface ExternalLinkItem {
  id: string;
  label: string;
  shortLabel: string;
  role: string;
  url: string;
  icon: 'briefcase' | 'github' | 'linkedin' | 'bookOpen' | 'store' | 'shoppingBag' | 'externalLink';
}

export const SOCIAL_QUICK_LINKS: ExternalLinkItem[] = [
  {
    id: 'fastwork',
    label: 'Fastwork',
    shortLabel: 'FW',
    role: 'Jasa BI & Dashboard',
    url: 'https://fastwork.id/user/iamikhsan',
    icon: 'briefcase'
  },
  {
    id: 'github',
    label: 'GitHub',
    shortLabel: 'GH',
    role: 'Repository & Portfolio',
    url: 'https://github.com/iamikhsank',
    icon: 'github'
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    shortLabel: 'IN',
    role: 'Konten & Authority',
    url: 'https://www.linkedin.com/',
    icon: 'linkedin'
  },
  {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'MD',
    role: 'Artikel Teknis',
    url: 'https://medium.com/',
    icon: 'bookOpen'
  },
  {
    id: 'lynkid',
    label: 'Lynk.id',
    shortLabel: 'LK',
    role: 'Produk Digital',
    url: 'https://lynk.id/',
    icon: 'store'
  },
  {
    id: 'shopee',
    label: 'Shopee',
    shortLabel: 'SH',
    role: 'Marketplace Template',
    url: 'https://shopee.co.id/',
    icon: 'shoppingBag'
  }
];
