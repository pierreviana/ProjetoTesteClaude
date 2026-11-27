import type { Metadata } from "next";
import { createUserAction } from "../actions";
import { UserForm } from "../_components/UserForm";

export const metadata: Metadata = { title: "Novo usuário" };

export default function NewUserPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold text-zinc-900">Novo usuário</h1>
      <UserForm action={createUserAction} submitLabel="Cadastrar" />
    </main>
  );
}
