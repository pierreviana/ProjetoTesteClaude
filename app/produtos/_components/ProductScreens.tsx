import { buttonClassName } from "@/components/ui/Button";
import { requireCompanyContext } from "@/lib/auth/company";
import { NavButton } from "@/components/ui/NavButton";
import { NotFoundPanel } from "@/components/ui/NotFoundPanel";
import { PageHeader } from "@/components/ui/PageHeader";
import type { ListState } from "@/lib/navigation/state";
import { IMAGE_SLOTS } from "@/lib/products/images";
import { priceToInput } from "@/lib/products/price";
import { goToScreenAction } from "../../_actions/navigation";
import { createProductAction, updateProductAction } from "../actions";
import { getProductCached } from "../data";
import { ProductForm } from "./ProductForm";
import { ProductList } from "./ProductList";

// Screens rendered by the single page ("/"); the caller already ran requireSession().

export interface ProductListScreenProps {
  list: ListState;
}

export function ProductListScreen({ list }: ProductListScreenProps) {
  return (
    <>
      <PageHeader
        title="Produtos"
        action={
          <NavButton action={goToScreenAction.bind(null, "produtos-novo")} className={buttonClassName("primary")}>
            + Novo produto
          </NavButton>
        }
      />
      <ProductList list={list} />
    </>
  );
}

export function ProductNewScreen() {
  return (
    <>
      <PageHeader title="Novo produto" />
      <ProductForm action={createProductAction} submitLabel="Cadastrar" />
    </>
  );
}

export interface ProductEditScreenProps {
  id: string;
}

export async function ProductEditScreen({ id }: ProductEditScreenProps) {
  const { company } = await requireCompanyContext();
  const product = await getProductCached(company.id, id);
  if (!product) {
    return (
      <NotFoundPanel
        title="Produto não encontrado"
        action={
          <NavButton action={goToScreenAction.bind(null, "produtos")} className={buttonClassName("secondary")}>
            Voltar para a lista
          </NavButton>
        }
      />
    );
  }
  const existingImages = Array.from(
    { length: IMAGE_SLOTS },
    (_, position) => product.images.find((image) => image.position === position)?.id ?? null,
  );
  return (
    <>
      <PageHeader title="Editar produto" />
      <ProductForm
        action={updateProductAction.bind(null, product.id)}
        submitLabel="Salvar alterações"
        existingImages={existingImages}
        defaultValues={{
          name: product.name,
          code: product.code ?? "",
          description: product.description ?? "",
          price: priceToInput(product.price),
          unit: product.unit,
        }}
      />
    </>
  );
}
