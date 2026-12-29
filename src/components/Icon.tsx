import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity01Icon,
  Alert02Icon,
  ArrowUpDownIcon,
  ArrowUpRight01Icon,
  BarChartIcon,
  BookOpen01Icon,
  Briefcase01Icon,
  Calendar01Icon,
  Cancel01Icon,
  CancelCircleIcon,
  ChartHistogramIcon,
  ChartLineData01Icon,
  ChartRadarIcon,
  CheckListIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CommandIcon,
  CpuIcon,
  DashboardSquare01Icon,
  Database01Icon,
  DocumentCodeIcon,
  Download01Icon,
  File01Icon,
  FilterHorizontalIcon,
  Github01Icon,
  Globe02Icon,
  Layers01Icon,
  Link01Icon,
  Linkedin01Icon,
  Megaphone01Icon,
  Menu01Icon,
  Message01Icon,
  Moon02Icon,
  Note01Icon,
  PauseIcon,
  PencilEdit01Icon,
  PieChartIcon,
  PlusSignIcon,
  Radar01Icon,
  Refresh01Icon,
  SearchIcon,
  SentIcon,
  Shield01Icon,
  ShoppingBag01Icon,
  SidebarLeft01Icon,
  SidebarRight01Icon,
  Store01Icon,
  Sun01Icon,
  Tag01Icon,
  UserIcon
} from '@hugeicons/core-free-icons';

export const ICONS = {
  dashboard: DashboardSquare01Icon,
  queue: Layers01Icon,
  roster: CpuIcon,
  signals: Radar01Icon,
  chartRadar: ChartRadarIcon,
  qaAlerts: Shield01Icon,
  notes: Note01Icon,
  alert: Alert02Icon,
  refresh: Refresh01Icon,
  plus: PlusSignIcon,
  search: SearchIcon,
  checkCircle: CheckmarkCircle02Icon,
  cancelCircle: CancelCircleIcon,
  close: Cancel01Icon,
  clock: Clock01Icon,
  calendar: Calendar01Icon,
  externalLink: ArrowUpRight01Icon,
  link: Link01Icon,
  menu: Menu01Icon,
  download: Download01Icon,
  pause: PauseIcon,
  activity: Activity01Icon,
  user: UserIcon,
  sun: Sun01Icon,
  moon: Moon02Icon,
  sidebarToggle: SidebarLeft01Icon,
  sidebarExpand: SidebarRight01Icon,
  filter: FilterHorizontalIcon,
  sort: ArrowUpDownIcon,
  command: CommandIcon,
  histogram: ChartHistogramIcon,
  barChart: BarChartIcon,
  pieChart: PieChartIcon,
  lineChart: ChartLineData01Icon,
  checklist: CheckListIcon,
  briefcase: Briefcase01Icon,
  github: Github01Icon,
  linkedin: Linkedin01Icon,
  bookOpen: BookOpen01Icon,
  shoppingBag: ShoppingBag01Icon,
  store: Store01Icon,
  database: Database01Icon,
  message: Message01Icon,
  file: File01Icon,
  globe: Globe02Icon,
  pencil: PencilEdit01Icon,
  megaphone: Megaphone01Icon,
  tag: Tag01Icon,
  code: DocumentCodeIcon,
  send: SentIcon
} as const;

export type IconName = keyof typeof ICONS;

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 18, className, strokeWidth = 1.75 }: IconProps) {
  return (
    <HugeiconsIcon
      icon={ICONS[name]}
      size={size}
      color="currentColor"
      strokeWidth={strokeWidth}
      className={className}
    />
  );
}
