import "server-only";
import type { SortState } from "@/lib/sorting";

import { cacheLife, cacheTag } from "next/cache";
import type { ProductFilters } from "@/lib/products/filters";
import { getProduct, listProducts, type ProductDetail, type ProductPage } from "@/lib/products/repository";
import { PRODUCTS_TAG, productTag } from "./cache-tags";

// Cache intent (Cache Components): product reads are cached with "use cache".
// companyId is an argument → part of the cache key (no cross-company entries).
// Safe because every logged-in user may see all products (no per-user
// scoping); callers MUST run requireSession() first (agent_docs/security.md). Every write goes through a Server Action that calls
// updateTag() on these tags; cacheLife("hours") only bounds staleness for
// out-of-band writes (seed, psql). DTOs carry no image bytes, so cache entries
// stay small.

// Filters are part of the arguments, so each combination gets its own cache entry.
export async function getProductsPageCached(
  companyId: string,
  query: string,
  page: number,
  filters: ProductFilters,
  sort?: SortState,
): Promise<ProductPage> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");
  return listProducts({ companyId, query, page, filters, sort });
}

export async function getProductCached(companyId: string, id: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag(PRODUCTS_TAG, productTag(id));
  cacheLife("hours");
  return getProduct(companyId, id);
}
