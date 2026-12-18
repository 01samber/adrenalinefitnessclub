-- Unpaid new athletes have a three-day payment window.
-- Weekly training times let the club count who shares a slot.

ALTER TABLE "client_profiles" ADD COLUMN "unpaidAccessUntil" DATE;

CREATE TABLE "weekly_sessions" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startMinutes" INTEGER NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "weekly_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "weekly_sessions_clientId_idx" ON "weekly_sessions"("clientId");
CREATE INDEX "weekly_sessions_dayOfWeek_startMinutes_idx" ON "weekly_sessions"("dayOfWeek", "startMinutes");

ALTER TABLE "weekly_sessions" ADD CONSTRAINT "weekly_sessions_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
