import type { ReactNode } from "react";

export interface NotFoundPanelProps {
  title: string;
  /** Usually a NavButton back to the list. */
  action: ReactNode;
}

/** Replaces notFound() in the single-URL app (there is no route to 404). */
export function NotFoundPanel({ title, action }: NotFoundPanelProps) {
  return (
    <section className="flex flex-col items-start gap-4 rounded-3xl bg-brand-soft p-8">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <p className="text-gray-600">Ele pode ter sido excluído.</p>
      {action}
    </section>
  );
}
