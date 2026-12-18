import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { listScheduleBoard } from "@/server/services/schedule.service";

export async function GET() {
  try {
    const owner = await requireOwner();
    const board = await listScheduleBoard({ role: "OWNER", userId: owner.id });
    return successResponse(board);
  } catch (error) {
    return handleApiError(error);
  }
}
