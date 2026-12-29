export type QueueStatus =
  | 'PENDING'
  | 'READY_CLOUD'
  | 'STAGING_DEPLOYED'
  | 'READY_LOCAL'
  | 'QA_PASSED'
  | 'APPROVED_PROD'
  | 'QA_FAILED'
  | 'NEEDS_HUMAN_REVIEW'
  | 'PAUSED'
  | 'DROPPED'
  | 'MERGED_DONE'
  | 'ARCHIVED';

export type QuickMutableStatus = 'PENDING' | 'PAUSED' | 'DROPPED';

export type SignalStatus = 'NEW' | 'REVIEWED' | 'QUEUED' | 'DISMISSED' | 'ARCHIVED';

export type RosterStatus = 'ACTIVE' | 'PAUSED' | 'INACTIVE';

export type AlertStatus = 'OPEN' | 'RESOLVED';

export type OwnerNoteStatus = 'PENDING_REVIEW' | 'ACKNOWLEDGED' | 'DONE';

export type OwnerNotePriority = 'HIGH' | 'MEDIUM' | 'LOW';

export type ExecTarget = 'CLOUD_F01' | 'LOCAL_WIN';

export type UserRole = 'admin' | 'viewer';

export type AppRoute = '/' | '/ops-map' | '/queue' | '/roster' | '/signals' | '/qa-alerts' | '/notes';

export interface UserSession {
  email: string;
  role: UserRole;
  isPrimaryAdmin: boolean;
  permissions: string[];
}

export interface BuilderQueueRow {
  queue_id: string;
  created_at_wib: string;
  project_name: string;
  owner_pod: string;
  target_builder: string;
  exec_target: string;
  status: string;
  est_minutes: number;
  retry_count: number;
  staging_url: string;
  spec_path: string;
  notes: string;
  updated_at_wib?: string;
  updated_by?: string;
}

export interface AgentRosterRow {
  pod_id: string;
  email: string;
  tier: string;
  web_role: string;
  agy_role: string;
  schedule_web_wib: string;
  schedule_agy_wib: string;
  v1_avoid_slots: string;
  status: string;
}

export interface QaLogRow {
  qa_id: string;
  checked_at_wib: string;
  queue_id: string;
  auditor_engine: string;
  verdict: string;
  feature_score: number;
  visual_issues_count: number;
  bug_report_path: string;
  summary: string;
}

export interface SystemAlertRow {
  alert_id: string;
  created_at_wib: string;
  pod_id: string;
  alert_type: string;
  severity: string;
  status: string;
  detail: string;
  resolved_at_wib: string;
}

export interface SignalRadarRow {
  signal_id: string;
  created_at_wib: string;
  source_pod: string;
  category: string;
  title: string;
  priority_score: string;
  status: string;
  file_url: string;
  key_insight: string;
  dataset_url: string;
}

export interface OwnerNoteRow {
  note_id: string;
  created_at_wib: string;
  target_pod: string;
  related_item_id: string;
  priority: string;
  note_text: string;
  status: string;
  reviewed_by: string;
  reviewed_at_wib: string;
}

export interface OpsBootstrapData {
  user: UserSession;
  spreadsheetId: string;
  spreadsheetName: string;
  queue: BuilderQueueRow[];
  roster: AgentRosterRow[];
  qaLogs: QaLogRow[];
  systemAlerts: SystemAlertRow[];
  signals: SignalRadarRow[];
  ownerNotes: OwnerNoteRow[];
  formulaWarnings?: string[];
  fromCache?: boolean;
  isDemoData: boolean;
  syncedAtWib: string;
}

export interface RpcMeta {
  code?: string;
  action?: string;
  timestampWib?: string;
  version?: string;
}

export interface RpcResponse<T> {
  success: boolean;
  data: T | null;
  error: string | null;
  meta?: RpcMeta;
}

export interface CreateQueuePayload {
  project_name: string;
  owner_pod: string;
  target_builder: string;
  exec_target: ExecTarget;
  est_minutes: number;
  staging_url: string;
  spec_path: string;
  notes: string;
}

export interface UpdateQueueStatusPayload {
  queue_id: string;
  status?: QueueStatus;
  notes?: string;
  reset_retry?: boolean;
}

export interface UpdateSignalStatusPayload {
  signal_id: string;
  status: SignalStatus;
}

export interface PromoteSignalPayload {
  signal_id: string;
  project_name?: string;
  owner_pod: string;
  target_builder: string;
  exec_target: ExecTarget;
  est_minutes?: number;
  notes?: string;
}

export interface PromoteSignalResult {
  queueRow: BuilderQueueRow;
  signalRow: SignalRadarRow;
}

export interface UpdateRosterStatusPayload {
  pod_id: string;
  status: RosterStatus;
}

export interface UpdateAlertStatusPayload {
  alert_id: string;
  status: AlertStatus;
}

export interface ResolveAlertPayload {
  alert_id: string;
}

export interface AddOwnerNotePayload {
  target_pod: string;
  related_item_id?: string;
  priority: OwnerNotePriority;
  note_text: string;
  syncToQueueNotes?: boolean;
}

export interface AddOwnerNoteResult {
  noteRow: OwnerNoteRow;
  syncedQueueRow: BuilderQueueRow | null;
}

export interface UpdateOwnerNoteStatusPayload {
  note_id: string;
  status: OwnerNoteStatus;
}

export interface OwnerNotePrefill {
  target_pod?: string;
  related_item_id?: string;
  priority?: OwnerNotePriority;
  note_text?: string;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

export interface ApproveProductionPayload {
  queue_id: string;
  approval_note?: string;
}
