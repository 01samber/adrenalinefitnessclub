import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { listScheduleBoard } from "@/server/services/schedule.service";

export async function GET() {
  try {
    const client = await requireClient();
    const board = await listScheduleBoard({ role: "CLIENT", userId: client.id });
    return successResponse(board);
  } catch (error) {
    return handleApiError(error);
  }
}
