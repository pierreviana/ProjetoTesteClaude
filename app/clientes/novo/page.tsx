import type { Metadata } from "next";
import { createCustomerAction } from "../actions";
import { CustomerForm } from "../_components/CustomerForm";

export const metadata: Metadata = { title: "Novo cliente" };

export default function NewCustomerPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold text-zinc-900">Novo cliente</h1>
      <CustomerForm action={createCustomerAction} submitLabel="Cadastrar" />
    </main>
  );
}
