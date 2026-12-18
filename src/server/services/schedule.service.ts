import { BookingStatus, UserStatus } from "@prisma/client";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/api-errors";
import { gymParts, nextWeeklyWindow } from "@/lib/gym-clock";
import { SESSION_TIMES, WEEK_DAYS, dayLabel, timeLabel } from "@/lib/weekly-schedule";
import prisma from "@/lib/prisma";
import { createAuditLog } from "@/server/services/audit-log.service";
import type { WeeklySlotInput } from "@/server/validations/schedule.validation";

function slotFilter(dayOfWeek: number, startMinutes: number, excludeSessionId?: string) {
  return {
    dayOfWeek,
    startMinutes,
    client: { status: UserStatus.ACTIVE },
    ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
  };
}

export async function slotOccupancy(
  dayOfWeek: number,
  startMinutes: number,
  options: { includeNames: boolean; excludeSessionId?: string },
) {
  const rows = await prisma.weeklySession.findMany({
    where: slotFilter(dayOfWeek, startMinutes, options.excludeSessionId),
    include: { client: { select: { id: true, fullName: true } } },
    orderBy: { client: { fullName: "asc" } },
  });

  return {
    dayOfWeek,
    startMinutes,
    count: rows.length,
    athletes: options.includeNames
      ? rows.map((row) => ({ id: row.client.id, fullName: row.client.fullName }))
      : undefined,
  };
}

export async function listOwnerWeeklySchedule() {
  const rows = await prisma.weeklySession.findMany({
    where: { client: { status: UserStatus.ACTIVE } },
    include: { client: { select: { id: true, fullName: true } } },
    orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }, { client: { fullName: "asc" } }],
  });

  const totals = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.dayOfWeek}:${row.startMinutes}`;
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }

  return rows.map((row) => {
    const total = totals.get(`${row.dayOfWeek}:${row.startMinutes}`) ?? 1;
    return {
      id: row.id,
      dayOfWeek: row.dayOfWeek,
      day: dayLabel(row.dayOfWeek),
      startMinutes: row.startMinutes,
      time: timeLabel(row.startMinutes),
      client: row.client,
      others: total - 1,
      total,
    };
  });
}

export async function listClientWeeklySchedule(clientId: string) {
  const rows = await prisma.weeklySession.findMany({
    where: { client: { status: UserStatus.ACTIVE } },
    select: { id: true, clientId: true, dayOfWeek: true, startMinutes: true },
  });

  const totals = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.dayOfWeek}:${row.startMinutes}`;
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }

  return rows
    .filter((row) => row.clientId === clientId)
    .sort((left, right) => left.dayOfWeek - right.dayOfWeek || left.startMinutes - right.startMinutes)
    .map((row) => ({
      id: row.id,
      dayOfWeek: row.dayOfWeek,
      day: dayLabel(row.dayOfWeek),
      startMinutes: row.startMinutes,
      time: timeLabel(row.startMinutes),
      others: (totals.get(`${row.dayOfWeek}:${row.startMinutes}`) ?? 1) - 1,
    }));
}

async function assertOwnSlotIsFree(
  clientId: string,
  dayOfWeek: number,
  startMinutes: number,
  excludeSessionId: string,
) {
  const clash = await prisma.weeklySession.findFirst({
    where: {
      clientId,
      dayOfWeek,
      startMinutes,
      id: { not: excludeSessionId },
    },
  });

  if (clash) {
    throw new ValidationError("This athlete already trains at that day and time.");
  }
}

export async function rescheduleWeeklySession(
  sessionId: string,
  input: WeeklySlotInput,
  actor: { userId: string; role: "OWNER" | "CLIENT" },
) {
  const session = await prisma.weeklySession.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new NotFoundError("Training time not found");
  }
  if (actor.role === "CLIENT" && session.clientId !== actor.userId) {
    throw new ForbiddenError("You can only change your own training time.");
  }

  await assertOwnSlotIsFree(session.clientId, input.dayOfWeek, input.startMinutes, session.id);

  const updated = await prisma.weeklySession.update({
    where: { id: session.id },
    data: { dayOfWeek: input.dayOfWeek, startMinutes: input.startMinutes },
  });

  await createAuditLog({
    actorUserId: actor.userId,
    action: "weekly_session.rescheduled",
    entityType: "WeeklySession",
    entityId: session.id,
    metadata: { dayOfWeek: input.dayOfWeek, startMinutes: input.startMinutes },
  });

  return {
    id: updated.id,
    dayOfWeek: updated.dayOfWeek,
    startMinutes: updated.startMinutes,
  };
}

export async function deleteWeeklySession(sessionId: string, actorUserId: string) {
  const session = await prisma.weeklySession.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new NotFoundError("Training time not found");
  }

  await prisma.weeklySession.delete({ where: { id: session.id } });
  await createAuditLog({
    actorUserId,
    action: "weekly_session.deleted",
    entityType: "WeeklySession",
    entityId: session.id,
    metadata: { clientId: session.clientId },
  });

  return { id: session.id };
}

interface NextAppointmentAthlete {
  id: string;
  fullName: string;
}

export interface NextAppointment {
  kind: "weekly" | "booking";
  status: "now" | "upcoming";
  startsAt: string;
  endsAt: string;
  remainingMs: number;
  dayLabel: string;
  timeLabel: string;
  count: number;
  mine: boolean;
  athletes?: NextAppointmentAthlete[];
}

