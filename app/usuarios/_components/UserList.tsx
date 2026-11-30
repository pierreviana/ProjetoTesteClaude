import { FilterBar } from "@/components/ui/FilterBar";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { Pagination } from "@/components/ui/Pagination";
import { ReportLink } from "@/components/ui/ReportLink";
import { NavButton } from "@/components/ui/NavButton";
import { ViewToggle } from "@/components/ui/ViewToggle";
import { isGlobal, requireCompanyContext, userScopeFor } from "@/lib/auth/company";
import {
  applyListFiltersAction,
  clearListFiltersAction,
  setListPageAction,
  setListSortAction,
  setListViewAction,
} from "../../_actions/navigation";
import type { ListState } from "@/lib/navigation/state";
import { parseUserFilters, RECENT_LOGIN_DAYS, userFiltersToParams } from "@/lib/users/filters";
import { getUsersPageCached } from "../data";
import { UserGrid } from "./UserGrid";
import { UserTable } from "./UserTable";

export interface UserListProps {
  /** Search, filters, page and view from the server-side navigation state. */
  list: ListState;
}

const ENTITY = "usuarios";

export async function UserList({ list }: UserListProps) {
  const context = await requireCompanyContext(); // auth + active company before reading
  const { session } = context;
  const { q: query, page, view } = list;
  const filters = parseUserFilters(list.filters);
  const filterParams = userFiltersToParams(filters);
  const activeCount = Object.keys(filterParams).length;

  const result = await getUsersPageCached(userScopeFor(context), query, page, filters, list.sort);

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
          name="acesso"
          label="Último acesso"
          allLabel="Qualquer"
          value={filters.acesso}
          options={[
            { value: "recente", label: `Nos últimos ${RECENT_LOGIN_DAYS} dias` },
            { value: "nunca", label: "Nunca entrou" },
          ]}
        />
      </FilterBar>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <ReportLink href="/api/relatorios/usuarios" />
        <ViewToggle
          view={view}
          cardsAction={setListViewAction.bind(null, ENTITY, "cartoes")}
          tableAction={setListViewAction.bind(null, ENTITY, "tabela")}
        />
      </div>

      {result.total === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-14 text-center text-gray-500">
          <p>Nenhum usuário encontrado com essa busca e esses filtros.</p>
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
          {view === "tabela" ? (
            <UserTable
              users={result.items}
              currentUserId={session.user.id}
              sort={list.sort}
              sortAction={setListSortAction.bind(null, ENTITY)}
            />
          ) : (
            <UserGrid users={result.items} currentUserId={session.user.id} />
          )}
          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            previousAction={result.page > 1 ? setListPageAction.bind(null, ENTITY, result.page - 1) : null}
            nextAction={result.page < result.totalPages ? setListPageAction.bind(null, ENTITY, result.page + 1) : null}
            noun={["usuário", "usuários"]}
          />
        </>
      )}
      <p className="text-xs text-gray-400">
        {isGlobal(session)
          ? "Você vê os usuários da empresa selecionada e os administradores globais."
          : "Você vê e gerencia os usuários da sua empresa."}
      </p>
    </div>
  );
}
