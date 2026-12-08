import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME || "ictams_session";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/workspace",
  "/tickets",
  "/assets",
  "/organisation",
  "/employees",
  "/reports",
  "/audit-logs",
  "/users",
  "/roles",
  "/settings",
  "/notifications",
  "/profile",
  "/forbidden",
];

/**
 * Fast, cookie-presence gate. The authoritative session check happens in the
 * server layout and in every server action/API route — this only avoids
 * rendering protected shells for anonymous visitors, and purges stale cookies
 * when the server bounces an invalid session back to /login?session=expired.
 *
 * Never redirect away from /login based solely on cookie presence, because a
 * stale/revoked cookie would loop between /login and /dashboard infinitely.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (!hasSession && PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (pathname === "/login" && hasSession && request.nextUrl.searchParams.get("session") === "expired") {
    const response = NextResponse.next();
    response.cookies.set(SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|docs|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
