import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/ListSkeleton";
import { UserList } from "./_components/UserList";

export const metadata: Metadata = { title: "Usuários" };

export default function UsersPage({ searchParams }: PageProps<"/usuarios">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-zinc-900">Usuários</h1>
        <Link href="/usuarios/novo" className={buttonClassName("primary")}>
          Novo usuário
        </Link>
      </header>
      <Suspense fallback={<ListSkeleton label="Carregando usuários" />}>
        <UserList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
