import "server-only";
import type { SortState } from "@/lib/sorting";

import { cacheLife, cacheTag } from "next/cache";
import type { CompanyFilters } from "@/lib/companies/filters";
import { getCompany, listCompanies, listCompanyChoices, type CompanyPage, type CompanySummary } from "@/lib/companies/repository";
import { COMPANIES_TAG, companyTag } from "./cache-tags";

// Cache intent: the companies list is the same for every GLOBAL user (only
// globals can reach it — callers MUST run requireGlobalSession() first).
// Writes call updateTag(COMPANIES_TAG).

export async function getCompaniesPageCached(
  query: string,
  page: number,
  filters: CompanyFilters,
  sort?: SortState,
): Promise<CompanyPage> {
  "use cache";
  cacheTag(COMPANIES_TAG);
  cacheLife("hours");
  return listCompanies({ query, page, filters, sort });
}

export async function getCompanyCached(id: string): Promise<CompanySummary | null> {
  "use cache";
  cacheTag(COMPANIES_TAG, companyTag(id));
  cacheLife("hours");
  return getCompany(id);
}

export async function getCompanyChoicesCached(): Promise<Awaited<ReturnType<typeof listCompanyChoices>>> {
  "use cache";
  cacheTag(COMPANIES_TAG);
  cacheLife("hours");
  return listCompanyChoices();
}
