-- Deleting an athlete removes their club records with them.
-- Coach-owned rows, such as the audit log and owner schedule, stay.

ALTER TABLE "client_profiles" DROP CONSTRAINT "client_profiles_userId_fkey";
ALTER TABLE "client_profiles" ADD CONSTRAINT "client_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "subscriptions" DROP CONSTRAINT "subscriptions_clientId_fkey";
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payments" DROP CONSTRAINT "payments_clientId_fkey";
ALTER TABLE "payments" ADD CONSTRAINT "payments_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payment_reminders" DROP CONSTRAINT "payment_reminders_clientId_fkey";
ALTER TABLE "payment_reminders" ADD CONSTRAINT "payment_reminders_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "body_measurements" DROP CONSTRAINT "body_measurements_clientId_fkey";
ALTER TABLE "body_measurements" ADD CONSTRAINT "body_measurements_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "progress_notes" DROP CONSTRAINT "progress_notes_clientId_fkey";
ALTER TABLE "progress_notes" ADD CONSTRAINT "progress_notes_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "client_discounts" DROP CONSTRAINT "client_discounts_clientId_fkey";
ALTER TABLE "client_discounts" ADD CONSTRAINT "client_discounts_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "wearable_connections" DROP CONSTRAINT "wearable_connections_clientId_fkey";
ALTER TABLE "wearable_connections" ADD CONSTRAINT "wearable_connections_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "wearable_metrics" DROP CONSTRAINT "wearable_metrics_clientId_fkey";
ALTER TABLE "wearable_metrics" ADD CONSTRAINT "wearable_metrics_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bookings" DROP CONSTRAINT "bookings_clientId_fkey";
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "weekly_sessions" DROP CONSTRAINT "weekly_sessions_clientId_fkey";
ALTER TABLE "weekly_sessions" ADD CONSTRAINT "weekly_sessions_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workout_sessions" DROP CONSTRAINT "workout_sessions_clientId_fkey";
ALTER TABLE "workout_sessions" ADD CONSTRAINT "workout_sessions_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notifications" DROP CONSTRAINT "notifications_userId_fkey";
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
