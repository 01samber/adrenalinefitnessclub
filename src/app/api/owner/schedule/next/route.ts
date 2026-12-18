import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { getNextAppointment } from "@/server/services/schedule.service";

export async function GET() {
  try {
    const owner = await requireOwner();
    const next = await getNextAppointment({ role: "OWNER", userId: owner.id });
    return successResponse(next);
  } catch (error) {
    return handleApiError(error);
  }
}
