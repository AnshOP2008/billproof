/** Calendar dates as ISO strings ("2026-03-07"), handled in UTC so time zones never shift a day. */

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function toUtcMs(isoDate: string): number {
  return Date.parse(`${isoDate}T00:00:00Z`);
}

export function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  return Math.round((toUtcMs(toIsoDate) - toUtcMs(fromIsoDate)) / MS_PER_DAY);
}

/** Monday of the ISO week that contains the date, e.g. "2026-03-09" for Sunday 15 March. */
export function weekStart(isoDate: string): string {
  const date = new Date(toUtcMs(isoDate));
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return new Date(date.getTime() - daysSinceMonday * MS_PER_DAY).toISOString().slice(0, 10);
}

/** The calendar date on this device, not in UTC: a receipt from 1 a.m. in India is not yesterday. */
export function localIsoDate(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
