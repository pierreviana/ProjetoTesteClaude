import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/current-user";
import { userIdSchema } from "@/lib/users/schema";
import { updateUserAction } from "../../actions";
import { getUserCached } from "../../data";
import { UserForm } from "../../_components/UserForm";

export const metadata: Metadata = { title: "Editar usuário" };

export default async function EditUserPage({ params }: PageProps<"/usuarios/[id]/editar">) {
  const session = await requireSession(); // auth before reading (cached) data
  const { id } = await params;
  const parsedId = userIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const user = await getUserCached(parsedId.data);
  if (!user) notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold text-zinc-900">Editar usuário</h1>
      <UserForm
        action={updateUserAction.bind(null, user.id)}
        submitLabel="Salvar alterações"
        isEdit
        isSelf={user.id === session.user.id}
        defaultValues={{ name: user.name, email: user.email, active: user.active }}
      />
    </main>
  );
}
