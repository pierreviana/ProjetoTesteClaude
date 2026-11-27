import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/lib/generated/prisma/client";
import { ProductNotFoundError } from "./errors";

// Prisma is mocked: these tests check DTO mapping, query shape and error
// mapping without touching the database.
const tx = {
  product: { update: vi.fn() },
  productImage: { deleteMany: vi.fn(), create: vi.fn() },
};
const product = { findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() };

vi.mock("@/lib/prisma", () => ({
  prisma: {
    product,
    $transaction: (arg: unknown) =>
      typeof arg === "function" ? (arg as (t: typeof tx) => Promise<unknown>)(tx) : Promise.all(arg as Promise<unknown>[]),
  },
}));

const { listProducts, getProduct, createProduct, updateProduct, deleteProduct } = await import("./repository");

const decimal = (value: string) => new Prisma.Decimal(value);
const notFound = () => new Prisma.PrismaClientKnownRequestError("missing", { code: "P2025", clientVersion: "7.10.1" });
const input = { name: "Café", description: null, price: "10.00", unit: "KG" as const };
const png = { mimeType: "image/png" as const, size: 3, data: new Uint8Array([1, 2, 3]) };

beforeEach(() => vi.clearAllMocks());

describe("listProducts", () => {
  it("searches by name, newest first, 10 per page, and maps Decimal to string", async () => {
    product.findMany.mockResolvedValue([
      { id: "p1", name: "Café", price: decimal("1234.5"), unit: "KG", images: [{ id: "img1" }] },
      { id: "p2", name: "Chá", price: decimal("7"), unit: "UN", images: [] },
    ]);
    product.count.mockResolvedValue(12);

    const result = await listProducts({ query: " caf ", page: 2 });

    expect(product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { name: { contains: "caf", mode: "insensitive" } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: 10,
        take: 10,
      }),
    );
    // Never loads image bytes in the listing.
    expect(product.findMany.mock.calls[0][0].select.images.select).toEqual({ id: true });
    expect(result.items).toEqual([
      { id: "p1", name: "Café", price: "1234.50", unit: "KG", coverImageId: "img1" },
      { id: "p2", name: "Chá", price: "7.00", unit: "UN", coverImageId: null },
    ]);
    expect(result).toMatchObject({ total: 12, page: 2, totalPages: 2 });
  });
});

describe("getProduct", () => {
  it("returns null when missing and a DTO when found", async () => {
    product.findUnique.mockResolvedValueOnce(null);
    expect(await getProduct("x")).toBeNull();

    product.findUnique.mockResolvedValueOnce({
      id: "p1", name: "Café", description: null, price: decimal("10"), unit: "KG",
      images: [{ id: "i1", position: 0 }],
    });
    expect(await getProduct("p1")).toEqual({
      id: "p1", name: "Café", description: null, price: "10.00", unit: "KG", images: [{ id: "i1", position: 0 }],
    });
  });
});

describe("createProduct", () => {
  it("creates only the slots that have an image", async () => {
    product.create.mockResolvedValue({ id: "new" });
    const id = await createProduct(input, [
      { position: 0, remove: false, image: null },
      { position: 2, remove: false, image: png },
    ]);
    expect(id).toBe("new");
    expect(product.create.mock.calls[0][0].data.images.create).toEqual([
      { position: 2, mimeType: "image/png", size: 3, data: png.data },
    ]);
  });
});

describe("updateProduct", () => {
  it("keeps, replaces and removes slots inside one transaction", async () => {
    await updateProduct("p1", input, [
      { position: 0, remove: false, image: null }, // keep
      { position: 1, remove: false, image: png }, // replace
      { position: 2, remove: true, image: null }, // remove
    ]);
    expect(tx.product.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "p1" }, data: input }));
    expect(tx.productImage.deleteMany.mock.calls.map((call) => call[0].where.position)).toEqual([1, 2]);
    expect(tx.productImage.create).toHaveBeenCalledTimes(1);
    expect(tx.productImage.create.mock.calls[0][0].data).toMatchObject({ productId: "p1", position: 1 });
  });

  it("maps a missing product (P2025) to ProductNotFoundError", async () => {
    tx.product.update.mockRejectedValueOnce(notFound());
    await expect(updateProduct("p1", input, [])).rejects.toBeInstanceOf(ProductNotFoundError);
  });
});

describe("deleteProduct", () => {
  it("maps P2025 to ProductNotFoundError and rethrows other errors", async () => {
    product.delete.mockRejectedValueOnce(notFound());
    await expect(deleteProduct("p1")).rejects.toBeInstanceOf(ProductNotFoundError);
    const boom = new Error("db down");
    product.delete.mockRejectedValueOnce(boom);
    await expect(deleteProduct("p1")).rejects.toBe(boom);
  });
});
