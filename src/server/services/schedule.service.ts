import { UserStatus } from "@prisma/client";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/api-errors";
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

  return {
    timezone: "Asia/Beirut",
    updatedAt: new Date().toISOString(),
    today: new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Beirut",
      weekday: "short",
    }).format(new Date()),
    days: WEEK_DAYS.map((day) => ({ value: day.value, label: day.label })),
    times: SESSION_TIMES.map((time) => ({ value: time.value, label: time.label })),
    slots,
  };
}
