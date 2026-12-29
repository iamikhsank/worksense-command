export type AvailableChartColorsKeys =
  | 'blue'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'gray'
  | 'cyan'
  | 'rose'
  | 'indigo'
  | 'orange'
  | 'teal';

export const CHART_HEX_COLORS: Record<AvailableChartColorsKeys, string> = {
  blue: '#2563eb',
  emerald: '#059669',
  violet: '#7c3aed',
  amber: '#d97706',
  gray: '#64748b',
  cyan: '#0284c7',
  rose: '#e11d48',
  indigo: '#4f46e5',
  orange: '#ea580c',
  teal: '#0d9488'
};

export const AVAILABLE_CHART_COLORS: AvailableChartColorsKeys[] = [
  'blue',
  'emerald',
  'amber',
  'cyan',
  'rose',
  'indigo',
  'orange',
  'teal',
  'gray'
];

export function constructCategoryColors(
  categories: string[],
  colors: AvailableChartColorsKeys[] = AVAILABLE_CHART_COLORS
): Map<string, AvailableChartColorsKeys> {
  const map = new Map<string, AvailableChartColorsKeys>();
  categories.forEach((cat, idx) => {
    map.set(cat, colors[idx % colors.length]);
  });
  return map;
}

export function getChartHex(color: AvailableChartColorsKeys | string): string {
  if (color in CHART_HEX_COLORS) {
    return CHART_HEX_COLORS[color as AvailableChartColorsKeys];
  }
  return color || CHART_HEX_COLORS.blue;
}

export function formatCountId(value: number): string {
  return new Intl.NumberFormat('id-ID').format(Number.isFinite(value) ? value : 0);
}

export function formatPercentId(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(1).replace('.', ',')}%`;
}

/**
 * Callback-based YAxis domain helpers per Blueprint V2 pitfall #9.
 * Never returns string expressions like 'dataMax + 1'.
 */
export function buildSafeMaxDomain(paddingFactor = 1.15, minFloor = 2): [number, (max: number) => number] {
  return [
    0,
    (dataMax: number) => {
      const safe = Number.isFinite(dataMax) ? dataMax : 0;
      return Math.max(minFloor, Math.ceil(safe * paddingFactor));
    }
  ];
}