interface AppointmentCandidate {
  kind: "weekly" | "booking";
  status: "now" | "upcoming";
  startsAt: Date;
  endsAt: Date;
  dayLabel: string;
  timeLabel: string;
  count: number;
  mine: boolean;
  athletes: NextAppointmentAthlete[];
}

function appointmentTimeLabel(startsAt: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Beirut",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(startsAt);
}

function appointmentDayLabel(startsAt: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Beirut",
    weekday: "long",
  }).format(startsAt);
}

export async function getNextAppointment(
  viewer: { role: "OWNER" | "CLIENT"; userId: string },
  now = new Date(),
): Promise<{ now: string; nextAppointment: NextAppointment | null }> {
  const weeklyRows = await prisma.weeklySession.findMany({
    where: {
      client: { status: UserStatus.ACTIVE },
      ...(viewer.role === "CLIENT" ? { clientId: viewer.userId } : {}),
    },
    include: { client: { select: { id: true, fullName: true } } },
    orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }, { client: { fullName: "asc" } }],
  });

  const grouped = new Map<string, typeof weeklyRows>();
  for (const row of weeklyRows) {
    const key = `${row.dayOfWeek}:${row.startMinutes}`;
    const people = grouped.get(key) ?? [];
    people.push(row);
    grouped.set(key, people);
  }

  const candidates: AppointmentCandidate[] = [];

  for (const people of grouped.values()) {
    const first = people[0];
    if (!first) continue;
    const duration = Math.max(...people.map((person) => person.durationMinutes || 60));
    const window = nextWeeklyWindow(first.dayOfWeek, first.startMinutes, duration, now);
    candidates.push({
      kind: "weekly",
      status: window.status,
      startsAt: window.startsAt,
      endsAt: window.endsAt,
      dayLabel: dayLabel(first.dayOfWeek),
      timeLabel: timeLabel(first.startMinutes),
      count: people.length,
      mine: people.some((person) => person.clientId === viewer.userId),
      athletes: people.map((person) => ({ id: person.client.id, fullName: person.client.fullName })),
    });
  }

  const bookings = await prisma.booking.findMany({
    where: {
      status: BookingStatus.APPROVED,
      endTime: { gt: now },
      client: { status: UserStatus.ACTIVE },
      ...(viewer.role === "CLIENT" ? { clientId: viewer.userId } : {}),
    },
    include: { client: { select: { id: true, fullName: true } } },
    orderBy: { startTime: "asc" },
  });

  for (const booking of bookings) {
    const status = now.getTime() >= booking.startTime.getTime() ? "now" : "upcoming";
    candidates.push({
      kind: "booking",
      status,
      startsAt: booking.startTime,
      endsAt: booking.endTime,
      dayLabel: appointmentDayLabel(booking.startTime),
      timeLabel: appointmentTimeLabel(booking.startTime),
      count: 1,
      mine: booking.clientId === viewer.userId,
      athletes: [{ id: booking.client.id, fullName: booking.client.fullName }],
    });
  }

  candidates.sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime());
  const next = candidates.find((candidate) => candidate.endsAt.getTime() > now.getTime()) ?? null;

  if (!next) {
    return { now: now.toISOString(), nextAppointment: null };
  }

  const remainingMs =
    next.status === "now"
      ? Math.max(0, next.endsAt.getTime() - now.getTime())
      : Math.max(0, next.startsAt.getTime() - now.getTime());

  return {
    now: now.toISOString(),
    nextAppointment: {
      kind: next.kind,
      status: next.status,
      startsAt: next.startsAt.toISOString(),
      endsAt: next.endsAt.toISOString(),
      remainingMs,
      dayLabel: next.dayLabel,
      timeLabel: next.timeLabel,
      count: next.count,
      mine: next.mine,
      athletes: viewer.role === "OWNER" ? next.athletes : undefined,
    },
  };
}

export async function listScheduleBoard(viewer: { role: "OWNER" | "CLIENT"; userId: string }) {
  const rows = await prisma.weeklySession.findMany({
    where: { client: { status: UserStatus.ACTIVE } },
    include: { client: { select: { id: true, fullName: true } } },
    orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }, { client: { fullName: "asc" } }],
  });

  const grouped = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = `${row.dayOfWeek}:${row.startMinutes}`;
    const people = grouped.get(key) ?? [];
    people.push(row);
    grouped.set(key, people);
  }

  const slots = WEEK_DAYS.flatMap((day) =>
    SESSION_TIMES.map((time) => {
      const people = grouped.get(`${day.value}:${time.value}`) ?? [];
      const mine = people.find((person) => person.clientId === viewer.userId);
      return {
        dayOfWeek: day.value,
        startMinutes: time.value,
        count: people.length,
        mine: Boolean(mine),
        sessionId: mine?.id ?? null,
        athletes:
          viewer.role === "OWNER"
            ? people.map((person) => ({
                id: person.client.id,
                fullName: person.client.fullName,
                sessionId: person.id,
              }))
            : undefined,
      };
    }),
  );

  const now = new Date();
  const next = await getNextAppointment(viewer, now);

  return {
    timezone: "Asia/Beirut",
    updatedAt: now.toISOString(),
    today: new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Beirut",
      weekday: "short",
    }).format(now),
    todayDayOfWeek: gymParts(now).weekday,
    days: WEEK_DAYS.map((day) => ({ value: day.value, label: day.label })),
    times: SESSION_TIMES.map((time) => ({ value: time.value, label: time.label })),
    slots,
    nextAppointment: next.nextAppointment,
  };
}
