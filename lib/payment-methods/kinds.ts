// Payment kinds (business-rules.md → Payment methods). Pure module.

export const PAYMENT_KINDS = ["DINHEIRO", "CREDITO", "DEBITO", "PIX", "OUTRO"] as const;
export type PaymentKindCode = (typeof PAYMENT_KINDS)[number];

export const PAYMENT_KIND_LABELS: Record<PaymentKindCode, string> = {
  DINHEIRO: "Dinheiro",
  CREDITO: "Cartão de crédito",
  DEBITO: "Cartão de débito",
  PIX: "Pix",
  OUTRO: "Outro",
};

/** Only cash may exceed the amount due; the excess is the change (troco). */
export function givesChange(kind: PaymentKindCode): boolean {
  return kind === "DINHEIRO";
}

/** Created for every new company (and by the migration for existing ones). */
export const DEFAULT_PAYMENT_METHODS: { name: string; kind: PaymentKindCode }[] = [
  { name: "DINHEIRO", kind: "DINHEIRO" },
  { name: "CARTÃO DE CRÉDITO", kind: "CREDITO" },
  { name: "CARTÃO DE DÉBITO", kind: "DEBITO" },
  { name: "PIX", kind: "PIX" },
];
