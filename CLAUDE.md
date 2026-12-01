# Project Context

**Projeto Teste**

Multi-company customer, product, sales and user CRUDs with login. Its
purpose is to test the development environment and the workflow of
building with Claude Code — it is a sandbox, not a production product.

# Stack

- **Framework:** Next.js 16.4 (App Router, Turbopack as default bundler, Cache Components enabled)
- **Runtime:** Node.js 26 LTS (Node 24 is Maintenance LTS — still works, but target 26)
- **Language:** TypeScript 6.0 (strict mode). TypeScript 7.0 ships no compiler API, which typescript-eslint (<6.1) and the Next.js build type-check need — revisit with 7.1 (verified 2026-12-01).
- **Styling:** Tailwind CSS v4
- **ORM/Database:** Prisma 7.x (latest stable — 8.x is still a release candidate) + PostgreSQL
- **Deploy:** Vercel
- **React:** 19.3 (Server Components by default; Client Components only when you need browser interactivity/state)

_Versions verified against npm and official release notes on 2026-11-26._

# Commands

```
# Install
npm install

# Run dev (Turbopack is already the default in next dev)
npm run dev

# Test
npm run test

# Lint + typecheck
npm run lint && npx tsc --noEmit

# Build
npm run build
```

# File Structure

```
app/                  # App Router — routes, layouts, route handlers
  (routes)/           # Route groups that don't affect the URL
  api/                 # Route Handlers (replace Pages Router API Routes)
  layout.tsx           # Root layout
components/           # Reusable React components
  ui/                  # Pure UI components (no business logic)
lib/                   # Utility functions, clients (Prisma, etc.)
prisma/                # schema.prisma + migrations
public/                # Static assets
# No project-specific folders yet — follow the structure above.
```

# Workflow Rules

- Components are Server Components by default. Only add `"use client"` when the component genuinely needs state, effects, or browser APIs — not out of habit.
- All data mutation goes through Server Actions or Route Handlers, never a direct client-side fetch for logic that should live on the server.
- Cache is explicit with Cache Components (`cacheComponents: true` in `next.config`, recommended for all apps since 16.4 and the default in Next.js 17) — don't assume a response is cached; declare the caching intent in code (`"use cache"`).
- Run lint + typecheck before considering any task done.
- Turbopack build errors usually point to legacy webpack config — if you hit a strange bundler error, check first whether it's a dependency with custom webpack config.

# Deeper Context (read when relevant)

- Business rules and domain logic: @agent_docs/business-rules.md
- Security practices for this project: @agent_docs/security.md
- Testing strategy, code review culture, performance philosophy: @agent_docs/engineering-standards.md
- Architecture decisions (dependency direction, Server/Client boundary, feature structure): @agent_docs/architecture.md
- Tooling and workflows specific to this stack: @agent_docs/productivity.md
- Common stack pitfalls and 2026 gotchas: @agent_docs/gotchas.md
- Path-scoped conventions (components, API routes/data layer): see `.claude/rules/`

# Keeping This File Current

This is a living system, not a one-time setup artifact. If you encounter
something during real work that should be a permanent rule — a business
rule, a security constraint, an architectural decision, a mistake worth
never repeating — don't just apply it silently. Ask whether it should be
added, and add it to the right file above (not dumped into this one).

# Response Language

Always respond in Brazilian Portuguese, regardless of the language used in the prompt.

# Deploy

Vercel. Account/project, custom domain and environment strategy
(preview/staging/production) are not defined yet — ask before assuming any.
Platform limits already reflected in the code (4.5 MB request body, Node
26.x, pooled vs direct DB URL, PDFKit files): @agent_docs/deploy.md

# Critical Business Rules

- `Customer.email` is unique (stored lowercase); duplicates return the field
  error "Já existe um cliente com este e-mail" via handling Prisma `P2002`,
  not only a pre-check.
- Customer deletion is a hard delete and always requires UI confirmation.
- No CPF/identity documents on Customer. CPF only on a sale (optional,
  check-digit validated, masked outside the open sale — security.md).
- Sales: one open sale per operator; item price/unit/name are snapshots from
  the database (never from the browser); finalized/cancelled sales are
  read-only; users with sales cannot be deleted.
- Registry text fields are stored in UPPERCASE (Zod + DB CHECK); e-mails stay
  lowercase and passwords as typed. Required fields are marked with `*`.
- Checkout: one or more payments per sale (payment methods registry, per
  company); only cash may exceed the amount due — the excess is the change.

- `Product.price` is `Decimal(12,2)` (never float), > 0. Up to 3 images per
  product: JPEG/PNG/WebP ≤ 2 MB, type checked by magic bytes (no SVG), stored
  in Postgres; product deletion is hard, confirmed, and cascades to images.

- Users log in by email + password (scrypt hash, DB sessions — see
  agent_docs/security.md). Every screen, Server Action and Route Handler
  requires an active user; users cannot delete/deactivate themselves.
- Multi-company: users are Global (all companies, pick one after login) or
  Empresa (one company). All data is scoped by the active company resolved on
  the server; every query/cache key includes `companyId` (security.md).
- Single URL: the app always shows `/`; screens change via Server Actions and a
  navigation cookie, never links (agent_docs/architecture.md → Single URL).

Full field rules: agent_docs/business-rules.md.
