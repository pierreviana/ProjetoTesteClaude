import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { getUser, listUsers, type UserPage, type UserSummary } from "@/lib/users/repository";
import { USERS_TAG, userTag } from "./cache-tags";

// Cache intent: same reasoning as customers/products — every logged-in user may
// see the user list (no roles), DTOs never include the password hash, and
// callers MUST run requireSession() first. Writes (and logins, which change
// lastLoginAt) call updateTag(USERS_TAG).

export async function getUsersPageCached(query: string, page: number): Promise<UserPage> {
  "use cache";
  cacheTag(USERS_TAG);
  cacheLife("hours");
  return listUsers({ query, page });
}

export async function getUserCached(id: string): Promise<UserSummary | null> {
  "use cache";
  cacheTag(USERS_TAG, userTag(id));
  cacheLife("hours");
  return getUser(id);
}
