"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { deleteSessionCookie, setSessionCookie } from "@/lib/auth/cookie";
import { getClientIp } from "@/lib/auth/client-ip";
import { getCurrentSession } from "@/lib/auth/current-user";
import { authenticate } from "@/lib/auth/login";
import { clearLoginFailures, getLockRemainingMs, registerLoginFailure, throttleKeys } from "@/lib/auth/throttle";
import { createSession, invalidateSession } from "@/lib/auth/session";
import { clearNavState, saveNavState } from "@/lib/navigation/server";
import { DEFAULT_NAV_STATE } from "@/lib/navigation/state";
import { loginSchema } from "@/lib/users/schema";
import { USERS_TAG } from "../usuarios/cache-tags";
import type { LoginFormState } from "./form-state";

const INVALID_CREDENTIALS = "E-mail ou senha inválidos.";
const EMPTY = "Informe o e-mail e a senha.";
const UNEXPECTED = "Não foi possível entrar agora. Tente novamente.";

function lockedState(retryAfterMs: number): LoginFormState {
  const seconds = Math.ceil(retryAfterMs / 1000);
  return {
    ok: false,
    message: `Muitas tentativas incorretas. Aguarde ${seconds} segundos para tentar de novo.`,
    retryAfterMs,
  };
}

// Developer's rule (business-rules.md → Login screen): ANY failure — wrong or
// malformed e-mail, wrong password, or both — gets the same treatment: one
// generic message, both fields cleared (no values returned), focus on e-mail.
export async function loginAction(_prevState: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const rawEmail = formData.get("email");
  const rawPassword = formData.get("password");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";
  // Nothing typed: not an attempt (not counted).
  if (!email && !password) return { ok: false, message: EMPTY };

  let userId: string | null;
  const keys = throttleKeys(email.slice(0, 254), await getClientIp());
  try {
    // Server-enforced lockout: 3 failures → 10 s (business-rules.md → Login screen).
    const locked = await getLockRemainingMs(keys);
    if (locked > 0) return lockedState(locked);

    // A malformed e-mail or a missing password is simply a wrong credential.
    const parsed = loginSchema.safeParse({ email, password });
    userId = parsed.success ? await authenticate(parsed.data.email, parsed.data.password) : null;
    if (!userId) {
      const lockMs = await registerLoginFailure(keys);
      if (lockMs > 0) return lockedState(lockMs);
      // Same message for unknown/malformed e-mail, wrong password and inactive user.
      return { ok: false, message: INVALID_CREDENTIALS };
    }
    await clearLoginFailures(keys);
  } catch (error) {
    console.error("[auth] login failed unexpectedly", error);
    return { ok: false, message: UNEXPECTED };
  }

  // New session on every login (no session fixation); drop any previous one.
  const previous = await getCurrentSession();
  if (previous) await invalidateSession(previous.sessionId);
  const { token, expiresAt } = await createSession(userId);
  await setSessionCookie(token, expiresAt);
  updateTag(USERS_TAG); // lastLoginAt changed
  // Single URL: every login starts on the home screen.
  await saveNavState(DEFAULT_NAV_STATE);

  redirect("/");
}

export async function logoutAction(): Promise<void> {
  const session = await getCurrentSession();
  if (session) await invalidateSession(session.sessionId);
  await deleteSessionCookie();
  await clearNavState();
  redirect("/"); // "/" shows the login screen without a session
}
