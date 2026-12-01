import { buttonClassName } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { Pagination } from "@/components/ui/Pagination";
import { ReportLink } from "@/components/ui/ReportLink";
import { NavButton } from "@/components/ui/NavButton";
import { ViewToggle } from "@/components/ui/ViewToggle";
import { requireCompanyContext } from "@/lib/auth/company";
import {
  applyListFiltersAction,
  clearListFiltersAction,
  goToScreenAction,
  setListPageAction,
  setListSortAction,
  setListViewAction,
} from "../../_actions/navigation";
import { parsePaymentMethodFilters, paymentMethodFiltersToParams } from "@/lib/payment-methods/filters";
import type { ListState } from "@/lib/navigation/state";
import { PAYMENT_KINDS, PAYMENT_KIND_LABELS } from "@/lib/payment-methods/kinds";
import { getPaymentMethodsPageCached } from "../data";
import { PaymentMethodGrid } from "./PaymentMethodGrid";
import { PaymentMethodTable } from "./PaymentMethodTable";

export interface PaymentMethodListProps {
  /** Search, filters, page and view from the server-side navigation state. */
  list: ListState;
}

const ENTITY = "pagamentos";

// Rendered by the single page ("/") inside Suspense; the list state comes from
// the server-side navigation cookie and the data from the cached read in ../data.ts.
export async function PaymentMethodList({ list }: PaymentMethodListProps) {
  const { company } = await requireCompanyContext(); // auth + active company before reading
  const { q: query, page, view } = list;
  const filters = parsePaymentMethodFilters(list.filters);
  const filterParams = paymentMethodFiltersToParams(filters);
  const activeCount = Object.keys(filterParams).length;

  const result = await getPaymentMethodsPageCached(company.id, query, page, filters, list.sort);

  return (
    <div className="flex flex-col gap-5">
      <FilterBar
        action={applyListFiltersAction.bind(null, ENTITY)}
        clearAction={clearListFiltersAction.bind(null, ENTITY)}
        searchLabel="Buscar por nome"
        query={query}
        activeCount={activeCount}
      >
        <FilterSelect
          name="status"
          label="Status"
          value={filters.status}
          options={[
            { value: "ativos", label: "Ativas" },
            { value: "inativos", label: "Inativas" },
          ]}
        />
        <FilterSelect
          name="tipo"
          label="Tipo"
          value={filters.tipo}
          options={PAYMENT_KINDS.map((kind) => ({ value: kind, label: PAYMENT_KIND_LABELS[kind] }))}
        />
      </FilterBar>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <ReportLink href="/api/relatorios/pagamentos" />
        <ViewToggle
          view={view}
          cardsAction={setListViewAction.bind(null, ENTITY, "cartoes")}
          tableAction={setListViewAction.bind(null, ENTITY, "tabela")}
        />
      </div>

      {result.total === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-14 text-center">
          {query || activeCount ? (
            <p className="text-gray-500">Nenhuma forma de pagamento encontrada com essa busca e esses filtros.</p>
          ) : (
            <>
              <p className="text-gray-500">Nenhuma forma de pagamento cadastrada ainda.</p>
              <NavButton action={goToScreenAction.bind(null, "pagamentos-novo")} className={buttonClassName("primary", "mt-4")}>
                Cadastrar a primeira forma de pagamento
              </NavButton>
            </>
          )}
        </div>
      ) : result.items.length === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-14 text-center text-gray-500">
          <p>Esta página não existe.</p>
          <NavButton action={setListPageAction.bind(null, ENTITY, 1)} className="mt-2 inline-block font-display font-medium text-brand hover:underline">
            Voltar para a primeira página
          </NavButton>
        </div>
      ) : (
        <>
          {view === "tabela" ? <PaymentMethodTable methods={result.items} sort={list.sort} sortAction={setListSortAction.bind(null, ENTITY)} /> : <PaymentMethodGrid methods={result.items} />}
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            previousAction={result.page > 1 ? setListPageAction.bind(null, ENTITY, result.page - 1) : null}
            nextAction={result.page < result.totalPages ? setListPageAction.bind(null, ENTITY, result.page + 1) : null}
            noun={["forma de pagamento", "formas de pagamento"]}
          />
        </>
      )}
    </div>
  );
}
