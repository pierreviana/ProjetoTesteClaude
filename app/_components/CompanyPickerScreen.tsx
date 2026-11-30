import { NavButton } from "@/components/ui/NavButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClassName } from "@/components/ui/Button";
import { requireGlobalSession } from "@/lib/auth/company";
import { COMPANY_CHOICES_LIMIT } from "@/lib/companies/repository";
import { goToScreenAction } from "../_actions/navigation";
import { getCompanyChoicesCached } from "../empresas/data";
import { CompanyPicker } from "./CompanyPicker";

export interface CompanyPickerScreenProps {
  currentCompanyId: string | null;
}

// GLOBAL users: choose which company's data to work with (after login, or
// "Trocar empresa" in the header).
export async function CompanyPickerScreen({ currentCompanyId }: CompanyPickerScreenProps) {
  await requireGlobalSession();
  const companies = await getCompanyChoicesCached();

  return (
    <>
      <PageHeader
        title="Escolha a empresa"
        subtitle="Como administrador global, você vê os dados de qualquer empresa. Todos os cadastros, vendas e relatórios mostrarão a empresa escolhida."
        action={
          <NavButton action={goToScreenAction.bind(null, "empresas")} className={buttonClassName("secondary")}>
            Gerenciar empresas
          </NavButton>
        }
      />
      {companies.length === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-14 text-center">
          <p className="text-gray-500">Nenhuma empresa cadastrada ainda.</p>
          <NavButton action={goToScreenAction.bind(null, "empresas-novo")} className={buttonClassName("primary", "mt-4")}>
            Cadastrar a primeira empresa
          </NavButton>
        </div>
      ) : (
        <CompanyPicker
          companies={companies}
          currentCompanyId={currentCompanyId}
          truncated={companies.length >= COMPANY_CHOICES_LIMIT}
        />
      )}
    </>
  );
}
