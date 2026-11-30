"use server";

import { updateTag } from "next/cache";
import { isGlobal, requireCompanyContext, userScopeFor, type CompanyContext } from "@/lib/auth/company";
import { navigate } from "@/lib/navigation/server";
import { withScreen } from "@/lib/navigation/state";
import { CompanyNotFoundForUserError, DuplicateUserEmailError, UserHasSalesError, UserNotFoundError } from "@/lib/users/errors";
import { createUser, deleteUser, updateUser } from "@/lib/users/repository";
import { createUserSchema, toFieldErrors, updateUserSchema, userFormToObject, userIdSchema } from "@/lib/users/schema";
import { USERS_TAG, userTag } from "./cache-tags";
import type { UserFormState } from "./form-state";

// Order in every action: authenticate (+ active company) → validate → business
// rules → write → invalidate cache → redirect. Passwords are never echoed back.
//
// Profiles (business-rules.md → Companies): the SERVER decides what an actor
// may set. A company actor always creates/edits EMPRESA users of its own
// company (form fields for role/company are ignored); only global actors
// choose the profile and the company. Reads/writes are limited to the actor's
// UserScope (lib/users/repository.ts).

const NOT_FOUND_MESSAGE = "Usuário não encontrado. Ele pode ter sido excluído.";
const UNEXPECTED_MESSAGE = "Não foi possível salvar o usuário. Tente novamente.";

type SubmittedValues = { name: string; email: string; active: string; role: string; companyId: string };

function submittedValues(formData: FormData): SubmittedValues {
  const get = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    name: get("name"),
    email: get("email"),
    active: formData.get("active") === "on" ? "on" : "",
    role: get("role"),
    companyId: get("companyId"),
  };
}

/** Company actors can only produce EMPRESA users of their own company. */
function applyActorProfile<T extends { role: "GLOBAL" | "EMPRESA"; companyId: string | null }>(context: CompanyContext, data: T): T {
  if (isGlobal(context.session)) return data;
  return { ...data, role: "EMPRESA", companyId: context.company.id };
}

function failureFromError(error: unknown, values: SubmittedValues): UserFormState {
  if (error instanceof DuplicateUserEmailError) return { ok: false, fieldErrors: { email: [error.message] }, values };
  if (error instanceof CompanyNotFoundForUserError) return { ok: false, fieldErrors: { companyId: [error.message] }, values };
  if (error instanceof UserNotFoundError) return { ok: false, message: NOT_FOUND_MESSAGE, values };
  console.error("[users] unexpected write error", error);
  return { ok: false, message: UNEXPECTED_MESSAGE, values };
}

export async function createUserAction(_prevState: UserFormState, formData: FormData): Promise<UserFormState> {
  const context = await requireCompanyContext();
  const values = submittedValues(formData);
  const raw = userFormToObject(formData);
  // Company actors: profile fields are not theirs to choose (validated as such).
  const parsed = createUserSchema.safeParse(isGlobal(context.session) ? raw : { ...raw, role: "EMPRESA", companyId: context.company.id });
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };

  try {
    await createUser(applyActorProfile(context, parsed.data));
  } catch (error) {
    return failureFromError(error, values);
  }

  updateTag(USERS_TAG);
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "usuarios"));
}

export async function updateUserAction(
  id: unknown,
  _prevState: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const context = await requireCompanyContext();
  const { session } = context;
  const values = submittedValues(formData);
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND_MESSAGE, values };
  const raw = userFormToObject(formData);
  const parsed = updateUserSchema.safeParse(isGlobal(session) ? raw : { ...raw, role: "EMPRESA", companyId: context.company.id });
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };
  const data = applyActorProfile(context, parsed.data);

  // Business rules: nobody can lock themselves out — no self-deactivation and
  // no change to one's own profile/company.
  if (parsedId.data === session.user.id) {
    if (!data.active) {
      return { ok: false, fieldErrors: { active: ["Você não pode desativar o próprio usuário"] }, values };
    }
    if (data.role !== session.user.role || data.companyId !== session.user.companyId) {
      return { ok: false, fieldErrors: { role: ["Você não pode alterar o próprio perfil ou empresa"] }, values };
    }
  }

  try {
    await updateUser(userScopeFor(context), parsedId.data, data, { actorSessionId: session.sessionId });
  } catch (error) {
    return failureFromError(error, values);
  }

  updateTag(USERS_TAG);
  updateTag(userTag(parsedId.data));
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "usuarios"));
}

export async function deleteUserAction(id: unknown): Promise<UserFormState> {
  const context = await requireCompanyContext();
  const { session } = context;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND_MESSAGE };
  if (parsedId.data === session.user.id) {
    return { ok: false, message: "Você não pode excluir o próprio usuário." };
  }

  try {
    await deleteUser(userScopeFor(context), parsedId.data);
  } catch (error) {
    if (error instanceof UserNotFoundError) return { ok: false, message: NOT_FOUND_MESSAGE };
    if (error instanceof UserHasSalesError) return { ok: false, message: error.message };
    console.error("[users] unexpected delete error", error);
    return { ok: false, message: "Não foi possível excluir o usuário. Tente novamente." };
  }

  updateTag(USERS_TAG);
  updateTag(userTag(parsedId.data));
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "usuarios"));
}
