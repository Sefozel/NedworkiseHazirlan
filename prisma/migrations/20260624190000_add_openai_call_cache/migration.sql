CREATE TABLE "OpenAiCallCache" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "cacheKey" TEXT NOT NULL,
  "cacheScope" TEXT NOT NULL,
  "inputHash" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "promptVersion" TEXT NOT NULL,
  "schemaVersion" TEXT NOT NULL,
  "frameworkVersion" TEXT,
  "companyContextHash" TEXT,
  "jobTextHash" TEXT,
  "payloadHash" TEXT,
  "responseJson" TEXT NOT NULL,
  "metadataJson" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  "lastHitAt" DATETIME,
  "hitCount" INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX "OpenAiCallCache_cacheKey_key"
  ON "OpenAiCallCache"("cacheKey");
CREATE INDEX "OpenAiCallCache_cacheScope_model_idx"
  ON "OpenAiCallCache"("cacheScope", "model");
CREATE INDEX "OpenAiCallCache_cacheScope_inputHash_idx"
  ON "OpenAiCallCache"("cacheScope", "inputHash");
CREATE INDEX "OpenAiCallCache_cacheScope_jobTextHash_idx"
  ON "OpenAiCallCache"("cacheScope", "jobTextHash");
CREATE INDEX "OpenAiCallCache_cacheScope_companyContextHash_idx"
  ON "OpenAiCallCache"("cacheScope", "companyContextHash");
CREATE INDEX "OpenAiCallCache_createdAt_idx"
  ON "OpenAiCallCache"("createdAt");
