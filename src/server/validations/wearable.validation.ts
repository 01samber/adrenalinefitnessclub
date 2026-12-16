import { WearableProvider } from "@prisma/client";
import { z } from "zod";
import { idSchema } from "@/server/validations/common.validation";
import { okokFigureFields } from "@/server/validations/okok.validation";

export const connectWatchSchema = z.object({
  provider: z.enum([WearableProvider.APPLE_HEALTH, WearableProvider.HEALTH_CONNECT]),
  deviceLabel: z.string().trim().max(80).optional(),
});

export const watchReadingSchema = z
  .object({
    recordedAt: z.string().datetime().optional(),
    source: z.enum([WearableProvider.APPLE_HEALTH, WearableProvider.HEALTH_CONNECT]),
    steps: z.coerce.number().int().min(0).max(200000).optional(),
    heartRateBpm: z.coerce.number().int().min(20).max(250).optional(),
    calories: z.coerce.number().min(0).max(20000).optional(),
    sleepHours: z.coerce.number().min(0).max(24).optional(),
  })
  .refine(
    (data) =>
      data.steps != null ||
      data.heartRateBpm != null ||
      data.calories != null ||
      data.sleepHours != null,
    { message: "Enter at least one watch reading" },
  );

const okokFields = {
  weightKg: z.coerce.number().positive().max(500).optional(),
  heightCmSnapshot: z.coerce.number().positive().max(300).optional(),
  bodyFatPercentage: z.coerce.number().min(0).max(100).optional(),
  musclePercentage: z.coerce.number().min(0).max(100).optional(),
  waterPercentage: z.coerce.number().min(0).max(100).optional(),
  visceralFatKg: z.coerce.number().min(0).max(100).optional(),
  boneMassKg: z.coerce.number().min(0).max(50).optional(),
  proteinPercentage: z.coerce.number().min(0).max(100).optional(),
  subcutaneousFatPercentage: z.coerce.number().min(0).max(100).optional(),
  skeletalMusclePercentage: z.coerce.number().min(0).max(100).optional(),
  basalMetabolicRate: z.coerce.number().int().positive().max(10000).optional(),
  metabolicAge: z.coerce.number().int().positive().max(120).optional(),
  ...okokFigureFields,
};

export const okokReadingSchema = z.object({
  ...okokFields,
  weightKg: z.coerce.number().positive().max(500),
});

export const manualProgressSchema = z.object({
  clientId: idSchema,
  measuredAt: z.string().datetime().optional(),
  ...okokFields,
  notes: z.string().trim().max(2000).optional(),
  coachAssessment: z.string().trim().max(2000).optional(),
});
