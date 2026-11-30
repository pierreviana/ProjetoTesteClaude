import { z } from "zod";
import { compactParams, firstParam, type SearchParamsRecord } from "../filters/params";

// Sales listing filters (business-rules.md → Sales listing). Invalid values are ignored.

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00-03:00`)))
  .optional()
  .catch(undefined);

const schema = z.object({
  status: z.enum(["finalizadas", "canceladas"]).optional().catch(undefined),
  vendedor: z.cuid().optional().catch(undefined),
  de: isoDate,
  ate: isoDate,
});

export type SaleFilters = z.output<typeof schema>;

export function parseSaleFilters(params: SearchParamsRecord | URLSearchParams): SaleFilters {
  return schema.parse({
    status: firstParam(params, "status") || undefined,
    vendedor: firstParam(params, "vendedor") || undefined,
    de: firstParam(params, "de") || undefined,
    ate: firstParam(params, "ate") || undefined,
  });
}

export function saleFiltersToParams(filters: SaleFilters): Record<string, string> {
  return compactParams({ status: filters.status, vendedor: filters.vendedor, de: filters.de, ate: filters.ate });
}

/** Day bounds in São Paulo (UTC−3, no DST since 2019): [from 00:00, to+1 00:00). */
export function saleDateRange(filters: SaleFilters): { gte?: Date; lt?: Date } {
  const range: { gte?: Date; lt?: Date } = {};
  if (filters.de) range.gte = new Date(`${filters.de}T00:00:00-03:00`);
  if (filters.ate) range.lt = new Date(new Date(`${filters.ate}T00:00:00-03:00`).getTime() + 86_400_000);
  return range;
}

function brDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

export function describeSaleFilters(query: string, filters: SaleFilters, sellerName?: string): string | undefined {
  const parts = [
    query && `Busca: "${query}"`,
    filters.status && `Status: ${filters.status}`,
    filters.vendedor && `Vendedor: ${sellerName ?? "selecionado"}`,
    filters.de && `De: ${brDate(filters.de)}`,
    filters.ate && `Até: ${brDate(filters.ate)}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}
