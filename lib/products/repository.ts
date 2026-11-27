import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { ProductNotFoundError } from "./errors";
import type { ValidImage } from "./images";
import type { ProductInput } from "./schema";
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
  price: string;
  unit: ProductUnitCode;
  coverImageId: string | null;
}

export interface ProductDetail {
  id: string;
  name: string;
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

export interface ListProductsParams {
  query?: string;
  page?: number;
}

function isNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}

export async function listProducts({ query, page = 1 }: ListProductsParams = {}): Promise<ProductPage> {
  const term = query?.trim() ?? "";
  const where: Prisma.ProductWhereInput = term
    ? { name: { contains: term, mode: "insensitive" } }
    : {};
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;

  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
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

export async function getProduct(id: string): Promise<ProductDetail | null> {
  const row = await prisma.product.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      unit: true,
      images: { select: { id: true, position: true }, orderBy: { position: "asc" } },
    },
  });
  if (!row) return null;
  return { ...row, price: row.price.toFixed(2) };
}

export async function getProductImage(id: string): Promise<ProductImageFile | null> {
  return prisma.productImage.findUnique({
    where: { id },
    select: { mimeType: true, size: true, data: true },
  });
}

export async function createProduct(data: ProductInput, images: ImageSlotChange[]): Promise<string> {
  const created = await prisma.product.create({
    data: {
      ...data,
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
  id: string,
  data: ProductInput,
  images: ImageSlotChange[],
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data, select: { id: true } });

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
    throw error;
  }
}

export async function deleteProduct(id: string): Promise<void> {
  try {
    // Images are removed by ON DELETE CASCADE.
    await prisma.product.delete({ where: { id }, select: { id: true } });
  } catch (error) {
    if (isNotFound(error)) throw new ProductNotFoundError(id);
    throw error;
  }
}
