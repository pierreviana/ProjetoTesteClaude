import "server-only";
import type { SortState } from "@/lib/sorting";

import { cacheLife, cacheTag } from "next/cache";
import type { UserFilters } from "@/lib/users/filters";
import { getUser, listCompanyOptions, listUsers, type UserPage, type UserScope, type UserSummary } from "@/lib/users/repository";
import { COMPANIES_TAG } from "../empresas/cache-tags";
import { USERS_TAG, userTag } from "./cache-tags";

// Cache intent: same reasoning as customers/products — the actor's scope
// (global/company + companyId) is an argument, so it is part of the cache key.
// Previously: — every logged-in user may
// see the user list (no roles), DTOs never include the password hash, and
// callers MUST run requireSession() first. Writes (and logins, which change
// lastLoginAt) call updateTag(USERS_TAG).

// Filters are part of the arguments, so each combination gets its own cache entry.
export async function getUsersPageCached(
  scope: UserScope,
  query: string,
  page: number,
  filters: UserFilters,
  sort?: SortState,
): Promise<UserPage> {
  "use cache";
  cacheTag(USERS_TAG);
  cacheLife("hours");
  return listUsers({ scope, query, page, filters, sort });
}

export async function getUserCached(scope: UserScope, id: string): Promise<UserSummary | null> {
  "use cache";
  cacheTag(USERS_TAG, userTag(id));
  cacheLife("hours");
  return getUser(scope, id);
}

export async function getCompanyOptionsCached(): Promise<{ id: string; name: string }[]> {
  "use cache";
  cacheTag(COMPANIES_TAG);
  cacheLife("hours");
  return listCompanyOptions();
}
