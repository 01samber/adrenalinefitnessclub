import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import {
  addWeeklySession,
  listOwnerWeeklySchedule,
} from "@/server/services/schedule.service";
import { validate } from "@/server/validations/common.validation";
import { addWeeklySessionSchema } from "@/server/validations/schedule.validation";

export async function GET() {
  try {
    await requireOwner();
    const items = await listOwnerWeeklySchedule();
    return successResponse({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const owner = await requireOwner();
    const body = validate(addWeeklySessionSchema, await request.json());
    const data = await addWeeklySession(body, owner.id);
    return successResponse(data, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
