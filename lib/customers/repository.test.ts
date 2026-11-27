import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/lib/generated/prisma/client";
import { CustomerNotFoundError, DuplicateEmailError } from "./errors";

// Unit tests for error mapping and query building. The Prisma client is mocked:
// these tests never touch the database.
const customer = {
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
};

vi.mock("@/lib/prisma", () => ({
  prisma: {
    customer,
    $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
  },
}));

const { createCustomer, updateCustomer, deleteCustomer, listCustomers, PAGE_SIZE } = await import(
  "./repository"
);

function prismaError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(`mock ${code}`, {
    code,
    clientVersion: "7.10.1",
  });
}

const input = { name: "Maria", email: "maria@example.com", phone: null, active: true };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("write error mapping", () => {
  it("create: unique violation (P2002) becomes DuplicateEmailError", async () => {
    customer.create.mockRejectedValue(prismaError("P2002"));
    await expect(createCustomer(input)).rejects.toBeInstanceOf(DuplicateEmailError);
  });

  it("update: unique violation (P2002) becomes DuplicateEmailError", async () => {
    customer.update.mockRejectedValue(prismaError("P2002"));
    await expect(updateCustomer("id1", input)).rejects.toBeInstanceOf(DuplicateEmailError);
  });

  it("update/delete: missing record (P2025) becomes CustomerNotFoundError", async () => {
    customer.update.mockRejectedValue(prismaError("P2025"));
    customer.delete.mockRejectedValue(prismaError("P2025"));
    await expect(updateCustomer("id1", input)).rejects.toBeInstanceOf(CustomerNotFoundError);
    await expect(deleteCustomer("id1")).rejects.toBeInstanceOf(CustomerNotFoundError);
  });

  it("unknown errors are rethrown unchanged", async () => {
    const boom = new Error("connection lost");
    customer.create.mockRejectedValue(boom);
    await expect(createCustomer(input)).rejects.toBe(boom);
  });
});

describe("listCustomers", () => {
  beforeEach(() => {
    customer.findMany.mockResolvedValue([]);
    customer.count.mockResolvedValue(23);
  });

  it("searches name OR email case-insensitively, newest first, 10 per page", async () => {
    const result = await listCustomers({ query: "  Mar ", page: 2 });
    expect(customer.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { name: { contains: "Mar", mode: "insensitive" } },
          { email: { contains: "Mar", mode: "insensitive" } },
        ],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: PAGE_SIZE,
      take: PAGE_SIZE,
    });
    expect(result).toMatchObject({ total: 23, page: 2, pageSize: 10, totalPages: 3 });
  });

  it("uses no filter for an empty query and falls back to page 1 for invalid pages", async () => {
    for (const page of [0, -1, 1.5, Number.NaN]) {
      const result = await listCustomers({ query: "   ", page });
      expect(result.page).toBe(1);
    }
    expect(customer.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: {}, skip: 0 }),
    );
  });

  it("reports at least one page when there are no customers", async () => {
    customer.count.mockResolvedValue(0);
    expect((await listCustomers()).totalPages).toBe(1);
  });
});
