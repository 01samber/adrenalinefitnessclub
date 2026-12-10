import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { getAthleteProgress } from "@/server/services/progress.service";

export async function GET() {
  try {
    const client = await requireClient();
    const data = await getAthleteProgress(client.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
