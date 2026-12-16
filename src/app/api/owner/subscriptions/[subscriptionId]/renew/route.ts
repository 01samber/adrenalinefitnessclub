import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { setMembershipRenewal } from "@/server/services/subscription.service";
import { idSchema, validate } from "@/server/validations/common.validation";
import { renewSubscriptionSchema } from "@/server/validations/subscription.validation";

interface RouteContext {
  params: Promise<{ subscriptionId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const owner = await requireOwner();
    const { subscriptionId } = await context.params;
    validate(idSchema, subscriptionId);
    const body = validate(renewSubscriptionSchema, await request.json());
    const data = await setMembershipRenewal(subscriptionId, body.planId, owner.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
