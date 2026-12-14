CREATE TABLE "Meal" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "eatenAt" TIMESTAMP(3) NOT NULL,
  "mealType" TEXT NOT NULL,
  "imageData" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "nutritionJson" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Meal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MealMessage" (
  "id" TEXT NOT NULL,
  "mealId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MealMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Meal_userId_eatenAt_idx" ON "Meal"("userId", "eatenAt");
CREATE INDEX "MealMessage_mealId_createdAt_idx" ON "MealMessage"("mealId", "createdAt");
ALTER TABLE "Meal" ADD CONSTRAINT "Meal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MealMessage" ADD CONSTRAINT "MealMessage_mealId_fkey" FOREIGN KEY ("mealId") REFERENCES "Meal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
