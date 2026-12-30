import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EmptyState } from './components/EmptyState';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ApiAuthGate } from './components/ApiAuthGate';
import { Layout, type GlobalFilterState } from './components/Layout';
import { OwnerNoteModal } from './components/OwnerNoteModal';
import { ToastStack } from './components/Toast';
import { Card, DashboardSkeleton, TooltipProvider } from './components/tremor';
import { ATTENTION_STATUSES } from './config/schema';
import { OpsMapPage } from './pages/OpsMapPage';
import { OverviewPage } from './pages/OverviewPage';
import { OwnerNotesPage } from './pages/OwnerNotesPage';
import { QaAlertsPage } from './pages/QaAlertsPage';
import { QueuePage } from './pages/QueuePage';
import { RosterPage } from './pages/RosterPage';
import { SignalsPage } from './pages/SignalsPage';
import {
  clearApiConfig,
  gasClient,
  getStoredApiConfig,
  hasActiveApiConfig,
  isDemoModeEnabled,
  isGasIframeRuntime,
  saveApiConfig,
  setDemoModeEnabled,
  setDemoRole
} from './services/gasClient';
import type {
  AddOwnerNotePayload,
  AlertStatus,
  AppRoute,
  ApproveProductionPayload,
  BuilderQueueRow,
  CreateQueuePayload,
  OpsBootstrapData,
  OwnerNotePrefill,
  OwnerNoteRow,
  OwnerNoteStatus,
  PromoteSignalPayload,
  RosterStatus,
  SignalRadarRow,
  SignalStatus,
  ToastMessage,
  UpdateQueueStatusPayload,
  UserRole
} from './types';
import { isRecordAdmin } from './utils/format';

const AUTO_POLL_INTERVAL_MS = 30000;
const VISIBILITY_REFRESH_MIN_GAP_MS = 5000;

const EMPTY_GLOBAL_FILTER: GlobalFilterState = {
  search: '',
  status: '',
  ownerPod: '',
  execTarget: '',
  attentionOnly: false
};

