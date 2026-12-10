import { UserRole } from "@prisma/client";
import { ForbiddenError } from "@/lib/api-errors";
import { MEMBERSHIP_PAYMENT_MESSAGE } from "@/lib/login-errors";
import { requireAuth } from "@/server/auth/require-auth";
import { syncClientMembership } from "@/server/services/membership.service";
import type { SessionUser } from "@/types/next-auth.d";

export async function requireClient(): Promise<SessionUser> {
  const user = await requireAuth();

  if (user.role !== UserRole.CLIENT) {
    throw new ForbiddenError("Client access required");
  }

  const access = await syncClientMembership(user.id);

  if (access.blocked) {
    throw new ForbiddenError(MEMBERSHIP_PAYMENT_MESSAGE);
  }

  return user;
}
