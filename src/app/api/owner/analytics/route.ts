import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { getOwnerAnalytics } from "@/server/services/analytics.service";

export async function GET() {
  try {
    await requireOwner();
    const data = await getOwnerAnalytics();
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
