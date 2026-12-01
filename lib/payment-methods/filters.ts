import { z } from "zod";
import { compactParams, firstParam, type SearchParamsRecord } from "../filters/params";
import { PAYMENT_KINDS, PAYMENT_KIND_LABELS } from "./kinds";

// List filters for payment methods. Invalid values are ignored.

const schema = z.object({
  status: z.enum(["ativos", "inativos"]).optional().catch(undefined),
  tipo: z.enum(PAYMENT_KINDS).optional().catch(undefined),
});

export type PaymentMethodFilters = z.output<typeof schema>;

export function parsePaymentMethodFilters(params: SearchParamsRecord | URLSearchParams): PaymentMethodFilters {
  return schema.parse({ status: firstParam(params, "status"), tipo: firstParam(params, "tipo") });
}

export function paymentMethodFiltersToParams(filters: PaymentMethodFilters): Record<string, string> {
  return compactParams({ status: filters.status, tipo: filters.tipo });
}

export function describePaymentMethodFilters(query: string, filters: PaymentMethodFilters): string | undefined {
  const parts = [
    query && `Busca: "${query}"`,
    filters.status && `Status: ${filters.status}`,
    filters.tipo && `Tipo: ${PAYMENT_KIND_LABELS[filters.tipo]}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}
