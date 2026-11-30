import type { ReactNode } from "react";

export interface NavButtonProps {
  /** A bound Server Action that changes the screen (address bar stays "/"). */
  action: () => Promise<void>;
  className?: string;
  children: ReactNode;
  /** Accessible state for tabs/toggles. */
  current?: boolean;
  title?: string;
}

/**
 * Link-like button for single-URL navigation. A tiny form posting to a Server
 * Action: works without client JS and never shows a URL. `display: contents`
 * keeps the form out of the layout. Do not nest inside another <form>
 * (use ActionButton there).
 */
export function NavButton({ action, className, children, current, title }: NavButtonProps) {
  return (
    <form action={action} className="contents">
      <button type="submit" className={className} aria-current={current ? "page" : undefined} title={title}>
        {children}
      </button>
    </form>
  );
}
