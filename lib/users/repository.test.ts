import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/lib/generated/prisma/client";
import { CompanyNotFoundForUserError, DuplicateUserEmailError, UserHasSalesError, UserNotFoundError } from "./errors";

const user = { create: vi.fn(), update: vi.fn(), deleteMany: vi.fn(), findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn() };
const company = { findUnique: vi.fn() };
const invalidateUserSessions = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({
  prisma: { user, company, $transaction: (ops: Promise<unknown>[]) => Promise.all(ops) },
}));
vi.mock("@/lib/auth/session", () => ({ invalidateUserSessions }));
vi.mock("@/lib/auth/password", () => ({ hashPassword: vi.fn(async (p: string) => `hashed(${p.length})`) }));

const { createUser, updateUser, deleteUser, listUsers, listAllUsers, getUser } = await import("./repository");

const CO = "ccompany00000000000000001";
const globalScope = { kind: "global" as const, companyId: CO };
const companyScope = { kind: "company" as const, companyId: CO };
const GLOBAL_WHERE = { OR: [{ companyId: CO }, { role: "GLOBAL" }] };
const COMPANY_WHERE = { companyId: CO, role: "EMPRESA" };

const prismaError = (code: string) => new Prisma.PrismaClientKnownRequestError(code, { code, clientVersion: "7.10.1" });
const base = { name: "Ana", email: "ana@example.com", active: true, role: "EMPRESA" as const, companyId: CO };

beforeEach(() => {
  vi.resetAllMocks();
  company.findUnique.mockResolvedValue({ id: CO });
  user.findFirst.mockResolvedValue({ role: "EMPRESA", companyId: CO });
  user.findMany.mockResolvedValue([]);
  user.count.mockResolvedValue(0);
});

describe("scopes (security.md → Multi-company isolation)", () => {
  it("global actor sees the active company's users plus global users", async () => {
    await listUsers({ scope: globalScope });
    expect(user.findMany.mock.calls[0][0].where).toEqual(GLOBAL_WHERE);
  });

  it("company actor sees only EMPRESA users of their own company (never globals)", async () => {
    await listAllUsers(companyScope, "ana", 5000);
    expect(user.findMany.mock.calls[0][0].where.AND[0]).toEqual(COMPANY_WHERE);
    expect(user.findMany.mock.calls[0][0].take).toBe(5000);
  });

  it("get/update/delete outside the scope = not found", async () => {
    user.findFirst.mockResolvedValue(null);
    expect(await getUser(companyScope, "u9")).toBeNull();
    expect(user.findFirst.mock.calls[0][0].where).toEqual({ AND: [{ id: "u9" }, COMPANY_WHERE] });
    await expect(updateUser(companyScope, "u9", { ...base, password: null })).rejects.toBeInstanceOf(UserNotFoundError);
    expect(user.update).not.toHaveBeenCalled();
    user.deleteMany.mockResolvedValue({ count: 0 });
    await expect(deleteUser(companyScope, "u9")).rejects.toBeInstanceOf(UserNotFoundError);
    expect(user.deleteMany.mock.calls[0][0].where).toEqual({ AND: [{ id: "u9" }, COMPANY_WHERE] });
  });

  it("maps company and profile into the summary (no password hash selected)", async () => {
    user.findMany.mockResolvedValue([
      { id: "u1", name: "Ana", email: "a@x.com", active: true, lastLoginAt: null, role: "EMPRESA", companyId: CO, company: { legalName: "ACME LTDA", tradeName: "Acme" } },
      { id: "u2", name: "Root", email: "r@x.com", active: true, lastLoginAt: null, role: "GLOBAL", companyId: null, company: null },
    ]);
    const page = await listUsers({ scope: globalScope });
    expect(page.items.map((u) => [u.role, u.companyName])).toEqual([["EMPRESA", "Acme"], ["GLOBAL", null]]);
    expect(user.findMany.mock.calls[0][0].select).not.toHaveProperty("passwordHash");
  });
});

describe("createUser", () => {
  it("stores only the hash and the profile", async () => {
    user.create.mockResolvedValue({ id: "u1" });
    await createUser({ ...base, password: "senha segura" });
    const data = user.create.mock.calls[0][0].data;
    expect(data).toEqual({ ...base, passwordHash: "hashed(12)" });
    expect(JSON.stringify(data)).not.toContain("senha segura");
  });

  it("refuses an unknown company and maps P2002", async () => {
    company.findUnique.mockResolvedValue(null);
    await expect(createUser({ ...base, password: "senha segura" })).rejects.toBeInstanceOf(CompanyNotFoundForUserError);
    company.findUnique.mockResolvedValue({ id: CO });
    user.create.mockRejectedValue(prismaError("P2002"));
    await expect(createUser({ ...base, password: "senha segura" })).rejects.toBeInstanceOf(DuplicateUserEmailError);
  });
});

describe("updateUser", () => {
  it("keeps the hash and sessions when nothing sensitive changed", async () => {
    await updateUser(companyScope, "u1", { ...base, password: null });
    expect(user.update.mock.calls[0][0].data).toEqual(base);
    expect(invalidateUserSessions).not.toHaveBeenCalled();
  });

  it("a new password, deactivation or a profile/company change ends other sessions", async () => {
    await updateUser(globalScope, "u1", { ...base, password: "nova senha!" }, { actorSessionId: "s-actor" });
    expect(invalidateUserSessions).toHaveBeenLastCalledWith("u1", "s-actor");
    await updateUser(globalScope, "u2", { ...base, active: false, password: null });
    expect(invalidateUserSessions).toHaveBeenLastCalledWith("u2", undefined);
    await updateUser(globalScope, "u3", { ...base, role: "GLOBAL", companyId: null, password: null });
    expect(invalidateUserSessions).toHaveBeenLastCalledWith("u3", undefined);
  });

  it("maps P2002", async () => {
    user.update.mockRejectedValueOnce(prismaError("P2002"));
    await expect(updateUser(companyScope, "u1", { ...base, password: null })).rejects.toBeInstanceOf(DuplicateUserEmailError);
  });
});

describe("deleteUser", () => {
  it("users with sales cannot be deleted (FK restrict → P2003)", async () => {
    user.deleteMany.mockRejectedValue(prismaError("P2003"));
    await expect(deleteUser(globalScope, "u1")).rejects.toBeInstanceOf(UserHasSalesError);
  });
});

describe("users sorting", () => {
  it("last access puts never-logged-in users last", async () => {
    await listUsers({ scope: globalScope, sort: { field: "acesso", dir: "asc" } });
    expect(user.findMany.mock.calls[0][0].orderBy).toEqual([{ lastLoginAt: { sort: "asc", nulls: "last" } }, { id: "asc" }]);
  });
});
