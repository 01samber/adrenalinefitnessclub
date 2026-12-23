import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function appendParam(url: string, key: string, value: string) {
  if (new RegExp(`[?&]${key}=`).test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}${key}=${value}`;
}

function datasourceUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) return undefined;

  let next = appendParam(url, "connection_limit", "30");
  if (url.includes("-pooler.")) {
    next = appendParam(next, "pgbouncer", "true");
  }
  return next;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: datasourceUrl() ? { db: { url: datasourceUrl() } } : undefined,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

globalForPrisma.prisma = prisma;

export default prisma;
