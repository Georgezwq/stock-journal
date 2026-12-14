ALTER TABLE "ExerciseSet"
ADD COLUMN "exerciseType" TEXT NOT NULL DEFAULT 'pushups',
ADD COLUMN "value" DOUBLE PRECISION,
ADD COLUMN "calories" DOUBLE PRECISION;

UPDATE "ExerciseSet"
SET "value" = "count"
WHERE "value" IS NULL;
