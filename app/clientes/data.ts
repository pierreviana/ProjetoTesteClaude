import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { getCustomer, listCustomers, type Customer, type CustomerPage } from "@/lib/customers/repository";
import { CUSTOMERS_TAG, customerTag } from "./cache-tags";

// Cache intent (Cache Components): customer reads are cached with "use cache".
// Why it is safe: every logged-in user may see all customers (no per-user
// scoping), so the cached data is identical for every user. Callers MUST run
// requireSession() before calling these (agent_docs/security.md). Every write goes
// through a Server Action that calls updateTag() on these tags, so users see
// their own changes immediately; cacheLife("hours") only bounds staleness for
// changes made outside the app (e.g. psql).

export async function getCustomersPageCached(query: string, page: number): Promise<CustomerPage> {
  "use cache";
  cacheTag(CUSTOMERS_TAG);
  cacheLife("hours");
  return listCustomers({ query, page });
}

export async function getCustomerCached(id: string): Promise<Customer | null> {
  "use cache";
  cacheTag(CUSTOMERS_TAG, customerTag(id));
  cacheLife("hours");
  return getCustomer(id);
}
