"use client";

import { useActionState } from "react";
import { ActionButton } from "@/components/ui/ActionButton";
import { Button, buttonClassName } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { RequiredNote } from "@/components/ui/RequiredNote";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { PAYMENT_KINDS, PAYMENT_KIND_LABELS } from "@/lib/payment-methods/kinds";
import { goToScreenAction } from "../../_actions/navigation";
import { initialPaymentMethodFormState, type PaymentMethodFormState } from "../form-state";

// Client Component: useActionState for pending state and server errors.

export interface PaymentMethodFormValues {
  name: string;
  kind: string;
  active: boolean;
}

export interface PaymentMethodFormProps {
  action: (state: PaymentMethodFormState, formData: FormData) => Promise<PaymentMethodFormState>;
  defaultValues?: PaymentMethodFormValues;
  submitLabel: string;
}

const EMPTY: PaymentMethodFormValues = { name: "", kind: "", active: true };

export function PaymentMethodForm({ action, defaultValues = EMPTY, submitLabel }: PaymentMethodFormProps) {
  const [state, formAction, pending] = useActionState(action, initialPaymentMethodFormState);
  const errors = state.ok ? undefined : state.fieldErrors;
  const message = state.ok ? undefined : state.message;
  const values: PaymentMethodFormValues =
    !state.ok && state.values
      ? { name: state.values.name ?? "", kind: state.values.kind ?? "", active: state.values.active === "on" }
      : defaultValues;

  return (
    <form action={formAction} noValidate className="flex max-w-xl flex-col gap-5 rounded-2xl bg-white p-6 ring-1 ring-gray-100 sm:p-8">
      <RequiredNote />
      {message ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-100">
          {message}
        </p>
      ) : null}

      <FormField id="name" label="Nome" required hint="Ex.: Dinheiro, Cartão de crédito, Vale-refeição" errors={errors?.name}>
        <Input
          uppercase
          id="name"
          name="name"
          required
          maxLength={60}
          defaultValue={values.name}
          invalid={Boolean(errors?.name)}
          aria-describedby={errors?.name ? "name-error" : "name-hint"}
        />
      </FormField>

      <FormField id="kind" label="Tipo" required hint="Só o tipo Dinheiro aceita valor maior que o devido e calcula troco." errors={errors?.kind}>
        <Select
          key={values.kind}
          id="kind"
          name="kind"
          required
          defaultValue={values.kind}
          invalid={Boolean(errors?.kind)}
          aria-describedby={errors?.kind ? "kind-error" : "kind-hint"}
        >
          <option value="" disabled>
            Selecione…
          </option>
          {PAYMENT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {PAYMENT_KIND_LABELS[kind]}
            </option>
          ))}
        </Select>
      </FormField>

      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" name="active" defaultChecked={values.active} className="size-4 rounded border-gray-200 accent-[#fa641e]" />
        Disponível no caixa (ativa)
      </label>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        <ActionButton action={goToScreenAction.bind(null, "pagamentos")} className={buttonClassName("secondary")}>
          Cancelar
        </ActionButton>
      </div>
    </form>
  );
}
