import { UserRole } from "@prisma/client";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import prisma from "@/lib/prisma";
import { createMeasurement } from "@/server/services/measurement.service";
import { membershipQuoteForClient, getClientDiscount } from "@/server/services/pricing.service";
import { getAppleWatchProcedure } from "@/server/services/procedure.service";
import { listClientWearables, recordWatchReading } from "@/server/services/wearable.service";

export async function listProgressAthletes() {
  const clients = await prisma.user.findMany({
    where: { role: UserRole.CLIENT },
    select: { id: true, fullName: true, email: true },
    orderBy: { fullName: "asc" },
  });

  return { athletes: clients };
}

export async function getAthleteProgress(clientId: string) {
  const client = await prisma.user.findFirst({
    where: { id: clientId, role: UserRole.CLIENT },
    select: {
      id: true,
      fullName: true,
      email: true,
      clientProfile: { select: { heightCm: true } },
    },
  });

  if (!client) {
    throw new NotFoundError("Client not found");
  }

  const [measurements, wearables, membership, discount, appleWatchProcedure] = await Promise.all([
    prisma.bodyMeasurement.findMany({
      where: { clientId },
      orderBy: { measuredAt: "desc" },
      take: 12,
    }),
    listClientWearables(clientId),
    membershipQuoteForClient(clientId),
    getClientDiscount(clientId),
    getAppleWatchProcedure(),
  ]);

  return {
    athlete: {
      id: client.id,
      fullName: client.fullName,
      email: client.email,
      heightCm: client.clientProfile?.heightCm?.toString() ?? null,
    },
    measurements,
    wearables,
    membership,
    discount: discount.discount,
    appleWatchProcedure,
  };
}

export async function recordManualProgress(
  clientId: string,
  input: {
    measuredAt?: string;
    weightKg?: number;
    heightCmSnapshot?: number;
    bodyFatPercentage?: number;
    notes?: string;
    coachAssessment?: string;
    steps?: number;
    heartRateBpm?: number;
    calories?: number;
    sleepHours?: number;
  },
  actorUserId: string,
) {
  const client = await prisma.user.findFirst({
    where: { id: clientId, role: UserRole.CLIENT },
    include: { clientProfile: true },
  });

  if (!client) {
    throw new NotFoundError("Client not found");
  }

  const hasBody = input.weightKg != null;
  const hasWatch =
    input.steps != null ||
    input.heartRateBpm != null ||
    input.calories != null ||
    input.sleepHours != null;

  if ((input.notes?.trim() || input.coachAssessment?.trim()) && !hasBody) {
    throw new ValidationError("Weight is required to save a progress note");
  }

  if (!hasBody && !hasWatch) {
    throw new ValidationError("Enter a body measurement or a daily total");
  }

  let measurement = null;

  if (hasBody) {
    const height =
      input.heightCmSnapshot ??
      (client.clientProfile?.heightCm ? Number(client.clientProfile.heightCm) : null);

    if (!height) {
      throw new ValidationError("Height is required the first time weight is recorded");
    }

    measurement = await createMeasurement(
      {
        clientId,
        measuredAt: input.measuredAt ?? new Date().toISOString(),
        weightKg: input.weightKg!,
        heightCmSnapshot: height,
        bodyFatPercentage: input.bodyFatPercentage ?? null,
        notes: input.notes ?? null,
        coachAssessment: input.coachAssessment ?? null,
      },
      actorUserId,
    );
  }

  const readings = hasWatch
    ? await recordWatchReading(
        clientId,
        {
          recordedAt: input.measuredAt,
          steps: input.steps,
          heartRateBpm: input.heartRateBpm,
          calories: input.calories,
          sleepHours: input.sleepHours,
        },
        actorUserId,
      )
    : null;

  return { measurement, readings };
}
