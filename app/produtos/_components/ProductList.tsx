import Link from "next/link";
import { requireSession } from "@/lib/auth/current-user";
import { buttonClassName } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { SearchForm } from "@/components/ui/SearchForm";
import { getProductsPageCached } from "../data";
import { ProductTable } from "./ProductTable";

export interface ProductListProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

// Reads searchParams (request-time data) inside a Suspense boundary; the data
// itself comes from the cached read in ../data.ts.
export async function ProductList({ searchParams }: ProductListProps) {
  await requireSession(); // auth before reading (cached) data
  const params = await searchParams;
  const query = first(params.q).trim().slice(0, 120);
  const requestedPage = Number.parseInt(first(params.page), 10);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const result = await getProductsPageCached(query, page);

  return (
    <div className="flex flex-col gap-4">
      <SearchForm action="/produtos" label="Buscar por nome" query={query} />

      {result.total === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
          {query ? (
            <p className="text-zinc-600">Nenhum produto encontrado para &ldquo;{query}&rdquo;.</p>
          ) : (
            <>
              <p className="text-zinc-600">Nenhum produto cadastrado ainda.</p>
              <Link href="/produtos/novo" className={buttonClassName("primary", "mt-4")}>
                Cadastrar o primeiro produto
              </Link>
            </>
          )}
        </div>
      ) : result.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-12 text-center text-zinc-600">
          <p>Esta página não existe.</p>
          <Link href={query ? `/produtos?q=${encodeURIComponent(query)}` : "/produtos"} className="mt-2 inline-block underline">
            Voltar para a primeira página
          </Link>
        </div>
      ) : (
        <>
          <ProductTable products={result.items} />
          <Pagination
            basePath="/produtos"
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            query={query}
            noun={["produto", "produtos"]}
          />
        </>
      )}
    </div>
  );
}
