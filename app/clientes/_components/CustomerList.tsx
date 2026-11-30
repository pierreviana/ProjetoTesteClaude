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
import { customerFiltersToParams, parseCustomerFilters } from "@/lib/customers/filters";
import type { ListState } from "@/lib/navigation/state";
import { getCustomersPageCached } from "../data";
import { CustomerGrid } from "./CustomerGrid";
import { CustomerTable } from "./CustomerTable";

export interface CustomerListProps {
  /** Search, filters, page and view from the server-side navigation state. */
  list: ListState;
}

const ENTITY = "clientes";

// Rendered by the single page ("/") inside Suspense; the list state comes from
// the server-side navigation cookie and the data from the cached read in ../data.ts.
export async function CustomerList({ list }: CustomerListProps) {
  const { company } = await requireCompanyContext(); // auth + active company before reading
  const { q: query, page, view } = list;
  const filters = parseCustomerFilters(list.filters);
  const filterParams = customerFiltersToParams(filters);
  const activeCount = Object.keys(filterParams).length;

  const result = await getCustomersPageCached(company.id, query, page, filters, list.sort);

  return (
    <div className="flex flex-col gap-5">
      <FilterBar
        action={applyListFiltersAction.bind(null, ENTITY)}
        clearAction={clearListFiltersAction.bind(null, ENTITY)}
        searchLabel="Buscar por nome ou e-mail"
        query={query}
        activeCount={activeCount}
      >
        <FilterSelect
          name="status"
          label="Status"
          value={filters.status}
          options={[
            { value: "ativos", label: "Ativos" },
            { value: "inativos", label: "Inativos" },
          ]}
        />
        <FilterSelect
          name="telefone"
          label="Telefone"
          value={filters.telefone}
          options={[
            { value: "com", label: "Com telefone" },
            { value: "sem", label: "Sem telefone" },
          ]}
        />
      </FilterBar>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <ReportLink href="/api/relatorios/clientes" />
        <ViewToggle
          view={view}
          cardsAction={setListViewAction.bind(null, ENTITY, "cartoes")}
          tableAction={setListViewAction.bind(null, ENTITY, "tabela")}
        />
      </div>

      {result.total === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-14 text-center">
          {query || activeCount ? (
            <p className="text-gray-500">Nenhum cliente encontrado com essa busca e esses filtros.</p>
          ) : (
            <>
              <p className="text-gray-500">Nenhum cliente cadastrado ainda.</p>
              <NavButton action={goToScreenAction.bind(null, "clientes-novo")} className={buttonClassName("primary", "mt-4")}>
                Cadastrar o primeiro cliente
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
          {view === "tabela" ? <CustomerTable customers={result.items} sort={list.sort} sortAction={setListSortAction.bind(null, ENTITY)} /> : <CustomerGrid customers={result.items} />}
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            previousAction={result.page > 1 ? setListPageAction.bind(null, ENTITY, result.page - 1) : null}
            nextAction={result.page < result.totalPages ? setListPageAction.bind(null, ENTITY, result.page + 1) : null}
            noun={["cliente", "clientes"]}
          />
        </>
      )}
    </div>
  );
}
