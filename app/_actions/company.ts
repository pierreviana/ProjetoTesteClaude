"use server";

import { z } from "zod";
import { requireGlobalSession } from "@/lib/auth/company";
import { setSessionActiveCompany } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { navigate } from "@/lib/navigation/server";
import { DEFAULT_NAV_STATE } from "@/lib/navigation/state";

// The only action that accepts a company id from the browser — and only for
// GLOBAL users (checked first). The choice is stored in the DB session.

export async function selectCompanyAction(companyId: unknown): Promise<void> {
  const session = await requireGlobalSession();
  const parsed = z.cuid().safeParse(companyId);
  if (!parsed.success) return navigate((state) => ({ ...state, screen: "selecionar-empresa" }));
  const company = await prisma.company.findUnique({ where: { id: parsed.data }, select: { id: true } });
  if (!company) return navigate((state) => ({ ...state, screen: "selecionar-empresa" }));
  await setSessionActiveCompany(session.sessionId, company.id);
  // New company → fresh screens and list states (filters of another company make no sense).
  return navigate(() => DEFAULT_NAV_STATE);
}
