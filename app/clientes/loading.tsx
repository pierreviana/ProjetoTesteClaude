import { ListSkeleton } from "@/components/ui/ListSkeleton";

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <ListSkeleton label="Carregando clientes" />
    </main>
  );
}
