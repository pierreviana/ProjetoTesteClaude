"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { fieldClassName } from "@/components/ui/fieldClassName";
import { maskMoney } from "@/lib/masks";
import { givesChange, PAYMENT_KIND_LABELS, type PaymentKindCode } from "@/lib/payment-methods/kinds";
import { formatPrice } from "@/lib/products/price";
import { parseScaled, scaledToString, stringToScaled } from "@/lib/sales/decimal";
import { checkPayments, MAX_PAYMENTS, remainingCents } from "@/lib/sales/payments";
import { SALE_ERROR_MESSAGES } from "@/lib/sales/errors";
import { finalizeSaleAction } from "../actions";
import type { SaleActionState } from "../form-state";

// Checkout (F2): one or more payments; only cash may exceed what is due and
// the excess is the change (troco). The same pure rules run on the server,
// which recomputes everything from the database total.
// Keys: Enter adds the payment (or confirms when nothing is due), F2 confirms,
// Esc closes without finalizing.

export interface PaymentMethodOption {
  id: string;
  name: string;
  kind: PaymentKindCode;
}

export interface PaymentDialogProps {
  /** Sale total, canonical "1234.50". */
  total: string;
  methods: PaymentMethodOption[];
  onClose: () => void;
  onDone: (result: SaleActionState) => void;
}

interface Line {
  key: number;
  method: PaymentMethodOption;
  amountCents: bigint;
}

const money = (cents: bigint) => formatPrice(scaledToString(cents, 2));
const toInput = (cents: bigint) => (cents > 0n ? maskMoney(scaledToString(cents, 2)) : "");

