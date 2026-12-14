ALTER TABLE "ExerciseSet" ADD COLUMN IF NOT EXISTS "clientRequestId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "ExerciseSet_clientRequestId_key" ON "ExerciseSet"("clientRequestId");
