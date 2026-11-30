import "server-only";

import { getActiveCompany, isGlobal } from "@/lib/auth/company";
import { getCurrentSession } from "@/lib/auth/current-user";
import type { ValidSession } from "@/lib/auth/session";
import type { SortState } from "@/lib/sorting";
import { getNavState } from "@/lib/navigation/server";
import { listStateOf, type Entity } from "@/lib/navigation/state";

// Shared request/response handling for the PDF report Route Handlers.
// Single URL: the report link carries no parameters — the list's current
// search and filters come from the server-side navigation state (already
// validated when decoded; entity filters are parsed again by each route).

export type ReportRequest =
  | {
      ok: true;
      session: ValidSession;
      /** Server-resolved active company: every report is scoped to it. */
      companyId: string;
      /** Actor scope for the users report. */
      scope: { kind: "global" | "company"; companyId: string };
      query: string;
      filters: Record<string, string>;
      /** Same column order as the list on screen. */
      sort?: SortState;
    }
  | { ok: false; response: Response };

/** Auth (real check — proxy.ts skips /api) + active company + the list state for `entity`. */
export async function parseReportRequest(entity: Entity): Promise<ReportRequest> {
  const session = await getCurrentSession();
  if (!session) {
    return { ok: false, response: Response.json({ error: "Authentication required" }, { status: 401 }) };
  }
  const company = await getActiveCompany(session);
  if (!company) {
    return { ok: false, response: Response.json({ error: "Select a company first" }, { status: 409 }) };
  }
  const list = listStateOf(await getNavState(), entity);
  return {
    ok: true,
    session,
    companyId: company.id,
    scope: { kind: isGlobal(session) ? "global" : "company", companyId: company.id },
    query: list.q,
    filters: list.filters,
    sort: list.sort,
  };
}

export function pdfResponse(pdf: Buffer, fileName: string): Response {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(pdf.byteLength),
      // attachment: downloaded directly, the page (and address bar) stay put.
      "Content-Disposition": `attachment; filename="${fileName}"`,
      // Reports reflect live data and are user-specific (generatedBy): never cache.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
