import { describeUserFilters, parseUserFilters } from "@/lib/users/filters";
import { listAllUsers } from "@/lib/users/repository";
import { buildUsersReport } from "@/lib/reports/builders";
import { formatReportDate, REPORT_MAX_ROWS, reportFileName } from "@/lib/reports/format";
import { parseReportRequest, pdfResponse } from "@/lib/reports/http";
import { renderTableReport } from "@/lib/reports/table-pdf";

// Why a Route Handler (rules/data-layer.md): the browser downloads a binary
// PDF — not a Server Component read. Never cached (see pdfResponse).

export async function GET(): Promise<Response> {
  const parsed = await parseReportRequest("usuarios");
  if (!parsed.ok) return parsed.response;

  const filters = parseUserFilters(parsed.filters);
  const { items, total } = await listAllUsers(parsed.scope, parsed.query || undefined, REPORT_MAX_ROWS, filters, parsed.sort);
  const now = new Date();
  const pdf = await renderTableReport(
    buildUsersReport(items, {
      filterLabel: describeUserFilters(parsed.query, filters),
      generatedBy: parsed.session.user.name,
      generatedAt: formatReportDate(now),
      total,
    }),
  );
  return pdfResponse(pdf, reportFileName("usuarios", now));
}
