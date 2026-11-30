"use client";

import { useState, useTransition } from "react";
import { deleteCustomerAction } from "../actions";

// Smallest client leaf (gotcha #1): only the confirmation needs the browser.
// The table and page around it stay Server Components.

export interface DeleteCustomerButtonProps {
  id: string;
  name: string;
}

export function DeleteCustomerButton({ id, name }: DeleteCustomerButtonProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick(): void {
    // Hard delete (business rule): always confirm first.
    if (!window.confirm(`Excluir o cliente "${name}"? Esta ação não pode ser desfeita.`)) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteCustomerAction(id); // redirects on success
      if (!result.ok) setError(result.message ?? "Não foi possível excluir o cliente.");
    });
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="font-display text-sm text-red-600 hover:text-red-700 disabled:opacity-60"
      >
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
