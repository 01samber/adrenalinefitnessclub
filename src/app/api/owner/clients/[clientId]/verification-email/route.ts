import type { NextRequest } from "next/server";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { handleApiError, successResponse } from "@/lib/api-response";
import prisma from "@/lib/prisma";
import { requireOwner } from "@/server/auth/require-owner";
import { issueClientVerificationEmail } from "@/server/services/client-access.service";
import { validate, idSchema } from "@/server/validations/common.validation";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ clientId: string }> },
) {
  try {
    await requireOwner();
    const { clientId } = await context.params;
    validate(idSchema, clientId);

    const user = await prisma.user.findFirst({
      where: { id: clientId, role: "CLIENT" },
      select: { id: true, email: true, fullName: true, emailVerifiedAt: true },
    });

    if (!user) {
      throw new NotFoundError("Client not found");
    }

    if (user.emailVerifiedAt) {
      throw new ValidationError("This athlete already verified their email.");
    }

    const delivery = await issueClientVerificationEmail(user);
    if (!delivery.sent) {
      throw new ValidationError(delivery.reason ?? "The verification email could not be sent.");
    }

    return successResponse({ emailSent: true });
  } catch (error) {
    return handleApiError(error);
  }
}
