"use client";

import { useEffect } from "react";

// Every time a screen opens, focus goes to its first editable field
// (business-rules.md → Focus on screen open). A field marked
// `data-autofocus` wins (e.g. the PDV product search). Renders nothing.
//
// Remount it per screen (key = screen + record id): the single URL never
// changes, so this is what "opening a screen" means. Parts of a screen may
// stream in later (Suspense), so it keeps looking for a short while.

export interface AutoFocusFirstFieldProps {
  /** Selector of the area to search (default: the page's <main>). */
  within?: string;
}

const EDITABLE = [
  "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=submit]):not([type=button]):not([disabled]):not([readonly])",
  "select:not([disabled])",
  "textarea:not([disabled]):not([readonly])",
].join(",");

const GIVE_UP_MS = 3000;

function findTarget(root: ParentNode): HTMLElement | null {
  const preferred = root.querySelector<HTMLElement>("[data-autofocus]");
  if (preferred) return preferred;
  for (const element of root.querySelectorAll<HTMLElement>(EDITABLE)) {
    // Skip fields that are not visible (hidden on mobile, collapsed, etc.).
    if (element.getClientRects().length > 0) return element;
  }
  return null;
}

export function AutoFocusFirstField({ within = "main" }: AutoFocusFirstFieldProps) {
  useEffect(() => {
    const root = document.querySelector(within) ?? document.body;
    // Don't steal focus from something the user (or a screen) already focused.
    const alreadyInside = () => document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement);

    const tryFocus = (): boolean => {
      if (alreadyInside()) return true;
      const target = findTarget(root);
      if (!target) return false;
      target.focus({ preventScroll: true });
      if (target instanceof HTMLInputElement && target.type !== "date") target.select();
      return true;
    };

    if (tryFocus()) return;
    const observer = new MutationObserver(() => {
      if (tryFocus()) observer.disconnect();
    });
    observer.observe(root, { childList: true, subtree: true });
    const timer = window.setTimeout(() => observer.disconnect(), GIVE_UP_MS);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [within]);

  return null;
}
