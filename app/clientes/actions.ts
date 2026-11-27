"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/current-user";
import { CustomerNotFoundError, DuplicateEmailError } from "@/lib/customers/errors";
import {
  createCustomer,
  deleteCustomer,
  updateCustomer,
} from "@/lib/customers/repository";
import {
  createCustomerSchema,
  customerFormToObject,
  customerIdSchema,
  toFieldErrors,
  updateCustomerSchema,
} from "@/lib/customers/schema";
import { CUSTOMERS_TAG, customerTag } from "./cache-tags";
import type { CustomerFormState } from "./form-state";

// Server Actions are public endpoints (gotchas #2/#11/#5): every action first
// requires a valid session (proxy.ts is only an optimistic check), then
// validates its input with Zod before touching data.

const NOT_FOUND_MESSAGE = "Cliente não encontrado. Ele pode ter sido excluído.";
const UNEXPECTED_MESSAGE = "Não foi possível salvar o cliente. Tente novamente.";

function submittedValues(formData: FormData): Record<string, string> {
  const get = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    name: get("name"),
    email: get("email"),
    phone: get("phone"),
    active: formData.get("active") === "on" ? "on" : "",
  };
}

function failureFromError(error: unknown, values: Record<string, string>): CustomerFormState {
  if (error instanceof DuplicateEmailError) {
    return { ok: false, fieldErrors: { email: [error.message] }, values };
  }
  if (error instanceof CustomerNotFoundError) {
    return { ok: false, message: NOT_FOUND_MESSAGE, values };
  }
  // Unknown errors are logged server-side; the client gets a generic message.
  console.error("[customers] unexpected write error", error);
  return { ok: false, message: UNEXPECTED_MESSAGE, values };
}

export async function createCustomerAction(
  _prevState: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  await requireSession();
  const values = submittedValues(formData);
  const parsed = createCustomerSchema.safeParse(customerFormToObject(formData));
  if (!parsed.success) {
    return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };
  }

  try {
    await createCustomer(parsed.data);
  } catch (error) {
    return failureFromError(error, values);
  }

  updateTag(CUSTOMERS_TAG);
  redirect("/clientes"); // throws: must stay outside try/catch
}

export async function updateCustomerAction(
  id: unknown,
  _prevState: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  await requireSession();
  const values = submittedValues(formData);
  const parsedId = customerIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { ok: false, message: NOT_FOUND_MESSAGE, values };
  }
  const parsed = updateCustomerSchema.safeParse(customerFormToObject(formData));
  if (!parsed.success) {
    return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };
  }

  try {
    await updateCustomer(parsedId.data, parsed.data);
  } catch (error) {
    return failureFromError(error, values);
  }

  updateTag(CUSTOMERS_TAG);
  updateTag(customerTag(parsedId.data));
  redirect("/clientes");
}

export async function deleteCustomerAction(id: unknown): Promise<CustomerFormState> {
  await requireSession();
  const parsedId = customerIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { ok: false, message: NOT_FOUND_MESSAGE };
  }

  try {
    await deleteCustomer(parsedId.data);
  } catch (error) {
    if (error instanceof CustomerNotFoundError) {
      return { ok: false, message: NOT_FOUND_MESSAGE };
    }
    console.error("[customers] unexpected delete error", error);
    return { ok: false, message: "Não foi possível excluir o cliente. Tente novamente." };
  }

  updateTag(CUSTOMERS_TAG);
  updateTag(customerTag(parsedId.data));
  redirect("/clientes");
}
