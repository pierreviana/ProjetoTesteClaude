import { beforeEach, describe, expect, it, vi } from "vitest";

// The three report Route Handlers share the same contract; test them together.
// Single URL: search/filters come from the navigation state, not the request.

const mocks = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  getActiveCompany: vi.fn(),
  getNavState: vi.fn(),
  listAllCustomers: vi.fn(),
  listAllProducts: vi.fn(),
  listAllUsers: vi.fn(),
  listAllSales: vi.fn(),
  listSellerOptions: vi.fn(),
  renderTableReport: vi.fn(),
}));

vi.mock("@/lib/auth/current-user", () => ({ getCurrentSession: mocks.getCurrentSession }));
vi.mock("@/lib/auth/company", () => ({
  getActiveCompany: mocks.getActiveCompany,
  isGlobal: (session: { user: { role?: string } }) => session.user.role === "GLOBAL",
}));
vi.mock("@/lib/navigation/server", () => ({ getNavState: mocks.getNavState }));
vi.mock("@/lib/customers/repository", () => ({ listAllCustomers: mocks.listAllCustomers }));
vi.mock("@/lib/products/repository", () => ({ listAllProducts: mocks.listAllProducts }));
vi.mock("@/lib/users/repository", () => ({ listAllUsers: mocks.listAllUsers }));
vi.mock("@/lib/sales/repository", () => ({ listAllSales: mocks.listAllSales, listSellerOptions: mocks.listSellerOptions }));
vi.mock("@/lib/reports/table-pdf", () => ({ renderTableReport: mocks.renderTableReport }));

const routes = {
  clientes: { module: await import("./clientes/route"), list: mocks.listAllCustomers },
  produtos: { module: await import("./produtos/route"), list: mocks.listAllProducts },
  usuarios: { module: await import("./usuarios/route"), list: mocks.listAllUsers },
  vendas: { module: await import("./vendas/route"), list: mocks.listAllSales },
};

const CO = "ccompany00000000000000001";
const session = { sessionId: "s", expiresAt: new Date(), user: { id: "u", name: "Ana", email: "ana@example.com", role: "EMPRESA", companyId: CO } };

function navWith(entity: string, q: string, filters: Record<string, string> = {}) {
  return { screen: entity, lists: { [entity]: { q, page: 4, view: "tabela", filters } } };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCurrentSession.mockResolvedValue(session);
  mocks.getActiveCompany.mockResolvedValue({ id: CO, name: "Empresa" });
  mocks.getNavState.mockResolvedValue({ screen: "home", lists: {} });
  for (const { list } of Object.values(routes)) list.mockResolvedValue({ items: [], total: 0 });
  mocks.renderTableReport.mockResolvedValue(Buffer.from("%PDF-1.3 fake"));
  mocks.listSellerOptions.mockResolvedValue([]);
});

describe.each(Object.entries(routes))("GET /api/relatorios/%s", (name, { module, list }) => {
  it("returns 409 { error } when a global user has not chosen a company", async () => {
    mocks.getActiveCompany.mockResolvedValue(null);
    const response = await module.GET();
    expect(response.status).toBe(409);
    expect(list).not.toHaveBeenCalled();
  });

  it("returns 401 { error } without a valid session and reads nothing", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);
    const response = await module.GET();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Authentication required" });
    expect(list).not.toHaveBeenCalled();
  });

  it("uses the list's saved search with the 5,000-row cap and returns an uncached PDF download", async () => {
    mocks.getNavState.mockResolvedValue(navWith(name, "ana"));
    const response = await module.GET();
    expect(list).toHaveBeenCalledWith(expect.anything(), "ana", 5000, expect.any(Object), undefined);
    const scopeArg = list.mock.calls[0][0];
    expect(name === "usuarios" ? scopeArg : { companyId: scopeArg }).toMatchObject({ companyId: CO });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-disposition")).toMatch(new RegExp(`^attachment; filename="${name}-\\d{4}-\\d{2}-\\d{2}\\.pdf"$`));
    expect(mocks.renderTableReport.mock.calls[0][0]).toMatchObject({ filter: 'Busca: "ana"', generatedBy: "Ana", total: 0 });
  });

  it("passes no filter when the list has no saved state", async () => {
    await module.GET();
    expect(list.mock.calls[0].slice(1, 3)).toEqual([undefined, 5000]);
    expect(mocks.renderTableReport.mock.calls[0][0].filter).toBeUndefined();
  });
});

describe("report filters from the navigation state", () => {
  it("customers: status/phone filters reach the query and the header", async () => {
    mocks.getNavState.mockResolvedValue(navWith("clientes", "", { status: "inativos", telefone: "sem", lixo: "1" }));
    await routes.clientes.module.GET();
    expect(mocks.listAllCustomers).toHaveBeenCalledWith(CO, undefined, 5000, { status: "inativos", telefone: "sem" }, undefined);
    expect(mocks.renderTableReport.mock.calls[0][0].filter).toBe("Status: inativos · Telefone: sem telefone");
  });

  it("products: unit and price range are normalized; invalid values are ignored", async () => {
    mocks.getNavState.mockResolvedValue(navWith("produtos", "", { unidade: "KG", precoMin: "10", precoMax: "abc" }));
    await routes.produtos.module.GET();
    expect(mocks.listAllProducts).toHaveBeenCalledWith(CO, undefined, 5000, {
      unidade: "KG",
      precoMin: "10.00",
      precoMax: undefined,
      imagem: undefined,
    }, undefined);
  });

  it("users: access filter reaches the query", async () => {
    mocks.getNavState.mockResolvedValue(navWith("usuarios", "", { acesso: "nunca" }));
    await routes.usuarios.module.GET();
    expect(mocks.listAllUsers).toHaveBeenCalledWith({ kind: "company", companyId: CO }, undefined, 5000, { status: undefined, acesso: "nunca" }, undefined);
  });

  it("a report only reads its own list's state", async () => {
    mocks.getNavState.mockResolvedValue(navWith("produtos", "café"));
    await routes.clientes.module.GET();
    expect(mocks.listAllCustomers.mock.calls[0][1]).toBeUndefined();
  });
});

describe("sales report", () => {
  const SELLER = "cmseller000000000000000001";

  it("applies sale filters and names the seller in the header", async () => {
    mocks.getNavState.mockResolvedValue(navWith("vendas", "", { status: "finalizadas", vendedor: SELLER }));
    mocks.listSellerOptions.mockResolvedValue([{ id: SELLER, name: "João S." }]);
    await routes.vendas.module.GET();
    expect(mocks.listAllSales).toHaveBeenCalledWith(CO, undefined, 5000, { status: "finalizadas", vendedor: SELLER, de: undefined, ate: undefined }, undefined);
    expect(mocks.renderTableReport.mock.calls[0][0].filter).toBe("Status: finalizadas · Vendedor: João S.");
  });
});

describe("report order", () => {
  it("follows the column order saved for the list on screen", async () => {
    mocks.getNavState.mockResolvedValue({
      screen: "clientes",
      lists: { clientes: { q: "", page: 1, view: "tabela", filters: {}, sort: { field: "nome", dir: "desc" } } },
    });
    await routes.clientes.module.GET();
    expect(mocks.listAllCustomers.mock.calls[0][4]).toEqual({ field: "nome", dir: "desc" });
  });
});
