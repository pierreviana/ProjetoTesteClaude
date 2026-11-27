"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/current-user";
import { DuplicateUserEmailError, UserNotFoundError } from "@/lib/users/errors";
import { createUser, deleteUser, updateUser } from "@/lib/users/repository";
import { createUserSchema, toFieldErrors, updateUserSchema, userFormToObject, userIdSchema } from "@/lib/users/schema";
import { USERS_TAG, userTag } from "./cache-tags";
import type { UserFormState } from "./form-state";

// Order in every action: authenticate → validate → business rules → write →
// invalidate cache → redirect. Passwords are never echoed back to the form.

const NOT_FOUND_MESSAGE = "Usuário não encontrado. Ele pode ter sido excluído.";
const UNEXPECTED_MESSAGE = "Não foi possível salvar o usuário. Tente novamente.";

function submittedValues(formData: FormData): { name: string; email: string; active: string } {
  const get = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return { name: get("name"), email: get("email"), active: formData.get("active") === "on" ? "on" : "" };
}

function failureFromError(error: unknown, values: ReturnType<typeof submittedValues>): UserFormState {
  if (error instanceof DuplicateUserEmailError) return { ok: false, fieldErrors: { email: [error.message] }, values };
  if (error instanceof UserNotFoundError) return { ok: false, message: NOT_FOUND_MESSAGE, values };
  console.error("[users] unexpected write error", error);
  return { ok: false, message: UNEXPECTED_MESSAGE, values };
}

export async function createUserAction(_prevState: UserFormState, formData: FormData): Promise<UserFormState> {
  await requireSession();
  const values = submittedValues(formData);
  const parsed = createUserSchema.safeParse(userFormToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };

  try {
    await createUser(parsed.data);
  } catch (error) {
    return failureFromError(error, values);
  }

  updateTag(USERS_TAG);
  redirect("/usuarios");
}

export async function updateUserAction(
  id: unknown,
  _prevState: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const session = await requireSession();
  const values = submittedValues(formData);
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND_MESSAGE, values };
  const parsed = updateUserSchema.safeParse(userFormToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };

  // Business rule: nobody can lock themselves out.
  if (parsedId.data === session.user.id && !parsed.data.active) {
    return { ok: false, fieldErrors: { active: ["Você não pode desativar o próprio usuário"] }, values };
  }

  try {
    await updateUser(parsedId.data, parsed.data, { actorSessionId: session.sessionId });
  } catch (error) {
    return failureFromError(error, values);
  }

  updateTag(USERS_TAG);
  updateTag(userTag(parsedId.data));
  redirect("/usuarios");
}

export async function deleteUserAction(id: unknown): Promise<UserFormState> {
  const session = await requireSession();
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND_MESSAGE };
  if (parsedId.data === session.user.id) {
    return { ok: false, message: "Você não pode excluir o próprio usuário." };
  }

  try {
    await deleteUser(parsedId.data);
  } catch (error) {
    if (error instanceof UserNotFoundError) return { ok: false, message: NOT_FOUND_MESSAGE };
    console.error("[users] unexpected delete error", error);
    return { ok: false, message: "Não foi possível excluir o usuário. Tente novamente." };
  }

  updateTag(USERS_TAG);
  updateTag(userTag(parsedId.data));
  redirect("/usuarios");
}
