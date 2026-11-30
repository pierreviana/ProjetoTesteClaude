"use client";

import { Button } from "@/components/ui/Button";

// error.tsx must be a Client Component (App Router convention).
export interface AppErrorProps {
  error: Error & { digest?: string };
  retry: () => void;
}

export default function AppError({ error, retry }: AppErrorProps) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col items-start gap-4 px-4 py-8">
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">Não foi possível concluir a operação</h1>
      <p className="text-sm text-gray-500">
        Tente novamente em instantes. Se estava enviando imagens, o total do envio pode ter passado do limite.
        {error.digest ? <span className="block text-xs text-gray-400">Código: {error.digest}</span> : null}
      </p>
      <Button onClick={() => retry()}>Tentar novamente</Button>
    </main>
  );
}
