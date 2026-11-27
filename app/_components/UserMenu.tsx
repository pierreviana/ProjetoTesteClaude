import Link from "next/link";
import { getCurrentSession } from "@/lib/auth/current-user";
import { logoutAction } from "../login/actions";

// Reads the session (request-time), so the layout renders it inside Suspense.
// Shows nothing when logged out (e.g. on /login).
export async function UserMenu() {
  const session = await getCurrentSession();
  if (!session) return null;

  return (
    <>
      <Link href="/clientes" className="text-zinc-700 hover:text-zinc-900 hover:underline">
        Clientes
      </Link>
      <Link href="/produtos" className="text-zinc-700 hover:text-zinc-900 hover:underline">
        Produtos
      </Link>
      <Link href="/usuarios" className="text-zinc-700 hover:text-zinc-900 hover:underline">
        Usuários
      </Link>
      <div className="ml-auto flex items-center gap-3">
        <span className="text-zinc-600" title={session.user.email}>
          {session.user.name}
        </span>
        {/* Plain form + Server Action: no client JS needed to log out. */}
        <form action={logoutAction}>
          <button type="submit" className="rounded-md border border-zinc-300 px-2.5 py-1 text-zinc-700 hover:bg-zinc-100">
            Sair
          </button>
        </form>
      </div>
    </>
  );
}
