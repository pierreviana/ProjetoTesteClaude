import { buttonClassName } from "@/components/ui/Button";
import { NavButton } from "@/components/ui/NavButton";
import { PageHeader } from "@/components/ui/PageHeader";
import type { ListState } from "@/lib/navigation/state";
import { goToScreenAction } from "../../_actions/navigation";
import { SalesList } from "./SalesList";

export interface SalesListScreenProps {
  list: ListState;
}

// Rendered by the single page ("/"); the caller already ran requireSession().
export function SalesListScreen({ list }: SalesListScreenProps) {
  return (
    <>
      <PageHeader
        title="Vendas"
        action={
          <NavButton action={goToScreenAction.bind(null, "pdv")} className={buttonClassName("primary")}>
            + Realizar venda
          </NavButton>
        }
      />
      <SalesList list={list} />
    </>
  );
}
