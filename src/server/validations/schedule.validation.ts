import { z } from "zod";
import { idSchema } from "@/server/validations/common.validation";

export const weeklySlotSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(1).max(7),
  startMinutes: z.coerce
    .number()
    .int()
    .min(6 * 60)
    .max(21 * 60)
    .refine((value) => value % 60 === 0, "Choose an hour between 06:00 and 21:00"),
});

export const occupancyQuerySchema = weeklySlotSchema.extend({
  excludeSessionId: idSchema.optional(),
});

export const addWeeklySessionSchema = weeklySlotSchema.extend({
  clientId: idSchema,
});

export const slotQuerySchema = weeklySlotSchema;

export const slotActionSchema = z.discriminatedUnion("action", [
  weeklySlotSchema.extend({
    action: z.literal("add"),
    clientId: idSchema,
  }),
  weeklySlotSchema.extend({
    action: z.literal("reschedule"),
    sessionId: idSchema,
  }),
  z.object({
    action: z.literal("cancel"),
    sessionId: idSchema,
  }),
]);

export type WeeklySlotInput = z.infer<typeof weeklySlotSchema>;
export type AddWeeklySessionInput = z.infer<typeof addWeeklySessionSchema>;
export type SlotActionInput = z.infer<typeof slotActionSchema>;
