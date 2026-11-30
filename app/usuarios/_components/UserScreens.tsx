import { buttonClassName } from "@/components/ui/Button";
import { isGlobal, requireCompanyContext, userScopeFor } from "@/lib/auth/company";
import { NavButton } from "@/components/ui/NavButton";
import { NotFoundPanel } from "@/components/ui/NotFoundPanel";
import { PageHeader } from "@/components/ui/PageHeader";
import type { ListState } from "@/lib/navigation/state";
import { goToScreenAction } from "../../_actions/navigation";
import { createUserAction, updateUserAction } from "../actions";
import { getCompanyOptionsCached, getUserCached } from "../data";
import { UserForm } from "./UserForm";
import { UserList } from "./UserList";

// Screens rendered by the single page ("/"); the caller already ran requireSession().

export interface UserListScreenProps {
  list: ListState;
}

export function UserListScreen({ list }: UserListScreenProps) {
  return (
    <>
      <PageHeader
        title="Usuários"
        action={
          <NavButton action={goToScreenAction.bind(null, "usuarios-novo")} className={buttonClassName("primary")}>
            + Novo usuário
          </NavButton>
        }
      />
      <UserList list={list} />
    </>
  );
}

export async function UserNewScreen() {
  const context = await requireCompanyContext();
  // Only global actors choose profile/company (default: the active company).
  const companies = isGlobal(context.session) ? await getCompanyOptionsCached() : undefined;
  return (
    <>
      <PageHeader title="Novo usuário" />
      <UserForm
        action={createUserAction}
        submitLabel="Cadastrar"
        companies={companies}
        defaultValues={{ name: "", email: "", active: true, role: "EMPRESA", companyId: context.company.id }}
      />
    </>
  );
}

export interface UserEditScreenProps {
  id: string;
  currentUserId: string;
}

export async function UserEditScreen({ id, currentUserId }: UserEditScreenProps) {
  const context = await requireCompanyContext();
  const user = await getUserCached(userScopeFor(context), id);
  if (!user) {
    return (
      <NotFoundPanel
        title="Usuário não encontrado"
        action={
          <NavButton action={goToScreenAction.bind(null, "usuarios")} className={buttonClassName("secondary")}>
            Voltar para a lista
          </NavButton>
        }
      />
    );
  }
  return (
    <>
      <PageHeader title="Editar usuário" />
      <UserForm
        action={updateUserAction.bind(null, user.id)}
        submitLabel="Salvar alterações"
        isEdit
        isSelf={user.id === currentUserId}
        companies={isGlobal(context.session) ? await getCompanyOptionsCached() : undefined}
        defaultValues={{ name: user.name, email: user.email, active: user.active, role: user.role, companyId: user.companyId ?? "" }}
      />
    </>
  );
}
