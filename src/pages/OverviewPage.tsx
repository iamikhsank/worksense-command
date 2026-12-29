import { useMemo, useState } from 'react';
import { ChartCardHeader } from '../components/ChartCardHeader';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { KpiCard } from '../components/KpiCard';
import { StatusBadge } from '../components/StatusBadge';
import {
  AreaChart,
  Badge,
  BarChart,
  BarList,
  Button,
  Card,
  DonutChart,
  Tracker
} from '../components/tremor';
import { ATTENTION_STATUSES, POD_IDS, STATUS_CHART_COLORS } from '../config/schema';
import type {
  AgentRosterRow,
  AppRoute,
  BuilderQueueRow,
  OwnerNoteRow,
  QaLogRow,
  SignalRadarRow,
  SystemAlertRow,
  UserSession
} from '../types';
import {
  formatIndonesianDateWib,
  parseWibTimestamp,
  resolveDisplayNameFromEmail,
  safeNumber,
  safeText,
  safeUrl,
  shortPodLabel
} from '../utils/format';

interface OverviewPageProps {
  user: UserSession;
  queue: BuilderQueueRow[];
  roster: AgentRosterRow[];
  qaLogs: QaLogRow[];
  systemAlerts: SystemAlertRow[];
  signals: SignalRadarRow[];
  ownerNotes: OwnerNoteRow[];
  isAdmin: boolean;
  onNavigate: (route: AppRoute) => void;
  onFilterQueue: (preset: { status?: string; ownerPod?: string }) => void;
  onInspectQueue: (item: BuilderQueueRow) => void;
  onInspectSignal: (item: SignalRadarRow) => void;
  onOpenOwnerNote: () => void;
}

