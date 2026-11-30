-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('ABERTA', 'FINALIZADA', 'CANCELADA');

-- CreateTable
CREATE TABLE "sales" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "status" "SaleStatus" NOT NULL DEFAULT 'ABERTA',
    "customerId" TEXT,
    "customerName" VARCHAR(120),
    "sellerId" TEXT NOT NULL,
    "operatorId" TEXT NOT NULL,
    "cpf" VARCHAR(11),
    "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_items" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "productId" TEXT,
    "productName" VARCHAR(120) NOT NULL,
    "unit" "ProductUnit" NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "discountPercent" DECIMAL(5,2),
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sales_number_key" ON "sales"("number");

-- CreateIndex
CREATE INDEX "sales_operatorId_status_idx" ON "sales"("operatorId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "sale_items_saleId_seq_key" ON "sale_items"("saleId", "seq");

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Defense in depth (not expressible in schema.prisma): mirror the Zod rules.
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_amounts_valid" CHECK ("unitPrice" >= 0 AND "discountAmount" >= 0 AND "total" >= 0);
ALTER TABLE "sales" ADD CONSTRAINT "sales_cpf_digits" CHECK ("cpf" IS NULL OR "cpf" ~ '^[0-9]{11}$');
-- One open sale per operator (business rule), safe against concurrent requests.
CREATE UNIQUE INDEX "sales_one_open_per_operator" ON "sales"("operatorId") WHERE "status" = 'ABERTA';
