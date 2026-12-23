import { type UserRole, type UserStatus } from "@prisma/client";
import prisma from "@/lib/prisma";

const USER_CACHE_MS = 2_000;

export type UserSnapshot = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  mustChangePassword: boolean;
  sessionVersion: number;
};

const cache = new Map<string, { at: number; user: UserSnapshot | null }>();
const inflight = new Map<string, Promise<UserSnapshot | null>>();

export async function loadUserSnapshot(userId: string): Promise<UserSnapshot | null> {
  const cached = cache.get(userId);
  if (cached && Date.now() - cached.at < USER_CACHE_MS) {
    return cached.user;
  }

  const pending = inflight.get(userId);
  if (pending) {
    return pending;
  }

  const request = prisma.user
    .findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        mustChangePassword: true,
        sessionVersion: true,
      },
    })
    .then((user) => {
      cache.set(userId, { at: Date.now(), user });
      return user;
    })
    .finally(() => {
      inflight.delete(userId);
    });

  inflight.set(userId, request);
  return request;
}

export function clearUserSnapshot(userId?: string) {
  if (userId) {
    cache.delete(userId);
    inflight.delete(userId);
    return;
  }
  cache.clear();
  inflight.clear();
}
