import { divRound } from "./decimal";

// Item total = quantity × unit price − discount (business-rules.md → Sales).
// Inputs are scaled integers: quantity in thousandths, money in cents,
// percent in hundredths (10,5% = 1050).

export interface ItemAmountsInput {
  quantityMilli: bigint;
  unitPriceCents: bigint;
  discountPercentHundredths?: bigint | null;
  discountCents?: bigint | null;
}

export type ItemAmounts =
  | { ok: true; grossCents: bigint; discountCents: bigint; totalCents: bigint }
  | { ok: false; error: "both_discounts" | "discount_too_high" | "percent_too_high" };

export function itemAmounts(input: ItemAmountsInput): ItemAmounts {
  const grossCents = divRound(input.quantityMilli * input.unitPriceCents, 1000n);
  const hasPercent = input.discountPercentHundredths != null && input.discountPercentHundredths > 0n;
  const hasAmount = input.discountCents != null && input.discountCents > 0n;
  if (hasPercent && hasAmount) return { ok: false, error: "both_discounts" };

  let discountCents = 0n;
  if (hasPercent) {
    if (input.discountPercentHundredths! > 10_000n) return { ok: false, error: "percent_too_high" };
    discountCents = divRound(grossCents * input.discountPercentHundredths!, 10_000n);
  } else if (hasAmount) {
    discountCents = input.discountCents!;
  }
  if (discountCents > grossCents) return { ok: false, error: "discount_too_high" };
  return { ok: true, grossCents, discountCents, totalCents: grossCents - discountCents };
}

export const ITEM_AMOUNT_ERRORS: Record<Exclude<ItemAmounts, { ok: true }>["error"], string> = {
  both_discounts: "Informe o desconto em % ou em R$, não os dois",
  discount_too_high: "O desconto não pode ser maior que o valor do item",
  percent_too_high: "O desconto não pode passar de 100%",
};
