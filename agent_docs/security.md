# Security Practices — Next.js / App Router

Real, current risks for this stack (validated against official Next.js
2026 advisories, not a generic checklist). Adapt/expand as the project
grows.

## App Router-specific risks

- **Cache poisoning in React Server Components.** RSC responses can be
  cached incorrectly and served to the wrong user if the cache key
  doesn't correctly account for session headers/cookies. Never mark an
  authenticated route as `force-static` or with a long `revalidate`
  without confirming the cache doesn't mix data between users.
- **Middleware/Proxy bypass via dynamic route parameters or
  segment-prefetch routes.** Auth/authorization rules placed only in
  middleware can be bypassed by unforeseen path variations. Treat
  middleware as one layer of defense, not the only one — re-validate
  authorization inside the Route Handler/Server Action too.
- **XSS via misconfigured CSP nonces or `beforeInteractive` scripts with
  untrusted input.** If the project uses CSP with a nonce, confirm the
  nonce is generated per-request (not reused) and never interpolate
  user data into scripts loaded with `beforeInteractive`.
- **SSRF in routes that do WebSocket upgrades or server-side fetches
  based on user input** (proxies, webhooks, integrations). Always
  validate/allowlist the destination before the server opens an
  outbound connection based on client-supplied data.

## General practices that still apply

- Never expose an environment variable without the `NEXT_PUBLIC_` prefix
  to the client — any variable without that prefix must stay exclusively
  in Server Components/Route Handlers.
- Server Actions are public endpoints: validate input and check
  authorization inside the action, exactly as you would for an API
  route.
- Keep Next.js updated within the 16.x major — the most recent security
  fixes (cache poisoning, middleware bypass, image optimization API DoS)
  ship via patch release, not just majors.

No payments or multi-tenancy. Customer records hold only basic
registration fields. If fields like CPF, documents or payment data are
ever added, stop and define rules here before implementing.

## Authentication (added 2026-11-27)

Decisions made by Claude at the developer's request ("no confirmation");
revisit before any real deployment.

- **Password hashing:** Node's built-in `crypto.scrypt` (memory-hard, no
  native dependency), parameters N=2^17, r=8, p=1, 16-byte random salt,
  64-byte key — OWASP Password Storage Cheat Sheet minimum. Stored as
  `scrypt$N$r$p$salt$hash` so parameters can be raised later. Verification
  uses `timingSafeEqual`. Passwords are capped at 128 chars (hashing DoS).
- **Never** store, log, return or cache a plaintext password; Server Action
  error states must not echo the password back to the form.
- **Login errors are generic** ("E-mail ou senha inválidos") for unknown
  email, wrong password and inactive user alike, and an unknown email still
  runs a hash verification (no user enumeration by message or timing).
- **Sessions are database-backed:** a 32-byte random token goes in the
  cookie; only its SHA-256 is stored (`sessions.id`), so a database leak does
  not yield usable sessions. Fixed 7-day expiry; logout, user deletion,
  deactivation and password change revoke sessions server-side.
- **Cookie:** `httpOnly`, `sameSite=lax`, `secure` in production, `path=/`.
- **Layers:** `proxy.ts` only does an optimistic cookie-presence redirect
  (it can be bypassed — gotcha #5); the real check (`requireUser()` in
  `lib/auth`) runs next to the data: in every Server Action, in every
  component that reads data, and in the image Route Handler.
- **Caching:** session/user lookups are never put in `"use cache"`
  (cross-user leak — gotcha #3); they are memoized per request with React
  `cache()`. Customer/product/user lists stay in `"use cache"` because every
  authenticated user is allowed to see all of them (no per-user scoping); the
  auth check runs *before* reading the cached data.
- **Open redirect:** the post-login `next` parameter must be a same-site
  path (starts with `/`, not `//` or `/\`).
- **Known gap — no login rate limiting / lockout yet** (needs shared storage
  on serverless, e.g. Redis). Required before any public deployment.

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

