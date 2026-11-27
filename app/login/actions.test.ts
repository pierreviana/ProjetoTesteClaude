import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createSession: vi.fn(),
  invalidateSession: vi.fn(),
  setSessionCookie: vi.fn(),
  deleteSessionCookie: vi.fn(),
  getCurrentSession: vi.fn(),
}));

class RedirectSignal extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock("@/lib/auth/login", () => ({ authenticate: mocks.authenticate }));
vi.mock("@/lib/auth/session", () => ({ createSession: mocks.createSession, invalidateSession: mocks.invalidateSession }));
vi.mock("@/lib/auth/cookie", () => ({ setSessionCookie: mocks.setSessionCookie, deleteSessionCookie: mocks.deleteSessionCookie }));
vi.mock("@/lib/auth/current-user", () => ({ getCurrentSession: mocks.getCurrentSession }));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));

const { loginAction, logoutAction } = await import("./actions");

const idle = { ok: true } as const;
function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.getCurrentSession.mockResolvedValue(null);
  mocks.createSession.mockResolvedValue({ token: "t", expiresAt: new Date() });
});

describe("loginAction", () => {
  it("validates input before checking credentials", async () => {
    const result = await loginAction(idle, form({ email: "nope", password: "" }));
    expect(result).toMatchObject({ ok: false, fieldErrors: { email: expect.any(Array), password: expect.any(Array) } });
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it("returns a generic message for bad credentials, keeps the email, never the password", async () => {
    mocks.authenticate.mockResolvedValue(null);
    const result = await loginAction(idle, form({ email: "Ana@Example.com", password: "errada123" }));
    expect(result).toEqual({ ok: false, message: "E-mail ou senha inválidos.", values: { email: "Ana@Example.com" } });
    expect(mocks.authenticate).toHaveBeenCalledWith("ana@example.com", "errada123");
    expect(mocks.setSessionCookie).not.toHaveBeenCalled();
  });

  it("creates a new session, replaces the previous one and redirects to a safe next", async () => {
    mocks.authenticate.mockResolvedValue("u1");
    mocks.getCurrentSession.mockResolvedValue({ sessionId: "old" });
    await expect(loginAction(idle, form({ email: "a@b.com", password: "x", next: "/produtos?page=2" }))).rejects.toMatchObject({
      url: "/produtos?page=2",
    });
    expect(mocks.invalidateSession).toHaveBeenCalledWith("old");
    expect(mocks.createSession).toHaveBeenCalledWith("u1");
    expect(mocks.setSessionCookie).toHaveBeenCalledWith("t", expect.any(Date));
  });

  it("ignores an external next (open redirect)", async () => {
    mocks.authenticate.mockResolvedValue("u1");
    await expect(loginAction(idle, form({ email: "a@b.com", password: "x", next: "//evil.example" }))).rejects.toMatchObject({ url: "/" });
  });

  it("hides unexpected errors behind a generic message", async () => {
    mocks.authenticate.mockRejectedValue(new Error("db down: password=..."));
    const result = await loginAction(idle, form({ email: "a@b.com", password: "x" }));
    expect(JSON.stringify(result)).not.toContain("db down");
  });
});

describe("logoutAction", () => {
  it("revokes the session server-side, deletes the cookie and redirects", async () => {
    mocks.getCurrentSession.mockResolvedValue({ sessionId: "s1" });
    await expect(logoutAction()).rejects.toMatchObject({ url: "/login" });
    expect(mocks.invalidateSession).toHaveBeenCalledWith("s1");
    expect(mocks.deleteSessionCookie).toHaveBeenCalled();
  });
});
