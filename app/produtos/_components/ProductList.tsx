import { buttonClassName } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterInput } from "@/components/ui/FilterInput";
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
import type { ListState } from "@/lib/navigation/state";
import { parseProductFilters, productFiltersToParams } from "@/lib/products/filters";
import { PRODUCT_UNITS, PRODUCT_UNIT_LABELS } from "@/lib/products/units";
import { getProductsPageCached } from "../data";
import { ProductGrid } from "./ProductGrid";
import { ProductTable } from "./ProductTable";

export interface ProductListProps {
  /** Search, filters, page and view from the server-side navigation state. */
  list: ListState;
}

const ENTITY = "produtos";

// Rendered by the single page ("/"); list state from the navigation cookie.
export async function ProductList({ list }: ProductListProps) {
  const { company } = await requireCompanyContext(); // auth + active company before reading
  const { q: query, page, view } = list;
  const filters = parseProductFilters(list.filters);
  const filterParams = productFiltersToParams(filters);
  const activeCount = Object.keys(filterParams).length;

  const result = await getProductsPageCached(company.id, query, page, filters, list.sort);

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
          name="unidade"
          label="Unidade de medida"
          allLabel="Todas"
          value={filters.unidade}
          options={PRODUCT_UNITS.map((unit) => ({ value: unit, label: PRODUCT_UNIT_LABELS[unit] }))}
        />
        <FilterInput name="precoMin" label="Preço mínimo (R$)" inputMode="decimal" placeholder="0,00" defaultValue={filterParams.precoMin} />
        <FilterInput name="precoMax" label="Preço máximo (R$)" inputMode="decimal" placeholder="0,00" defaultValue={filterParams.precoMax} />
        <FilterSelect
          name="imagem"
          label="Imagem"
          value={filters.imagem}
          options={[
            { value: "com", label: "Com imagem" },
            { value: "sem", label: "Sem imagem" },
          ]}
        />
      </FilterBar>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <ReportLink href="/api/relatorios/produtos" />
        <ViewToggle
          view={view}
          cardsAction={setListViewAction.bind(null, ENTITY, "cartoes")}
          tableAction={setListViewAction.bind(null, ENTITY, "tabela")}
        />
      </div>

      {result.total === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-14 text-center">
          {query || activeCount ? (
            <p className="text-gray-500">Nenhum produto encontrado com essa busca e esses filtros.</p>
          ) : (
            <>
              <p className="text-gray-500">Nenhum produto cadastrado ainda.</p>
              <NavButton action={goToScreenAction.bind(null, "produtos-novo")} className={buttonClassName("primary", "mt-4")}>
                Cadastrar o primeiro produto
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
          {view === "tabela" ? <ProductTable products={result.items} sort={list.sort} sortAction={setListSortAction.bind(null, ENTITY)} /> : <ProductGrid products={result.items} />}
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            previousAction={result.page > 1 ? setListPageAction.bind(null, ENTITY, result.page - 1) : null}
            nextAction={result.page < result.totalPages ? setListPageAction.bind(null, ENTITY, result.page + 1) : null}
            noun={["produto", "produtos"]}
          />
        </>
      )}
    </div>
  );
}
