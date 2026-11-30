import "server-only";
import type { SortState } from "@/lib/sorting";

import { cacheLife, cacheTag } from "next/cache";
import type { SaleFilters } from "@/lib/sales/filters";
import { listSales, listSellerOptions, type SalePage } from "@/lib/sales/repository";
import { SALES_TAG } from "./cache-tags";
import { USERS_TAG } from "../usuarios/cache-tags";

// Cache intent: closed sales are visible to every user of the company;
// companyId is an argument → part of the cache key and never change after closing; finalize/cancel call
// updateTag(SALES_TAG). The CPF in these rows is masked before display.
// Callers MUST run requireSession() first. (The open sale/PDV is never cached.)

export async function getSalesPageCached(
  companyId: string,
  query: string,
  page: number,
  filters: SaleFilters,
  sort?: SortState,
): Promise<SalePage> {
  "use cache";
  cacheTag(SALES_TAG);
  cacheLife("hours");
  return listSales({ companyId, query, page, filters, sort });
}

export async function getSellerOptionsCached(companyId: string): Promise<{ id: string; name: string }[]> {
  "use cache";
  cacheTag(USERS_TAG);
  cacheLife("hours");
  return listSellerOptions(companyId);
}
