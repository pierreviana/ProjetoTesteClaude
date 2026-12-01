import { z } from "zod";
import { isPositivePrice, normalizePrice } from "./price";
import { IMAGE_SLOTS, isEmptyFile } from "./images";
import { PRODUCT_UNITS } from "./units";

// Runtime validation + normalization for Product input (server-side source of
// truth). Rules: agent_docs/business-rules.md → Product.

export const NAME_MIN = 2;
export const NAME_MAX = 120;
export const DESCRIPTION_MAX = 2000;

const nameSchema = z
  .string({ error: "Informe o nome" })
  .trim()
  .toUpperCase() // text fields are stored in uppercase (business-rules.md → Text in uppercase)
  .min(NAME_MIN, `O nome deve ter ao menos ${NAME_MIN} caracteres`)
  .max(NAME_MAX, `O nome deve ter no máximo ${NAME_MAX} caracteres`);

const descriptionSchema = z
  .string()
  .nullish()
  .transform((value) => (value ?? "").trim().toUpperCase())
  .refine((value) => value.length <= DESCRIPTION_MAX, {
    error: `A descrição deve ter no máximo ${DESCRIPTION_MAX} caracteres`,
  })
  .transform((value): string | null => (value === "" ? null : value));

const priceSchema = z
  .string({ error: "Informe o valor" })
  .trim()
  .min(1, "Informe o valor")
  .transform((value, ctx): string => {
    const canonical = normalizePrice(value);
    if (canonical === null) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Ex.: 1.234,56" });
      return z.NEVER;
    }
    if (!isPositivePrice(canonical)) {
      ctx.addIssue({ code: "custom", message: "O valor deve ser maior que zero" });
      return z.NEVER;
    }
    return canonical;
  });

export const CODE_MAX = 50;

// Optional code / barcode (EAN): letters, digits, "-" and "."; stored uppercase
// so "abc1" and "ABC1" are the same code (unique per company).
const codeSchema = z
  .string()
  .nullish()
  .transform((value) => (value ?? "").trim().toUpperCase())
  .refine((value) => value.length <= CODE_MAX, { error: `O código deve ter no máximo ${CODE_MAX} caracteres` })
  .refine((value) => /^[A-Z0-9.-]*$/.test(value), { error: "Use apenas letras, números, ponto ou hífen no código" })
  .transform((value): string | null => (value === "" ? null : value));

const unitSchema = z.enum(PRODUCT_UNITS, { error: "Selecione a unidade de medida" });

export const productInputSchema = z.object({
  name: nameSchema,
  code: codeSchema,
  description: descriptionSchema,
  price: priceSchema,
  unit: unitSchema,
});

export const createProductSchema = productInputSchema;
export const updateProductSchema = productInputSchema;

export const productIdSchema = z.cuid("Produto inválido");

export type ProductInput = z.output<typeof productInputSchema>;

export function productFormToObject(formData: FormData): Record<string, unknown> {
  const text = (key: string): string | undefined => {
    const value = formData.get(key);
    return typeof value === "string" ? value : undefined;
  };
  return {
    name: text("name"),
    code: text("code"),
    description: text("description"),
    price: text("price"),
    unit: text("unit"),
  };
}

/** What the form asked for in one image slot. */
export interface ImageSlotRequest {
  position: number;
  file: File | null;
  remove: boolean;
}

/** Reads `image_0..2` (files) and `remove_0..2` (checkboxes) from the form. */
export function imageSlotsFromForm(formData: FormData): ImageSlotRequest[] {
  return Array.from({ length: IMAGE_SLOTS }, (_, position) => {
    const value = formData.get(`image_${position}`);
    return {
      position,
      file: isEmptyFile(value) ? null : (value as File),
      remove: formData.get(`remove_${position}`) === "on",
    };
  });
}

export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
