import { describe, expect, it } from "vitest";
import { dashboardFiltersToParams, parseDashboardFilters, percentChange, resolvePeriod } from "./dashboard-period";

// 2026-11-30 10:00 in São Paulo
const now = new Date("2026-11-30T13:00:00Z");
const iso = (date: Date) => date.toISOString();

describe("resolvePeriod", () => {
  it("defaults to the last 30 days and compares with the 30 days before", () => {
    const period = resolvePeriod(parseDashboardFilters({}), now);
    expect(period.current).toMatchObject({ firstDay: "2026-11-01", lastDay: "2026-11-30", days: 30 });
    expect(period.previous).toMatchObject({ firstDay: "2026-10-02", lastDay: "2026-10-31", days: 30 });
    expect(iso(period.current.from)).toBe("2026-11-01T03:00:00.000Z"); // São Paulo midnight
    expect(iso(period.current.to)).toBe("2026-12-01T03:00:00.000Z"); // exclusive
    expect(period.label).toBe("Últimos 30 dias");
  });

  it("today vs yesterday; 7 days; this month vs the previous same-length span", () => {
    expect(resolvePeriod({ periodo: "hoje" }, now).previous).toMatchObject({ firstDay: "2026-11-29", lastDay: "2026-11-29" });
    expect(resolvePeriod({ periodo: "7d" }, now).current).toMatchObject({ firstDay: "2026-11-24", days: 7 });
    expect(resolvePeriod({ periodo: "mes" }, now).current).toMatchObject({ firstDay: "2026-11-01", lastDay: "2026-11-30" });
  });

  it("last month handles the year change", () => {
    const january = new Date("2027-01-15T13:00:00Z");
    expect(resolvePeriod({ periodo: "mes-anterior" }, january).current).toMatchObject({
      firstDay: "2026-12-01",
      lastDay: "2026-12-31",
      days: 31,
    });
  });

  it("custom range: swaps inverted dates, caps at 366 days, formats the label", () => {
    const swapped = resolvePeriod({ periodo: "personalizado", de: "2026-11-20", ate: "2026-11-10" }, now);
    expect(swapped.current).toMatchObject({ firstDay: "2026-11-10", lastDay: "2026-11-20", days: 11 });
    expect(swapped.label).toBe("10/11/2026 a 20/11/2026");
    const huge = resolvePeriod({ periodo: "personalizado", de: "2020-01-01", ate: "2026-11-30" }, now);
    expect(huge.current.days).toBe(366);
  });
});

describe("filters", () => {
  it("invalid values fall back; defaults are not serialized", () => {
    expect(parseDashboardFilters({ periodo: "ano", vendedor: "x", de: "ontem" })).toEqual({ periodo: "30d", de: undefined, ate: undefined, vendedor: undefined });
    expect(dashboardFiltersToParams({ periodo: "30d", de: "2026-01-01" })).toEqual({});
    expect(dashboardFiltersToParams({ periodo: "personalizado", de: "2026-01-01", ate: "2026-01-31" })).toEqual({ periodo: "personalizado", de: "2026-01-01", ate: "2026-01-31" });
  });

  it("percentChange has no base when the previous value is zero", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(10, 0)).toBeNull();
  });
});
