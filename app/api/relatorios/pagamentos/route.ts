import { describePaymentMethodFilters, parsePaymentMethodFilters } from "@/lib/payment-methods/filters";
import { listAllPaymentMethods } from "@/lib/payment-methods/repository";
import { buildPaymentMethodsReport } from "@/lib/reports/builders";
import { formatReportDate, REPORT_MAX_ROWS, reportFileName } from "@/lib/reports/format";
import { parseReportRequest, pdfResponse } from "@/lib/reports/http";
import { renderTableReport } from "@/lib/reports/table-pdf";

// Why a Route Handler (rules/data-layer.md): the browser downloads a binary
// PDF. Session + active company checked in parseReportRequest; never cached.

export async function GET(): Promise<Response> {
  const parsed = await parseReportRequest("pagamentos");
  if (!parsed.ok) return parsed.response;

  const filters = parsePaymentMethodFilters(parsed.filters);
  const { items, total } = await listAllPaymentMethods(parsed.companyId, parsed.query || undefined, REPORT_MAX_ROWS, filters, parsed.sort);
  const now = new Date();
  const pdf = await renderTableReport(
    buildPaymentMethodsReport(items, {
      filterLabel: describePaymentMethodFilters(parsed.query, filters),
      generatedBy: parsed.session.user.name,
      generatedAt: formatReportDate(now),
      total,
    }),
  );
  return pdfResponse(pdf, reportFileName("formas-pagamento", now));
}
