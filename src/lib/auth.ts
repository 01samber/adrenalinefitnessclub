import { UserStatus } from "@prisma/client";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import prisma from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { consumeRateLimit, isRateLimited } from "@/lib/rate-limit";
import { MEMBERSHIP_PAYMENT_MESSAGE } from "@/lib/login-errors";
import { loadUserSnapshot } from "@/server/auth/user-snapshot";
import { syncClientMembership } from "@/server/services/membership.service";
import { loginSchema } from "@/server/validations/auth.validation";

const FROZEN_ACCOUNT_MESSAGE =
  "Your account is frozen. Please contact the coach.";

const DUMMY_PASSWORD_HASH =
  "$2b$12$DCRa1DW4urEnllrXjcWz5e73q.7rbbr20zd7Op606uqo2u1UrjgkC";

function isLoginAllowed(status: UserStatus): boolean {
  return status === UserStatus.ACTIVE;
}

const TOKEN_REFRESH_MS = 8_000;

async function refreshTokenFromDatabase(token: {
  id?: string;
  role?: unknown;
  status?: unknown;
  mustChangePassword?: boolean;
  sessionVersion?: number;
  refreshedAt?: number;
}) {
  if (!token.id) {
    return token;
  }

  const recentlyRefreshed =
    typeof token.refreshedAt === "number" && Date.now() - token.refreshedAt < TOKEN_REFRESH_MS;
  if (recentlyRefreshed) {
    return token;
  }

  const user = await loadUserSnapshot(token.id);

  const tokenVersion =
    typeof token.sessionVersion === "number" ? token.sessionVersion : 0;

  if (!user || user.sessionVersion !== tokenVersion || user.status !== UserStatus.ACTIVE) {
    return {};
  }

  token.role = user.role;
  token.status = user.status;
  token.mustChangePassword = user.mustChangePassword;
  token.sessionVersion = user.sessionVersion;
  token.refreshedAt = Date.now();
  return token;
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse({
          email: credentials?.email,
          password: credentials?.password,
        });

        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.trim().toLowerCase();
        const password = parsed.data.password;
        if (isRateLimited(`login:${email}`, 8)) {
          return null;
        }

        const user = await prisma.user.findUnique({ where: { email } });
        const passwordMatches = await verifyPassword(
          password,
          user?.passwordHash ?? DUMMY_PASSWORD_HASH,
        );

        if (!user || !passwordMatches) {
          consumeRateLimit(`login:${email}`, 8, 15 * 60 * 1000);
          return null;
        }

        if (user.status === UserStatus.FROZEN) {
          throw new Error(FROZEN_ACCOUNT_MESSAGE);
        }

        if (!isLoginAllowed(user.status)) {
          return null;
        }

        if (user.role === "CLIENT" && user.mustChangePassword && !user.emailVerifiedAt) {
          throw new Error(
            "Verify your email before signing in. Open the message sent to your email.",
          );
        }

        if (user.role === "CLIENT") {
          const access = await syncClientMembership(user.id);

          if (access.blocked) {
            throw new Error(MEMBERSHIP_PAYMENT_MESSAGE);
          }
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return {
          id: user.id,
          name: user.fullName,
          email: user.email,
          role: user.role,
          status: user.status,
          mustChangePassword: user.mustChangePassword,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.status = user.status;
        token.mustChangePassword = Boolean(user.mustChangePassword);
        token.sessionVersion = user.sessionVersion ?? 0;
        token.refreshedAt = Date.now();
      }

      return refreshTokenFromDatabase(token);
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role;
        session.user.status = token.status;
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
        session.user.sessionVersion =
          typeof token.sessionVersion === "number" ? token.sessionVersion : 0;
      }

      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export { FROZEN_ACCOUNT_MESSAGE, isLoginAllowed };
