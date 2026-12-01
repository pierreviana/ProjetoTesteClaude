import { DataTable } from "@/components/ui/DataTable";
import type { SortState } from "@/lib/sorting";
import { NavButton } from "@/components/ui/NavButton";
import type { ProductListItem } from "@/lib/products/repository";
import { formatPrice } from "@/lib/products/price";
import { PRODUCT_UNIT_SHORT } from "@/lib/products/units";
import { goToScreenAction } from "../../_actions/navigation";
import { DeleteProductButton } from "./DeleteProductButton";
import { ProductThumbnail } from "./ProductThumbnail";

export interface ProductTableProps {
  products: ProductListItem[];
  /** Current sort and the bound Server Action that changes it (server-side, paginated). */
  sort?: SortState;
  sortAction?: (field: string) => Promise<void>;
}

export function ProductTable({ products, sort, sortAction }: ProductTableProps) {
  return (
    <DataTable
      tableId="produtos"
      sort={sort}
      sortAction={sortAction}
      caption="Produtos"
      columns={[
        { header: "Imagem", srOnly: true },
        { header: "Nome", sortKey: "nome" },
        { header: "Código", hideOnMobile: true, sortKey: "codigo" },
        { header: "Descrição", hideOnMobile: true, sortKey: "descricao" },
        { header: "Unidade", hideOnMobile: true, sortKey: "unidade" },
        { header: "Valor", align: "right", sortKey: "valor" },
        { header: "Ações", align: "right" },
      ]}
      rows={products.map((product) => ({
        key: product.id,
        cells: [
          <ProductThumbnail key="img" imageId={product.coverImageId} alt={product.name} size={40} />,
          <span key="name" className="font-display font-medium text-ink">{product.name}</span>,
          <span key="code" className="tabular-nums">{product.code ?? "—"}</span>,
          <span key="desc" className="line-clamp-1 max-w-xs">{product.description ?? "—"}</span>,
          PRODUCT_UNIT_SHORT[product.unit],
          <span key="price" className="whitespace-nowrap font-display font-medium tabular-nums text-ink">{formatPrice(product.price)}</span>,
          <div key="actions" className="flex items-center justify-end gap-4">
            <NavButton action={goToScreenAction.bind(null, "produtos-editar", product.id)} className="font-display text-sm text-brand hover:underline">
              Editar
            </NavButton>
            <DeleteProductButton id={product.id} name={product.name} />
          </div>,
        ],
      }))}
    />
  );
}
