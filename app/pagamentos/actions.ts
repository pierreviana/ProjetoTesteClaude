"use server";

import { updateTag } from "next/cache";
import { requireCompanyContext } from "@/lib/auth/company";
import { navigate } from "@/lib/navigation/server";
import { withScreen } from "@/lib/navigation/state";
import { DuplicatePaymentMethodError, PaymentMethodNotFoundError } from "@/lib/payment-methods/errors";
import { createPaymentMethod, deletePaymentMethod, updatePaymentMethod } from "@/lib/payment-methods/repository";
import { paymentMethodFormToObject, paymentMethodIdSchema, paymentMethodSchema, toFieldErrors } from "@/lib/payment-methods/schema";
import { PAYMENT_METHODS_TAG, paymentMethodTag } from "./cache-tags";
import type { PaymentMethodFormState } from "./form-state";

// Public endpoints: session + server-resolved company first, then Zod.

const NOT_FOUND = "Forma de pagamento não encontrada. Ela pode ter sido excluída.";
const UNEXPECTED = "Não foi possível salvar a forma de pagamento. Tente novamente.";

function submittedValues(formData: FormData): Record<string, string> {
  const get = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return { name: get("name"), kind: get("kind"), active: formData.get("active") === "on" ? "on" : "" };
}

function failure(error: unknown, values: Record<string, string>): PaymentMethodFormState {
  if (error instanceof DuplicatePaymentMethodError) return { ok: false, fieldErrors: { name: [error.message] }, values };
  if (error instanceof PaymentMethodNotFoundError) return { ok: false, message: NOT_FOUND, values };
  console.error("[payment-methods] unexpected write error", error);
  return { ok: false, message: UNEXPECTED, values };
}

export async function createPaymentMethodAction(_prev: PaymentMethodFormState, formData: FormData): Promise<PaymentMethodFormState> {
  const { company } = await requireCompanyContext();
  const values = submittedValues(formData);
  const parsed = paymentMethodSchema.safeParse(paymentMethodFormToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };
  try {
    await createPaymentMethod(company.id, parsed.data);
  } catch (error) {
    return failure(error, values);
  }
  updateTag(PAYMENT_METHODS_TAG);
  return navigate((state) => withScreen(state, "pagamentos"));
}

export async function updatePaymentMethodAction(id: unknown, _prev: PaymentMethodFormState, formData: FormData): Promise<PaymentMethodFormState> {
  const { company } = await requireCompanyContext();
  const values = submittedValues(formData);
  const parsedId = paymentMethodIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND, values };
  const parsed = paymentMethodSchema.safeParse(paymentMethodFormToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };
  try {
    await updatePaymentMethod(company.id, parsedId.data, parsed.data);
  } catch (error) {
    return failure(error, values);
  }
  updateTag(PAYMENT_METHODS_TAG);
  updateTag(paymentMethodTag(parsedId.data));
  return navigate((state) => withScreen(state, "pagamentos"));
}

export async function deletePaymentMethodAction(id: unknown): Promise<PaymentMethodFormState> {
  const { company } = await requireCompanyContext();
  const parsedId = paymentMethodIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND };
  try {
    await deletePaymentMethod(company.id, parsedId.data);
  } catch (error) {
    if (error instanceof PaymentMethodNotFoundError) return { ok: false, message: NOT_FOUND };
    console.error("[payment-methods] unexpected delete error", error);
    return { ok: false, message: "Não foi possível excluir a forma de pagamento. Tente novamente." };
  }
  updateTag(PAYMENT_METHODS_TAG);
  updateTag(paymentMethodTag(parsedId.data));
  return navigate((state) => withScreen(state, "pagamentos"));
}
