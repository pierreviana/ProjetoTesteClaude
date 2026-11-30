import { z } from "zod";
import { isValidCpf, cpfDigits } from "./cpf";
import { parseScaled } from "./decimal";

// Runtime validation for the PDV forms (server is the source of truth).

const optionalCuid = z
  .string()
  .optional()
  .transform((value) => (value ? value : null))
  .pipe(z.cuid("Seleção inválida").nullable());

export const saleHeaderSchema = z.object({
  customerId: optionalCuid,
  sellerId: z.cuid("Selecione o vendedor"),
  cpf: z
    .string()
    .optional()
    .transform((value) => cpfDigits(value ?? ""))
    .refine((digits) => digits === "" || isValidCpf(digits), { error: "CPF inválido" })
    .transform((digits): string | null => (digits === "" ? null : digits)),
});
export type SaleHeaderInput = z.output<typeof saleHeaderSchema>;

const optionalScaled = (scale: number, message: string, maxIntegerDigits?: number) =>
  z
    .string()
    .optional()
    .transform((value, ctx): bigint | null => {
      const text = (value ?? "").trim();
      if (text === "") return null;
      const parsed = parseScaled(text, scale, maxIntegerDigits);
      if (parsed === null) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return parsed;
    });

export const saleItemSchema = z.object({
  productId: z.cuid("Selecione o produto"),
  quantity: optionalScaled(3, "Quantidade inválida (até 3 casas decimais)", 6).refine((value) => value !== null && value > 0n, {
    error: "Informe uma quantidade maior que zero",
  }),
  discountPercent: optionalScaled(2, "Desconto % inválido", 3),
  discountAmount: optionalScaled(2, "Desconto R$ inválido"),
});
export type SaleItemInput = z.output<typeof saleItemSchema>;

export function formToObject(formData: FormData, keys: string[]): Record<string, string | undefined> {
  return Object.fromEntries(
    keys.map((key) => {
      const value = formData.get(key);
      return [key, typeof value === "string" ? value : undefined];
    }),
  );
}

export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
