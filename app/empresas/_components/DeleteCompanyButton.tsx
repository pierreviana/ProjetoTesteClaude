"use client";

import { useState, useTransition } from "react";
import { deleteCompanyAction } from "../actions";

export interface DeleteCompanyButtonProps {
  id: string;
  name: string;
}

/** Smallest client leaf: confirmation before a hard delete. */
export function DeleteCompanyButton({ id, name }: DeleteCompanyButtonProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick(): void {
    if (!window.confirm(`Excluir a empresa "${name}"? Esta ação não pode ser desfeita.`)) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteCompanyAction(id);
      if (!result.ok) setError(result.message ?? "Não foi possível excluir a empresa.");
    });
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button type="button" onClick={handleClick} disabled={pending} className="font-display text-sm text-red-600 hover:text-red-700 disabled:opacity-60">
        {pending ? "Excluindo…" : "Excluir"}
      </button>
      {error ? (
        <span role="alert" className="max-w-56 text-right text-xs text-red-600">
          {error}
        </span>
      ) : null}
    </span>
  );
}
