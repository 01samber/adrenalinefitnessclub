import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import {
  deleteWeeklySession,
  rescheduleWeeklySession,
} from "@/server/services/schedule.service";
import { idSchema, validate } from "@/server/validations/common.validation";
import { weeklySlotSchema } from "@/server/validations/schedule.validation";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const owner = await requireOwner();
    const { sessionId } = await context.params;
    validate(idSchema, sessionId);
    const body = validate(weeklySlotSchema, await request.json());
    const data = await rescheduleWeeklySession(sessionId, body, {
      userId: owner.id,
      role: "OWNER",
    });
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const owner = await requireOwner();
    const { sessionId } = await context.params;
    validate(idSchema, sessionId);
    const data = await deleteWeeklySession(sessionId, owner.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
