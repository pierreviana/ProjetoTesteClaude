import type { ReactNode } from "react";

export interface ContainerProps {
  children: ReactNode;
}

/** Standard screen width: centered, max 6xl. (The PDV screen uses the full width.) */
export function Container({ children }: ContainerProps) {
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">{children}</div>;
}
