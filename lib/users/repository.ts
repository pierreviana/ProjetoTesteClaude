import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { invalidateUserSessions } from "@/lib/auth/session";
import { DuplicateUserEmailError, UserNotFoundError } from "./errors";
import type { CreateUserInput, UpdateUserInput } from "./schema";

// The password hash never leaves this module: every read selects explicit
// public fields only.

export const PAGE_SIZE = 10;

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  active: boolean;
  lastLoginAt: Date | null;
}

export interface UserPage {
  items: UserSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ListUsersParams {
  query?: string;
  page?: number;
}

const publicFields = { id: true, name: true, email: true, active: true, lastLoginAt: true } as const;

function mapWriteError(error: unknown, id?: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") throw new DuplicateUserEmailError();
    if (error.code === "P2025" && id !== undefined) throw new UserNotFoundError(id);
  }
  throw error;
}

export async function listUsers({ query, page = 1 }: ListUsersParams = {}): Promise<UserPage> {
  const term = query?.trim() ?? "";
  const where: Prisma.UserWhereInput = term
    ? {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
        ],
      }
    : {};
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;

  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: publicFields,
    }),
    prisma.user.count({ where }),
  ]);

  return { items, total, page: safePage, pageSize: PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getUser(id: string): Promise<UserSummary | null> {
  return prisma.user.findUnique({ where: { id }, select: publicFields });
}

export async function createUser(input: CreateUserInput): Promise<string> {
  const { password, ...data } = input;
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

export async function updateUser(id: string, input: UpdateUserInput, options: UpdateUserOptions = {}): Promise<void> {
  const { password, ...data } = input;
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
  // Business rule: deactivation or a new password ends the user's other sessions.
  if (!data.active || passwordHash) {
    await invalidateUserSessions(id, options.actorSessionId);
  }
}

export async function deleteUser(id: string): Promise<void> {
  try {
    // Sessions are removed by ON DELETE CASCADE.
    await prisma.user.delete({ where: { id }, select: { id: true } });
  } catch (error) {
    mapWriteError(error, id);
  }
}
