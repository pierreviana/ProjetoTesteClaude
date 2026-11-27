---
paths:
  - "components/**/*.tsx"
  - "app/**/*.tsx"
---

# React Component Conventions (Next.js App Router)

- Server Component is the default. Only add `"use client"` when the
  component needs `useState`, `useEffect`, event handlers, or any
  browser-only API.
- One component per file, file name in PascalCase matching the exported
  component.
- Props typed with an `interface`, exported alongside in the same file
  (`export interface FooProps { ... }`).
- Pure UI components (no database/API calls) live in `components/ui/` —
  any component that fetches data lives near the route that uses it,
  inside `app/`.
- Data fetching happens in the Server Component (via a direct async
  function), never via `useEffect` + fetch on the client for data that
  already exists on the server at render time.
- Loading and error states use `loading.tsx` and `error.tsx` from the
  App Router instead of manual loading/error state inside the
  component, whenever the route allows it.

Component library and design system: not defined yet (plain Tailwind v4
for now). Ask before adding shadcn/ui, Radix or any UI dependency.
