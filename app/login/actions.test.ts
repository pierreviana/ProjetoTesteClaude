import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createSession: vi.fn(),
  invalidateSession: vi.fn(),
  setSessionCookie: vi.fn(),
  deleteSessionCookie: vi.fn(),
  getCurrentSession: vi.fn(),
  saveNavState: vi.fn(),
  clearNavState: vi.fn(),
  getLockRemainingMs: vi.fn(),
  registerLoginFailure: vi.fn(),
  clearLoginFailures: vi.fn(),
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
vi.mock("@/lib/navigation/server", () => ({ saveNavState: mocks.saveNavState, clearNavState: mocks.clearNavState }));
vi.mock("@/lib/auth/client-ip", () => ({ getClientIp: async () => "10.0.0.1" }));
vi.mock("@/lib/auth/throttle", () => ({
  throttleKeys: (email: string, ip: string) => [`email:${email}`, `ip:${ip}`],
  getLockRemainingMs: mocks.getLockRemainingMs,
  registerLoginFailure: mocks.registerLoginFailure,
  clearLoginFailures: mocks.clearLoginFailures,
}));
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
  mocks.getLockRemainingMs.mockResolvedValue(0);
  mocks.registerLoginFailure.mockResolvedValue(0);
});

describe("loginAction", () => {
  it("empty submission: asks for both fields, not counted as an attempt", async () => {
    const result = await loginAction(idle, form({ email: "  ", password: "" }));
    expect(result).toEqual({ ok: false, message: "Informe o e-mail e a senha." });
    expect(mocks.registerLoginFailure).not.toHaveBeenCalled();
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it("malformed e-mail or missing password: same generic failure, counted, fields cleared", async () => {
    for (const fields of [{ email: "nao-e-email", password: "x" }, { email: "a@b.com", password: "" }]) {
      const result = await loginAction(idle, form(fields));
      expect(result).toEqual({ ok: false, message: "E-mail ou senha inválidos." });
    }
    expect(mocks.authenticate).not.toHaveBeenCalled();
    expect(mocks.registerLoginFailure).toHaveBeenCalledTimes(2);
  });

  it("bad credentials: generic message and NO values (both fields come back empty)", async () => {
    mocks.authenticate.mockResolvedValue(null);
    const result = await loginAction(idle, form({ email: "Ana@Example.com", password: "errada123" }));
    expect(result).toEqual({ ok: false, message: "E-mail ou senha inválidos." });
    expect(mocks.authenticate).toHaveBeenCalledWith("ana@example.com", "errada123");
    expect(mocks.registerLoginFailure).toHaveBeenCalledWith(["email:ana@example.com", "ip:10.0.0.1"]);
    expect(mocks.setSessionCookie).not.toHaveBeenCalled();
  });

  it("the failure that reaches the limit returns the 10 s block", async () => {
    mocks.authenticate.mockResolvedValue(null);
    mocks.registerLoginFailure.mockResolvedValue(10_000);
    const result = await loginAction(idle, form({ email: "a@b.com", password: "x" }));
    expect(result).toMatchObject({ ok: false, retryAfterMs: 10_000, message: expect.stringContaining("Aguarde 10 segundos") });
    expect(result).not.toHaveProperty("values");
  });

  it("while blocked, does not even check the password (server-enforced)", async () => {
    mocks.getLockRemainingMs.mockResolvedValue(6_200);
    const result = await loginAction(idle, form({ email: "a@b.com", password: "correta" }));
    expect(result).toMatchObject({ ok: false, retryAfterMs: 6_200, message: expect.stringContaining("Aguarde 7 segundos") });
    expect(mocks.authenticate).not.toHaveBeenCalled();
    expect(mocks.registerLoginFailure).not.toHaveBeenCalled();
  });

  it("every failure returns no values (both fields come back empty)", async () => {
    mocks.authenticate.mockResolvedValue(null);
    for (const fields of [
      { email: "ana@example.com", password: "errada" },
      { email: "errado@example.com", password: "certa123" },
      { email: "nao-e-email", password: "" },
    ]) {
      expect(await loginAction(idle, form(fields))).not.toHaveProperty("values");
    }
    mocks.authenticate.mockRejectedValue(new Error("db down"));
    expect(await loginAction(idle, form({ email: "a@b.com", password: "x" }))).not.toHaveProperty("values");
  });

  it("creates a new session, replaces the previous one, starts on home and redirects to /", async () => {
    mocks.authenticate.mockResolvedValue("u1");
    mocks.getCurrentSession.mockResolvedValue({ sessionId: "old" });
    await expect(loginAction(idle, form({ email: "a@b.com", password: "x" }))).rejects.toMatchObject({ url: "/" });
    expect(mocks.invalidateSession).toHaveBeenCalledWith("old");
    expect(mocks.createSession).toHaveBeenCalledWith("u1");
    expect(mocks.setSessionCookie).toHaveBeenCalledWith("t", expect.any(Date));
    expect(mocks.saveNavState).toHaveBeenCalledWith({ screen: "home", lists: {} });
    expect(mocks.clearLoginFailures).toHaveBeenCalledWith(["email:a@b.com", "ip:10.0.0.1"]);
  });

  it("ignores any extra 'next' field (no redirect target from the client)", async () => {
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
  it("revokes the session server-side, clears the cookies and goes back to / (login screen)", async () => {
    mocks.getCurrentSession.mockResolvedValue({ sessionId: "s1" });
    await expect(logoutAction()).rejects.toMatchObject({ url: "/" });
    expect(mocks.invalidateSession).toHaveBeenCalledWith("s1");
    expect(mocks.deleteSessionCookie).toHaveBeenCalled();
    expect(mocks.clearNavState).toHaveBeenCalled();
  });
});
