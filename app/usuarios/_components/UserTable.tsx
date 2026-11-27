import Link from "next/link";
import type { UserSummary } from "@/lib/users/repository";
import { formatLastLogin } from "@/lib/users/format";
import { DeleteUserButton } from "./DeleteUserButton";

export interface UserTableProps {
  users: UserSummary[];
  /** Logged-in user: cannot delete themselves (business rule). */
  currentUserId: string;
}

export function UserTable({ users, currentUserId }: UserTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
      <table className="min-w-full divide-y divide-zinc-200 text-sm">
        <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-600">
          <tr>
            <th scope="col" className="px-4 py-3">Nome</th>
            <th scope="col" className="px-4 py-3">E-mail</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3">Último acesso</th>
            <th scope="col" className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {users.map((user) => {
            const isMe = user.id === currentUserId;
            return (
              <tr key={user.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3 font-medium text-zinc-900">
                  {user.name}
                  {isMe ? <span className="ml-2 text-xs font-normal text-zinc-500">(você)</span> : null}
                </td>
                <td className="px-4 py-3 text-zinc-700">{user.email}</td>
                <td className="px-4 py-3">
                  {user.active ? (
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Ativo</span>
                  ) : (
                    <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700">Inativo</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-zinc-700">{formatLastLogin(user.lastLoginAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-start justify-end gap-4">
                    <Link
                      href={`/usuarios/${user.id}/editar`}
                      className="text-sm font-medium text-zinc-900 underline-offset-2 hover:underline"
                    >
                      Editar
                    </Link>
                    {isMe ? null : <DeleteUserButton id={user.id} name={user.name} />}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
