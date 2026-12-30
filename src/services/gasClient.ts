import {
  ALERT_STATUS_OPTIONS,
  APP_CONFIG,
  OWNER_NOTE_STATUS_OPTIONS,
  QUEUE_STATUS_OPTIONS,
  ROSTER_STATUS_OPTIONS,
  SIGNAL_STATUS_OPTIONS
} from '../config/schema';
import type {
  AddOwnerNotePayload,
  AddOwnerNoteResult,
  AgentRosterRow,
  ApproveProductionPayload,
  BuilderQueueRow,
  CreateQueuePayload,
  OpsBootstrapData,
  OwnerNoteRow,
  PromoteSignalPayload,
  PromoteSignalResult,
  ResolveAlertPayload,
  RpcResponse,
  SignalRadarRow,
  SystemAlertRow,
  UpdateAlertStatusPayload,
  UpdateOwnerNoteStatusPayload,
  UpdateQueueStatusPayload,
  UpdateRosterStatusPayload,
  UpdateSignalStatusPayload,
  UserRole
} from '../types';
import { formatNowWib } from '../utils/format';
import { createDemoBootstrapData } from './mockData';

interface GasRunner {
  withSuccessHandler: (cb: (result: unknown) => void) => GasRunner;
  withFailureHandler: (cb: (err: unknown) => void) => GasRunner;
  [fnName: string]: unknown;
}

declare global {
  interface Window {
    google?: {
      script?: {
        run?: GasRunner;
      };
    };
  }
}

const STORAGE_API_URL_KEY = 'worksense_gas_api_url';
const STORAGE_API_TOKEN_KEY = 'worksense_gas_api_token';
const STORAGE_DEMO_MODE_KEY = 'worksense_demo_mode';
const ENV_DEFAULT_API_URL = (import.meta.env.VITE_GAS_API_URL || '').trim();

export interface ApiConnectionConfig {
  apiUrl: string;
  token: string;
}

export function getStoredApiConfig(): ApiConnectionConfig {
  if (typeof window === 'undefined') {
    return { apiUrl: ENV_DEFAULT_API_URL, token: '' };
  }
  const savedUrl = (window.localStorage.getItem(STORAGE_API_URL_KEY) || '').trim();
  const savedToken = (window.localStorage.getItem(STORAGE_API_TOKEN_KEY) || '').trim();
  return {
    apiUrl: savedUrl || ENV_DEFAULT_API_URL,
    token: savedToken
  };
}

export function saveApiConfig(apiUrl: string, token: string): void {
  demoStore = null;
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_API_URL_KEY, apiUrl.trim());
  window.localStorage.setItem(STORAGE_API_TOKEN_KEY, token.trim());
  window.localStorage.removeItem(STORAGE_DEMO_MODE_KEY);
}

export function clearApiConfig(): void {
  demoStore = null;
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_API_TOKEN_KEY);
  window.localStorage.removeItem(STORAGE_DEMO_MODE_KEY);
}

export function isDemoModeEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(STORAGE_DEMO_MODE_KEY) === '1';
}

export function setDemoModeEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  if (enabled) {
    window.localStorage.setItem(STORAGE_DEMO_MODE_KEY, '1');
  } else {
    window.localStorage.removeItem(STORAGE_DEMO_MODE_KEY);
  }
}

export function isGasIframeRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.google !== 'undefined' &&
    typeof window.google.script !== 'undefined' &&
    typeof window.google.script.run !== 'undefined'
  );
}

export function hasActiveApiConfig(): boolean {
  const cfg = getStoredApiConfig();
  return Boolean(cfg.apiUrl && cfg.token);
}

export function isGasRuntime(): boolean {
  return isGasIframeRuntime() || hasActiveApiConfig();
}

