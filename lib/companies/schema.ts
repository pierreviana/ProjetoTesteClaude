import { z } from "zod";
import { cnpjDigits, isValidCnpj, UFS } from "./cnpj";

// Company validation (business-rules.md → Companies → Company).

const text = (label: string, min: number, max: number) =>
  z
    .string({ error: `Informe ${label}` })
    .trim()
    .toUpperCase() // stored in uppercase (business-rules.md → Text in uppercase)
    .min(min, min > 1 ? `${label[0]!.toUpperCase()}${label.slice(1)} deve ter ao menos ${min} caracteres` : `Informe ${label}`)
    .max(max, `${label[0]!.toUpperCase()}${label.slice(1)} deve ter no máximo ${max} caracteres`);

const optionalText = (label: string, max: number) =>
  z
    .string()
    .nullish()
    .transform((value) => (value ?? "").trim().toUpperCase())
    .refine((value) => value.length <= max, { error: `${label} deve ter no máximo ${max} caracteres` })
    .transform((value): string | null => (value === "" ? null : value));

export const companySchema = z.object({
  cnpj: z
    .string({ error: "Informe o CNPJ" })
    .transform((value) => cnpjDigits(value))
    .refine((digits) => digits.length > 0, { error: "Informe o CNPJ" })
    .refine((digits) => digits.length === 0 || isValidCnpj(digits), { error: "CNPJ inválido" }),
  legalName: text("a razão social", 2, 150),
  tradeName: optionalText("O nome fantasia", 120),
  cep: z
    .string({ error: "Informe o CEP" })
    .transform((value) => value.replace(/\D/g, ""))
    .refine((digits) => digits.length === 8, { error: "CEP deve ter 8 dígitos" }),
  street: text("o logradouro", 1, 150),
  number: text("o número", 1, 20),
  complement: optionalText("O complemento", 100),
  district: text("o bairro", 1, 100),
  city: text("a cidade", 1, 100),
  state: z.enum(UFS, { error: "Selecione a UF" }),
  active: z.boolean().default(true),
});

export type CompanyInput = z.output<typeof companySchema>;

export const companyIdSchema = z.cuid("Empresa inválida");

const FIELDS = ["cnpj", "legalName", "tradeName", "cep", "street", "number", "complement", "district", "city", "state"] as const;

export function companyFormToObject(formData: FormData): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  for (const key of FIELDS) {
    const value = formData.get(key);
    record[key] = typeof value === "string" ? value : undefined;
  }
  record.active = formData.get("active") === "on";
  return record;
}

export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
