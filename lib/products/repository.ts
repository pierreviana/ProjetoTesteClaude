import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { ProductNotFoundError, DuplicateProductCodeError } from "./errors";
import type { ValidImage } from "./images";
import type { ProductFilters } from "./filters";
import type { ProductInput } from "./schema";
import { resolveOrderBy, type SortState } from "@/lib/sorting";
import type { ProductUnitCode } from "./units";

// Products are returned as plain DTOs: Prisma's Decimal is converted to a
// canonical string ("1234.50") so it can cross the Server→Client boundary and
// be cached by "use cache". Image bytes are never loaded by list/detail reads.

export const PAGE_SIZE = 10;

export interface ProductImageRef {
  id: string;
  position: number;
}

export interface ProductListItem {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  price: string;
  unit: ProductUnitCode;
  coverImageId: string | null;
}

export interface ProductDetail {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  price: string;
  unit: ProductUnitCode;
  images: ProductImageRef[];
}

export interface ProductPage {
  items: ProductListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProductImageFile {
  mimeType: string;
  size: number;
  data: Uint8Array<ArrayBuffer>;
}

/** Desired change for one image slot during an update. */
export interface ImageSlotChange {
  position: number;
  /** Delete whatever is in the slot (also implied when `image` is set). */
  remove: boolean;
  /** New image to store in the slot. */
  image: ValidImage | null;
}

// Multi-company: every function takes the active `companyId` (server-resolved)
// and filters by it — including by-id reads/writes and image downloads.

export interface ListProductsParams {
  companyId: string;
  query?: string;
  page?: number;
  filters?: ProductFilters;
  sort?: SortState;
}

// Sortable columns (allowlist).
const SORTS = {
  nome: (dir) => [{ name: dir }],
  codigo: (dir) => [{ code: { sort: dir, nulls: "last" } }],
  descricao: (dir) => [{ description: { sort: dir, nulls: "last" } }],
  unidade: (dir) => [{ unit: dir }],
  valor: (dir) => [{ price: dir }],
} satisfies Record<string, (dir: "asc" | "desc") => Prisma.ProductOrderByWithRelationInput[]>;

function productOrder(sort?: SortState): Prisma.ProductOrderByWithRelationInput[] {
  return resolveOrderBy<Prisma.ProductOrderByWithRelationInput>(SORTS, sort, [{ createdAt: "desc" }, { id: "desc" }], { id: "asc" });
}

function isNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}

function productWhere(companyId: string, query?: string, filters: ProductFilters = {}): Prisma.ProductWhereInput {
  const term = query?.trim() ?? "";
  const conditions: Prisma.ProductWhereInput[] = [{ companyId }];
  if (term) conditions.push({ OR: [{ name: { contains: term, mode: "insensitive" } }, { code: { contains: term, mode: "insensitive" } }] });
  if (filters.unidade) conditions.push({ unit: filters.unidade });
  // Canonical decimal strings ("1234.50") are passed as-is: no float rounding.
  if (filters.precoMin) conditions.push({ price: { gte: filters.precoMin } });
  if (filters.precoMax) conditions.push({ price: { lte: filters.precoMax } });
  if (filters.imagem) conditions.push({ images: filters.imagem === "com" ? { some: {} } : { none: {} } });
  return conditions.length === 1 ? conditions[0]! : { AND: conditions };
}

export interface ProductReportRow {
  name: string;
  unit: ProductUnitCode;
  price: string;
}

/** Every product matching the search (up to `limit`), without image data — for reports. */
export async function listAllProducts(
  companyId: string,
  query: string | undefined,
  limit: number,
  filters: ProductFilters = {},
  sort?: SortState,
): Promise<{ items: ProductReportRow[]; total: number }> {
  const where = productWhere(companyId, query, filters);
  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: productOrder(sort),
      take: limit,
      select: { name: true, code: true, unit: true, price: true },
    }),
    prisma.product.count({ where }),
  ]);
  return { items: rows.map((row) => ({ ...row, price: row.price.toFixed(2) })), total };
}

export async function listProducts({ companyId, query, page = 1, filters = {}, sort }: ListProductsParams): Promise<ProductPage> {
  const where = productWhere(companyId, query, filters);
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;

  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: productOrder(sort),
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        code: true,
        description: true,
        price: true,
        unit: true,
        images: { select: { id: true }, orderBy: { position: "asc" }, take: 1 },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      description: row.description,
      price: row.price.toFixed(2),
      unit: row.unit,
      coverImageId: row.images[0]?.id ?? null,
    })),
    total,
    page: safePage,
    pageSize: PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getProduct(companyId: string, id: string): Promise<ProductDetail | null> {
  const row = await prisma.product.findFirst({
    where: { id, companyId },
    select: {
      id: true,
      name: true,
      code: true,
      description: true,
      price: true,
      unit: true,
      images: { select: { id: true, position: true }, orderBy: { position: "asc" } },
    },
  });
  if (!row) return null;
  return { ...row, price: row.price.toFixed(2) };
}

/** Only images of the active company's products. */
export async function getProductImage(companyId: string, id: string): Promise<ProductImageFile | null> {
  return prisma.productImage.findFirst({
    where: { id, product: { companyId } },
    select: { mimeType: true, size: true, data: true },
  });
}

/** P2002 on (companyId, code): the code already belongs to another product. */
function isDuplicateCode(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createProduct(companyId: string, data: ProductInput, images: ImageSlotChange[]): Promise<string> {
  try {
    return await insertProduct(companyId, data, images);
  } catch (error) {
    if (isDuplicateCode(error)) throw new DuplicateProductCodeError();
    throw error;
  }
}

async function insertProduct(companyId: string, data: ProductInput, images: ImageSlotChange[]): Promise<string> {
  const created = await prisma.product.create({
    data: {
      ...data,
      companyId,
      images: {
        create: images
          .filter((slot) => slot.image !== null)
          .map((slot) => ({
            position: slot.position,
            mimeType: slot.image!.mimeType,
            size: slot.image!.size,
            data: slot.image!.data,
          })),
      },
    },
    select: { id: true },
  });
  return created.id;
}

export async function updateProduct(
  companyId: string,
  id: string,
  data: ProductInput,
  images: ImageSlotChange[],
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      // The companyId condition is the ownership check (0 rows = not found).
      const { count } = await tx.product.updateMany({ where: { id, companyId }, data });
      if (count === 0) throw new ProductNotFoundError(id);

      for (const slot of images) {
        if (slot.remove || slot.image) {
          await tx.productImage.deleteMany({ where: { productId: id, position: slot.position } });
        }
        if (slot.image) {
          await tx.productImage.create({
            data: {
              productId: id,
              position: slot.position,
              mimeType: slot.image.mimeType,
              size: slot.image.size,
              data: slot.image.data,
            },
          });
        }
      }
    });
  } catch (error) {
    if (isNotFound(error)) throw new ProductNotFoundError(id);
    if (isDuplicateCode(error)) throw new DuplicateProductCodeError();
    throw error;
  }
}

export async function deleteProduct(companyId: string, id: string): Promise<void> {
  // Images are removed by ON DELETE CASCADE.
  const { count } = await prisma.product.deleteMany({ where: { id, companyId } });
  if (count === 0) throw new ProductNotFoundError(id);
}
