// Price parsing/formatting without floats: values travel as decimal strings
// ("1234.50") and are stored as Postgres DECIMAL(12,2).

export const PRICE_MAX_INTEGER_DIGITS = 10; // DECIMAL(12,2) → 10 integer digits

/**
 * Normalizes user input to a canonical decimal string ("1234.5" → "1234.50").
 * Accepts "1234.56", "1234,56", "1.234,56", "R$ 1.234,56", "1.234.567".
 * Returns null when the text is not a valid amount (format only; range is
 * checked by the schema).
 */
export function normalizePrice(input: string): string | null {
  let text = input.replace(/R\$/gi, "").replace(/\s/g, "");
  if (text === "") return null;

  const hasComma = text.includes(",");
  const dots = (text.match(/\./g) ?? []).length;

  if (hasComma) {
    // pt-BR: "." groups thousands, "," is the decimal separator.
    if (dots > 0 && !/^\d{1,3}(\.\d{3})+,\d*$/.test(text)) return null;
    text = text.replace(/\./g, "").replace(",", ".");
  } else if (dots > 1) {
    // "1.234.567" → only thousands separators.
    if (!/^\d{1,3}(\.\d{3})+$/.test(text)) return null;
    text = text.replace(/\./g, "");
  }

  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(text);
  if (!match) return null;

  const integer = match[1].replace(/^0+(?=\d)/, "");
  if (integer.length > PRICE_MAX_INTEGER_DIGITS) return null;
  const cents = (match[2] ?? "").padEnd(2, "0");
  return `${integer}.${cents}`;
}

/** True when a canonical decimal string is greater than zero. */
export function isPositivePrice(canonical: string): boolean {
  return /[1-9]/.test(canonical);
}

/** Formats a canonical decimal string as "R$ 1.234,56" (deterministic, no Intl). */
export function formatPrice(canonical: string): string {
  const [integer, cents = "00"] = canonical.split(".");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${grouped},${cents.padEnd(2, "0").slice(0, 2)}`;
}

/** Canonical "1234.50" → form-friendly "1234,50". */
export function priceToInput(canonical: string): string {
  return canonical.replace(".", ",");
}
