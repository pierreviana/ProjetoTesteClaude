import Link from "next/link";
import type { ProductListItem } from "@/lib/products/repository";
import { formatPrice } from "@/lib/products/price";
import { PRODUCT_UNIT_SHORT } from "@/lib/products/units";
import { DeleteProductButton } from "./DeleteProductButton";
import { ProductThumbnail } from "./ProductThumbnail";

export interface ProductTableProps {
  products: ProductListItem[];
}

export function ProductTable({ products }: ProductTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
      <table className="min-w-full divide-y divide-zinc-200 text-sm">
        <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-600">
          <tr>
            <th scope="col" className="px-4 py-3"><span className="sr-only">Imagem</span></th>
            <th scope="col" className="px-4 py-3">Nome</th>
            <th scope="col" className="px-4 py-3 text-right">Valor</th>
            <th scope="col" className="px-4 py-3">Unidade</th>
            <th scope="col" className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {products.map((product) => (
            <tr key={product.id} className="hover:bg-zinc-50">
              <td className="px-4 py-2">
                <ProductThumbnail imageId={product.coverImageId} alt={product.name} />
              </td>
              <td className="px-4 py-3 font-medium text-zinc-900">{product.name}</td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-zinc-700">
                {formatPrice(product.price)}
              </td>
              <td className="px-4 py-3 text-zinc-700">{PRODUCT_UNIT_SHORT[product.unit]}</td>
              <td className="px-4 py-3">
                <div className="flex items-start justify-end gap-4">
                  <Link
                    href={`/produtos/${product.id}/editar`}
                    className="text-sm font-medium text-zinc-900 underline-offset-2 hover:underline"
                  >
                    Editar
                  </Link>
                  <DeleteProductButton id={product.id} name={product.name} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
