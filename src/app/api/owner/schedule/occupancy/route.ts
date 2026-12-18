import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { slotOccupancy } from "@/server/services/schedule.service";
import { validate } from "@/server/validations/common.validation";
import { occupancyQuerySchema } from "@/server/validations/schedule.validation";

export async function GET(request: NextRequest) {
  try {
    await requireOwner();
    const query = validate(
      occupancyQuerySchema,
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );
    const data = await slotOccupancy(query.dayOfWeek, query.startMinutes, {
      includeNames: true,
      excludeSessionId: query.excludeSessionId,
    });
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
