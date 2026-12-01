import { buttonClassName } from "@/components/ui/Button";
import { NavButton } from "@/components/ui/NavButton";
import { NotFoundPanel } from "@/components/ui/NotFoundPanel";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireCompanyContext } from "@/lib/auth/company";
import type { ListState } from "@/lib/navigation/state";
import { goToScreenAction } from "../../_actions/navigation";
import { createPaymentMethodAction, updatePaymentMethodAction } from "../actions";
import { getPaymentMethodCached } from "../data";
import { PaymentMethodForm } from "./PaymentMethodForm";
import { PaymentMethodList } from "./PaymentMethodList";

// Screens rendered by the single page ("/"); the caller already checked the session.

export interface PaymentMethodListScreenProps {
  list: ListState;
}

export function PaymentMethodListScreen({ list }: PaymentMethodListScreenProps) {
  return (
    <>
      <PageHeader
        title="Formas de pagamento"
        action={
          <NavButton action={goToScreenAction.bind(null, "pagamentos-novo")} className={buttonClassName("primary")}>
            + Nova forma de pagamento
          </NavButton>
        }
      />
      <PaymentMethodList list={list} />
    </>
  );
}

export function PaymentMethodNewScreen() {
  return (
    <>
      <PageHeader title="Nova forma de pagamento" />
      <PaymentMethodForm action={createPaymentMethodAction} submitLabel="Cadastrar" />
    </>
  );
}

export interface PaymentMethodEditScreenProps {
  id: string;
}

export async function PaymentMethodEditScreen({ id }: PaymentMethodEditScreenProps) {
  const { company } = await requireCompanyContext();
  const method = await getPaymentMethodCached(company.id, id);
  if (!method) {
    return (
      <NotFoundPanel
        title="Forma de pagamento não encontrada"
        action={
          <NavButton action={goToScreenAction.bind(null, "pagamentos")} className={buttonClassName("secondary")}>
            Voltar para a lista
          </NavButton>
        }
      />
    );
  }
  return (
    <>
      <PageHeader title="Editar forma de pagamento" />
      <PaymentMethodForm
        action={updatePaymentMethodAction.bind(null, method.id)}
        submitLabel="Salvar alterações"
        defaultValues={{ name: method.name, kind: method.kind, active: method.active }}
      />
    </>
  );
}
