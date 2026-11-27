// Pure, deterministic formatting (same output on server and client — no
// locale/time dependence, so no hydration mismatch; gotcha #8).

/** Formats stored phone digits as (11) 98765-4321 or (11) 3456-7890. */
export function formatPhone(digits: string | null | undefined): string {
  if (!digits) return "";
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}
