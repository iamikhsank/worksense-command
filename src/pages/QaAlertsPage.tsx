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
  BarChart,
  Button,
  Card,
  ProgressBar,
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
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tracker
} from '../components/tremor';
import type { AlertStatus, QaLogRow, SystemAlertRow } from '../types';
import { parseWibTimestamp, safeNumber, safeText } from '../utils/format';

interface QaAlertsPageProps {
  qaLogs: QaLogRow[];
  systemAlerts: SystemAlertRow[];
  isAdmin: boolean;
  onUpdateAlertStatus: (alertId: string, status: AlertStatus) => Promise<boolean>;
}

const ALL_SENTINEL = '__ALL__';

export function QaAlertsPage({
  qaLogs,
  systemAlerts,
  isAdmin,
  onUpdateAlertStatus
}: QaAlertsPageProps) {
  const [tab, setTab] = useState<'qa' | 'alerts'>('qa');
  const [verdictFilter, setVerdictFilter] = useState('');
  const [alertStatusFilter, setAlertStatusFilter] = useState('');
  const [qaPage, setQaPage] = useState(1);
  const [alertPage, setAlertPage] = useState(1);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [expandedQaIds, setExpandedQaIds] = useState<Record<string, boolean>>({});

  const toggleQaExpand = (qaId: string) => {
    setExpandedQaIds((prev) => ({ ...prev, [qaId]: !prev[qaId] }));
  };

  const openAlertsCount = systemAlerts.filter((a) => a.status.toUpperCase() === 'OPEN').length;
  const resolvedAlertsCount = systemAlerts.filter(
    (a) => a.status.toUpperCase() === 'RESOLVED'
  ).length;
  const criticalAlertsCount = systemAlerts.filter(
    (a) => a.severity.toUpperCase() === 'CRITICAL' || a.severity.toUpperCase() === 'HIGH'
  ).length;
  const passedCount = qaLogs.filter((q) => q.verdict.toUpperCase() === 'QA_PASSED').length;

  const sortedQaLogs = useMemo(
    () =>
      [...qaLogs].sort(
        (a, b) =>
          parseWibTimestamp(b.checked_at_wib) - parseWibTimestamp(a.checked_at_wib) ||
          safeText(b.qa_id, '').localeCompare(safeText(a.qa_id, ''))
      ),
    [qaLogs]
  );

  const filteredQa = useMemo(() => {
    if (!verdictFilter) return sortedQaLogs;
    return sortedQaLogs.filter((q) => q.verdict.toUpperCase() === verdictFilter);
  }, [sortedQaLogs, verdictFilter]);

  const paginatedQa = useMemo(() => paginateRows(filteredQa, qaPage, 10), [filteredQa, qaPage]);

  const filteredAlerts = useMemo(() => {
    const base = !alertStatusFilter
      ? systemAlerts
      : systemAlerts.filter((a) => a.status.toUpperCase() === alertStatusFilter);
    return [...base].sort(
      (a, b) =>
        parseWibTimestamp(b.created_at_wib) - parseWibTimestamp(a.created_at_wib) ||
        safeText(b.alert_id, '').localeCompare(safeText(a.alert_id, ''))
    );
  }, [systemAlerts, alertStatusFilter]);

  const paginatedAlerts = useMemo(
    () => paginateRows(filteredAlerts, alertPage, 10),
    [filteredAlerts, alertPage]
  );

  const avgScore = useMemo(() => {
    if (qaLogs.length === 0) return 0;
    const total = qaLogs.reduce((acc, row) => acc + safeNumber(row.feature_score), 0);
    return Math.round(total / qaLogs.length);
  }, [qaLogs]);

  const totalVisualIssues = useMemo(
    () => qaLogs.reduce((acc, row) => acc + safeNumber(row.visual_issues_count), 0),
    [qaLogs]
  );

  const qaTracker = useMemo(
    () =>
      sortedQaLogs.slice(0, 14).map((log) => {
        const v = log.verdict.toUpperCase();
        return {
          key: log.qa_id,
          color:
            v === 'QA_PASSED'
              ? 'bg-emerald-500'
              : v === 'QA_FAILED'
                ? 'bg-rose-500'
                : 'bg-amber-500',
          tooltip: `${log.qa_id}: ${v} (${safeNumber(log.feature_score)}/100)`
        };
      }),
    [sortedQaLogs]
  );

  const qaScoreChartData = useMemo(
    () =>
      sortedQaLogs.slice(0, 10).map((log) => {
        const score = Math.min(100, Math.max(0, safeNumber(log.feature_score)));
        return {
          name: log.queue_id,
          value: score,
          color: score >= 90 ? '#059669' : score >= 70 ? '#d97706' : '#e11d48',
          subtitle: log.qa_id
        };
      }),
    [sortedQaLogs]
  );

  const handleToggleAlert = async (alertId: string, targetStatus: AlertStatus) => {
    setUpdatingAlertId(alertId);
    await onUpdateAlertStatus(alertId, targetStatus);
    setUpdatingAlertId(null);
  };

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        title="Quality & Governance"
        subtitle="Audit kualitas QA_LOGS (9/9 kolom) dan pengelolaan insiden SYSTEM_ALERTS (8/8 kolom) dengan aksi Resolve & Reopen."
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'qa' | 'alerts')}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger id="subtab-qa-logs" value="qa">
              <Icon name="qaAlerts" size={14} />
              <span>QA Logs</span>
              <Badge variant="neutral" className="tabular-nums px-1.5 py-0 text-[10px]">
                {qaLogs.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger id="subtab-system-alerts" value="alerts">
              <Icon name="alert" size={14} />
              <span>System Alerts</span>
              <Badge
                variant={openAlertsCount > 0 ? 'error' : 'neutral'}
                className="tabular-nums px-1.5 py-0 text-[10px]"
              >
                {systemAlerts.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          {tab === 'qa' ? (
            <div className="w-full sm:w-48">
              <Select
                value={verdictFilter || ALL_SENTINEL}
                onValueChange={(val) => {
                  setVerdictFilter(val === ALL_SENTINEL ? '' : val);
                  setQaPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter verdict QA">
                  <SelectValue placeholder="Semua Verdict" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL}>Semua Verdict</SelectItem>
                  <SelectItem value="QA_PASSED">QA_PASSED</SelectItem>
                  <SelectItem value="QA_FAILED">QA_FAILED</SelectItem>
                  <SelectItem value="NEEDS_HUMAN_REVIEW">NEEDS_HUMAN_REVIEW</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="w-full sm:w-44">
              <Select
                value={alertStatusFilter || ALL_SENTINEL}
                onValueChange={(val) => {
                  setAlertStatusFilter(val === ALL_SENTINEL ? '' : val);
                  setAlertPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter status alert">
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL}>Semua Status</SelectItem>
                  <SelectItem value="OPEN">OPEN</SelectItem>
                  <SelectItem value="RESOLVED">RESOLVED</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <TabsContent value="qa" className="mt-4 space-y-4">
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <KpiCard
              label="Total Audit QA"
              value={qaLogs.length}
              targetSuffix="log"
              baseline={`${passedCount} lulus | ${qaLogs.length - passedCount} gagal`}
              statusLabel={qaLogs.length > 0 ? `${Math.round((passedCount / qaLogs.length) * 100)}% pass` : '0%'}
              tone="neutral"
              tooltip="Jumlah seluruh catatan audit kualitas pada tab QA_LOGS."
              icon="qaAlerts"
              tickBar={{ value: passedCount, max: Math.max(1, qaLogs.length) }}
            />
            <KpiCard
              label="Rata-rata Skor"
              value={avgScore}
              targetSuffix="/ 100"
              baseline="ambang lulus >= 90"
              statusLabel={avgScore >= 90 ? 'On target' : 'Di bawah target'}
              tone={avgScore >= 90 ? 'positive' : 'warning'}
              tooltip="Rata-rata feature_score dari seluruh audit QA terhadap ambang lulus 90."
              icon="checkCircle"
              tickBar={{ value: avgScore, max: 100, thresholdPct: 90 }}
            />
            <KpiCard
              label="Temuan Visual"
              value={totalVisualIssues}
              targetSuffix="isu"
              baseline={totalVisualIssues === 0 ? '0 temuan aktif' : 'akumulasi historis'}
              statusLabel={totalVisualIssues === 0 ? 'Bersih' : 'Perlu pantau'}
              tone={totalVisualIssues === 0 ? 'neutral' : 'warning'}
              tooltip="Akumulasi visual_issues_count yang tercatat di QA_LOGS."
              icon="alert"
              shareBar={{ value: Math.min(10, totalVisualIssues), max: 10 }}
            />
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <ChartCardHeader
                icon="barChart"
                iconTone="emerald"
                title="Skor Fitur per Audit QA"
                subtitle="Perbandingan skor kualitas setiap audit terhadap ambang lulus (90/100)"
                action={
                  <Badge variant={avgScore >= 90 ? 'success' : 'warning'} className="tabular-nums">
                    Avg {avgScore}/100
                  </Badge>
                }
              />
              {qaScoreChartData.length === 0 ? (
                <EmptyState
                  icon="qaAlerts"
                  title="Belum ada skor audit"
                  description="Skor fitur dari F07-SENTINEL akan tampil di sini."
                />
              ) : (
                <BarChart
                  data={qaScoreChartData}
                  layout="horizontal"
                  height={210}
                  seriesLabel="Skor"
                  valueUnit="/100"
                />
              )}
            </Card>

            <Card className="flex flex-col justify-between lg:col-span-5">
              <div>
                <ChartCardHeader
                  icon="activity"
                  iconTone="blue"
                  title="Riwayat Verdict Terbaru"
                  subtitle="14 hasil verifikasi QA terbaru (hijau lulus, merah gagal, kuning review)"
                />
                {qaTracker.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">Belum ada data.</p>
                ) : (
                  <Tracker data={qaTracker} className="h-8" />
                )}
              </div>
              <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/75 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/50">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Rasio Kelulusan</span>
                  <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                    {qaLogs.length > 0 ? Math.round((passedCount / qaLogs.length) * 100) : 0}%
                  </span>
                </div>
                <ProgressBar
                  value={passedCount}
                  max={Math.max(1, qaLogs.length)}
                  className="mt-2"
                />
              </div>
            </Card>
          </section>

          {/* QA_LOGS Table (9/9 Columns) */}
          <Card>
            <ChartCardHeader
              icon="qaAlerts"
              iconTone="slate"
              title="Log Audit QA_LOGS (9/9 Kolom)"
              subtitle="Menampilkan qa_id, checked_at_wib, queue_id, auditor_engine, verdict, feature_score, visual_issues_count, bug_report_path, dan summary."
              action={
                <Badge variant="neutral" className="tabular-nums">
                  {filteredQa.length} log
                </Badge>
              }
            />
            {filteredQa.length === 0 ? (
              <EmptyState
                icon="qaAlerts"
                title="Tidak ada log QA"
                description="Belum ada catatan audit untuk filter verdict yang dipilih."
              />
            ) : (
              <>
                <div className="hidden md:block">
                  <TableRoot>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeaderCell>QA ID &amp; Waktu WIB</TableHeaderCell>
                          <TableHeaderCell>Queue &amp; Auditor</TableHeaderCell>
                          <TableHeaderCell>Verdict</TableHeaderCell>
                          <TableHeaderCell>Skor &amp; Visual</TableHeaderCell>
                          <TableHeaderCell>Bug Report &amp; Summary</TableHeaderCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {paginatedQa.items.map((row) => {
                          const expanded = Boolean(expandedQaIds[row.qa_id]);
                          const summaryText = safeText(row.summary);
                          const isLong = summaryText.length > 120;
                          return (
                            <TableRow key={row.qa_id}>
                              <TableCell>
                                <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                                  {row.qa_id}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                  {safeText(row.checked_at_wib)} WIB
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
                                  {row.queue_id}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                  {safeText(row.auditor_engine)}
                                </div>
                              </TableCell>
                              <TableCell>
                                <StatusBadge value={row.verdict} />
                              </TableCell>
                              <TableCell className="tabular-nums">
                                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                  {safeNumber(row.feature_score)}/100
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                  Visual issues: {safeNumber(row.visual_issues_count)}
                                </div>
                              </TableCell>
                              <TableCell className="max-w-[360px]">
                                <p className="font-mono text-[10.5px] text-slate-600 dark:text-slate-300">
                                  {safeText(row.bug_report_path)}
                                </p>
                                <p
                                  className={
                                    expanded
                                      ? 'mt-1 text-xs text-slate-800 dark:text-slate-200'
                                      : 'mt-1 line-clamp-2 text-xs text-slate-800 dark:text-slate-200'
                                  }
                                >
                                  {summaryText}
                                </p>
                                {isLong ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleQaExpand(row.qa_id)}
                                    className="mt-1 cursor-pointer text-[11px] font-semibold text-blue-700 hover:underline dark:text-blue-400"
                                  >
                                    {expanded ? 'Sembunyikan' : 'Selengkapnya'}
                                  </button>
                                ) : null}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableRoot>
                </div>

                <div className="space-y-3 md:hidden">
                  {paginatedQa.items.map((row) => (
                    <div
                      key={`mqa-${row.qa_id}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {row.qa_id}
                        </span>
                        <StatusBadge value={row.verdict} compact />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {row.queue_id} &middot; {safeText(row.auditor_engine)} &middot;{' '}
                        {safeText(row.checked_at_wib)} WIB
                      </p>
                      <p className="mt-2 text-slate-800 dark:text-slate-200">
                        {safeText(row.summary)}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="tabular-nums font-semibold">
                          Skor: {safeNumber(row.feature_score)}/100
                        </span>
                        <span className="tabular-nums">
                          Visual: {safeNumber(row.visual_issues_count)}
                        </span>
                      </div>
                      <p className="mt-1 break-all font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {safeText(row.bug_report_path)}
                      </p>
                    </div>
                  ))}
                </div>

                <TablePagination
                  page={paginatedQa.page}
                  total={filteredQa.length}
                  pageSize={10}
                  onPageChange={setQaPage}
                />
              </>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="alerts" className="mt-4 space-y-4">
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <KpiCard
              label="Alert Aktif"
              value={openAlertsCount}
              targetSuffix={`/ ${systemAlerts.length}`}
              baseline="status OPEN"
              statusLabel={openAlertsCount > 0 ? 'Perlu tindakan' : 'Aman'}
              tone={openAlertsCount > 0 ? 'danger' : 'neutral'}
              tooltip="Jumlah insiden sistem berstatus OPEN yang membutuhkan tindak lanjut."
              icon="alert"
              shareBar={{ value: openAlertsCount, max: Math.max(1, systemAlerts.length) }}
            />
            <KpiCard
              label="Alert Selesai"
              value={resolvedAlertsCount}
              targetSuffix={`/ ${systemAlerts.length}`}
              baseline="status RESOLVED"
              statusLabel={systemAlerts.length > 0 ? `${Math.round((resolvedAlertsCount / systemAlerts.length) * 100)}%` : '0%'}
              tone="neutral"
              tooltip="Jumlah insiden sistem yang sudah diverifikasi dan ditutup."
              icon="checkCircle"
              tickBar={{ value: resolvedAlertsCount, max: Math.max(1, systemAlerts.length) }}
            />
            <KpiCard
              label="Severity Tinggi"
              value={criticalAlertsCount}
              targetSuffix={`/ ${systemAlerts.length}`}
              baseline="HIGH | CRITICAL"
              statusLabel={openAlertsCount > 0 && criticalAlertsCount > 0 ? 'Pantau' : 'Terkendali'}
              tone={openAlertsCount > 0 && criticalAlertsCount > 0 ? 'warning' : 'neutral'}
              tooltip="Total catatan insiden dengan tingkat keparahan HIGH atau CRITICAL."
              icon="qaAlerts"
              shareBar={{ value: criticalAlertsCount, max: Math.max(1, systemAlerts.length) }}
            />
          </section>

          <Card>
            <ChartCardHeader
              icon="alert"
              iconTone="rose"
              title="Daftar Insiden SYSTEM_ALERTS (8/8 Kolom)"
              subtitle="Admin dapat menandai alert sebagai RESOLVED atau membukanya kembali (Reopen) jika insiden berulang."
              action={
                <Badge variant="neutral" className="tabular-nums">
                  {filteredAlerts.length} alert
                </Badge>
              }
            />

            {filteredAlerts.length === 0 ? (
              <EmptyState
                icon="checkCircle"
                title="Tidak ada alert sistem"
                description="Semua layanan dan pod berjalan normal tanpa insiden aktif."
              />
            ) : (
              <>
                <div className="hidden md:block">
                  <TableRoot>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeaderCell>Alert ID &amp; Waktu WIB</TableHeaderCell>
                          <TableHeaderCell>Pod &amp; Tipe</TableHeaderCell>
                          <TableHeaderCell>Severity &amp; Status</TableHeaderCell>
                          <TableHeaderCell>Detail Insiden</TableHeaderCell>
                          <TableHeaderCell>Resolved WIB</TableHeaderCell>
                          <TableHeaderCell className="text-right">Aksi</TableHeaderCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {paginatedAlerts.items.map((alert) => {
                          const isOpen = alert.status.toUpperCase() === 'OPEN';
                          const busy = updatingAlertId === alert.alert_id;
                          return (
                            <TableRow key={alert.alert_id}>
                              <TableCell>
                                <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                                  {alert.alert_id}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                  {safeText(alert.created_at_wib)} WIB
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                  {safeText(alert.pod_id)}
                                </div>
                                <div className="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                  {safeText(alert.alert_type)}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <StatusBadge value={alert.severity} compact dot={false} />
                                  <StatusBadge value={alert.status} compact />
                                </div>
                              </TableCell>
                              <TableCell className="max-w-[300px] text-xs text-slate-800 dark:text-slate-200">
                                {safeText(alert.detail)}
                              </TableCell>
                              <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                                {safeText(alert.resolved_at_wib)}
                              </TableCell>
                              <TableCell className="text-right">
                                {isAdmin ? (
                                  isOpen ? (
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      disabled={busy}
                                      onClick={() => void handleToggleAlert(alert.alert_id, 'RESOLVED')}
                                    >
                                      {busy ? 'Memproses...' : 'Resolve'}
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      disabled={busy}
                                      onClick={() => void handleToggleAlert(alert.alert_id, 'OPEN')}
                                    >
                                      {busy ? 'Memproses...' : 'Reopen'}
                                    </Button>
                                  )
                                ) : (
                                  <span className="text-[11px] text-slate-500">Read-only</span>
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
                  {paginatedAlerts.items.map((alert) => {
                    const isOpen = alert.status.toUpperCase() === 'OPEN';
                    const busy = updatingAlertId === alert.alert_id;
                    return (
                      <div
                        key={`ma-${alert.alert_id}`}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-900 dark:text-white">
                            {alert.alert_id}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <StatusBadge value={alert.severity} compact dot={false} />
                            <StatusBadge value={alert.status} compact />
                          </div>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                          {safeText(alert.pod_id)} &middot; {safeText(alert.alert_type)} &middot;{' '}
                          {safeText(alert.created_at_wib)} WIB
                        </p>
                        <p className="mt-2 text-slate-800 dark:text-slate-200">
                          {safeText(alert.detail)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                          Resolved WIB: {safeText(alert.resolved_at_wib)}
                        </p>
                        {isAdmin ? (
                          <div className="mt-3">
                            {isOpen ? (
                              <Button
                                variant="primary"
                                size="sm"
                                className="min-h-[44px] w-full"
                                disabled={busy}
                                onClick={() => void handleToggleAlert(alert.alert_id, 'RESOLVED')}
                              >
                                {busy ? 'Memproses...' : 'Tandai RESOLVED'}
                              </Button>
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                className="min-h-[44px] w-full"
                                disabled={busy}
                                onClick={() => void handleToggleAlert(alert.alert_id, 'OPEN')}
                              >
                                {busy ? 'Memproses...' : 'Buka Kembali (Reopen)'}
                              </Button>
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <TablePagination
                  page={paginatedAlerts.page}
                  total={filteredAlerts.length}
                  pageSize={10}
                  onPageChange={setAlertPage}
                />
              </>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
