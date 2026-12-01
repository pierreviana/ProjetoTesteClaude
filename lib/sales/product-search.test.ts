import { describe, expect, it } from "vitest";
import { findByExactCode, searchProducts } from "./product-search";

const products = [
  { id: "1", name: "Café tradicional 500 g", code: "7891000100103" },
  { id: "2", name: "Café extraforte 500 g", code: "7891000100110" },
  { id: "3", name: "Açúcar cristal", code: null },
  { id: "4", name: "Bolo de café", code: "B-10" },
];

describe("PDV product search", () => {
  it("filters by name ignoring accents and case; words in any order", () => {
    expect(searchProducts(products, "acucar").map((p) => p.id)).toEqual(["3"]);
    expect(searchProducts(products, "500 extra").map((p) => p.id)).toEqual(["2"]);
  });

  it("name prefix comes before 'contains'", () => {
    expect(searchProducts(products, "cafe").map((p) => p.id)).toEqual(["2", "1", "4"]);
  });

  it("finds by code (barcode) and ranks the exact code first", () => {
    expect(searchProducts(products, "7891000100110").map((p) => p.id)).toEqual(["2"]);
    expect(searchProducts(products, "78910001001").map((p) => p.id)).toEqual(["2", "1"]); // same rank → by name
    expect(findByExactCode(products, " b-10 ")?.id).toBe("4");
    expect(findByExactCode(products, "789")).toBeNull();
  });

  it("empty text shows nothing; results are limited", () => {
    expect(searchProducts(products, "  ")).toEqual([]);
    expect(searchProducts(products, "a", 2)).toHaveLength(2);
  });
});
