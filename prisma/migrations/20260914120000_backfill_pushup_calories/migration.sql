UPDATE "ExerciseSet"
SET "calories" = COALESCE("value", "count") * 0.35
WHERE "exerciseType" = 'pushups' AND "calories" IS NULL;
