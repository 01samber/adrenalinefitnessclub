import { UserRole } from "@prisma/client";
import { ForbiddenError } from "@/lib/api-errors";
import { MEMBERSHIP_PAYMENT_MESSAGE } from "@/lib/login-errors";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/server/auth/require-auth";
import { syncClientMembership } from "@/server/services/membership.service";
import type { SessionUser } from "@/types/next-auth.d";

export async function requireClient(options?: {
  allowPasswordSetup?: boolean;
}): Promise<SessionUser> {
  const user = await requireAuth();

  if (user.role !== UserRole.CLIENT) {
    throw new ForbiddenError("Client access required");
  }

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { mustChangePassword: true },
  });

  if (record?.mustChangePassword && !options?.allowPasswordSetup) {
    throw new ForbiddenError("Choose a new password before continuing.");
  }

  const access = await syncClientMembership(user.id);

  if (access.blocked) {
    throw new ForbiddenError(MEMBERSHIP_PAYMENT_MESSAGE);
  }

  return user;
}
