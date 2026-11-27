---
paths:
  - "app/api/**/*.ts"
  - "lib/**/*.ts"
---

# Route Handlers & Data Layer Conventions

- A Route Handler (`app/api/.../route.ts`) exists only for two cases: an
  external client (mobile app, webhook) needs to consume it, or a
  mutation comes from a Client Component that can't use a Server
  Action. If neither applies, data should be fetched directly in the
  Server Component via a `lib/` function, with no Route Handler in
  between.
- Every `lib/` function doing I/O (database, external API) is `async`
  with an explicit return type — never an implicit `any` on the return
  of a function other files will consume.
- Route Handler payload validation uses Zod at the top of the function,
  before any logic — returns 400 with a clear message on failure, never
  lets the error bubble up as a generic 500.
- `lib/` never imports from `components/` or `app/` — it's the
  innermost layer, and can only depend on external libraries and other
  functions within `lib/` itself.
- Route Handler response caching is explicit (`export const dynamic` or
  `fetch` config) — never assume default behavior without declaring the
  intent.

No custom error response convention yet. Until one is defined, return
`{ error: string }` with the appropriate HTTP status, and ask before
introducing a different shape.
