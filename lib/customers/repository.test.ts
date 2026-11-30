import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/lib/generated/prisma/client";
import { CustomerNotFoundError, DuplicateEmailError } from "./errors";

// Unit tests for error mapping, query building and company scoping. The Prisma
// client is mocked: these tests never touch the database.
const customer = {
  create: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
};

vi.mock("@/lib/prisma", () => ({
  prisma: {
    customer,
    $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
  },
}));

const { createCustomer, updateCustomer, deleteCustomer, getCustomer, listCustomers, listAllCustomers, PAGE_SIZE } =
  await import("./repository");

const CO = "ccompany00000000000000001";

function prismaError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(`mock ${code}`, { code, clientVersion: "7.10.1" });
}

const input = { name: "Maria", email: "maria@example.com", phone: null, active: true };
const searchAna = { OR: [{ name: { contains: "ana", mode: "insensitive" } }, { email: { contains: "ana", mode: "insensitive" } }] };

beforeEach(() => {
  vi.resetAllMocks();
  customer.findMany.mockResolvedValue([]);
  customer.count.mockResolvedValue(0);
});

describe("company scoping (security.md → Multi-company isolation)", () => {
  it("create stamps the active company", async () => {
    customer.create.mockResolvedValue({ id: "c1" });
    await createCustomer(CO, input);
    expect(customer.create).toHaveBeenCalledWith({ data: { ...input, companyId: CO } });
  });

  it("get/update/delete by id always include the company (other company's id = not found)", async () => {
    customer.findFirst.mockResolvedValue(null);
    expect(await getCustomer(CO, "foreign")).toBeNull();
    expect(customer.findFirst).toHaveBeenCalledWith({ where: { id: "foreign", companyId: CO } });

    customer.updateMany.mockResolvedValue({ count: 0 });
    await expect(updateCustomer(CO, "foreign", input)).rejects.toBeInstanceOf(CustomerNotFoundError);
    expect(customer.updateMany.mock.calls[0][0].where).toEqual({ id: "foreign", companyId: CO });

    customer.deleteMany.mockResolvedValue({ count: 0 });
    await expect(deleteCustomer(CO, "foreign")).rejects.toBeInstanceOf(CustomerNotFoundError);
    expect(customer.deleteMany.mock.calls[0][0].where).toEqual({ id: "foreign", companyId: CO });
  });

  it("lists only the company's customers (no search = company condition alone)", async () => {
    await listCustomers({ companyId: CO });
    expect(customer.findMany.mock.calls[0][0].where).toEqual({ companyId: CO });
  });
});

describe("write error mapping", () => {
  it("unique violation (P2002, e-mail per company) becomes DuplicateEmailError", async () => {
    customer.create.mockRejectedValue(prismaError("P2002"));
    await expect(createCustomer(CO, input)).rejects.toBeInstanceOf(DuplicateEmailError);
    customer.updateMany.mockRejectedValue(prismaError("P2002"));
    await expect(updateCustomer(CO, "id1", input)).rejects.toBeInstanceOf(DuplicateEmailError);
  });

  it("successful update/delete of a company record", async () => {
    customer.updateMany.mockResolvedValue({ count: 1 });
    customer.deleteMany.mockResolvedValue({ count: 1 });
    await expect(updateCustomer(CO, "id1", input)).resolves.toBeUndefined();
    await expect(deleteCustomer(CO, "id1")).resolves.toBeUndefined();
  });

  it("unknown errors are rethrown unchanged", async () => {
    const boom = new Error("connection lost");
    customer.create.mockRejectedValue(boom);
    await expect(createCustomer(CO, input)).rejects.toBe(boom);
  });
});

describe("listCustomers", () => {
  it("searches name OR email case-insensitively, newest first, 10 per page", async () => {
    customer.count.mockResolvedValue(23);
    const result = await listCustomers({ companyId: CO, query: "  ana ", page: 2 });
    expect(customer.findMany).toHaveBeenCalledWith({
      where: { AND: [{ companyId: CO }, searchAna] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: PAGE_SIZE,
      take: PAGE_SIZE,
    });
    expect(result).toMatchObject({ total: 23, page: 2, pageSize: 10, totalPages: 3 });
  });

  it("falls back to page 1 for invalid pages and reports at least one page", async () => {
    for (const page of [0, -1, 1.5, Number.NaN]) {
      expect((await listCustomers({ companyId: CO, page })).page).toBe(1);
    }
    expect((await listCustomers({ companyId: CO })).totalPages).toBe(1);
  });
});

describe("filters", () => {
  it("combines company, search, status and phone with AND", async () => {
    await listCustomers({ companyId: CO, query: "ana", filters: { status: "inativos", telefone: "sem" } });
    expect(customer.findMany.mock.calls[0][0].where).toEqual({
      AND: [{ companyId: CO }, searchAna, { active: false }, { phone: null }],
    });
  });

  it("report query: every match up to the limit; 'com telefone' = phone not null", async () => {
    customer.count.mockResolvedValue(7);
    expect(await listAllCustomers(CO, undefined, 5000, { telefone: "com" })).toEqual({ items: [], total: 7 });
    expect(customer.findMany).toHaveBeenCalledWith({
      where: { AND: [{ companyId: CO }, { phone: { not: null } }] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5000,
    });
  });
});

describe("sorting (allowlisted columns)", () => {
  it("sorts by the chosen column with a stable tiebreaker; empty phones last", async () => {
    await listCustomers({ companyId: CO, sort: { field: "telefone", dir: "desc" } });
    expect(customer.findMany.mock.calls[0][0].orderBy).toEqual([{ phone: { sort: "desc", nulls: "last" } }, { id: "asc" }]);
  });

  it("an unknown/forged column falls back to the default order", async () => {
    await listAllCustomers(CO, undefined, 10, {}, { field: "companyid", dir: "asc" });
    expect(customer.findMany.mock.calls[0][0].orderBy).toEqual([{ createdAt: "desc" }, { id: "desc" }]);
  });
});
