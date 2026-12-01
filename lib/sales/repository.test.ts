import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/lib/generated/prisma/client";
import { SaleError } from "./errors";

const sale = { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), count: vi.fn() };
const saleItem = { findFirst: vi.fn(), create: vi.fn(), delete: vi.fn(), aggregate: vi.fn() };
const product = { findFirst: vi.fn() };
const customer = { findFirst: vi.fn() };
const user = { findFirst: vi.fn() };
const paymentMethod = { findMany: vi.fn() };
const salePayment = { createMany: vi.fn() };
const tx = { sale, saleItem, paymentMethod, salePayment };

vi.mock("@/lib/prisma", () => ({
  prisma: {
    sale,
    saleItem,
    paymentMethod,
    salePayment,
    product,
    customer,
    user,
    $transaction: (arg: unknown) =>
      typeof arg === "function" ? (arg as (t: typeof tx) => unknown)(tx) : Promise.all(arg as Promise<unknown>[]),
  },
}));

const { addSaleItem, removeSaleItem, finalizeSale, updateSaleHeader, cancelSale, listSales, listAllSales } = await import("./repository");

const OP = "cop";
const CO = "ccompany00000000000000001";
const decimal = (v: string) => new Prisma.Decimal(v);

beforeEach(() => {
  vi.resetAllMocks();
  saleItem.aggregate.mockResolvedValue({ _sum: { total: decimal("0") } });
});

describe("addSaleItem", () => {
  it("uses the database price/name/unit (snapshot) and exact item math", async () => {
    product.findFirst.mockResolvedValue({ id: "p1", name: "Feijão", unit: "PCT", price: decimal("9.00") });
    sale.findFirst.mockResolvedValue({ id: "s1" });
    saleItem.findFirst.mockResolvedValue({ seq: 4 });
    await addSaleItem(OP, CO, { productId: "p1", quantity: 2000n, discountPercent: null, discountAmount: 300n });
    expect(saleItem.create.mock.calls[0][0].data).toMatchObject({
      saleId: "s1",
      seq: 5,
      productName: "Feijão",
      unit: "PCT",
      quantity: "2.000",
      discountAmount: "3.00",
      total: "15.00",
    });
    expect(sale.update).toHaveBeenCalled(); // total recalculated
  });

  it("creates the open sale on first use (operator is also the default seller)", async () => {
    product.findFirst.mockResolvedValue({ id: "p1", name: "X", unit: "UN", price: decimal("1.00") });
    sale.findFirst.mockResolvedValue(null);
    sale.create.mockResolvedValue({ id: "new" });
    saleItem.findFirst.mockResolvedValue(null);
    await addSaleItem(OP, CO, { productId: "p1", quantity: 1000n, discountPercent: null, discountAmount: null });
    expect(sale.create.mock.calls[0][0].data).toEqual({ operatorId: OP, sellerId: OP, companyId: CO });
    expect(saleItem.create.mock.calls[0][0].data.seq).toBe(1);
  });

  it("refuses missing products and invalid discounts before writing", async () => {
    product.findFirst.mockResolvedValue(null);
    await expect(addSaleItem(OP, CO, { productId: "p", quantity: 1000n, discountPercent: null, discountAmount: null })).rejects.toBeInstanceOf(SaleError);
    product.findFirst.mockResolvedValue({ id: "p", name: "X", unit: "UN", price: decimal("1.00") });
    await expect(addSaleItem(OP, CO, { productId: "p", quantity: 1000n, discountPercent: null, discountAmount: 500n })).rejects.toMatchObject({ code: "discount_too_high" });
    expect(saleItem.create).not.toHaveBeenCalled();
  });
});

describe("removeSaleItem", () => {
  it("only finds items inside the operator's open sale (ownership)", async () => {
    sale.findFirst.mockResolvedValue({ id: "s1" });
    saleItem.findFirst.mockResolvedValue({ id: "i9" });
    await removeSaleItem(OP, CO, "cotheritem0000000001");
    expect(saleItem.findFirst.mock.calls[0][0].where).toEqual({ id: "cotheritem0000000001", saleId: "s1" });
    expect(saleItem.delete).toHaveBeenCalledWith({ where: { id: "i9" }, select: { id: true } });
  });

  it("errors when there is no open sale or no such item", async () => {
    sale.findFirst.mockResolvedValue(null);
    await expect(removeSaleItem(OP, CO, null)).rejects.toMatchObject({ code: "no_open_sale" });
    sale.findFirst.mockResolvedValue({ id: "s1" });
    saleItem.findFirst.mockResolvedValue(null);
    await expect(removeSaleItem(OP, CO, null)).rejects.toMatchObject({ code: "item_not_found" });
  });
});

