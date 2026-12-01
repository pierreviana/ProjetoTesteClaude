"use server";

import { z } from "zod";
import { requireSession } from "@/lib/auth/current-user";
import { customerFiltersToParams, parseCustomerFilters } from "@/lib/customers/filters";
import { navigate } from "@/lib/navigation/server";
import { ENTITIES, LIST_VIEWS, SCREENS, listStateOf, type Entity, withList, withScreen } from "@/lib/navigation/state";
import { nextSort } from "@/lib/sorting";
import { parseProductFilters, productFiltersToParams } from "@/lib/products/filters";
import { parseSaleFilters, saleFiltersToParams } from "@/lib/sales/filters";
import { companyFiltersToParams, parseCompanyFilters } from "@/lib/companies/filters";
import { dashboardFiltersToParams, parseDashboardFilters } from "@/lib/sales/dashboard-period";
import { parsePaymentMethodFilters, paymentMethodFiltersToParams } from "@/lib/payment-methods/filters";
import { parseUserFilters, userFiltersToParams } from "@/lib/users/filters";

// Navigation is done by Server Actions instead of links, so the address bar
// never changes. They are public endpoints too: every argument is validated,
// and they require a session (otherwise "/" shows the login screen anyway).

const entitySchema = z.enum(ENTITIES);

export async function goToScreenAction(screen: unknown, id?: unknown): Promise<void> {
  await requireSession();
  const parsedScreen = z.enum(SCREENS).catch("home").parse(screen);
  const parsedId = z.cuid().optional().catch(undefined).parse(id);
  await navigate((state) => withScreen(state, parsedScreen, parsedId));
}

const FILTER_SERIALIZERS: Record<Entity, (formData: FormData) => Record<string, string>> = {
  clientes: (formData) => customerFiltersToParams(parseCustomerFilters(formDataToRecord(formData))),
  produtos: (formData) => productFiltersToParams(parseProductFilters(formDataToRecord(formData))),
  usuarios: (formData) => userFiltersToParams(parseUserFilters(formDataToRecord(formData))),
  vendas: (formData) => saleFiltersToParams(parseSaleFilters(formDataToRecord(formData))),
  empresas: (formData) => companyFiltersToParams(parseCompanyFilters(formDataToRecord(formData))),
  pagamentos: (formData) => paymentMethodFiltersToParams(parsePaymentMethodFilters(formDataToRecord(formData))),
  dashboard: (formData) => dashboardFiltersToParams(parseDashboardFilters(formDataToRecord(formData))),
};

function formDataToRecord(formData: FormData): Record<string, string> {
  const record: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === "string" && !key.startsWith("$")) record[key] = value;
  });
  return record;
}

export async function applyListFiltersAction(entity: unknown, formData: FormData): Promise<void> {
  await requireSession();
  const parsedEntity = entitySchema.parse(entity);
  const rawQuery = formData.get("q");
  const q = (typeof rawQuery === "string" ? rawQuery : "").trim().slice(0, 120);
  const filters = FILTER_SERIALIZERS[parsedEntity](formData);
  // A new search always starts on page 1; the view is kept.
  await navigate((state) => withList(withScreen(state, parsedEntity), parsedEntity, { q, filters, page: 1 }));
}

export async function clearListFiltersAction(entity: unknown): Promise<void> {
  await requireSession();
  const parsedEntity = entitySchema.parse(entity);
  await navigate((state) => withList(withScreen(state, parsedEntity), parsedEntity, { q: "", filters: {}, page: 1 }));
}

export async function setListPageAction(entity: unknown, page: unknown): Promise<void> {
  await requireSession();
  const parsedEntity = entitySchema.parse(entity);
  const parsedPage = z.number().int().min(1).max(100_000).catch(1).parse(page);
  await navigate((state) => withList(withScreen(state, parsedEntity), parsedEntity, { page: parsedPage }));
}

/** Header click: same column flips asc/desc, new column starts asc; back to page 1. */
export async function setListSortAction(entity: unknown, field: unknown): Promise<void> {
  await requireSession();
  const parsedEntity = entitySchema.parse(entity);
  const parsedField = z.string().regex(/^[a-z]{1,30}$/).safeParse(field);
  if (!parsedField.success) return;
  await navigate((state) =>
    withList(withScreen(state, parsedEntity), parsedEntity, {
      sort: nextSort(listStateOf(state, parsedEntity).sort, parsedField.data),
      page: 1,
    }),
  );
}

export async function setListViewAction(entity: unknown, view: unknown): Promise<void> {
  await requireSession();
  const parsedEntity = entitySchema.parse(entity);
  const parsedView = z.enum(LIST_VIEWS).catch("cartoes").parse(view);
  await navigate((state) => withList(withScreen(state, parsedEntity), parsedEntity, { view: parsedView }));
}
