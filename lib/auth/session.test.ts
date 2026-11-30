import { beforeEach, describe, expect, it, vi } from "vitest";

const session = { create: vi.fn(), findUnique: vi.fn(), deleteMany: vi.fn() };
vi.mock("@/lib/prisma", () => ({ prisma: { session } }));

const { createSession, validateSessionToken, hashSessionToken, invalidateUserSessions, SESSION_TTL_MS } =
  await import("./session");

const user = { id: "u1", name: "Ana", email: "ana@example.com", active: true, role: "EMPRESA", companyId: "cco", company: { active: true } };

beforeEach(() => vi.clearAllMocks());

describe("createSession", () => {
  it("stores only the SHA-256 of the token, with a 7-day expiry", async () => {
    const before = Date.now();
    const { token, expiresAt } = await createSession("u1");
    const stored = session.create.mock.calls[0][0].data;
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(stored.id).toBe(hashSessionToken(token));
    expect(stored.id).not.toContain(token);
    expect(stored.userId).toBe("u1");
    expect(expiresAt.getTime() - before).toBeGreaterThanOrEqual(SESSION_TTL_MS - 1000);
  });
});

describe("validateSessionToken", () => {
  const token = "a".repeat(43);

  it("rejects malformed tokens without querying", async () => {
    for (const bad of ["", "short", "a".repeat(44), "!".repeat(43)]) {
      expect(await validateSessionToken(bad)).toBeNull();
    }
    expect(session.findUnique).not.toHaveBeenCalled();
  });

  it("looks the session up by token hash and returns the user without `active`", async () => {
    session.findUnique.mockResolvedValue({ id: hashSessionToken(token), expiresAt: new Date(Date.now() + 60_000), user });
    const result = await validateSessionToken(token);
    expect(session.findUnique.mock.calls[0][0].where).toEqual({ id: hashSessionToken(token) });
    expect(result?.user).toEqual({ id: "u1", name: "Ana", email: "ana@example.com", role: "EMPRESA", companyId: "cco" });
    expect(result?.activeCompanyId).toBeNull(); // company users always use their own company
  });

  it("returns null and deletes the session when expired", async () => {
    session.findUnique.mockResolvedValue({ id: "h", expiresAt: new Date(Date.now() - 1), user });
    expect(await validateSessionToken(token)).toBeNull();
    expect(session.deleteMany).toHaveBeenCalledWith({ where: { id: hashSessionToken(token) } });
  });

  it("returns null and deletes the session when the user is inactive", async () => {
    session.findUnique.mockResolvedValue({ id: "h", expiresAt: new Date(Date.now() + 60_000), user: { ...user, active: false } });
    expect(await validateSessionToken(token)).toBeNull();
    expect(session.deleteMany).toHaveBeenCalled();
  });

  it("returns null for an unknown token", async () => {
    session.findUnique.mockResolvedValue(null);
    expect(await validateSessionToken(token)).toBeNull();
  });
});

describe("invalidateUserSessions", () => {
  it("can keep the actor's own session", async () => {
    await invalidateUserSessions("u1", "keep");
    expect(session.deleteMany).toHaveBeenCalledWith({ where: { userId: "u1", id: { not: "keep" } } });
    await invalidateUserSessions("u1");
    expect(session.deleteMany).toHaveBeenLastCalledWith({ where: { userId: "u1" } });
  });
});

describe("multi-company session rules", () => {
  const token = "a".repeat(43);

  it("a company user of an inactive company is treated as logged out", async () => {
    session.findUnique.mockResolvedValue({ id: "h", expiresAt: new Date(Date.now() + 60_000), activeCompanyId: null, user: { ...user, company: { active: false } } });
    expect(await validateSessionToken(token)).toBeNull();
    expect(session.deleteMany).toHaveBeenCalled();
  });

  it("a global user keeps the company chosen for this session", async () => {
    session.findUnique.mockResolvedValue({
      id: "h",
      expiresAt: new Date(Date.now() + 60_000),
      activeCompanyId: "cchosen",
      user: { ...user, role: "GLOBAL", companyId: null, company: null },
    });
    const result = await validateSessionToken(token);
    expect(result).toMatchObject({ activeCompanyId: "cchosen", user: { role: "GLOBAL", companyId: null } });
  });
});
