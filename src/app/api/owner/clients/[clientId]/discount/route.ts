import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import {
  clearClientDiscount,
  getClientDiscount,
  setClientDiscount,
} from "@/server/services/pricing.service";
import { validate, idSchema } from "@/server/validations/common.validation";
import { setClientDiscountSchema } from "@/server/validations/pricing.validation";

interface RouteContext {
  params: Promise<{ clientId: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    await requireOwner();
    const { clientId } = await context.params;
    validate(idSchema, clientId);
    const data = await getClientDiscount(clientId);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const owner = await requireOwner();
    const { clientId } = await context.params;
    validate(idSchema, clientId);
    const body = validate(setClientDiscountSchema, await request.json());
    const data = await setClientDiscount(clientId, body, owner.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const owner = await requireOwner();
    const { clientId } = await context.params;
    validate(idSchema, clientId);
    const data = await clearClientDiscount(clientId, owner.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
