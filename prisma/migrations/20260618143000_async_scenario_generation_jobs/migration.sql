-- Asynchronous AI Scenario Generation + Notification Center v1

ALTER TABLE "ScenarioSuggestion" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'DEFAULT';
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "generationKey" TEXT NOT NULL DEFAULT 'default';

DROP INDEX "ScenarioSuggestion_jobAnalysisId_variant_key";
CREATE UNIQUE INDEX "ScenarioSuggestion_jobAnalysisId_source_variant_key"
  ON "ScenarioSuggestion"("jobAnalysisId", "source", "variant");
CREATE INDEX "ScenarioSuggestion_jobAnalysisId_source_idx"
  ON "ScenarioSuggestion"("jobAnalysisId", "source");
CREATE INDEX "ScenarioSuggestion_generationKey_idx"
  ON "ScenarioSuggestion"("generationKey");

CREATE TABLE "ScenarioGenerationJob" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "companyProfileId" TEXT NOT NULL,
  "jobAnalysisId" TEXT NOT NULL,
  "generationKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "source" TEXT NOT NULL DEFAULT 'AUTO',
  "lastFailureCode" TEXT,
  "lastFailureSummary" TEXT,
  "provider" TEXT,
  "model" TEXT,
  "promptVersion" TEXT,
  "schemaVersion" TEXT,
  "startedAt" DATETIME,
  "nextAttemptAt" DATETIME,
  "completedAt" DATETIME,
  "failedAt" DATETIME,
  "notifiedAt" DATETIME,
  "seenAt" DATETIME,
  "quotaChargedAt" DATETIME,
  "resultScenarioIdsJson" TEXT NOT NULL DEFAULT '[]',
  "durationMs" INTEGER,
  "normalizationOutcome" TEXT,
  "generatedScenarioCount" INTEGER,
  "acceptedScenarioCount" INTEGER,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ScenarioGenerationJob_companyProfileId_fkey"
    FOREIGN KEY ("companyProfileId") REFERENCES "CompanyProfile" ("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ScenarioGenerationJob_jobAnalysisId_fkey"
    FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ScenarioGenerationJob_generationKey_key"
  ON "ScenarioGenerationJob"("generationKey");
CREATE INDEX "ScenarioGenerationJob_companyProfileId_status_idx"
  ON "ScenarioGenerationJob"("companyProfileId", "status");
CREATE INDEX "ScenarioGenerationJob_jobAnalysisId_status_idx"
  ON "ScenarioGenerationJob"("jobAnalysisId", "status");
CREATE INDEX "ScenarioGenerationJob_status_nextAttemptAt_idx"
  ON "ScenarioGenerationJob"("status", "nextAttemptAt");
CREATE INDEX "ScenarioGenerationJob_createdAt_idx"
  ON "ScenarioGenerationJob"("createdAt");

ALTER TABLE "AiScenarioGenerationAttempt" ADD COLUMN "scenarioGenerationJobId" TEXT;
CREATE INDEX "AiScenarioGenerationAttempt_scenarioGenerationJobId_createdAt_idx"
  ON "AiScenarioGenerationAttempt"("scenarioGenerationJobId", "createdAt");

CREATE TABLE "CompanyNotification" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "companyProfileId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "targetUrl" TEXT NOT NULL,
  "readAt" DATETIME,
  "metadataJson" TEXT NOT NULL DEFAULT '{}',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "CompanyNotification_companyProfileId_fkey"
    FOREIGN KEY ("companyProfileId") REFERENCES "CompanyProfile" ("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CompanyNotification_companyProfileId_readAt_createdAt_idx"
  ON "CompanyNotification"("companyProfileId", "readAt", "createdAt");
CREATE INDEX "CompanyNotification_companyProfileId_type_idx"
  ON "CompanyNotification"("companyProfileId", "type");
