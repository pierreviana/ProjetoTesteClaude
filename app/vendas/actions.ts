"use server";

import { refresh, updateTag } from "next/cache";
import { requireCompanyContext } from "@/lib/auth/company";
import { SaleError } from "@/lib/sales/errors";
import { addSaleItem, cancelSale, finalizeSale, removeSaleItem, updateSaleHeader, type FinalizeResult } from "@/lib/sales/repository";
import { finalizePaymentsSchema } from "@/lib/sales/payments-schema";
import { formatPrice } from "@/lib/products/price";
import { formToObject, saleHeaderSchema, saleItemSchema, toFieldErrors } from "@/lib/sales/schema";
import { SALES_TAG } from "./cache-tags";
import type { SaleActionState } from "./form-state";

// PDV actions (business-rules.md → Sales). Order: authenticate → validate →
// write → refresh the screen. They always act on the *session operator's*
// open sale in the server-resolved active company; no sale or company id is
// accepted from the browser. The CPF is never logged.
// Sales data is not cached, so refresh() re-renders the single page.

const UNEXPECTED = "Não foi possível concluir. Tente novamente.";

function failure(error: unknown, scope: string): SaleActionState {
  if (error instanceof SaleError) return { ok: false, message: error.message, at: Date.now() };
  console.error(`[sales] unexpected ${scope} error`, error instanceof Error ? error.message : "unknown");
  return { ok: false, message: UNEXPECTED, at: Date.now() };
}

export async function updateSaleHeaderAction(_prev: SaleActionState, formData: FormData): Promise<SaleActionState> {
  const { session, company } = await requireCompanyContext();
  const parsed = saleHeaderSchema.safeParse(formToObject(formData, ["customerId", "sellerId", "cpf"]));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), at: Date.now() };
  try {
    await updateSaleHeader(session.user.id, company.id, parsed.data);
  } catch (error) {
    return failure(error, "header");
  }
  refresh();
  return { ok: true, at: Date.now() };
}

export async function addSaleItemAction(_prev: SaleActionState, formData: FormData): Promise<SaleActionState> {
  const { session, company } = await requireCompanyContext();
  const parsed = saleItemSchema.safeParse(formToObject(formData, ["productId", "quantity", "discountPercent", "discountAmount"]));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), at: Date.now() };
  try {
    await addSaleItem(session.user.id, company.id, parsed.data);
  } catch (error) {
    return failure(error, "add item");
  }
  refresh();
  return { ok: true, at: Date.now() };
}

/** Removes an item of my open sale; `null` = the last item (F6). */
export async function removeSaleItemAction(itemId: unknown): Promise<SaleActionState> {
  const { session, company } = await requireCompanyContext();
  const id = typeof itemId === "string" && /^c[^\s-]{8,}$/i.test(itemId) ? itemId : null;
  if (itemId != null && id === null) return { ok: false, message: "Item inválido.", at: Date.now() };
  try {
    await removeSaleItem(session.user.id, company.id, id);
  } catch (error) {
    return failure(error, "remove item");
  }
  refresh();
  return { ok: true, at: Date.now() };
}

/** F2: closes my open sale with its payments ([{ methodId, amount }]). */
export async function finalizeSaleAction(payments: unknown): Promise<SaleActionState> {
  const { session, company } = await requireCompanyContext();
  const parsed = finalizePaymentsSchema.safeParse(payments);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Pagamento inválido.", at: Date.now() };
  }
  let result: FinalizeResult;
  try {
    result = await finalizeSale(session.user.id, company.id, parsed.data);
  } catch (error) {
    return failure(error, "finalize");
  }
  updateTag(SALES_TAG); // the sale now appears in the listing
  refresh();
  const change = result.change !== "0.00" ? ` Troco: ${formatPrice(result.change)}.` : "";
  return { ok: true, message: `Venda ${String(result.number).padStart(6, "0")} finalizada.${change}`, at: Date.now() };
}

export async function cancelSaleAction(): Promise<SaleActionState> {
  const { session, company } = await requireCompanyContext();
  let number: number;
  try {
    number = await cancelSale(session.user.id, company.id);
  } catch (error) {
    return failure(error, "cancel");
  }
  updateTag(SALES_TAG);
  refresh();
  return { ok: true, message: `Venda ${String(number).padStart(6, "0")} cancelada.`, at: Date.now() };
}
