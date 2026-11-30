import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import type { ProductUnitCode } from "@/lib/products/units";
import type { DayRange } from "./dashboard-period";
import { divRound, scaledToString, stringToScaled } from "./decimal";

// Sales dashboard aggregates (business-rules.md → Sales dashboard).
// - Always scoped by the server-resolved companyId (security.md).
// - Parameterized SQL only (Prisma.sql), never string concatenation.
// - Money comes back as exact decimal text; math uses integer cents.
// - "Data" of a sale = finishedAt (UTC in the DB), grouped by São Paulo day.

export interface PeriodTotals {
  /** Finalized sales. */
  revenue: string; // "1234.50"
  count: number;
  /** Item lines in finalized sales. */
  itemLines: number;
  discount: string;
  /** Revenue + discounts (value before discounts). */
  gross: string;
  cancelledCount: number;
  cancelledTotal: string;
  /** revenue / count, or "0.00". */
  averageTicket: string;
}

export interface DailyPoint {
  /** "YYYY-MM-DD" or "YYYY-MM" (monthly buckets for long periods). */
  bucket: string;
  revenue: string;
  count: number;
}

export interface ProductRank {
  name: string;
  unit: ProductUnitCode;
  revenue: string;
  quantity: string;
}

export interface SellerPerformance {
  id: string;
  name: string;
  count: number;
  revenue: string;
  averageTicket: string;
  discount: string;
  cancelledCount: number;
}

export interface SalesDashboard {
  current: PeriodTotals;
  previous: PeriodTotals;
  granularity: "day" | "month";
  series: DailyPoint[];
  topByRevenue: ProductRank[];
  topByQuantity: ProductRank[];
  sellers: SellerPerformance[];
}

const TOP_LIMIT = 10;
/** Periods longer than this are charted by month. */
export const DAILY_MAX_DAYS = 62;

