import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginPanel } from "./_components/LoginPanel";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-16">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-zinc-900">Entrar</h1>
        <p className="text-sm text-zinc-600">Use seu e-mail e senha de usuário.</p>
      </header>
      <div className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
        <Suspense fallback={<div className="h-56 animate-pulse rounded bg-zinc-100" aria-busy="true" />}>
          <LoginPanel searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
