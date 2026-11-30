import { buttonClassName } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { NavButton } from "@/components/ui/NavButton";
import { Pagination } from "@/components/ui/Pagination";
import { ReportLink } from "@/components/ui/ReportLink";
import { ViewToggle } from "@/components/ui/ViewToggle";
import { requireGlobalSession } from "@/lib/auth/company";
import { UFS } from "@/lib/companies/cnpj";
import { companyFiltersToParams, parseCompanyFilters } from "@/lib/companies/filters";
import type { ListState } from "@/lib/navigation/state";
import {
  applyListFiltersAction,
  clearListFiltersAction,
  goToScreenAction,
  setListPageAction,
  setListSortAction,
  setListViewAction,
} from "../../_actions/navigation";
import { getCompaniesPageCached } from "../data";
import { CompanyGrid } from "./CompanyGrid";
import { CompanyTable } from "./CompanyTable";

export interface CompanyListProps {
  list: ListState;
}

const ENTITY = "empresas";

export async function CompanyList({ list }: CompanyListProps) {
  await requireGlobalSession(); // global users only, before reading (cached) data
  const { q: query, page, view } = list;
  const filters = parseCompanyFilters(list.filters);
  const filterParams = companyFiltersToParams(filters);
  const activeCount = Object.keys(filterParams).length;
  const result = await getCompaniesPageCached(query, page, filters, list.sort);

  return (
    <div className="flex flex-col gap-5">
      <FilterBar
        action={applyListFiltersAction.bind(null, ENTITY)}
        clearAction={clearListFiltersAction.bind(null, ENTITY)}
        searchLabel="Buscar por nome, razão social, CNPJ ou cidade"
        query={query}
        activeCount={activeCount}
      >
        <FilterSelect
          name="status"
          label="Status"
          allLabel="Todas"
          value={filters.status}
          options={[
            { value: "ativas", label: "Ativas" },
            { value: "inativas", label: "Inativas" },
          ]}
        />
        <FilterSelect name="uf" label="UF" allLabel="Todas" value={filters.uf} options={UFS.map((uf) => ({ value: uf, label: uf }))} />
      </FilterBar>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <ReportLink href="/api/relatorios/empresas" />
        <ViewToggle
          view={view}
          cardsAction={setListViewAction.bind(null, ENTITY, "cartoes")}
          tableAction={setListViewAction.bind(null, ENTITY, "tabela")}
        />
      </div>

      {result.total === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-14 text-center">
          {query || activeCount ? (
            <p className="text-gray-500">Nenhuma empresa encontrada com essa busca e esses filtros.</p>
          ) : (
            <>
              <p className="text-gray-500">Nenhuma empresa cadastrada ainda.</p>
              <NavButton action={goToScreenAction.bind(null, "empresas-novo")} className={buttonClassName("primary", "mt-4")}>
                Cadastrar a primeira empresa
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
          {view === "tabela" ? <CompanyTable companies={result.items} sort={list.sort} sortAction={setListSortAction.bind(null, ENTITY)} /> : <CompanyGrid companies={result.items} />}
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            previousAction={result.page > 1 ? setListPageAction.bind(null, ENTITY, result.page - 1) : null}
            nextAction={result.page < result.totalPages ? setListPageAction.bind(null, ENTITY, result.page + 1) : null}
            noun={["empresa", "empresas"]}
          />
        </>
      )}
    </div>
  );
}
