import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

// Database-backed sessions (agent_docs/security.md → Authentication).
// The cookie holds a random token; the database only stores its SHA-256.

export const SESSION_COOKIE = "session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days, fixed

export interface SessionUser {
  id: string;
  name: string;
  email: string;
}

export interface ValidSession {
  sessionId: string;
  expiresAt: Date;
  user: SessionUser;
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.session.create({ data: { id: hashSessionToken(token), userId, expiresAt } });
  return { token, expiresAt };
}

/** Returns the session if the token exists, is not expired and its user is active. */
export async function validateSessionToken(token: string): Promise<ValidSession | null> {
  // Reject obviously malformed cookies before touching the database.
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const sessionId = hashSessionToken(token);
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      expiresAt: true,
      user: { select: { id: true, name: true, email: true, active: true } },
    },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now() || !session.user.active) {
    await prisma.session.deleteMany({ where: { id: sessionId } });
    return null;
  }
  const { id, name, email } = session.user;
  return { sessionId: session.id, expiresAt: session.expiresAt, user: { id, name, email } };
}

export async function invalidateSession(sessionId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { id: sessionId } });
}

/** Ends every session of a user, optionally keeping one (the actor's own). */
export async function invalidateUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
  });
}
