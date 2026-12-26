export const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

/** Parse a plain YYYY-MM-DD date as UTC midnight. */
export function ms(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Format a UTC timestamp as YYYY-MM-DD. */
export function iso(t: number): string {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(isoDate: string, days: number): string {
  return iso(ms(isoDate) + days * DAY_MS);
}

export function dayDiff(a: string, b: string): number {
  return Math.round((ms(a) - ms(b)) / DAY_MS);
}

export function daysInclusive(start: string, end: string): number {
  return Math.max(1, dayDiff(end, start) + 1);
}

export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function quarterOf(isoDate: string): 1 | 2 | 3 | 4 {
  const month = Number(isoDate.slice(5, 7));
  return Math.min(4, Math.max(1, Math.ceil(month / 3))) as 1 | 2 | 3 | 4;
}

export function quarterRange(year: number, q: 1 | 2 | 3 | 4): { start: string; end: string } {
  const startMonth = (q - 1) * 3;
  const start = `${year}-${pad(startMonth + 1)}-01`;
  const end = iso(Date.UTC(year, startMonth + 3, 0));
  return { start, end };
}

export function monthNames(): string[] {
  return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
}

export function weekday(isoDate: string): number {
  return new Date(ms(isoDate)).getUTCDay();
}

/** Day-month-year, e.g. 12-Jan-27. */
export function formatShort(isoDate: string): string {
  const d = new Date(ms(isoDate));
  const year = String(d.getUTCFullYear()).slice(-2);
  return `${pad(d.getUTCDate())}-${monthNames()[d.getUTCMonth()]}-${year}`;
}

/** Day-month without the year, e.g. 12-Jan. */
export function formatDayMonth(isoDate: string): string {
  const d = new Date(ms(isoDate));
  return `${pad(d.getUTCDate())}-${monthNames()[d.getUTCMonth()]}`;
}

export function formatRange(start: string, end: string): string {
  if (start === end) return formatShort(start);
  return `${formatShort(start)} – ${formatShort(end)}`;
}

/** Every month boundary in a year, including the end of the year. */
export function monthBoundaries(year: number): { start: string; end: string; label: string; index: number }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const start = iso(Date.UTC(year, i, 1));
    const end = iso(Date.UTC(year, i + 1, 0));
    return { start, end, label: monthNames()[i], index: i };
  });
}
