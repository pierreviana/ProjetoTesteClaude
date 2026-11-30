import { Chip } from "@/components/ui/Chip";
import { DataTable } from "@/components/ui/DataTable";
import type { SortState } from "@/lib/sorting";
import { NavButton } from "@/components/ui/NavButton";
import { formatCnpj } from "@/lib/companies/cnpj";
import type { CompanySummary } from "@/lib/companies/repository";
import { goToScreenAction } from "../../_actions/navigation";
import { DeleteCompanyButton } from "./DeleteCompanyButton";

export interface CompanyTableProps {
  companies: CompanySummary[];
  /** Current sort and the bound Server Action that changes it (server-side, paginated). */
  sort?: SortState;
  sortAction?: (field: string) => Promise<void>;
}

export function CompanyTable({ companies, sort, sortAction }: CompanyTableProps) {
  return (
    <DataTable
      tableId="empresas"
      sort={sort}
      sortAction={sortAction}
      caption="Empresas"
      columns={[
        { header: "Empresa", sortKey: "nome" },
        { header: "CNPJ", hideOnMobile: true, sortKey: "cnpj" },
        { header: "Cidade/UF", hideOnMobile: true, sortKey: "cidade" },
        { header: "Usuários", align: "right", hideOnMobile: true, sortKey: "usuarios" },
        { header: "Status", sortKey: "status" },
        { header: "Ações", align: "right" },
      ]}
      rows={companies.map((company) => {
        const name = company.tradeName ?? company.legalName;
        return {
          key: company.id,
          cells: [
            <span key="n" className="font-display font-medium text-ink">{name}</span>,
            <span key="c" className="whitespace-nowrap tabular-nums">{formatCnpj(company.cnpj)}</span>,
            `${company.city}/${company.state}`,
            company.userCount,
            company.active ? <Chip key="s" tone="success">Ativa</Chip> : <Chip key="s">Inativa</Chip>,
            <div key="a" className="flex items-center justify-end gap-4">
              <NavButton action={goToScreenAction.bind(null, "empresas-editar", company.id)} className="font-display text-sm text-brand hover:underline">
                Editar
              </NavButton>
              <DeleteCompanyButton id={company.id} name={name} />
            </div>,
          ],
        };
      })}
    />
  );
}
