import { UserRole } from "@prisma/client";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import prisma from "@/lib/prisma";
import { createMeasurement } from "@/server/services/measurement.service";
import { membershipQuoteForClient, getClientDiscount } from "@/server/services/pricing.service";
import { getAppleWatchProcedure } from "@/server/services/procedure.service";
import { listClientWearables } from "@/server/services/wearable.service";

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
    musclePercentage?: number;
    waterPercentage?: number;
    visceralFatKg?: number;
    boneMassKg?: number;
    proteinPercentage?: number;
    subcutaneousFatPercentage?: number;
    skeletalMusclePercentage?: number;
    skeletalMuscleKg?: number;
    bmi?: number;
    bodyFatKg?: number;
    muscleKg?: number;
    waterKg?: number;
    okokRatings?: Record<string, string | null | undefined>;
    basalMetabolicRate?: number;
    metabolicAge?: number;
    notes?: string;
    coachAssessment?: string;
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

  if (input.weightKg == null) {
    throw new ValidationError("Weight from the OKOK reading is required");
  }

  const height =
    input.heightCmSnapshot ??
    (client.clientProfile?.heightCm ? Number(client.clientProfile.heightCm) : null);

  if (!height) {
    throw new ValidationError("Height is required the first time weight is recorded");
  }

  const measurement = await createMeasurement(
    {
      clientId,
      measuredAt: input.measuredAt ?? new Date().toISOString(),
      weightKg: input.weightKg,
      heightCmSnapshot: height,
      bodyFatPercentage: input.bodyFatPercentage ?? null,
      musclePercentage: input.musclePercentage ?? null,
      waterPercentage: input.waterPercentage ?? null,
      visceralFatKg: input.visceralFatKg ?? null,
      boneMassKg: input.boneMassKg ?? null,
      proteinPercentage: input.proteinPercentage ?? null,
      subcutaneousFatPercentage: input.subcutaneousFatPercentage ?? null,
      skeletalMusclePercentage: input.skeletalMusclePercentage ?? null,
      skeletalMuscleKg: input.skeletalMuscleKg ?? null,
      bmi: input.bmi ?? null,
      bodyFatKg: input.bodyFatKg ?? null,
      muscleKg: input.muscleKg ?? null,
      waterKg: input.waterKg ?? null,
      okokRatings: input.okokRatings ?? null,
      basalMetabolicRate: input.basalMetabolicRate ?? null,
      metabolicAge: input.metabolicAge ?? null,
      notes: input.notes ?? null,
      coachAssessment: input.coachAssessment ?? null,
    },
    actorUserId,
  );

  return { measurement };
}
