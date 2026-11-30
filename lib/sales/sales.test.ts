import { describe, expect, it } from "vitest";
import { itemAmounts } from "./calc";
import { formatCpf, isValidCpf, maskCpf } from "./cpf";
import { formatQuantity, parseScaled, scaledToString, stringToScaled } from "./decimal";
import { saleHeaderSchema, saleItemSchema, toFieldErrors } from "./schema";

const ID = "cmigx1q2w0000abcd1234efgh";

describe("decimal helpers", () => {
  it("parses pt-BR and international formats into scaled integers", () => {
    expect(parseScaled("2", 3)).toBe(2000n);
    expect(parseScaled("1,5", 3)).toBe(1500n);
    expect(parseScaled("1.234,56", 2)).toBe(123456n);
    expect(parseScaled("9.00", 2)).toBe(900n);
    expect(parseScaled("10,5%", 2)).toBe(1050n);
  });

  it("rejects garbage and too many decimals", () => {
    for (const bad of ["", "abc", "1,2345", "-1", "1e3"]) expect(parseScaled(bad, 3)).toBeNull();
  });

  it("converts to/from canonical strings and formats quantities", () => {
    expect(scaledToString(123450n, 2)).toBe("1234.50");
    expect(scaledToString(5n, 2)).toBe("0.05");
    expect(stringToScaled("1234.5", 2)).toBe(123450n);
    expect(formatQuantity("2.500")).toBe("2,5");
    expect(formatQuantity("10.000")).toBe("10");
  });
});

describe("itemAmounts", () => {
  it("quantity × unit price, rounded to cents (no float drift)", () => {
    // 3 × 0,10 must be exactly 0,30 (floats give 0.30000000000000004)
    expect(itemAmounts({ quantityMilli: 3000n, unitPriceCents: 10n })).toEqual({ ok: true, grossCents: 30n, discountCents: 0n, totalCents: 30n });
    // 0,333 × 3,00 = 0,999 → 1,00
    expect(itemAmounts({ quantityMilli: 333n, unitPriceCents: 300n })).toMatchObject({ totalCents: 100n });
  });

  it("applies a % or R$ discount, never both", () => {
    expect(itemAmounts({ quantityMilli: 2000n, unitPriceCents: 900n, discountPercentHundredths: 1000n })).toMatchObject({ discountCents: 180n, totalCents: 1620n });
    expect(itemAmounts({ quantityMilli: 2000n, unitPriceCents: 900n, discountCents: 300n })).toMatchObject({ totalCents: 1500n });
    expect(itemAmounts({ quantityMilli: 2000n, unitPriceCents: 900n, discountCents: 1n, discountPercentHundredths: 1n })).toEqual({ ok: false, error: "both_discounts" });
  });

  it("rejects a discount above the gross value or above 100%", () => {
    expect(itemAmounts({ quantityMilli: 1000n, unitPriceCents: 900n, discountCents: 901n })).toEqual({ ok: false, error: "discount_too_high" });
    expect(itemAmounts({ quantityMilli: 1000n, unitPriceCents: 900n, discountPercentHundredths: 10_001n })).toEqual({ ok: false, error: "percent_too_high" });
    expect(itemAmounts({ quantityMilli: 1000n, unitPriceCents: 900n, discountPercentHundredths: 10_000n })).toMatchObject({ totalCents: 0n });
  });
});

describe("CPF", () => {
  it("validates check digits", () => {
    expect(isValidCpf("123.456.789-09")).toBe(true);
    expect(isValidCpf("12345678909")).toBe(true);
    expect(isValidCpf("123.456.789-00")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });

  it("formats in full only for the open sale, masks elsewhere", () => {
    expect(formatCpf("12345678909")).toBe("123.456.789-09");
    expect(maskCpf("12345678909")).toBe("***.456.789-**");
    expect(maskCpf(null)).toBe("");
  });
});

describe("sale schemas", () => {
  it("header: optional customer and CPF, required seller, CPF normalized", () => {
    expect(saleHeaderSchema.parse({ customerId: "", sellerId: ID, cpf: "123.456.789-09" })).toEqual({ customerId: null, sellerId: ID, cpf: "12345678909" });
    expect(saleHeaderSchema.parse({ sellerId: ID, cpf: "" }).cpf).toBeNull();
    const result = saleHeaderSchema.safeParse({ sellerId: ID, cpf: "123.456.789-00" });
    expect(result.success).toBe(false);
    if (!result.success) expect(toFieldErrors(result.error).cpf).toEqual(["CPF inválido"]);
  });

  it("item: product required, quantity > 0 with up to 3 decimals, optional discounts", () => {
    expect(saleItemSchema.parse({ productId: ID, quantity: "1,5", discountPercent: "", discountAmount: "2,00" })).toEqual({
      productId: ID,
      quantity: 1500n,
      discountPercent: null,
      discountAmount: 200n,
    });
    const bad = saleItemSchema.safeParse({ productId: "x", quantity: "0" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(Object.keys(toFieldErrors(bad.error)).sort()).toEqual(["productId", "quantity"]);
  });
});