/** Timestamp param as UTC "timestamp without time zone" (the column's type). */
function ts(date: Date): Prisma.Sql {
  return Prisma.sql`(${date.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;
}

function scope(companyId: string, range: DayRange, sellerId: string | undefined, alias = "s"): Prisma.Sql {
  const a = Prisma.raw(`"${alias}"`);
  return Prisma.sql`${a}."companyId" = ${companyId}
    AND ${a}."finishedAt" >= ${ts(range.from)} AND ${a}."finishedAt" < ${ts(range.to)}
    ${sellerId ? Prisma.sql`AND ${a}."sellerId" = ${sellerId}` : Prisma.empty}`;
}

function average(revenue: string, count: number): string {
  if (count === 0) return "0.00";
  return scaledToString(divRound(stringToScaled(revenue, 2), BigInt(count)), 2);
}

async function totals(companyId: string, range: DayRange, sellerId?: string): Promise<PeriodTotals> {
  const [[sales], [items]] = await Promise.all([
    prisma.$queryRaw<{ count: number; revenue: string; cancelled_count: number; cancelled_total: string }[]>`
      SELECT count(*) FILTER (WHERE s.status = 'FINALIZADA')::int AS count,
             coalesce(sum(s.total) FILTER (WHERE s.status = 'FINALIZADA'), 0)::text AS revenue,
             count(*) FILTER (WHERE s.status = 'CANCELADA')::int AS cancelled_count,
             coalesce(sum(s.total) FILTER (WHERE s.status = 'CANCELADA'), 0)::text AS cancelled_total
        FROM sales s
       WHERE ${scope(companyId, range, sellerId)}`,
    prisma.$queryRaw<{ lines: number; discount: string }[]>`
      SELECT count(i.id)::int AS lines, coalesce(sum(i."discountAmount"), 0)::text AS discount
        FROM sale_items i JOIN sales s ON s.id = i."saleId"
       WHERE s.status = 'FINALIZADA' AND ${scope(companyId, range, sellerId)}`,
  ]);
  const revenue = scaledToString(stringToScaled(sales!.revenue, 2), 2);
  const discount = scaledToString(stringToScaled(items!.discount, 2), 2);
  return {
    revenue,
    count: sales!.count,
    itemLines: items!.lines,
    discount,
    gross: scaledToString(stringToScaled(revenue, 2) + stringToScaled(discount, 2), 2),
    cancelledCount: sales!.cancelled_count,
    cancelledTotal: scaledToString(stringToScaled(sales!.cancelled_total, 2), 2),
    averageTicket: average(revenue, sales!.count),
  };
}

/** Every bucket of the period, including empty ones (a gap is information). */
function fillBuckets(range: DayRange, granularity: "day" | "month", rows: { bucket: string; revenue: string; count: number }[]): DailyPoint[] {
  const byBucket = new Map(rows.map((row) => [row.bucket, row]));
  const buckets: string[] = [];
  const cursor = new Date(`${range.firstDay}T12:00:00-03:00`);
  const last = new Date(`${range.lastDay}T12:00:00-03:00`);
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
  while (cursor <= last) {
    const day = ymd.format(cursor);
    const bucket = granularity === "day" ? day : day.slice(0, 7);
    if (buckets.at(-1) !== bucket) buckets.push(bucket);
    cursor.setTime(cursor.getTime() + 86_400_000);
  }
  return buckets.map((bucket) => {
    const row = byBucket.get(bucket);
    return { bucket, revenue: row ? scaledToString(stringToScaled(row.revenue, 2), 2) : "0.00", count: row?.count ?? 0 };
  });
}

export async function getSalesDashboard(
  companyId: string,
  current: DayRange,
  previous: DayRange,
  sellerId?: string,
): Promise<SalesDashboard> {
  const granularity = current.days > DAILY_MAX_DAYS ? "month" : "day";
  const format = granularity === "day" ? "YYYY-MM-DD" : "YYYY-MM";
  const localTime = Prisma.sql`((s."finishedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Sao_Paulo')`;

  const [currentTotals, previousTotals, seriesRows, topRevenue, topQuantity, sellerRows, sellerDiscounts] = await Promise.all([
    totals(companyId, current, sellerId),
    totals(companyId, previous, sellerId),
    prisma.$queryRaw<{ bucket: string; revenue: string; count: number }[]>`
      SELECT to_char(${localTime}, ${format}) AS bucket, sum(s.total)::text AS revenue, count(*)::int AS count
        FROM sales s
       WHERE s.status = 'FINALIZADA' AND ${scope(companyId, current, sellerId)}
       GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw<{ name: string; unit: ProductUnitCode; revenue: string; quantity: string }[]>`
      SELECT i."productName" AS name, i.unit::text AS unit, sum(i.total)::text AS revenue, sum(i.quantity)::text AS quantity
        FROM sale_items i JOIN sales s ON s.id = i."saleId"
       WHERE s.status = 'FINALIZADA' AND ${scope(companyId, current, sellerId)}
       GROUP BY 1, 2 ORDER BY sum(i.total) DESC, 1 LIMIT ${TOP_LIMIT}`,
    prisma.$queryRaw<{ name: string; unit: ProductUnitCode; revenue: string; quantity: string }[]>`
      SELECT i."productName" AS name, i.unit::text AS unit, sum(i.total)::text AS revenue, sum(i.quantity)::text AS quantity
        FROM sale_items i JOIN sales s ON s.id = i."saleId"
       WHERE s.status = 'FINALIZADA' AND ${scope(companyId, current, sellerId)}
       GROUP BY 1, 2 ORDER BY sum(i.quantity) DESC, 1 LIMIT ${TOP_LIMIT}`,
    prisma.$queryRaw<{ id: string; name: string; count: number; revenue: string; cancelled_count: number }[]>`
      SELECT u.id, u.name,
             count(*) FILTER (WHERE s.status = 'FINALIZADA')::int AS count,
             coalesce(sum(s.total) FILTER (WHERE s.status = 'FINALIZADA'), 0)::text AS revenue,
             count(*) FILTER (WHERE s.status = 'CANCELADA')::int AS cancelled_count
        FROM sales s JOIN users u ON u.id = s."sellerId"
       WHERE ${scope(companyId, current, sellerId)}
       GROUP BY u.id, u.name ORDER BY sum(s.total) FILTER (WHERE s.status = 'FINALIZADA') DESC NULLS LAST, u.name`,
    prisma.$queryRaw<{ id: string; discount: string }[]>`
      SELECT s."sellerId" AS id, coalesce(sum(i."discountAmount"), 0)::text AS discount
        FROM sale_items i JOIN sales s ON s.id = i."saleId"
       WHERE s.status = 'FINALIZADA' AND ${scope(companyId, current, sellerId)}
       GROUP BY 1`,
  ]);

  const discountBySeller = new Map(sellerDiscounts.map((row) => [row.id, row.discount]));
  const rank = (row: { name: string; unit: ProductUnitCode; revenue: string; quantity: string }): ProductRank => ({
    name: row.name,
    unit: row.unit,
    revenue: scaledToString(stringToScaled(row.revenue, 2), 2),
    quantity: scaledToString(stringToScaled(row.quantity, 3), 3),
  });

  return {
    current: currentTotals,
    previous: previousTotals,
    granularity,
    series: fillBuckets(current, granularity, seriesRows),
    topByRevenue: topRevenue.map(rank),
    topByQuantity: topQuantity.map(rank),
    sellers: sellerRows.map((row) => {
      const revenue = scaledToString(stringToScaled(row.revenue, 2), 2);
      return {
        id: row.id,
        name: row.name,
        count: row.count,
        revenue,
        averageTicket: average(revenue, row.count),
        discount: scaledToString(stringToScaled(discountBySeller.get(row.id) ?? "0", 2), 2),
        cancelledCount: row.cancelled_count,
      };
    }),
  };
}
