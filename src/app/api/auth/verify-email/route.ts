import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { verifyClientEmail } from "@/server/services/client-access.service";
import { validate } from "@/server/validations/common.validation";
import { verifyEmailSchema } from "@/server/validations/auth.validation";

export async function POST(request: NextRequest) {
  try {
    const body = validate(verifyEmailSchema, await request.json());
    const data = await verifyClientEmail(body.token);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
