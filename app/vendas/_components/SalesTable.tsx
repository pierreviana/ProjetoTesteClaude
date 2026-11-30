import { Chip } from "@/components/ui/Chip";
import { DataTable } from "@/components/ui/DataTable";
import type { SortState } from "@/lib/sorting";
import { formatPrice } from "@/lib/products/price";
import { formatSaleDate, formatSaleNumber, SALE_STATUS_LABELS } from "@/lib/sales/format";
import type { SaleSummary } from "@/lib/sales/repository";

export interface SalesTableProps {
  sales: SaleSummary[];
  /** Current sort and the bound Server Action that changes it (server-side, paginated). */
  sort?: SortState;
  sortAction?: (field: string) => Promise<void>;
}

export function SalesTable({ sales, sort, sortAction }: SalesTableProps) {
  return (
    <DataTable
      tableId="vendas"
      sort={sort}
      sortAction={sortAction}
      caption="Vendas"
      columns={[
        { header: "Nº", sortKey: "numero" },
        { header: "Data", sortKey: "data" },
        { header: "Cliente", sortKey: "cliente" },
        { header: "Vendedor", hideOnMobile: true, sortKey: "vendedor" },
        { header: "Itens", align: "right", hideOnMobile: true, sortKey: "itens" },
        { header: "Status", sortKey: "status" },
        { header: "Total", align: "right", sortKey: "total" },
      ]}
      rows={sales.map((sale) => ({
        key: sale.id,
        cells: [
          <span key="n" className="font-display font-medium tabular-nums text-ink">{formatSaleNumber(sale.number)}</span>,
          <span key="d" className="whitespace-nowrap">{formatSaleDate(sale.closedAt)}</span>,
          sale.customerName ?? "Consumidor final",
          sale.sellerName,
          sale.itemCount,
          sale.status === "FINALIZADA" ? (
            <Chip key="s" tone="success">{SALE_STATUS_LABELS.FINALIZADA}</Chip>
          ) : (
            <Chip key="s">{SALE_STATUS_LABELS.CANCELADA}</Chip>
          ),
          <span key="t" className="whitespace-nowrap font-display font-semibold tabular-nums text-ink">{formatPrice(sale.total)}</span>,
        ],
      }))}
    />
  );
}
