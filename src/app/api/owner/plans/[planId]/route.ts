import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { updatePlanPrice } from "@/server/services/pricing.service";
import { validate, idSchema } from "@/server/validations/common.validation";
import { updatePlanPriceSchema } from "@/server/validations/pricing.validation";

interface RouteContext {
  params: Promise<{ planId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const owner = await requireOwner();
    const { planId } = await context.params;
    validate(idSchema, planId);
    const body = validate(updatePlanPriceSchema, await request.json());
    const data = await updatePlanPrice(planId, body, owner.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
