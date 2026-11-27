import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/lib/generated/prisma/client";
import { DuplicateUserEmailError, UserNotFoundError } from "./errors";

const user = { create: vi.fn(), update: vi.fn(), delete: vi.fn(), findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn() };
const invalidateUserSessions = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { user, $transaction: (ops: Promise<unknown>[]) => Promise.all(ops) } }));
vi.mock("@/lib/auth/session", () => ({ invalidateUserSessions }));
vi.mock("@/lib/auth/password", () => ({ hashPassword: vi.fn(async (p: string) => `hashed(${p.length})`) }));

const { createUser, updateUser, deleteUser, listUsers } = await import("./repository");

const prismaError = (code: string) => new Prisma.PrismaClientKnownRequestError(code, { code, clientVersion: "7.10.1" });
const base = { name: "Ana", email: "ana@example.com", active: true };

beforeEach(() => vi.clearAllMocks());

describe("createUser", () => {
  it("stores only the hash, never the plaintext", async () => {
    user.create.mockResolvedValue({ id: "u1" });
    await createUser({ ...base, password: "senha segura" });
    const data = user.create.mock.calls[0][0].data;
    expect(data).toEqual({ ...base, passwordHash: "hashed(12)" });
    expect(JSON.stringify(data)).not.toContain("senha segura");
  });

  it("maps P2002 to DuplicateUserEmailError", async () => {
    user.create.mockRejectedValue(prismaError("P2002"));
    await expect(createUser({ ...base, password: "senha segura" })).rejects.toBeInstanceOf(DuplicateUserEmailError);
  });
});

describe("updateUser", () => {
  it("keeps the hash when password is null and keeps sessions of an active user", async () => {
    await updateUser("u1", { ...base, password: null });
    expect(user.update.mock.calls[0][0].data).toEqual(base);
    expect(invalidateUserSessions).not.toHaveBeenCalled();
  });

  it("a new password updates the hash and ends other sessions (keeping the actor's)", async () => {
    await updateUser("u1", { ...base, password: "nova senha!" }, { actorSessionId: "s-actor" });
    expect(user.update.mock.calls[0][0].data.passwordHash).toBe("hashed(11)");
    expect(invalidateUserSessions).toHaveBeenCalledWith("u1", "s-actor");
  });

  it("deactivating ends the user's sessions", async () => {
    await updateUser("u2", { ...base, active: false, password: null });
    expect(invalidateUserSessions).toHaveBeenCalledWith("u2", undefined);
  });

  it("maps P2002 and P2025", async () => {
    user.update.mockRejectedValueOnce(prismaError("P2002"));
    await expect(updateUser("u1", { ...base, password: null })).rejects.toBeInstanceOf(DuplicateUserEmailError);
    user.update.mockRejectedValueOnce(prismaError("P2025"));
    await expect(updateUser("u1", { ...base, password: null })).rejects.toBeInstanceOf(UserNotFoundError);
  });
});

describe("deleteUser / listUsers", () => {
  it("maps P2025 on delete", async () => {
    user.delete.mockRejectedValue(prismaError("P2025"));
    await expect(deleteUser("u1")).rejects.toBeInstanceOf(UserNotFoundError);
  });

  it("lists public fields only (no passwordHash), searching name OR email", async () => {
    user.findMany.mockResolvedValue([]);
    user.count.mockResolvedValue(0);
    await listUsers({ query: "ana" });
    const args = user.findMany.mock.calls[0][0];
    expect(args.select).not.toHaveProperty("passwordHash");
    expect(args.where.OR).toHaveLength(2);
  });
});
