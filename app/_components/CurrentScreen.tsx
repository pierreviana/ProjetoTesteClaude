import { getActiveCompany, isGlobal } from "@/lib/auth/company";
import { getCurrentSession } from "@/lib/auth/current-user";
import { getNavState } from "@/lib/navigation/server";
import { listStateOf } from "@/lib/navigation/state";
import { CustomerEditScreen, CustomerListScreen, CustomerNewScreen } from "../clientes/_components/CustomerScreens";
import { LoginScreen } from "../login/_components/LoginScreen";
import { ProductEditScreen, ProductListScreen, ProductNewScreen } from "../produtos/_components/ProductScreens";
import { UserEditScreen, UserListScreen, UserNewScreen } from "../usuarios/_components/UserScreens";
import { SaleScreen } from "../vendas/_components/SaleScreen";
import { PaymentMethodEditScreen, PaymentMethodListScreen, PaymentMethodNewScreen } from "../pagamentos/_components/PaymentMethodScreens";
import { DashboardScreen } from "../dashboard/_components/DashboardScreen";
import { SalesListScreen } from "../vendas/_components/SalesListScreen";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { CompanyEditScreen, CompanyListScreen, CompanyNewScreen } from "../empresas/_components/CompanyScreens";
import { CompanyPickerScreen } from "./CompanyPickerScreen";
import { HomeScreen } from "./HomeScreen";
import { AutoFocusFirstField } from "@/components/ui/AutoFocusFirstField";

// Screens that do not depend on an active company (global users only).
const COMPANY_ADMIN_SCREENS = new Set(["empresas", "empresas-novo", "empresas-editar", "selecionar-empresa"]);

// The whole app behind one URL: picks the screen from the server-side
// navigation state. Session check first — this is the auth gate for every
// screen (each data read and action still re-checks on its own).
export async function CurrentScreen() {
  const [nav, session] = await Promise.all([getNavState(), getCurrentSession()]);
  // Focus the first editable field each time a screen opens: the key changes
  // per screen, record and login state, which remounts the helper.
  return (
    <>
      <AutoFocusFirstField key={`${session ? "in" : "out"}:${nav.screen}:${nav.id ?? ""}`} />
      <ScreenContent />
    </>
  );
}

async function ScreenContent() {
  const session = await getCurrentSession();
  if (!session) {
    return (
      <Container>
        <LoginScreen />
      </Container>
    );
  }

  const nav = await getNavState();
  const company = await getActiveCompany(session);
  const global = isGlobal(session);

  // Multi-company gate (business-rules.md → Companies):
  // - company users never reach company administration screens;
  // - a global user works on company data only after choosing a company.
  if (COMPANY_ADMIN_SCREENS.has(nav.screen)) {
    if (!global) return <Container>{<HomeScreen />}</Container>;
    if (nav.screen === "selecionar-empresa") {
      return (
        <Container>
          <CompanyPickerScreen currentCompanyId={company?.id ?? null} />
        </Container>
      );
    }
    return <Container>{renderCompanyAdmin(nav)}</Container>;
  }
  if (!company) {
    // Global user without a chosen company (e.g. right after login).
    return (
      <Container>
        <CompanyPickerScreen currentCompanyId={null} />
      </Container>
    );
  }

  // PDV: full screen width (developer's request); everything else is contained.
  if (nav.screen === "pdv") {
    return <SaleScreen operator={{ id: session.user.id, name: session.user.name }} />;
  }
  return <Container>{renderScreen(nav, session.user.id)}</Container>;
}

function renderCompanyAdmin(nav: Awaited<ReturnType<typeof getNavState>>): ReactNode {
  switch (nav.screen) {
    case "empresas-novo":
      return <CompanyNewScreen />;
    case "empresas-editar":
      return <CompanyEditScreen id={nav.id!} />;
    default:
      return <CompanyListScreen list={listStateOf(nav, "empresas")} />;
  }
}

function renderScreen(nav: Awaited<ReturnType<typeof getNavState>>, currentUserId: string): ReactNode {
  switch (nav.screen) {
    case "clientes":
      return <CustomerListScreen list={listStateOf(nav, "clientes")} />;
    case "clientes-novo":
      return <CustomerNewScreen />;
    case "clientes-editar":
      return <CustomerEditScreen id={nav.id!} />;
    case "produtos":
      return <ProductListScreen list={listStateOf(nav, "produtos")} />;
    case "produtos-novo":
      return <ProductNewScreen />;
    case "produtos-editar":
      return <ProductEditScreen id={nav.id!} />;
    case "usuarios":
      return <UserListScreen list={listStateOf(nav, "usuarios")} />;
    case "usuarios-novo":
      return <UserNewScreen />;
    case "usuarios-editar":
      return <UserEditScreen id={nav.id!} currentUserId={currentUserId} />;
    case "vendas":
      return <SalesListScreen list={listStateOf(nav, "vendas")} />;
    case "pagamentos":
      return <PaymentMethodListScreen list={listStateOf(nav, "pagamentos")} />;
    case "pagamentos-novo":
      return <PaymentMethodNewScreen />;
    case "pagamentos-editar":
      return <PaymentMethodEditScreen id={nav.id!} />;
    case "dashboard":
      return <DashboardScreen list={listStateOf(nav, "dashboard")} />;
    default:
      return <HomeScreen />;
  }
}
