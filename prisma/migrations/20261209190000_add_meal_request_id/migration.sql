ALTER TABLE "Meal" ADD COLUMN IF NOT EXISTS "clientRequestId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Meal_clientRequestId_key" ON "Meal"("clientRequestId");
