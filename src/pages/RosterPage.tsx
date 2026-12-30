import { useMemo, useState } from 'react';
import { ChartCardHeader } from '../components/ChartCardHeader';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { KpiCard } from '../components/KpiCard';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { Badge, BarChart, Button, Card, Tracker } from '../components/tremor';
import { ROSTER_STATUS_OPTIONS } from '../config/schema';
import { cx } from '../lib/utils';
import type { AgentRosterRow, BuilderQueueRow, RosterStatus } from '../types';
import {
  formatHourFloat,
  formatShortClockWib,
  getCurrentWibHourFloat,
  parseScheduleHours,
  safeText
} from '../utils/format';

interface RosterPageProps {
  roster: AgentRosterRow[];
  queue: BuilderQueueRow[];
  isAdmin: boolean;
  onFilterByPod: (podId: string) => void;
  onUpdateRosterStatus: (podId: string, status: RosterStatus) => Promise<boolean>;
}

type WindowPreset = 'ALL' | 'NEAR' | 'MORNING' | 'AFTERNOON' | 'EVENING';
type SlotTypeFilter = 'ALL' | 'WEB' | 'AGY' | 'AVOID';

interface SlotMarker {
  id: string;
  podId: string;
  kind: 'WEB' | 'AGY' | 'AVOID';
  hour: number;
  timeLabel: string;
  detail: string;
  roleText: string;
}

