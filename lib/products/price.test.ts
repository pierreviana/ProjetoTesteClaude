import { describe, expect, it } from "vitest";
import { formatPrice, isPositivePrice, normalizePrice, priceToInput } from "./price";

describe("normalizePrice", () => {
  it.each([
    ["10", "10.00"],
    ["10.5", "10.50"],
    ["10,5", "10.50"],
    ["1234.56", "1234.56"],
    ["1234,56", "1234.56"],
    ["1.234,56", "1234.56"],
    ["R$ 1.234,56", "1234.56"],
    ["1.234.567", "1234567.00"],
    ["0,99", "0.99"],
    ["007,10", "7.10"],
    ["9999999999,99", "9999999999.99"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePrice(input)).toBe(expected);
  });

  it.each([
    "",
    "abc",
    "1,234,56",
    "12.34,5.6",
    "1.2345,00",
    "10.999",
    "1,999",
    "-5",
    "1e3",
    "99999999999",
  ])("rejects %s", (input) => {
    expect(normalizePrice(input)).toBeNull();
  });
});

describe("isPositivePrice", () => {
  it("is false only for zero", () => {
    expect(isPositivePrice("0.00")).toBe(false);
    expect(isPositivePrice("0.01")).toBe(true);
    expect(isPositivePrice("10.00")).toBe(true);
  });
});

describe("formatPrice / priceToInput", () => {
  it("formats as Brazilian currency without Intl", () => {
    expect(formatPrice("0.99")).toBe("R$ 0,99");
    expect(formatPrice("1234.50")).toBe("R$ 1.234,50");
    expect(formatPrice("9999999999.99")).toBe("R$ 9.999.999.999,99");
  });

  it("converts to the input format", () => {
    expect(priceToInput("1234.50")).toBe("1234,50");
  });
});
