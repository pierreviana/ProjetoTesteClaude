import { describeCustomerFilters, parseCustomerFilters } from "@/lib/customers/filters";
import { listAllCustomers } from "@/lib/customers/repository";
import { buildCustomersReport } from "@/lib/reports/builders";
import { formatReportDate, REPORT_MAX_ROWS, reportFileName } from "@/lib/reports/format";
import { parseReportRequest, pdfResponse } from "@/lib/reports/http";
import { renderTableReport } from "@/lib/reports/table-pdf";

// Why a Route Handler (rules/data-layer.md): the browser downloads a binary
// PDF — not a Server Component read. Never cached (see pdfResponse).

export async function GET(): Promise<Response> {
  const parsed = await parseReportRequest("clientes");
  if (!parsed.ok) return parsed.response;

  const filters = parseCustomerFilters(parsed.filters);
  const { items, total } = await listAllCustomers(parsed.companyId, parsed.query || undefined, REPORT_MAX_ROWS, filters, parsed.sort);
  const now = new Date();
  const pdf = await renderTableReport(
    buildCustomersReport(items, {
      filterLabel: describeCustomerFilters(parsed.query, filters),
      generatedBy: parsed.session.user.name,
      generatedAt: formatReportDate(now),
      total,
    }),
  );
  return pdfResponse(pdf, reportFileName("clientes", now));
}
