import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/current-user";
import { safeNextPath } from "@/lib/auth/redirect";
import { LoginForm } from "./LoginForm";

export interface LoginPanelProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Request-time (session + searchParams), rendered inside Suspense.
export async function LoginPanel({ searchParams }: LoginPanelProps) {
  const params = await searchParams;
  const next = safeNextPath(Array.isArray(params.next) ? params.next[0] : params.next);
  // Already logged in (valid session, not just a cookie): skip the form.
  if (await getCurrentSession()) redirect(next);
  return <LoginForm next={next} />;
}
