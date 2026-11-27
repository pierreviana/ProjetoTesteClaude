// Cache tags shared by cached reads (data.ts) and mutations (actions.ts).
export const PRODUCTS_TAG = "products";

export function productTag(id: string): string {
  return `product:${id}`;
}