function parseHashRoute(): AppRoute {
  if (typeof window === 'undefined') return '/';
  const raw = window.location.hash.replace(/^#/, '');
  if (
    raw === '/ops-map' ||
    raw === '/queue' ||
    raw === '/roster' ||
    raw === '/signals' ||
    raw === '/qa-alerts' ||
    raw === '/notes'
  ) {
    return raw;
  }
  return '/';
}

function readInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem('agy_ops_theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(parseHashRoute);
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [data, setData] = useState<OpsBootstrapData | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(
    () => isGasIframeRuntime() || hasActiveApiConfig() || isDemoModeEnabled()
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [queueFilterPreset, setQueueFilterPreset] = useState({ status: '', ownerPod: '' });
  const [selectedQueueItem, setSelectedQueueItem] = useState<BuilderQueueRow | null>(null);
  const [selectedSignalItem, setSelectedSignalItem] = useState<SignalRadarRow | null>(null);
  const [ownerNoteModalOpen, setOwnerNoteModalOpen] = useState(false);
  const [ownerNotePrefill, setOwnerNotePrefill] = useState<OwnerNotePrefill | null>(null);
  const [globalFilter, setGlobalFilter] = useState<GlobalFilterState>(EMPTY_GLOBAL_FILTER);
  const [filterPaneOpen, setFilterPaneOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem('agy_ops_theme', theme);
    } catch {
      // Ignore storage errors in sandboxed iframes
    }
  }, [theme]);

  const pushToast = useCallback((tone: ToastMessage['tone'], title: string, detail?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, title, detail }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const isFetchingRef = useRef(false);
  const lastSyncMsRef = useRef(0);

  const loadData = useCallback(
    async (showToastOnSuccess = false, forceRefresh = true, silent = false) => {
      if (silent && isFetchingRef.current) return;
      isFetchingRef.current = true;
      if (!silent) {
        setIsLoading(true);
        setLoadError(null);
      }
      try {
        const res = await gasClient.getBootstrapData(forceRefresh);
        if (!res.success || !res.data) {
          const errText = res.error || 'Gagal memuat data dari WorkSense Command.';
          if (res.meta?.code === 'UNAUTHORIZED' && !isGasIframeRuntime()) {
            clearApiConfig();
            setData(null);
            setAuthError(errText);
            setAuthReady(false);
            setIsLoading(false);
            return;
          }
          if (!silent) {
            setLoadError(errText);
            pushToast('error', 'Sinkronisasi gagal', errText);
          }
          return;
        }
        lastSyncMsRef.current = Date.now();
        const normalized: OpsBootstrapData = {
          ...res.data,
          roster: Array.isArray(res.data.roster) ? res.data.roster : [],
          signals: Array.isArray(res.data.signals) ? res.data.signals : [],
          ownerNotes: Array.isArray(res.data.ownerNotes) ? res.data.ownerNotes : []
        };
        setData(normalized);
        setSelectedQueueItem((current) => {
          if (!current) return null;
          return normalized.queue.find((item) => item.queue_id === current.queue_id) ?? null;
        });
        setSelectedSignalItem((current) => {
          if (!current) return null;
          return normalized.signals.find((item) => item.signal_id === current.signal_id) ?? null;
        });
        if (showToastOnSuccess) {
          pushToast('info', 'Data diperbarui', `Sinkron ${normalized.syncedAtWib} WIB`);
        }
      } finally {
        isFetchingRef.current = false;
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [pushToast]
  );

  useEffect(() => {
    if (!authReady) return;
    void loadData(false, true, false);
  }, [authReady, loadData]);

  useEffect(() => {
    if (!authReady || typeof window === 'undefined' || typeof document === 'undefined') return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void loadData(false, true, true);
      }
    }, AUTO_POLL_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (!document.hidden && Date.now() - lastSyncMsRef.current >= VISIBILITY_REFRESH_MIN_GAP_MS) {
        void loadData(false, true, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [authReady, loadData]);

  const handleConnectApi = useCallback(
    async (apiUrl: string, token: string): Promise<string | null> => {
      saveApiConfig(apiUrl, token);
      const res = await gasClient.getBootstrapData(true);
      if (!res.success || !res.data) {
        clearApiConfig();
        return res.error || 'Gagal memverifikasi token pada API GAS.';
      }
      const normalized: OpsBootstrapData = {
        ...res.data,
        roster: Array.isArray(res.data.roster) ? res.data.roster : [],
        signals: Array.isArray(res.data.signals) ? res.data.signals : [],
        ownerNotes: Array.isArray(res.data.ownerNotes) ? res.data.ownerNotes : []
      };
      setData(normalized);
      setLoadError(null);
      setAuthError(null);
      setIsLoading(false);
      setAuthReady(true);
      pushToast(
        'success',
        'Terhubung ke GAS API',
        `Sesi ${normalized.user.role === 'admin' ? 'Admin' : 'Viewer'} aktif`
      );
      return null;
    },
    [pushToast]
  );

  const handleEnterDemo = useCallback(() => {
    clearApiConfig();
    setDemoModeEnabled(true);
    setAuthError(null);
    setAuthReady(true);
  }, []);

  const handleDisconnectApi = useCallback(() => {
    clearApiConfig();
    setDemoModeEnabled(false);
    setData(null);
    setAuthError(null);
    setAuthReady(false);
  }, []);

  const navigate = useCallback(
    (target: AppRoute) => {
      setRoute(target);
      if (typeof window !== 'undefined') {
        window.location.hash = target;
      }
      if (
        target === '/roster' &&
        authReady &&
        Date.now() - lastSyncMsRef.current >= VISIBILITY_REFRESH_MIN_GAP_MS
      ) {
        void loadData(false, true, true);
      }
    },
    [authReady, loadData]
  );

  const triggerQuickSearch = useCallback(() => {
    setFilterPaneOpen(true);
    window.setTimeout(() => {
      const input = document.getElementById('global-filter-search');
      if (input) input.focus();
    }, 60);
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(parseHashRoute());
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        triggerQuickSearch();
      } else if (ev.key === 'Escape') {
        if (selectedQueueItem) setSelectedQueueItem(null);
        if (selectedSignalItem) setSelectedSignalItem(null);
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [triggerQuickSearch, selectedQueueItem, selectedSignalItem]);

  const handleOpenOwnerNote = useCallback((prefill?: OwnerNotePrefill) => {
    setOwnerNotePrefill(prefill ?? null);
    setOwnerNoteModalOpen(true);
  }, []);

  const handleFilterQueue = useCallback(
    (preset: { status?: string; ownerPod?: string }) => {
      setQueueFilterPreset({
        status: preset.status ?? '',
        ownerPod: preset.ownerPod ?? ''
      });
      navigate('/queue');
    },
    [navigate]
  );

  const handleInspectQueue = useCallback(
    (item: BuilderQueueRow) => {
      setSelectedQueueItem(item);
      navigate('/queue');
    },
    [navigate]
  );

  const handleInspectSignal = useCallback(
    (item: SignalRadarRow) => {
      setSelectedSignalItem(item);
      navigate('/signals');
    },
    [navigate]
  );

  const handleCreateQueueItem = useCallback(
    async (payload: CreateQueuePayload): Promise<boolean> => {
      const res = await gasClient.createQueueItem(payload);
      if (!res.success || !res.data) {
        pushToast('error', 'Gagal menambah antrean', res.error || 'Aksi ditolak.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              queue: [...prev.queue, res.data!],
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      pushToast('success', 'Proyek ditambahkan', `${res.data.queue_id} berstatus PENDING`);
      return true;
    },
    [pushToast]
  );

  const handleUpdateQueue = useCallback(
    async (payload: UpdateQueueStatusPayload): Promise<boolean> => {
      const res = await gasClient.updateQueueStatus(payload);
      if (!res.success || !res.data) {
        pushToast('error', 'Gagal memperbarui pipeline', res.error || 'Aksi ditolak.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              queue: prev.queue.map((item) =>
                item.queue_id === payload.queue_id ? res.data! : item
              ),
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      setSelectedQueueItem((curr) => (curr?.queue_id === payload.queue_id ? res.data! : curr));
      pushToast('success', 'Pipeline diperbarui', `${payload.queue_id} -> ${res.data.status}`);
      return true;
    },
    [pushToast]
  );

  const handleApproveForProduction = useCallback(
    async (payload: ApproveProductionPayload): Promise<boolean> => {
      const res = await gasClient.approveForProduction(payload);
      if (!res.success || !res.data) {
        pushToast('error', 'Approval produksi gagal', res.error || 'Aksi ditolak.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              queue: prev.queue.map((item) =>
                item.queue_id === payload.queue_id ? res.data! : item
              ),
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      setSelectedQueueItem((curr) => (curr?.queue_id === payload.queue_id ? res.data! : curr));
      pushToast(
        'success',
        'Disetujui untuk Produksi',
        `${payload.queue_id} -> APPROVED_PROD (siap diproses F01-COMMAND.AGY)`
      );
      return true;
    },
    [pushToast]
  );

  const handleUpdateSignalStatus = useCallback(
    async (signalId: string, status: SignalStatus): Promise<boolean> => {
      const res = await gasClient.updateSignalStatus({ signal_id: signalId, status });
      if (!res.success || !res.data) {
        pushToast('error', 'Gagal memperbarui sinyal', res.error || 'Aksi ditolak.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              signals: prev.signals.map((item) =>
                item.signal_id === signalId ? res.data! : item
              ),
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      setSelectedSignalItem((curr) => (curr?.signal_id === signalId ? res.data! : curr));
      pushToast('success', 'Status sinyal diperbarui', `${signalId} -> ${status}`);
      return true;
    },
    [pushToast]
  );

  const handlePromoteSignal = useCallback(
    async (payload: PromoteSignalPayload): Promise<boolean> => {
      const res = await gasClient.promoteSignalToQueue(payload);
      if (!res.success || !res.data) {
        pushToast('error', 'Gagal mempromosikan sinyal', res.error || 'Aksi ditolak.');
        return false;
      }
      const raw = res.data as typeof res.data & {
        queueItem?: BuilderQueueRow;
        signal?: SignalRadarRow;
      };
      const queueRow = raw.queueRow ?? raw.queueItem;
      const signalRow = raw.signalRow ?? raw.signal;
      if (!queueRow || !signalRow) {
        pushToast('error', 'Gagal mempromosikan sinyal', 'Format respons server tidak lengkap.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              queue: [...prev.queue, queueRow],
              signals: prev.signals.map((s) =>
                s.signal_id === signalRow.signal_id ? signalRow : s
              ),
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      setSelectedSignalItem((curr) =>
        curr?.signal_id === signalRow.signal_id ? signalRow : curr
      );
      pushToast(
        'success',
        'Dipromosikan ke Delivery Pipeline',
        `${signalRow.signal_id} -> ${queueRow.queue_id}`
      );
      return true;
    },
    [pushToast]
  );

  const handleUpdateRosterStatus = useCallback(
    async (podId: string, status: RosterStatus): Promise<boolean> => {
      const res = await gasClient.updateRosterStatus({ pod_id: podId, status });
      if (!res.success || !res.data) {
        pushToast('error', 'Gagal memperbarui status pod', res.error || 'Aksi ditolak.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              roster: prev.roster.map((item) => (item.pod_id === podId ? res.data! : item)),
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      pushToast('success', 'Status pod diperbarui', `${podId} -> ${status}`);
      return true;
    },
    [pushToast]
  );

  const handleUpdateAlertStatus = useCallback(
    async (alertId: string, status: AlertStatus): Promise<boolean> => {
      const res = await gasClient.updateAlertStatus({ alert_id: alertId, status });
      if (!res.success || !res.data) {
        pushToast('error', 'Gagal memperbarui alert', res.error || 'Aksi ditolak.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              systemAlerts: prev.systemAlerts.map((item) =>
                item.alert_id === alertId ? res.data! : item
              ),
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      pushToast('success', 'Status alert diperbarui', `${alertId} -> ${status}`);
      return true;
    },
    [pushToast]
  );

  const handleAddOwnerNote = useCallback(
    async (payload: AddOwnerNotePayload): Promise<boolean> => {
      const res = await gasClient.addOwnerNote(payload);
      if (!res.success || !res.data) {
        pushToast('error', 'Gagal menyimpan catatan', res.error || 'Aksi ditolak.');
        return false;
      }
      const raw = res.data as typeof res.data & {
        note?: OwnerNoteRow;
        syncedQueueItem?: BuilderQueueRow | null;
      };
      const noteRow = raw.noteRow ?? raw.note;
      const syncedQueueRow = raw.syncedQueueRow ?? raw.syncedQueueItem ?? null;
      if (!noteRow) {
        pushToast('error', 'Gagal menyimpan catatan', 'Format respons server tidak lengkap.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              ownerNotes: [...prev.ownerNotes, noteRow],
              queue: syncedQueueRow
                ? prev.queue.map((q) =>
                    q.queue_id === syncedQueueRow.queue_id ? syncedQueueRow : q
                  )
                : prev.queue,
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      if (syncedQueueRow) {
        setSelectedQueueItem((curr) =>
          curr?.queue_id === syncedQueueRow.queue_id ? syncedQueueRow : curr
        );
      }
      pushToast(
        'success',
        'Instruksi terkirim',
        syncedQueueRow
          ? `${noteRow.note_id} tersinkron ke ${syncedQueueRow.queue_id}`
          : `${noteRow.note_id} untuk ${noteRow.target_pod}`
      );
      return true;
    },
    [pushToast]
  );

  const handleUpdateOwnerNoteStatus = useCallback(
    async (noteId: string, status: OwnerNoteStatus): Promise<boolean> => {
      const res = await gasClient.updateOwnerNoteStatus({ note_id: noteId, status });
      if (!res.success || !res.data) {
        pushToast('error', 'Gagal memperbarui catatan', res.error || 'Aksi ditolak.');
        return false;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              ownerNotes: prev.ownerNotes.map((item) =>
                item.note_id === noteId ? res.data! : item
              ),
              syncedAtWib: res.meta?.timestampWib ?? prev.syncedAtWib
            }
          : prev
      );
      pushToast('success', 'Directive diperbarui', `${noteId} -> ${status}`);
      return true;
    },
    [pushToast]
  );

  const handleDemoRoleToggle = useCallback(
    (role: UserRole) => {
      setDemoRole(role);
      void loadData(false, false);
      pushToast(
        'info',
        'Role demo diubah',
        role === 'admin' ? 'Mode Administrator' : 'Mode Viewer (Read-only)'
      );
    },
    [loadData, pushToast]
  );

  const isAdmin = isRecordAdmin(data?.user.permissions);
  const openAlertsCount = useMemo(
    () => (data?.systemAlerts ?? []).filter((a) => a.status.toUpperCase() === 'OPEN').length,
    [data]
  );
  const attentionCount = useMemo(
    () => (data?.queue ?? []).filter((q) => ATTENTION_STATUSES.has(q.status)).length,
    [data]
  );
  const newSignalsCount = useMemo(
    () => (data?.signals ?? []).filter((s) => s.status.toUpperCase() === 'NEW').length,
    [data]
  );
  const pendingNotesCount = useMemo(
    () => (data?.ownerNotes ?? []).filter((n) => n.status.toUpperCase() === 'PENDING_REVIEW').length,
    [data]
  );

  const filteredQueue = useMemo(() => {
    const list = data?.queue ?? [];
    const q = globalFilter.search.trim().toLowerCase();
    return list.filter((row) => {
      if (globalFilter.attentionOnly && !ATTENTION_STATUSES.has(row.status)) return false;
      if (globalFilter.status && row.status !== globalFilter.status) return false;
      if (globalFilter.ownerPod && row.owner_pod !== globalFilter.ownerPod) return false;
      if (globalFilter.execTarget && row.exec_target !== globalFilter.execTarget) return false;
      if (q) {
        const hay = `${row.queue_id} ${row.project_name} ${row.owner_pod} ${row.target_builder} ${row.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, globalFilter]);

  const filteredAlerts = useMemo(() => {
    const list = data?.systemAlerts ?? [];
    if (!globalFilter.ownerPod && !globalFilter.search.trim()) return list;
    const q = globalFilter.search.trim().toLowerCase();
    return list.filter((a) => {
      if (globalFilter.ownerPod && a.pod_id !== globalFilter.ownerPod) return false;
      if (q && !`${a.alert_id} ${a.pod_id} ${a.alert_type} ${a.detail}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data, globalFilter]);

  if (!authReady) {
    return (
      <ErrorBoundary>
        <ApiAuthGate
          initialApiUrl={getStoredApiConfig().apiUrl}
          initialError={authError}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onConnect={handleConnectApi}
          onEnterDemo={handleEnterDemo}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <TooltipProvider delayDuration={120}>
        <Layout
          route={route}
          onNavigate={navigate}
          onQuickSearch={triggerQuickSearch}
          onOpenOwnerNote={() => handleOpenOwnerNote()}
          user={data?.user ?? null}
          syncedAtWib={data?.syncedAtWib ?? ''}
          isLoading={isLoading}
          isDemoData={Boolean(data?.isDemoData)}
          formulaWarnings={data?.formulaWarnings ?? []}
          openAlertsCount={openAlertsCount}
          attentionCount={attentionCount}
          newSignalsCount={newSignalsCount}
          pendingNotesCount={pendingNotesCount}
          totalQueueCount={data?.queue.length ?? 0}
          filteredQueueCount={filteredQueue.length}
          globalFilter={globalFilter}
          onChangeGlobalFilter={setGlobalFilter}
          onResetGlobalFilter={() => setGlobalFilter(EMPTY_GLOBAL_FILTER)}
          filterPaneOpen={filterPaneOpen}
          onToggleFilterPane={() => setFilterPaneOpen((prev) => !prev)}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onRefresh={() => void loadData(true, true)}
          onDemoRoleToggle={data?.isDemoData ? handleDemoRoleToggle : undefined}
          onDisconnectApi={!isGasIframeRuntime() ? handleDisconnectApi : undefined}
        >
          {isLoading && !data ? (
            <DashboardSkeleton />
          ) : loadError && !data ? (
            <Card>
              <EmptyState
                icon="alert"
                title="Gagal Memuat Data WorkSense Command"
                description={loadError}
                actionLabel="Coba Lagi"
                onAction={() => void loadData(false, true)}
              />
            </Card>
          ) : data ? (
            route === '/' ? (
              <OverviewPage
                user={data.user}
                queue={filteredQueue}
                roster={data.roster}
                qaLogs={data.qaLogs}
                systemAlerts={filteredAlerts}
                signals={data.signals}
                ownerNotes={data.ownerNotes}
                isAdmin={isAdmin}
                onNavigate={navigate}
                onFilterQueue={handleFilterQueue}
                onInspectQueue={handleInspectQueue}
                onInspectSignal={handleInspectSignal}
                onOpenOwnerNote={() => handleOpenOwnerNote()}
              />
            ) : route === '/ops-map' ? (
              <OpsMapPage
                queue={filteredQueue}
                roster={data.roster}
                qaLogs={data.qaLogs}
                systemAlerts={filteredAlerts}
                signals={data.signals}
                ownerNotes={data.ownerNotes}
                syncedAtWib={data.syncedAtWib}
                isAdmin={isAdmin}
                theme={theme}
                onNavigate={navigate}
                onInspectQueue={handleInspectQueue}
                onInspectSignal={handleInspectSignal}
                onUpdateQueue={handleUpdateQueue}
                onAddOwnerNote={handleAddOwnerNote}
                onOpenOwnerNote={(prefill) => handleOpenOwnerNote(prefill)}
              />
            ) : route === '/queue' ? (
              <QueuePage
                key={`${queueFilterPreset.status}-${queueFilterPreset.ownerPod}`}
                queue={filteredQueue}
                qaLogs={data.qaLogs}
                isAdmin={isAdmin}
                initialStatusFilter={queueFilterPreset.status}
                initialPodFilter={queueFilterPreset.ownerPod}
                selectedItem={selectedQueueItem}
                onSelectItem={setSelectedQueueItem}
                onCreateItem={handleCreateQueueItem}
                onUpdateQueue={handleUpdateQueue}
                onApproveProduction={handleApproveForProduction}
                onOpenOwnerNote={(prefill) => handleOpenOwnerNote(prefill)}
              />
            ) : route === '/roster' ? (
              <RosterPage
                roster={data.roster}
                queue={filteredQueue}
                isAdmin={isAdmin}
                onFilterByPod={(podId) => handleFilterQueue({ ownerPod: podId })}
                onUpdateRosterStatus={handleUpdateRosterStatus}
              />
            ) : route === '/signals' ? (
              <SignalsPage
                signals={data.signals}
                isAdmin={isAdmin}
                selectedSignal={selectedSignalItem}
                onSelectSignal={setSelectedSignalItem}
                onUpdateSignalStatus={handleUpdateSignalStatus}
                onPromoteSignal={handlePromoteSignal}
                onOpenOwnerNote={(prefill) => handleOpenOwnerNote(prefill)}
              />
            ) : route === '/qa-alerts' ? (
              <QaAlertsPage
                qaLogs={data.qaLogs}
                systemAlerts={filteredAlerts}
                isAdmin={isAdmin}
                onUpdateAlertStatus={handleUpdateAlertStatus}
              />
            ) : (
              <OwnerNotesPage
                ownerNotes={data.ownerNotes}
                isAdmin={isAdmin}
                onOpenOwnerNote={() => handleOpenOwnerNote()}
                onUpdateNoteStatus={handleUpdateOwnerNoteStatus}
              />
            )
          ) : null}
        </Layout>

        <OwnerNoteModal
          open={ownerNoteModalOpen}
          prefill={ownerNotePrefill}
          queue={data?.queue ?? []}
          signals={data?.signals ?? []}
          systemAlerts={data?.systemAlerts ?? []}
          onClose={() => setOwnerNoteModalOpen(false)}
          onSubmit={handleAddOwnerNote}
        />

        <ToastStack messages={toasts} onDismiss={dismissToast} />
      </TooltipProvider>
    </ErrorBoundary>
  );
}
