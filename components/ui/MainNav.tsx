import type { ReactNode } from "react";

export interface MainNavProps {
  /** Brand (usually a NavButton to the home screen), streamed in by the layout. */
  brand: ReactNode;
  /** Session-dependent account area (right side), streamed in by the layout. */
  account?: ReactNode;
  /** Session-dependent section links, streamed in by the layout. */
  tabs?: ReactNode;
}

export function MainNav({ brand, account, tabs }: MainNavProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-gray-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
        {brand}
        <div className="order-last w-full sm:order-none sm:w-auto">{tabs}</div>
        <div className="ml-auto">{account}</div>
      </div>
    </header>
  );
}
