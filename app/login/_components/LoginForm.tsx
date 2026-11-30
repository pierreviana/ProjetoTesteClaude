"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { loginAction } from "../actions";
import { initialLoginFormState, type LoginFormState } from "../form-state";

// Login rules (agent_docs/business-rules.md → Login screen):
// - ANY failure (e-mail and/or password wrong or malformed) → same message,
//   both fields empty, focus back on e-mail;
// - 3 failures → 10 s block, enforced by the server; this form only mirrors it
//   (countdown + disabled fields).

type ClientLoginState = LoginFormState & { lockedUntil?: number };

// Turns the server's relative wait into a local deadline (no clock-skew issues).
// Runs in the action, not during render, so Date.now() stays out of render.
async function loginWithDeadline(prev: ClientLoginState, formData: FormData): Promise<ClientLoginState> {
  const result = await loginAction(prev, formData);
  if (!result.ok && result.retryAfterMs) return { ...result, lockedUntil: Date.now() + result.retryAfterMs };
  return result;
}

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginWithDeadline, initialLoginFormState as ClientLoginState);
  const emailRef = useRef<HTMLInputElement>(null);
  const [tick, setTick] = useState<{ until: number; secondsLeft: number } | null>(null);

  const lockedUntil = state.ok ? undefined : state.lockedUntil;
  const initialSeconds = !state.ok && state.retryAfterMs ? Math.ceil(state.retryAfterMs / 1000) : 0;
  const secondsLeft = lockedUntil === undefined ? 0 : tick?.until === lockedUntil ? tick.secondsLeft : initialSeconds;
  const locked = secondsLeft > 0;

  const message = state.ok
    ? undefined
    : locked
      ? `Muitas tentativas incorretas. Aguarde ${secondsLeft} ${secondsLeft === 1 ? "segundo" : "segundos"} para tentar de novo.`
      : lockedUntil !== undefined
        ? "Você já pode tentar novamente."
        : state.message;

  // Any failure: React has already reset the form (both fields empty);
  // put the cursor back on the e-mail field (unless blocked: fields disabled).
  useEffect(() => {
    if (!state.ok && !state.lockedUntil) emailRef.current?.focus();
  }, [state]);

  // When a block ends, the fields are enabled again in this commit: focus e-mail.
  // (Focusing from the timer would run before React re-enables the input.)
  useEffect(() => {
    if (!locked && lockedUntil !== undefined) emailRef.current?.focus();
  }, [locked, lockedUntil]);

  // Countdown while blocked; when it ends, the form is usable again.
  useEffect(() => {
    if (lockedUntil === undefined) return;
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setTick({ until: lockedUntil, secondsLeft: left });
      if (left === 0) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, [lockedUntil]);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {message ? (
        <p
          role="alert"
          className={`rounded-xl px-4 py-3 text-sm font-semibold ring-1 ${
            !locked && lockedUntil !== undefined
              ? "bg-green-50 text-green-700 ring-green-100"
              : "bg-red-50 text-red-700 ring-red-100"
          }`}
        >
          {message}
        </p>
      ) : null}

      <FormField id="email" label="E-mail">
        <Input
          ref={emailRef}
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          autoFocus
          required
          disabled={locked}
          defaultValue=""
        />
      </FormField>

      <FormField id="password" label="Senha">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={locked}
          maxLength={128}
        />
      </FormField>

      <Button type="submit" disabled={pending || locked} className="w-full">
        {pending ? "Entrando…" : locked ? `Aguarde ${secondsLeft}s` : "Entrar"}
      </Button>
    </form>
  );
}
