-- Memberships can include one PT integrated session price set by the owner.
-- The athlete procedure now explains the OKOK scale reading instead of a watch.

ALTER TABLE "subscriptions" ADD COLUMN "includesPtSession" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "pt_session_prices" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'PT integrated session',
    "price" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pt_session_prices_pkey" PRIMARY KEY ("id")
);

UPDATE "athlete_procedures"
SET
    "title" = 'Record your OKOK reading',
    "summary" = 'OKOK International does not share a feed with the club. After you weigh in, copy the numbers from the OKOK app onto this page. They stay on your progress.',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'connect-apple-watch';

DELETE FROM "athlete_procedure_steps"
WHERE "procedureId" = 'proc_connect_apple_watch';

INSERT INTO "athlete_procedure_steps" ("id", "procedureId", "position", "title", "instruction")
VALUES
    ('proc_okok_1', 'proc_connect_apple_watch', 1, 'Weigh in on the club scale', 'Step on the OKOK scale the way you usually do. Wait until the number stops moving.'),
    ('proc_okok_2', 'proc_connect_apple_watch', 2, 'Open OKOK International', 'Open the OKOK International app on your phone. Your latest reading is the one at the top.'),
    ('proc_okok_3', 'proc_connect_apple_watch', 3, 'Copy the numbers', 'On Progress, enter weight and the body stats OKOK shows: body fat, muscle, water, and the other figures on that screen.'),
    ('proc_okok_4', 'proc_connect_apple_watch', 4, 'Save the reading', 'Tap Save OKOK reading. The same numbers then appear for you and for Anwar.');