describe("finalizeSale / updateSaleHeader", () => {
  const CASH = "cpm00000000000000000000001";
  const CARD = "cpm00000000000000000000002";
  const total = new Prisma.Decimal("37.50");

  it("refuses to finalize an empty sale", async () => {
    sale.findFirst.mockResolvedValue({ id: "s1", number: 3, total, _count: { items: 0 } });
    await expect(finalizeSale(OP, CO, [{ methodId: CASH, amount: 5000n }])).rejects.toMatchObject({ code: "empty_sale" });
  });

  it("all cash: stores the payment snapshot and the change", async () => {
    sale.findFirst.mockResolvedValue({ id: "s1", number: 3, total, _count: { items: 2 } });
    paymentMethod.findMany.mockResolvedValue([{ id: CASH, name: "Dinheiro", kind: "DINHEIRO" }]);
    sale.updateMany.mockResolvedValue({ count: 1 });
    expect(await finalizeSale(OP, CO, [{ methodId: CASH, amount: 5000n }])).toEqual({ number: 3, change: "12.50" });
    expect(paymentMethod.findMany.mock.calls[0][0].where).toEqual({ id: { in: [CASH] }, companyId: CO, active: true });
    expect(salePayment.createMany.mock.calls[0][0].data).toEqual([
      { saleId: "s1", seq: 1, paymentMethodId: CASH, methodName: "Dinheiro", kind: "DINHEIRO", amount: "50.00" },
    ]);
    expect(sale.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: "s1", status: "ABERTA" },
      data: { status: "FINALIZADA", changeAmount: "12.50" },
    });
  });

  it("card over the total, short payment and foreign/inactive methods are refused", async () => {
    sale.findFirst.mockResolvedValue({ id: "s1", number: 3, total, _count: { items: 2 } });
    paymentMethod.findMany.mockResolvedValue([{ id: CARD, name: "Crédito", kind: "CREDITO" }]);
    await expect(finalizeSale(OP, CO, [{ methodId: CARD, amount: 4000n }])).rejects.toMatchObject({ code: "payment_noncash_over" });
    await expect(finalizeSale(OP, CO, [{ methodId: CARD, amount: 3000n }])).rejects.toMatchObject({ code: "payment_short" });
    paymentMethod.findMany.mockResolvedValue([]); // other company or inactive
    await expect(finalizeSale(OP, CO, [{ methodId: CARD, amount: 3750n }])).rejects.toMatchObject({ code: "payment_method_invalid" });
    expect(salePayment.createMany).not.toHaveBeenCalled();
  });

  it("header requires an active seller and snapshots the customer name", async () => {
    customer.findFirst.mockResolvedValue({ name: "José J." });
    user.findFirst.mockResolvedValue(null); // not active / not in this company
    await expect(updateSaleHeader(OP, CO, { customerId: "c1", sellerId: "u2", cpf: null })).rejects.toMatchObject({ code: "seller_invalid" });
    user.findFirst.mockResolvedValue({ id: "u2" });
    sale.findFirst.mockResolvedValue({ id: "s1" });
    await updateSaleHeader(OP, CO, { customerId: "c1", sellerId: "u2", cpf: "12345678909" });
    expect(sale.update.mock.calls[0][0].data).toEqual({ customerId: "c1", customerName: "José J.", sellerId: "u2", cpf: "12345678909" });
  });
});

describe("cancelSale", () => {
  it("records the closing time (listing date) on cancel", async () => {
    sale.findFirst.mockResolvedValue({ id: "s1", number: 8 });
    expect(await cancelSale(OP, CO)).toBe(8);
    expect(sale.update.mock.calls[0][0].data).toMatchObject({ status: "CANCELADA", finishedAt: expect.any(Date) });
  });
});

