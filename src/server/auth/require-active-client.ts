import { requireClient } from "@/server/auth/require-client";
import type { SessionUser } from "@/types/next-auth.d";

export async function requireActiveClient(): Promise<SessionUser> {
  return requireClient();
}
