import "server-only";

/** Reject cross-site state-changing requests to route handlers (server actions already check Origin). */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    const o = new URL(origin);
    if (host && o.host === host) return true;
    if (process.env.APP_URL && o.origin === new URL(process.env.APP_URL).origin) return true;
  } catch {
    return false;
  }
  return false;
}
