import { z } from "zod";
import { compactParams, firstParam, type SearchParamsRecord } from "../filters/params";
import { formatPrice, normalizePrice } from "./price";
import { PRODUCT_UNITS, PRODUCT_UNIT_LABELS, type ProductUnitCode } from "./units";

// List filters for products. Price bounds accept the form formats ("1.234,56")
// and are kept as canonical decimal strings ("1234.56"); invalid → ignored.

const price = z
  .string()
  .optional()
  .transform((value) => (value ? (normalizePrice(value) ?? undefined) : undefined))
  .catch(undefined);

const schema = z.object({
  unidade: z.enum(PRODUCT_UNITS).optional().catch(undefined),
  precoMin: price,
  precoMax: price,
  imagem: z.enum(["com", "sem"]).optional().catch(undefined),
});

export interface ProductFilters {
  unidade?: ProductUnitCode;
  /** Canonical decimal string, e.g. "10.00". */
  precoMin?: string;
  precoMax?: string;
  imagem?: "com" | "sem";
}

export function parseProductFilters(params: SearchParamsRecord | URLSearchParams): ProductFilters {
  return schema.parse({
    unidade: firstParam(params, "unidade"),
    precoMin: firstParam(params, "precoMin"),
    precoMax: firstParam(params, "precoMax"),
    imagem: firstParam(params, "imagem"),
  });
}

export function productFiltersToParams(filters: ProductFilters): Record<string, string> {
  return compactParams({
    unidade: filters.unidade,
    // Back to the input format so the URL matches what the user typed.
    precoMin: filters.precoMin?.replace(".", ","),
    precoMax: filters.precoMax?.replace(".", ","),
    imagem: filters.imagem,
  });
}

export function describeProductFilters(query: string, filters: ProductFilters): string | undefined {
  const parts = [
    query && `Busca: "${query}"`,
    filters.unidade && `Unidade: ${PRODUCT_UNIT_LABELS[filters.unidade]}`,
    filters.precoMin && `Preço mín.: ${formatPrice(filters.precoMin)}`,
    filters.precoMax && `Preço máx.: ${formatPrice(filters.precoMax)}`,
    filters.imagem && `Imagem: ${filters.imagem === "com" ? "com imagem" : "sem imagem"}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}
