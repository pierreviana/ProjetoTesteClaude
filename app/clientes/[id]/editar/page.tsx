import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/current-user";
import { formatPhone } from "@/lib/customers/format";
import { customerIdSchema } from "@/lib/customers/schema";
import { updateCustomerAction } from "../../actions";
import { getCustomerCached } from "../../data";
import { CustomerForm } from "../../_components/CustomerForm";

export const metadata: Metadata = { title: "Editar cliente" };

export default async function EditCustomerPage({ params }: PageProps<"/clientes/[id]/editar">) {
  await requireSession(); // auth before reading (cached) data
  const { id } = await params;
  const parsedId = customerIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const customer = await getCustomerCached(parsedId.data);
  if (!customer) notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-semibold text-zinc-900">Editar cliente</h1>
      <CustomerForm
        action={updateCustomerAction.bind(null, customer.id)}
        submitLabel="Salvar alterações"
        defaultValues={{
          name: customer.name,
          email: customer.email,
          phone: formatPhone(customer.phone),
          active: customer.active,
        }}
      />
    </main>
  );
}
