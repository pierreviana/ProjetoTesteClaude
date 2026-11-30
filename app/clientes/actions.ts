"use server";

import { updateTag } from "next/cache";
import { requireCompanyContext } from "@/lib/auth/company";
import { navigate } from "@/lib/navigation/server";
import { withScreen } from "@/lib/navigation/state";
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
// requires a valid session and the server-resolved active company (every
// write is scoped to it — security.md → Multi-company isolation), then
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
  const { company } = await requireCompanyContext();
  const values = submittedValues(formData);
  const parsed = createCustomerSchema.safeParse(customerFormToObject(formData));
  if (!parsed.success) {
    return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };
  }

  try {
    await createCustomer(company.id, parsed.data);
  } catch (error) {
    return failureFromError(error, values);
  }

  updateTag(CUSTOMERS_TAG);
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "clientes"));
}

export async function updateCustomerAction(
  id: unknown,
  _prevState: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const { company } = await requireCompanyContext();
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
    await updateCustomer(company.id, parsedId.data, parsed.data);
  } catch (error) {
    return failureFromError(error, values);
  }

  updateTag(CUSTOMERS_TAG);
  updateTag(customerTag(parsedId.data));
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "clientes"));
}

export async function deleteCustomerAction(id: unknown): Promise<CustomerFormState> {
  const { company } = await requireCompanyContext();
  const parsedId = customerIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { ok: false, message: NOT_FOUND_MESSAGE };
  }

  try {
    await deleteCustomer(company.id, parsedId.data);
  } catch (error) {
    if (error instanceof CustomerNotFoundError) {
      return { ok: false, message: NOT_FOUND_MESSAGE };
    }
    console.error("[customers] unexpected delete error", error);
    return { ok: false, message: "Não foi possível excluir o cliente. Tente novamente." };
  }

  updateTag(CUSTOMERS_TAG);
  updateTag(customerTag(parsedId.data));
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "clientes"));
}
