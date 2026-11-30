import type { ReactNode } from "react";
import { Icon } from "./Icon";

// Search + filters posted to a Server Action (single-URL navigation: the state
// is saved server-side, the address bar never changes). Back to page 1 on submit.

export interface FilterBarProps {
  /** Bound Server Action receiving the form (q + filter fields). */
  action: (formData: FormData) => Promise<void>;
  /** Bound Server Action that clears search and filters. */
  clearAction: () => Promise<void>;
  /** Omit for a filter bar without the text search (e.g. dashboards). */
  searchLabel?: string;
  query?: string;
  /** Number of active filters (search not included). */
  activeCount: number;
  /** Filter controls (FilterSelect / FilterInput). */
  children: ReactNode;
}

export function FilterBar({ action, clearAction, searchLabel, query = "", activeCount, children }: FilterBarProps) {
  const hasAny = activeCount > 0 || Boolean(query);
  return (
    <form action={action} role="search" className="flex flex-col gap-4 rounded-2xl bg-white p-4 ring-1 ring-gray-100 sm:p-5">

      {searchLabel ? (
      <div className="relative">
        <label htmlFor="q" className="sr-only">
          {searchLabel}
        </label>
        <Icon d="M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm5-1 3.5 3.5" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-gray-400" />
        <input
          id="q"
          name="q"
          type="search"
          placeholder={searchLabel}
          defaultValue={query}
          maxLength={120}
          className="block w-full rounded-full border-0 bg-gray-50 py-3 pl-12 pr-5 text-sm text-ink ring-1 ring-gray-200 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand"
        />
      </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
        <p className="text-sm text-gray-500" aria-live="polite">
          {activeCount > 0
            ? `${activeCount} ${activeCount === 1 ? "filtro ativo" : "filtros ativos"}`
            : "Nenhum filtro aplicado"}
        </p>
        <div className="flex items-center gap-2">
          {hasAny ? (
            // formAction: same form, different action (no nested forms).
            <button type="submit" formAction={clearAction} className="rounded-full px-4 py-2 font-display text-sm text-gray-600 hover:text-brand">
              Limpar
            </button>
          ) : null}
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2 font-display text-sm text-white transition-colors hover:bg-brand-hover"
          >
            <Icon d="M3 5h14M6 10h8M8.5 15h3" className="size-4" />
            Filtrar
          </button>
        </div>
      </div>
    </form>
  );
}
