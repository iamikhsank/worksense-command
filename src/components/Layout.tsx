import { useEffect, useState, type ReactNode } from 'react';
import { OWNER_AVATAR_DATA_URI } from '../assets/ownerAvatar';
import {
  APP_CONFIG,
  EXEC_TARGETS,
  POD_IDS,
  QUEUE_STATUS_OPTIONS,
  SOCIAL_QUICK_LINKS
} from '../config/schema';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { cx } from '../lib/utils';
import type { AppRoute, UserRole, UserSession } from '../types';
import { resolveDisplayNameFromEmail } from '../utils/format';
import { Icon, type IconName } from './Icon';
import { Badge } from './tremor/Badge';
import { Tooltip } from './tremor/Tooltip';

export interface GlobalFilterState {
  search: string;
  status: string;
  ownerPod: string;
  execTarget: string;
  attentionOnly: boolean;
}

interface NavItem {
  route: AppRoute;
  label: string;
  shortLabel: string;
  section: 'OPERATIONS' | 'INTELLIGENCE' | 'GOVERNANCE';
  icon: IconName;
  badge?: number;
  badgeTone?: 'rose' | 'blue' | 'amber';
}

interface LayoutProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onQuickSearch: () => void;
  onOpenOwnerNote: () => void;
  user: UserSession | null;
  syncedAtWib: string;
  isLoading: boolean;
  isDemoData: boolean;
  formulaWarnings?: string[];
  openAlertsCount: number;
  attentionCount: number;
  newSignalsCount: number;
  pendingNotesCount: number;
  totalQueueCount: number;
  filteredQueueCount: number;
  globalFilter: GlobalFilterState;
  onChangeGlobalFilter: (next: GlobalFilterState) => void;
  onResetGlobalFilter: () => void;
  filterPaneOpen: boolean;
  onToggleFilterPane: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onRefresh: () => void;
  onDemoRoleToggle?: (role: UserRole) => void;
  onDisconnectApi?: () => void;
  children: ReactNode;
}

