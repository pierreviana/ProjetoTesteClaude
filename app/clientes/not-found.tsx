import Link from "next/link";
import { buttonClassName } from "@/components/ui/Button";

export default function CustomerNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col items-start gap-4 px-4 py-10">
      <h1 className="text-xl font-semibold text-zinc-900">Cliente não encontrado</h1>
      <p className="text-sm text-zinc-600">Ele pode ter sido excluído ou o endereço está incorreto.</p>
      <Link href="/clientes" className={buttonClassName("secondary")}>
        Voltar para a lista
      </Link>
    </main>
  );
}
