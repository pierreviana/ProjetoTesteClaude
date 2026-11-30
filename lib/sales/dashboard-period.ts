import { z } from "zod";
import { compactParams, firstParam, type SearchParamsRecord } from "../filters/params";

// Dashboard period & filters (business-rules.md → Sales dashboard). Pure: the
// current time is passed in. Dates are São Paulo days (UTC−3, no DST since 2019).

export const PERIOD_PRESETS = ["hoje", "7d", "30d", "mes", "mes-anterior", "personalizado"] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  hoje: "Hoje",
  "7d": "Últimos 7 dias",
  "30d": "Últimos 30 dias",
  mes: "Este mês",
  "mes-anterior": "Mês passado",
  personalizado: "Personalizado",
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00-03:00`)));

const schema = z.object({
  periodo: z.enum(PERIOD_PRESETS).catch("30d"),
  de: isoDate.optional().catch(undefined),
  ate: isoDate.optional().catch(undefined),
  vendedor: z.cuid().optional().catch(undefined),
});

export type DashboardFilters = z.output<typeof schema>;

export function parseDashboardFilters(params: SearchParamsRecord | URLSearchParams): DashboardFilters {
  return schema.parse({
    periodo: firstParam(params, "periodo") || undefined,
    de: firstParam(params, "de") || undefined,
    ate: firstParam(params, "ate") || undefined,
    vendedor: firstParam(params, "vendedor") || undefined,
  });
}

export function dashboardFiltersToParams(filters: DashboardFilters): Record<string, string> {
  return compactParams({
    periodo: filters.periodo === "30d" ? undefined : filters.periodo,
    de: filters.periodo === "personalizado" ? filters.de : undefined,
    ate: filters.periodo === "personalizado" ? filters.ate : undefined,
    vendedor: filters.vendedor,
  });
}

export interface DayRange {
  /** Inclusive start (00:00 São Paulo). */
  from: Date;
  /** Exclusive end (00:00 São Paulo of the day after the last day). */
  to: Date;
  /** Number of days covered. */
  days: number;
  /** First and last day, "YYYY-MM-DD" (São Paulo). */
  firstDay: string;
  lastDay: string;
}

export interface DashboardPeriod {
  current: DayRange;
  /** Same length, immediately before `current`. */
  previous: DayRange;
  label: string;
}

const DAY_MS = 86_400_000;
const MAX_DAYS = 366;
const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }); // YYYY-MM-DD

function startOf(day: string): Date {
  return new Date(`${day}T00:00:00-03:00`);
}

export function dayString(date: Date): string {
  return ymd.format(date);
}

function rangeFromDays(firstDay: string, lastDay: string): DayRange {
  const from = startOf(firstDay);
  const to = new Date(startOf(lastDay).getTime() + DAY_MS);
  return { from, to, days: Math.round((to.getTime() - from.getTime()) / DAY_MS), firstDay, lastDay };
}

function shiftDays(day: string, delta: number): string {
  return dayString(new Date(startOf(day).getTime() + delta * DAY_MS + 12 * 3_600_000));
}

function brDate(day: string): string {
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
}

export function resolvePeriod(filters: DashboardFilters, now: Date): DashboardPeriod {
  const today = dayString(now);
  const [year, month] = today.split("-").map(Number) as [number, number];
  let current: DayRange;

  switch (filters.periodo) {
    case "hoje":
      current = rangeFromDays(today, today);
      break;
    case "7d":
      current = rangeFromDays(shiftDays(today, -6), today);
      break;
    case "mes":
      current = rangeFromDays(`${today.slice(0, 7)}-01`, today);
      break;
    case "mes-anterior": {
      const prevMonth = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
      current = rangeFromDays(`${prevMonth}-01`, shiftDays(`${today.slice(0, 7)}-01`, -1));
      break;
    }
    case "personalizado": {
      let first = filters.de ?? shiftDays(today, -29);
      let last = filters.ate ?? today;
      if (first > last) [first, last] = [last, first];
      // Cap very long ranges (performance); keep the most recent part.
      if (rangeFromDays(first, last).days > MAX_DAYS) first = shiftDays(last, -(MAX_DAYS - 1));
      current = rangeFromDays(first, last);
      break;
    }
    default:
      current = rangeFromDays(shiftDays(today, -29), today);
  }

  const previous = rangeFromDays(shiftDays(current.firstDay, -current.days), shiftDays(current.firstDay, -1));
  const label =
    filters.periodo === "personalizado"
      ? `${brDate(current.firstDay)} a ${brDate(current.lastDay)}`
      : PERIOD_LABELS[filters.periodo];
  return { current, previous, label };
}

/** % change vs previous; null when there is no base to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
