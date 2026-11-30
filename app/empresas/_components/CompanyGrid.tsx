import { Chip } from "@/components/ui/Chip";
import { Initials } from "@/components/ui/Initials";
import { ItemCard } from "@/components/ui/ItemCard";
import { PillLink } from "@/components/ui/PillLink";
import { formatCnpj } from "@/lib/companies/cnpj";
import type { CompanySummary } from "@/lib/companies/repository";
import { goToScreenAction } from "../../_actions/navigation";
import { DeleteCompanyButton } from "./DeleteCompanyButton";

export interface CompanyGridProps {
  companies: CompanySummary[];
}

export function CompanyGrid({ companies }: CompanyGridProps) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {companies.map((company) => {
        const name = company.tradeName ?? company.legalName;
        return (
          <li key={company.id} className="flex">
            <div className="flex w-full flex-col [&>article]:flex-1">
              <ItemCard
                title={name}
                description={company.tradeName ? company.legalName : undefined}
                media={<Initials name={name} />}
                details={[
                  { label: "CNPJ", value: formatCnpj(company.cnpj) },
                  { label: "Cidade", value: `${company.city}/${company.state}` },
                  { label: "Usuários", value: company.userCount },
                ]}
                chips={company.active ? <Chip tone="success">Ativa</Chip> : <Chip>Inativa</Chip>}
                actions={
                  <>
                    <PillLink action={goToScreenAction.bind(null, "empresas-editar", company.id)}>Editar</PillLink>
                    <DeleteCompanyButton id={company.id} name={name} />
                  </>
                }
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
