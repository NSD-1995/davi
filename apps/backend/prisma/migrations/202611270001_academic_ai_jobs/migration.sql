ALTER TABLE "AiGeneration"
  ADD COLUMN "generationStatus" TEXT NOT NULL DEFAULT 'COMPLETED',
  ADD COLUMN "provider" TEXT,
  ADD COLUMN "schemaVersion" TEXT NOT NULL DEFAULT '1',
  ADD COLUMN "durationMs" INTEGER,
  ADD COLUMN "error" TEXT,
  ADD COLUMN "cacheKey" TEXT,
  ADD COLUMN "cacheHit" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "startedAt" TIMESTAMP(3),
  ADD COLUMN "finishedAt" TIMESTAMP(3);
CREATE INDEX "AiGeneration_feature_generationStatus_createdAt_idx" ON "AiGeneration"("feature", "generationStatus", "createdAt");
CREATE INDEX "AiGeneration_schoolId_cacheKey_idx" ON "AiGeneration"("schoolId", "cacheKey");