export function RosterPage({
  roster,
  queue,
  isAdmin,
  onFilterByPod,
  onUpdateRosterStatus
}: RosterPageProps) {
  const [windowPreset, setWindowPreset] = useState<WindowPreset>('ALL');
  const [slotType, setSlotType] = useState<SlotTypeFilter>('ALL');
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const [updatingPodId, setUpdatingPodId] = useState<string | null>(null);

  const activeCount = roster.filter((r) => r.status.toUpperCase() === 'ACTIVE').length;
  const totalPods = roster.length;
  const healthPct = totalPods > 0 ? Math.round((activeCount / totalPods) * 100) : 0;
  const totalCloudNodes = roster.length * 2;
  const nowWibHour = useMemo(() => getCurrentWibHourFloat(), []);
  const nowWibClockLabel = useMemo(() => formatShortClockWib(), []);

  // Compute dynamic [startHour, endHour] range (Req 7)
  const [rangeStart, rangeEnd] = useMemo((): [number, number] => {
    if (windowPreset === 'NEAR') {
      const start = Math.max(0, Math.floor(nowWibHour - 2));
      const end = Math.min(24, Math.ceil(nowWibHour + 2));
      return end - start >= 2 ? [start, end] : [Math.max(0, end - 4), Math.min(24, start + 4)];
    }
    if (windowPreset === 'MORNING') return [6, 12];
    if (windowPreset === 'AFTERNOON') return [12, 18];
    if (windowPreset === 'EVENING') return [18, 24];
    return [0, 24];
  }, [windowPreset, nowWibHour]);

  const rangeSpan = Math.max(1, rangeEnd - rangeStart);

  const axisMarks = useMemo(() => {
    const steps = rangeSpan <= 6 ? rangeSpan : 4;
    const stepSize = rangeSpan / steps;
    const marks: number[] = [];
    for (let i = 0; i <= steps; i++) {
      marks.push(rangeStart + i * stepSize);
    }
    return marks;
  }, [rangeStart, rangeSpan]);

  const nowInsideRange = nowWibHour >= rangeStart && nowWibHour <= rangeEnd;
  const nowPercent = ((nowWibHour - rangeStart) / rangeSpan) * 100;

  // Build markers per pod and check global visibility in current filter
  const podTimelines = useMemo(() => {
    return roster.map((pod) => {
      const webHours = parseScheduleHours(pod.schedule_web_wib);
      const agyHours = parseScheduleHours(pod.schedule_agy_wib);
      const avoidHours = parseScheduleHours(pod.v1_avoid_slots);

      const allMarkers: SlotMarker[] = [
        ...avoidHours.map((h, idx) => ({
          id: `${pod.pod_id}-avoid-${idx}`,
          podId: pod.pod_id,
          kind: 'AVOID' as const,
          hour: h,
          timeLabel: `${formatHourFloat(h)} WIB`,
          detail: `Slot terproteksi V1 (${safeText(pod.v1_avoid_slots)})`,
          roleText: 'Dihindari untuk mencegah tabrakan jadwal'
        })),
        ...webHours.map((h, idx) => ({
          id: `${pod.pod_id}-web-${idx}`,
          podId: pod.pod_id,
          kind: 'WEB' as const,
          hour: h,
          timeLabel: `${formatHourFloat(h)} WIB`,
          detail: `Jadwal .WEB: ${safeText(pod.schedule_web_wib)} WIB`,
          roleText: safeText(pod.web_role)
        })),
        ...agyHours.map((h, idx) => ({
          id: `${pod.pod_id}-agy-${idx}`,
          podId: pod.pod_id,
          kind: 'AGY' as const,
          hour: h,
          timeLabel: `${formatHourFloat(h)} WIB`,
          detail: `Jadwal .AGY: ${safeText(pod.schedule_agy_wib)} WIB`,
          roleText: safeText(pod.agy_role)
        }))
      ];

      const typeFiltered = allMarkers.filter((m) => slotType === 'ALL' || m.kind === slotType);
      const visibleMarkers = typeFiltered.filter((m) => m.hour >= rangeStart && m.hour <= rangeEnd);

      // Find next execution hour after nowWibHour for empty-radius hint
      const execHours = [...webHours, ...agyHours].sort((a, b) => a - b);
      const nextUpcoming =
        execHours.find((h) => h >= nowWibHour) ?? (execHours.length > 0 ? execHours[0] : null);

      return {
        pod,
        visibleMarkers,
        nextUpcomingLabel: nextUpcoming !== null ? `${formatHourFloat(nextUpcoming)} WIB` : '-'
      };
    });
  }, [roster, slotType, rangeStart, rangeEnd, nowWibHour]);

  const totalVisibleMarkers = useMemo(
    () => podTimelines.reduce((sum, item) => sum + item.visibleMarkers.length, 0),
    [podTimelines]
  );

  const trackerData = useMemo(
    () =>
      roster.map((pod) => {
        const st = pod.status.toUpperCase();
        return {
          key: pod.pod_id,
          color: st === 'ACTIVE' ? 'bg-emerald-500' : st === 'PAUSED' ? 'bg-amber-500' : 'bg-rose-500',
          tooltip: `${pod.pod_id} (${st}) - WEB ${pod.schedule_web_wib} / AGY ${pod.schedule_agy_wib} WIB`
        };
      }),
    [roster]
  );

  const podLoadChartData = useMemo(
    () =>
      roster.map((pod) => {
        const count = queue.filter((q) => q.owner_pod === pod.pod_id).length;
        return {
          name: pod.pod_id.split('-')[0],
          value: count,
          color: count >= 2 ? '#2563eb' : count === 1 ? '#0ea5e9' : '#94a3b8',
          subtitle: pod.pod_id
        };
      }),
    [roster, queue]
  );

  const handleStatusChange = async (podId: string, nextStatus: RosterStatus) => {
    setUpdatingPodId(podId);
    await onUpdateRosterStatus(podId, nextStatus);
    setUpdatingPodId(null);
  };

  return (
    <div className="animate-fade-in space-y-5">
      <PageHeader
        title="Agent Operations"
        subtitle={`Pantau kesiapan ${roster.length} pod agent (9/9 kolom live AGENT_ROSTER), peta jadwal 24 jam WIB, dan kontrol status aktif/pause.`}
      />

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Pod Aktif"
          value={activeCount}
          targetSuffix={`/ ${totalPods}`}
          baseline={`${healthPct}% online`}
          statusLabel={activeCount === totalPods ? 'Semua aktif' : `${totalPods - activeCount} jeda`}
          tone={activeCount < totalPods ? 'warning' : 'neutral'}
          tooltip="Jumlah pod berstatus ACTIVE pada tab AGENT_ROSTER."
          icon="roster"
          tickBar={{ value: activeCount, max: Math.max(1, totalPods) }}
        />
        <KpiCard
          label="Node Eksekusi"
          value={totalCloudNodes + 1}
          targetSuffix="node"
          baseline={`${roster.length} .WEB | ${roster.length} .AGY | 1 lokal`}
          statusLabel="Dual-engine"
          tone="neutral"
          tooltip="Total kapasitas node eksekusi cloud (.WEB dan .AGY) ditambah 1 Local Windows Gate (F01.LOCAL)."
          icon="activity"
          shareBar={{ value: activeCount, max: Math.max(1, totalPods) }}
        />
        <KpiCard
          label="Pod Bermuatan"
          value={roster.filter((r) => queue.some((q) => q.owner_pod === r.pod_id)).length}
          targetSuffix={`/ ${totalPods}`}
          baseline={`${queue.length} tugas aktif`}
          statusLabel={queue.length > 0 ? 'Berjalan' : 'Idle'}
          tone="accent"
          tooltip="Jumlah pod yang saat ini memiliki tugas terdaftar di BUILDER_QUEUE."
          icon="queue"
          tickBar={{
            value: roster.filter((r) => queue.some((q) => q.owner_pod === r.pod_id)).length,
            max: Math.max(1, totalPods)
          }}
        />
        <KpiCard
          label="Slot Terproteksi"
          value={roster.reduce((acc, r) => acc + (r.v1_avoid_slots && !/none/i.test(r.v1_avoid_slots) ? r.v1_avoid_slots.split(',').length : 0), 0)}
          targetSuffix="slot"
          baseline="anti-tabrakan V1"
          statusLabel="Terjaga"
          tone="neutral"
          tooltip="Total slot jadwal V1 yang dihindari otomatis agar tidak bertabrakan dengan eksekusi V2."
          icon="clock"
          shareBar={{ value: activeCount, max: Math.max(1, totalPods) }}
        />
      </section>

      {roster.length === 0 ? (
        <Card>
          <EmptyState
            icon="roster"
            title="Tab AGENT_ROSTER kosong"
            description="Belum ada pod yang terdaftar di WorkSense Command."
          />
        </Card>
      ) : (
        <>
          {/* Analytics Row: Heartbeat Tracker + Pod Workload BarChart */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="flex flex-col justify-between lg:col-span-5">
              <div>
                <ChartCardHeader
                  icon="activity"
                  iconTone="emerald"
                  title="Tracker Heartbeat Pod"
                  subtitle="Status kesiapan 7 pod (hover blok untuk melihat jadwal .WEB dan .AGY WIB)"
                  action={
                    <Badge variant="success" dot>
                      {activeCount}/{roster.length} ACTIVE
                    </Badge>
                  }
                />
                <Tracker data={trackerData} className="h-7" />
                <div className="mt-2 grid grid-cols-7 gap-1 text-center font-mono text-[10px] font-medium text-slate-600 dark:text-slate-300">
                  {roster.map((pod) => (
                    <span key={`lbl-${pod.pod_id}`} className="truncate">
                      {safeText(pod.pod_id).split('-')[0]}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/75 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/50">
                <div>
                  <p className="text-[10.5px] text-slate-600 dark:text-slate-300">Relay Utama</p>
                  <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                    15:00 - 19:30 WIB
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-slate-600 dark:text-slate-300">Proteksi Jadwal</p>
                  <p className="mt-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
                    Aktif (Anti-Tabrakan)
                  </p>
                </div>
              </div>
            </Card>

            <Card className="lg:col-span-7">
              <ChartCardHeader
                icon="barChart"
                iconTone="blue"
                title="Distribusi Beban Tugas per Pod"
                subtitle="Jumlah antrean aktif yang ditugaskan ke setiap pod (klik batang untuk filter pipeline)"
                action={
                  <Badge variant="default" className="tabular-nums">
                    {queue.length} task
                  </Badge>
                }
              />
              <BarChart
                data={podLoadChartData}
                layout="horizontal"
                height={186}
                seriesLabel="Tugas"
                valueUnit="task"
                footerText="Klik batang pod untuk membuka antreannya"
                onBarClick={(datum) => {
                  if (datum.subtitle) onFilterByPod(datum.subtitle);
                }}
              />
            </Card>
          </section>

          {/* Upgraded 24-hour Schedule Map (Req 7) */}
          <Card className="overflow-visible">
            <ChartCardHeader
              icon="calendar"
              iconTone="blue"
              title="Peta Jadwal Harian (00:00 - 24:00 WIB)"
              subtitle="Filter rentang jam dan jenis slot secara real-time, dengan penanda waktu WIB saat ini dan tooltip interaktif."
              action={
                <Badge variant="default" className="tabular-nums">
                  Saat ini: {nowWibClockLabel}
                </Badge>
              }
            />

            {/* Local Window & Slot Type Controls */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/75 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter rentang waktu">
                {(
                  [
                    ['ALL', 'Semua 00-24'],
                    ['NEAR', 'Dekat Sekarang +/- 2 Jam'],
                    ['MORNING', 'Pagi 06-12'],
                    ['AFTERNOON', 'Siang 12-18'],
                    ['EVENING', 'Malam 18-24']
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setWindowPreset(key)}
                    className={cx(
                      'min-h-[36px] cursor-pointer rounded-lg px-2.5 text-xs font-medium transition',
                      windowPreset === key
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                        : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter jenis slot">
                {(
                  [
                    ['ALL', 'Semua Slot'],
                    ['WEB', '.WEB'],
                    ['AGY', '.AGY'],
                    ['AVOID', 'Terproteksi']
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSlotType(key)}
                    className={cx(
                      'min-h-[36px] cursor-pointer rounded-lg border px-2.5 text-xs font-medium transition',
                      slotType === key
                        ? 'border-blue-700 bg-blue-700 text-white shadow-xs dark:border-blue-600 dark:bg-blue-600 dark:text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                  .WEB
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  .AGY
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-1.5 rounded-sm bg-rose-500" />
                  Slot terproteksi
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-0.5 bg-blue-600" />
                  Garis Saat Ini ({nowWibClockLabel})
                </span>
              </div>
              <span className="tabular-nums font-medium">
                Rentang: {formatHourFloat(rangeStart)} - {rangeEnd === 24 ? '24:00' : formatHourFloat(rangeEnd)} WIB
              </span>
            </div>

            {/* Global empty notice when filter returns 0 slots across all pods */}
            {totalVisibleMarkers === 0 ? (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                <span>
                  Belum ada slot yang jatuh pada rentang{' '}
                  <strong>
                    {formatHourFloat(rangeStart)} - {rangeEnd === 24 ? '24:00' : formatHourFloat(rangeEnd)} WIB
                  </strong>{' '}
                  dengan filter aktif.
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setWindowPreset('ALL');
                    setSlotType('ALL');
                  }}
                >
                  Tampilkan 00-24 WIB
                </Button>
              </div>
            ) : null}

            {/* Timeline Grid with continuous vertical 'Saat ini' line */}
            <div className="relative overflow-visible">
              <div className="space-y-2.5 overflow-visible">
                {podTimelines.map(({ pod, visibleMarkers, nextUpcomingLabel }, rowIdx) => {
                  const isPaused = pod.status.toUpperCase() !== 'ACTIVE';
                  const openBelow = rowIdx === 0;
                  const rowHasActiveMarker = visibleMarkers.some((m) => m.id === activeMarkerId);
                  return (
                    <div
                      key={`tl-${pod.pod_id}`}
                      className={cx(
                        'relative grid grid-cols-1 items-center gap-2 overflow-visible sm:grid-cols-[130px_1fr_228px]',
                        rowHasActiveMarker ? 'z-50' : 'z-0'
                      )}
                    >
                      <div className="flex items-center justify-between gap-1.5 sm:justify-start">
                        <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {safeText(pod.pod_id)}
                        </span>
                        {isPaused ? (
                          <Badge variant="warning" className="text-[9.5px] sm:hidden">
                            {pod.status}
                          </Badge>
                        ) : null}
                      </div>

                      {/* Track */}
                      <div className="relative h-8 overflow-visible rounded-lg border border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70">
                        {axisMarks.map((mark) => (
                          <div
                            key={`${pod.pod_id}-m-${mark}`}
                            style={{ left: `${((mark - rangeStart) / rangeSpan) * 100}%` }}
                            className="pointer-events-none absolute inset-y-0 w-px bg-slate-200/80 dark:bg-slate-800"
                          />
                        ))}

                        {/* Continuous vertical Now indicator */}
                        {nowInsideRange ? (
                          <div
                            style={{ left: `${nowPercent}%` }}
                            className="pointer-events-none absolute -bottom-3 -top-3 z-10 w-0.5 bg-blue-600/85 dark:bg-blue-400/85"
                          >
                            {rowIdx === 0 ? (
                              <span className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-blue-700 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-white shadow-xs">
                                {nowWibClockLabel}
                              </span>
                            ) : null}
                          </div>
                        ) : null}

                        {/* Empty-radius hint inside track */}
                        {visibleMarkers.length === 0 ? (
                          <div className="flex h-full items-center justify-between px-2.5 text-[10.5px] text-slate-600 dark:text-slate-300">
                            <span className="truncate">Belum ada eksekusi di rentang ini</span>
                            <span className="ml-2 shrink-0 tabular-nums font-medium text-slate-700 dark:text-slate-200">
                              Berikutnya: {nextUpcomingLabel}
                            </span>
                          </div>
                        ) : (
                          visibleMarkers.map((marker) => {
                            const leftPct = Math.min(
                              98,
                              Math.max(2, ((marker.hour - rangeStart) / rangeSpan) * 100)
                            );
                            const isOpen = activeMarkerId === marker.id;
                            const alignRight = leftPct > 72;
                            const alignLeft = leftPct < 28;
                            return (
                              <button
                                key={marker.id}
                                type="button"
                                tabIndex={0}
                                aria-label={`${marker.podId} ${marker.kind} ${marker.timeLabel}`}
                                onMouseEnter={() => setActiveMarkerId(marker.id)}
                                onMouseLeave={() => setActiveMarkerId(null)}
                                onFocus={() => setActiveMarkerId(marker.id)}
                                onBlur={() => setActiveMarkerId(null)}
                                style={{ left: `${leftPct}%` }}
                                className={cx(
                                  'group absolute top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none',
                                  isOpen ? 'z-50' : 'z-20',
                                  marker.kind === 'AVOID'
                                    ? 'h-4 w-2 rounded-sm bg-rose-500/85 ring-2 ring-transparent hover:bg-rose-600 focus:ring-rose-400'
                                    : marker.kind === 'WEB'
                                      ? 'h-3.5 w-3.5 rounded-full border-2 border-white bg-blue-600 shadow-xs ring-2 ring-transparent hover:scale-110 focus:ring-blue-400 dark:border-slate-900'
                                      : 'h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500 shadow-xs ring-2 ring-transparent hover:scale-110 focus:ring-emerald-400 dark:border-slate-900'
                                )}
                              >
                                {isOpen ? (
                                  <span
                                    role="tooltip"
                                    className={cx(
                                      'pointer-events-none absolute z-50 w-56 rounded-xl border border-slate-200 bg-white p-2.5 text-left text-[11px] shadow-xl dark:border-slate-700 dark:bg-slate-900',
                                      openBelow ? 'top-6' : 'bottom-6',
                                      alignRight
                                        ? 'right-0'
                                        : alignLeft
                                          ? 'left-0'
                                          : 'left-1/2 -translate-x-1/2'
                                    )}
                                  >
                                    <span className="flex items-center justify-between gap-2 font-semibold text-slate-900 dark:text-white">
                                      <span>{marker.podId}</span>
                                      <span className="font-mono text-[10.5px] text-blue-700 dark:text-blue-400">
                                        {marker.timeLabel}
                                      </span>
                                    </span>
                                    <span className="mt-1 block font-medium text-slate-700 dark:text-slate-200">
                                      {marker.detail}
                                    </span>
                                    <span className="mt-0.5 block text-[10.5px] text-slate-600 dark:text-slate-300">
                                      {marker.roleText}
                                    </span>
                                  </span>
                                ) : null}
                              </button>
                            );
                          })
                        )}
                      </div>

                      {/* Anti-truncation stacked 2-line right column (Req 7) */}
                      <div className="flex flex-col justify-center rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1 text-[11px] leading-tight dark:border-slate-800 dark:bg-slate-900/50">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-medium text-blue-700 dark:text-blue-300">
                            .WEB: {safeText(pod.schedule_web_wib)}
                          </span>
                          {isPaused ? (
                            <Badge variant="warning" className="hidden px-1.5 py-0 text-[9.5px] sm:inline-flex">
                              {pod.status}
                            </Badge>
                          ) : null}
                        </div>
                        <span className="mt-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                          .AGY: {safeText(pod.schedule_agy_wib)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dynamic X-axis Labels */}
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-[130px_1fr_228px]">
                <div className="hidden sm:block" />
                <div className="flex items-center justify-between font-mono text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                  {axisMarks.map((mark) => (
                    <span key={`ax-${mark}`}>
                      {mark === 24 ? '24:00' : formatHourFloat(mark)}
                    </span>
                  ))}
                </div>
                <div className="hidden sm:block" />
              </div>
            </div>
          </Card>

          {/* Full 9/9 Column Pod Roster Cards (Req 2 & Req 3) */}
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Direktori Lengkap {roster.length} Pod Agent (9/9 Kolom AGENT_ROSTER)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Menampilkan pod_id, email, tier, web_role, agy_role, jadwal WIB, v1_avoid_slots, dan kontrol status Admin.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {roster.map((pod) => {
                const podTaskCount = queue.filter((q) => q.owner_pod === pod.pod_id).length;
                const busy = updatingPodId === pod.pod_id;
                return (
                  <Card key={pod.pod_id} className="flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-slate-950 dark:text-white">
                              {pod.pod_id}
                            </span>
                            <Badge variant="neutral" className="text-[10.5px]">
                              {safeText(pod.tier)}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                            {safeText(pod.email)}
                          </p>
                        </div>

                        {isAdmin ? (
                          <select
                            aria-label={`Ubah status ${pod.pod_id}`}
                            value={pod.status}
                            disabled={busy}
                            onChange={(e) =>
                              void handleStatusChange(pod.pod_id, e.target.value as RosterStatus)
                            }
                            className="min-h-[38px] cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          >
                            {ROSTER_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <StatusBadge value={pod.status} />
                        )}
                      </div>

                      <div className="mt-3 space-y-2 text-xs">
                        <div className="rounded-lg border border-slate-100 bg-slate-50/75 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                          <span className="text-[10.5px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                            .WEB Role ({safeText(pod.schedule_web_wib)} WIB)
                          </span>
                          <p className="mt-0.5 text-slate-800 dark:text-slate-200">
                            {safeText(pod.web_role)}
                          </p>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50/75 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                          <span className="text-[10.5px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                            .AGY Role ({safeText(pod.schedule_agy_wib)} WIB)
                          </span>
                          <p className="mt-0.5 text-slate-800 dark:text-slate-200">
                            {safeText(pod.agy_role)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          Slot Terproteksi V1:
                        </span>{' '}
                        <span className="font-mono">{safeText(pod.v1_avoid_slots)}</span>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onFilterByPod(pod.pod_id)}
                      >
                        <Icon name="queue" size={13} />
                        {podTaskCount} Tugas
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
