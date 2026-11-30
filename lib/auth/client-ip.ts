import "server-only";

import { headers } from "next/headers";

/**
 * Best-effort client IP for throttling. `x-forwarded-for` (first hop) is set
 * by Vercel and other proxies; without a proxy it can be spoofed, which is why
 * the throttle also keys on the e-mail.
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}
