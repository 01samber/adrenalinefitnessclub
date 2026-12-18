import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { listOwnerWeeklySchedule } from "@/server/services/schedule.service";

export async function GET() {
  try {
    await requireOwner();
    const items = await listOwnerWeeklySchedule();
    return successResponse({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
