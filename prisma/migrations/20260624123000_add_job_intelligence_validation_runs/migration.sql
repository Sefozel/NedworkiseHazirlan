-- OpenAI Job Intelligence deterministic validation reports.
-- Additive only: model snapshots stay immutable and product-facing NEDA data is unchanged.

CREATE TABLE "JobIntelligenceValidationRun" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "jobIntelligenceRunId" TEXT NOT NULL,
  "validationVersion" TEXT NOT NULL,
  "catalogVersion" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'processing',
  "reportJson" TEXT,
  "metricsJson" TEXT,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" DATETIME,
  CONSTRAINT "JobIntelligenceValidationRun_jobIntelligenceRunId_fkey"
    FOREIGN KEY ("jobIntelligenceRunId") REFERENCES "JobIntelligenceRun" ("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "JobIntelligenceValidationRun_jobIntelligenceRunId_validationVersion_catalogVersion_key"
  ON "JobIntelligenceValidationRun"("jobIntelligenceRunId", "validationVersion", "catalogVersion");
CREATE INDEX "JobIntelligenceValidationRun_jobIntelligenceRunId_status_idx"
  ON "JobIntelligenceValidationRun"("jobIntelligenceRunId", "status");
CREATE INDEX "JobIntelligenceValidationRun_validationVersion_catalogVersion_idx"
  ON "JobIntelligenceValidationRun"("validationVersion", "catalogVersion");
CREATE INDEX "JobIntelligenceValidationRun_status_createdAt_idx"
  ON "JobIntelligenceValidationRun"("status", "createdAt");
