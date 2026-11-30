import { Icon } from "./Icon";

export interface ReportLinkProps {
  /** Report Route Handler, e.g. "/api/relatorios/clientes". */
  href: string;
}

// `download`: the PDF is saved directly, so the address bar never changes.
// The report reads the list's current search/filters from the server-side
// navigation state, so no parameters go in the link.
export function ReportLink({ href }: ReportLinkProps) {
  return (
    <a
      href={href}
      download
      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-4 py-3 font-display text-sm text-ink ring-1 ring-gray-200 transition-colors hover:ring-brand"
    >
      <Icon d="M6 3h5l4 4v10H6V3Zm5 0v4h4M8 11h5M8 14h5" className="size-4 text-brand" />
      Gerar PDF
      <span className="sr-only">(baixa o relatório com a busca e os filtros atuais)</span>
    </a>
  );
}
