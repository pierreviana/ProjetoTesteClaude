// PDV product search (business-rules.md → Sales → Product search). Pure:
// filters the products already loaded on the PDV screen while the operator
// types; a barcode reader "types" the code and presses Enter.

export interface SearchableProduct {
  id: string;
  name: string;
  code: string | null;
}

export const SEARCH_LIMIT = 8;

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Product whose code is exactly the typed text (barcode), or null. */
export function findByExactCode<T extends SearchableProduct>(products: T[], text: string): T | null {
  const code = text.trim().toUpperCase();
  if (!code) return null;
  return products.find((product) => product.code === code) ?? null;
}

/**
 * Matches by name (every typed word, accent/case-insensitive) or by code
 * (contains). Order: exact code, code prefix, name prefix, other matches —
 * then by name. At most `limit` results.
 */
export function searchProducts<T extends SearchableProduct>(products: T[], text: string, limit = SEARCH_LIMIT): T[] {
  const term = normalize(text);
  if (!term) return [];
  const words = term.split(/\s+/);
  const scored: { product: T; rank: number }[] = [];
  for (const product of products) {
    const name = normalize(product.name);
    const code = product.code ? normalize(product.code) : "";
    let rank = -1;
    if (code && code === term) rank = 0;
    else if (code && code.startsWith(term)) rank = 1;
    else if (name.startsWith(term)) rank = 2;
    else if (words.every((word) => name.includes(word))) rank = 3;
    else if (code && code.includes(term)) rank = 4;
    if (rank >= 0) scored.push({ product, rank });
  }
  return scored
    .sort((a, b) => a.rank - b.rank || a.product.name.localeCompare(b.product.name, "pt-BR"))
    .slice(0, limit)
    .map((entry) => entry.product);
}
