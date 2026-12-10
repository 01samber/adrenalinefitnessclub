import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { getAthleteProgress, listProgressAthletes, recordManualProgress } from "@/server/services/progress.service";
import { validate, idSchema } from "@/server/validations/common.validation";
import { manualProgressSchema } from "@/server/validations/wearable.validation";

export async function GET(request: NextRequest) {
  try {
    await requireOwner();
    const clientId = request.nextUrl.searchParams.get("clientId");

    if (!clientId) {
      const data = await listProgressAthletes();
      return successResponse(data);
    }

    validate(idSchema, clientId);
    const data = await getAthleteProgress(clientId);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const owner = await requireOwner();
    const body = validate(manualProgressSchema, await request.json());
    const { clientId, ...input } = body;
    const data = await recordManualProgress(clientId, input, owner.id);
    return successResponse(data, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
