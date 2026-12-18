import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { listClientWeeklySchedule } from "@/server/services/schedule.service";

export async function GET() {
  try {
    const client = await requireClient();
    const items = await listClientWeeklySchedule(client.id);
    return successResponse({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
