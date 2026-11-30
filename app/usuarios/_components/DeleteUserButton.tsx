"use client";

import { useState, useTransition } from "react";
import { deleteUserAction } from "../actions";

// Smallest client leaf (gotcha #1): only the confirmation needs the browser.

export interface DeleteUserButtonProps {
  id: string;
  name: string;
}

export function DeleteUserButton({ id, name }: DeleteUserButtonProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick(): void {
    if (!window.confirm(`Excluir o usuário "${name}"? Ele perderá o acesso imediatamente. Esta ação não pode ser desfeita.`)) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteUserAction(id); // redirects on success
      if (!result.ok) setError(result.message ?? "Não foi possível excluir o usuário.");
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
