/**
 * Runs once when the server starts. Opening a TLS connection to the database can take
 * several seconds (especially when the Neon compute is waking up), so open a few pool
 * connections in the background now instead of making the first visitor wait.
 * This does not block startup and failures are ignored (queries connect on demand anyway).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  const { prisma } = await import("./lib/server/prisma-client");
  void Promise.all(Array.from({ length: 6 }, () => prisma.$queryRaw`SELECT 1`)).catch(() => {});
}
