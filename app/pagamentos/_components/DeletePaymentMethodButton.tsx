"use client";

import { useState, useTransition } from "react";
import { deletePaymentMethodAction } from "../actions";

// Smallest client leaf: only the confirmation needs the browser.

export interface DeletePaymentMethodButtonProps {
  id: string;
  name: string;
}

export function DeletePaymentMethodButton({ id, name }: DeletePaymentMethodButtonProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick(): void {
    if (!window.confirm(`Excluir a forma de pagamento "${name}"? As vendas já feitas continuam mostrando o nome.`)) return;
    setError(null);
    startTransition(async () => {
      const result = await deletePaymentMethodAction(id);
      if (!result.ok) setError(result.message ?? "Não foi possível excluir.");
    });
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button type="button" onClick={handleClick} disabled={pending} className="font-display text-sm text-red-600 hover:text-red-700 disabled:opacity-60">
        {pending ? "Excluindo…" : "Excluir"}
      </button>
      {error ? (
        <span role="alert" className="text-xs text-red-600">
          {error}
        </span>
      ) : null}
    </span>
  );
}
