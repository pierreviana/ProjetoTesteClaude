"use client";

import { Button } from "@/components/ui/Button";

// error.tsx must be a Client Component (App Router convention).
export interface CustomersErrorProps {
  error: Error & { digest?: string };
  retry: () => void;
}

export default function CustomersError({ error, retry }: CustomersErrorProps) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col items-start gap-4 px-4 py-10">
      <h1 className="text-xl font-semibold text-zinc-900">Não foi possível carregar os clientes</h1>
      <p className="text-sm text-zinc-600">
        Tente novamente em instantes.
        {error.digest ? <span className="block text-xs text-zinc-400">Código: {error.digest}</span> : null}
      </p>
      <Button onClick={() => retry()}>Tentar novamente</Button>
    </main>
  );
}
