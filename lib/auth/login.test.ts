import { beforeEach, describe, expect, it, vi } from "vitest";

const user = { findUnique: vi.fn(), update: vi.fn() };
const password = vi.hoisted(() => ({ verifyPassword: vi.fn(), verifyAgainstDummy: vi.fn(async () => false as const) }));
vi.mock("@/lib/prisma", () => ({ prisma: { user } }));
vi.mock("./password", () => password);

const { authenticate } = await import("./login");

beforeEach(() => vi.clearAllMocks());

describe("authenticate", () => {
  it("unknown email: runs a dummy verification (timing) and returns null", async () => {
    user.findUnique.mockResolvedValue(null);
    expect(await authenticate("nobody@example.com", "whatever")).toBeNull();
    expect(password.verifyAgainstDummy).toHaveBeenCalledWith("whatever");
  });

  it("wrong password returns null and does not touch lastLoginAt", async () => {
    user.findUnique.mockResolvedValue({ id: "u1", passwordHash: "h", active: true });
    password.verifyPassword.mockResolvedValue(false);
    expect(await authenticate("ana@example.com", "bad")).toBeNull();
    expect(user.update).not.toHaveBeenCalled();
  });

  it("inactive user returns null even with the right password", async () => {
    user.findUnique.mockResolvedValue({ id: "u1", passwordHash: "h", active: false });
    password.verifyPassword.mockResolvedValue(true);
    expect(await authenticate("ana@example.com", "right")).toBeNull();
  });

  it("valid credentials return the id and record lastLoginAt", async () => {
    user.findUnique.mockResolvedValue({ id: "u1", passwordHash: "h", active: true });
    password.verifyPassword.mockResolvedValue(true);
    expect(await authenticate("ana@example.com", "right")).toBe("u1");
    expect(user.update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { lastLoginAt: expect.any(Date) } });
  });
});
