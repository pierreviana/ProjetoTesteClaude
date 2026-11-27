import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/ListSkeleton";
import { ProductList } from "./_components/ProductList";

export const metadata: Metadata = { title: "Produtos" };

// Server Component: static header; the list (depends on searchParams) streams in.
export default function ProductsPage({ searchParams }: PageProps<"/produtos">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-zinc-900">Produtos</h1>
        <Link href="/produtos/novo" className={buttonClassName("primary")}>
          Novo produto
        </Link>
      </header>
      <Suspense fallback={<ListSkeleton label="Carregando produtos" />}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
