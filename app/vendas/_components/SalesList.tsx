import { buttonClassName } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterInput } from "@/components/ui/FilterInput";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { NavButton } from "@/components/ui/NavButton";
import { Pagination } from "@/components/ui/Pagination";
import { ReportLink } from "@/components/ui/ReportLink";
import { ViewToggle } from "@/components/ui/ViewToggle";
import { requireCompanyContext } from "@/lib/auth/company";
import type { ListState } from "@/lib/navigation/state";
import { parseSaleFilters, saleFiltersToParams } from "@/lib/sales/filters";
import {
  applyListFiltersAction,
  clearListFiltersAction,
  goToScreenAction,
  setListPageAction,
  setListSortAction,
  setListViewAction,
} from "../../_actions/navigation";
import { getSalesPageCached, getSellerOptionsCached } from "../data";
import { SalesGrid } from "./SalesGrid";
import { SalesTable } from "./SalesTable";

export interface SalesListProps {
  /** Search, filters, page and view from the server-side navigation state. */
  list: ListState;
}

const ENTITY = "vendas";

// Same pattern as the other listings (single page "/", state in the nav cookie).
export async function SalesList({ list }: SalesListProps) {
  const { company } = await requireCompanyContext(); // auth + active company before reading
  const { q: query, page, view } = list;
  const filters = parseSaleFilters(list.filters);
  const filterParams = saleFiltersToParams(filters);
  const activeCount = Object.keys(filterParams).length;

  const [result, sellers] = await Promise.all([getSalesPageCached(company.id, query, page, filters, list.sort), getSellerOptionsCached(company.id)]);

  return (
    <div className="flex flex-col gap-5">
      <FilterBar
        action={applyListFiltersAction.bind(null, ENTITY)}
        clearAction={clearListFiltersAction.bind(null, ENTITY)}
        searchLabel="Buscar por nº da venda ou cliente"
        query={query}
        activeCount={activeCount}
      >
        <FilterSelect
          name="status"
          label="Status"
          value={filters.status}
          options={[
            { value: "finalizadas", label: "Finalizadas" },
            { value: "canceladas", label: "Canceladas" },
          ]}
        />
        <FilterSelect
          name="vendedor"
          label="Vendedor"
          value={filters.vendedor}
          options={sellers.map((seller) => ({ value: seller.id, label: seller.name }))}
        />
        <FilterInput name="de" label="De" type="date" defaultValue={filters.de} />
        <FilterInput name="ate" label="Até" type="date" defaultValue={filters.ate} />
      </FilterBar>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <ReportLink href="/api/relatorios/vendas" />
        <ViewToggle
          view={view}
          cardsAction={setListViewAction.bind(null, ENTITY, "cartoes")}
          tableAction={setListViewAction.bind(null, ENTITY, "tabela")}
        />
      </div>

      {result.total === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-14 text-center">
          {query || activeCount ? (
            <p className="text-gray-500">Nenhuma venda encontrada com essa busca e esses filtros.</p>
          ) : (
            <>
              <p className="text-gray-500">Nenhuma venda realizada ainda.</p>
              <NavButton action={goToScreenAction.bind(null, "pdv")} className={buttonClassName("primary", "mt-4")}>
                Realizar a primeira venda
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
          {view === "tabela" ? <SalesTable sales={result.items} sort={list.sort} sortAction={setListSortAction.bind(null, ENTITY)} /> : <SalesGrid sales={result.items} />}
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            previousAction={result.page > 1 ? setListPageAction.bind(null, ENTITY, result.page - 1) : null}
            nextAction={result.page < result.totalPages ? setListPageAction.bind(null, ENTITY, result.page + 1) : null}
            noun={["venda", "vendas"]}
          />
        </>
      )}
    </div>
  );
}
