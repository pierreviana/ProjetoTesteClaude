import { buttonClassName } from "@/components/ui/Button";
import { requireCompanyContext } from "@/lib/auth/company";
import { NavButton } from "@/components/ui/NavButton";
import { NotFoundPanel } from "@/components/ui/NotFoundPanel";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatPhone } from "@/lib/customers/format";
import type { ListState } from "@/lib/navigation/state";
import { goToScreenAction } from "../../_actions/navigation";
import { createCustomerAction, updateCustomerAction } from "../actions";
import { getCustomerCached } from "../data";
import { CustomerForm } from "./CustomerForm";
import { CustomerList } from "./CustomerList";

// Screens rendered by the single page ("/"). The caller (CurrentScreen) has
// already run requireSession() before any of these read data.

export interface CustomerListScreenProps {
  list: ListState;
}

export function CustomerListScreen({ list }: CustomerListScreenProps) {
  return (
    <>
      <PageHeader
        title="Clientes"
        action={
          <NavButton action={goToScreenAction.bind(null, "clientes-novo")} className={buttonClassName("primary")}>
            + Novo cliente
          </NavButton>
        }
      />
      <CustomerList list={list} />
    </>
  );
}

export function CustomerNewScreen() {
  return (
    <>
      <PageHeader title="Novo cliente" />
      <CustomerForm action={createCustomerAction} submitLabel="Cadastrar" />
    </>
  );
}

export interface CustomerEditScreenProps {
  id: string;
}

export async function CustomerEditScreen({ id }: CustomerEditScreenProps) {
  const { company } = await requireCompanyContext();
  const customer = await getCustomerCached(company.id, id);
  if (!customer) {
    return (
      <NotFoundPanel
        title="Cliente não encontrado"
        action={
          <NavButton action={goToScreenAction.bind(null, "clientes")} className={buttonClassName("secondary")}>
            Voltar para a lista
          </NavButton>
        }
      />
    );
  }
  return (
    <>
      <PageHeader title="Editar cliente" />
      <CustomerForm
        action={updateCustomerAction.bind(null, customer.id)}
        submitLabel="Salvar alterações"
        defaultValues={{
          name: customer.name,
          email: customer.email,
          phone: formatPhone(customer.phone),
          active: customer.active,
        }}
      />
    </>
  );
}
