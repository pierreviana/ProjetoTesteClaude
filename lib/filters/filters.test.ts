import { describe, expect, it } from "vitest";
import { customerFiltersToParams, describeCustomerFilters, parseCustomerFilters } from "../customers/filters";
import { describeProductFilters, parseProductFilters, productFiltersToParams } from "../products/filters";
import { describeUserFilters, parseUserFilters, userFiltersToParams } from "../users/filters";

describe("customer filters", () => {
  it("parses known values and ignores invalid ones", () => {
    expect(parseCustomerFilters({ status: "ativos", telefone: "sem" })).toEqual({ status: "ativos", telefone: "sem" });
    expect(parseCustomerFilters({ status: "todos", telefone: ["com", "sem"] })).toEqual({ status: undefined, telefone: "com" });
    expect(parseCustomerFilters(new URLSearchParams("status=inativos"))).toEqual({ status: "inativos", telefone: undefined });
  });

  it("serializes only set filters and describes them for reports", () => {
    expect(customerFiltersToParams({ status: "ativos" })).toEqual({ status: "ativos" });
    expect(describeCustomerFilters("ana", { status: "ativos", telefone: "com" })).toBe('Busca: "ana" · Status: ativos · Telefone: com telefone');
    expect(describeCustomerFilters("", {})).toBeUndefined();
  });
});

describe("product filters", () => {
  it("normalizes price bounds like the form and ignores bad input", () => {
    expect(parseProductFilters({ unidade: "KG", precoMin: "1.234,5", precoMax: "abc", imagem: "com" })).toEqual({
      unidade: "KG",
      precoMin: "1234.50",
      precoMax: undefined,
      imagem: "com",
    });
    expect(parseProductFilters({ unidade: "TON" }).unidade).toBeUndefined();
  });

  it("round-trips to URL params in the input format", () => {
    expect(productFiltersToParams({ precoMin: "10.00", unidade: "UN" })).toEqual({ unidade: "UN", precoMin: "10,00" });
    expect(describeProductFilters("", { precoMax: "99.90", imagem: "sem" })).toBe("Preço máx.: R$ 99,90 · Imagem: sem imagem");
  });
});

describe("user filters", () => {
  it("parses, serializes and describes", () => {
    expect(parseUserFilters({ status: "inativos", acesso: "recente" })).toEqual({ status: "inativos", acesso: "recente" });
    expect(parseUserFilters({ acesso: "sempre" }).acesso).toBeUndefined();
    expect(userFiltersToParams({ acesso: "nunca" })).toEqual({ acesso: "nunca" });
    expect(describeUserFilters("", { acesso: "recente" })).toBe("Acesso: últimos 30 dias");
  });
});
