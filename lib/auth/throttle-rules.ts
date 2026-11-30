// Pure login-throttling rules (agent_docs/business-rules.md → Login screen):
// 3 failures lock new attempts for 10 s; after the lock, the count restarts.

export const MAX_LOGIN_FAILURES = 3;
export const LOGIN_LOCK_MS = 10_000;

export interface ThrottleRow {
  failures: number;
  lockedUntil: Date | null;
}

/** Milliseconds left on the lock (0 = not locked). */
export function remainingLockMs(row: ThrottleRow | null, now: Date): number {
  if (!row?.lockedUntil) return 0;
  return Math.max(0, row.lockedUntil.getTime() - now.getTime());
}

/** State after one more failed attempt. */
export function afterFailure(row: ThrottleRow | null, now: Date): ThrottleRow {
  // An expired lock starts a fresh round of attempts.
  const failures = row && remainingLockMs(row, now) === 0 && row.lockedUntil ? 0 : (row?.failures ?? 0);
  const next = failures + 1;
  if (next >= MAX_LOGIN_FAILURES) {
    return { failures: 0, lockedUntil: new Date(now.getTime() + LOGIN_LOCK_MS) };
  }
  return { failures: next, lockedUntil: null };
}
