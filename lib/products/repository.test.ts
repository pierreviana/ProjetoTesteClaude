import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/lib/generated/prisma/client";
import { ProductNotFoundError } from "./errors";

// Prisma is mocked: these tests check DTO mapping, query shape, error mapping
// and company scoping without touching the database.
const tx = {
  product: { updateMany: vi.fn() },
  productImage: { deleteMany: vi.fn(), create: vi.fn() },
};
const product = { findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn(), create: vi.fn(), deleteMany: vi.fn() };
const productImage = { findFirst: vi.fn() };

vi.mock("@/lib/prisma", () => ({
  prisma: {
    product,
    productImage,
    $transaction: (arg: unknown) =>
      typeof arg === "function" ? (arg as (t: typeof tx) => Promise<unknown>)(tx) : Promise.all(arg as Promise<unknown>[]),
  },
}));

const { listProducts, listAllProducts, getProduct, getProductImage, createProduct, updateProduct, deleteProduct } =
  await import("./repository");

const CO = "ccompany00000000000000001";
const decimal = (value: string) => new Prisma.Decimal(value);
const input = { name: "Café", code: null, description: null, price: "10.00", unit: "KG" as const };
const png = { mimeType: "image/png" as const, size: 3, data: new Uint8Array([1, 2, 3]) };

beforeEach(() => {
  vi.resetAllMocks();
  product.findMany.mockResolvedValue([]);
  product.count.mockResolvedValue(0);
  tx.product.updateMany.mockResolvedValue({ count: 1 });
});

describe("company scoping", () => {
  it("get, image download, update and delete always filter by the active company", async () => {
    product.findFirst.mockResolvedValue(null);
    expect(await getProduct(CO, "foreign")).toBeNull();
    expect(product.findFirst.mock.calls[0][0].where).toEqual({ id: "foreign", companyId: CO });

    productImage.findFirst.mockResolvedValue(null);
    expect(await getProductImage(CO, "img")).toBeNull();
    expect(productImage.findFirst.mock.calls[0][0].where).toEqual({ id: "img", product: { companyId: CO } });

    tx.product.updateMany.mockResolvedValue({ count: 0 });
    await expect(updateProduct(CO, "foreign", input, [{ position: 0, remove: true, image: null }])).rejects.toBeInstanceOf(ProductNotFoundError);
    expect(tx.productImage.deleteMany).not.toHaveBeenCalled(); // no image touched for another company

    product.deleteMany.mockResolvedValue({ count: 0 });
    await expect(deleteProduct(CO, "foreign")).rejects.toBeInstanceOf(ProductNotFoundError);
    expect(product.deleteMany).toHaveBeenCalledWith({ where: { id: "foreign", companyId: CO } });
  });

  it("create stamps the company and only creates slots that have an image", async () => {
    product.create.mockResolvedValue({ id: "new" });
    expect(await createProduct(CO, input, [{ position: 0, remove: false, image: null }, { position: 2, remove: false, image: png }])).toBe("new");
    const data = product.create.mock.calls[0][0].data;
    expect(data.companyId).toBe(CO);
    expect(data.images.create).toEqual([{ position: 2, mimeType: "image/png", size: 3, data: png.data }]);
  });
});

describe("listProducts", () => {
  it("searches by name within the company, newest first, 10 per page, Decimal → string", async () => {
    product.findMany.mockResolvedValue([
      { id: "p1", name: "Café", description: "Torra média", price: decimal("1234.5"), unit: "KG", images: [{ id: "img1" }] },
      { id: "p2", name: "Chá", description: null, price: decimal("7"), unit: "UN", images: [] },
    ]);
    product.count.mockResolvedValue(12);
    const result = await listProducts({ companyId: CO, query: " caf ", page: 2 });
    const args = product.findMany.mock.calls[0][0];
    expect(args).toMatchObject({
      where: { AND: [{ companyId: CO }, { OR: [{ name: { contains: "caf", mode: "insensitive" } }, { code: { contains: "caf", mode: "insensitive" } }] }] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: 10,
      take: 10,
    });
    expect(args.select.images.select).toEqual({ id: true }); // never image bytes in the listing
    expect(result.items).toEqual([
      { id: "p1", name: "Café", description: "Torra média", price: "1234.50", unit: "KG", coverImageId: "img1" },
      { id: "p2", name: "Chá", description: null, price: "7.00", unit: "UN", coverImageId: null },
    ]);
    expect(result).toMatchObject({ total: 12, page: 2, totalPages: 2 });
  });

  it("filters: unit, inclusive price range and image presence", async () => {
    await listProducts({ companyId: CO, filters: { unidade: "KG", precoMin: "10.00", precoMax: "99.90", imagem: "sem" } });
    expect(product.findMany.mock.calls[0][0].where).toEqual({
      AND: [{ companyId: CO }, { unit: "KG" }, { price: { gte: "10.00" } }, { price: { lte: "99.90" } }, { images: { none: {} } }],
    });
  });

  it("report query selects only report fields up to the limit", async () => {
    product.findMany.mockResolvedValue([{ name: "Café", unit: "KG", price: decimal("10") }]);
    product.count.mockResolvedValue(1);
    expect(await listAllProducts(CO, undefined, 5000, { imagem: "com" })).toEqual({ items: [{ name: "Café", unit: "KG", price: "10.00" }], total: 1 });
    expect(product.findMany.mock.calls[0][0]).toMatchObject({
      where: { AND: [{ companyId: CO }, { images: { some: {} } }] },
      take: 5000,
      select: { name: true, unit: true, price: true },
    });
  });
});

describe("updateProduct", () => {
  it("keeps, replaces and removes slots inside one transaction", async () => {
    await updateProduct(CO, "p1", input, [
      { position: 0, remove: false, image: null }, // keep
      { position: 1, remove: false, image: png }, // replace
      { position: 2, remove: true, image: null }, // remove
    ]);
    expect(tx.product.updateMany).toHaveBeenCalledWith({ where: { id: "p1", companyId: CO }, data: input });
    expect(tx.productImage.deleteMany.mock.calls.map((call) => call[0].where.position)).toEqual([1, 2]);
    expect(tx.productImage.create).toHaveBeenCalledTimes(1);
    expect(tx.productImage.create.mock.calls[0][0].data).toMatchObject({ productId: "p1", position: 1 });
  });
});
