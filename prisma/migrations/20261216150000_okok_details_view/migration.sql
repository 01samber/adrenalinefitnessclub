-- OKOK Details screen: skeletal muscle weight and the status under each figure.

ALTER TABLE "body_measurements" ADD COLUMN "skeletalMuscleKg" DECIMAL(6,2);
ALTER TABLE "body_measurements" ADD COLUMN "okokRatings" JSONB;

UPDATE "athlete_procedure_steps"
SET "instruction" = 'The saved OKOK details appear here in the same order as the scale: weight, BMI, fat, muscle, water, V-fat, and basal metabolism, each with the status OKOK showed.'
WHERE "id" = 'proc_okok_view_3';
