# Architecture — Next.js / App Router

Structural decisions worth documenting here, so any AI session
understands the "why" behind the folder organization, not just "where
things live" (already covered in CLAUDE.md).

## Dependency rule (the most important thing in this document)

```
components/  →  hooks/  →  lib/ (services)  →  external API / database
```

The arrow means "depends on," never the reverse. `lib/` never imports
from `components/`. This exists to keep business logic testable without
rendering React, and to prevent a UI change from forcing a change in
logic that shouldn't care how it's displayed.

## Structure: feature-based vs. standard App Router structure

Two valid approaches, pick one and stay consistent:

1. **Standard structure** (what this kit uses by default) — `app/` only
   has routes, `components/`, `lib/`, `hooks/` at the project root.
   Works well up to ~15-20 routes.
2. **Feature-based** (`app/features/[name]/{components,hooks,services}`)
   — each business feature (auth, orders, products) is self-contained,
   with its own components/hooks/services folder. Pays off starting at
   larger projects, larger teams, or when different features have
   different owning teams.

If the project grows and the standard structure starts to hurt
(`components/` and `lib/` become an "everything mixed together" pile),
migrating to feature-based is a valid reorganization — but it's a
conscious decision, not something to do mid-feature without discussion.

## Server Components vs Client Components: how to decide

Not "which is more modern" — it's an objective question: **does this
component need browser state (useState, useEffect, a click handler, a
browser API)?**
- No → Server Component (default, keep it that way)
- Yes → Client Component, but **as leaf-level as possible** — don't mark
  an entire parent component as client just because a button inside it
  needs `onClick`; extract the button as an isolated client component
  and keep the rest server.

## Data fetching: where the call happens

- Server Component fetches data directly (an `async` function in the
  component, or a call to a `lib/` function) — **don't create an
  internal Route Handler just for a Server Component to consume via
  fetch**, that's an unnecessary round trip the old pattern (Pages
  Router + API Routes) required and App Router doesn't.
- Route Handler (`app/api/.../route.ts`) exists for two real cases: an
  endpoint consumed by an external client (mobile app, third-party
  webhook), or a mutation triggered by a Client Component that can't
  use a Server Action directly.
- Server Action is the default for a mutation triggered by a form/UI
  inside Next.js itself — more direct than creating a Route Handler just
  for that.

## Market reference

This kit's structure was validated against current public boilerplates
for the Next.js 16 App Router (TypeScript + Turbopack) and against
Vercel's own official project-organization documentation — not an
invented convention, it's what real production projects already use.

No non-obvious architecture decisions yet — the project is a simple
CRUD following the default structure in CLAUDE.md.

## Single URL (decided by the developer on 2026-11-29)

The address bar always shows `/`. The developer chose this knowing the
trade-offs (browser Back leaves the app, no deep links, tabs share state).

- **One page:** `app/page.tsx` renders `CurrentScreen`, which shows the login
  screen without a session, otherwise the screen saved in the navigation state.
  There are no other page routes; `proxy.ts` sends any other path to `/`.
- **Navigation state:** an httpOnly cookie `nav` (`lib/navigation/state.ts` —
  pure, Zod-validated, tamper-tolerant; `lib/navigation/server.ts` — read/write).
  It holds the current screen (+ record id for edit screens) and, per list,
  search / filters / page / view, so lists remember where you were.
- **Moving around = Server Actions**, never links: `app/_actions/navigation.ts`
  (validated, session required). UI uses `NavButton` (a tiny form, works without
  JS) or `ActionButton` (client, for use inside another `<form>`).
- **Mutations** finish with `navigate(...)` (save state + `redirect("/")`)
  instead of redirecting to a path.
- **Reports** are plain `<a download>` links to `/api/relatorios/*`; the route
  reads the list's search/filters from the navigation state (no query string).
- Route Handlers under `/api` still exist (images, reports) — they are fetched
  by the browser, not navigated to, so they never show in the address bar.
- Hiding URLs is **not** a security control; auth checks stay where they were.

## Agent Operating Notes — Next.js 2026

### DO

- Research current Next.js, React, Node LTS, and Vercel behavior before asserting versions or migration steps.
- Run `npm run lint && npx tsc --noEmit && npm run build` before treating structural changes as done.
- Keep Server Components as the default and isolate Client Components to the smallest interactive leaf.
- Validate Server Action and Route Handler inputs with runtime schemas, not TypeScript types alone.
- Check cache behavior deliberately when data is user-specific, time-sensitive, or permission-sensitive.

### NEVER

- Never add `"use client"` at a layout/page level just to fix one interactive child.
- Never put secrets in `NEXT_PUBLIC_` variables or client components.
- Never create an internal Route Handler just so a Server Component can call it.
- Never claim a Next.js feature/version is current without checking official docs or release notes when internet is available.

### Real Commands

```bash
npm install
npm run dev
npm run lint && npx tsc --noEmit
npm run test
npm run build
```

### Failure Modes To Check

- User-specific data cached across sessions.
- Client bundle growth from misplaced client boundaries.
- Middleware auth bypass when handlers/actions do not re-check authorization.
- Turbopack build failures from webpack-only assumptions.

