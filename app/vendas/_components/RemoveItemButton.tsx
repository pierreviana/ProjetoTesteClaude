"use client";

import { useTransition } from "react";
import { removeSaleItemAction } from "../actions";

export interface RemoveItemButtonProps {
  itemId: string;
  label: string;
}

/** Removes one item of the open sale after confirmation. */
export function RemoveItemButton({ itemId, label }: RemoveItemButtonProps) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Remover ${label}`}
      title="Remover item"
      onClick={() => {
        if (!window.confirm(`Remover "${label}" da venda?`)) return;
        startTransition(async () => {
          await removeSaleItemAction(itemId);
        });
      }}
      className="rounded-full px-2 py-1 font-display text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      Remover
    </button>
  );
}
