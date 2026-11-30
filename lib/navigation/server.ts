import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { decodeNavState, encodeNavState, type NavState } from "./state";

export const NAV_COOKIE = "nav";
const NAV_MAX_AGE_S = 30 * 24 * 60 * 60; // 30 days

/** Current screen + list states for this browser (memoized per request). */
export const getNavState = cache(async (): Promise<NavState> => {
  return decodeNavState((await cookies()).get(NAV_COOKIE)?.value);
});

/** Server Actions only (cookies can't be written while rendering). */
export async function saveNavState(state: NavState): Promise<void> {
  (await cookies()).set(NAV_COOKIE, encodeNavState(state), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: NAV_MAX_AGE_S,
  });
}

export async function clearNavState(): Promise<void> {
  (await cookies()).delete(NAV_COOKIE);
}

/**
 * Applies a change to the navigation state and re-renders the single page.
 * Throws (redirect), so call it last — outside try/catch — like redirect().
 */
export async function navigate(update: (state: NavState) => NavState): Promise<never> {
  await saveNavState(update(await getNavState()));
  redirect("/");
}
