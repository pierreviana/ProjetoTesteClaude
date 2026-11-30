"use server";

import { updateTag } from "next/cache";
import { requireGlobalSession } from "@/lib/auth/company";
import { CompanyInUseError, CompanyNotFoundError, DuplicateCnpjError } from "@/lib/companies/errors";
import { createCompany, deleteCompany, updateCompany } from "@/lib/companies/repository";
import { companyFormToObject, companyIdSchema, companySchema, toFieldErrors } from "@/lib/companies/schema";
import { navigate } from "@/lib/navigation/server";
import { withScreen } from "@/lib/navigation/state";
import { COMPANIES_TAG, companyTag } from "./cache-tags";
import type { CompanyFormState } from "./form-state";

// Companies are managed by GLOBAL users only (business-rules.md → Companies).
// Order: authenticate as global → validate → write → invalidate → navigate.

const NOT_FOUND = "Empresa não encontrada. Ela pode ter sido excluída.";
const UNEXPECTED = "Não foi possível salvar a empresa. Tente novamente.";

function submittedValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  });
  return values;
}

function failure(error: unknown, values: Record<string, string>): CompanyFormState {
  if (error instanceof DuplicateCnpjError) return { ok: false, fieldErrors: { cnpj: [error.message] }, values };
  if (error instanceof CompanyNotFoundError) return { ok: false, message: NOT_FOUND, values };
  console.error("[companies] unexpected write error", error instanceof Error ? error.message : "unknown");
  return { ok: false, message: UNEXPECTED, values };
}

export async function createCompanyAction(_prev: CompanyFormState, formData: FormData): Promise<CompanyFormState> {
  await requireGlobalSession();
  const values = submittedValues(formData);
  const parsed = companySchema.safeParse(companyFormToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };
  try {
    await createCompany(parsed.data);
  } catch (error) {
    return failure(error, values);
  }
  updateTag(COMPANIES_TAG);
  return navigate((state) => withScreen(state, "empresas"));
}

export async function updateCompanyAction(id: unknown, _prev: CompanyFormState, formData: FormData): Promise<CompanyFormState> {
  await requireGlobalSession();
  const values = submittedValues(formData);
  const parsedId = companyIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND, values };
  const parsed = companySchema.safeParse(companyFormToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };
  try {
    await updateCompany(parsedId.data, parsed.data);
  } catch (error) {
    return failure(error, values);
  }
  updateTag(COMPANIES_TAG);
  updateTag(companyTag(parsedId.data));
  return navigate((state) => withScreen(state, "empresas"));
}

export async function deleteCompanyAction(id: unknown): Promise<CompanyFormState> {
  await requireGlobalSession();
  const parsedId = companyIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND };
  try {
    await deleteCompany(parsedId.data);
  } catch (error) {
    if (error instanceof CompanyNotFoundError) return { ok: false, message: NOT_FOUND };
    if (error instanceof CompanyInUseError) return { ok: false, message: error.message };
    console.error("[companies] unexpected delete error", error instanceof Error ? error.message : "unknown");
    return { ok: false, message: "Não foi possível excluir a empresa. Tente novamente." };
  }
  updateTag(COMPANIES_TAG);
  updateTag(companyTag(parsedId.data));
  return navigate((state) => withScreen(state, "empresas"));
}
