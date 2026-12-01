// Input masks applied while typing (business-rules.md → Input masks). Pure
// functions: they only format what the user sees; the server still parses and
// validates every value (the parsers accept masked and unmasked text).

export const MASK_KINDS = ["cnpj", "cpf", "cep", "phone", "money", "quantity", "percent"] as const;
export type MaskKind = (typeof MASK_KINDS)[number];

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/** Fills a pattern ("00.000.000/0000-00", 0 = digit) progressively: a separator only appears once a digit follows it. */
function applyPattern(digits: string, pattern: string): string {
  let out = "";
  let index = 0;
  for (const char of pattern) {
    if (index >= digits.length) break;
    if (char === "0") out += digits[index++];
    else out += char;
  }
  return out;
}

const patternMask = (pattern: string) => {
  const max = pattern.split("").filter((char) => char === "0").length;
  return (value: string) => applyPattern(onlyDigits(value).slice(0, max), pattern);
};

export const maskCnpj = patternMask("00.000.000/0000-00");
export const maskCpf = patternMask("000.000.000-00");
export const maskCep = patternMask("00000-000");

/** "11987654321" → "(11) 98765-4321"; 10 digits → "(11) 3456-7890". */
export function maskPhone(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (!digits) return "";
  if (digits.length <= 2) return `(${digits}`;
  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (rest.length <= 4) return `(${ddd}) ${rest}`;
  if (digits.length <= 10) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
}

/**
 * ATM-style currency: digits fill from the cents ("1" → "0,01", "123" → "1,23",
 * "123456" → "1.234,56"). Empty stays empty. `maxIntegerDigits` follows the
 * column (DECIMAL(12,2) → 10); extra digits are ignored.
 */
export function maskMoney(value: string, maxIntegerDigits = 10): string {
  const digits = onlyDigits(value).replace(/^0+/, "").slice(0, maxIntegerDigits + 2);
  if (!digits) return "";
  const padded = digits.padStart(3, "0");
  const integer = padded.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${integer},${padded.slice(-2)}`;
}

/** Free decimal (quantity, %): digits plus one comma ("." is read as ","), limited decimals. */
export function maskDecimal(value: string, decimals: number, maxIntegerDigits = 6): string {
  const text = value.replace(/\./g, ",").replace(/[^\d,]/g, "");
  const [integer = "", ...rest] = text.split(",");
  const int = integer.slice(0, maxIntegerDigits);
  if (rest.length === 0 || decimals === 0) return int;
  return `${int || "0"},${rest.join("").slice(0, decimals)}`;
}

export const MASKS: Record<MaskKind, (value: string) => string> = {
  cnpj: maskCnpj,
  cpf: maskCpf,
  cep: maskCep,
  phone: maskPhone,
  money: (value) => maskMoney(value),
  quantity: (value) => maskDecimal(value, 3),
  percent: (value) => maskDecimal(value, 2, 3),
};

/** Caret position in `formatted` right after its `digitCount`-th digit. */
export function caretAfterDigits(formatted: string, digitCount: number): number {
  if (digitCount <= 0) {
    const first = formatted.search(/\d/);
    return first < 0 ? formatted.length : first;
  }
  let seen = 0;
  for (let index = 0; index < formatted.length; index++) {
    if (/\d/.test(formatted[index]!) && ++seen === digitCount) return index + 1;
  }
  return formatted.length;
}
