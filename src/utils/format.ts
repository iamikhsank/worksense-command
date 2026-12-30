export function safeText(value: unknown, fallback = '-'): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return fallback;
  const text = String(value).trim();
  if (text === '' || text === 'undefined' || text === 'null') return fallback;
  return text;
}

export function safeNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function safeUrl(value: unknown): string | null {
  const text = safeText(value, '');
  if (text === '' || text === '-') return null;
  if (/^https?:\/\/[^\s]+$/i.test(text)) {
    return text;
  }
  return null;
}

export function formatNumberId(value: number): string {
  return new Intl.NumberFormat('id-ID').format(safeNumber(value));
}

export function formatNowWib(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = formatter.formatToParts(new Date());
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const hour = pick('hour') === '24' ? '00' : pick('hour');
  return `${pick('year')}-${pick('month')}-${pick('day')} ${hour}:${pick('minute')}`;
}

export function formatClockWib(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  return `${formatter.format(date)} WIB`;
}

export function formatShortClockWib(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  return `${formatter.format(date)} WIB`;
}

export function formatIndonesianDateWib(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  return formatter.format(date);
}

export function getCurrentWibHourFloat(date: Date = new Date()): number {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = formatter.formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const cleanH = h === 24 ? 0 : h;
  return cleanH + m / 60;
}

export function formatHourFloat(hourFloat: number): string {
  const clamped = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(clamped);
  const m = Math.round((clamped - h) * 60);
  const hh = h < 10 ? `0${h}` : String(h);
  const mm = m < 10 ? `0${m}` : String(m);
  return `${hh}:${mm}`;
}

export function resolveDisplayNameFromEmail(email: string | undefined): string {
  const raw = safeText(email, '').toLowerCase();
  if (!raw) return 'Owner';
  if (
    raw.startsWith('iamikhsank@') ||
    raw.startsWith('ikhsankamal') ||
    raw.startsWith('ikhsanworksense')
  ) {
    return 'Ikhsan Kamal';
  }
  if (raw.startsWith('iamsensekamal@') || raw === 'viewer@worksense-command') {
    return 'Viewer';
  }
  const local = raw.split('@')[0] || 'Owner';
  const cleaned = local.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Owner';
  return cleaned
    .split(/\s+/)
    .map((part) => (part ? `${part[0].toUpperCase()}${part.slice(1)}` : ''))
    .join(' ');
}

export function parseScheduleHours(scheduleText: string): number[] {
  const text = safeText(scheduleText, '');
  if (!text || text.toUpperCase().includes('NONE')) return [];
  const matches = text.match(/\b(\d{1,2}):(\d{2})\b/g);
  if (!matches) return [];
  return matches
    .map((m) => {
      const [h, min] = m.split(':').map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(min)) return -1;
      return h + min / 60;
    })
    .filter((v) => v >= 0 && v < 24);
}

export function shortPodLabel(podId: string): string {
  const text = safeText(podId, '-');
  const idx = text.indexOf('-');
  return idx > 0 ? text.slice(0, idx) : text;
}

export function hasBriefReadyTag(notes: string): boolean {
  return safeText(notes, '').includes('[BRIEF_READY]');
}

export function hasFixRequiredTag(notes: string): boolean {
  return safeText(notes, '').includes('[FIX_REQUIRED]');
}

export function hasApprovedByOwnerTag(notes: string): boolean {
  return safeText(notes, '').includes('[APPROVED_BY_OWNER');
}

export function hasNotApprovedByOwnerTag(notes: string): boolean {
  return safeText(notes, '').includes('[NOT_APPROVED_BY_OWNER');
}

export function isRecordAdmin(permissions: string[] | undefined): boolean {
  if (!Array.isArray(permissions)) return false;
  return permissions.includes('*');
}

export function exportQueueToCsv(rows: Record<string, string | number>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (val: string | number) => {
    const raw = String(val ?? '');
    const guarded = /^[=+\-@\t]/.test(raw) && raw !== '-' ? `'${raw}` : raw;
    if (guarded.includes(',') || guarded.includes('"') || guarded.includes('\n')) {
      return `"${guarded.replace(/"/g, '""')}"`;
    }
    return guarded;
  };
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(','));
  }
  return lines.join('\n');
}

export function parseWibTimestamp(value: unknown): number {
  const text = safeText(value, '');
  if (!text) return 0;
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    const day = Number(m[3]);
    const hour = m[4] ? Number(m[4]) : 0;
    const minute = m[5] ? Number(m[5]) : 0;
    const sec = m[6] ? Number(m[6]) : 0;
    return Date.UTC(year, month, day, hour, minute, sec);
  }
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeWibLabel(value: unknown): string {
  const text = safeText(value, '').replace(/\s*WIB\s*$/i, '').trim();
  if (!text) return '-';
  const m = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})/);
  if (m) {
    const hh = String(Number(m[2])).padStart(2, '0');
    return `${m[1]} ${hh}:${m[3]}`;
  }
  return text;
}

export interface QueueAuditMeta {
  updatedAtWib: string;
  updatedMs: number;
  updatedBy: string;
  createdAtWib: string;
  createdMs: number;
  hasDistinctUpdate: boolean;
}

const NOTE_TAG_TS_RE =
  /\[([A-Z0-9_]+)\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}):(\d{2})(?:\s*WIB)?(?:\s+by\s+([^\]]+?)|\s*->\s*([^\]]+?))?\]/g;

export function resolveQueueAudit(row: {
  created_at_wib?: string;
  owner_pod?: string;
  notes?: string;
  updated_at_wib?: string;
  updated_by?: string;
}): QueueAuditMeta {
  const createdMs = parseWibTimestamp(row.created_at_wib);
  const createdAtWib = normalizeWibLabel(row.created_at_wib);

  let updatedMs = createdMs;
  let updatedAtWib = createdAtWib;
  let updatedBy = safeText(row.updated_by, '') || safeText(row.owner_pod, 'SYSTEM');

  // Primary source: authoritative sheet column updated_at_wib (Opsi B)
  const colMs = parseWibTimestamp(row.updated_at_wib);
  if (colMs > 0) {
    updatedMs = colMs;
    updatedAtWib = normalizeWibLabel(row.updated_at_wib);
  }

  // Fallback / enrichment: inspect timestamped tags inside notes if newer or updated_at_wib empty
  const notesText = safeText(row.notes, '');
  if (notesText && notesText !== '-') {
    NOTE_TAG_TS_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = NOTE_TAG_TS_RE.exec(notesText)) !== null) {
      const tag = m[1];
      const ymd = m[2];
      const hh = String(Number(m[3])).padStart(2, '0');
      const mm = m[4];
      const candLabel = `${ymd} ${hh}:${mm}`;
      const candMs = parseWibTimestamp(candLabel);
      if (candMs > updatedMs) {
        updatedMs = candMs;
        updatedAtWib = candLabel;
        if (!safeText(row.updated_by, '') || colMs < candMs) {
          if (m[5]) {
            updatedBy = m[5].trim();
          } else if (tag === 'OWNER_NOTE') {
            updatedBy = 'OWNER_WEB';
          } else if (m[6]) {
            updatedBy = m[6].trim();
          } else {
            updatedBy = tag;
          }
        }
      }
    }
  }

  return {
    updatedAtWib,
    updatedMs,
    updatedBy,
    createdAtWib,
    createdMs,
    hasDistinctUpdate: updatedMs > createdMs
  };
}