export function Layout({
  route,
  onNavigate,
  onQuickSearch,
  onOpenOwnerNote,
  user,
  syncedAtWib,
  isLoading,
  isDemoData,
  formulaWarnings = [],
  openAlertsCount,
  attentionCount,
  newSignalsCount,
  pendingNotesCount,
  totalQueueCount,
  filteredQueueCount,
  globalFilter,
  onChangeGlobalFilter,
  onResetGlobalFilter,
  filterPaneOpen,
  onToggleFilterPane,
  theme,
  onToggleTheme,
  onRefresh,
  onDemoRoleToggle: _onDemoRoleToggle,
  onDisconnectApi,
  children
}: LayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  useBodyScrollLock(mobileDrawerOpen);

  useEffect(() => {
    if (!mobileDrawerOpen && !mobileToolsOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setMobileDrawerOpen(false);
        setMobileToolsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileDrawerOpen, mobileToolsOpen]);

  const navItems: NavItem[] = [
    {
      route: '/',
      label: 'Executive Overview',
      shortLabel: 'Overview',
      section: 'OPERATIONS',
      icon: 'dashboard'
    },
    {
      route: '/ops-map',
      label: 'Ops Map',
      shortLabel: 'Map',
      section: 'OPERATIONS',
      icon: 'chartRadar'
    },
    {
      route: '/queue',
      label: 'Delivery Pipeline',
      shortLabel: 'Pipeline',
      section: 'OPERATIONS',
      icon: 'queue',
      badge: attentionCount > 0 ? attentionCount : undefined,
      badgeTone: 'rose'
    },
    {
      route: '/roster',
      label: 'Agent Operations',
      shortLabel: 'Agents',
      section: 'OPERATIONS',
      icon: 'roster'
    },
    {
      route: '/signals',
      label: 'Market Intelligence',
      shortLabel: 'Signals',
      section: 'INTELLIGENCE',
      icon: 'signals',
      badge: newSignalsCount > 0 ? newSignalsCount : undefined,
      badgeTone: 'blue'
    },
    {
      route: '/qa-alerts',
      label: 'Quality & Governance',
      shortLabel: 'QA',
      section: 'GOVERNANCE',
      icon: 'qaAlerts',
      badge: openAlertsCount > 0 ? openAlertsCount : undefined,
      badgeTone: 'rose'
    },
    {
      route: '/notes',
      label: 'Owner Directives',
      shortLabel: 'Notes',
      section: 'GOVERNANCE',
      icon: 'notes',
      badge: pendingNotesCount > 0 ? pendingNotesCount : undefined,
      badgeTone: 'amber'
    }
  ];

  const activeNav = navItems.find((item) => item.route === route) ?? navItems[0];
  const isAdmin = user?.role === 'admin';
  const displayName = resolveDisplayNameFromEmail(user?.email);

  const operationsItems = navItems.filter((i) => i.section === 'OPERATIONS');
  const intelligenceItems = navItems.filter((i) => i.section === 'INTELLIGENCE');
  const governanceItems = navItems.filter((i) => i.section === 'GOVERNANCE');

  const activeFilterCount =
    (globalFilter.search.trim() ? 1 : 0) +
    (globalFilter.status ? 1 : 0) +
    (globalFilter.ownerPod ? 1 : 0) +
    (globalFilter.execTarget ? 1 : 0) +
    (globalFilter.attentionOnly ? 1 : 0);

  const badgeDotColor = (tone?: NavItem['badgeTone']) => {
    if (tone === 'blue') return 'bg-blue-600 dark:bg-blue-500';
    if (tone === 'amber') return 'bg-amber-600 dark:bg-amber-500';
    return 'bg-rose-700 dark:bg-rose-500';
  };

  const badgePillColor = (active: boolean, tone?: NavItem['badgeTone']) => {
    if (active) return 'bg-white text-slate-900 dark:bg-slate-900 dark:text-white';
    if (tone === 'blue') return 'bg-blue-700 text-white dark:bg-blue-600 dark:text-white';
    if (tone === 'amber') return 'bg-amber-700 text-white dark:bg-amber-600 dark:text-white';
    return 'bg-rose-700 text-white dark:bg-rose-600 dark:text-white';
  };

  const renderNavRow = (item: NavItem, collapsed: boolean, closeDrawer?: () => void) => {
    const active = item.route === route;
    const btn = (
      <button
        key={item.route}
        type="button"
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        onClick={() => {
          onNavigate(item.route);
          if (closeDrawer) closeDrawer();
        }}
        className={cx(
          'group relative flex cursor-pointer items-center rounded-xl text-[13px] font-medium transition-colors duration-150',
          collapsed
            ? 'mx-auto h-10 w-10 justify-center p-0'
            : 'min-h-[40px] w-full justify-between gap-2.5 px-3 py-2',
          active
            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
        )}
      >
        <span className={cx('flex items-center', collapsed ? 'justify-center' : 'min-w-0 gap-2.5')}>
          <Icon
            name={item.icon}
            size={18}
            className={cx(
              'shrink-0 transition-colors',
              active
                ? 'text-white dark:text-slate-950'
                : 'text-slate-600 group-hover:text-slate-900 dark:text-slate-400 dark:group-hover:text-slate-200'
            )}
          />
          {!collapsed ? <span className="truncate">{item.label}</span> : null}
        </span>

        {!collapsed && item.badge ? (
          <span
            className={cx(
              'tabular-nums inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10.5px] font-semibold',
              badgePillColor(active, item.badgeTone)
            )}
          >
            {item.badge}
          </span>
        ) : null}

        {collapsed && item.badge ? (
          <span
            aria-hidden="true"
            className={cx(
              'absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-[#0C111D]',
              badgeDotColor(item.badgeTone)
            )}
          />
        ) : null}
      </button>
    );

    if (collapsed) {
      return (
        <Tooltip
          key={item.route}
          side="right"
          content={item.label}
          description={item.badge ? `${item.badge} item aktif` : undefined}
        >
          {btn}
        </Tooltip>
      );
    }

    return btn;
  };

  const renderSidebarContent = (collapsed: boolean, closeDrawer?: () => void) => (
    <div className="flex h-full flex-col">
      {/* Brand Header (Req 11 & Req 13) */}
      <div
        className={cx(
          'border-b border-slate-200/80 dark:border-slate-800/80',
          collapsed
            ? 'flex flex-col items-center gap-2 px-2 py-3'
            : 'flex h-[64px] items-center justify-between gap-2.5 px-4'
        )}
      >
        {collapsed ? (
          <>
            <Tooltip side="right" content={APP_CONFIG.appName} description={APP_CONFIG.subtitle}>
              <button
                type="button"
                aria-label={APP_CONFIG.appName}
                onClick={() => onNavigate('/')}
                className="mx-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-white p-1 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-blue-400 dark:bg-slate-900 dark:ring-slate-700"
              >
                <img
                  src={`${import.meta.env.BASE_URL}worksense-icon.png`}
                  alt="WorkSense Command"
                  className="h-full w-full object-contain"
                />
              </button>
            </Tooltip>
            <Tooltip side="right" content="Perluas sidebar">
              <button
                type="button"
                aria-label="Perluas sidebar"
                onClick={() => setSidebarCollapsed(false)}
                className="mx-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <Icon name="sidebarExpand" size={16} />
              </button>
            </Tooltip>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onNavigate('/');
                if (closeDrawer) closeDrawer();
              }}
              className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-700">
                <img
                  src={`${import.meta.env.BASE_URL}worksense-icon.png`}
                  alt="WorkSense Command"
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13.5px] font-semibold tracking-tight text-slate-950 dark:text-white">
                  {APP_CONFIG.appName}
                </span>
                <span className="block truncate text-[11px] text-slate-600 dark:text-slate-300">
                  {APP_CONFIG.subtitle}
                </span>
              </span>
            </button>
            {!closeDrawer ? (
              <Tooltip side="right" content="Ciutkan sidebar">
                <button
                  type="button"
                  aria-label="Ciutkan sidebar"
                  onClick={() => setSidebarCollapsed(true)}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <Icon name="sidebarToggle" size={16} />
                </button>
              </Tooltip>
            ) : (
              <button
                type="button"
                aria-label="Tutup menu navigasi"
                onClick={closeDrawer}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Icon name="close" size={18} />
              </button>
            )}
          </>
        )}
      </div>

      {/* Scrollable Nav Body */}
      <div className={cx('thin-scroll flex-1 overflow-y-auto py-3', collapsed ? 'px-2' : 'px-3')}>
        {/* Section 1: OPERATIONS */}
        <div>
          {!collapsed ? (
            <p className="mb-1.5 px-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Operations
            </p>
          ) : null}
          <div className="space-y-1.5">
            {operationsItems.map((item) => renderNavRow(item, collapsed, closeDrawer))}
          </div>
        </div>

        {/* Section 2: INTELLIGENCE */}
        <div className={collapsed ? 'my-2' : 'mt-4'}>
          {collapsed ? (
            <div className="mx-auto my-2 w-8 border-t border-slate-200 dark:border-slate-800" />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Intelligence
            </p>
          )}
          <div className="space-y-1.5">
            {intelligenceItems.map((item) => renderNavRow(item, collapsed, closeDrawer))}
          </div>
        </div>

        {/* Section 3: GOVERNANCE */}
        <div className={collapsed ? 'my-2' : 'mt-4'}>
          {collapsed ? (
            <div className="mx-auto my-2 w-8 border-t border-slate-200 dark:border-slate-800" />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Governance
            </p>
          )}
          <div className="space-y-1.5">
            {governanceItems.map((item) => renderNavRow(item, collapsed, closeDrawer))}
          </div>
        </div>

        {/* Section 4: KANAL & SOSMED (Req 12) */}
        <div className={collapsed ? 'my-2' : 'mt-4'}>
          {collapsed ? (
            <div className="mx-auto my-2 w-8 border-t border-slate-200 dark:border-slate-800" />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Kanal &amp; Sosmed
            </p>
          )}
          <div className="space-y-1.5">
            {SOCIAL_QUICK_LINKS.map((item) => {
              const linkEl = (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Buka ${item.label}`}
                  className={cx(
                    'group flex cursor-pointer items-center rounded-xl text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white',
                    collapsed
                      ? 'mx-auto h-10 w-10 justify-center p-0'
                      : 'min-h-[38px] w-full justify-between gap-2 px-3 py-1.5'
                  )}
                >
                  {collapsed ? (
                    <Icon name={item.icon} size={17} />
                  ) : (
                    <>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          name={item.icon}
                          size={16}
                          className="shrink-0 text-slate-500 group-hover:text-blue-600 dark:text-slate-400 dark:group-hover:text-blue-400"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <Icon
                        name="externalLink"
                        size={14}
                        className="shrink-0 text-slate-400 transition group-hover:text-blue-600 dark:text-slate-500 dark:group-hover:text-blue-400"
                      />
                    </>
                  )}
                </a>
              );
              return collapsed ? (
                <Tooltip key={item.id} side="right" content={item.label} description={item.role}>
                  {linkEl}
                </Tooltip>
              ) : (
                linkEl
              );
            })}
          </div>
        </div>
      </div>

      {/* Sidebar Footer: User Avatar + Demo Role Switcher */}
      <div className="border-t border-slate-200/80 p-3 dark:border-slate-800/80">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Tooltip
              side="right"
              content={displayName}
              description={isAdmin ? 'Administrator (Akses Penuh)' : 'Viewer (Read-only)'}
            >
              <div className="relative mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
                <img
                  src={OWNER_AVATAR_DATA_URI}
                  alt={displayName}
                  className="h-8 w-8 rounded-lg object-cover"
                />
                <span
                  aria-hidden="true"
                  className={cx(
                    'absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#0C111D]',
                    isAdmin ? 'bg-emerald-500' : 'bg-slate-400'
                  )}
                />
              </div>
            </Tooltip>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-900/70">
              <img
                src={OWNER_AVATAR_DATA_URI}
                alt={displayName}
                className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {displayName}
                </p>
                <p className="truncate text-[10.5px] text-slate-600 dark:text-slate-300">
                  {isAdmin ? 'Primary Admin' : 'Viewer Mode'}
                </p>
              </div>
              <Badge variant={isAdmin ? 'success' : 'neutral'} className="shrink-0 text-[10px]">
                {isAdmin ? 'Admin' : 'Viewer'}
              </Badge>
            </div>
            {onDisconnectApi ? (
              <button
                type="button"
                onClick={onDisconnectApi}
                className="flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <Icon name="refresh" size={13} />
                Ganti Token / Koneksi
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#080C15] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={cx(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200/80 bg-white transition-[width] duration-200 lg:block dark:border-slate-800/80 dark:bg-[#0C111D]',
          sidebarCollapsed ? 'w-[72px]' : 'w-[256px]'
        )}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer (z-40) */}
      {mobileDrawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi utama"
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-slate-950/55"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[280px] max-w-[84vw] flex-col bg-white shadow-2xl dark:bg-[#0C111D]">
            {renderSidebarContent(false, () => setMobileDrawerOpen(false))}
          </div>
        </div>
      ) : null}

      {/* Main Content Shell */}
      <div
        className={cx(
          'flex min-h-screen flex-col transition-[padding] duration-200',
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[256px]'
        )}
      >
        {/* Sticky Topbar (Req 5: z-30, clean mobile header with show/hide tools toggle) */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C111D]">
          <div className="flex h-14 items-center justify-between gap-2 px-3 sm:h-auto sm:min-h-[64px] sm:px-6 sm:py-2">
            {/* Left cluster: Mobile Menu + Active Section Title + Single-Line Subtitle */}
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                aria-label="Buka menu navigasi"
                onClick={() => setMobileDrawerOpen(true)}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Icon name="menu" size={18} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-sm font-semibold tracking-tight text-slate-950 sm:text-[15px] dark:text-white">
                    {activeNav.label}
                  </h1>
                  {isDemoData ? (
                    <Badge variant="warning" className="hidden shrink-0 text-[10px] sm:inline-flex">
                      DATA DEMO
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-0.5 flex min-w-0 items-center gap-1.5 overflow-hidden text-[11px] text-slate-600 dark:text-slate-300">
                  <span
                    aria-hidden="true"
                    className={cx(
                      'h-1.5 w-1.5 shrink-0 rounded-full',
                      isLoading ? 'bg-amber-500' : 'bg-emerald-500'
                    )}
                  />
                  <span className="truncate">
                    {syncedAtWib ? `Sinkron ${syncedAtWib} WIB` : 'Menghubungkan...'}
                  </span>
                  <span aria-hidden="true" className="shrink-0 text-slate-400">
                    |
                  </span>
                  <span className="shrink-0 font-medium text-slate-700 dark:text-slate-200">
                    {isAdmin ? 'Admin' : 'Viewer'}
                  </span>
                </div>
              </div>
            </div>

            {/* Mobile right toggle: Show / Hide extra topbar controls */}
            <button
              type="button"
              onClick={() => setMobileToolsOpen((prev) => !prev)}
              aria-label={
                mobileToolsOpen
                  ? 'Sembunyikan fitur topbar'
                  : 'Tampilkan fitur topbar (mode malam, cari, filter, segarkan)'
              }
              aria-expanded={mobileToolsOpen}
              className={cx(
                'relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition sm:hidden',
                mobileToolsOpen || activeFilterCount > 0
                  ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              )}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={cx(
                  'transition-transform duration-150',
                  mobileToolsOpen ? 'rotate-180' : 'rotate-0'
                )}
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
              {activeFilterCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-blue-600"
                />
              ) : null}
            </button>

            {/* Desktop right cluster: uniform h-9, rounded-lg */}
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={onOpenOwnerNote}
                  aria-label="Tambah catatan instruksi agent"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Icon name="plus" size={15} />
                  <span className="hidden md:inline">Catatan Agent</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={onQuickSearch}
                aria-label="Cari cepat (Ctrl+K)"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Icon name="search" size={15} />
                <span>Cari</span>
                <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 lg:inline dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  Ctrl+K
                </kbd>
              </button>

              <button
                type="button"
                onClick={onToggleFilterPane}
                aria-label="Filter global"
                aria-expanded={filterPaneOpen}
                className={cx(
                  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition',
                  filterPaneOpen || activeFilterCount > 0
                    ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                )}
              >
                <Icon name="filter" size={15} />
                <span>Filter</span>
                {activeFilterCount > 0 ? (
                  <span className="tabular-nums inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-semibold text-white">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>

              <span
                aria-hidden="true"
                className="mx-0.5 inline-block h-5 w-px bg-slate-200 dark:bg-slate-700"
              />

              <Tooltip side="bottom" content={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
                </button>
              </Tooltip>

              <Tooltip side="bottom" content="Segarkan data dari Spreadsheet">
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isLoading}
                  aria-label="Segarkan data"
                  className={cx(
                    'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
                    isLoading
                      ? 'cursor-not-allowed opacity-60'
                      : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800'
                  )}
                >
                  <Icon
                    name="refresh"
                    size={16}
                    className={isLoading ? 'animate-spin' : undefined}
                  />
                </button>
              </Tooltip>
            </div>
          </div>

          {/* Collapsible Mobile Tools Bar (Show/Hide) */}
          {mobileToolsOpen ? (
            <div className="border-t border-slate-200 bg-slate-50 px-3 py-3 sm:hidden dark:border-slate-800 dark:bg-slate-900">
              {isDemoData || syncedAtWib ? (
                <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="truncate">
                    {syncedAtWib ? `Sinkron ${syncedAtWib} WIB` : 'Menghubungkan...'}
                  </span>
                  {isDemoData ? (
                    <Badge variant="warning" className="shrink-0 text-[10px]">
                      DATA DEMO
                    </Badge>
                  ) : null}
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileToolsOpen(false);
                      onOpenOwnerNote();
                    }}
                    className="col-span-2 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <Icon name="plus" size={15} />
                    Catatan Agent
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    onQuickSearch();
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <Icon name="search" size={15} />
                  Cari
                </button>

                <button
                  type="button"
                  onClick={onToggleFilterPane}
                  aria-expanded={filterPaneOpen}
                  className={cx(
                    'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition',
                    filterPaneOpen || activeFilterCount > 0
                      ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                  )}
                >
                  <Icon name="filter" size={15} />
                  <span>Filter</span>
                  {activeFilterCount > 0 ? (
                    <span className="tabular-nums inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-semibold text-white">
                      {activeFilterCount}
                    </span>
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
                  {theme === 'dark' ? 'Mode Terang' : 'Mode Malam'}
                </button>

                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isLoading}
                  className={cx(
                    'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200',
                    isLoading
                      ? 'cursor-not-allowed opacity-60'
                      : 'cursor-pointer hover:bg-slate-50'
                  )}
                >
                  <Icon
                    name="refresh"
                    size={15}
                    className={isLoading ? 'animate-spin' : undefined}
                  />
                  Segarkan
                </button>
              </div>
            </div>
          ) : null}

          {/* Collapsible Global Filter Bar */}
          {filterPaneOpen ? (
            <div className="border-t border-slate-200 bg-slate-50/90 px-3 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900/80">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  id="global-filter-search"
                  type="search"
                  value={globalFilter.search}
                  onChange={(e) =>
                    onChangeGlobalFilter({ ...globalFilter, search: e.target.value })
                  }
                  placeholder="Cari queue_id, proyek, pod, atau notes..."
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:h-9 sm:min-h-0 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <select
                  aria-label="Filter status global"
                  value={globalFilter.status}
                  onChange={(e) =>
                    onChangeGlobalFilter({ ...globalFilter, status: e.target.value })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:h-9 sm:min-h-0 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="">Semua Status</option>
                  {QUEUE_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter pod global"
                  value={globalFilter.ownerPod}
                  onChange={(e) =>
                    onChangeGlobalFilter({ ...globalFilter, ownerPod: e.target.value })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:h-9 sm:min-h-0 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="">Semua Pod</option>
                  {POD_IDS.map((pod) => (
                    <option key={pod} value={pod}>
                      {pod}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter target eksekusi global"
                  value={globalFilter.execTarget}
                  onChange={(e) =>
                    onChangeGlobalFilter({ ...globalFilter, execTarget: e.target.value })
                  }
                  className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none sm:h-9 sm:min-h-0 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="">Semua Target</option>
                  {EXEC_TARGETS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 sm:min-h-0 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={globalFilter.attentionOnly}
                      onChange={(e) =>
                        onChangeGlobalFilter({ ...globalFilter, attentionOnly: e.target.checked })
                      }
                      className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600"
                    />
                    <span>Perlu Perhatian</span>
                  </label>
                  {activeFilterCount > 0 ? (
                    <button
                      type="button"
                      onClick={onResetGlobalFilter}
                      className="min-h-[44px] cursor-pointer rounded-lg px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 sm:min-h-0 sm:py-1.5 dark:text-blue-300 dark:hover:bg-blue-950/50"
                    >
                      Reset
                    </button>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-300">
                Menampilkan <strong className="tabular-nums">{filteredQueueCount}</strong> dari{' '}
                <strong className="tabular-nums">{totalQueueCount}</strong> item antrean produksi.
              </p>
            </div>
          ) : null}
        </header>

        {/* Formula Warning Banner */}
        {formulaWarnings.length > 0 ? (
          <div className="mx-3 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:mx-6 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
            <p className="font-semibold">Peringatan Integritas Formula Spreadsheet</p>
            <p className="mt-0.5">{formulaWarnings.slice(0, 3).join(' | ')}</p>
          </div>
        ) : null}

        {/* Page Main Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-5 pb-24 sm:px-6 lg:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar (6 compact items, >= 44px touch targets) */}
        <nav
          aria-label="Navigasi cepat mobile"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white lg:hidden dark:border-slate-800 dark:bg-[#0C111D]"
        >
          <div className="grid grid-cols-7 gap-0.5 px-1 py-1">
            {navItems.map((item) => {
              const active = item.route === route;
              return (
                <button
                  key={`mob-${item.route}`}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'relative flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-medium transition',
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  )}
                >
                  <Icon name={item.icon} size={17} />
                  <span className="max-w-full truncate">{item.shortLabel}</span>
                  {item.badge ? (
                    <span
                      aria-hidden="true"
                      className={cx(
                        'absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full',
                        badgeDotColor(item.badgeTone)
                      )}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
