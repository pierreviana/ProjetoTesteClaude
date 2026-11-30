import { z } from "zod";
import { compactParams, firstParam, type SearchParamsRecord } from "../filters/params";
import { UFS } from "./cnpj";

// Companies listing filters. Invalid values are ignored.

const schema = z.object({
  status: z.enum(["ativas", "inativas"]).optional().catch(undefined),
  uf: z.enum(UFS).optional().catch(undefined),
});

export type CompanyFilters = z.output<typeof schema>;

export function parseCompanyFilters(params: SearchParamsRecord | URLSearchParams): CompanyFilters {
  return schema.parse({ status: firstParam(params, "status") || undefined, uf: firstParam(params, "uf") || undefined });
}

export function companyFiltersToParams(filters: CompanyFilters): Record<string, string> {
  return compactParams({ status: filters.status, uf: filters.uf });
}

export function describeCompanyFilters(query: string, filters: CompanyFilters): string | undefined {
  const parts = [query && `Busca: "${query}"`, filters.status && `Status: ${filters.status}`, filters.uf && `UF: ${filters.uf}`].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}
