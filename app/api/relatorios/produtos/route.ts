import { describeProductFilters, parseProductFilters } from "@/lib/products/filters";
import { listAllProducts } from "@/lib/products/repository";
import { buildProductsReport } from "@/lib/reports/builders";
import { formatReportDate, REPORT_MAX_ROWS, reportFileName } from "@/lib/reports/format";
import { parseReportRequest, pdfResponse } from "@/lib/reports/http";
import { renderTableReport } from "@/lib/reports/table-pdf";

// Why a Route Handler (rules/data-layer.md): the browser downloads a binary
// PDF — not a Server Component read. Never cached (see pdfResponse).

export async function GET(): Promise<Response> {
  const parsed = await parseReportRequest("produtos");
  if (!parsed.ok) return parsed.response;

  const filters = parseProductFilters(parsed.filters);
  const { items, total } = await listAllProducts(parsed.companyId, parsed.query || undefined, REPORT_MAX_ROWS, filters, parsed.sort);
  const now = new Date();
  const pdf = await renderTableReport(
    buildProductsReport(items, {
      filterLabel: describeProductFilters(parsed.query, filters),
      generatedBy: parsed.session.user.name,
      generatedAt: formatReportDate(now),
      total,
    }),
  );
  return pdfResponse(pdf, reportFileName("produtos", now));
}
