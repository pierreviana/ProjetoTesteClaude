import { beforeEach, describe, expect, it, vi } from "vitest";
import { CompanyInUseError, DuplicateCnpjError } from "@/lib/companies/errors";

const repo = vi.hoisted(() => ({ createCompany: vi.fn(), updateCompany: vi.fn(), deleteCompany: vi.fn() }));
const requireGlobalSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/companies/repository", () => repo);
vi.mock("@/lib/auth/company", () => ({ requireGlobalSession }));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("@/lib/navigation/server", () => ({
  navigate: (update: (s: { screen: string; lists: object }) => { screen: string }) => {
    throw Object.assign(new Error("navigate"), { url: "/", screen: update({ screen: "home", lists: {} }).screen });
  },
}));

const { createCompanyAction, updateCompanyAction, deleteCompanyAction } = await import("./actions");
const idle = { ok: true } as const;
const ID = "ccompany00000000000000001";

function validForm(): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    cnpj: "11.222.333/0001-81",
    legalName: "ACME LTDA",
    cep: "01310-100",
    street: "Av. Paulista",
    number: "1000",
    district: "Bela Vista",
    city: "São Paulo",
    state: "SP",
    active: "on",
  }))
    form.set(key, value);
  return form;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  requireGlobalSession.mockResolvedValue({ user: { id: "g", role: "GLOBAL" } });
});

describe("company actions (global users only)", () => {
  it("a company user is sent away before anything is written", async () => {
    requireGlobalSession.mockRejectedValue(Object.assign(new Error("redirect"), { url: "/" }));
    await expect(createCompanyAction(idle, validForm())).rejects.toMatchObject({ url: "/" });
    await expect(updateCompanyAction(ID, idle, validForm())).rejects.toMatchObject({ url: "/" });
    await expect(deleteCompanyAction(ID)).rejects.toMatchObject({ url: "/" });
    expect(Object.values(repo).some((fn) => fn.mock.calls.length > 0)).toBe(false);
  });

  it("creates with normalized data and goes back to the list", async () => {
    await expect(createCompanyAction(idle, validForm())).rejects.toMatchObject({ screen: "empresas" });
    expect(repo.createCompany).toHaveBeenCalledWith(expect.objectContaining({ cnpj: "11222333000181", cep: "01310100", active: true }));
  });

  it("duplicate CNPJ becomes a field error", async () => {
    repo.createCompany.mockRejectedValue(new DuplicateCnpjError());
    expect(await createCompanyAction(idle, validForm())).toMatchObject({ ok: false, fieldErrors: { cnpj: ["Já existe uma empresa com este CNPJ"] } });
  });

  it("a company with data cannot be deleted", async () => {
    repo.deleteCompany.mockRejectedValue(new CompanyInUseError());
    expect(await deleteCompanyAction(ID)).toMatchObject({ ok: false, message: expect.stringContaining("Desative-a") });
  });
});
