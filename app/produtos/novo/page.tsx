import type { Metadata } from "next";
import { createProductAction } from "../actions";
import { ProductForm } from "../_components/ProductForm";

export const metadata: Metadata = { title: "Novo produto" };

export default function NewProductPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold text-zinc-900">Novo produto</h1>
      <ProductForm action={createProductAction} submitLabel="Cadastrar" />
    </main>
  );
}
