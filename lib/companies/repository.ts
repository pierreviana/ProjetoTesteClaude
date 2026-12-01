import "server-only";
import { DEFAULT_PAYMENT_METHODS } from "@/lib/payment-methods/kinds";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { CompanyInUseError, CompanyNotFoundError, DuplicateCnpjError } from "./errors";
import type { CompanyFilters } from "./filters";
import type { CompanyInput } from "./schema";
import { resolveOrderBy, type SortState } from "@/lib/sorting";

// Companies are managed by GLOBAL users only (enforced in the actions/screens).

export const PAGE_SIZE = 10;

export interface CompanySummary {
  id: string;
  cnpj: string;
  legalName: string;
  tradeName: string | null;
  cep: string;
  street: string;
  number: string;
  complement: string | null;
  district: string;
  city: string;
  state: string;
  active: boolean;
  userCount: number;
}

export interface CompanyPage {
  items: CompanySummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const summarySelect = {
  id: true,
  cnpj: true,
  legalName: true,
  tradeName: true,
  cep: true,
  street: true,
  number: true,
  complement: true,
  district: true,
  city: true,
  state: true,
  active: true,
  _count: { select: { users: true } },
} as const;

type Row = Prisma.CompanyGetPayload<{ select: typeof summarySelect }>;

function toSummary({ _count, ...row }: Row): CompanySummary {
  return { ...row, userCount: _count.users };
}

function companyWhere(query?: string, filters: CompanyFilters = {}): Prisma.CompanyWhereInput {
  const term = query?.trim() ?? "";
  const conditions: Prisma.CompanyWhereInput[] = [];
  if (term) {
    const digits = term.replace(/\D/g, "");
    const or: Prisma.CompanyWhereInput[] = [
      { legalName: { contains: term, mode: "insensitive" } },
      { tradeName: { contains: term, mode: "insensitive" } },
      { city: { contains: term, mode: "insensitive" } },
    ];
    if (digits.length >= 2) or.push({ cnpj: { contains: digits } });
    conditions.push({ OR: or });
  }
  if (filters.status) conditions.push({ active: filters.status === "ativas" });
  if (filters.uf) conditions.push({ state: filters.uf });
  if (conditions.length === 0) return {};
  return conditions.length === 1 ? conditions[0]! : { AND: conditions };
}

function mapWriteError(error: unknown, id?: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") throw new DuplicateCnpjError();
    if (error.code === "P2025" && id !== undefined) throw new CompanyNotFoundError(id);
    if (error.code === "P2003") throw new CompanyInUseError();
  }
  throw error;
}

// Sortable columns (allowlist). "nome" = razão social.
const SORTS = {
  nome: (dir) => [{ legalName: dir }],
  cnpj: (dir) => [{ cnpj: dir }],
  cidade: (dir) => [{ city: dir }, { state: dir }],
  usuarios: (dir) => [{ users: { _count: dir } }],
  status: (dir) => [{ active: dir }],
} satisfies Record<string, (dir: "asc" | "desc") => Prisma.CompanyOrderByWithRelationInput[]>;

function companyOrder(sort?: SortState): Prisma.CompanyOrderByWithRelationInput[] {
  return resolveOrderBy<Prisma.CompanyOrderByWithRelationInput>(SORTS, sort, [{ createdAt: "desc" }, { id: "desc" }], { id: "asc" });
}

export async function listCompanies({
  query,
  page = 1,
  filters = {},
  sort,
}: { query?: string; page?: number; filters?: CompanyFilters; sort?: SortState } = {}): Promise<CompanyPage> {
  const where = companyWhere(query, filters);
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const [rows, total] = await prisma.$transaction([
    prisma.company.findMany({ where, orderBy: companyOrder(sort), skip: (safePage - 1) * PAGE_SIZE, take: PAGE_SIZE, select: summarySelect }),
    prisma.company.count({ where }),
  ]);
  return { items: rows.map(toSummary), total, page: safePage, pageSize: PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function listAllCompanies(
  query: string | undefined,
  limit: number,
  filters: CompanyFilters = {},
  sort?: SortState,
): Promise<{ items: CompanySummary[]; total: number }> {
  const where = companyWhere(query, filters);
  const [rows, total] = await prisma.$transaction([
    prisma.company.findMany({ where, orderBy: companyOrder(sort), take: limit, select: summarySelect }),
    prisma.company.count({ where }),
  ]);
  return { items: rows.map(toSummary), total };
}

export async function getCompany(id: string): Promise<CompanySummary | null> {
  const row = await prisma.company.findUnique({ where: { id }, select: summarySelect });
  return row ? toSummary(row) : null;
}

export async function createCompany(data: CompanyInput): Promise<string> {
  try {
    // Every new company starts with the default payment methods (business-rules.md).
    const created = await prisma.company.create({
      data: { ...data, paymentMethods: { create: DEFAULT_PAYMENT_METHODS } },
      select: { id: true },
    });
    return created.id;
  } catch (error) {
    mapWriteError(error);
  }
}

export async function updateCompany(id: string, data: CompanyInput): Promise<void> {
  try {
    await prisma.company.update({ where: { id }, data, select: { id: true } });
  } catch (error) {
    mapWriteError(error, id);
  }
}

export async function deleteCompany(id: string): Promise<void> {
  try {
    await prisma.company.delete({ where: { id }, select: { id: true } });
  } catch (error) {
    mapWriteError(error, id);
  }
}

export interface CompanyChoice {
  id: string;
  name: string;
  legalName: string;
  tradeName: string | null;
  cnpj: string;
  city: string;
  state: string;
  active: boolean;
}

/** Max companies sent to the picker (filtered instantly in the browser). */
export const COMPANY_CHOICES_LIMIT = 2000;

/** Companies a GLOBAL user can pick (active first, then by name). */
export async function listCompanyChoices(): Promise<CompanyChoice[]> {
  const rows = await prisma.company.findMany({
    orderBy: [{ active: "desc" }, { legalName: "asc" }],
    take: COMPANY_CHOICES_LIMIT,
    select: { id: true, legalName: true, tradeName: true, cnpj: true, city: true, state: true, active: true },
  });
  return rows.map((row) => ({ ...row, name: row.tradeName ?? row.legalName }));
}
