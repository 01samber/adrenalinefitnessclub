-- Membership discounts belong to one athlete. Watch connections can store a device name.

CREATE TYPE "DiscountType" AS ENUM ('PERCENT', 'FIXED');

CREATE TABLE "client_discounts" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "discountType" "DiscountType" NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "note" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_discounts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "client_discounts_clientId_key" ON "client_discounts"("clientId");

ALTER TABLE "client_discounts"
ADD CONSTRAINT "client_discounts_clientId_fkey"
FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "wearable_connections" ADD COLUMN "deviceLabel" TEXT;
