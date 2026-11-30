import { NavButton } from "./NavButton";

export interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  /** Bound Server Actions for the previous/next page (null when unavailable). */
  previousAction: (() => Promise<void>) | null;
  nextAction: (() => Promise<void>) | null;
  /** Singular/plural noun for the counter, e.g. ["cliente", "clientes"]. */
  noun: [string, string];
}

const buttonClass =
  "rounded-full bg-white px-4 py-1.5 font-display text-sm text-ink ring-1 ring-gray-200 hover:bg-gray-50";
const disabledClass = "rounded-full px-4 py-1.5 font-display text-sm text-gray-300 ring-1 ring-gray-100";

export function Pagination({ page, totalPages, total, previousAction, nextAction, noun }: PaginationProps) {
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-4 text-sm text-gray-500">
      <p>
        {total} {total === 1 ? noun[0] : noun[1]} · página {page} de {totalPages}
      </p>
      <div className="flex gap-2">
        {previousAction ? (
          <NavButton action={previousAction} className={buttonClass}>
            Anterior
          </NavButton>
        ) : (
          <span className={disabledClass} aria-disabled="true">Anterior</span>
        )}
        {nextAction ? (
          <NavButton action={nextAction} className={buttonClass}>
            Próxima
          </NavButton>
        ) : (
          <span className={disabledClass} aria-disabled="true">Próxima</span>
        )}
      </div>
    </nav>
  );
}
