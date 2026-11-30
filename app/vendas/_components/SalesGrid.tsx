import { Chip } from "@/components/ui/Chip";
import { ItemCard } from "@/components/ui/ItemCard";
import { formatPrice } from "@/lib/products/price";
import { maskCpf } from "@/lib/sales/cpf";
import { formatSaleDate, formatSaleNumber, SALE_STATUS_LABELS } from "@/lib/sales/format";
import type { SaleSummary } from "@/lib/sales/repository";

export interface SalesGridProps {
  sales: SaleSummary[];
}

// Read-only cards (closed sales cannot be edited or deleted). CPF is masked.
export function SalesGrid({ sales }: SalesGridProps) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {sales.map((sale) => (
        <li key={sale.id} className="flex">
          <div className="flex w-full flex-col [&>article]:flex-1">
            <ItemCard
              title={`Venda ${formatSaleNumber(sale.number)}`}
              description={sale.customerName ?? "Consumidor final"}
              details={[
                { label: "Data", value: formatSaleDate(sale.closedAt) },
                { label: "Vendedor", value: sale.sellerName },
                ...(sale.cpf ? [{ label: "CPF", value: maskCpf(sale.cpf) }] : []),
                { label: "Total", value: <span className="tabular-nums">{formatPrice(sale.total)}</span> },
              ]}
              chips={
                <>
                  {sale.status === "FINALIZADA" ? (
                    <Chip tone="success">{SALE_STATUS_LABELS.FINALIZADA}</Chip>
                  ) : (
                    <Chip>{SALE_STATUS_LABELS.CANCELADA}</Chip>
                  )}
                  <Chip tone="brand">
                    {sale.itemCount} {sale.itemCount === 1 ? "item" : "itens"}
                  </Chip>
                </>
              }
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
