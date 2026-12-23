import {
  BookingStatus,
  SubscriptionStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/api-errors";
import { gymParts, nextWeeklyWindow } from "@/lib/gym-clock";
import { SESSION_TIMES, WEEK_DAYS, dayLabel, timeLabel } from "@/lib/weekly-schedule";
import prisma from "@/lib/prisma";
import { createAuditLog } from "@/server/services/audit-log.service";
import { createTtlCache } from "@/lib/ttl-cache";
import type {
  AddWeeklySessionInput,
  SlotActionInput,
  WeeklySlotInput,
} from "@/server/validations/schedule.validation";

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
  const [rows, totals] = await Promise.all([
    prisma.weeklySession.findMany({
      where: { clientId },
      select: { id: true, dayOfWeek: true, startMinutes: true },
      orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }],
    }),
    prisma.weeklySession.groupBy({
      by: ["dayOfWeek", "startMinutes"],
      where: { client: { status: UserStatus.ACTIVE } },
      _count: { _all: true },
    }),
  ]);

  const counts = new Map(
    totals.map((row) => [`${row.dayOfWeek}:${row.startMinutes}`, row._count._all]),
  );

  return rows.map((row) => ({
    id: row.id,
    dayOfWeek: row.dayOfWeek,
    day: dayLabel(row.dayOfWeek),
    startMinutes: row.startMinutes,
    time: timeLabel(row.startMinutes),
    others: (counts.get(`${row.dayOfWeek}:${row.startMinutes}`) ?? 1) - 1,
  }));
}

async function assertOwnSlotIsFree(
  clientId: string,
  dayOfWeek: number,
  startMinutes: number,
  excludeSessionId?: string,
) {
  const clash = await prisma.weeklySession.findFirst({
    where: {
      clientId,
      dayOfWeek,
      startMinutes,
      ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
    },
  });

  if (clash) {
    throw new ValidationError("This athlete already trains at that day and time.");
  }
}

