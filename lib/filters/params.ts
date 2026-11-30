// Helpers to read list filters from URL search params (strings or arrays).

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export function firstParam(params: SearchParamsRecord | URLSearchParams, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

/** Drops empty values so URLs and cache keys stay minimal. */
export function compactParams(values: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1])));
}
