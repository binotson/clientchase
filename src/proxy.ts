import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic route guard: bounce visitors without a session cookie away from app pages.
 * This is NOT the security boundary – every page, server action and route handler
 * verifies the session cookie with the Firebase Admin SDK on the server.
 */
const PROTECTED = ["/overview", "/clients", "/proposals", "/invoices", "/follow-ups", "/reports", "/settings", "/onboarding"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = Boolean(req.cookies.get("__session")?.value);
  if (!hasSession && PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\.(?:png|jpg|svg|ico)$).*)"],
};
