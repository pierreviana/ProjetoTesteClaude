# Productivity — Next.js / App Router

Tools and workflows that speed up work in this specific stack — not a
generic list, this is what actually makes a difference in Next.js/
Turbopack.

## Day-to-day tools

- **Turbopack in watch mode** is already the default for `next dev` — no
  extra config needed for fast hot reload. If a build suddenly feels
  slow, it's a sign a dependency with legacy webpack config is being
  pulled in, not Turbopack itself.
- **Next.js DevTools** (built-in panel in `next dev`) shows the Server/
  Client Component tree, cache hits/misses, and an error overlay
  pointing to the actual source, not the bundle.
- **Vercel CLI** (`vercel dev`, `vercel env pull`) — if the project
  deploys on Vercel, pulling production/preview env vars into the local
  environment with `vercel env pull` avoids the classic "works in
  preview but not locally" problem from a mismatched env var.
- **React DevTools Profiler** — before optimizing anything, measure with
  the profiler. Assuming "this must be slow" without measuring is the
  most common cause of an optimization that doesn't fix the real
  problem.

## Commands that save time

```
# See bundle size per route after build
next build

# Run only the tests related to what changed (Vitest)
npx vitest related --changed

# Open the Next.js DevTools cache overlay (Cache Components)
# (appears automatically in next dev, bottom corner)
```

## Recommended workflow for a Server Action change

1. Write the Server Action in isolation, with Zod validation at the top
2. Test it directly (Vitest) without needing to render UI — a Server
   Action is just an async function, test it like one
3. Only then wire it up to the form/component that calls it

This avoids the slow cycle of "change code → click in the browser →
wait → see if it worked" for every small logic tweak.

Not defined yet: no GitHub CLI workflow, custom `package.json` scripts
or Linear/Jira integration. Tooling: Claude Code only.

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

