import Link from "next/link";
import { Pagination } from "@/components/ui/Pagination";
import { SearchForm } from "@/components/ui/SearchForm";
import { requireSession } from "@/lib/auth/current-user";
import { getUsersPageCached } from "../data";
import { UserTable } from "./UserTable";

export interface UserListProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export async function UserList({ searchParams }: UserListProps) {
  const session = await requireSession(); // auth before reading (cached) data
  const params = await searchParams;
  const query = first(params.q).trim().slice(0, 120);
  const requestedPage = Number.parseInt(first(params.page), 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const result = await getUsersPageCached(query, page);

  return (
    <div className="flex flex-col gap-4">
      <SearchForm action="/usuarios" label="Buscar por nome ou e-mail" query={query} />

      {result.total === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center text-zinc-600">
          <p>Nenhum usuário encontrado para &ldquo;{query}&rdquo;.</p>
        </div>
      ) : result.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center text-zinc-600">
          <p>Esta página não existe.</p>
          <Link href={query ? `/usuarios?q=${encodeURIComponent(query)}` : "/usuarios"} className="mt-2 inline-block underline">
            Voltar para a primeira página
          </Link>
        </div>
      ) : (
        <>
          <UserTable users={result.items} currentUserId={session.user.id} />
          <Pagination
            basePath="/usuarios"
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            query={query}
            noun={["usuário", "usuários"]}
          />
        </>
      )}
      <p className="text-xs text-zinc-500">
        Não há perfis de acesso: todo usuário ativo pode gerenciar clientes, produtos e usuários.
      </p>
    </div>
  );
}
