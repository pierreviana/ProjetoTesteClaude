export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10" aria-busy="true" aria-label="Carregando usuário">
      <div className="flex max-w-xl animate-pulse flex-col gap-5">
        <div className="h-8 w-48 rounded bg-zinc-200" />
        <div className="h-10 rounded bg-zinc-200" />
        <div className="h-10 rounded bg-zinc-200" />
        <div className="h-10 rounded bg-zinc-200" />
      </div>
    </main>
  );
}
