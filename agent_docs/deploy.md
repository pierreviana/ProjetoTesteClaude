# Deploy — Vercel

Prepared on 2026-11-30 at the developer's request. Account, domain and
environment strategy (preview/staging/production) are still **not decided** —
ask before assuming any of them. Limits below verified against the Vercel docs
(functions/limitations, node-js-versions) on 2026-11-30.

## Platform constraints that shape the code

- **Request body ≤ 4.5 MB** (413 `FUNCTION_PAYLOAD_TOO_LARGE`, returned before
  the Server Action runs). So `serverActions.bodySizeLimit` is `4.5mb` (dev
  behaves like prod) and the product form sends at most **4 MB of new images
  per save** (`MAX_UPLOAD_TOTAL_BYTES`, checked in the browser and again in the
  action). Each image may still be 2 MB; a 3rd one is added in a later edit.
- **Node.js:** `engines.node = "26.x"` in package.json (overrides the project
  setting). Vercel offers 26.x (default), 24.x, 22.x. Local dev uses Node 26
  too (`.nvmrc` = 26; `@types/node` 26), since 2026-12-01.
- **Function duration (Hobby):** 300 s max — PDF reports (≤ 5,000 rows) are
  well within it.
- **PDFKit** (0.21+) loads its standard-font metrics (`js/standard-fonts`)
  and data (`js/data`) by computed paths: it is a `serverExternalPackages`
  entry and both folders are force-included in the report routes via
  `outputFileTracingIncludes`. Verify a PDF download on
  the first deploy.
- **No persistent filesystem:** product images live in Postgres (by design).

## Database

- Hosted PostgreSQL (e.g. Neon / Supabase / Prisma Postgres from the Vercel
  Marketplace). Serverless opens many short-lived connections, so:
  - `DATABASE_URL` (runtime, Vercel env) = the provider's **pooled** URL;
  - `DIRECT_URL` (only where migrations/seeds run) = the **direct** URL.
    `prisma.config.ts` and the seeds use `DIRECT_URL ?? DATABASE_URL`.
- Migrations: `./node_modules/.bin/prisma migrate deploy` with `DIRECT_URL`
  pointing at the production DB — **only with the developer's explicit
  authorization, naming the database** (same rule as local migrations).
- Production values live in `.env.neon` (gitignored, never read by the agent):
  `DIRECT_URL` + `SEED_ADMIN_PASSWORD`; commands load it with
  `node --env-file=.env.neon ...` (it wins over `.env`, which stays local).
  - migrate: `node --env-file=.env.neon ./node_modules/.bin/prisma migrate deploy`
  - admin: `SEED_ADMIN_ONLY=1 node --env-file=.env.neon --import tsx prisma/seed.ts`
- Never run the full seed or `db:seed:demo` against production.
- Sample data (developer's request, 2026-12-01): `prisma/seed-sample.ts`
  (needs `SEED_DEMO_PASSWORD` in `.env.neon`) — 9 extra empty companies and,
  in "Empresa Padrão", 10 customers, 50 products, 10 users, 20 closed sales.
  Applied to Neon `neondb` on 2026-12-01 with authorization. Idempotent.
- Direct DB writes bypass `updateTag`: if a list looks stale on Vercel,
  redeploy (cache entries live per deployment).
- Applied on 2026-11-30 (authorized by the developer): Neon `neondb`
  (sa-east-1), all 6 migrations + the global admin. The migration also created
  "Empresa Padrão" with a placeholder CNPJ/address — edit it in the app.

## Environment variables on Vercel

`DATABASE_URL` (pooled). Seed variables are only needed where the seed runs.
`DEV_ALLOWED_ORIGINS` is dev-only. No `NEXT_PUBLIC_` secrets.

## Before a public deployment (security.md)

- Login lockout is 10 s — a speed bump only; consider longer/progressive.
- Auth decisions were made for a sandbox; review them before real users.
