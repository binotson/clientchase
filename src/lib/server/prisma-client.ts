import { PrismaClient } from "@prisma/client";

/**
 * One PrismaClient (and connection pool) per server process. It is kept on globalThis so the
 * startup warm-up in src/instrumentation.ts and the app's server code share the same pool,
 * and so dev hot-reloads don't open new pools. Import it via "@/lib/server/db" in app code.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });

globalForPrisma.prisma = prisma;