function getPreviousDayLabel(mmdd: string): string {
  const match = /^(\d{2})-(\d{2})$/.exec(mmdd);
  if (!match) return 'H-1';
  const month = Number(match[1]);
  const day = Number(match[2]);
  const dt = new Date(Date.UTC(2026, month - 1, day));
  dt.setUTCDate(dt.getUTCDate() - 1);
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${m}-${d}`;
}

export function OverviewPage({
  user,
  queue,
  roster,
  qaLogs,
  systemAlerts,
  signals,
  ownerNotes,
  isAdmin,
  onNavigate,
  onFilterQueue,
  onInspectQueue,
  onInspectSignal,
  onOpenOwnerNote
}: OverviewPageProps) {
  const [statusSort, setStatusSort] = useState<'desc' | 'asc'>('desc');

  const displayName = resolveDisplayNameFromEmail(user.email);
  const todayIndonesianWib = useMemo(() => formatIndonesianDateWib(), []);

  const totalQueue = queue.length;
  const pendingCount = queue.filter((q) => q.status === 'PENDING').length;
  const cloudStageCount = queue.filter(
    (q) => q.status === 'READY_CLOUD' || q.status === 'STAGING_DEPLOYED'
  ).length;
  const readyLocalCount = queue.filter((q) => q.status === 'READY_LOCAL').length;
  const qaPassedCount = queue.filter(
    (q) => q.status === 'QA_PASSED' || q.status === 'APPROVED_PROD' || q.status === 'MERGED_DONE'
  ).length;
  const failedReviewCount = queue.filter(
    (q) => q.status === 'QA_FAILED' || q.status === 'NEEDS_HUMAN_REVIEW'
  ).length;
  const activePodsCount = roster.filter((r) => r.status.toUpperCase() === 'ACTIVE').length;
  const openAlertsCount = systemAlerts.filter((a) => a.status.toUpperCase() === 'OPEN').length;
  const totalPods = roster.length || POD_IDS.length;
  const qaPassRate = totalQueue > 0 ? Math.round((qaPassedCount / totalQueue) * 100) : 0;
  const podHealthPct = totalPods > 0 ? Math.round((activePodsCount / totalPods) * 100) : 0;

  const newSignalsCount = signals.filter((s) => s.status.toUpperCase() === 'NEW').length;
  const highSignalsCount = signals.filter(
    (s) => s.priority_score.toUpperCase() === 'HIGH' && s.status.toUpperCase() !== 'ARCHIVED'
  ).length;
  const pendingNotes = useMemo(
    () =>
      [...ownerNotes]
        .filter((n) => n.status.toUpperCase() === 'PENDING_REVIEW')
        .sort(
          (a, b) =>
            parseWibTimestamp(b.created_at_wib) - parseWibTimestamp(a.created_at_wib) ||
            safeText(b.note_id, '').localeCompare(safeText(a.note_id, ''))
        ),
    [ownerNotes]
  );

  const avgQaScore = useMemo(() => {
    if (qaLogs.length === 0) return 0;
    const sum = qaLogs.reduce((acc, row) => acc + safeNumber(row.feature_score), 0);
    return Math.round(sum / qaLogs.length);
  }, [qaLogs]);

  const statusBarData = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of queue) {
      const key = safeText(row.status, 'UNKNOWN');
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({
        name,
        value,
        color: STATUS_CHART_COLORS[name] ?? '#64748b'
      }))
      .sort((a, b) => (statusSort === 'desc' ? b.value - a.value : a.value - b.value));
  }, [queue, statusSort]);

  const donutData = useMemo(
    () =>
      statusBarData.map((d) => ({
        name: d.name,
        value: d.value,
        color: d.color
      })),
    [statusBarData]
  );

  const podBarListData = useMemo(
    () =>
      POD_IDS.map((podId) => {
        const count = queue.filter((q) => q.owner_pod === podId).length;
        const row = roster.find((r) => r.pod_id === podId);
        return {
          key: podId,
          name: podId,
          subtitle: row ? `${safeText(row.schedule_agy_wib)} WIB` : undefined,
          value: count,
          color:
            count >= 2
              ? 'bg-blue-500/20 dark:bg-blue-500/30'
              : count === 1
                ? 'bg-sky-500/15 dark:bg-sky-500/25'
                : 'bg-slate-200/50 dark:bg-slate-700/40'
        };
      }),
    [queue, roster]
  );

  const dailyTrendData = useMemo(() => {
    const dateMap = new Map<string, { total: number; passed: number }>();
    for (const row of queue) {
      const day = safeText(row.created_at_wib, '').slice(5, 10) || 'N/A';
      const cur = dateMap.get(day) ?? { total: 0, passed: 0 };
      cur.total += 1;
      if (row.status === 'QA_PASSED' || row.status === 'APPROVED_PROD' || row.status === 'MERGED_DONE') {
        cur.passed += 1;
      }
      dateMap.set(day, cur);
    }
    const entries = Array.from(dateMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([day, counts]) => ({
        day,
        total: counts.total,
        passed: counts.passed
      }));

    if (entries.length === 1) {
      return [
        { day: getPreviousDayLabel(entries[0].day), total: 0, passed: 0 },
        entries[0]
      ];
    }
    return entries;
  }, [queue]);

  const podSparkValues = useMemo(
    () => POD_IDS.map((podId) => queue.filter((q) => q.owner_pod === podId).length),
    [queue]
  );

  const podTrackerData = useMemo(
    () =>
      roster.map((pod) => {
        const st = safeText(pod.status, '').toUpperCase();
        const isActive = st === 'ACTIVE';
        const isPaused = st === 'PAUSED';
        return {
          key: pod.pod_id,
          color: isActive ? 'bg-emerald-500' : isPaused ? 'bg-amber-500' : 'bg-rose-500',
          tooltip: `${pod.pod_id} (${st}) - WEB ${safeText(pod.schedule_web_wib)} / AGY ${safeText(pod.schedule_agy_wib)} WIB`
        };
      }),
    [roster]
  );

  const sortedQaLogs = useMemo(
    () =>
      [...qaLogs].sort(
        (a, b) =>
          parseWibTimestamp(b.checked_at_wib) - parseWibTimestamp(a.checked_at_wib) ||
          safeText(b.qa_id, '').localeCompare(safeText(a.qa_id, ''))
      ),
    [qaLogs]
  );

  const sortedSignals = useMemo(
    () =>
      [...signals].sort(
        (a, b) =>
          parseWibTimestamp(b.created_at_wib) - parseWibTimestamp(a.created_at_wib) ||
          safeText(b.signal_id, '').localeCompare(safeText(a.signal_id, ''))
      ),
    [signals]
  );

  const attentionItems = useMemo(
    () =>
      queue
        .filter((item) => ATTENTION_STATUSES.has(item.status))
        .sort(
          (a, b) =>
            parseWibTimestamp(b.created_at_wib) - parseWibTimestamp(a.created_at_wib) ||
            safeText(b.queue_id, '').localeCompare(safeText(a.queue_id, ''))
        ),
    [queue]
  );

  const visibleAttentionItems = attentionItems.slice(0, 4);
  const recentQa = sortedQaLogs.slice(0, 3);
  const recentSignals = sortedSignals.slice(0, 4);

  return (
    <div className="animate-fade-in space-y-5">
      {/* Personalized Executive Greeting Banner (Req 10 & Req 14) */}
      <section className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-5 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#0F1624]">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
            Halo, {displayName}
          </h2>
          <p className="mt-1 text-xs text-slate-600 sm:text-[13px] dark:text-slate-300">
            {todayIndonesianWib} &middot; Menampilkan{' '}
            <strong className="tabular-nums font-semibold text-slate-900 dark:text-white">
              {activePodsCount}
            </strong>{' '}
            dari{' '}
            <strong className="tabular-nums font-semibold text-slate-900 dark:text-white">
              {totalPods}
            </strong>{' '}
            pod aktif &middot; Ringkasan real-time pipeline produksi, market intelligence, dan tata kelola QA.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin ? (
            <Button variant="primary" size="sm" onClick={onOpenOwnerNote}>
              <Icon name="plus" size={14} />
              Catatan Agent
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={() => onNavigate('/signals')}>
            <Icon name="signals" size={14} />
            Signals Radar ({newSignalsCount} Baru)
          </Button>
        </div>
      </section>

      {/* Row 1: 4 Executive KPI Tiles (dashboard-design: calm, wordless, goal-beside-number) */}
      <section aria-label="KPI Eksekutif" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-[1.45fr_1fr_1fr_1fr]">
        <KpiCard
          prominent
          label="Delivery Pipeline"
          value={totalQueue}
          targetSuffix="item"
          baseline={`${pendingCount} pending | ${cloudStageCount} cloud | ${readyLocalCount} lokal`}
          statusLabel={failedReviewCount > 0 ? `${failedReviewCount} perhatian` : `${qaPassedCount} lolos`}
          tone={failedReviewCount > 0 ? 'warning' : 'neutral'}
          tooltip="Total item aktif di BUILDER_QUEUE. Klik untuk membuka Delivery Pipeline."
          icon="queue"
          sparkline={podSparkValues}
          sparklineColor="#2563eb"
          categorySegments={[
            { label: 'Passed', value: qaPassedCount, colorClass: 'bg-emerald-500' },
            { label: 'Cloud', value: cloudStageCount, colorClass: 'bg-blue-500' },
            { label: 'Local', value: readyLocalCount, colorClass: 'bg-amber-500' },
            { label: 'Pending', value: pendingCount, colorClass: 'bg-slate-400' },
            { label: 'Attention', value: failedReviewCount, colorClass: 'bg-rose-500' }
          ]}
          onClick={() => onFilterQueue({ status: '' })}
        />

        <KpiCard
          label="Market Signals"
          value={signals.length}
          targetSuffix="sinyal"
          baseline={`${newSignalsCount} baru | ${highSignalsCount} HIGH`}
          statusLabel={newSignalsCount > 0 ? `${newSignalsCount} NEW` : 'Reviewed'}
          tone={newSignalsCount > 0 ? 'accent' : 'neutral'}
          tooltip="Total temuan riset pasar, kompetitor, dataset, dan referensi UI di SIGNALS_RADAR."
          icon="signals"
          shareBar={{ value: signals.length - newSignalsCount, max: Math.max(1, signals.length) }}
          onClick={() => onNavigate('/signals')}
        />

        <KpiCard
          label="Kelulusan QA"
          value={`${qaPassRate}%`}
          targetSuffix="target 90%"
          baseline={`Avg ${avgQaScore}/100 | ${qaPassedCount}/${totalQueue} lolos`}
          statusLabel={avgQaScore >= 90 ? 'On target' : 'Review'}
          tone={avgQaScore >= 90 ? 'positive' : 'warning'}
          tooltip="Persentase item lolos QA dibanding total pipeline dan rata-rata skor fitur QA_LOGS."
          icon="checkCircle"
          tickBar={{ value: qaPassRate, max: 100, thresholdPct: 90 }}
          onClick={() => onNavigate('/qa-alerts')}
        />

        <KpiCard
          label="Kesehatan Pod"
          value={activePodsCount}
          targetSuffix={`/ ${totalPods} aktif`}
          baseline={`${openAlertsCount} alert | ${pendingNotes.length} directive`}
          statusLabel={openAlertsCount > 0 ? `${openAlertsCount} Alert` : `${podHealthPct}% online`}
          tone={openAlertsCount > 0 ? 'danger' : 'neutral'}
          tooltip="Jumlah pod ACTIVE di AGENT_ROSTER beserta alert OPEN dan directive menunggu review."
          icon="roster"
          tickBar={{ value: activePodsCount, max: Math.max(1, totalPods) }}
          onClick={() => onNavigate('/roster')}
        />
      </section>

      {/* Row 2: Fixed-Height Pipeline Distribution (BarChart + DonutChart) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="flex flex-col lg:col-span-7 lg:h-[420px]">
          <ChartCardHeader
            icon="barChart"
            iconTone="blue"
            title="Distribusi Status Delivery Pipeline"
            subtitle="Jumlah item antrean pada setiap tahap status (klik batang untuk filter cepat)"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStatusSort((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
              >
                <Icon name="sort" size={14} />
                {statusSort === 'desc' ? 'Desc' : 'Asc'}
              </Button>
            }
          />
          {statusBarData.length === 0 ? (
            <EmptyState
              icon="queue"
              title="Belum ada data antrean"
              description="Distribusi status pipeline akan muncul otomatis setelah ada item aktif di BUILDER_QUEUE."
              hint="0 item tercatat"
              actionLabel="Buka Pipeline"
              onAction={() => onNavigate('/queue')}
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col justify-between">
              <div className="flex flex-1 items-center">
                <BarChart
                  data={statusBarData}
                  layout="vertical"
                  height={236}
                  seriesLabel="Item"
                  valueUnit="item"
                  footerText="Klik batang status untuk menyaring Delivery Pipeline"
                  onBarClick={(datum) => onFilterQueue({ status: datum.name })}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  {statusBarData.map((item) => {
                    const pct = totalQueue > 0 ? Math.round((item.value / totalQueue) * 100) : 0;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => onFilterQueue({ status: item.name })}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:border-blue-700"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.name}</span>
                        <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                          {item.value} ({pct}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
                <span className="tabular-nums text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Total {totalQueue} item
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card className="flex flex-col lg:col-span-5 lg:h-[420px]">
          <ChartCardHeader
            icon="pieChart"
            iconTone="emerald"
            title="Komposisi Proporsi Pipeline"
            subtitle="Porsi status aktif dengan legend interaktif (klik untuk filter atau sembunyikan)"
          />
          {donutData.length === 0 ? (
            <EmptyState
              icon="pieChart"
              title="Belum ada proporsi status"
              description="Grafik komposisi proporsi akan tampil otomatis saat antrean pipeline terisi."
              hint="Menunggu data BUILDER_QUEUE"
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col justify-center">
              <DonutChart
                data={donutData}
                centerLabel="Total Item"
                height={216}
                onSelectCategory={(name) => onFilterQueue({ status: name })}
              />
            </div>
          )}
        </Card>
      </section>

      {/* Row 3: Fixed-Height Daily Trend AreaChart + Pod Workload BarList & Heartbeat */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="flex flex-col lg:col-span-7 lg:h-[448px]">
          <ChartCardHeader
            icon="lineChart"
            iconTone="blue"
            title="Tren Aktivitas Antrean Harian"
            subtitle="Perbandingan total item masuk terhadap item yang telah lulus QA per tanggal WIB"
            action={
              <Badge variant="default" className="tabular-nums">
                {dailyTrendData.length} titik
              </Badge>
            }
          />
          {dailyTrendData.length === 0 ? (
            <EmptyState
              icon="lineChart"
              title="Belum ada histori harian"
              description="Grafik tren aktivitas akan terisi otomatis dari catatan waktu created_at_wib setiap item."
              hint="Belum ada titik data"
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col justify-between">
              <AreaChart
                data={dailyTrendData}
                indexKey="day"
                series={[
                  { key: 'total', label: 'Total Antrean', color: '#2563eb' },
                  { key: 'passed', label: 'QA Passed', color: '#059669' }
                ]}
                height={238}
                valueUnit="item"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
                <span>
                  Periode:{' '}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {dailyTrendData[0]?.day} s.d. {dailyTrendData[dailyTrendData.length - 1]?.day}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Konversi QA Passed:{' '}
                  <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {qaPassedCount}/{totalQueue} ({qaPassRate}%)
                  </strong>
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card className="flex flex-col justify-between lg:col-span-5 lg:h-[448px]">
          <div className="flex min-h-0 flex-1 flex-col">
            <ChartCardHeader
              icon="roster"
              iconTone="emerald"
              title="Beban Kerja & Heartbeat Pod"
              subtitle="Distribusi tugas per pod agent beserta status kesiapan 7 pod aktif"
              action={
                <Button variant="ghost" size="sm" onClick={() => onNavigate('/roster')}>
                  Semua Pod
                </Button>
              }
            />
            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pr-0.5">
              <BarList
                data={podBarListData}
                valueFormatter={(v) => `${v} item`}
                onItemClick={(item) => onFilterQueue({ ownerPod: item.name })}
              />
            </div>
          </div>
          <div className="mt-3 shrink-0 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Status Heartbeat 7 Pod
              </span>
              <span className="tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {activePodsCount}/{totalPods} ACTIVE
              </span>
            </div>
            <Tracker data={podTrackerData} className="h-5" />
          </div>
        </Card>
      </section>

      {/* Row 4: Fixed-Height Operational Grid (Needs Attention + Signals Radar Terbaru) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex flex-col lg:h-[430px]">
          <ChartCardHeader
            icon="alert"
            iconTone="amber"
            title="Needs Attention & Ready to Review"
            subtitle="Item berstatus QA_PASSED, READY_LOCAL, QA_FAILED, atau NEEDS_HUMAN_REVIEW"
            action={
              <Badge variant={attentionItems.length > 0 ? 'warning' : 'success'} className="tabular-nums">
                {attentionItems.length} item
              </Badge>
            }
          />
          <div className="thin-scroll flex min-h-0 flex-1 flex-col overflow-y-auto pr-0.5">
            {visibleAttentionItems.length === 0 ? (
              <EmptyState
                icon="checkCircle"
                title="Semua antrean terkendali"
                description="Tidak ada proyek yang menunggu review manual, QA ulang, atau perbaikan saat ini."
                hint="Status operasional aman"
              />
            ) : (
              <div className="space-y-2.5">
                {visibleAttentionItems.map((item) => {
                  const stagingHref = safeUrl(item.staging_url);
                  return (
                    <div
                      key={item.queue_id}
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-700"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            {item.queue_id}
                          </span>
                          <StatusBadge value={item.status} compact />
                          <Badge variant="neutral" className="text-[10px]">
                            {shortPodLabel(item.owner_pod)}
                          </Badge>
                        </div>
                        <p className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {safeText(item.project_name)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                          {safeText(item.target_builder)} &middot; Retry: {safeNumber(item.retry_count)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {stagingHref ? (
                          <a
                            href={stagingHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-950 dark:text-blue-300"
                          >
                            <span>Staging</span>
                            <Icon name="externalLink" size={12} />
                          </a>
                        ) : null}
                        <Button variant="primary" size="sm" onClick={() => onInspectQueue(item)}>
                          Detail
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="mt-3 flex shrink-0 items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span className="tabular-nums">
              {attentionItems.length > 0
                ? `Menampilkan ${visibleAttentionItems.length} dari ${attentionItems.length} item prioritas`
                : '0 item membutuhkan tindakan'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/queue')}
              className="cursor-pointer font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Buka Delivery Pipeline &rarr;
            </button>
          </div>
        </Card>

        <Card className="flex flex-col lg:h-[430px]">
          <ChartCardHeader
            icon="signals"
            iconTone="blue"
            title="Signals Radar Terbaru"
            subtitle="Temuan riset pasar, kompetitor, dataset, dan referensi UI terbaru dari para Scout Pod"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('/signals')}>
                Semua ({signals.length})
              </Button>
            }
          />
          <div className="thin-scroll flex min-h-0 flex-1 flex-col overflow-y-auto pr-0.5">
            {recentSignals.length === 0 ? (
              <EmptyState
                icon="signals"
                title="Belum ada sinyal riset masuk"
                description="Temuan tren pasar, kompetitor, dataset, dan referensi UI dari Scout Pod akan tercatat otomatis di sini."
                hint="Menunggu sinkronisasi SIGNALS_RADAR"
              />
            ) : (
              <div className="space-y-2.5">
                {recentSignals.map((sig) => (
                  <div
                    key={sig.signal_id}
                    className="flex flex-wrap items-start justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-700"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          {sig.signal_id}
                        </span>
                        <StatusBadge value={sig.category} compact dot={false} />
                        <StatusBadge value={sig.priority_score} compact dot={false} />
                        <StatusBadge value={sig.status} compact />
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-900 dark:text-white">
                        {safeText(sig.title)}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                        {safeText(sig.key_insight)}
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => onInspectSignal(sig)}>
                      Detail
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mt-3 flex shrink-0 items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span className="tabular-nums">
              {signals.length > 0
                ? `Menampilkan ${recentSignals.length} dari ${signals.length} sinyal (${newSignalsCount} NEW)`
                : 'Belum ada sinyal aktif'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/signals')}
              className="cursor-pointer font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Jelajahi Signals Radar &rarr;
            </button>
          </div>
        </Card>
      </section>

      {/* Row 5: Fixed-Height Governance Grid (Audit QA Terbaru max 3 + Owner Directives Pending) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex flex-col lg:h-[420px]">
          <ChartCardHeader
            icon="qaAlerts"
            iconTone="emerald"
            title="Audit QA Terbaru"
            subtitle="3 hasil audit kualitas terbaru dari QA_LOGS (diurutkan terbaru ke lama)"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('/qa-alerts')}>
                Semua Log
              </Button>
            }
          />
          <div className="thin-scroll flex min-h-0 flex-1 flex-col overflow-y-auto pr-0.5">
            {recentQa.length === 0 ? (
              <EmptyState
                icon="qaAlerts"
                title="Belum ada log audit QA"
                description="Riwayat skor kualitas, temuan P0/P1, dan verdict dari F07-SENTINEL akan muncul otomatis setelah audit pertama berjalan."
                hint="Menunggu laporan QA_LOGS"
              />
            ) : (
              <div className="space-y-2.5">
                {recentQa.map((log) => (
                  <div
                    key={log.qa_id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                        {log.queue_id} &middot; {log.qa_id}
                      </span>
                      <StatusBadge value={log.verdict} compact />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-700 dark:text-slate-200">
                      {safeText(log.summary)}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                      <span className="tabular-nums font-semibold">
                        Skor: {safeNumber(log.feature_score)}/100
                      </span>
                      <span>{safeText(log.checked_at_wib)} WIB</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mt-3 flex shrink-0 items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span className="tabular-nums">
              {qaLogs.length > 0
                ? `Rata-rata skor QA ${avgQaScore}/100 dari ${qaLogs.length} log`
                : '0 log audit tercatat'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/qa-alerts')}
              className="cursor-pointer font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Lihat Quality &amp; Governance &rarr;
            </button>
          </div>
        </Card>

        <Card className="flex flex-col lg:h-[420px]">
          <ChartCardHeader
            icon="notes"
            iconTone="amber"
            title="Owner Directives Pending"
            subtitle="Instruksi aktif untuk agent yang menunggu konfirmasi atau eksekusi"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('/notes')}>
                Kelola ({ownerNotes.length})
              </Button>
            }
          />
          <div className="thin-scroll flex min-h-0 flex-1 flex-col overflow-y-auto pr-0.5">
            {pendingNotes.length === 0 ? (
              <EmptyState
                icon="notes"
                title="Tidak ada directive pending"
                description="Semua arahan Owner sudah ditindaklanjuti. Tambah catatan baru bila ingin memberi instruksi khusus ke pod agent."
                hint="Antrean instruksi bersih"
                actionLabel={isAdmin ? 'Tambah Catatan Agent' : undefined}
                onAction={isAdmin ? onOpenOwnerNote : undefined}
              />
            ) : (
              <div className="space-y-2.5">
                {pendingNotes.slice(0, 3).map((note) => (
                  <div
                    key={note.note_id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                          {note.note_id}
                        </span>
                        <Badge variant="default" className="text-[10px]">
                          {note.target_pod}
                        </Badge>
                        <StatusBadge value={note.priority} compact dot={false} />
                      </div>
                      <StatusBadge value={note.status} compact />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-700 dark:text-slate-200">
                      {safeText(note.note_text)}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                      <span>Item: {safeText(note.related_item_id)}</span>
                      <span>{safeText(note.created_at_wib)} WIB</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mt-3 flex shrink-0 items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span className="tabular-nums">
              {pendingNotes.length > 0
                ? `${pendingNotes.length} instruksi menunggu review dari total ${ownerNotes.length}`
                : `Total ${ownerNotes.length} catatan tercatat`}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/notes')}
              className="cursor-pointer font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Kelola Owner Directives &rarr;
            </button>
          </div>
        </Card>
      </section>
    </div>
  );
}
