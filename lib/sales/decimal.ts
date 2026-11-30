// Exact decimals as scaled integers (BigInt): money in cents (scale 2),
// quantity in thousandths (scale 3), percent in hundredths (scale 2).
// Accepts "1234,5", "1.234,56", "1234.56", "2". No floats anywhere.

/** Parses user input to a scaled integer, or null if invalid / too many decimals. */
export function parseScaled(input: string, scale: number, maxIntegerDigits = 10): bigint | null {
  let text = input.replace(/R\$|%/gi, "").replace(/\s/g, "");
  if (text === "") return null;
  if (text.includes(",")) {
    // pt-BR: "." groups thousands, "," is decimal.
    if (/\./.test(text) && !/^\d{1,3}(\.\d{3})+,\d*$/.test(text)) return null;
    text = text.replace(/\./g, "").replace(",", ".");
  } else if ((text.match(/\./g) ?? []).length > 1) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(text)) return null;
    text = text.replace(/\./g, "");
  }
  const match = /^(\d+)(?:\.(\d*))?$/.exec(text);
  if (!match) return null;
  const integer = match[1]!.replace(/^0+(?=\d)/, "");
  const fraction = match[2] ?? "";
  if (integer.length > maxIntegerDigits || fraction.length > scale) return null;
  return BigInt(integer + fraction.padEnd(scale, "0"));
}

/** Scaled integer → canonical decimal string ("123450", 2 → "1234.50"). */
export function scaledToString(value: bigint, scale: number): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(scale + 1, "0");
  const integer = digits.slice(0, digits.length - scale);
  const fraction = digits.slice(digits.length - scale);
  return `${negative ? "-" : ""}${integer}${scale > 0 ? `.${fraction}` : ""}`;
}

/** Canonical decimal string (e.g. from Prisma's toFixed) → scaled integer. */
export function stringToScaled(value: string, scale: number): bigint {
  const [integer = "0", fraction = ""] = value.split(".");
  return BigInt(integer + fraction.padEnd(scale, "0").slice(0, scale));
}

/** Integer division rounding half away from zero (for non-negative inputs). */
export function divRound(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/** "2.500" → "2,5" / "10.000" → "10" (quantity display, pt-BR). */
export function formatQuantity(canonical: string): string {
  const [integer, fraction = ""] = canonical.split(".");
  const trimmed = fraction.replace(/0+$/, "");
  return trimmed ? `${integer},${trimmed}` : integer!;
}
