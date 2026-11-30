import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import type { DayRange } from "@/lib/sales/dashboard-period";
import { getSalesDashboard, type SalesDashboard } from "@/lib/sales/dashboard";
import { SALES_TAG } from "../vendas/cache-tags";

// Cache intent: aggregates of closed sales of ONE company (companyId is an
// argument → part of the cache key; never shared between companies).
// Finalize/cancel call updateTag(SALES_TAG); "minutes" also rolls "today" over.
// Callers MUST run requireCompanyContext() first.
export async function getSalesDashboardCached(
  companyId: string,
  current: DayRange,
  previous: DayRange,
  sellerId: string | undefined,
): Promise<SalesDashboard> {
  "use cache";
  cacheTag(SALES_TAG);
  cacheLife("minutes");
  // Dates cross the cache boundary serialized; rebuild them.
  const revive = (range: DayRange): DayRange => ({ ...range, from: new Date(range.from), to: new Date(range.to) });
  return getSalesDashboard(companyId, revive(current), revive(previous), sellerId);
}
