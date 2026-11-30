import { Chip } from "@/components/ui/Chip";
import { Initials } from "@/components/ui/Initials";
import { ItemCard } from "@/components/ui/ItemCard";
import { PillLink } from "@/components/ui/PillLink";
import type { UserSummary } from "@/lib/users/repository";
import { formatLastLogin } from "@/lib/users/format";
import { goToScreenAction } from "../../_actions/navigation";
import { DeleteUserButton } from "./DeleteUserButton";

export interface UserGridProps {
  users: UserSummary[];
  /** Logged-in user: cannot delete themselves (business rule). */
  currentUserId: string;
}

export function UserGrid({ users, currentUserId }: UserGridProps) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {users.map((user) => {
        const isMe = user.id === currentUserId;
        return (
          <li key={user.id} className="flex">
            <div className="flex w-full flex-col [&>article]:flex-1">
              <ItemCard
                title={user.name}
                description={user.email}
                media={<Initials name={user.name} />}
                details={[{ label: "Último acesso", value: formatLastLogin(user.lastLoginAt) }]}
                chips={
                  <>
                    {user.active ? <Chip tone="success">Ativo</Chip> : <Chip>Inativo</Chip>}
                    {user.role === "GLOBAL" ? <Chip tone="brand">Global</Chip> : <Chip>{user.companyName ?? "Empresa"}</Chip>}
                    {isMe ? <Chip tone="brand">Você</Chip> : null}
                  </>
                }
                actions={
                  <>
                    <PillLink action={goToScreenAction.bind(null, "usuarios-editar", user.id)}>Editar</PillLink>
                    {isMe ? null : <DeleteUserButton id={user.id} name={user.name} />}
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
