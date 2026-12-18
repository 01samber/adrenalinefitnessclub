import type { NextRequest } from "next/server";
import { ValidationError } from "@/lib/api-errors";
import { handleApiError, successResponse } from "@/lib/api-response";
import { requireOwner } from "@/server/auth/require-owner";
import { readOkokScreenshot } from "@/server/services/okok-scan.service";

const ALLOWED = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
  "",
]);

function mimeFromBytes(bytes: Buffer) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return "";
}

function mimeForGemini(fileType: string, bytes: Buffer) {
  const sniffed = mimeFromBytes(bytes);
  if (sniffed) return sniffed;
  if (fileType === "image/jpg" || fileType === "image/pjpeg") return "image/jpeg";
  return fileType;
}

export async function POST(request: NextRequest) {
  try {
    await requireOwner();
    const form = await request.formData();
    const file = form.get("image");

    if (!(file instanceof File)) {
      throw new ValidationError("Choose an OKOK International screenshot");
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const mimeType = mimeForGemini(file.type, bytes);
    if (!mimeType || (!ALLOWED.has(file.type) && !mimeFromBytes(bytes))) {
      throw new ValidationError("Use a JPEG, PNG, or WebP screenshot");
    }
    if (file.size > 12 * 1024 * 1024) {
      throw new ValidationError("The screenshot must be under 12 MB");
    }

    const reading = await readOkokScreenshot(bytes, mimeType);
    return successResponse(reading);
  } catch (error) {
    return handleApiError(error);
  }
}
