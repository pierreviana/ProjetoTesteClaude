// Company picker search (pure, also used in the browser): matches CNPJ (with or
// without punctuation), razão social and nome fantasia — case- and accent-insensitive.

export interface SearchableCompany {
  cnpj: string; // 14 digits
  legalName: string;
  tradeName: string | null;
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function matchesCompanySearch(company: SearchableCompany, term: string): boolean {
  const query = normalize(term);
  if (!query) return true;
  const digits = term.replace(/\D/g, "");
  // Mostly digits (e.g. "16.958" or "16958146") → CNPJ search.
  if (digits.length >= 2 && digits.length >= query.replace(/[\s./-]/g, "").length) {
    return company.cnpj.includes(digits);
  }
  return normalize(company.legalName).includes(query) || normalize(company.tradeName ?? "").includes(query);
}
