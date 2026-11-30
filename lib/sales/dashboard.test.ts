import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/lib/generated/prisma/client";

// $queryRaw is mocked: checks the mapping/math and that every query is scoped
// by the company (the SQL itself was validated against the real database).
const queryRaw = vi.fn();
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: (...args: unknown[]) => queryRaw(...args) } }));

const { getSalesDashboard } = await import("./dashboard");
const { resolvePeriod } = await import("./dashboard-period");

const CO = "ccompany00000000000000001";
const now = new Date("2026-11-30T13:00:00Z");

/** Rebuilds the final parameterized query exactly as Prisma would send it. */
function sqlText(call: unknown[]): { text: string; values: unknown[] } {
  const query = Prisma.sql(call[0] as TemplateStringsArray, ...(call.slice(1) as Prisma.Sql[]));
  return { text: query.sql, values: query.values };
}

beforeEach(() => {
  queryRaw.mockReset();
  // Order of calls: totals(current) x2, totals(previous) x2, series, top revenue, top qty, sellers, seller discounts
  queryRaw
    .mockResolvedValueOnce([{ count: 3, revenue: "100.1", cancelled_count: 1, cancelled_total: "20" }])
    .mockResolvedValueOnce([{ lines: 5, discount: "4.9" }])
    .mockResolvedValueOnce([{ count: 0, revenue: "0", cancelled_count: 0, cancelled_total: "0" }])
    .mockResolvedValueOnce([{ lines: 0, discount: "0" }])
    .mockResolvedValueOnce([{ bucket: "2026-11-29", revenue: "100.1", count: 3 }])
    .mockResolvedValueOnce([{ name: "Café", unit: "KG", revenue: "60.1", quantity: "2.5" }])
    .mockResolvedValueOnce([{ name: "Café", unit: "KG", revenue: "60.1", quantity: "2.5" }])
    .mockResolvedValueOnce([{ id: "u1", name: "Ana", count: 3, revenue: "100.1", cancelled_count: 1 }])
    .mockResolvedValueOnce([{ id: "u1", discount: "4.9" }]);
});

describe("getSalesDashboard", () => {
  it("computes exact totals: gross = revenue + discounts, ticket = revenue / count (cents)", async () => {
    const period = resolvePeriod({ periodo: "7d" }, now);
    const data = await getSalesDashboard(CO, period.current, period.previous);
    expect(data.current).toEqual({
      revenue: "100.10",
      count: 3,
      itemLines: 5,
      discount: "4.90",
      gross: "105.00",
      cancelledCount: 1,
      cancelledTotal: "20.00",
      averageTicket: "33.37", // 100.10 / 3 = 33.3666… → 33.37
    });
    expect(data.previous).toMatchObject({ count: 0, averageTicket: "0.00" });
    expect(data.sellers).toEqual([{ id: "u1", name: "Ana", count: 3, revenue: "100.10", averageTicket: "33.37", discount: "4.90", cancelledCount: 1 }]);
    expect(data.topByRevenue[0]).toEqual({ name: "Café", unit: "KG", revenue: "60.10", quantity: "2.500" });
  });

  it("fills every day of the period, including days without sales", async () => {
    const period = resolvePeriod({ periodo: "7d" }, now);
    const data = await getSalesDashboard(CO, period.current, period.previous);
    expect(data.granularity).toBe("day");
    expect(data.series.map((point) => point.bucket)).toEqual([
      "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30",
    ]);
    expect(data.series.find((point) => point.bucket === "2026-11-29")).toEqual({ bucket: "2026-11-29", revenue: "100.10", count: 3 });
    expect(data.series[0]).toEqual({ bucket: "2026-11-24", revenue: "0.00", count: 0 });
  });

  it("every query is scoped by the company and (optionally) the seller, as parameters", async () => {
    const period = resolvePeriod({ periodo: "7d" }, now);
    await getSalesDashboard(CO, period.current, period.previous, "cseller00000000000000001");
    expect(queryRaw).toHaveBeenCalledTimes(9);
    for (const call of queryRaw.mock.calls) {
      const { text, values } = sqlText(call);
      expect(text).toContain('"companyId" =');
      expect(values).toContain(CO);
      expect(values).toContain("cseller00000000000000001");
      expect(text).not.toContain(CO); // never interpolated into the SQL text
    }
  });

  it("long periods are charted by month", async () => {
    const period = resolvePeriod({ periodo: "personalizado", de: "2026-01-01", ate: "2026-11-30" }, now);
    const data = await getSalesDashboard(CO, period.current, period.previous);
    expect(data.granularity).toBe("month");
    expect(data.series).toHaveLength(11);
  });
});
