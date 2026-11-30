import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { invalidateUserSessions } from "@/lib/auth/session";
import { CompanyNotFoundForUserError, DuplicateUserEmailError, UserHasSalesError, UserNotFoundError } from "./errors";
import { RECENT_LOGIN_DAYS, type UserFilters } from "./filters";
import type { CreateUserInput, UpdateUserInput } from "./schema";
import { resolveOrderBy, type SortState } from "@/lib/sorting";

// The password hash never leaves this module: every read selects explicit
// public fields only.
//
// Multi-company scope (security.md): every function receives the actor's
// UserScope; reads and writes are limited to the users that actor may see.
//   global actor  → users of the active company + global users
//   company actor → only EMPRESA users of their own company

export const PAGE_SIZE = 10;

export interface UserScope {
  kind: "global" | "company";
  /** Active company (global actor) or the actor's own company. */
  companyId: string;
}

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  active: boolean;
  lastLoginAt: Date | null;
  role: "GLOBAL" | "EMPRESA";
  companyId: string | null;
  companyName: string | null;
}

export interface UserPage {
  items: UserSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ListUsersParams {
  scope: UserScope;
  query?: string;
  page?: number;
  filters?: UserFilters;
  sort?: SortState;
}

// Sortable columns (allowlist). "acesso" = last login (never logged in last).
const SORTS = {
  nome: (dir) => [{ name: dir }],
  email: (dir) => [{ email: dir }],
  perfil: (dir) => [{ role: dir }],
  status: (dir) => [{ active: dir }],
  acesso: (dir) => [{ lastLoginAt: { sort: dir, nulls: "last" } }],
} satisfies Record<string, (dir: "asc" | "desc") => Prisma.UserOrderByWithRelationInput[]>;

function userOrder(sort?: SortState): Prisma.UserOrderByWithRelationInput[] {
  return resolveOrderBy<Prisma.UserOrderByWithRelationInput>(SORTS, sort, [{ createdAt: "desc" }, { id: "desc" }], { id: "asc" });
}

const publicFields = {
  id: true,
  name: true,
  email: true,
  active: true,
  lastLoginAt: true,
  role: true,
  companyId: true,
  company: { select: { legalName: true, tradeName: true } },
} as const;

type UserRow = Prisma.UserGetPayload<{ select: typeof publicFields }>;

function toSummary({ company, ...row }: UserRow): UserSummary {
  return { ...row, companyName: company ? (company.tradeName ?? company.legalName) : null };
}

function scopeWhere(scope: UserScope): Prisma.UserWhereInput {
  return scope.kind === "global"
    ? { OR: [{ companyId: scope.companyId }, { role: "GLOBAL" }] }
    : { companyId: scope.companyId, role: "EMPRESA" };
}

function mapWriteError(error: unknown, id?: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") throw new DuplicateUserEmailError();
    if (error.code === "P2025" && id !== undefined) throw new UserNotFoundError(id);
    // P2003: FK restrict — the user is seller/operator of sales.
    if (error.code === "P2003") throw new UserHasSalesError();
  }
  throw error;
}

function userWhere(scope: UserScope, query?: string, filters: UserFilters = {}, now: Date = new Date()): Prisma.UserWhereInput {
  const term = query?.trim() ?? "";
  const conditions: Prisma.UserWhereInput[] = [scopeWhere(scope)];
  if (term) {
    conditions.push({
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
      ],
    });
  }
  if (filters.status) conditions.push({ active: filters.status === "ativos" });
  if (filters.acesso === "nunca") conditions.push({ lastLoginAt: null });
  if (filters.acesso === "recente") {
    const since = new Date(now.getTime() - RECENT_LOGIN_DAYS * 24 * 60 * 60 * 1000);
    conditions.push({ lastLoginAt: { gte: since } });
  }
  return conditions.length === 1 ? conditions[0]! : { AND: conditions };
}

/** Every user matching the search (up to `limit`), public fields only — for reports. */
export async function listAllUsers(
  scope: UserScope,
  query: string | undefined,
  limit: number,
  filters: UserFilters = {},
  sort?: SortState,
): Promise<{ items: UserSummary[]; total: number }> {
  const where = userWhere(scope, query, filters);
  const [rows, total] = await prisma.$transaction([
    prisma.user.findMany({ where, orderBy: userOrder(sort), take: limit, select: publicFields }),
    prisma.user.count({ where }),
  ]);
  return { items: rows.map(toSummary), total };
}

export async function listUsers({ scope, query, page = 1, filters = {}, sort }: ListUsersParams): Promise<UserPage> {
  const where = userWhere(scope, query, filters);
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;

  const [rows, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: userOrder(sort),
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: publicFields,
    }),
    prisma.user.count({ where }),
  ]);

  return { items: rows.map(toSummary), total, page: safePage, pageSize: PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getUser(scope: UserScope, id: string): Promise<UserSummary | null> {
  const row = await prisma.user.findFirst({ where: { AND: [{ id }, scopeWhere(scope)] }, select: publicFields });
  return row ? toSummary(row) : null;
}

/** Companies offered in the user form (global actors only). */
export async function listCompanyOptions(): Promise<{ id: string; name: string }[]> {
  const rows = await prisma.company.findMany({
    orderBy: { legalName: "asc" },
    take: 500,
    select: { id: true, legalName: true, tradeName: true },
  });
  return rows.map((row) => ({ id: row.id, name: row.tradeName ?? row.legalName }));
}

async function assertCompanyExists(companyId: string | null): Promise<void> {
  if (!companyId) return;
  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { id: true } });
  if (!company) throw new CompanyNotFoundForUserError();
}

export async function createUser(input: CreateUserInput): Promise<string> {
  const { password, ...data } = input;
  await assertCompanyExists(data.companyId);
  const passwordHash = await hashPassword(password);
  try {
    const user = await prisma.user.create({ data: { ...data, passwordHash }, select: { id: true } });
    return user.id;
  } catch (error) {
    mapWriteError(error);
  }
}

export interface UpdateUserOptions {
  /** Session of the user performing the change; kept alive on a self password change. */
  actorSessionId?: string;
}

export async function updateUser(
  scope: UserScope,
  id: string,
  input: UpdateUserInput,
  options: UpdateUserOptions = {},
): Promise<void> {
  // Ownership: only users inside the actor's scope can be changed.
  const current = await prisma.user.findFirst({
    where: { AND: [{ id }, scopeWhere(scope)] },
    select: { role: true, companyId: true },
  });
  if (!current) throw new UserNotFoundError(id);
  const { password, ...data } = input;
  await assertCompanyExists(data.companyId);
  const profileChanged = current.role !== data.role || current.companyId !== data.companyId;
  const passwordHash = password ? await hashPassword(password) : undefined;
  try {
    await prisma.user.update({
      where: { id },
      data: { ...data, ...(passwordHash ? { passwordHash } : {}) },
      select: { id: true },
    });
  } catch (error) {
    mapWriteError(error, id);
  }
  // Business rule: deactivation, a new password or a profile/company change
  // ends the user's other sessions.
  if (!data.active || passwordHash || profileChanged) {
    await invalidateUserSessions(id, options.actorSessionId);
  }
}

export async function deleteUser(scope: UserScope, id: string): Promise<void> {
  let count: number;
  try {
    // Sessions are removed by ON DELETE CASCADE. Scope = ownership check.
    ({ count } = await prisma.user.deleteMany({ where: { AND: [{ id }, scopeWhere(scope)] } }));
  } catch (error) {
    mapWriteError(error, id);
  }
  if (count === 0) throw new UserNotFoundError(id);
}
