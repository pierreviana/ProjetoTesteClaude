import "server-only";

import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { afterFailure, remainingLockMs } from "./throttle-rules";

// Postgres-backed login throttling, shared by every server instance.
// Keys are SHA-256 hashes, so the table holds no raw e-mails or IPs.

export function throttleKeys(email: string, ip: string): string[] {
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");
  return [hash(`email:${email.toLowerCase()}`), hash(`ip:${ip}`)];
}

/** Longest lock among the keys (0 = attempts allowed). */
export async function getLockRemainingMs(keys: string[], now: Date = new Date()): Promise<number> {
  const rows = await prisma.loginThrottle.findMany({
    where: { key: { in: keys } },
    select: { failures: true, lockedUntil: true },
  });
  return Math.max(0, ...rows.map((row) => remainingLockMs(row, now)));
}

/**
 * Records a failed attempt for every key. Returns the lock now in force (ms),
 * 0 if the user may still try. Concurrent failures can occasionally lose an
 * increment — acceptable for a speed bump (documented in security.md).
 */
export async function registerLoginFailure(keys: string[], now: Date = new Date()): Promise<number> {
  let lockMs = 0;
  for (const key of keys) {
    const current = await prisma.loginThrottle.findUnique({
      where: { key },
      select: { failures: true, lockedUntil: true },
    });
    const next = afterFailure(current, now);
    await prisma.loginThrottle.upsert({
      where: { key },
      create: { key, ...next },
      update: next,
      select: { key: true },
    });
    lockMs = Math.max(lockMs, remainingLockMs(next, now));
  }
  return lockMs;
}

/** A successful login clears the counters. */
export async function clearLoginFailures(keys: string[]): Promise<void> {
  await prisma.loginThrottle.deleteMany({ where: { key: { in: keys } } });
}
