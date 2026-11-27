# Engineering Standards — Next.js / App Router

Quality philosophy adapted to this stack. Principles that apply to any
project live in `agent_docs/engineering-standards.md` as a concept —
this is the version with a real technical decision for how to apply
that in Next.js.

## Testing strategy

- **Unit and integration tests:** Vitest — faster than Jest in Next.js/
  Turbopack projects because it shares the same transform engine, and
  config is simpler for native TypeScript/ESM.
- **End-to-end tests:** Playwright — what Vercel itself uses internally,
  with first-class support for testing Server Components, Server
  Actions, and streaming.
- **What to actually test, prioritized:**
  1. Server Actions and Route Handlers that touch data (mutation is
     where bugs are expensive — test the error paths, not just the
     happy path)
  2. Pure business logic in `lib/` (functions with no React dependency,
     cheaper and easier to test)
  3. Components with real conditional behavior (don't test a purely
     presentational component that just receives a prop and renders —
     that's visual review work, not automated testing)
- Don't chase 100% coverage. High coverage on a trivial component is
  wasted time; low coverage on a Server Action that processes payment
  is real risk.

## When performance work is worth it

- Measure before optimizing: React DevTools Profiler and the Turbopack
  build report (`next build` shows bundle size per route) are the
  starting point, not intuition.
- Real priority order, by what matters most to the user:
  1. Time until content appears (well-used Server Components already
     solve most of this for free)
  2. JS bundle size shipped to the client (every unnecessary
     `"use client"` increases this)
  3. Unnecessary re-renders in complex client-side components
- Cache Components (Next.js 16) made caching explicit — this is a real
  philosophy shift: don't assume something is cached, declare the
  intent in code. Reviewing this should be part of code review, not
  something measured after the fact.

## Code review culture

- A PR that mixes a Server-to-Client Component change with another
  functional change in the same diff is a warning sign — that boundary
  deserves an isolated review, because it changes where code runs and
  what's exposed to the client.
- Dependency rule: component depends on hook, hook depends on
  service/lib, service depends on external API — never the reverse. A
  PR that inverts this direction (e.g. a file in `lib/` importing
  something from `components/`) signals wrong coupling, not just style.

Not defined yet: no coverage target, performance SLA or formal review
process. Default: lint + typecheck + build must pass before a task is done.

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

