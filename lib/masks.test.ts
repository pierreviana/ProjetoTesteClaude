import { describe, expect, it } from "vitest";
import { caretAfterDigits, maskCep, maskCnpj, maskCpf, maskDecimal, maskMoney, maskPhone } from "./masks";
import { normalizePrice } from "./products/price";
import { parseScaled } from "./sales/decimal";

describe("pattern masks (formatted while typing)", () => {
  it("CNPJ grows digit by digit and ignores extra characters", () => {
    expect(["1", "11", "112", "11222", "11222333", "112223330", "1122233300018", "11222333000181"].map(maskCnpj)).toEqual([
      "1", "11", "11.2", "11.222", "11.222.333", "11.222.333/0", "11.222.333/0001-8", "11.222.333/0001-81",
    ]);
    expect(maskCnpj("11.222.333/0001-81999abc")).toBe("11.222.333/0001-81");
  });

  it("CPF and CEP", () => {
    expect(maskCpf("12345678909")).toBe("123.456.789-09");
    expect(maskCpf("1234")).toBe("123.4");
    expect(maskCep("01310100")).toBe("01310-100");
    expect(maskCep("01310")).toBe("01310");
  });

  it("phone: landline (10) and mobile (11)", () => {
    expect(maskPhone("")).toBe("");
    expect(maskPhone("1")).toBe("(1");
    expect(maskPhone("1134")).toBe("(11) 34");
    expect(maskPhone("1134567890")).toBe("(11) 3456-7890");
    expect(maskPhone("11987654321")).toBe("(11) 98765-4321");
    expect(maskPhone("(11) 98765-43219")).toBe("(11) 98765-4321");
  });
});

describe("money mask (ATM style)", () => {
  it("fills from the cents", () => {
    expect(["1", "12", "123", "1234", "123456", "12345678"].map((v) => maskMoney(v))).toEqual([
      "0,01", "0,12", "1,23", "12,34", "1.234,56", "123.456,78",
    ]);
  });

  it("backspace removes the last digit; empty stays empty", () => {
    expect(maskMoney("1,2")).toBe("0,12"); // "1,23" with the 3 deleted
    expect(maskMoney("0,0")).toBe("");
    expect(maskMoney("")).toBe("");
  });

  it("reformats stored values and caps at DECIMAL(12,2)", () => {
    expect(maskMoney("1234,50")).toBe("1.234,50");
    expect(maskMoney("9".repeat(15))).toBe("9.999.999.999,99");
  });

  it("the server parsers accept the masked text", () => {
    expect(normalizePrice(maskMoney("123456"))).toBe("1234.56");
    expect(parseScaled(maskMoney("1050"), 2)).toBe(1050n);
  });
});

describe("decimal mask (quantity / percent)", () => {
  it("keeps one comma, limits decimals, reads '.' as ','", () => {
    expect(maskDecimal("1.5", 3)).toBe("1,5");
    expect(maskDecimal("2,12345", 3)).toBe("2,123");
    expect(maskDecimal(",5", 2)).toBe("0,5");
    expect(maskDecimal("1,2,3", 3)).toBe("1,23");
    expect(maskDecimal("abc12", 3)).toBe("12");
  });
});

describe("caret", () => {
  it("lands right after the n-th digit", () => {
    expect(caretAfterDigits("11.222.333", 3)).toBe(4);
    expect(caretAfterDigits("(11) 9", 2)).toBe(3);
    expect(caretAfterDigits("(11) 9", 0)).toBe(1);
  });
});