async function weeklyAllowance(clientId: string) {
  const subscription = await prisma.subscription.findFirst({
    where: { clientId, status: SubscriptionStatus.ACTIVE },
    include: { plan: { select: { sessionsPerWeek: true, name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return subscription?.plan ?? null;
}

export async function listSchedulableClients() {
  const clients = await prisma.user.findMany({
    where: { role: UserRole.CLIENT, status: UserStatus.ACTIVE },
    select: {
      id: true,
      fullName: true,
      weeklySessions: { select: { id: true } },
      subscriptions: {
        where: { status: SubscriptionStatus.ACTIVE },
        select: { plan: { select: { sessionsPerWeek: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { fullName: "asc" },
  });

  return clients.map((client) => {
    const plan = client.subscriptions[0]?.plan ?? null;
    const booked = client.weeklySessions.length;
    const sessionsPerWeek = plan?.sessionsPerWeek ?? 0;
    return {
      id: client.id,
      fullName: client.fullName,
      planName: plan?.name ?? null,
      sessionsPerWeek,
      booked,
      remaining: Math.max(0, sessionsPerWeek - booked),
    };
  });
}

export async function getOwnerScheduleSlot(dayOfWeek: number, startMinutes: number) {
  const occupancy = await slotOccupancy(dayOfWeek, startMinutes, { includeNames: true });
  const rows = await prisma.weeklySession.findMany({
    where: slotFilter(dayOfWeek, startMinutes),
    include: { client: { select: { id: true, fullName: true } } },
    orderBy: { client: { fullName: "asc" } },
  });
  const roster = await listSchedulableClients();
  const bookedIds = new Set(rows.map((row) => row.clientId));

  return {
    dayOfWeek,
    day: dayLabel(dayOfWeek),
    startMinutes,
    time: timeLabel(startMinutes),
    count: occupancy.count,
    athletes: rows.map((row) => {
      const client = roster.find((item) => item.id === row.client.id);
      return {
        id: row.client.id,
        fullName: row.client.fullName,
        sessionId: row.id,
        booked: client?.booked ?? 0,
        sessionsPerWeek: client?.sessionsPerWeek ?? 0,
      };
    }),
    available: roster.filter((client) => client.remaining > 0 && !bookedIds.has(client.id)),
  };
}

export async function applyOwnerSlotAction(input: SlotActionInput, actorUserId: string) {
  if (input.action === "add") {
    const created = await addWeeklySession(
      {
        clientId: input.clientId,
        dayOfWeek: input.dayOfWeek,
        startMinutes: input.startMinutes,
      },
      actorUserId,
    );
    const slot = await getOwnerScheduleSlot(input.dayOfWeek, input.startMinutes);
    return { action: input.action, session: created, slot };
  }

  if (input.action === "reschedule") {
    const moved = await rescheduleWeeklySession(
      input.sessionId,
      { dayOfWeek: input.dayOfWeek, startMinutes: input.startMinutes },
      { userId: actorUserId, role: "OWNER" },
    );
    const slot = await getOwnerScheduleSlot(moved.dayOfWeek, moved.startMinutes);
    return { action: input.action, session: moved, slot };
  }

  const session = await prisma.weeklySession.findUnique({ where: { id: input.sessionId } });
  if (!session) {
    throw new NotFoundError("Training time not found");
  }
  const cancelled = await deleteWeeklySession(input.sessionId, actorUserId);
  const slot = await getOwnerScheduleSlot(session.dayOfWeek, session.startMinutes);
  return { action: input.action, session: cancelled, slot };
}

export async function addWeeklySession(input: AddWeeklySessionInput, actorUserId: string) {
  const client = await prisma.user.findFirst({
    where: { id: input.clientId, role: UserRole.CLIENT },
    select: { id: true, status: true, fullName: true },
  });

  if (!client) {
    throw new NotFoundError("Athlete not found");
  }
  if (client.status !== UserStatus.ACTIVE) {
    throw new ValidationError("Only an active athlete can be added to the schedule.");
  }

  const plan = await weeklyAllowance(client.id);
  if (!plan) {
    throw new ValidationError("This athlete needs an active membership before a weekly time can be added.");
  }

  const booked = await prisma.weeklySession.count({ where: { clientId: client.id } });
  if (booked >= plan.sessionsPerWeek) {
    throw new ValidationError(
      `${client.fullName} already has ${plan.sessionsPerWeek} weekly times. Reschedule one of those times instead of adding another day.`,
    );
  }

  await assertOwnSlotIsFree(client.id, input.dayOfWeek, input.startMinutes);

  try {
    const created = await prisma.weeklySession.create({
      data: {
        clientId: client.id,
        dayOfWeek: input.dayOfWeek,
        startMinutes: input.startMinutes,
        durationMinutes: 60,
      },
    });

    await createAuditLog({
      actorUserId,
      action: "weekly_session.created",
      entityType: "WeeklySession",
      entityId: created.id,
      metadata: {
        clientId: client.id,
        dayOfWeek: input.dayOfWeek,
        startMinutes: input.startMinutes,
      },
    });

    return {
      id: created.id,
      clientId: created.clientId,
      dayOfWeek: created.dayOfWeek,
      startMinutes: created.startMinutes,
      booked: booked + 1,
      sessionsPerWeek: plan.sessionsPerWeek,
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new ConflictError("This athlete already trains at that day and time.");
    }
    throw error;
  } finally {
    clearScheduleBoardCache();
  }
}

export async function rescheduleWeeklySession(
  sessionId: string,
  input: WeeklySlotInput,
  actor: { userId: string; role: "OWNER" | "CLIENT" },
) {
  if (actor.role !== "OWNER") {
    throw new ForbiddenError("Only the coach can reschedule a training time.");
  }

  const session = await prisma.weeklySession.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new NotFoundError("Training time not found");
  }

  await assertOwnSlotIsFree(session.clientId, input.dayOfWeek, input.startMinutes, session.id);

  const before = await prisma.weeklySession.count({ where: { clientId: session.clientId } });
  const updated = await prisma.weeklySession.update({
    where: { id: session.id },
    data: { dayOfWeek: input.dayOfWeek, startMinutes: input.startMinutes },
  });
  const after = await prisma.weeklySession.count({ where: { clientId: session.clientId } });
  if (after !== before) {
    throw new ValidationError("Rescheduling must keep the same number of weekly times.");
  }

  clearScheduleBoardCache();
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
  clearScheduleBoardCache();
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

const nextAppointmentCache = createTtlCache<{
  now: string;
  nextAppointment: NextAppointment | null;
}>(5_000);

export async function getNextAppointment(
  viewer: { role: "OWNER" | "CLIENT"; userId: string },
  now = new Date(),
  preloadedWeeklyRows?: Array<{
    id: string;
    clientId: string;
    dayOfWeek: number;
    startMinutes: number;
    durationMinutes: number;
    client: { id: string; fullName: string };
  }>,
): Promise<{ now: string; nextAppointment: NextAppointment | null }> {
  if (!preloadedWeeklyRows) {
    return nextAppointmentCache.getOrLoad(`${viewer.role}:${viewer.userId}`, () =>
      loadNextAppointment(viewer, now),
    );
  }

  return loadNextAppointment(viewer, now, preloadedWeeklyRows);
}

async function loadNextAppointment(
  viewer: { role: "OWNER" | "CLIENT"; userId: string },
  now = new Date(),
  preloadedWeeklyRows?: Array<{
    id: string;
    clientId: string;
    dayOfWeek: number;
    startMinutes: number;
    durationMinutes: number;
    client: { id: string; fullName: string };
  }>,
): Promise<{ now: string; nextAppointment: NextAppointment | null }> {
  const loadedRows =
    preloadedWeeklyRows ??
    (await prisma.weeklySession.findMany({
      where: {
        client: { status: UserStatus.ACTIVE },
        ...(viewer.role === "CLIENT" ? { clientId: viewer.userId } : {}),
      },
      include: { client: { select: { id: true, fullName: true } } },
      orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }, { client: { fullName: "asc" } }],
    }));
  const weeklyRows =
    viewer.role === "CLIENT"
      ? loadedRows.filter((row) => row.clientId === viewer.userId)
      : loadedRows;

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

const BOARD_CACHE_MS = 5_000;
const boardCache = new Map<string, { at: number; data: Awaited<ReturnType<typeof buildScheduleBoard>> }>();
const boardInFlight = new Map<string, Promise<Awaited<ReturnType<typeof buildScheduleBoard>>>>();

export function clearScheduleBoardCache() {
  boardCache.clear();
  boardInFlight.clear();
  nextAppointmentCache.clear();
}

export async function listScheduleBoard(viewer: { role: "OWNER" | "CLIENT"; userId: string }) {
  const key = `${viewer.role}:${viewer.userId}`;
  const cached = boardCache.get(key);
  if (cached && Date.now() - cached.at < BOARD_CACHE_MS) {
    return cached.data;
  }

  const pending = boardInFlight.get(key);
  if (pending) {
    return pending;
  }

  const request = buildScheduleBoard(viewer)
    .then((data) => {
      boardCache.set(key, { at: Date.now(), data });
      return data;
    })
    .finally(() => {
      boardInFlight.delete(key);
    });

  boardInFlight.set(key, request);
  return request;
}

async function buildScheduleBoard(viewer: { role: "OWNER" | "CLIENT"; userId: string }) {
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
  const next = await getNextAppointment(viewer, now, rows);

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
