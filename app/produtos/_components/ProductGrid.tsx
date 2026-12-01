import { Chip } from "@/components/ui/Chip";
import { ItemCard } from "@/components/ui/ItemCard";
import { PillLink } from "@/components/ui/PillLink";
import type { ProductListItem } from "@/lib/products/repository";
import { formatPrice } from "@/lib/products/price";
import { PRODUCT_UNIT_LABELS } from "@/lib/products/units";
import { goToScreenAction } from "../../_actions/navigation";
import { DeleteProductButton } from "./DeleteProductButton";
import { ProductThumbnail } from "./ProductThumbnail";

export interface ProductGridProps {
  products: ProductListItem[];
}

export function ProductGrid({ products }: ProductGridProps) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {products.map((product) => (
        <li key={product.id} className="flex">
          <div className="flex w-full flex-col [&>article]:flex-1">
            <ItemCard
              title={product.name}
              description={product.description ?? undefined}
              media={<ProductThumbnail imageId={product.coverImageId} alt={product.name} size={88} />}
              details={[
                ...(product.code ? [{ label: "Código", value: <span className="tabular-nums">{product.code}</span> }] : []),
                {
                  label: `Por ${PRODUCT_UNIT_LABELS[product.unit].toLowerCase()}`,
                  value: <span className="tabular-nums">{formatPrice(product.price)}</span>,
                },
              ]}
              chips={<Chip tone="brand">{product.unit}</Chip>}
              actions={
                <>
                  <PillLink action={goToScreenAction.bind(null, "produtos-editar", product.id)}>Editar</PillLink>
                  <DeleteProductButton id={product.id} name={product.name} />
                </>
              }
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