async function invokeGasHttpApi<T>(fnName: string, args: unknown[] = []): Promise<RpcResponse<T>> {
  const cfg = getStoredApiConfig();
  if (!cfg.apiUrl || !cfg.token) {
    return {
      success: false,
      data: null,
      error: 'UNAUTHORIZED: Koneksi API GAS belum dikonfigurasi.',
      meta: { code: 'UNAUTHORIZED', timestampWib: formatNowWib() }
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), APP_CONFIG.rpcTimeoutMs);

  try {
    // Zero-preflight CORS simple POST (text/plain) with redirect: 'follow' for GAS /exec
    const payload = args.length <= 1 ? args[0] : args;
    const res = await fetch(cfg.apiUrl, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify({
        action: fnName,
        payload: payload === undefined ? null : payload,
        token: cfg.token
      })
    });

    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return {
        success: false,
        data: null,
        error: 'Respons GAS bukan JSON valid. Pastikan Web App dideploy sebagai USER_DEPLOYING + ANYONE_ANONYMOUS dengan URL /exec.',
        meta: { code: 'INVALID_JSON_RESPONSE', timestampWib: formatNowWib() }
      };
    }

    if (parsed && typeof parsed === 'object' && 'success' in parsed) {
      const envelope = parsed as RpcResponse<T>;
      return {
        success: Boolean(envelope.success),
        data: envelope.data ?? null,
        error: envelope.error ? String(envelope.error) : null,
        meta: envelope.meta
      };
    }

    return {
      success: false,
      data: null,
      error: 'Format respons API GAS tidak sesuai standar envelope.',
      meta: { code: 'INVALID_ENVELOPE', timestampWib: formatNowWib() }
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      success: false,
      data: null,
      error: isAbort
        ? `Permintaan ${fnName} melewati batas waktu (${APP_CONFIG.rpcTimeoutMs / 1000} detik).`
        : err instanceof Error
          ? err.message
          : 'Gagal menghubungi API Google Apps Script.',
      meta: { code: isAbort ? 'RPC_TIMEOUT' : 'NETWORK_ERROR', timestampWib: formatNowWib() }
    };
  } finally {
    window.clearTimeout(timer);
  }
}

let demoStore: OpsBootstrapData | null = null;
let demoRole: UserRole = 'admin';

function getDemoStore(): OpsBootstrapData {
  if (!demoStore) {
    demoStore = createDemoBootstrapData(demoRole);
  }
  return demoStore;
}

export function setDemoRole(role: UserRole): void {
  demoRole = role;
  if (demoStore) {
    demoStore = {
      ...demoStore,
      user: {
        email: role === 'admin' ? 'owner@worksense.demo' : 'viewer@worksense.demo',
        role,
        isPrimaryAdmin: role === 'admin',
        permissions: role === 'admin' ? ['*'] : ['read:*']
      }
    };
  }
}

function invokeGasRpc<T>(fnName: string, args: unknown[] = []): Promise<RpcResponse<T>> {
  if (!isGasIframeRuntime() && hasActiveApiConfig()) {
    return invokeGasHttpApi<T>(fnName, args);
  }
  return new Promise((resolve) => {
    if (!isGasIframeRuntime()) {
      resolve({
        success: false,
        data: null,
        error: 'Runtime Google Apps Script tidak tersedia.',
        meta: { code: 'NO_GAS_RUNTIME', timestampWib: formatNowWib() }
      });
      return;
    }

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({
        success: false,
        data: null,
        error: `Permintaan ${fnName} melewati batas waktu (${APP_CONFIG.rpcTimeoutMs / 1000} detik).`,
        meta: { code: 'RPC_TIMEOUT', timestampWib: formatNowWib() }
      });
    }, APP_CONFIG.rpcTimeoutMs);

    try {
      const runner = window.google!.script!.run!
        .withSuccessHandler((raw: unknown) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);

          if (raw && typeof raw === 'object' && 'success' in raw) {
            const envelope = raw as RpcResponse<T>;
            resolve({
              success: Boolean(envelope.success),
              data: envelope.data ?? null,
              error: envelope.error ? String(envelope.error) : null,
              meta: envelope.meta
            });
          } else {
            resolve({
              success: false,
              data: null,
              error: `Format respons RPC ${fnName} tidak valid.`,
              meta: { code: 'INVALID_ENVELOPE', timestampWib: formatNowWib() }
            });
          }
        })
        .withFailureHandler((err: unknown) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          const message =
            err && typeof err === 'object' && 'message' in err
              ? String((err as { message: unknown }).message)
              : String(err || 'Gagal memanggil server Apps Script.');
          resolve({
            success: false,
            data: null,
            error: message,
            meta: { code: 'RPC_FAILURE', timestampWib: formatNowWib() }
          });
        });

      const targetFn = runner[fnName];
      if (typeof targetFn !== 'function') {
        settled = true;
        window.clearTimeout(timer);
        resolve({
          success: false,
          data: null,
          error: `Fungsi backend ${fnName} tidak ditemukan.`,
          meta: { code: 'MISSING_RPC', timestampWib: formatNowWib() }
        });
        return;
      }

      (targetFn as (...fnArgs: unknown[]) => void).apply(runner, args);
    } catch (err) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : String(err),
        meta: { code: 'RPC_EXCEPTION', timestampWib: formatNowWib() }
      });
    }
  });
}

