import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { getPtSessionOffer, savePtSessionOffer } from "@/server/services/pt-session.service";
import { validate } from "@/server/validations/common.validation";
import { z } from "zod";

const saveSchema = z.object({
  price: z.coerce.number().positive().max(100000),
  currency: z.string().trim().length(3).optional(),
  name: z.string().trim().min(1).max(80).optional(),
});

export async function GET() {
  try {
    await requireOwner();
    const data = await getPtSessionOffer();
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const owner = await requireOwner();
    const body = validate(saveSchema, await request.json());
    const data = await savePtSessionOffer(body, owner.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
