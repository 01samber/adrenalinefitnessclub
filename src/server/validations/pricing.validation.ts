import { DiscountType } from "@prisma/client";
import { z } from "zod";

export const updatePlanPriceSchema = z.object({
  monthlyPrice: z.coerce.number().positive().max(100000),
  currency: z.string().trim().length(3).optional(),
});

export const setClientDiscountSchema = z.object({
  discountType: z.nativeEnum(DiscountType),
  value: z.coerce.number().positive().max(100000),
  note: z.string().trim().max(300).optional(),
});
