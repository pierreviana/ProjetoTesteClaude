import { isGlobal } from "@/lib/auth/company";
import { getCurrentSession } from "@/lib/auth/current-user";
import { describeCompanyFilters, parseCompanyFilters } from "@/lib/companies/filters";
import { listAllCompanies } from "@/lib/companies/repository";
import { getNavState } from "@/lib/navigation/server";
import { listStateOf } from "@/lib/navigation/state";
import { buildCompaniesReport } from "@/lib/reports/builders";
import { formatReportDate, REPORT_MAX_ROWS, reportFileName } from "@/lib/reports/format";
import { pdfResponse } from "@/lib/reports/http";
import { renderTableReport } from "@/lib/reports/table-pdf";

// Companies report: GLOBAL users only (403 otherwise). Not company-scoped by
// design — it lists companies. Never cached (see pdfResponse).

export async function GET(): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) return Response.json({ error: "Authentication required" }, { status: 401 });
  if (!isGlobal(session)) return Response.json({ error: "Forbidden" }, { status: 403 });

  const list = listStateOf(await getNavState(), "empresas");
  const filters = parseCompanyFilters(list.filters);
  const { items, total } = await listAllCompanies(list.q || undefined, REPORT_MAX_ROWS, filters, list.sort);
  const now = new Date();
  const pdf = await renderTableReport(
    buildCompaniesReport(items, {
      filterLabel: describeCompanyFilters(list.q, filters),
      generatedBy: session.user.name,
      generatedAt: formatReportDate(now),
      total,
    }),
  );
  return pdfResponse(pdf, reportFileName("empresas", now));
}
