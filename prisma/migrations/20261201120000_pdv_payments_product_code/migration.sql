-- PDV: product code (barcode), payment methods and sale payments.
-- Additive only: nullable/defaulted columns and new tables (no locks on
-- existing rows beyond the ALTERs; safe on small tables).


-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('DINHEIRO', 'CREDITO', 'DEBITO', 'PIX', 'OUTRO');

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "code" VARCHAR(50);

-- AlterTable
ALTER TABLE "sales" ADD COLUMN     "changeAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "payment_methods" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "kind" "PaymentKind" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "companyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_methods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_payments" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "paymentMethodId" TEXT,
    "methodName" VARCHAR(60) NOT NULL,
    "kind" "PaymentKind" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payment_methods_companyId_createdAt_idx" ON "payment_methods"("companyId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "payment_methods_companyId_name_key" ON "payment_methods"("companyId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "sale_payments_saleId_seq_key" ON "sale_payments"("saleId", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "products_companyId_code_key" ON "products"("companyId", "code");

-- AddForeignKey
ALTER TABLE "payment_methods" ADD CONSTRAINT "payment_methods_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES "payment_methods"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Integrity rules (business-rules.md → Payment methods).
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "sales" ADD CONSTRAINT "sales_change_not_negative" CHECK ("changeAmount" >= 0);

-- Default payment methods for every existing company (new companies get them
-- from the application when created).
INSERT INTO "payment_methods" ("id", "name", "kind", "companyId", "updatedAt")
SELECT 'cpm' || substr(md5(c."id" || d.kind), 1, 22), d.name, d.kind::"PaymentKind", c."id", CURRENT_TIMESTAMP
FROM "companies" c
CROSS JOIN (VALUES
  ('Dinheiro', 'DINHEIRO'),
  ('Cartão de crédito', 'CREDITO'),
  ('Cartão de débito', 'DEBITO'),
  ('Pix', 'PIX')
) AS d(name, kind);
