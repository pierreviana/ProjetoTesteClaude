import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import type { PaymentMethodFilters } from "@/lib/payment-methods/filters";
import {
  getPaymentMethod,
  listActivePaymentMethods,
  listPaymentMethods,
  type PaymentMethod,
  type PaymentMethodPage,
} from "@/lib/payment-methods/repository";
import type { SortState } from "@/lib/sorting";
import { PAYMENT_METHODS_TAG, paymentMethodTag } from "./cache-tags";

// Cache intent: payment methods are company data visible to every user of the
// company; companyId is an argument (part of the key). Writes call updateTag.
// Callers MUST run requireCompanyContext() first.

export async function getPaymentMethodsPageCached(
  companyId: string,
  query: string,
  page: number,
  filters: PaymentMethodFilters,
  sort?: SortState,
): Promise<PaymentMethodPage> {
  "use cache";
  cacheTag(PAYMENT_METHODS_TAG);
  cacheLife("hours");
  return listPaymentMethods({ companyId, query, page, filters, sort });
}

export async function getPaymentMethodCached(companyId: string, id: string): Promise<PaymentMethod | null> {
  "use cache";
  cacheTag(PAYMENT_METHODS_TAG, paymentMethodTag(id));
  cacheLife("hours");
  return getPaymentMethod(companyId, id);
}

export async function getActivePaymentMethodsCached(companyId: string): Promise<Awaited<ReturnType<typeof listActivePaymentMethods>>> {
  "use cache";
  cacheTag(PAYMENT_METHODS_TAG);
  cacheLife("hours");
  return listActivePaymentMethods(companyId);
}
