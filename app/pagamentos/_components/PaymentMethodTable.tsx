import { Chip } from "@/components/ui/Chip";
import { DataTable } from "@/components/ui/DataTable";
import { NavButton } from "@/components/ui/NavButton";
import { givesChange, PAYMENT_KIND_LABELS } from "@/lib/payment-methods/kinds";
import type { PaymentMethod } from "@/lib/payment-methods/repository";
import type { SortState } from "@/lib/sorting";
import { goToScreenAction } from "../../_actions/navigation";
import { DeletePaymentMethodButton } from "./DeletePaymentMethodButton";

export interface PaymentMethodTableProps {
  methods: PaymentMethod[];
  sort?: SortState;
  sortAction?: (field: string) => Promise<void>;
}

export function PaymentMethodTable({ methods, sort, sortAction }: PaymentMethodTableProps) {
  return (
    <DataTable
      tableId="pagamentos"
      sort={sort}
      sortAction={sortAction}
      caption="Formas de pagamento"
      columns={[
        { header: "Nome", sortKey: "nome" },
        { header: "Tipo", sortKey: "tipo" },
        { header: "Troco", hideOnMobile: true },
        { header: "Status", sortKey: "status" },
        { header: "Ações", align: "right" },
      ]}
      rows={methods.map((method) => ({
        key: method.id,
        cells: [
          <span key="name" className="font-display font-medium text-ink">{method.name}</span>,
          PAYMENT_KIND_LABELS[method.kind],
          givesChange(method.kind) ? "Calcula troco" : "Valor exato",
          method.active ? <Chip key="status" tone="success">Ativa</Chip> : <Chip key="status">Inativa</Chip>,
          <div key="actions" className="flex items-center justify-end gap-4">
            <NavButton action={goToScreenAction.bind(null, "pagamentos-editar", method.id)} className="font-display text-sm text-brand hover:underline">
              Editar
            </NavButton>
            <DeletePaymentMethodButton id={method.id} name={method.name} />
          </div>,
        ],
      }))}
    />
  );
}
