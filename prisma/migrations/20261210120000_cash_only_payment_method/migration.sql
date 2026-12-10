-- Cash is the only accepted payment method. Historical rows are kept and recorded as cash.
UPDATE "payments" SET "paymentMethod" = 'CASH' WHERE "paymentMethod" <> 'CASH';

CREATE TYPE "PaymentMethod_new" AS ENUM ('CASH');

ALTER TABLE "payments" ALTER COLUMN "paymentMethod" DROP DEFAULT;

ALTER TABLE "payments"
  ALTER COLUMN "paymentMethod" TYPE "PaymentMethod_new"
  USING ('CASH'::"PaymentMethod_new");

DROP TYPE "PaymentMethod";

ALTER TYPE "PaymentMethod_new" RENAME TO "PaymentMethod";
