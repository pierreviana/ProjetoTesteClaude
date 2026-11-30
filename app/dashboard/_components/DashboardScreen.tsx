import { BarList } from "@/components/ui/BarList";
import { ColumnChart, type ColumnPoint } from "@/components/ui/ColumnChart";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterInput } from "@/components/ui/FilterInput";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatTile } from "@/components/ui/StatTile";
import { requireCompanyContext } from "@/lib/auth/company";
import type { ListState } from "@/lib/navigation/state";
import { PRODUCT_UNIT_SHORT } from "@/lib/products/units";
import { formatPrice } from "@/lib/products/price";
import { PERIOD_LABELS, PERIOD_PRESETS, parseDashboardFilters, percentChange, resolvePeriod } from "@/lib/sales/dashboard-period";
import type { DailyPoint, PeriodTotals } from "@/lib/sales/dashboard";
import { applyListFiltersAction, clearListFiltersAction } from "../../_actions/navigation";
import { getSellerOptionsCached } from "../../vendas/data";
import { getSalesDashboardCached } from "../data";

export interface DashboardScreenProps {
  /** Period and seller filters from the server-side navigation state. */
  list: ListState;
}

const ENTITY = "dashboard";
const int = new Intl.NumberFormat("pt-BR");
const dec1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const qty = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const monthShort = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });

const money = (value: string) => formatPrice(value);
const num = (value: string) => Number(value);

function toPoint(point: DailyPoint, granularity: "day" | "month"): ColumnPoint {
  const detail = `${int.format(point.count)} ${point.count === 1 ? "venda" : "vendas"}`;
  if (granularity === "month") {
    const date = new Date(`${point.bucket}-01T12:00:00Z`);
    return {
      label: `${monthShort.format(date).replace(".", "")}/${point.bucket.slice(2, 4)}`,
      fullLabel: monthName.format(date),
      value: num(point.revenue),
      display: money(point.revenue),
      detail,
    };
  }
  const [year, month, day] = point.bucket.split("-");
  const date = new Date(`${point.bucket}T12:00:00Z`);
  return {
    label: `${day}/${month}`,
    fullLabel: `${day}/${month}/${year} (${weekday.format(date).replace(".", "")})`,
    value: num(point.revenue),
    display: money(point.revenue),
    detail,
  };
}

function itemsPerSale(totals: PeriodTotals): number {
  return totals.count > 0 ? totals.itemLines / totals.count : 0;
}

function cancelRate(totals: PeriodTotals): number {
  const closed = totals.count + totals.cancelledCount;
  return closed > 0 ? (totals.cancelledCount / closed) * 100 : 0;
}

