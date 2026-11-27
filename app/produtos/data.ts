import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { getProduct, listProducts, type ProductDetail, type ProductPage } from "@/lib/products/repository";
import { PRODUCTS_TAG, productTag } from "./cache-tags";

// Cache intent (Cache Components): product reads are cached with "use cache".
// Safe because every logged-in user may see all products (no per-user
// scoping); callers MUST run requireSession() first (agent_docs/security.md). Every write goes through a Server Action that calls
// updateTag() on these tags; cacheLife("hours") only bounds staleness for
// out-of-band writes (seed, psql). DTOs carry no image bytes, so cache entries
// stay small.

export async function getProductsPageCached(query: string, page: number): Promise<ProductPage> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");
  return listProducts({ query, page });
}

export async function getProductCached(id: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag(PRODUCTS_TAG, productTag(id));
  cacheLife("hours");
  return getProduct(id);
}
