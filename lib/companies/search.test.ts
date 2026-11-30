import { describe, expect, it } from "vitest";
import { matchesCompanySearch } from "./search";

const sti = { cnpj: "16958146000184", legalName: "Soluções em TI Ltda", tradeName: "STI" };
const sd = { cnpj: "24524791000117", legalName: "SD Distribuidora", tradeName: null };

describe("matchesCompanySearch", () => {
  it("empty search shows everything", () => {
    expect(matchesCompanySearch(sti, "  ")).toBe(true);
  });

  it("matches CNPJ with or without punctuation, partial", () => {
    expect(matchesCompanySearch(sti, "16.958.146/0001-84")).toBe(true);
    expect(matchesCompanySearch(sti, "16958")).toBe(true);
    expect(matchesCompanySearch(sd, "16958")).toBe(false);
  });

  it("matches razão social and nome fantasia, ignoring case and accents", () => {
    expect(matchesCompanySearch(sti, "solucoes")).toBe(true);
    expect(matchesCompanySearch(sti, "sti")).toBe(true);
    expect(matchesCompanySearch(sd, "distribuidora")).toBe(true);
    expect(matchesCompanySearch(sd, "sti")).toBe(false);
  });
});
