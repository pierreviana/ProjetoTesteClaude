import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/Button";
import { CustomerList } from "./_components/CustomerList";
import { ListSkeleton } from "@/components/ui/ListSkeleton";

export const metadata: Metadata = { title: "Clientes" };

// Server Component. The header is static; only the list (which depends on
// searchParams) streams in behind Suspense.
export default function CustomersPage({ searchParams }: PageProps<"/clientes">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-zinc-900">Clientes</h1>
        <Link href="/clientes/novo" className={buttonClassName("primary")}>
          Novo cliente
        </Link>
      </header>
      <Suspense fallback={<ListSkeleton label="Carregando clientes" />}>
        <CustomerList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
