import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "./current-user";
import type { ValidSession } from "./session";

// Active company resolution (agent_docs/security.md → Multi-company isolation).
// The ONLY source of the company id used to scope data:
//   EMPRESA user → users.companyId;  GLOBAL user → sessions.activeCompanyId.
// Nothing here reads a company id from the request.

export interface ActiveCompany {
  id: string;
  /** Nome fantasia, or razão social when there is none. */
  name: string;
}

export interface CompanyContext {
  session: ValidSession;
  company: ActiveCompany;
}

export const getActiveCompany = cache(async (session: ValidSession): Promise<ActiveCompany | null> => {
  const companyId = session.user.role === "GLOBAL" ? session.activeCompanyId : session.user.companyId;
  if (!companyId) return null;
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { id: true, legalName: true, tradeName: true },
  });
  return company ? { id: company.id, name: company.tradeName ?? company.legalName } : null;
});

/**
 * Use at the top of every action/read of company-owned data (instead of
 * requireSession). Without a company (global user who hasn't chosen one yet)
 * it sends the user back to "/", which shows the company picker.
 */
export async function requireCompanyContext(): Promise<CompanyContext> {
  const session = await requireSession();
  const company = await getActiveCompany(session);
  if (!company) redirect("/");
  return { session, company };
}

export function isGlobal(session: ValidSession): boolean {
  return session.user.role === "GLOBAL";
}

/** Global-only areas (companies management, choosing a company). */
export async function requireGlobalSession(): Promise<ValidSession> {
  const session = await requireSession();
  if (!isGlobal(session)) redirect("/");
  return session;
}

/** Users visible to the actor (lib/users/repository → UserScope). */
export function userScopeFor(context: CompanyContext): { kind: "global" | "company"; companyId: string } {
  return { kind: isGlobal(context.session) ? "global" : "company", companyId: context.company.id };
}
