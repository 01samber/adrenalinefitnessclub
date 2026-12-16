import type { NextRequest } from "next/server";
import { ValidationError } from "@/lib/api-errors";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { readOkokScreenshot } from "@/server/services/okok-scan.service";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: NextRequest) {
  try {
    await requireOwner();
    const form = await request.formData();
    const file = form.get("image");

    if (!(file instanceof File)) {
      throw new ValidationError("Choose an OKOK International screenshot");
    }
    if (!ALLOWED.has(file.type)) {
      throw new ValidationError("Use a JPEG, PNG, or WebP screenshot");
    }
    if (file.size > 8 * 1024 * 1024) {
      throw new ValidationError("The screenshot must be under 8 MB");
    }

    const reading = await readOkokScreenshot(Buffer.from(await file.arrayBuffer()), file.type);
    return successResponse(reading);
  } catch (error) {
    return handleApiError(error);
  }
}
