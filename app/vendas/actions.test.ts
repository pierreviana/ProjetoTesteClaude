import { beforeEach, describe, expect, it, vi } from "vitest";
import { SaleError } from "@/lib/sales/errors";

const repo = vi.hoisted(() => ({
  updateSaleHeader: vi.fn(),
  addSaleItem: vi.fn(),
  removeSaleItem: vi.fn(),
  finalizeSale: vi.fn(),
  cancelSale: vi.fn(),
}));
const requireSession = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const updateTag = vi.hoisted(() => vi.fn());

vi.mock("@/lib/sales/repository", () => repo);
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
vi.mock("next/cache", () => ({ refresh, updateTag }));

const { updateSaleHeaderAction, addSaleItemAction, removeSaleItemAction, finalizeSaleAction, cancelSaleAction } = await import(
  "./actions"
);

const ME = "cmeoperator0000000000000001";
const PRODUCT = "cproduct00000000000000000001";
const idle = { ok: true } as const;

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  requireSession.mockResolvedValue({ sessionId: "s", user: { id: ME, name: "Op", email: "op@example.com" } });
});

describe("authentication", () => {
  it("every action requires a session before touching data", async () => {
    requireSession.mockRejectedValue(Object.assign(new Error("redirect"), { url: "/" }));
    await expect(addSaleItemAction(idle, form({ productId: PRODUCT, quantity: "1" }))).rejects.toMatchObject({ url: "/" });
    await expect(finalizeSaleAction([])).rejects.toMatchObject({ url: "/" });
    await expect(cancelSaleAction()).rejects.toMatchObject({ url: "/" });
    await expect(removeSaleItemAction(null)).rejects.toMatchObject({ url: "/" });
    await expect(updateSaleHeaderAction(idle, form({ sellerId: ME }))).rejects.toMatchObject({ url: "/" });
    expect(Object.values(repo).some((fn) => fn.mock.calls.length > 0)).toBe(false);
  });
});

describe("addSaleItemAction", () => {
  it("validates input; the client never sends a price", async () => {
    const result = await addSaleItemAction(idle, form({ productId: "x", quantity: "0", unitPrice: "0,01" }));
    expect(result).toMatchObject({ ok: false, fieldErrors: { productId: expect.any(Array), quantity: expect.any(Array) } });
    expect(repo.addSaleItem).not.toHaveBeenCalled();
  });

  it("adds to the operator's sale with parsed quantity/discount and refreshes", async () => {
    const result = await addSaleItemAction(idle, form({ productId: PRODUCT, quantity: "2", discountPercent: "10", unitPrice: "0,01" }));
    expect(result.ok).toBe(true);
    expect(repo.addSaleItem).toHaveBeenCalledWith(ME, COMPANY, { productId: PRODUCT, quantity: 2000n, discountPercent: 1000n, discountAmount: null });
    expect(refresh).toHaveBeenCalled();
  });

  it("maps domain errors to their message", async () => {
    repo.addSaleItem.mockRejectedValue(new SaleError("both_discounts"));
    expect(await addSaleItemAction(idle, form({ productId: PRODUCT, quantity: "1" }))).toMatchObject({
      ok: false,
      message: "Informe o desconto em % ou em R$, não os dois.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("updateSaleHeaderAction", () => {
  it("rejects an invalid CPF without saving", async () => {
    const result = await updateSaleHeaderAction(idle, form({ sellerId: ME, cpf: "123.456.789-00" }));
    expect(result).toMatchObject({ ok: false, fieldErrors: { cpf: ["CPF inválido"] } });
    expect(repo.updateSaleHeader).not.toHaveBeenCalled();
  });

  it("saves customer (optional), seller and normalized CPF", async () => {
    await updateSaleHeaderAction(idle, form({ customerId: "", sellerId: ME, cpf: "123.456.789-09" }));
    expect(repo.updateSaleHeader).toHaveBeenCalledWith(ME, COMPANY, { customerId: null, sellerId: ME, cpf: "12345678909" });
  });

  it("never logs the CPF on unexpected errors", async () => {
    repo.updateSaleHeader.mockRejectedValue(new Error("db down"));
    const spy = vi.spyOn(console, "error");
    await updateSaleHeaderAction(idle, form({ sellerId: ME, cpf: "123.456.789-09" }));
    expect(JSON.stringify(spy.mock.calls)).not.toMatch(/12345678909|123\.456/);
  });
});

describe("item removal, finalize and cancel", () => {
  it("F6 (null) removes the last item; a malformed id is rejected", async () => {
    await removeSaleItemAction(null);
    expect(repo.removeSaleItem).toHaveBeenCalledWith(ME, COMPANY, null);
    expect(await removeSaleItemAction("../x")).toMatchObject({ ok: false });
    expect(repo.removeSaleItem).toHaveBeenCalledTimes(1);
  });

  it("finalize validates the payments, reports the number and the change", async () => {
    const payments = [{ methodId: "cpm00000000000000000000001", amount: "50,00" }];
    repo.finalizeSale.mockResolvedValue({ number: 42, change: "12.50" });
    expect(await finalizeSaleAction(payments)).toMatchObject({ ok: true, message: "Venda 000042 finalizada. Troco: R$ 12,50." });
    expect(repo.finalizeSale).toHaveBeenCalledWith(ME, COMPANY, [{ methodId: "cpm00000000000000000000001", amount: 5000n }]);
    expect(updateTag).toHaveBeenCalledWith("sales"); // shows up in the listing
    repo.finalizeSale.mockResolvedValue({ number: 43, change: "0.00" });
    expect(await finalizeSaleAction(payments)).toMatchObject({ ok: true, message: "Venda 000043 finalizada." });
    repo.finalizeSale.mockRejectedValue(new SaleError("empty_sale"));
    expect(await finalizeSaleAction(payments)).toMatchObject({ ok: false, message: "Adicione ao menos um item antes de finalizar." });
  });

  it("finalize without (or with forged) payments never reaches the repository", async () => {
    expect(await finalizeSaleAction([])).toMatchObject({ ok: false, message: "Informe a forma de pagamento" });
    expect(await finalizeSaleAction([{ methodId: "x", amount: "1,00" }])).toMatchObject({ ok: false });
    expect(await finalizeSaleAction("not-an-array")).toMatchObject({ ok: false });
    expect(repo.finalizeSale).not.toHaveBeenCalled();
  });

  it("cancel reports the sale number", async () => {
    repo.cancelSale.mockResolvedValue(7);
    expect(await cancelSaleAction()).toMatchObject({ ok: true, message: "Venda 000007 cancelada." });
  });
});
