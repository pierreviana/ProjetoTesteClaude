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

No payments. **Multi-company since 2026-11-30 — see below.** Customer
records hold only basic registration fields. If fields like documents or payment data are
ever added, stop and define rules here before implementing.

## Multi-company isolation (added 2026-11-30)

The main risk is one company seeing another company's data (IDOR / cache
mix-ups). Rules:

- **Active company is resolved on the server only** (`lib/auth/company.ts`):
  company user → `users.companyId`; global user → `sessions.activeCompanyId`
  (chosen after login, stored in the database session, not in a cookie the
  client controls). No action, route or read accepts a company id from the
  browser except the global user's "choose company" action, which checks the
  role first.
- **Every repository function takes `companyId` and puts it in the WHERE** —
  including get/update/delete by id (`updateMany`/`deleteMany` with
  `{ id, companyId }`), so an id from another company behaves as "not found".
- **Cached reads take `companyId` as an argument** (part of the cache key):
  two companies never share a cache entry. Session/role reads are never cached.
- Product images and PDF reports check the image's/list's company against the
  active company.
- Company users cannot see, create, edit or promote global users; only global
  users manage companies. Role/company changes are validated on the server
  (hidden form fields are not trusted).
- A company user of an inactive company is treated as logged out (session
  check), and cannot log in.
- CNPJ is company (public) data, not personal data: shown formatted in full.

## CPF (added 2026-11-30, rules agreed with the developer)

- CPF exists **only on sales** (`sales.cpf`, optional), never on customers.
- Server-side validation of the check digits; stored as 11 digits only.
- **Masked everywhere except the open sale being edited** (`***.456.789-**`):
  never in logs, error messages, PDFs or list screens in full.
- No search/filter by CPF (it is not an identifier in this system).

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
- **Layers:** the single page (`/`) shows the login screen without a valid
  session; the real check (`requireSession()` / `getCurrentSession()` in
  `lib/auth`) runs next to the data: in every Server Action (navigation
  included), in every component that reads data, and in every Route Handler.
  `proxy.ts` no longer does auth — it only funnels every page path to `/`.
- **Caching:** session/user lookups are never put in `"use cache"`
  (cross-user leak — gotcha #3); they are memoized per request with React
  `cache()`. Customer/product/user lists stay in `"use cache"` because every
  authenticated user is allowed to see all of them (no per-user scoping); the
  auth check runs *before* reading the cached data.
- **No open redirect:** with the single URL, login always lands on `/` (home
  screen); there is no client-supplied redirect target anymore.
- **Navigation cookie (`nav`):** httpOnly, not secret, but treated as untrusted
  input — decoded with Zod, invalid values fall back to defaults, and record
  ids in it only select *which* record to show (auth still applies).
- **Login throttling (added 2026-11-30):** 3 failed attempts lock new
  attempts for 10 s, counted per e-mail and per client IP in Postgres
  (`login_throttles`, shared across serverless instances). Keys are stored as
  SHA-256 hashes (no raw e-mails/IPs in that table). The IP comes from
  `x-forwarded-for` (first hop) — trustworthy only behind a proxy that sets it
  (Vercel does); a direct client can spoof it, which the per-e-mail key covers.
  10 s is a UX speed bump, not strong brute-force protection: revisit (longer,
  progressive lockout) before any public deployment.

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

