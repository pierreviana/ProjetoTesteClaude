import { z } from "zod";

// Runtime validation + normalization for Customer input.
// Rules: agent_docs/business-rules.md. This runs on the server (Server Actions),
// so it is the source of truth — never rely on browser validation alone.

export const NAME_MIN = 2;
export const NAME_MAX = 120;

// Characters accepted as phone formatting; they are stripped before storing.
// Letters or other symbols are rejected instead of silently discarded.
const PHONE_ALLOWED = /^[\d\s().+-]*$/;

const nameSchema = z
  .string({ error: "Informe o nome" })
  .trim()
  .toUpperCase() // text fields are stored in uppercase (business-rules.md → Text in uppercase)
  .min(NAME_MIN, `O nome deve ter ao menos ${NAME_MIN} caracteres`)
  .max(NAME_MAX, `O nome deve ter no máximo ${NAME_MAX} caracteres`);

const emailSchema = z
  .string({ error: "Informe o e-mail" })
  .trim()
  .toLowerCase()
  .min(1, "Informe o e-mail")
  .pipe(z.email("E-mail inválido"));

const phoneSchema = z
  .string()
  .nullish()
  .transform((value) => (value ?? "").trim())
  .refine((value) => PHONE_ALLOWED.test(value), {
    error: "O telefone deve conter apenas números",
  })
  .transform((value) => value.replace(/\D/g, ""))
  .refine((digits) => digits === "" || (digits.length >= 10 && digits.length <= 11), {
    error: "O telefone deve ter 10 ou 11 dígitos",
  })
  .transform((digits): string | null => (digits === "" ? null : digits));

export const customerInputSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  active: z.boolean().default(true),
});

// Create and update share the same field rules (the form always sends every field).
export const createCustomerSchema = customerInputSchema;
export const updateCustomerSchema = customerInputSchema;

export const customerIdSchema = z.cuid("Cliente inválido");

export type CustomerInput = z.output<typeof customerInputSchema>;

/**
 * Converts a submitted form into a plain object for the Zod schemas.
 * A checkbox is absent from FormData when unchecked, so `active` is derived
 * from its presence.
 */
export function customerFormToObject(formData: FormData): Record<string, unknown> {
  const text = (key: string): string | undefined => {
    const value = formData.get(key);
    return typeof value === "string" ? value : undefined;
  };
  return {
    name: text("name"),
    email: text("email"),
    phone: text("phone"),
    active: formData.get("active") === "on",
  };
}

/** Flattens Zod issues into `{ field: messages[] }` for per-field form errors. */
export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
