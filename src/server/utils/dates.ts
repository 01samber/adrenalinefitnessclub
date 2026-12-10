export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

/** Calendar date at UTC midnight, ignoring the time of day. */
export function asUtcDateOnly(value: Date): Date {
  return new Date(
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()),
  );
}

/**
 * Today as a calendar date for the gym (Asia/Beirut), stored at UTC midnight
 * so it compares with @db.Date values.
 */
export function gymToday(now = new Date()): Date {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Beirut",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  return toDateOnly(formatted);
}

/**
 * Add calendar months and clamp the day to the target month.
 * 31 Jan + 1 month is 28 Feb, or 29 Feb in a leap year.
 */
export function addCalendarMonths(date: Date, months: number): Date {
  const base = asUtcDateOnly(date);
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth();
  const day = base.getUTCDate();
  const target = new Date(Date.UTC(year, month + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();

  return new Date(
    Date.UTC(
      target.getUTCFullYear(),
      target.getUTCMonth(),
      Math.min(day, lastDay),
    ),
  );
}

export function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function endOfMonth(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 23, 59, 59, 999),
  );
}

export function isValidDateRange(start: Date, end: Date): boolean {
  return start.getTime() < end.getTime();
}

export function toDateOnly(value: string | Date): Date {
  if (value instanceof Date) {
    return value;
  }

  return new Date(`${value}T00:00:00.000Z`);
}

/** Inclusive start and exclusive end for a YYYY-MM billing month (UTC date bounds). */
export function monthBoundsFromYYYYMM(yyyyMm: string): {
  start: Date;
  endExclusive: Date;
} {
  const [year, month] = yyyyMm.split("-").map(Number);
  const start = toDateOnly(`${yyyyMm}-01`);
  const endExclusive =
    month === 12
      ? toDateOnly(`${year + 1}-01-01`)
      : toDateOnly(`${year}-${String(month + 1).padStart(2, "0")}-01`);

  return { start, endExclusive };
}

export function currentMonthYYYYMM(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}
