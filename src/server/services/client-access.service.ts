import { createHash, randomBytes } from "node:crypto";
import { UserRole } from "@prisma/client";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { hashPassword } from "@/lib/password";
import prisma from "@/lib/prisma";
import { clearCurrentUserCache } from "@/server/auth/get-current-user";
import { sendClientVerificationEmail } from "@/server/services/email.service";

export const FIRST_LOGIN_PASSWORD = "1234";
const TOKEN_HOURS = 72;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function appBaseUrl() {
  return (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

export async function issueClientVerificationEmail(user: {
  id: string;
  email: string;
  fullName: string;
}) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + TOKEN_HOURS * 60 * 60 * 1000);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerificationTokenHash: hashToken(token),
      emailVerificationExpiresAt: expiresAt,
    },
  });

  const base = appBaseUrl();
  return sendClientVerificationEmail({
    to: user.email,
    name: user.fullName,
    verifyUrl: `${base}/verify-email?token=${token}`,
    loginUrl: `${base}/login`,
  });
}

export async function verifyClientEmail(token: string) {
  const user = await prisma.user.findFirst({
    where: {
      emailVerificationTokenHash: hashToken(token),
      role: UserRole.CLIENT,
    },
  });

  if (!user?.emailVerificationExpiresAt || user.emailVerificationExpiresAt < new Date()) {
    throw new ValidationError("This verification link is no longer valid. Ask Anwar to send it again.");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerifiedAt: new Date(),
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
    },
  });

  return { email: user.email };
}

export async function setClientPassword(userId: string, password: string) {
  if (password === FIRST_LOGIN_PASSWORD || password.length < 8) {
    throw new ValidationError("Choose a password of at least 8 characters. It cannot be 1234.");
  }

  const user = await prisma.user.findFirst({
    where: { id: userId, role: UserRole.CLIENT },
  });

  if (!user) {
    throw new NotFoundError("Client not found");
  }

  if (!user.mustChangePassword) {
    throw new ValidationError("Your password is already set. Sign in with it.");
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: await hashPassword(password),
      mustChangePassword: false,
      sessionVersion: { increment: 1 },
    },
  });
  clearCurrentUserCache(userId);
}
