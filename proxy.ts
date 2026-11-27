import { NextResponse, type NextRequest } from "next/server";

// Optimistic auth check only (Next.js 16 "proxy", formerly middleware): it
// looks for the session cookie, never the database. It can be bypassed, so the
// real check lives next to the data (lib/auth/current-user.ts → requireSession)
// in every Server Action, data read and Route Handler — gotcha #5.

const SESSION_COOKIE = "session"; // keep in sync with lib/auth/session.ts

export function proxy(request: NextRequest): NextResponse {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);
  const target = request.nextUrl.pathname + request.nextUrl.search;
  if (target !== "/") loginUrl.searchParams.set("next", target);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Everything except the login page, API routes (they answer 401 themselves)
  // and static assets.
  matcher: ["/((?!login|api|_next/static|_next/image|favicon.ico).*)"],
};
