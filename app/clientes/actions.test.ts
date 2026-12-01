import { beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerNotFoundError, DuplicateEmailError } from "@/lib/customers/errors";

// Server Actions tested in isolation, as plain async functions
// (agent_docs/productivity.md). Repository and Next.js APIs are mocked.

const repo = vi.hoisted(() => ({
  createCustomer: vi.fn(),
  updateCustomer: vi.fn(),
  deleteCustomer: vi.fn(),
}));
const updateTag = vi.hoisted(() => vi.fn());

class RedirectSignal extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock("@/lib/customers/repository", () => repo);
const requireSession = vi.hoisted(() => vi.fn());
// Multi-company: actions get the session + server-resolved active company.
const COMPANY = "ccompanyactive00000000001";
vi.mock("@/lib/auth/company", () => ({
  requireCompanyContext: async () => ({ session: await requireSession(), company: { id: COMPANY, name: "Empresa" } }),
  isGlobal: (session: { user: { role?: string } }) => session.user.role === "GLOBAL",
  userScopeFor: (context: { session: { user: { role?: string } }; company: { id: string } }) => ({
    kind: context.session.user.role === "GLOBAL" ? "global" : "company",
    companyId: context.company.id,
  }),
}));
vi.mock("next/cache", () => ({ updateTag }));
// Single URL: actions finish with navigate() (nav-state cookie + redirect to "/").
vi.mock("@/lib/navigation/server", () => ({
  navigate: (update: (state: { screen: string; lists: object }) => { screen: string }) => {
    const next = update({ screen: "home", lists: {} });
    throw Object.assign(new Error("navigate"), { url: "/", screen: next.screen });
  },
}));

vi.mock("next/navigation", () => ({
  // Real redirect() throws to interrupt the action; emulate that control flow.
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));

const { createCustomerAction, updateCustomerAction, deleteCustomerAction } = await import(
  "./actions"
);

const VALID_ID = "cmigx1q2w0000abcd1234efgh";
const idle = { ok: true } as const;

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const validForm = (): FormData =>
  form({ name: " Maria Silva ", email: "Maria@Example.com", phone: "(11) 98765-4321", active: "on" });

beforeEach(() => {
  vi.clearAllMocks();
  requireSession.mockResolvedValue({ sessionId: "s", user: { id: "u" } });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("authentication", () => {
  it("redirects to / (login screen) without a session before validating or writing", async () => {
    requireSession.mockImplementation(() => {
      throw new RedirectSignal("/");
    });
    await expect(createCustomerAction(idle, validForm())).rejects.toMatchObject({ url: "/" });
    expect(Object.values(repo).some((fn) => fn.mock.calls.length > 0)).toBe(false);
  });
});

describe("createCustomerAction", () => {
  it("returns field errors for invalid input and never touches the repository", async () => {
    const result = await createCustomerAction(idle, form({ name: "M", email: "nope", phone: "123" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["email", "name", "phone"]);
    expect(result.values).toMatchObject({ name: "M", email: "nope", phone: "123", active: "" });
    expect(repo.createCustomer).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("maps a duplicate email to the email field error", async () => {
    repo.createCustomer.mockRejectedValue(new DuplicateEmailError());
    const result = await createCustomerAction(idle, validForm());
    expect(result).toMatchObject({
      ok: false,
      fieldErrors: { email: ["Já existe um cliente com este e-mail"] },
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("returns a generic message for unexpected errors without leaking details", async () => {
    repo.createCustomer.mockRejectedValue(new Error("password authentication failed"));
    const result = await createCustomerAction(idle, validForm());
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("Não foi possível") });
    expect(JSON.stringify(result)).not.toContain("password");
  });

  it("saves normalized data, invalidates the list cache and redirects", async () => {
    repo.createCustomer.mockResolvedValue({});
    await expect(createCustomerAction(idle, validForm())).rejects.toMatchObject({ url: "/", screen: "clientes" });
    expect(repo.createCustomer).toHaveBeenCalledWith(COMPANY, {
      name: "MARIA SILVA",
      email: "maria@example.com",
      phone: "11987654321",
      active: true,
    });
    expect(updateTag).toHaveBeenCalledWith("customers");
  });
});

describe("updateCustomerAction", () => {
  it("rejects a malformed id before validating or saving", async () => {
    const result = await updateCustomerAction("../etc", idle, validForm());
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("não encontrado") });
    expect(repo.updateCustomer).not.toHaveBeenCalled();
  });

  it("returns field errors for invalid input", async () => {
    const result = await updateCustomerAction(VALID_ID, idle, form({ name: "", email: "" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors).toHaveProperty("name");
    expect(result.fieldErrors).toHaveProperty("email");
    expect(repo.updateCustomer).not.toHaveBeenCalled();
  });

  it("maps a duplicate email to the email field error", async () => {
    repo.updateCustomer.mockRejectedValue(new DuplicateEmailError());
    const result = await updateCustomerAction(VALID_ID, idle, validForm());
    expect(result).toMatchObject({
      ok: false,
      fieldErrors: { email: ["Já existe um cliente com este e-mail"] },
    });
  });

  it("returns a not-found message for a nonexistent id", async () => {
    repo.updateCustomer.mockRejectedValue(new CustomerNotFoundError(VALID_ID));
    const result = await updateCustomerAction(VALID_ID, idle, validForm());
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("não encontrado") });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("treats an unchecked checkbox as inactive, invalidates list + detail and redirects", async () => {
    repo.updateCustomer.mockResolvedValue({});
    const data = validForm();
    data.delete("active");
    await expect(updateCustomerAction(VALID_ID, idle, data)).rejects.toMatchObject({ url: "/", screen: "clientes" });
    expect(repo.updateCustomer).toHaveBeenCalledWith(
      COMPANY,
      VALID_ID,
      expect.objectContaining({ active: false }),
    );
    expect(updateTag).toHaveBeenCalledWith("customers");
    expect(updateTag).toHaveBeenCalledWith(`customer:${VALID_ID}`);
  });
});

describe("deleteCustomerAction", () => {
  it("rejects a malformed id", async () => {
    for (const id of [undefined, 42, "", "not a cuid!"]) {
      expect(await deleteCustomerAction(id)).toMatchObject({ ok: false });
    }
    expect(repo.deleteCustomer).not.toHaveBeenCalled();
  });

  it("returns a not-found message for a nonexistent id", async () => {
    repo.deleteCustomer.mockRejectedValue(new CustomerNotFoundError(VALID_ID));
    expect(await deleteCustomerAction(VALID_ID)).toMatchObject({
      ok: false,
      message: expect.stringContaining("não encontrado"),
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("returns a generic message for unexpected errors", async () => {
    repo.deleteCustomer.mockRejectedValue(new Error("db down"));
    expect(await deleteCustomerAction(VALID_ID)).toMatchObject({
      ok: false,
      message: expect.stringContaining("Não foi possível excluir"),
    });
  });

  it("deletes, invalidates list + detail and redirects", async () => {
    repo.deleteCustomer.mockResolvedValue(undefined);
    await expect(deleteCustomerAction(VALID_ID)).rejects.toMatchObject({ url: "/", screen: "clientes" });
    expect(repo.deleteCustomer).toHaveBeenCalledWith(COMPANY, VALID_ID);
    expect(updateTag).toHaveBeenCalledWith("customers");
    expect(updateTag).toHaveBeenCalledWith(`customer:${VALID_ID}`);
  });
});