describe("listSales / listAllSales", () => {
  const row = {
    id: "s1",
    number: 12,
    status: "FINALIZADA",
    customerName: null,
    cpf: "12345678909",
    total: decimal("18"),
    finishedAt: new Date("2026-11-30T15:00:00Z"),
    seller: { name: "João S." },
    _count: { items: 2 },
  };

  it("lists only closed sales by default, newest first, 10 per page, with summaries", async () => {
    sale.findMany.mockResolvedValue([row]);
    sale.count.mockResolvedValue(11);
    const result = await listSales({ companyId: CO, page: 2 });
    const args = sale.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ AND: [{ companyId: CO }, { status: { in: ["FINALIZADA", "CANCELADA"] } }] });
    expect(args).toMatchObject({ skip: 10, take: 10, orderBy: [{ finishedAt: "desc" }, { number: "desc" }] });
    expect(result.items[0]).toEqual({
      id: "s1",
      number: 12,
      status: "FINALIZADA",
      customerName: null,
      sellerName: "João S.",
      cpf: "12345678909",
      itemCount: 2,
      total: "18.00",
      closedAt: row.finishedAt,
    });
    expect(result).toMatchObject({ total: 11, totalPages: 2 });
  });

  it("search matches customer name, or the sale number when numeric; filters combine", async () => {
    sale.findMany.mockResolvedValue([]);
    sale.count.mockResolvedValue(0);
    await listAllSales(CO, "12", 5000, { status: "canceladas", vendedor: "cseller", de: "2026-11-30" });
    expect(sale.findMany.mock.calls[0][0].where).toEqual({
      AND: [
        { companyId: CO },
        { status: "CANCELADA" },
        { OR: [{ customerName: { contains: "12", mode: "insensitive" } }, { number: 12 }] },
        { sellerId: "cseller" },
        { finishedAt: { gte: new Date("2026-11-30T03:00:00.000Z") } },
      ],
    });
    expect(sale.findMany.mock.calls[0][0].take).toBe(5000);
  });

  it("a non-numeric search only looks at the customer name", async () => {
    sale.findMany.mockResolvedValue([]);
    sale.count.mockResolvedValue(0);
    await listSales({ companyId: CO, query: "José" });
    expect(sale.findMany.mock.calls[0][0].where.AND[2]).toEqual({ OR: [{ customerName: { contains: "José", mode: "insensitive" } }] });
  });
});

describe("company scoping", () => {
  it("products, open sale and items are looked up inside the active company only", async () => {
    product.findFirst.mockResolvedValue(null); // product of another company
    await expect(addSaleItem(OP, CO, { productId: "foreign", quantity: 1000n, discountPercent: null, discountAmount: null })).rejects.toMatchObject({ code: "product_not_found" });
    expect(product.findFirst.mock.calls[0][0].where).toEqual({ id: "foreign", companyId: CO });

    sale.findFirst.mockResolvedValue(null);
    await expect(finalizeSale(OP, CO, [{ methodId: "cpm00000000000000000000001", amount: 100n }])).rejects.toMatchObject({ code: "no_open_sale" });
    expect(sale.findFirst.mock.calls.at(-1)![0].where).toEqual({ operatorId: OP, companyId: CO, status: "ABERTA" });
  });

  it("a customer of another company cannot be put on the sale", async () => {
    customer.findFirst.mockResolvedValue(null);
    user.findFirst.mockResolvedValue({ id: "u2" });
    await expect(updateSaleHeader(OP, CO, { customerId: "cforeign", sellerId: "u2", cpf: null })).rejects.toMatchObject({ code: "customer_not_found" });
    expect(customer.findFirst.mock.calls[0][0].where).toEqual({ id: "cforeign", companyId: CO });
  });
});

describe("sales sorting", () => {
  it("supports related and aggregated columns (seller name, item count)", async () => {
    sale.findMany.mockResolvedValue([]);
    sale.count.mockResolvedValue(0);
    await listSales({ companyId: CO, sort: { field: "vendedor", dir: "asc" } });
    expect(sale.findMany.mock.calls[0][0].orderBy).toEqual([{ seller: { name: "asc" } }, { number: "desc" }]);
    await listAllSales(CO, undefined, 10, {}, { field: "itens", dir: "desc" });
    expect(sale.findMany.mock.calls[1][0].orderBy).toEqual([{ items: { _count: "desc" } }, { number: "desc" }]);
  });
});
