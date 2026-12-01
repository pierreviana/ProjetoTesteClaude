"use client";

import { useActionState, useState } from "react";
import { ActionButton } from "@/components/ui/ActionButton";
import { Button, buttonClassName } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { RequiredNote } from "@/components/ui/RequiredNote";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { goToScreenAction } from "../../_actions/navigation";
import { initialUserFormState, type UserFormState } from "../form-state";

// Client Component: useActionState for pending state and server errors.
// Password fields are never pre-filled (not even after a failed submit).

export interface UserFormValues {
  name: string;
  email: string;
  active: boolean;
  role: "GLOBAL" | "EMPRESA";
  companyId: string;
}

export interface UserFormProps {
  action: (state: UserFormState, formData: FormData) => Promise<UserFormState>;
  defaultValues?: UserFormValues;
  submitLabel: string;
  /** Edit mode: blank password keeps the current one. */
  isEdit?: boolean;
  /** Editing your own account: cannot deactivate yourself. */
  isSelf?: boolean;
  /**
   * Global actors choose the profile and company. For company actors this is
   * undefined: the fields are not shown and the server forces their company.
   */
  companies?: { id: string; name: string }[];
}

const EMPTY: UserFormValues = { name: "", email: "", active: true, role: "EMPRESA", companyId: "" };

export function UserForm({ action, defaultValues = EMPTY, submitLabel, isEdit = false, isSelf = false, companies }: UserFormProps) {
  const [state, formAction, pending] = useActionState(action, initialUserFormState);

  const errors = state.ok ? undefined : state.fieldErrors;
  const message = state.ok ? undefined : state.message;
  const values: UserFormValues =
    !state.ok && state.values
      ? {
          name: state.values.name,
          email: state.values.email,
          active: state.values.active === "on",
          role: state.values.role === "GLOBAL" ? "GLOBAL" : "EMPRESA",
          companyId: state.values.companyId,
        }
      : defaultValues;
  // Shows/hides the company select; the server re-validates the profile.
  const [role, setRole] = useState<"GLOBAL" | "EMPRESA">(values.role);

  return (
    <form action={formAction} noValidate className="flex max-w-xl flex-col gap-5 rounded-2xl bg-white p-6 ring-1 ring-gray-100 sm:p-8">
      <RequiredNote />
      {message ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-100">
          {message}
        </p>
      ) : null}

      <FormField id="name" label="Nome" required errors={errors?.name}>
        <Input
          uppercase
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

      <FormField id="email" label="E-mail (login)" required errors={errors?.email}>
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
        required={!isEdit}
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

      <FormField id="passwordConfirm" label="Confirme a senha" required={!isEdit} errors={errors?.passwordConfirm}>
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
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            name="active"
            defaultChecked={values.active}
            // Self-deactivation is also blocked on the server.
            disabled={isSelf}
            className="size-4 rounded border-gray-200 accent-[#fa641e]"
          />
          Usuário ativo (pode entrar no sistema)
        </label>
        {/* A disabled checkbox is not submitted: keep "active" for yourself. */}
        {isSelf ? <input type="hidden" name="active" value="on" /> : null}
        {isSelf ? <p className="text-xs text-gray-500">Você não pode desativar o próprio usuário.</p> : null}
        {errors?.active ? <p className="text-xs text-red-600">{errors.active[0]}</p> : null}
      </div>

      {companies ? (
        <fieldset className="grid gap-4 rounded-2xl p-4 ring-1 ring-gray-100 sm:grid-cols-2">
          <legend className="px-1 font-display text-sm font-medium text-ink">Perfil de acesso</legend>
          <FormField id="role" label="Perfil" required errors={errors?.role}>
            <Select
              key={values.role}
              id="role"
              name="role"
              defaultValue={values.role}
              disabled={isSelf}
              onChange={(event) => setRole(event.target.value === "GLOBAL" ? "GLOBAL" : "EMPRESA")}
            >
              <option value="EMPRESA">Específico de uma empresa</option>
              <option value="GLOBAL">Administrador global (todas as empresas)</option>
            </Select>
          </FormField>
          {role === "EMPRESA" ? (
            <FormField id="companyId" label="Empresa" required errors={errors?.companyId}>
              <Select key={values.companyId} id="companyId" name="companyId" defaultValue={values.companyId} disabled={isSelf} invalid={Boolean(errors?.companyId)}>
                <option value="" disabled>
                  Selecione…
                </option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </Select>
            </FormField>
          ) : (
            <p className="self-end text-xs text-gray-500">Vê e gerencia os dados de todas as empresas.</p>
          )}
          {/* Disabled selects are not submitted: keep your own profile as is. */}
          {isSelf ? (
            <>
              <input type="hidden" name="role" value={values.role} />
              <input type="hidden" name="companyId" value={values.companyId} />
              <p className="text-xs text-gray-500 sm:col-span-2">Você não pode alterar o próprio perfil.</p>
            </>
          ) : null}
        </fieldset>
      ) : null}

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        <ActionButton action={goToScreenAction.bind(null, "usuarios")} className={buttonClassName("secondary")}>
          Cancelar
        </ActionButton>
      </div>
    </form>
  );
}
