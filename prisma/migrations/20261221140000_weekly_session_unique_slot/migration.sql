-- One athlete cannot hold the same weekly day and hour twice.
-- Rescheduling moves that row, so the weekly session count stays the same.

CREATE UNIQUE INDEX "weekly_sessions_clientId_dayOfWeek_startMinutes_key" ON "weekly_sessions"("clientId", "dayOfWeek", "startMinutes");
