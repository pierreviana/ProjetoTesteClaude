// Cache tags shared by the cached reads (data.ts) and the mutations (actions.ts),
// so invalidation always targets exactly what was cached.
export const CUSTOMERS_TAG = "customers";

export function customerTag(id: string): string {
  return `customer:${id}`;
}
