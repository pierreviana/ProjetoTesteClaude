"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, buttonClassName } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { initialCustomerFormState, type CustomerFormState } from "../form-state";

// Client Component: needs useActionState for pending state and server errors.

export interface CustomerFormValues {
  name: string;
  email: string;
  phone: string;
  active: boolean;
}

export interface CustomerFormProps {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  defaultValues?: CustomerFormValues;
  submitLabel: string;
}

const EMPTY: CustomerFormValues = { name: "", email: "", phone: "", active: true };

function describedBy(id: string, errors?: string[], hint?: boolean): string | undefined {
  if (errors?.length) return `${id}-error`;
  return hint ? `${id}-hint` : undefined;
}

export function CustomerForm({ action, defaultValues = EMPTY, submitLabel }: CustomerFormProps) {
  const [state, formAction, pending] = useActionState(action, initialCustomerFormState);

  const errors = state.ok ? undefined : state.fieldErrors;
  const message = state.ok ? undefined : state.message;
  // After a failed submit React resets the form; re-fill it with what was sent.
  const values: CustomerFormValues =
    !state.ok && state.values
      ? {
          name: state.values.name ?? "",
          email: state.values.email ?? "",
          phone: state.values.phone ?? "",
          active: state.values.active === "on",
        }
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
          aria-describedby={describedBy("name", errors?.name)}
        />
      </FormField>

      <FormField id="email" label="E-mail" errors={errors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={values.email}
          invalid={Boolean(errors?.email)}
          aria-describedby={describedBy("email", errors?.email)}
        />
      </FormField>

      <FormField
        id="phone"
        label="Telefone (opcional)"
        hint="DDD + número, 10 ou 11 dígitos"
        errors={errors?.phone}
      >
        <Input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(11) 98765-4321"
          defaultValue={values.phone}
          invalid={Boolean(errors?.phone)}
          aria-describedby={describedBy("phone", errors?.phone, true)}
        />
      </FormField>

      <label className="flex items-center gap-2 text-sm text-zinc-800">
        <input
          type="checkbox"
          name="active"
          defaultChecked={values.active}
          className="size-4 rounded border-zinc-300 accent-zinc-900"
        />
        Cliente ativo
      </label>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        <Link href="/clientes" className={buttonClassName("secondary")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
