import { beforeEach, describe, expect, it, vi } from "vitest";
import { DuplicateUserEmailError, UserNotFoundError } from "@/lib/users/errors";

const repo = vi.hoisted(() => ({ createUser: vi.fn(), updateUser: vi.fn(), deleteUser: vi.fn() }));
const updateTag = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ requireSession: vi.fn() }));

class RedirectSignal extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock("@/lib/users/repository", () => repo);
vi.mock("@/lib/auth/current-user", () => auth);
vi.mock("next/cache", () => ({ updateTag }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));

const { createUserAction, updateUserAction, deleteUserAction } = await import("./actions");

const ME = "cmeuser00000000000000000001";
const OTHER = "cotheruser000000000000000002";
const idle = { ok: true } as const;
const session = { sessionId: "s-me", expiresAt: new Date(), user: { id: ME, name: "Eu", email: "eu@example.com" } };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}
const validForm = () =>
  form({ name: "Ana", email: "ANA@example.com", password: "senha segura", passwordConfirm: "senha segura", active: "on" });

beforeEach(() => {
  // reset (not clear): drop implementations like mockRejectedValue between tests.
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  auth.requireSession.mockResolvedValue(session);
});

describe("authentication", () => {
  it("every action redirects to /login without a session and never writes", async () => {
    auth.requireSession.mockImplementation(() => {
      throw new RedirectSignal("/login");
    });
    await expect(createUserAction(idle, validForm())).rejects.toMatchObject({ url: "/login" });
    await expect(updateUserAction(OTHER, idle, validForm())).rejects.toMatchObject({ url: "/login" });
    await expect(deleteUserAction(OTHER)).rejects.toMatchObject({ url: "/login" });
    expect(repo.createUser).not.toHaveBeenCalled();
    expect(repo.updateUser).not.toHaveBeenCalled();
    expect(repo.deleteUser).not.toHaveBeenCalled();
  });
});

describe("createUserAction", () => {
  it("returns field errors and never echoes the password", async () => {
    const result = await createUserAction(idle, form({ name: "A", email: "x", password: "123", passwordConfirm: "456" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["email", "name", "password", "passwordConfirm"]);
    expect(JSON.stringify(result)).not.toMatch(/123|456/);
    expect(repo.createUser).not.toHaveBeenCalled();
  });

  it("maps a duplicate email to the email field", async () => {
    repo.createUser.mockRejectedValue(new DuplicateUserEmailError());
    expect(await createUserAction(idle, validForm())).toMatchObject({
      ok: false,
      fieldErrors: { email: ["Já existe um usuário com este e-mail"] },
    });
  });

  it("creates with normalized data, invalidates the list and redirects", async () => {
    await expect(createUserAction(idle, validForm())).rejects.toMatchObject({ url: "/usuarios" });
    expect(repo.createUser).toHaveBeenCalledWith({ name: "Ana", email: "ana@example.com", password: "senha segura", active: true });
    expect(updateTag).toHaveBeenCalledWith("users");
  });
});

describe("updateUserAction", () => {
  it("blocks deactivating yourself", async () => {
    const data = validForm();
    data.delete("active");
    const result = await updateUserAction(ME, idle, data);
    expect(result).toMatchObject({ ok: false, fieldErrors: { active: ["Você não pode desativar o próprio usuário"] } });
    expect(repo.updateUser).not.toHaveBeenCalled();
  });

  it("passes the actor's session so a self password change keeps it", async () => {
    await expect(updateUserAction(ME, idle, validForm())).rejects.toMatchObject({ url: "/usuarios" });
    expect(repo.updateUser).toHaveBeenCalledWith(ME, expect.objectContaining({ password: "senha segura" }), { actorSessionId: "s-me" });
  });

  it("blank password means keep current; can deactivate someone else", async () => {
    await expect(
      updateUserAction(OTHER, idle, form({ name: "Bia", email: "bia@example.com", password: "", passwordConfirm: "" })),
    ).rejects.toMatchObject({ url: "/usuarios" });
    expect(repo.updateUser).toHaveBeenCalledWith(OTHER, { name: "Bia", email: "bia@example.com", password: null, active: false }, expect.anything());
    expect(updateTag).toHaveBeenCalledWith(`user:${OTHER}`);
  });

  it("rejects malformed ids and maps not-found", async () => {
    expect(await updateUserAction("1=1", idle, validForm())).toMatchObject({ ok: false });
    repo.updateUser.mockRejectedValue(new UserNotFoundError(OTHER));
    expect(await updateUserAction(OTHER, idle, validForm())).toMatchObject({ ok: false, message: expect.stringContaining("não encontrado") });
  });
});

describe("deleteUserAction", () => {
  it("blocks deleting yourself", async () => {
    expect(await deleteUserAction(ME)).toEqual({ ok: false, message: "Você não pode excluir o próprio usuário." });
    expect(repo.deleteUser).not.toHaveBeenCalled();
  });

  it("deletes someone else, invalidates and redirects", async () => {
    await expect(deleteUserAction(OTHER)).rejects.toMatchObject({ url: "/usuarios" });
    expect(repo.deleteUser).toHaveBeenCalledWith(OTHER);
  });

  it("maps not-found and malformed ids", async () => {
    expect(await deleteUserAction("nope")).toMatchObject({ ok: false });
    repo.deleteUser.mockRejectedValue(new UserNotFoundError(OTHER));
    expect(await deleteUserAction(OTHER)).toMatchObject({ ok: false, message: expect.stringContaining("não encontrado") });
  });
});
