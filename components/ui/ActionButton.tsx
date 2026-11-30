"use client";

import { useTransition, type ReactNode } from "react";

export interface ActionButtonProps {
  /** A bound Server Action (e.g. navigation back to a list). */
  action: () => Promise<void>;
  className?: string;
  children: ReactNode;
}

/** Client variant of NavButton for places inside another <form> (no nested forms). */
export function ActionButton({ action, className, children }: ActionButtonProps) {
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" disabled={pending} className={className} onClick={() => startTransition(() => action())}>
      {children}
    </button>
  );
}
