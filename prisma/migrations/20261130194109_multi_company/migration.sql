-- Multi-company (agent_docs/business-rules.md → Companies). Hand-written to
-- backfill existing rows: expand (nullable) → backfill → contract (NOT NULL).

-- 1. Companies
CREATE TYPE "UserRole" AS ENUM ('GLOBAL', 'EMPRESA');

CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "cnpj" VARCHAR(14) NOT NULL,
    "legalName" VARCHAR(150) NOT NULL,
    "tradeName" VARCHAR(120),
    "cep" VARCHAR(8) NOT NULL,
    "street" VARCHAR(150) NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "complement" VARCHAR(100),
    "district" VARCHAR(100) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "state" VARCHAR(2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "companies_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "companies_cnpj_digits" CHECK ("cnpj" ~ '^[0-9]{14}$'),
    CONSTRAINT "companies_cep_digits" CHECK ("cep" ~ '^[0-9]{8}$')
);
CREATE UNIQUE INDEX "companies_cnpj_key" ON "companies"("cnpj");
CREATE INDEX "companies_createdAt_idx" ON "companies"("createdAt" DESC);

-- 2. Default company for the data that already exists (placeholder CNPJ /
--    address — edit them in the app). Fixed id so this migration is repeatable.
INSERT INTO "companies" ("id", "cnpj", "legalName", "tradeName", "cep", "street", "number", "district", "city", "state", "updatedAt")
VALUES ('cdefaultcompany0000000001', '11222333000181', 'Empresa Padrão', 'Empresa Padrão', '00000000', 'A definir', 'S/N', 'A definir', 'A definir', 'SP', CURRENT_TIMESTAMP);

-- 3. Expand: nullable columns
ALTER TABLE "customers" ADD COLUMN "companyId" TEXT;
ALTER TABLE "products" ADD COLUMN "companyId" TEXT;
ALTER TABLE "sales" ADD COLUMN "companyId" TEXT;
ALTER TABLE "users" ADD COLUMN "companyId" TEXT, ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'EMPRESA';
ALTER TABLE "sessions" ADD COLUMN "activeCompanyId" TEXT;

-- 4. Backfill: everything existing belongs to the default company. Global
--    admins are set afterwards by the seed (SEED_GLOBAL_EMAILS in .env), so no
--    personal e-mail lives in this committed file.
UPDATE "customers" SET "companyId" = 'cdefaultcompany0000000001';
UPDATE "products" SET "companyId" = 'cdefaultcompany0000000001';
UPDATE "sales" SET "companyId" = 'cdefaultcompany0000000001';
UPDATE "users" SET "companyId" = 'cdefaultcompany0000000001';

-- 5. Contract: required company on company-owned data
ALTER TABLE "customers" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "products" ALTER COLUMN "companyId" SET NOT NULL;
ALTER TABLE "sales" ALTER COLUMN "companyId" SET NOT NULL;
-- Global ⇔ no company; Empresa ⇔ exactly one company.
ALTER TABLE "users" ADD CONSTRAINT "users_role_company" CHECK (
  ("role" = 'GLOBAL' AND "companyId" IS NULL) OR ("role" = 'EMPRESA' AND "companyId" IS NOT NULL)
);

-- 6. Indexes: customer e-mail unique per company; list indexes per company
DROP INDEX "customers_email_key";
DROP INDEX "customers_createdAt_idx";
DROP INDEX "products_createdAt_idx";
CREATE UNIQUE INDEX "customers_companyId_email_key" ON "customers"("companyId", "email");
CREATE INDEX "customers_companyId_createdAt_idx" ON "customers"("companyId", "createdAt" DESC);
CREATE INDEX "products_companyId_createdAt_idx" ON "products"("companyId", "createdAt" DESC);
CREATE INDEX "sales_companyId_finishedAt_idx" ON "sales"("companyId", "finishedAt" DESC);

-- One open sale per operator *per company* (a global user may sell in several).
DROP INDEX "sales_one_open_per_operator";
CREATE UNIQUE INDEX "sales_one_open_per_operator_company" ON "sales"("operatorId", "companyId") WHERE "status" = 'ABERTA';

-- 7. Foreign keys
ALTER TABLE "customers" ADD CONSTRAINT "customers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "products" ADD CONSTRAINT "products_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "users_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_activeCompanyId_fkey" FOREIGN KEY ("activeCompanyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sales" ADD CONSTRAINT "sales_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
