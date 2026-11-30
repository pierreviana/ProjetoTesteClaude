import { NextResponse, type NextRequest } from "next/server";

// Single URL (agent_docs/architecture.md): the whole app lives at "/". Any
// other page path — old bookmarks like /clientes or typed URLs — is sent back
// to "/", which shows the current screen (or the login screen).
//
// Authentication is NOT done here: "/" renders the login screen without a
// valid session, and every Server Action, data read and Route Handler
// re-checks the session itself (gotcha #5).

export function proxy(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname === "/") return NextResponse.next();
  return NextResponse.redirect(new URL("/", request.url));
}

export const config = {
  // Everything except API routes (they answer 401 themselves) and static assets.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
