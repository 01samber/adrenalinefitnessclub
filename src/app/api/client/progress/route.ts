import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { getAthleteProgress, recordManualProgress } from "@/server/services/progress.service";
import { validate } from "@/server/validations/common.validation";
import { okokReadingSchema } from "@/server/validations/wearable.validation";

export async function GET() {
  try {
    const client = await requireClient();
    const data = await getAthleteProgress(client.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const client = await requireClient();
    const body = validate(okokReadingSchema, await request.json());
    const data = await recordManualProgress(client.id, body, client.id);
    return successResponse(data, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