function generateDemoPrefixedId(existingIds: string[], basePrefix: string): string {
  const now = formatNowWib();
  const compact = now.slice(0, 10).replace(/-/g, '');
  const prefix = `${basePrefix}-${compact}-`;
  let maxSeq = 0;
  for (const id of existingIds) {
    if (id.startsWith(prefix)) {
      const seq = parseInt(id.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  const next = maxSeq + 1;
  return `${prefix}${next < 10 ? `0${next}` : next}`;
}

function forbiddenDemo<T>(permission: string): RpcResponse<T> {
  return {
    success: false,
    data: null,
    error: `FORBIDDEN: Peran viewer tidak memiliki izin ${permission}.`,
    meta: { code: 'FORBIDDEN', timestampWib: formatNowWib() }
  };
}

export const gasClient = {
  isProductionGas: isGasRuntime,

  async getBootstrapData(forceRefresh = true): Promise<RpcResponse<OpsBootstrapData>> {
    if (isGasRuntime()) {
      return invokeGasRpc<OpsBootstrapData>('opsWeb_getBootstrapData', [Boolean(forceRefresh)]);
    }
    const store = getDemoStore();
    return {
      success: true,
      data: {
        ...store,
        queue: store.queue.map((item) => ({ ...item })),
        roster: store.roster.map((item) => ({ ...item })),
        qaLogs: store.qaLogs.map((item) => ({ ...item })),
        systemAlerts: store.systemAlerts.map((item) => ({ ...item })),
        signals: store.signals.map((item) => ({ ...item })),
        ownerNotes: store.ownerNotes.map((item) => ({ ...item })),
        formulaWarnings: [],
        fromCache: false,
        syncedAtWib: formatNowWib()
      },
      error: null,
      meta: { timestampWib: formatNowWib(), version: 'demo-local-v3' }
    };
  },

  async clearCache(): Promise<RpcResponse<{ cleared: boolean }>> {
    if (isGasRuntime()) {
      return invokeGasRpc<{ cleared: boolean }>('opsWeb_clearCache');
    }
    return {
      success: true,
      data: { cleared: true },
      error: null,
      meta: { timestampWib: formatNowWib(), version: 'demo-local-v3' }
    };
  },

  async createQueueItem(payload: CreateQueuePayload): Promise<RpcResponse<BuilderQueueRow>> {
    if (isGasRuntime()) {
      return invokeGasRpc<BuilderQueueRow>('opsWeb_createQueueItem', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:queue');
    const queueId = generateDemoPrefixedId(store.queue.map((r) => r.queue_id), 'PRJ');
    const createdAtWib = formatNowWib();
    const trimmedNotes = payload.notes.trim();
    const finalNotes = trimmedNotes.startsWith('[BRIEF_READY]')
      ? trimmedNotes
      : trimmedNotes
        ? `[BRIEF_READY] ${trimmedNotes}`
        : '[BRIEF_READY] Perintah proyek baru via WorkSense Command.';
    const row: BuilderQueueRow = {
      queue_id: queueId,
      created_at_wib: createdAtWib,
      project_name: payload.project_name.trim(),
      owner_pod: payload.owner_pod,
      target_builder: payload.target_builder.trim(),
      exec_target: payload.exec_target,
      status: 'PENDING',
      est_minutes: Math.max(0, Math.round(payload.est_minutes || 0)),
      retry_count: 0,
      staging_url: payload.staging_url.trim() || '-',
      spec_path: payload.spec_path.trim() || `03_ACTIVE_PROJECTS/${queueId}/00_brief.md`,
      notes: finalNotes,
      updated_at_wib: createdAtWib,
      updated_by: 'OWNER_WEB'
    };
    store.queue = [...store.queue, row];
    return {
      success: true,
      data: row,
      error: null,
      meta: { action: 'CREATE_QUEUE_ITEM', timestampWib: createdAtWib }
    };
  },

  async updateQueueStatus(payload: UpdateQueueStatusPayload): Promise<RpcResponse<BuilderQueueRow>> {
    if (isGasRuntime()) {
      return invokeGasRpc<BuilderQueueRow>('opsWeb_updateQueueStatus', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:queue');
    if (payload.status && !QUEUE_STATUS_OPTIONS.includes(payload.status)) {
      return {
        success: false,
        data: null,
        error: `VALIDATION_ERROR: Status queue tidak valid (${payload.status}).`,
        meta: { code: 'VALIDATION_ERROR', timestampWib: formatNowWib() }
      };
    }
    const idx = store.queue.findIndex((item) => item.queue_id === payload.queue_id);
    if (idx === -1) {
      return {
        success: false,
        data: null,
        error: `NOT_FOUND: Queue ID ${payload.queue_id} tidak ditemukan.`,
        meta: { code: 'NOT_FOUND', timestampWib: formatNowWib() }
      };
    }
    const current = store.queue[idx];
    const nowWib = formatNowWib();
    const updated: BuilderQueueRow = {
      ...current,
      status: payload.status ?? current.status,
      notes: payload.notes !== undefined ? payload.notes.trim() : current.notes,
      retry_count: payload.reset_retry ? 0 : current.retry_count,
      updated_at_wib: nowWib,
      updated_by: store.user.isPrimaryAdmin ? 'OWNER_WEB' : 'VIEWER_WEB'
    };
    store.queue = store.queue.map((item, i) => (i === idx ? updated : item));
    return {
      success: true,
      data: updated,
      error: null,
      meta: { action: 'UPDATE_QUEUE_STATUS', timestampWib: nowWib }
    };
  },

  async approveForProduction(
    payload: ApproveProductionPayload
  ): Promise<RpcResponse<BuilderQueueRow>> {
    if (isGasRuntime()) {
      return invokeGasRpc<BuilderQueueRow>('opsWeb_approveForProduction', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:queue');
    const idx = store.queue.findIndex((item) => item.queue_id === payload.queue_id);
    if (idx === -1) {
      return {
        success: false,
        data: null,
        error: `NOT_FOUND: Queue ID ${payload.queue_id} tidak ditemukan.`,
        meta: { code: 'NOT_FOUND', timestampWib: formatNowWib() }
      };
    }
    const hasQaPassed = store.qaLogs.some(
      (log) => log.queue_id === payload.queue_id && log.verdict.toUpperCase() === 'QA_PASSED'
    );
    if (!hasQaPassed) {
      return {
        success: false,
        data: null,
        error: `VALIDATION_ERROR: Proyek ${payload.queue_id} belum memiliki verdict QA_PASSED di tab QA_LOGS.`,
        meta: { code: 'VALIDATION_ERROR', timestampWib: formatNowWib() }
      };
    }
    const current = store.queue[idx];
    const nowWib = formatNowWib();
    const noteSuffix = (payload.approval_note || '').trim();
    const tag = noteSuffix
      ? `[APPROVED_BY_OWNER ${nowWib} WIB] ${noteSuffix}`
      : `[APPROVED_BY_OWNER ${nowWib} WIB]`;
    const mergedNotes = current.notes && current.notes !== '-' ? `${current.notes} | ${tag}` : tag;
    const updated: BuilderQueueRow = {
      ...current,
      status: 'APPROVED_PROD',
      notes: mergedNotes,
      updated_at_wib: nowWib,
      updated_by: 'OWNER_WEB'
    };
    store.queue = store.queue.map((item, i) => (i === idx ? updated : item));
    return {
      success: true,
      data: updated,
      error: null,
      meta: { action: 'APPROVE_FOR_PRODUCTION', timestampWib: nowWib }
    };
  },

  async updateSignalStatus(payload: UpdateSignalStatusPayload): Promise<RpcResponse<SignalRadarRow>> {
    if (isGasRuntime()) {
      return invokeGasRpc<SignalRadarRow>('opsWeb_updateSignalStatus', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:signals');
    if (!SIGNAL_STATUS_OPTIONS.includes(payload.status)) {
      return {
        success: false,
        data: null,
        error: `VALIDATION_ERROR: Status signal tidak valid (${payload.status}).`,
        meta: { code: 'VALIDATION_ERROR', timestampWib: formatNowWib() }
      };
    }
    const idx = store.signals.findIndex((item) => item.signal_id === payload.signal_id);
    if (idx === -1) {
      return {
        success: false,
        data: null,
        error: `NOT_FOUND: Signal ID ${payload.signal_id} tidak ditemukan.`,
        meta: { code: 'NOT_FOUND', timestampWib: formatNowWib() }
      };
    }
    const updated: SignalRadarRow = { ...store.signals[idx], status: payload.status };
    store.signals = store.signals.map((item, i) => (i === idx ? updated : item));
    return {
      success: true,
      data: updated,
      error: null,
      meta: { action: 'UPDATE_SIGNAL_STATUS', timestampWib: formatNowWib() }
    };
  },

  async promoteSignalToQueue(payload: PromoteSignalPayload): Promise<RpcResponse<PromoteSignalResult>> {
    if (isGasRuntime()) {
      return invokeGasRpc<PromoteSignalResult>('opsWeb_promoteSignalToQueue', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:signals');
    const idx = store.signals.findIndex((item) => item.signal_id === payload.signal_id);
    if (idx === -1) {
      return {
        success: false,
        data: null,
        error: `NOT_FOUND: Signal ID ${payload.signal_id} tidak ditemukan.`,
        meta: { code: 'NOT_FOUND', timestampWib: formatNowWib() }
      };
    }
    const signal = store.signals[idx];
    const queueId = generateDemoPrefixedId(store.queue.map((r) => r.queue_id), 'PRJ');
    const now = formatNowWib();
    const extraNotes = (payload.notes || '').trim();
    const finalNotes = `[BRIEF_READY] Dipromosikan dari ${signal.signal_id} (${signal.category}).${extraNotes ? ` ${extraNotes}` : ''}`;
    const queueRow: BuilderQueueRow = {
      queue_id: queueId,
      created_at_wib: now,
      project_name: (payload.project_name || signal.title).trim(),
      owner_pod: payload.owner_pod,
      target_builder: payload.target_builder,
      exec_target: payload.exec_target,
      status: 'PENDING',
      est_minutes: Math.max(0, Math.round(payload.est_minutes || 0)),
      retry_count: 0,
      staging_url: '-',
      spec_path: signal.file_url && signal.file_url !== '-' ? signal.file_url : `03_ACTIVE_PROJECTS/${queueId}/00_brief.md`,
      notes: finalNotes
    };
    const signalRow: SignalRadarRow = { ...signal, status: 'QUEUED' };
    store.queue = [...store.queue, queueRow];
    store.signals = store.signals.map((item, i) => (i === idx ? signalRow : item));
    return {
      success: true,
      data: { queueRow, signalRow },
      error: null,
      meta: { action: 'PROMOTE_SIGNAL_TO_QUEUE', timestampWib: now }
    };
  },

  async updateRosterStatus(payload: UpdateRosterStatusPayload): Promise<RpcResponse<AgentRosterRow>> {
    if (isGasRuntime()) {
      return invokeGasRpc<AgentRosterRow>('opsWeb_updateRosterStatus', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:roster');
    if (!ROSTER_STATUS_OPTIONS.includes(payload.status)) {
      return {
        success: false,
        data: null,
        error: `VALIDATION_ERROR: Status roster tidak valid (${payload.status}).`,
        meta: { code: 'VALIDATION_ERROR', timestampWib: formatNowWib() }
      };
    }
    const idx = store.roster.findIndex((item) => item.pod_id === payload.pod_id);
    if (idx === -1) {
      return {
        success: false,
        data: null,
        error: `NOT_FOUND: Pod ${payload.pod_id} tidak ditemukan.`,
        meta: { code: 'NOT_FOUND', timestampWib: formatNowWib() }
      };
    }
    const updated: AgentRosterRow = { ...store.roster[idx], status: payload.status };
    store.roster = store.roster.map((item, i) => (i === idx ? updated : item));
    return {
      success: true,
      data: updated,
      error: null,
      meta: { action: 'UPDATE_ROSTER_STATUS', timestampWib: formatNowWib() }
    };
  },

  async updateAlertStatus(payload: UpdateAlertStatusPayload): Promise<RpcResponse<SystemAlertRow>> {
    if (isGasRuntime()) {
      return invokeGasRpc<SystemAlertRow>('opsWeb_updateAlertStatus', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:alerts');
    if (!ALERT_STATUS_OPTIONS.includes(payload.status)) {
      return {
        success: false,
        data: null,
        error: `VALIDATION_ERROR: Status alert tidak valid (${payload.status}).`,
        meta: { code: 'VALIDATION_ERROR', timestampWib: formatNowWib() }
      };
    }
    const idx = store.systemAlerts.findIndex((item) => item.alert_id === payload.alert_id);
    if (idx === -1) {
      return {
        success: false,
        data: null,
        error: `NOT_FOUND: Alert ID ${payload.alert_id} tidak ditemukan.`,
        meta: { code: 'NOT_FOUND', timestampWib: formatNowWib() }
      };
    }
    const now = formatNowWib();
    const updated: SystemAlertRow = {
      ...store.systemAlerts[idx],
      status: payload.status,
      resolved_at_wib: payload.status === 'RESOLVED' ? now : '-'
    };
    store.systemAlerts = store.systemAlerts.map((item, i) => (i === idx ? updated : item));
    return {
      success: true,
      data: updated,
      error: null,
      meta: { action: 'UPDATE_ALERT_STATUS', timestampWib: now }
    };
  },

  async resolveAlert(payload: ResolveAlertPayload): Promise<RpcResponse<SystemAlertRow>> {
    return this.updateAlertStatus({ alert_id: payload.alert_id, status: 'RESOLVED' });
  },

  async addOwnerNote(payload: AddOwnerNotePayload): Promise<RpcResponse<AddOwnerNoteResult>> {
    if (isGasRuntime()) {
      return invokeGasRpc<AddOwnerNoteResult>('opsWeb_addOwnerNote', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:notes');
    const now = formatNowWib();
    const noteId = generateDemoPrefixedId(store.ownerNotes.map((n) => n.note_id), 'NOTE');
    const relatedId = (payload.related_item_id || '-').trim() || '-';
    const noteRow: OwnerNoteRow = {
      note_id: noteId,
      created_at_wib: now,
      target_pod: payload.target_pod,
      related_item_id: relatedId,
      priority: payload.priority,
      note_text: payload.note_text.trim(),
      status: 'PENDING_REVIEW',
      reviewed_by: '-',
      reviewed_at_wib: '-'
    };
    store.ownerNotes = [...store.ownerNotes, noteRow];

    let syncedQueueRow: BuilderQueueRow | null = null;
    if (payload.syncToQueueNotes && relatedId !== '-') {
      const qIdx = store.queue.findIndex((q) => q.queue_id === relatedId);
      if (qIdx !== -1) {
        const tag = `[OWNER_NOTE ${now} WIB -> ${payload.target_pod}]: ${noteRow.note_text}`;
        const prevNotes = store.queue[qIdx].notes;
        syncedQueueRow = {
          ...store.queue[qIdx],
          notes: prevNotes && prevNotes !== '-' ? `${prevNotes} | ${tag}` : tag,
          updated_at_wib: now,
          updated_by: 'OWNER_WEB'
        };
        store.queue = store.queue.map((item, i) => (i === qIdx ? syncedQueueRow! : item));
      }
    }

    return {
      success: true,
      data: { noteRow, syncedQueueRow },
      error: null,
      meta: { action: 'ADD_OWNER_NOTE', timestampWib: now }
    };
  },

  async updateOwnerNoteStatus(
    payload: UpdateOwnerNoteStatusPayload
  ): Promise<RpcResponse<OwnerNoteRow>> {
    if (isGasRuntime()) {
      return invokeGasRpc<OwnerNoteRow>('opsWeb_updateOwnerNoteStatus', [payload]);
    }
    const store = getDemoStore();
    if (!store.user.permissions.includes('*')) return forbiddenDemo('write:notes');
    if (!OWNER_NOTE_STATUS_OPTIONS.includes(payload.status)) {
      return {
        success: false,
        data: null,
        error: `VALIDATION_ERROR: Status catatan tidak valid (${payload.status}).`,
        meta: { code: 'VALIDATION_ERROR', timestampWib: formatNowWib() }
      };
    }
    const idx = store.ownerNotes.findIndex((n) => n.note_id === payload.note_id);
    if (idx === -1) {
      return {
        success: false,
        data: null,
        error: `NOT_FOUND: Note ID ${payload.note_id} tidak ditemukan.`,
        meta: { code: 'NOT_FOUND', timestampWib: formatNowWib() }
      };
    }
    const now = formatNowWib();
    const updated: OwnerNoteRow = {
      ...store.ownerNotes[idx],
      status: payload.status,
      reviewed_by: payload.status === 'PENDING_REVIEW' ? '-' : store.user.email,
      reviewed_at_wib: payload.status === 'PENDING_REVIEW' ? '-' : now
    };
    store.ownerNotes = store.ownerNotes.map((item, i) => (i === idx ? updated : item));
    return {
      success: true,
      data: updated,
      error: null,
      meta: { action: 'UPDATE_OWNER_NOTE_STATUS', timestampWib: now }
    };
  }
};
