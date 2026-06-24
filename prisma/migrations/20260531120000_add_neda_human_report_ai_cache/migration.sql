-- CreateTable
CREATE TABLE "NedaHumanReportAiCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cacheKey" TEXT NOT NULL,
    "applicationId" TEXT,
    "candidateId" TEXT,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "schemaVersion" TEXT NOT NULL,
    "cacheVersion" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "outputJson" TEXT,
    "fallbackReason" TEXT,
    "validationWarningsJson" TEXT,
    "generatedAt" DATETIME NOT NULL,
    "expiresAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "NedaHumanReportAiCache_cacheKey_key" ON "NedaHumanReportAiCache"("cacheKey");

-- CreateIndex
CREATE INDEX "NedaHumanReportAiCache_applicationId_idx" ON "NedaHumanReportAiCache"("applicationId");

-- CreateIndex
CREATE INDEX "NedaHumanReportAiCache_candidateId_idx" ON "NedaHumanReportAiCache"("candidateId");

-- CreateIndex
CREATE INDEX "NedaHumanReportAiCache_provider_model_idx" ON "NedaHumanReportAiCache"("provider", "model");

-- CreateIndex
CREATE INDEX "NedaHumanReportAiCache_expiresAt_idx" ON "NedaHumanReportAiCache"("expiresAt");
