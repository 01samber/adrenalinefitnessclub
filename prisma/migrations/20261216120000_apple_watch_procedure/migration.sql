-- Athlete procedure for connecting an Apple Watch. One row set for the whole club.

CREATE TABLE "athlete_procedures" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "athlete_procedures_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "athlete_procedures_slug_key" ON "athlete_procedures"("slug");

CREATE TABLE "athlete_procedure_steps" (
    "id" TEXT NOT NULL,
    "procedureId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "instruction" TEXT NOT NULL,

    CONSTRAINT "athlete_procedure_steps_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "athlete_procedure_steps_procedureId_position_key" ON "athlete_procedure_steps"("procedureId", "position");

ALTER TABLE "athlete_procedure_steps"
ADD CONSTRAINT "athlete_procedure_steps_procedureId_fkey"
FOREIGN KEY ("procedureId") REFERENCES "athlete_procedures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "athlete_procedures" ("id", "slug", "title", "summary", "updatedAt")
VALUES (
    'proc_connect_apple_watch',
    'connect-apple-watch',
    'Connect your Apple Watch',
    'Do this once on the iPhone that is paired with your Apple Watch. After you allow Apple Health, your steps, heart rate, calories, and sleep update on this page by themselves.',
    CURRENT_TIMESTAMP
);

INSERT INTO "athlete_procedure_steps" ("id", "procedureId", "position", "title", "instruction")
VALUES
    ('proc_connect_apple_watch_1', 'proc_connect_apple_watch', 1, 'Use the paired iPhone', 'Sign in on the iPhone that is already paired with your Apple Watch. A computer cannot read the watch.'),
    ('proc_connect_apple_watch_2', 'proc_connect_apple_watch', 2, 'Open Progress', 'From the menu, open Progress. This procedure stays at the top of that page.'),
    ('proc_connect_apple_watch_3', 'proc_connect_apple_watch', 3, 'Tap Connect Apple Watch', 'Tap Connect Apple Watch. The phone opens the connection. You do not create a separate account for the watch.'),
    ('proc_connect_apple_watch_4', 'proc_connect_apple_watch', 4, 'Install Terra Grip if asked', 'If the App Store opens, install the app named Terra Grip. Then return to Progress and tap Connect Apple Watch again.'),
    ('proc_connect_apple_watch_5', 'proc_connect_apple_watch', 5, 'Allow Apple Health', 'In Terra Grip, tap Agree. On the Apple Health sheet, allow steps, heart rate, calories, and sleep.'),
    ('proc_connect_apple_watch_6', 'proc_connect_apple_watch', 6, 'Wait to come back', 'Stay on the phone until it brings you back to Progress. The watch is connected when you return.'),
    ('proc_connect_apple_watch_7', 'proc_connect_apple_watch', 7, 'Leave the totals alone', 'New totals appear on this page on their own. You do not type steps in for a normal day.'),
    ('proc_connect_apple_watch_8', 'proc_connect_apple_watch', 8, 'Computer link', 'If you started on a computer, Progress shows a link. Open that link on the paired iPhone within 3 minutes. Opening it on the computer does not connect the watch.');
