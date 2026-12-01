import { describe, expect, it } from "vitest";
import {
  createProductSchema,
  imageSlotsFromForm,
  productFormToObject,
  productIdSchema,
  toFieldErrors,
} from "./schema";

const valid = { name: "Café em grãos", description: "", price: "39,90", unit: "KG" };

function errorsFor(input: Record<string, unknown>): Record<string, string[]> {
  const result = createProductSchema.safeParse(input);
  if (result.success) throw new Error("expected validation to fail");
  return toFieldErrors(result.error);
}

describe("product schema", () => {
  it("normalizes a valid product", () => {
    expect(createProductSchema.parse({ ...valid, name: "  Café em grãos ", description: "  Torra média " })).toEqual({
      name: "CAFÉ EM GRÃOS",
      code: null,
      description: "TORRA MÉDIA",
      price: "39.90",
      unit: "KG",
    });
  });

  it("code: optional, trimmed, uppercased; letters/digits/./- only, up to 50", () => {
    expect(createProductSchema.parse({ ...valid, code: " 7891234567895 " }).code).toBe("7891234567895");
    expect(createProductSchema.parse({ ...valid, code: "abc-1.2" }).code).toBe("ABC-1.2");
    expect(createProductSchema.parse({ ...valid, code: "  " }).code).toBeNull();
    expect(createProductSchema.safeParse({ ...valid, code: "12 34" }).success).toBe(false);
    expect(createProductSchema.safeParse({ ...valid, code: "9".repeat(51) }).success).toBe(false);
  });

  it("stores an empty description as null", () => {
    for (const description of ["", "   ", undefined, null]) {
      expect(createProductSchema.parse({ ...valid, description }).description).toBeNull();
    }
  });

  it("enforces name length 2–120 after trim", () => {
    expect(errorsFor({ ...valid, name: " J " }).name).toBeDefined();
    expect(errorsFor({ ...valid, name: "a".repeat(121) }).name).toBeDefined();
    expect(createProductSchema.safeParse({ ...valid, name: "a".repeat(120) }).success).toBe(true);
  });

  it("limits description to 2000 characters", () => {
    expect(createProductSchema.safeParse({ ...valid, description: "a".repeat(2000) }).success).toBe(true);
    expect(errorsFor({ ...valid, description: "a".repeat(2001) }).description).toBeDefined();
  });

  it("requires a positive, well-formed price", () => {
    expect(errorsFor({ ...valid, price: "" }).price).toEqual(["Informe o valor"]);
    expect(errorsFor({ ...valid, price: "abc" }).price).toEqual(["Valor inválido. Ex.: 1.234,56"]);
    expect(errorsFor({ ...valid, price: "0,00" }).price).toEqual(["O valor deve ser maior que zero"]);
    expect(errorsFor({ ...valid, price: "-1" }).price).toBeDefined();
  });

  it("only accepts known units", () => {
    expect(errorsFor({ ...valid, unit: "TON" }).unit).toEqual(["Selecione a unidade de medida"]);
    expect(errorsFor({ ...valid, unit: undefined }).unit).toBeDefined();
    expect(createProductSchema.safeParse({ ...valid, unit: "M2" }).success).toBe(true);
  });

  it("drops unknown fields", () => {
    expect(createProductSchema.parse({ ...valid, id: "forged" })).not.toHaveProperty("id");
  });
});

describe("form helpers", () => {
  it("productFormToObject reads text fields only", () => {
    const form = new FormData();
    form.set("name", "Café");
    form.set("price", "10");
    form.set("unit", "UN");
    form.set("image_0", new File([], ""));
    expect(productFormToObject(form)).toEqual({ name: "Café", description: undefined, price: "10", unit: "UN" });
  });

  it("imageSlotsFromForm maps files and remove flags per slot", () => {
    const form = new FormData();
    form.set("image_0", new File([], "")); // untouched input
    form.set("image_1", new File([new Uint8Array([1])], "a.png"));
    form.set("remove_2", "on");
    const slots = imageSlotsFromForm(form);
    expect(slots.map((slot) => [slot.position, slot.file?.name ?? null, slot.remove])).toEqual([
      [0, null, false],
      [1, "a.png", false],
      [2, null, true],
    ]);
  });

  it("productIdSchema rejects non-cuid values", () => {
    expect(productIdSchema.safeParse("cmigx1q2w0000abcd1234efgh").success).toBe(true);
    expect(productIdSchema.safeParse("../../etc/passwd").success).toBe(false);
  });
});
