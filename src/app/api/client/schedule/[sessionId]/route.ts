import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { rescheduleWeeklySession } from "@/server/services/schedule.service";
import { idSchema, validate } from "@/server/validations/common.validation";
import { weeklySlotSchema } from "@/server/validations/schedule.validation";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const client = await requireClient();
    const { sessionId } = await context.params;
    validate(idSchema, sessionId);
    const body = validate(weeklySlotSchema, await request.json());
    const data = await rescheduleWeeklySession(sessionId, body, {
      userId: client.id,
      role: "CLIENT",
    });
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
