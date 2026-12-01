import { DataTable } from "@/components/ui/DataTable";
import { requireCompanyContext } from "@/lib/auth/company";
import { formatPrice } from "@/lib/products/price";
import { PRODUCT_UNIT_SHORT } from "@/lib/products/units";
import { formatCpf } from "@/lib/sales/cpf";
import { formatQuantity } from "@/lib/sales/decimal";
import { getOpenSale, getPdvOptions } from "@/lib/sales/repository";
import { getActivePaymentMethodsCached } from "../../pagamentos/data";
import { RemoveItemButton } from "./RemoveItemButton";
import { SaleCommandBar } from "./SaleCommandBar";
import { SaleHeaderForm } from "./SaleHeaderForm";
import { SaleItemEntry } from "./SaleItemEntry";

// PDV screen (layout from the developer's reference image, visuals from this
// system). Rendered by the single page; the caller already ran requireSession().
// Live, operator-specific data: no "use cache" here.

export interface SaleScreenProps {
  operator: { id: string; name: string };
}

const REGISTER = "001"; // single register for now (business-rules.md)
const today = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short" });

export async function SaleScreen({ operator }: SaleScreenProps) {
  const { company } = await requireCompanyContext();
  const [sale, options, paymentMethods] = await Promise.all([
    getOpenSale(operator.id, company.id),
    getPdvOptions(company.id),
    getActivePaymentMethodsCached(company.id),
  ]);
  const items = sale?.items ?? [];
  const number = sale ? String(sale.number).padStart(6, "0") : "nova";

  return (
    <div className="flex w-full flex-col gap-4">
      {/* Row 1: identification + Cliente / Vendedor / CPF */}
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <section className="flex flex-col justify-center gap-1 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-400 p-5 text-white">
          <p className="font-display text-xs uppercase tracking-wider text-white/80">Ponto de venda</p>
          <h1 className="font-display text-2xl font-semibold">Vendas</h1>
          <p className="font-display text-sm text-white/90">Venda {number}</p>
        </section>
        <SaleHeaderForm
          customers={options.customers}
          sellers={options.sellers}
          customerId={sale?.customerId ?? null}
          sellerId={sale?.sellerId ?? operator.id}
          cpf={sale?.cpf ? formatCpf(sale.cpf) : ""}
        />
      </div>

      {/* Row 2-3: Descrição + entry row */}
      <SaleItemEntry products={options.products} />

      {/* Row 4: items (full width) with the total below, bottom-right */}
      <div className="flex w-full flex-col gap-4">
        <div className="flex min-h-72 w-full flex-col [&>div]:flex-1">
          {items.length ? (
            <DataTable
              tableId="pdv-itens"
              caption="Itens da venda"
              columns={[
                // All items are on screen: sorted locally (sortValues below).
                { header: "Seq.", sortKey: "seq" },
                { header: "Produto", sortKey: "produto" },
                { header: "Unid.", hideOnMobile: true, sortKey: "unidade" },
                { header: "Quant.", align: "right", sortKey: "quantidade" },
                { header: "Unit.", align: "right", hideOnMobile: true, sortKey: "unitario" },
                { header: "Desc.", align: "right", hideOnMobile: true, sortKey: "desconto" },
                { header: "Val. total", align: "right", sortKey: "total" },
                { header: "Ações", align: "right", srOnly: true },
              ]}
              rows={items.map((item) => ({
                key: item.id,
                sortValues: [
                  item.seq,
                  item.productName,
                  item.unit,
                  Number(item.quantity),
                  Number(item.unitPrice),
                  Number(item.discountAmount),
                  Number(item.total),
                  null,
                ],
                cells: [
                  <span key="seq" className="font-display tabular-nums text-gray-400">{String(item.seq).padStart(3, "0")}</span>,
                  <span key="name" className="font-display font-medium text-ink">{item.productName}</span>,
                  PRODUCT_UNIT_SHORT[item.unit].toUpperCase(),
                  <span key="qty" className="tabular-nums">{formatQuantity(item.quantity)}</span>,
                  <span key="unit" className="whitespace-nowrap tabular-nums">{formatPrice(item.unitPrice)}</span>,
                  <span key="disc" className="whitespace-nowrap tabular-nums">{item.discountAmount === "0.00" ? "—" : formatPrice(item.discountAmount)}</span>,
                  <span key="total" className="whitespace-nowrap font-display font-semibold tabular-nums text-ink">{formatPrice(item.total)}</span>,
                  <RemoveItemButton key="rm" itemId={item.id} label={item.productName} />,
                ],
              }))}
            />
          ) : (
            <div className="flex h-full min-h-72 items-center justify-center rounded-2xl bg-white text-gray-400 ring-1 ring-gray-100">
              Nenhum item na venda.
            </div>
          )}
        </div>
        <section aria-label="Total da compra" className="flex w-full flex-col items-end gap-2 self-end sm:w-auto sm:min-w-[360px]">
          <p className="font-display text-lg font-semibold text-ink">Total da compra</p>
          <p className="w-full rounded-2xl bg-brand-soft px-6 py-5 text-right font-display text-4xl font-bold tabular-nums text-brand sm:text-5xl">
            {formatPrice(sale?.total ?? "0.00")}
          </p>
          <p className="text-sm text-gray-500">
            {items.length} {items.length === 1 ? "item" : "itens"}
          </p>
        </section>
      </div>

      {/* Row 5: status + shortcuts */}
      <SaleCommandBar hasItems={items.length > 0} total={sale?.total ?? "0.00"} paymentMethods={paymentMethods} />

      {/* Footer strip */}
      <footer className="flex flex-wrap gap-2 font-display text-xs text-gray-600">
        <span className="rounded-full bg-white px-3 py-1.5 ring-1 ring-gray-100">Caixa: {REGISTER}</span>
        <span className="rounded-full bg-white px-3 py-1.5 ring-1 ring-gray-100">Operador: {operator.name}</span>
        <span className="rounded-full bg-white px-3 py-1.5 ring-1 ring-gray-100">{today.format(new Date())}</span>
        <span className="rounded-full bg-white px-3 py-1.5 ring-1 ring-gray-100">Venda: {number}</span>
      </footer>
    </div>
  );
}