// Rendered by the single page ("/"). Company context is checked here, next to
// the data (security.md); every figure is scoped to the active company.
export async function DashboardScreen({ list }: DashboardScreenProps) {
  const { company } = await requireCompanyContext();
  const filters = parseDashboardFilters(list.filters);
  const period = resolvePeriod(filters, new Date());
  const [data, sellers] = await Promise.all([
    getSalesDashboardCached(company.id, period.current, period.previous, filters.vendedor),
    getSellerOptionsCached(company.id),
  ]);
  const { current, previous } = data;
  const activeCount = (filters.periodo !== "30d" ? 1 : 0) + (filters.vendedor ? 1 : 0);
  const sellerName = filters.vendedor ? sellers.find((seller) => seller.id === filters.vendedor)?.name : undefined;
  const hint = "vs. período anterior";
  const discountShare = num(current.gross) > 0 ? (num(current.discount) / num(current.gross)) * 100 : 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard de vendas"
        subtitle={`${period.label}${sellerName ? ` · ${sellerName}` : ""} · vendas fechadas desta empresa`}
      />

      <FilterBar
        action={applyListFiltersAction.bind(null, ENTITY)}
        clearAction={clearListFiltersAction.bind(null, ENTITY)}
        activeCount={activeCount}
      >
        <FilterSelect
          name="periodo"
          label="Período"
          allLabel={PERIOD_LABELS["30d"]}
          value={filters.periodo === "30d" ? "" : filters.periodo}
          options={PERIOD_PRESETS.filter((preset) => preset !== "30d").map((preset) => ({ value: preset, label: PERIOD_LABELS[preset] }))}
        />
        <FilterInput name="de" label="De (personalizado)" type="date" defaultValue={filters.periodo === "personalizado" ? period.current.firstDay : ""} />
        <FilterInput name="ate" label="Até (personalizado)" type="date" defaultValue={filters.periodo === "personalizado" ? period.current.lastDay : ""} />
        <FilterSelect
          name="vendedor"
          label="Vendedor"
          value={filters.vendedor ?? ""}
          options={sellers.map((seller) => ({ value: seller.id, label: seller.name }))}
        />
      </FilterBar>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatTile
          hero
          label="Faturamento"
          value={money(current.revenue)}
          change={percentChange(num(current.revenue), num(previous.revenue))}
          hint={hint}
        />
        <StatTile label="Vendas finalizadas" value={int.format(current.count)} change={percentChange(current.count, previous.count)} hint={hint} />
        <StatTile
          label="Ticket médio"
          value={money(current.averageTicket)}
          change={percentChange(num(current.averageTicket), num(previous.averageTicket))}
          hint={hint}
        />
        <StatTile
          label="Itens por venda"
          value={dec1.format(itemsPerSale(current))}
          change={percentChange(itemsPerSale(current), itemsPerSale(previous))}
          hint={hint}
        />
        <StatTile
          label={`Descontos concedidos · ${dec1.format(discountShare)}% do bruto`}
          value={money(current.discount)}
          change={percentChange(num(current.discount), num(previous.discount))}
          upIsGood={false}
          hint={hint}
        />
        <StatTile
          label={`Vendas canceladas · ${money(current.cancelledTotal)}`}
          value={`${int.format(current.cancelledCount)} (${dec1.format(cancelRate(current))}%)`}
          change={percentChange(current.cancelledCount, previous.cancelledCount)}
          upIsGood={false}
          hint={hint}
        />
      </div>

      <ColumnChart
        title={data.granularity === "day" ? "Faturamento por dia" : "Faturamento por mês"}
        points={data.series.map((point) => toPoint(point, data.granularity))}
        formatTick={(value) => (value === 0 ? "R$ 0" : `R$ ${compact.format(value)}`)}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <BarList
          title="Top 10 produtos por faturamento"
          emptyText="Nenhuma venda finalizada no período."
          items={data.topByRevenue.map((product) => ({
            key: `${product.name}|${product.unit}`,
            label: product.name,
            value: num(product.revenue),
            display: money(product.revenue),
            hint: `${qty.format(num(product.quantity))} ${PRODUCT_UNIT_SHORT[product.unit]}`,
          }))}
        />
        <BarList
          title="Top 10 produtos por quantidade"
          emptyText="Nenhuma venda finalizada no período."
          items={data.topByQuantity.map((product) => ({
            key: `${product.name}|${product.unit}`,
            label: product.name,
            value: num(product.quantity),
            display: `${qty.format(num(product.quantity))} ${PRODUCT_UNIT_SHORT[product.unit]}`,
            hint: money(product.revenue),
          }))}
        />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-base font-semibold text-ink">Desempenho por vendedor</h2>
        {data.sellers.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-sm text-gray-400 ring-1 ring-gray-100">Nenhuma venda fechada no período.</p>
        ) : (
          <DataTable
            tableId="dashboard-vendedores"
            caption="Desempenho por vendedor no período"
            columns={[
              { header: "Vendedor", sortKey: "vendedor" },
              { header: "Faturamento", align: "right", sortKey: "faturamento" },
              { header: "Vendas", align: "right", sortKey: "vendas" },
              { header: "Ticket médio", align: "right", sortKey: "ticket", hideOnMobile: true },
              { header: "Descontos", align: "right", sortKey: "descontos", hideOnMobile: true },
              { header: "Canceladas", align: "right", sortKey: "canceladas" },
            ]}
            rows={data.sellers.map((seller) => ({
              key: seller.id,
              cells: [
                <span key="n" className="font-medium text-ink">{seller.name}</span>,
                <span key="r" className="tabular-nums">{money(seller.revenue)}</span>,
                <span key="c" className="tabular-nums">{int.format(seller.count)}</span>,
                <span key="t" className="tabular-nums">{money(seller.averageTicket)}</span>,
                <span key="d" className="tabular-nums">{money(seller.discount)}</span>,
                <span key="x" className="tabular-nums">{int.format(seller.cancelledCount)}</span>,
              ],
              sortValues: [seller.name, num(seller.revenue), seller.count, num(seller.averageTicket), num(seller.discount), seller.cancelledCount],
            }))}
          />
        )}
      </section>
    </div>
  );
}
