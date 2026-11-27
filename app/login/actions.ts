"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { deleteSessionCookie, setSessionCookie } from "@/lib/auth/cookie";
import { getCurrentSession } from "@/lib/auth/current-user";
import { authenticate } from "@/lib/auth/login";
import { safeNextPath } from "@/lib/auth/redirect";
import { createSession, invalidateSession } from "@/lib/auth/session";
import { loginSchema, toFieldErrors } from "@/lib/users/schema";
import { USERS_TAG } from "../usuarios/cache-tags";
import type { LoginFormState } from "./form-state";

const INVALID_CREDENTIALS = "E-mail ou senha inválidos.";

export async function loginAction(_prevState: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const rawEmail = formData.get("email");
  const values = { email: typeof rawEmail === "string" ? rawEmail : "" };
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };

  let userId: string | null;
  try {
    userId = await authenticate(parsed.data.email, parsed.data.password);
  } catch (error) {
    console.error("[auth] login failed unexpectedly", error);
    return { ok: false, message: "Não foi possível entrar agora. Tente novamente.", values };
  }
  // Same message for unknown email, wrong password and inactive user.
  if (!userId) return { ok: false, message: INVALID_CREDENTIALS, values };

  // New session on every login (no session fixation); drop any previous one.
  const previous = await getCurrentSession();
  if (previous) await invalidateSession(previous.sessionId);
  const { token, expiresAt } = await createSession(userId);
  await setSessionCookie(token, expiresAt);
  updateTag(USERS_TAG); // lastLoginAt changed


  redirect(safeNextPath(formData.get("next")));
}

export async function logoutAction(): Promise<void> {
  const session = await getCurrentSession();
  if (session) await invalidateSession(session.sessionId);
  await deleteSessionCookie();
  redirect("/login");
}
