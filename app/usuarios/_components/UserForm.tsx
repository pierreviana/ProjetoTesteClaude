"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, buttonClassName } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { initialUserFormState, type UserFormState } from "../form-state";

// Client Component: useActionState for pending state and server errors.
// Password fields are never pre-filled (not even after a failed submit).

export interface UserFormValues {
  name: string;
  email: string;
  active: boolean;
}

export interface UserFormProps {
  action: (state: UserFormState, formData: FormData) => Promise<UserFormState>;
  defaultValues?: UserFormValues;
  submitLabel: string;
  /** Edit mode: blank password keeps the current one. */
  isEdit?: boolean;
  /** Editing your own account: cannot deactivate yourself. */
  isSelf?: boolean;
}

const EMPTY: UserFormValues = { name: "", email: "", active: true };

export function UserForm({ action, defaultValues = EMPTY, submitLabel, isEdit = false, isSelf = false }: UserFormProps) {
  const [state, formAction, pending] = useActionState(action, initialUserFormState);

  const errors = state.ok ? undefined : state.fieldErrors;
  const message = state.ok ? undefined : state.message;
  const values: UserFormValues =
    !state.ok && state.values
      ? { name: state.values.name, email: state.values.email, active: state.values.active === "on" }
      : defaultValues;

  return (
    <form action={formAction} noValidate className="flex max-w-xl flex-col gap-5">
      {message ? (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {message}
        </p>
      ) : null}

      <FormField id="name" label="Nome" errors={errors?.name}>
        <Input
          id="name"
          name="name"
          autoComplete="name"
          required
          maxLength={120}
          defaultValue={values.name}
          invalid={Boolean(errors?.name)}
          aria-describedby={errors?.name ? "name-error" : undefined}
        />
      </FormField>

      <FormField id="email" label="E-mail (login)" errors={errors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="off"
          required
          defaultValue={values.email}
          invalid={Boolean(errors?.email)}
          aria-describedby={errors?.email ? "email-error" : undefined}
        />
      </FormField>

      <FormField
        id="password"
        label={isEdit ? "Nova senha" : "Senha"}
        hint={isEdit ? "Deixe em branco para manter a senha atual. Mínimo de 8 caracteres." : "Mínimo de 8 caracteres."}
        errors={errors?.password}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required={!isEdit}
          maxLength={128}
          invalid={Boolean(errors?.password)}
          aria-describedby={errors?.password ? "password-error" : "password-hint"}
        />
      </FormField>

      <FormField id="passwordConfirm" label="Confirme a senha" errors={errors?.passwordConfirm}>
        <Input
          id="passwordConfirm"
          name="passwordConfirm"
          type="password"
          autoComplete="new-password"
          required={!isEdit}
          maxLength={128}
          invalid={Boolean(errors?.passwordConfirm)}
          aria-describedby={errors?.passwordConfirm ? "passwordConfirm-error" : undefined}
        />
      </FormField>

      <div className="flex flex-col gap-1">
        <label className="flex items-center gap-2 text-sm text-zinc-800">
          <input
            type="checkbox"
            name="active"
            defaultChecked={values.active}
            // Self-deactivation is also blocked on the server.
            disabled={isSelf}
            className="size-4 rounded border-zinc-300 accent-zinc-900"
          />
          Usuário ativo (pode entrar no sistema)
        </label>
        {/* A disabled checkbox is not submitted: keep "active" for yourself. */}
        {isSelf ? <input type="hidden" name="active" value="on" /> : null}
        {isSelf ? <p className="text-xs text-zinc-500">Você não pode desativar o próprio usuário.</p> : null}
        {errors?.active ? <p className="text-xs text-red-600">{errors.active[0]}</p> : null}
      </div>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        <Link href="/usuarios" className={buttonClassName("secondary")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
