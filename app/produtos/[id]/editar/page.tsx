import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/current-user";
import { IMAGE_SLOTS } from "@/lib/products/images";
import { priceToInput } from "@/lib/products/price";
import { productIdSchema } from "@/lib/products/schema";
import { updateProductAction } from "../../actions";
import { getProductCached } from "../../data";
import { ProductForm } from "../../_components/ProductForm";

export const metadata: Metadata = { title: "Editar produto" };

export default async function EditProductPage({ params }: PageProps<"/produtos/[id]/editar">) {
  await requireSession(); // auth before reading (cached) data
  const { id } = await params;
  const parsedId = productIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const product = await getProductCached(parsedId.data);
  if (!product) notFound();

  const existingImages = Array.from(
    { length: IMAGE_SLOTS },
    (_, position) => product.images.find((image) => image.position === position)?.id ?? null,
  );

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold text-zinc-900">Editar produto</h1>
      <ProductForm
        action={updateProductAction.bind(null, product.id)}
        submitLabel="Salvar alterações"
        existingImages={existingImages}
        defaultValues={{
          name: product.name,
          description: product.description ?? "",
          price: priceToInput(product.price),
          unit: product.unit,
        }}
      />
    </main>
  );
}
