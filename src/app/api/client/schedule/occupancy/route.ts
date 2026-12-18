import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { slotOccupancy } from "@/server/services/schedule.service";
import { validate } from "@/server/validations/common.validation";
import { occupancyQuerySchema } from "@/server/validations/schedule.validation";

export async function GET(request: NextRequest) {
  try {
    await requireClient();
    const query = validate(
      occupancyQuerySchema,
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );
    const data = await slotOccupancy(query.dayOfWeek, query.startMinutes, {
      includeNames: false,
      excludeSessionId: query.excludeSessionId,
    });
    return successResponse({ count: data.count });
  } catch (error) {
    return handleApiError(error);
  }
}
