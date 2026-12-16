import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { handleTerraEvent, verifyTerraSignature } from "@/server/services/terra.service";

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.TERRA_WEBHOOK_SECRET?.trim();

    if (!secret) {
      return NextResponse.json(
        { success: false, error: "Watch sync is not configured" },
        { status: 503 },
      );
    }

    const rawBody = await request.text();
    const signature = request.headers.get("x-terra-signature") ?? "";

    if (!verifyTerraSignature(rawBody, signature, secret)) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = JSON.parse(rawBody) as Record<string, unknown>;
    const data = await handleTerraEvent(body);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return handleApiError(error);
  }
}
