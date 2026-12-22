import type { NextRequest } from "next/server";
import { TooManyRequestsError } from "@/lib/api-errors";
import { handleApiError, successResponse } from "@/lib/api-response";
import { consumeRateLimit, requestIp } from "@/lib/rate-limit";
import { verifyClientEmail } from "@/server/services/client-access.service";
import { validate } from "@/server/validations/common.validation";
import { verifyEmailSchema } from "@/server/validations/auth.validation";

export async function POST(request: NextRequest) {
  try {
    const limit = consumeRateLimit(`verify-email:${requestIp(request.headers)}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      throw new TooManyRequestsError();
    }

    const body = validate(verifyEmailSchema, await request.json());
    const data = await verifyClientEmail(body.token);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
