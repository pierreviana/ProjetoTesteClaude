import { z } from "zod";
import { compactParams, firstParam, type SearchParamsRecord } from "../filters/params";

// List filters for customers (agent_docs/business-rules.md → List filters).
// Invalid values are ignored (`.catch`), never an error.

const schema = z.object({
  status: z.enum(["ativos", "inativos"]).optional().catch(undefined),
  telefone: z.enum(["com", "sem"]).optional().catch(undefined),
});

export type CustomerFilters = z.output<typeof schema>;

export function parseCustomerFilters(params: SearchParamsRecord | URLSearchParams): CustomerFilters {
  return schema.parse({ status: firstParam(params, "status"), telefone: firstParam(params, "telefone") });
}

export function customerFiltersToParams(filters: CustomerFilters): Record<string, string> {
  return compactParams({ status: filters.status, telefone: filters.telefone });
}

/** Human description for report headers, e.g. 'Busca: "ana" · Status: ativos'. */
export function describeCustomerFilters(query: string, filters: CustomerFilters): string | undefined {
  const parts = [
    query && `Busca: "${query}"`,
    filters.status && `Status: ${filters.status}`,
    filters.telefone && `Telefone: ${filters.telefone === "com" ? "com telefone" : "sem telefone"}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}
