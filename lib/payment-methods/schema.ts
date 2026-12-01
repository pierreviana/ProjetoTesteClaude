import { z } from "zod";
import { PAYMENT_KINDS } from "./kinds";

// Payment method input (business-rules.md → Payment methods). Server-side.

export const NAME_MIN = 2;
export const NAME_MAX = 60;

export const paymentMethodSchema = z.object({
  name: z
    .string({ error: "Informe o nome" })
    .trim()
    .toUpperCase() // stored in uppercase (business-rules.md → Text in uppercase)
    .min(NAME_MIN, `O nome deve ter ao menos ${NAME_MIN} caracteres`)
    .max(NAME_MAX, `O nome deve ter no máximo ${NAME_MAX} caracteres`),
  kind: z.enum(PAYMENT_KINDS, { error: "Selecione o tipo" }),
  active: z.boolean().default(true),
});

export type PaymentMethodInput = z.output<typeof paymentMethodSchema>;

export const paymentMethodIdSchema = z.cuid("Forma de pagamento inválida");

export function paymentMethodFormToObject(formData: FormData): Record<string, unknown> {
  const text = (key: string): string | undefined => {
    const value = formData.get(key);
    return typeof value === "string" ? value : undefined;
  };
  return { name: text("name"), kind: text("kind") || undefined, active: formData.get("active") === "on" };
}

export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
