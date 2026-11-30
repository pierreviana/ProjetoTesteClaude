import { Chip } from "@/components/ui/Chip";
import { DataTable } from "@/components/ui/DataTable";
import type { SortState } from "@/lib/sorting";
import { NavButton } from "@/components/ui/NavButton";
import type { Customer } from "@/lib/customers/repository";
import { formatPhone } from "@/lib/customers/format";
import { goToScreenAction } from "../../_actions/navigation";
import { DeleteCustomerButton } from "./DeleteCustomerButton";

export interface CustomerTableProps {
  customers: Customer[];
  /** Current sort and the bound Server Action that changes it (server-side, paginated). */
  sort?: SortState;
  sortAction?: (field: string) => Promise<void>;
}

export function CustomerTable({ customers, sort, sortAction }: CustomerTableProps) {
  return (
    <DataTable
      tableId="clientes"
      sort={sort}
      sortAction={sortAction}
      caption="Clientes"
      columns={[
        { header: "Nome", sortKey: "nome" },
        { header: "E-mail", hideOnMobile: true, sortKey: "email" },
        { header: "Telefone", hideOnMobile: true, sortKey: "telefone" },
        { header: "Status", sortKey: "status" },
        { header: "Ações", align: "right" },
      ]}
      rows={customers.map((customer) => ({
        key: customer.id,
        cells: [
          <span key="name" className="font-display font-medium text-ink">{customer.name}</span>,
          customer.email,
          <span key="phone" className="whitespace-nowrap">{formatPhone(customer.phone) || "—"}</span>,
          customer.active ? <Chip key="status" tone="success">Ativo</Chip> : <Chip key="status">Inativo</Chip>,
          <div key="actions" className="flex items-center justify-end gap-4">
            <NavButton action={goToScreenAction.bind(null, "clientes-editar", customer.id)} className="font-display text-sm text-brand hover:underline">
              Editar
            </NavButton>
            <DeleteCustomerButton id={customer.id} name={customer.name} />
          </div>,
        ],
      }))}
    />
  );
}
