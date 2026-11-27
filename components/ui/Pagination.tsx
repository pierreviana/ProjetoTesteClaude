import Link from "next/link";

export interface PaginationProps {
  /** List route, e.g. "/clientes". */
  basePath: string;
  page: number;
  totalPages: number;
  total: number;
  query: string;
  /** Singular/plural noun for the counter, e.g. ["cliente", "clientes"]. */
  noun: [string, string];
}

function pageHref(basePath: string, page: number, query: string): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}

const linkClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 hover:bg-zinc-100";
const disabledClass = "rounded-md border border-zinc-200 px-3 py-1.5 text-sm text-zinc-400";

export function Pagination({ basePath, page, totalPages, total, query, noun }: PaginationProps) {
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-4 text-sm text-zinc-600">
      <p>
        {total} {total === 1 ? noun[0] : noun[1]} · página {page} de {totalPages}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={pageHref(basePath, page - 1, query)} className={linkClass} rel="prev">
            Anterior
          </Link>
        ) : (
          <span className={disabledClass} aria-disabled="true">Anterior</span>
        )}
        {page < totalPages ? (
          <Link href={pageHref(basePath, page + 1, query)} className={linkClass} rel="next">
            Próxima
          </Link>
        ) : (
          <span className={disabledClass} aria-disabled="true">Próxima</span>
        )}
      </div>
    </nav>
  );
}
