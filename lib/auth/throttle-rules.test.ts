import { describe, expect, it } from "vitest";
import { afterFailure, LOGIN_LOCK_MS, remainingLockMs } from "./throttle-rules";

const t0 = new Date("2026-11-30T12:00:00Z");
const later = (ms: number) => new Date(t0.getTime() + ms);

describe("login throttle rules", () => {
  it("allows two failures, locks for 10 s on the third", () => {
    const one = afterFailure(null, t0);
    expect(one).toEqual({ failures: 1, lockedUntil: null });
    const two = afterFailure(one, t0);
    expect(two).toEqual({ failures: 2, lockedUntil: null });
    const three = afterFailure(two, t0);
    expect(three.lockedUntil).toEqual(later(LOGIN_LOCK_MS));
    expect(remainingLockMs(three, t0)).toBe(10_000);
  });

  it("the lock counts down and ends after 10 s", () => {
    const locked = { failures: 0, lockedUntil: later(LOGIN_LOCK_MS) };
    expect(remainingLockMs(locked, later(4_000))).toBe(6_000);
    expect(remainingLockMs(locked, later(10_000))).toBe(0);
    expect(remainingLockMs(locked, later(60_000))).toBe(0);
  });

  it("after the lock expires, a new round of 3 attempts starts", () => {
    const expired = { failures: 0, lockedUntil: later(LOGIN_LOCK_MS) };
    const first = afterFailure(expired, later(11_000));
    expect(first).toEqual({ failures: 1, lockedUntil: null });
  });

  it("no row means not locked", () => {
    expect(remainingLockMs(null, t0)).toBe(0);
  });
});
