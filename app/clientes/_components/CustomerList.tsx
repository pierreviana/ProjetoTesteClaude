import Link from "next/link";
import { requireSession } from "@/lib/auth/current-user";
import { buttonClassName } from "@/components/ui/Button";
import { getCustomersPageCached } from "../data";
import { Pagination } from "@/components/ui/Pagination";
import { SearchForm } from "@/components/ui/SearchForm";
import { CustomerTable } from "./CustomerTable";

export interface CustomerListProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

// Reads searchParams (request-time data), so it renders inside a Suspense
// boundary; the data itself comes from the cached read in ../data.ts.
export async function CustomerList({ searchParams }: CustomerListProps) {
  await requireSession(); // auth before reading (cached) data
  const params = await searchParams;
  const query = first(params.q).trim().slice(0, 120);
  const requestedPage = Number.parseInt(first(params.page), 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const result = await getCustomersPageCached(query, page);

  return (
    <div className="flex flex-col gap-4">
      <SearchForm action="/clientes" label="Buscar por nome ou e-mail" query={query} />

      {result.total === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
          {query ? (
            <p className="text-zinc-600">Nenhum cliente encontrado para &ldquo;{query}&rdquo;.</p>
          ) : (
            <>
              <p className="text-zinc-600">Nenhum cliente cadastrado ainda.</p>
              <Link href="/clientes/novo" className={buttonClassName("primary", "mt-4")}>
                Cadastrar o primeiro cliente
              </Link>
            </>
          )}
        </div>
      ) : result.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center text-zinc-600">
          <p>Esta página não existe.</p>
          <Link href={query ? `/clientes?q=${encodeURIComponent(query)}` : "/clientes"} className="mt-2 inline-block underline">
            Voltar para a primeira página
          </Link>
        </div>
      ) : (
        <>
          <CustomerTable customers={result.items} />
          <Pagination
            basePath="/clientes"
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            query={query}
            noun={["cliente", "clientes"]}
          />
        </>
      )}
    </div>
  );
}
