import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import {
  applyOwnerSlotAction,
  getOwnerScheduleSlot,
} from "@/server/services/schedule.service";
import { validate } from "@/server/validations/common.validation";
import {
  slotActionSchema,
  slotQuerySchema,
} from "@/server/validations/schedule.validation";

export async function GET(request: NextRequest) {
  try {
    await requireOwner();
    const query = validate(
      slotQuerySchema,
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );
    const data = await getOwnerScheduleSlot(query.dayOfWeek, query.startMinutes);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const owner = await requireOwner();
    const body = validate(slotActionSchema, await request.json());
    const data = await applyOwnerSlotAction(body, owner.id);
    return successResponse(data, body.action === "add" ? 201 : 200);
  } catch (error) {
    return handleApiError(error);
  }
}
