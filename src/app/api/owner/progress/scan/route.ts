import type { NextRequest } from "next/server";
import { ValidationError } from "@/lib/api-errors";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { readOkokScreenshot } from "@/server/services/okok-scan.service";

const MAX_SCREENSHOT_BYTES = 12 * 1024 * 1024;

function mimeFromBytes(bytes: Buffer) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return "";
}

export async function POST(request: NextRequest) {
  try {
    await requireOwner();
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ValidationError("Choose an OKOK International screenshot");
    }
    const file = form.get("image");

    if (!(file instanceof File)) {
      throw new ValidationError("Choose an OKOK International screenshot");
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      throw new ValidationError("The screenshot must be under 12 MB");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length > MAX_SCREENSHOT_BYTES) {
      throw new ValidationError("The screenshot must be under 12 MB");
    }

    const mimeType = mimeFromBytes(bytes);
    if (!mimeType) {
      throw new ValidationError("Use a JPEG, PNG, or WebP screenshot");
    }

    const reading = await readOkokScreenshot(bytes, mimeType);
    return successResponse(reading);
  } catch (error) {
    return handleApiError(error);
  }
}
