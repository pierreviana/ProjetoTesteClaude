import { describe, expect, it } from "vitest";
import { formatCep, formatCnpj, isValidCnpj } from "./cnpj";
import { describeCompanyFilters, parseCompanyFilters } from "./filters";
import { companyFormToObject, companySchema, toFieldErrors } from "./schema";

const valid = {
  cnpj: "11.222.333/0001-81",
  legalName: " ACME Comércio LTDA ",
  tradeName: "",
  cep: "01310-100",
  street: "Av. Paulista",
  number: "1000",
  complement: "",
  district: "Bela Vista",
  city: "São Paulo",
  state: "SP",
  active: true,
};

describe("CNPJ", () => {
  it("validates check digits and formats", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000182")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("123")).toBe(false);
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatCep("01310100")).toBe("01310-100");
  });
});

describe("companySchema", () => {
  it("normalizes digits, trims text and turns empty optionals into null", () => {
    expect(companySchema.parse(valid)).toEqual({
      ...valid,
      cnpj: "11222333000181",
      legalName: "ACME COMÉRCIO LTDA",
      tradeName: null,
      cep: "01310100",
      street: valid.street.toUpperCase(),
      number: valid.number.toUpperCase(),
      district: valid.district.toUpperCase(),
      city: valid.city.toUpperCase(),
      complement: null,
    });
  });

  it("rejects invalid CNPJ, short CEP, unknown UF and missing required fields", () => {
    const result = companySchema.safeParse({ ...valid, cnpj: "11.222.333/0001-82", cep: "123", state: "XX", street: "", city: "" });
    expect(result.success).toBe(false);
    if (result.success) return;
    const errors = toFieldErrors(result.error);
    expect(errors.cnpj).toEqual(["CNPJ inválido"]);
    expect(errors.cep).toEqual(["CEP deve ter 8 dígitos"]);
    expect(Object.keys(errors).sort()).toEqual(["cep", "city", "cnpj", "state", "street"]);
  });

  it("form helper maps the checkbox", () => {
    const form = new FormData();
    form.set("cnpj", "x");
    expect(companyFormToObject(form)).toMatchObject({ cnpj: "x", active: false });
  });
});

describe("company filters", () => {
  it("parses, ignores invalid values and describes", () => {
    expect(parseCompanyFilters({ status: "ativas", uf: "RJ" })).toEqual({ status: "ativas", uf: "RJ" });
    expect(parseCompanyFilters({ status: "todas", uf: "XX" })).toEqual({ status: undefined, uf: undefined });
    expect(describeCompanyFilters("acme", { uf: "SP" })).toBe('Busca: "acme" · UF: SP');
  });
});
