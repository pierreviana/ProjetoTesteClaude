"use client";

import { useActionState, useRef } from "react";
import { FormField } from "@/components/ui/FormField";
import { MaskedInput } from "@/components/ui/MaskedInput";
import { onlyDigits } from "@/lib/masks";
import { Select } from "@/components/ui/Select";
import { updateSaleHeaderAction } from "../actions";
import { initialSaleActionState } from "../form-state";

// Cliente / Vendedor / CPF — saved automatically: selects on change, CPF on
// blur or Enter. Validation (incl. CPF check digits) happens on the server.

export interface SaleHeaderFormProps {
  customers: { id: string; name: string }[];
  sellers: { id: string; name: string }[];
  customerId: string | null;
  sellerId: string;
  /** Formatted CPF of the open sale (full, this is the sale being edited). */
  cpf: string;
}

export function SaleHeaderForm({ customers, sellers, customerId, sellerId, cpf }: SaleHeaderFormProps) {
  const [state, formAction, pending] = useActionState(updateSaleHeaderAction, initialSaleActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.ok ? undefined : state.fieldErrors;
  const save = () => formRef.current?.requestSubmit();

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      aria-busy={pending}
      // key: remount with fresh server values after each save.
      key={`${customerId}-${sellerId}-${cpf}`}
      className="grid gap-4 rounded-2xl bg-white p-4 ring-1 ring-gray-100 sm:grid-cols-[1.4fr_1fr]"
    >
      <FormField id="pdv-customer" label="Cliente" errors={errors?.customerId}>
        <Select id="pdv-customer" name="customerId" defaultValue={customerId ?? ""} onChange={save} className="text-base">
          <option value="">Consumidor final</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField id="pdv-seller" label="Vendedor" errors={errors?.sellerId}>
        <Select id="pdv-seller" name="sellerId" defaultValue={sellerId} onChange={save} className="text-base">
          {sellers.map((seller) => (
            <option key={seller.id} value={seller.id}>
              {seller.name}
            </option>
          ))}
        </Select>
      </FormField>

      <div className="sm:col-span-2">
        <FormField id="pdv-cpf" label="CPF na nota (opcional)" errors={errors?.cpf}>
          <MaskedInput
            mask="cpf"
            id="pdv-cpf"
            name="cpf"
            autoComplete="off"
            placeholder="000.000.000-00"
            maxLength={14}
            defaultValue={cpf}
            invalid={Boolean(errors?.cpf)}
            onBlur={(event) => {
              if (onlyDigits(event.currentTarget.value) !== cpf) save();
            }}
            className="font-display text-lg font-semibold tracking-wide text-brand"
            aria-describedby={errors?.cpf ? "pdv-cpf-error" : undefined}
          />
        </FormField>
      </div>
      {!state.ok && state.message ? (
        <p role="alert" className="text-sm font-medium text-red-600 sm:col-span-2">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
