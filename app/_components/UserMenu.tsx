import { NavButton } from "@/components/ui/NavButton";
import { getActiveCompany, isGlobal } from "@/lib/auth/company";
import { getCurrentSession } from "@/lib/auth/current-user";
import { goToScreenAction } from "../_actions/navigation";
import { logoutAction } from "../login/actions";

// Reads the session (request-time), so the layout renders it inside Suspense.
// Shows nothing when logged out (login screen).
export async function UserMenu() {
  const session = await getCurrentSession();
  if (!session) return null;
  const company = await getActiveCompany(session);
  const global = isGlobal(session);

  return (
    <div className="flex items-center gap-3">
      {/* Active company: fixed for company users; switchable for global users. */}
      <div className="flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1.5 text-sm">
        <span className="max-w-48 truncate font-display font-medium text-brand" title={company?.name ?? "Nenhuma empresa"}>
          {company?.name ?? "Nenhuma empresa"}
        </span>
        {global ? (
          <NavButton action={goToScreenAction.bind(null, "selecionar-empresa")} className="font-display text-xs text-gray-600 underline-offset-2 hover:text-brand hover:underline">
            Trocar empresa
          </NavButton>
        ) : null}
      </div>
      <div className="hidden text-right leading-tight sm:block">
        <p className="font-display text-sm font-medium text-ink">{session.user.name}</p>
        <p className="text-xs text-gray-500">{global ? "Administrador global" : session.user.email}</p>
      </div>
      {/* Plain form + Server Action: no client JS needed to log out. */}
      <form action={logoutAction}>
        <button
          type="submit"
          className="rounded-lg bg-brand px-5 py-2 text-sm text-white transition-colors hover:bg-brand-hover"
        >
          Sair
        </button>
      </form>
    </div>
  );
}
