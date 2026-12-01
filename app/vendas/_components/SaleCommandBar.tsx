"use client";

import { useEffect, useState, useTransition } from "react";
import { goToScreenAction } from "../../_actions/navigation";
import { cancelSaleAction, removeSaleItemAction } from "../actions";
import type { SaleActionState } from "../form-state";
import { PaymentDialog, type PaymentMethodOption } from "./PaymentDialog";

// Status bar + function-key legend (business-rules.md → Sales). Keys also work
// as buttons (touch screens). F5 normally reloads the page: prevented here.

export interface SaleCommandBarProps {
  hasItems: boolean;
  /** Sale total, canonical "1234.50". */
  total: string;
  /** Active payment methods of the company (checkout). */
  paymentMethods: PaymentMethodOption[];
}

const FOCUS_KEYS: Record<string, string> = { F3: "pdv-product", F4: "pdv-customer", F7: "pdv-seller", F8: "pdv-cpf" };

const LEGEND: { key: string; label: string }[] = [
  { key: "ESC", label: "Sair" },
  { key: "F2", label: "Finalizar" },
  { key: "F3", label: "Produto" },
  { key: "F4", label: "Cliente" },
  { key: "F5", label: "Cancelar venda" },
  { key: "F6", label: "Cancelar item" },
  { key: "F7", label: "Vendedor" },
  { key: "F8", label: "CPF" },
];

export function SaleCommandBar({ hasItems, total, paymentMethods }: SaleCommandBarProps) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SaleActionState | null>(null);
  const [paying, setPaying] = useState(false);

  function run(key: string): void {
    if (pending) return;
    const focusId = FOCUS_KEYS[key];
    if (focusId) {
      document.getElementById(focusId)?.focus();
      return;
    }
    if (key === "ESC") {
      startTransition(() => goToScreenAction("home"));
      return;
    }
    if (key === "F2") {
      // Checkout: choose how it is paid (business-rules.md → Payment methods).
      if (!hasItems) {
        setResult({ ok: false, message: "Adicione ao menos um item antes de finalizar.", at: Date.now() });
      } else if (paymentMethods.length === 0) {
        setResult({ ok: false, message: "Cadastre ou ative uma forma de pagamento antes de finalizar.", at: Date.now() });
      } else {
        setPaying(true);
      }
    } else if (key === "F5") {
      if (!window.confirm("Cancelar a venda inteira? Esta ação não pode ser desfeita.")) return;
      startTransition(async () => setResult(await cancelSaleAction()));
    } else if (key === "F6") {
      if (!window.confirm("Remover o último item da venda?")) return;
      startTransition(async () => setResult(await removeSaleItemAction(null)));
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (paying) return; // the payment dialog handles its own keys
      const key = event.key === "Escape" ? "ESC" : event.key;
      if (!LEGEND.some((entry) => entry.key === key)) return;
      event.preventDefault(); // F5 = reload, F3 = browser search...
      run(key);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const status = pending
    ? "Processando…"
    : result?.message
      ? result.message
      : hasItems
        ? "Venda em andamento…"
        : "Caixa livre — selecione um produto para começar";
  const isError = result && !result.ok;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
      {paying ? (
        <PaymentDialog
          total={total}
          methods={paymentMethods}
          onClose={() => {
            setPaying(false);
            requestAnimationFrame(() => document.getElementById("pdv-product")?.focus());
          }}
          onDone={(done) => {
            setPaying(false);
            setResult(done);
            requestAnimationFrame(() => document.getElementById("pdv-product")?.focus());
          }}
        />
      ) : null}
      <p
        role="status"
        className={`flex min-h-14 items-center justify-center rounded-2xl px-5 text-center font-display text-base font-semibold ring-1 ${
          isError ? "bg-red-50 text-red-700 ring-red-100" : "bg-white text-ink ring-gray-100"
        }`}
      >
        {status}
      </p>
      <div role="group" aria-label="Atalhos de teclado" className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-2 ring-1 ring-gray-100 sm:grid-cols-4">
        {LEGEND.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => run(entry.key)}
            disabled={pending}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs text-gray-600 hover:bg-brand-soft disabled:opacity-50"
          >
            <kbd className="rounded-md bg-gray-100 px-1.5 py-0.5 font-display text-[11px] font-semibold text-ink">{entry.key}</kbd>
            {entry.label}
          </button>
        ))}
      </div>
    </div>
  );
}
