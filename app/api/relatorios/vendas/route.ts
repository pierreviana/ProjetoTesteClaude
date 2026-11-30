import { buildSalesReport } from "@/lib/reports/builders";
import { formatReportDate, REPORT_MAX_ROWS, reportFileName } from "@/lib/reports/format";
import { parseReportRequest, pdfResponse } from "@/lib/reports/http";
import { renderTableReport } from "@/lib/reports/table-pdf";
import { describeSaleFilters, parseSaleFilters } from "@/lib/sales/filters";
import { listAllSales, listSellerOptions } from "@/lib/sales/repository";

// Why a Route Handler (rules/data-layer.md): the browser downloads a binary
// PDF — not a Server Component read. Never cached (see pdfResponse).

export async function GET(): Promise<Response> {
  const parsed = await parseReportRequest("vendas");
  if (!parsed.ok) return parsed.response;

  const filters = parseSaleFilters(parsed.filters);
  const [{ items, total }, sellers] = await Promise.all([
    listAllSales(parsed.companyId, parsed.query || undefined, REPORT_MAX_ROWS, filters, parsed.sort),
    filters.vendedor ? listSellerOptions(parsed.companyId) : Promise.resolve([]),
  ]);
  const sellerName = sellers.find((seller) => seller.id === filters.vendedor)?.name;
  const now = new Date();
  const pdf = await renderTableReport(
    buildSalesReport(items, {
      filterLabel: describeSaleFilters(parsed.query, filters, sellerName),
      generatedBy: parsed.session.user.name,
      generatedAt: formatReportDate(now),
      total,
    }),
  );
  return pdfResponse(pdf, reportFileName("vendas", now));
}
