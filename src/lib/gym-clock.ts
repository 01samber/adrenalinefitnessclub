const WEEKDAY_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export const GYM_TIMEZONE = "Asia/Beirut";

export interface GymParts {
  weekday: number;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function gymParts(now = new Date()): GymParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: GYM_TIMEZONE,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    weekday: WEEKDAY_TO_ISO[read("weekday")] ?? 1,
    year: Number(read("year")),
    month: Number(read("month")),
    day: Number(read("day")),
    hour: Number(read("hour")),
    minute: Number(read("minute")),
    second: Number(read("second")),
  };
}

export function addGymDays(year: number, month: number, day: number, days: number) {
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/** UTC instant for a calendar date and minute-of-day in Asia/Beirut. */
export function gymLocalToUtc(year: number, month: number, day: number, minutes: number) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  let utc = Date.UTC(year, month - 1, day, hour, minute, 0);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = gymParts(new Date(utc));
    const shown = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, 0);
    const wanted = Date.UTC(year, month - 1, day, hour, minute, 0);
    const delta = wanted - shown;
    if (delta === 0) break;
    utc += delta;
  }

  return new Date(utc);
}

export function nextWeeklyWindow(
  dayOfWeek: number,
  startMinutes: number,
  durationMinutes: number,
  now = new Date(),
) {
  const parts = gymParts(now);
  const delta = (dayOfWeek - parts.weekday + 7) % 7;
  const date = addGymDays(parts.year, parts.month, parts.day, delta);
  let startsAt = gymLocalToUtc(date.year, date.month, date.day, startMinutes);
  let endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

  if (delta === 0 && now.getTime() >= endsAt.getTime()) {
    const next = addGymDays(parts.year, parts.month, parts.day, 7);
    startsAt = gymLocalToUtc(next.year, next.month, next.day, startMinutes);
    endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);
  }

  const status = now.getTime() >= startsAt.getTime() && now.getTime() < endsAt.getTime() ? "now" : "upcoming";
  return { startsAt, endsAt, status } as const;
}

export function formatRemaining(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}
