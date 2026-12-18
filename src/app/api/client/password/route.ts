import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { setClientPassword } from "@/server/services/client-access.service";
import { validate } from "@/server/validations/common.validation";
import { setPasswordSchema } from "@/server/validations/auth.validation";

export async function POST(request: NextRequest) {
  try {
    const client = await requireClient({ allowPasswordSetup: true });
    const body = validate(setPasswordSchema, await request.json());
    await setClientPassword(client.id, body.password);
    return successResponse({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
