-- Session version lets a password change revoke older JWTs.
ALTER TABLE "users" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- Lookups that grow with the athlete roster.
CREATE INDEX "users_createdAt_idx" ON "users"("createdAt");
CREATE INDEX "users_role_status_idx" ON "users"("role", "status");
CREATE INDEX "subscriptions_nextBillingDate_idx" ON "subscriptions"("nextBillingDate");
CREATE INDEX "payments_subscriptionId_idx" ON "payments"("subscriptionId");
CREATE INDEX "payments_paymentDate_idx" ON "payments"("paymentDate");
CREATE INDEX "payment_reminders_subscriptionId_idx" ON "payment_reminders"("subscriptionId");
CREATE INDEX "body_measurements_clientId_measuredAt_idx" ON "body_measurements"("clientId", "measuredAt");
