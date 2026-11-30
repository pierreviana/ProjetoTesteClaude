import "server-only";
import type { SortState } from "@/lib/sorting";

import { cacheLife, cacheTag } from "next/cache";
import type { CustomerFilters } from "@/lib/customers/filters";
import { getCustomer, listCustomers, type Customer, type CustomerPage } from "@/lib/customers/repository";
import { CUSTOMERS_TAG, customerTag } from "./cache-tags";

// Cache intent (Cache Components): customer reads are cached with "use cache".
// companyId is an ARGUMENT, so it is part of the cache key: two companies never
// share an entry (security.md → Multi-company isolation).
// Why it is safe: every logged-in user may see all customers (no per-user
// scoping), so the cached data is identical for every user. Callers MUST run
// requireSession() before calling these (agent_docs/security.md). Every write goes
// through a Server Action that calls updateTag() on these tags, so users see
// their own changes immediately; cacheLife("hours") only bounds staleness for
// changes made outside the app (e.g. psql).

// Filters are part of the arguments, so each combination gets its own cache entry.
export async function getCustomersPageCached(
  companyId: string,
  query: string,
  page: number,
  filters: CustomerFilters,
  sort?: SortState,
): Promise<CustomerPage> {
  "use cache";
  cacheTag(CUSTOMERS_TAG);
  cacheLife("hours");
  return listCustomers({ companyId, query, page, filters, sort });
}

export async function getCustomerCached(companyId: string, id: string): Promise<Customer | null> {
  "use cache";
  cacheTag(CUSTOMERS_TAG, customerTag(id));
  cacheLife("hours");
  return getCustomer(companyId, id);
}
