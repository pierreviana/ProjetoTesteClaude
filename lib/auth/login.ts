import "server-only";

import { prisma } from "@/lib/prisma";
import { verifyAgainstDummy, verifyPassword } from "./password";

/**
 * Checks credentials. Returns the user id, or null for unknown email, wrong
 * password, inactive user or user of an inactive company alike (same message
 * and similar timing — no user enumeration).
 */
export async function authenticate(email: string, password: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, active: true, role: true, company: { select: { active: true } } },
  });
  if (!user) return verifyAgainstDummy(password).then(() => null);

  const valid = await verifyPassword(password, user.passwordHash);
  const companyBlocked = user.role === "EMPRESA" && !user.company?.active;
  if (!valid || !user.active || companyBlocked) return null;

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() }, select: { id: true } });
  return user.id;
}
