import { NavButton } from "@/components/ui/NavButton";
import { isGlobal } from "@/lib/auth/company";
import { getCurrentSession } from "@/lib/auth/current-user";
import { getNavState } from "@/lib/navigation/server";
import { entityOfScreen, type Screen } from "@/lib/navigation/state";
import { goToScreenAction } from "../_actions/navigation";

const TABS: { screen: Screen; label: string }[] = [
  { screen: "home", label: "Início" },
  { screen: "dashboard", label: "Dashboard" },
  { screen: "pdv", label: "Realizar venda" },
  { screen: "vendas", label: "Vendas" },
  { screen: "clientes", label: "Clientes" },
  { screen: "produtos", label: "Produtos" },
  { screen: "pagamentos", label: "Pagamentos" },
  { screen: "usuarios", label: "Usuários" },
];

// Section tabs for logged-in users; the active one comes from the server-side
// navigation state (there is no pathname to read). Rendered inside Suspense.
export async function SessionTabs() {
  const session = await getCurrentSession();
  if (!session) return null;
  const { screen } = await getNavState();
  // "Empresas" only for global users.
  const tabs = isGlobal(session) ? [...TABS, { screen: "empresas" as Screen, label: "Empresas" }] : TABS;
  const activeSection: Screen = screen === "pdv" ? "pdv" : (entityOfScreen(screen) ?? "home");

  return (
    <nav aria-label="Seções" className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1">
        {tabs.map((tab) => {
          const active = tab.screen === activeSection;
          return (
            <li key={tab.screen}>
              <NavButton
                action={goToScreenAction.bind(null, tab.screen)}
                current={active}
                className={`block whitespace-nowrap rounded-full px-3 py-1.5 font-display text-sm transition-colors ${
                  active ? "bg-brand-soft font-medium text-brand" : "text-ink hover:text-brand"
                }`}
              >
                {tab.label}
              </NavButton>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
