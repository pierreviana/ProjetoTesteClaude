import { describe, expect, it } from "vitest";
import { describeSaleFilters, parseSaleFilters, saleDateRange, saleFiltersToParams } from "./filters";

const SELLER = "cmseller000000000000000001";

describe("sale filters", () => {
  it("parses known values and ignores invalid ones", () => {
    expect(parseSaleFilters({ status: "finalizadas", vendedor: SELLER, de: "2026-11-01", ate: "2026-11-30" })).toEqual({
      status: "finalizadas",
      vendedor: SELLER,
      de: "2026-11-01",
      ate: "2026-11-30",
    });
    expect(parseSaleFilters({ status: "abertas", vendedor: "x", de: "01/11/2026", ate: "2026-13-45" })).toEqual({
      status: undefined,
      vendedor: undefined,
      de: undefined,
      ate: undefined,
    });
  });

  it("date range uses São Paulo day bounds, 'até' inclusive", () => {
    const range = saleDateRange({ de: "2026-11-30", ate: "2026-11-30" });
    expect(range.gte?.toISOString()).toBe("2026-11-30T03:00:00.000Z");
    expect(range.lt?.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(saleDateRange({})).toEqual({});
  });

  it("serializes and describes", () => {
    expect(saleFiltersToParams({ status: "canceladas" })).toEqual({ status: "canceladas" });
    expect(describeSaleFilters("12", { vendedor: SELLER, de: "2026-11-01" }, "Ana")).toBe('Busca: "12" · Vendedor: Ana · De: 01/11/2026');
    expect(describeSaleFilters("", {})).toBeUndefined();
  });
});
