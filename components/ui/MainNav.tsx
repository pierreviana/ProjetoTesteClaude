import type { ReactNode } from "react";
import Link from "next/link";

export interface MainNavProps {
  /** Session-dependent part (links + user menu), streamed in by the layout. */
  children?: ReactNode;
}

export function MainNav({ children }: MainNavProps) {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <nav aria-label="Principal" className="mx-auto flex w-full max-w-5xl items-center gap-6 px-4 py-3 text-sm">
        <Link href="/" className="font-semibold text-zinc-900">
          Projeto Teste
        </Link>
        {children}
      </nav>
    </header>
  );
}
