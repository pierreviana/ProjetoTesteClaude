import { beforeEach, describe, expect, it, vi } from "vitest";

const loginThrottle = { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() };
vi.mock("@/lib/prisma", () => ({ prisma: { loginThrottle } }));

const { throttleKeys, getLockRemainingMs, registerLoginFailure, clearLoginFailures } = await import("./throttle");

const now = new Date("2026-11-30T12:00:00Z");

beforeEach(() => vi.resetAllMocks());

describe("throttleKeys", () => {
  it("hashes e-mail (case-insensitive) and IP; never stores them raw", () => {
    const [emailKey, ipKey] = throttleKeys("Ana@Example.com", "10.0.0.1");
    expect(emailKey).toMatch(/^[0-9a-f]{64}$/);
    expect(throttleKeys("ana@example.com", "x")[0]).toBe(emailKey);
    expect(ipKey).not.toContain("10.0.0.1");
  });
});

describe("getLockRemainingMs", () => {
  it("returns the longest lock among the keys", async () => {
    loginThrottle.findMany.mockResolvedValue([
      { failures: 0, lockedUntil: new Date(now.getTime() + 3_000) },
      { failures: 0, lockedUntil: new Date(now.getTime() + 8_000) },
    ]);
    expect(await getLockRemainingMs(["a", "b"], now)).toBe(8_000);
  });

  it("is 0 with no rows", async () => {
    loginThrottle.findMany.mockResolvedValue([]);
    expect(await getLockRemainingMs(["a"], now)).toBe(0);
  });
});

describe("registerLoginFailure", () => {
  it("increments each key and reports a lock when any key reaches 3", async () => {
    loginThrottle.findUnique
      .mockResolvedValueOnce({ failures: 2, lockedUntil: null }) // e-mail key → locks
      .mockResolvedValueOnce(null); // IP key → first failure
    expect(await registerLoginFailure(["email", "ip"], now)).toBe(10_000);
    expect(loginThrottle.upsert.mock.calls[0][0].update).toEqual({ failures: 0, lockedUntil: new Date(now.getTime() + 10_000) });
    expect(loginThrottle.upsert.mock.calls[1][0].create).toEqual({ key: "ip", failures: 1, lockedUntil: null });
  });

  it("returns 0 while under the limit", async () => {
    loginThrottle.findUnique.mockResolvedValue(null);
    expect(await registerLoginFailure(["email", "ip"], now)).toBe(0);
  });
});

describe("clearLoginFailures", () => {
  it("deletes the keys' counters", async () => {
    await clearLoginFailures(["a", "b"]);
    expect(loginThrottle.deleteMany).toHaveBeenCalledWith({ where: { key: { in: ["a", "b"] } } });
  });
});