export function PaymentDialog({ total, methods, onClose, onDone }: PaymentDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const nextKey = useRef(1);
  const totalCents = stringToScaled(total, 2);
  const [lines, setLines] = useState<Line[]>([]);
  const [methodId, setMethodId] = useState(methods[0]?.id ?? "");
  const [amount, setAmount] = useState(toInput(totalCents));
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const paymentLines = lines.map((line) => ({ kind: line.method.kind, amountCents: line.amountCents }));
  const due = remainingCents(totalCents, paymentLines);
  const check = checkPayments(totalCents, paymentLines);
  const paid = paymentLines.reduce((sum, line) => sum + line.amountCents, 0n);
  const ready = check.ok;

  useEffect(() => {
    dialogRef.current?.showModal();
    amountRef.current?.select();
  }, []);

  function addPayment(): void {
    const method = methods.find((candidate) => candidate.id === methodId);
    const cents = parseScaled(amount, 2);
    if (!method) return setError("Selecione a forma de pagamento.");
    if (cents === null || cents <= 0n) return setError("Informe o valor recebido.");
    if (due === 0n) return setError("Nada mais a pagar — confirme a venda.");
    if (lines.length >= MAX_PAYMENTS) return setError(SALE_ERROR_MESSAGES.payment_too_many);
    if (!givesChange(method.kind) && cents > due) {
      return setError(`${method.name} não pode passar do valor que falta (${money(due)}). Só dinheiro gera troco.`);
    }
    const next = [...lines, { key: nextKey.current++, method, amountCents: cents }];
    setLines(next);
    setError("");
    setMethodId(methods[0]?.id ?? ""); // the rest is usually cash (first method)
    const left = remainingCents(totalCents, next.map((line) => ({ kind: line.method.kind, amountCents: line.amountCents })));
    setAmount(toInput(left));
    requestAnimationFrame(() => (left === 0n ? confirmRef.current?.focus() : amountRef.current?.select()));
  }

  function removeLine(key: number): void {
    const next = lines.filter((line) => line.key !== key);
    setLines(next);
    setAmount(toInput(remainingCents(totalCents, next.map((line) => ({ kind: line.method.kind, amountCents: line.amountCents })))));
    setError("");
    requestAnimationFrame(() => amountRef.current?.select());
  }

  function confirm(): void {
    if (!ready || pending) return;
    startTransition(async () => {
      const result = await finalizeSaleAction(
        lines.map((line) => ({ methodId: line.method.id, amount: scaledToString(line.amountCents, 2).replace(".", ",") })),
      );
      if (result.ok) onDone(result);
      else setError(result.message ?? "Não foi possível finalizar.");
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>): void {
    if (event.key === "F2") {
      event.preventDefault();
      confirm();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="payment-title"
      onKeyDown={onKeyDown}
      // Esc: close the dialog only (the PDV listener ignores keys while paying).
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
      className="m-auto w-[min(640px,calc(100vw-32px))] rounded-3xl bg-white p-0 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <div className="flex flex-col gap-5 p-6 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 id="payment-title" className="font-display text-xl font-semibold">Pagamento</h2>
            <p className="text-sm text-gray-500">Enter adiciona · F2 confirma · Esc volta para a venda</p>
          </div>
          <button type="button" onClick={onClose} disabled={pending} className="rounded-full px-3 py-1 font-display text-sm text-gray-500 hover:text-brand">
            Fechar
          </button>
        </header>

        <dl className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-gray-50 p-3">
            <dt className="text-xs text-gray-500">Total</dt>
            <dd className="font-display text-lg font-semibold tabular-nums">{money(totalCents)}</dd>
          </div>
          <div className="rounded-2xl bg-gray-50 p-3">
            <dt className="text-xs text-gray-500">Pago</dt>
            <dd className="font-display text-lg font-semibold tabular-nums">{money(paid)}</dd>
          </div>
          {check.ok && check.changeCents > 0n ? (
            <div className="rounded-2xl bg-green-50 p-3 ring-1 ring-green-100">
              <dt className="text-xs text-green-700">Troco</dt>
              <dd className="font-display text-lg font-bold tabular-nums text-green-700">{money(check.changeCents)}</dd>
            </div>
          ) : (
            <div className="rounded-2xl bg-brand-soft p-3">
              <dt className="text-xs text-brand">Falta</dt>
              <dd className="font-display text-lg font-bold tabular-nums text-brand">{money(due)}</dd>
            </div>
          )}
        </dl>

        {due > 0n ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              addPayment();
            }}
            className="grid gap-3 sm:grid-cols-[1.3fr_1fr_auto] sm:items-end"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="payment-method" className="font-display text-xs font-medium text-gray-500">Forma de pagamento</label>
              <select id="payment-method" value={methodId} onChange={(event) => setMethodId(event.target.value)} className={fieldClassName(false, "text-base")}>
                {methods.map((method) => (
                  <option key={method.id} value={method.id}>
                    {method.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="payment-amount" className="font-display text-xs font-medium text-gray-500">Valor recebido (R$)</label>
              <input
                ref={amountRef}
                id="payment-amount"
                inputMode="numeric"
                value={amount}
                onChange={(event) => setAmount(maskMoney(event.target.value))}
                onFocus={(event) => event.currentTarget.select()}
                className={fieldClassName(Boolean(error), "text-right text-base tabular-nums")}
              />
            </div>
            <button type="submit" className="h-[46px] rounded-lg bg-ink px-4 font-display text-sm text-white hover:bg-black">
              Adicionar
            </button>
          </form>
        ) : null}

        {lines.length ? (
          <ul className="divide-y divide-gray-100 rounded-2xl ring-1 ring-gray-100">
            {lines.map((line) => (
              <li key={line.key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  <span className="font-display font-medium">{line.method.name}</span>
                  {PAYMENT_KIND_LABELS[line.method.kind].toUpperCase() !== line.method.name.toUpperCase() ? (
                    <span className="ml-2 text-xs text-gray-400">{PAYMENT_KIND_LABELS[line.method.kind]}</span>
                  ) : null}
                </span>
                <span className="flex items-center gap-4">
                  <span className="font-display font-semibold tabular-nums">{money(line.amountCents)}</span>
                  <button type="button" onClick={() => removeLine(line.key)} disabled={pending} className="text-xs text-red-600 hover:text-red-700">
                    Remover
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}

        <p role="alert" className="min-h-5 text-sm font-medium text-red-600">
          {error}
        </p>

        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} disabled={pending} className="rounded-lg px-5 py-2.5 font-display text-sm text-gray-600 hover:text-brand">
            Voltar (Esc)
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={confirm}
            disabled={!ready || pending}
            className="rounded-lg bg-brand px-6 py-2.5 font-display text-sm text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Finalizando…" : "Confirmar venda (F2)"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
