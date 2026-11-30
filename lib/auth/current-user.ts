import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, validateSessionToken, type ValidSession } from "./session";

// Data Access Layer entry point for authentication. The real check: it hits
// the database (proxy.ts only checks that a cookie exists).
//
// Memoized per request with React cache() — never "use cache": the result is
// user-specific and must not be shared across requests (gotcha #3).

export const getCurrentSession = cache(async (): Promise<ValidSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return validateSessionToken(token);
});

/** Use at the top of every Server Action and protected data read. */
export async function requireSession(): Promise<ValidSession> {
  const session = await getCurrentSession();
  if (!session) redirect("/"); // single URL: "/" shows the login screen
  return session;
}
