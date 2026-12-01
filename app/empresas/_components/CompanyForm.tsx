"use client";

import { useActionState } from "react";
import { ActionButton } from "@/components/ui/ActionButton";
import { Button, buttonClassName } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { RequiredNote } from "@/components/ui/RequiredNote";
import { Input } from "@/components/ui/Input";
import { MaskedInput } from "@/components/ui/MaskedInput";
import type { MaskKind } from "@/lib/masks";
import { Select } from "@/components/ui/Select";
import { UFS } from "@/lib/companies/cnpj";
import { goToScreenAction } from "../../_actions/navigation";
import { initialCompanyFormState, type CompanyFormState } from "../form-state";

// Client Component: useActionState for pending state and server errors.

export interface CompanyFormValues {
  cnpj: string;
  legalName: string;
  tradeName: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  active: boolean;
}

export interface CompanyFormProps {
  action: (state: CompanyFormState, formData: FormData) => Promise<CompanyFormState>;
  defaultValues?: CompanyFormValues;
  submitLabel: string;
}

const EMPTY: CompanyFormValues = {
  cnpj: "",
  legalName: "",
  tradeName: "",
  cep: "",
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state: "",
  active: true,
};

export function CompanyForm({ action, defaultValues = EMPTY, submitLabel }: CompanyFormProps) {
  const [state, formAction, pending] = useActionState(action, initialCompanyFormState);
  const errors = state.ok ? undefined : state.fieldErrors;
  const message = state.ok ? undefined : state.message;
  const values: CompanyFormValues =
    !state.ok && state.values
      ? { ...EMPTY, ...state.values, active: state.values.active === "on" }
      : defaultValues;

  const field = (
    name: keyof CompanyFormValues,
    label: string,
    extra: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {},
    mask?: MaskKind,
  ) => {
    const common = {
      id: `company-${name}`,
      name,
      invalid: Boolean(errors?.[name]),
      "aria-describedby": errors?.[name] ? `company-${name}-error` : undefined,
    };
    return (
      <FormField id={`company-${name}`} label={label} required={Boolean(extra.required)} errors={errors?.[name]}>
        {mask ? (
          // Formats while typing (CNPJ / CEP).
          <MaskedInput {...common} {...extra} mask={mask} defaultValue={String(values[name] ?? "")} />
        ) : (
          <Input {...common} uppercase defaultValue={String(values[name] ?? "")} {...extra} />
        )}
      </FormField>
    );
  };

  return (
    <form action={formAction} noValidate className="flex max-w-3xl flex-col gap-5 rounded-2xl bg-white p-6 ring-1 ring-gray-100 sm:p-8">
      <RequiredNote />
      {message ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-100">
          {message}
        </p>
      ) : null}

      <h2 className="font-display text-base font-semibold text-ink">Identificação</h2>
      <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
        {field("cnpj", "CNPJ", { placeholder: "00.000.000/0000-00", maxLength: 18, required: true }, "cnpj")}
        {field("legalName", "Razão social", { maxLength: 150, required: true })}
      </div>
      {field("tradeName", "Nome fantasia (opcional)", { maxLength: 120 })}

      <h2 className="mt-2 font-display text-base font-semibold text-ink">Endereço</h2>
      <div className="grid gap-5 sm:grid-cols-[1fr_2fr_1fr]">
        {field("cep", "CEP", { placeholder: "00000-000", maxLength: 9, required: true }, "cep")}
        {field("street", "Logradouro", { maxLength: 150, required: true })}
        {field("number", "Número", { maxLength: 20, required: true })}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {field("complement", "Complemento (opcional)", { maxLength: 100 })}
        {field("district", "Bairro", { maxLength: 100, required: true })}
      </div>
      <div className="grid gap-5 sm:grid-cols-[3fr_1fr]">
        {field("city", "Cidade", { maxLength: 100, required: true })}
        <FormField id="company-state" label="UF" required errors={errors?.state}>
          <Select key={values.state} id="company-state" name="state" defaultValue={values.state} invalid={Boolean(errors?.state)} required>
            <option value="" disabled>
              UF
            </option>
            {UFS.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" name="active" defaultChecked={values.active} className="size-4 rounded border-gray-200 accent-[#fa641e]" />
        Empresa ativa (os usuários dela podem entrar no sistema)
      </label>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        <ActionButton action={goToScreenAction.bind(null, "empresas")} className={buttonClassName("secondary")}>
          Cancelar
        </ActionButton>
      </div>
    </form>
  );
}
