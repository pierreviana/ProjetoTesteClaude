import { Chip } from "@/components/ui/Chip";
import { DataTable } from "@/components/ui/DataTable";
import type { SortState } from "@/lib/sorting";
import { NavButton } from "@/components/ui/NavButton";
import type { UserSummary } from "@/lib/users/repository";
import { formatLastLogin } from "@/lib/users/format";
import { goToScreenAction } from "../../_actions/navigation";
import { DeleteUserButton } from "./DeleteUserButton";

export interface UserTableProps {
  users: UserSummary[];
  /** Logged-in user: cannot delete themselves (business rule). */
  currentUserId: string;
  /** Current sort and the bound Server Action that changes it (server-side, paginated). */
  sort?: SortState;
  sortAction?: (field: string) => Promise<void>;
}

export function UserTable({ users, currentUserId, sort, sortAction }: UserTableProps) {
  return (
    <DataTable
      tableId="usuarios"
      sort={sort}
      sortAction={sortAction}
      caption="Usuários"
      columns={[
        { header: "Nome", sortKey: "nome" },
        { header: "E-mail", hideOnMobile: true, sortKey: "email" },
        { header: "Perfil", hideOnMobile: true, sortKey: "perfil" },
        { header: "Status", sortKey: "status" },
        { header: "Último acesso", hideOnMobile: true, sortKey: "acesso" },
        { header: "Ações", align: "right" },
      ]}
      rows={users.map((user) => {
        const isMe = user.id === currentUserId;
        return {
          key: user.id,
          cells: [
            <span key="name" className="font-display font-medium text-ink">
              {user.name}
              {isMe ? <span className="ml-2 text-xs font-normal text-gray-400">(você)</span> : null}
            </span>,
            user.email,
            user.role === "GLOBAL" ? <Chip key="role" tone="brand">Global</Chip> : (user.companyName ?? "—"),
            user.active ? <Chip key="status" tone="success">Ativo</Chip> : <Chip key="status">Inativo</Chip>,
            <span key="last" className="whitespace-nowrap">{formatLastLogin(user.lastLoginAt)}</span>,
            <div key="actions" className="flex items-center justify-end gap-4">
              <NavButton action={goToScreenAction.bind(null, "usuarios-editar", user.id)} className="font-display text-sm text-brand hover:underline">
              Editar
            </NavButton>
              {isMe ? null : <DeleteUserButton id={user.id} name={user.name} />}
            </div>,
          ],
        };
      })}
    />
  );
}
