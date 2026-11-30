// Column sorting for listings (server-side, because lists are paginated).
// Each registry declares an allowlist of sort keys → Prisma orderBy; anything
// else falls back to the default order (never an arbitrary column).

export type SortDir = "asc" | "desc";

export interface SortState {
  /** Allowlisted key of the registry (e.g. "nome"), not a DB column name. */
  field: string;
  dir: SortDir;
}

export type OrderByBuilder<T> = (dir: SortDir) => T[];

/**
 * Builds the orderBy: the chosen column first, then a stable tiebreaker so
 * pagination never repeats/skips rows. Unknown keys → default order.
 */
export function resolveOrderBy<T>(
  allowed: Record<string, OrderByBuilder<T>>,
  sort: SortState | undefined,
  fallback: T[],
  tiebreaker: T,
): T[] {
  const builder = sort ? allowed[sort.field] : undefined;
  if (!builder || !Object.prototype.hasOwnProperty.call(allowed, sort!.field)) return fallback;
  return [...builder(sort!.dir), tiebreaker];
}

/** Next state when a header is clicked: same column flips, new column starts ascending. */
export function nextSort(current: SortState | undefined, field: string): SortState {
  if (current?.field === field) return { field, dir: current.dir === "asc" ? "desc" : "asc" };
  return { field, dir: "asc" };
}
