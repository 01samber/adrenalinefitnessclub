import { addGymDays, gymLocalToUtc, gymParts } from "@/lib/gym-clock";

export interface WeeklyOccurrenceInput {
  dayOfWeek: number;
  startMinutes: number;
  durationMinutes: number;
}

export interface WeeklyOccurrence {
  startsAt: Date;
  endsAt: Date;
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${month}-${day}`;
}

export function gymWeekRange(now = new Date()) {
  const parts = gymParts(now);
  const monday = addGymDays(parts.year, parts.month, parts.day, 1 - parts.weekday);
  const sunday = addGymDays(parts.year, parts.month, parts.day, 7 - parts.weekday);
  return {
    start: gymLocalToUtc(monday.year, monday.month, monday.day, 0),
    end: gymLocalToUtc(sunday.year, sunday.month, sunday.day, 23 * 60 + 59),
  };
}

export function gymMonthRange(now = new Date()) {
  const parts = gymParts(now);
  const lastDay = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
  return {
    start: gymLocalToUtc(parts.year, parts.month, 1, 0),
    end: gymLocalToUtc(parts.year, parts.month, lastDay, 23 * 60 + 59),
  };
}

export function listWeeklyOccurrences(
  sessions: WeeklyOccurrenceInput[],
  rangeStart: Date,
  rangeEnd: Date,
): WeeklyOccurrence[] {
  if (sessions.length === 0) return [];

  const start = gymParts(rangeStart);
  const end = gymParts(rangeEnd);
  const endKey = dateKey(end.year, end.month, end.day);
  const occurrences: WeeklyOccurrence[] = [];
  let cursor = { year: start.year, month: start.month, day: start.day };

  for (let step = 0; step < 40; step += 1) {
    const weekday = gymParts(
      gymLocalToUtc(cursor.year, cursor.month, cursor.day, 12 * 60),
    ).weekday;

    for (const session of sessions) {
      if (session.dayOfWeek !== weekday) continue;
      const startsAt = gymLocalToUtc(
        cursor.year,
        cursor.month,
        cursor.day,
        session.startMinutes,
      );
      const endsAt = new Date(
        startsAt.getTime() + session.durationMinutes * 60_000,
      );
      if (
        startsAt.getTime() >= rangeStart.getTime() &&
        startsAt.getTime() <= rangeEnd.getTime()
      ) {
        occurrences.push({ startsAt, endsAt });
      }
    }

    if (dateKey(cursor.year, cursor.month, cursor.day) === endKey) break;
    cursor = addGymDays(cursor.year, cursor.month, cursor.day, 1);
  }

  return occurrences;
}

export function countUpcomingWeeklySessions(
  sessions: WeeklyOccurrenceInput[],
  now = new Date(),
) {
  const week = gymWeekRange(now);
  return listWeeklyOccurrences(sessions, week.start, week.end).filter(
    (occurrence) => occurrence.endsAt.getTime() > now.getTime(),
  ).length;
}

export function countCompletedWeeklySessionsThisMonth(
  sessions: WeeklyOccurrenceInput[],
  now = new Date(),
) {
  const month = gymMonthRange(now);
  return listWeeklyOccurrences(sessions, month.start, month.end).filter(
    (occurrence) => occurrence.endsAt.getTime() <= now.getTime(),
  ).length;
}

export function countWeeklySessionsThisMonth(
  sessions: WeeklyOccurrenceInput[],
  now = new Date(),
) {
  const month = gymMonthRange(now);
  return listWeeklyOccurrences(sessions, month.start, month.end).length;
}
