import { z } from "zod";
import { compactParams, firstParam, type SearchParamsRecord } from "../filters/params";

// List filters for users. "recente" = logged in within the last 30 days.

export const RECENT_LOGIN_DAYS = 30;

const schema = z.object({
  status: z.enum(["ativos", "inativos"]).optional().catch(undefined),
  acesso: z.enum(["nunca", "recente"]).optional().catch(undefined),
});

export type UserFilters = z.output<typeof schema>;

export function parseUserFilters(params: SearchParamsRecord | URLSearchParams): UserFilters {
  return schema.parse({ status: firstParam(params, "status"), acesso: firstParam(params, "acesso") });
}

export function userFiltersToParams(filters: UserFilters): Record<string, string> {
  return compactParams({ status: filters.status, acesso: filters.acesso });
}

export function describeUserFilters(query: string, filters: UserFilters): string | undefined {
  const parts = [
    query && `Busca: "${query}"`,
    filters.status && `Status: ${filters.status}`,
    filters.acesso && `Acesso: ${filters.acesso === "nunca" ? "nunca entrou" : `últimos ${RECENT_LOGIN_DAYS} dias`}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}
