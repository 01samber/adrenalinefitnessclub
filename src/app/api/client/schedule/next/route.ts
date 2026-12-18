import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { getNextAppointment } from "@/server/services/schedule.service";

export async function GET() {
  try {
    const client = await requireClient();
    const next = await getNextAppointment({ role: "CLIENT", userId: client.id });
    return successResponse(next);
  } catch (error) {
    return handleApiError(error);
  }
}
