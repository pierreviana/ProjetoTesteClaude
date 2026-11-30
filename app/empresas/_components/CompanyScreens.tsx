import { buttonClassName } from "@/components/ui/Button";
import { NavButton } from "@/components/ui/NavButton";
import { NotFoundPanel } from "@/components/ui/NotFoundPanel";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireGlobalSession } from "@/lib/auth/company";
import { formatCep, formatCnpj } from "@/lib/companies/cnpj";
import type { ListState } from "@/lib/navigation/state";
import { goToScreenAction } from "../../_actions/navigation";
import { createCompanyAction, updateCompanyAction } from "../actions";
import { getCompanyCached } from "../data";
import { CompanyForm } from "./CompanyForm";
import { CompanyList } from "./CompanyList";

// Global-only screens rendered by the single page ("/").

export interface CompanyListScreenProps {
  list: ListState;
}

export function CompanyListScreen({ list }: CompanyListScreenProps) {
  return (
    <>
      <PageHeader
        title="Empresas"
        action={
          <NavButton action={goToScreenAction.bind(null, "empresas-novo")} className={buttonClassName("primary")}>
            + Nova empresa
          </NavButton>
        }
      />
      <CompanyList list={list} />
    </>
  );
}

export async function CompanyNewScreen() {
  await requireGlobalSession();
  return (
    <>
      <PageHeader title="Nova empresa" />
      <CompanyForm action={createCompanyAction} submitLabel="Cadastrar" />
    </>
  );
}

export interface CompanyEditScreenProps {
  id: string;
}

export async function CompanyEditScreen({ id }: CompanyEditScreenProps) {
  await requireGlobalSession();
  const company = await getCompanyCached(id);
  if (!company) {
    return (
      <NotFoundPanel
        title="Empresa não encontrada"
        action={
          <NavButton action={goToScreenAction.bind(null, "empresas")} className={buttonClassName("secondary")}>
            Voltar para a lista
          </NavButton>
        }
      />
    );
  }
  return (
    <>
      <PageHeader title="Editar empresa" />
      <CompanyForm
        action={updateCompanyAction.bind(null, company.id)}
        submitLabel="Salvar alterações"
        defaultValues={{
          cnpj: formatCnpj(company.cnpj),
          legalName: company.legalName,
          tradeName: company.tradeName ?? "",
          cep: formatCep(company.cep),
          street: company.street,
          number: company.number,
          complement: company.complement ?? "",
          district: company.district,
          city: company.city,
          state: company.state,
          active: company.active,
        }}
      />
    </>
  );
}
