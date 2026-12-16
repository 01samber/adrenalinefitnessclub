import type { NextRequest } from "next/server";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireClient } from "@/server/auth/require-client";
import { createGripConnectionLink } from "@/server/services/terra.service";
import { disconnectWatch, listClientWearables, recordWatchReading } from "@/server/services/wearable.service";
import { validate, idSchema } from "@/server/validations/common.validation";
import { connectWatchSchema, watchReadingSchema } from "@/server/validations/wearable.validation";

export async function GET() {
  try {
    const client = await requireClient();
    const data = await listClientWearables(client.id);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const client = await requireClient();
    const body = validate(connectWatchSchema, await request.json());
    const data = await createGripConnectionLink(client.id, body.provider);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const client = await requireClient();
    const body = validate(watchReadingSchema, await request.json());
    const data = await recordWatchReading(client.id, body, client.id);
    return successResponse(data, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const client = await requireClient();
    const connectionId = request.nextUrl.searchParams.get("connectionId") ?? "";
    validate(idSchema, connectionId);
    const data = await disconnectWatch(client.id, connectionId);
    return successResponse(data);
  } catch (error) {
    return handleApiError(error);
  }
}
