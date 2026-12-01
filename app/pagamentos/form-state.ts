// Result shape of the payment method Server Actions (outside "use server").

export type PaymentMethodFormState =
  | { ok: true }
  | { ok: false; fieldErrors?: Record<string, string[]>; message?: string; values?: Record<string, string> };

export const initialPaymentMethodFormState: PaymentMethodFormState = { ok: true };
