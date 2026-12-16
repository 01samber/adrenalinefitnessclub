import { z } from "zod";

const rating = z.string().trim().max(40).nullable().optional();

export const okokRatingsSchema = z
  .object({
    weight: rating,
    bmi: rating,
    fat: rating,
    bodyFatWeight: rating,
    skeletalMusclePercentage: rating,
    skeletalMuscleWeight: rating,
    musclePercentage: rating,
    muscleWeight: rating,
    waterPercentage: rating,
    waterWeight: rating,
    visceralFat: rating,
    metabolism: rating,
  })
  .partial();

export const okokFigureFields = {
  bmi: z.coerce.number().positive().max(80).optional(),
  bodyFatKg: z.coerce.number().positive().max(500).optional(),
  skeletalMuscleKg: z.coerce.number().positive().max(500).optional(),
  muscleKg: z.coerce.number().positive().max(500).optional(),
  waterKg: z.coerce.number().positive().max(500).optional(),
  okokRatings: okokRatingsSchema.optional(),
};
