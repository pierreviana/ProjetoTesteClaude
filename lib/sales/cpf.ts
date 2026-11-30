// CPF rules (agent_docs/security.md → CPF): check-digit validation, stored as
// 11 digits, masked everywhere except the open sale being edited.

export function cpfDigits(input: string): string {
  return input.replace(/\D/g, "");
}

export function isValidCpf(input: string): boolean {
  const digits = cpfDigits(input);
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  const check = (length: number): number => {
    let sum = 0;
    for (let index = 0; index < length; index++) sum += Number(digits[index]) * (length + 1 - index);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10]);
}

/** "12345678909" → "123.456.789-09" (only for the open sale screen). */
export function formatCpf(digits: string): string {
  return digits.length === 11 ? `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}` : digits;
}

/** "12345678909" → "***.456.789-**" (lists, reports, logs). */
export function maskCpf(digits: string | null | undefined): string {
  if (!digits || digits.length !== 11) return "";
  return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
}
