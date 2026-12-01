import { givesChange, type PaymentKindCode } from "../payment-methods/kinds";

// Payment of a sale at checkout (business-rules.md → Payment methods). Pure.
// - One or more payments (max MAX_PAYMENTS), each > 0.
// - Card/Pix/other (no change) may not exceed what is still due.
// - The total paid must cover the sale; only cash may go over: the excess is
//   the change (troco), so change <= cash handed over.

export const MAX_PAYMENTS = 10;

export type PaymentErrorCode = "payment_required" | "payment_too_many" | "payment_noncash_over" | "payment_short";

export interface PaymentLine {
  kind: PaymentKindCode;
  amountCents: bigint;
}

export type PaymentCheck = { ok: true; paidCents: bigint; changeCents: bigint } | { ok: false; error: PaymentErrorCode };

export function checkPayments(totalCents: bigint, payments: PaymentLine[]): PaymentCheck {
  if (payments.length === 0) return { ok: false, error: "payment_required" };
  if (payments.length > MAX_PAYMENTS) return { ok: false, error: "payment_too_many" };
  let paid = 0n;
  let nonCash = 0n;
  for (const payment of payments) {
    paid += payment.amountCents;
    if (!givesChange(payment.kind)) nonCash += payment.amountCents;
  }
  if (nonCash > totalCents) return { ok: false, error: "payment_noncash_over" };
  if (paid < totalCents) return { ok: false, error: "payment_short" };
  return { ok: true, paidCents: paid, changeCents: paid - totalCents };
}

/** What is still due after the payments typed so far (never negative). */
export function remainingCents(totalCents: bigint, payments: PaymentLine[]): bigint {
  const paid = payments.reduce((sum, payment) => sum + payment.amountCents, 0n);
  return paid >= totalCents ? 0n : totalCents - paid;
}
