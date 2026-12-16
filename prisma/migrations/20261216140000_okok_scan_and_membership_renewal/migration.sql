-- Full OKOK scale readings, a PT-only membership, and a renewal plan
-- chosen in the last three days before the current membership ends.

ALTER TABLE "subscriptions" ALTER COLUMN "planId" DROP NOT NULL;

ALTER TABLE "subscriptions" ADD COLUMN "renewalPlanId" TEXT;

ALTER TABLE "subscriptions"
ADD CONSTRAINT "subscriptions_renewalPlanId_fkey"
FOREIGN KEY ("renewalPlanId") REFERENCES "plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "subscriptions_renewalPlanId_idx" ON "subscriptions"("renewalPlanId");

ALTER TABLE "body_measurements" ADD COLUMN "boneMassKg" DECIMAL(6,2);
ALTER TABLE "body_measurements" ADD COLUMN "proteinPercentage" DECIMAL(5,2);
ALTER TABLE "body_measurements" ADD COLUMN "subcutaneousFatPercentage" DECIMAL(5,2);
ALTER TABLE "body_measurements" ADD COLUMN "skeletalMusclePercentage" DECIMAL(5,2);

UPDATE "athlete_procedures"
SET
    "title" = 'How an OKOK reading is saved',
    "summary" = 'Anwar imports the OKOK International screenshot. You can view the saved reading here. Athletes do not import screenshots.',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'connect-apple-watch';

DELETE FROM "athlete_procedure_steps"
WHERE "procedureId" = 'proc_connect_apple_watch';

INSERT INTO "athlete_procedure_steps" ("id", "procedureId", "position", "title", "instruction")
VALUES
    ('proc_okok_view_1', 'proc_connect_apple_watch', 1, 'Weigh in on the OKOK scale', 'Step on the scale and wait until OKOK International shows the full reading.'),
    ('proc_okok_view_2', 'proc_connect_apple_watch', 2, 'Show Anwar the screen', 'Anwar imports a screenshot of that OKOK reading. The numbers fill the scale labels and he saves them.'),
    ('proc_okok_view_3', 'proc_connect_apple_watch', 3, 'View your progress', 'The saved weight, body fat, muscle, water, bone, visceral fat, protein, body age, and the other OKOK figures appear on this page.');
