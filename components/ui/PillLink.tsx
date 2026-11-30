import { NavButton } from "./NavButton";

export interface PillLinkProps {
  /** Bound navigation Server Action. */
  action: () => Promise<void>;
  children: string;
}

/** White pill button with a chevron ("Pedir agora ›" style) that navigates. */
export function PillLink({ action, children }: PillLinkProps) {
  return (
    <NavButton
      action={action}
      className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 font-display text-sm text-ink ring-1 ring-gray-200 transition-colors hover:bg-gray-50"
    >
      {children}
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
        <path d="m8 5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </NavButton>
  );
}
