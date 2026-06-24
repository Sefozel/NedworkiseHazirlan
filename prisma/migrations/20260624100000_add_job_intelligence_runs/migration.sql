-- OpenAI Job Intelligence shadow-mode runs.
-- Additive only: existing NEDA, Role Intelligence, scenario and publication data is unchanged.

CREATE TABLE "JobIntelligenceRun" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "jobAnalysisId" TEXT NOT NULL,
  "mode" TEXT NOT NULL DEFAULT 'shadow',
  "status" TEXT NOT NULL DEFAULT 'queued',
  "inputHash" TEXT NOT NULL,
  "promptVersion" TEXT NOT NULL,
  "schemaVersion" TEXT NOT NULL,
  "modelRequested" TEXT NOT NULL,
  "modelResolved" TEXT,
  "reasoningEffort" TEXT NOT NULL,
  "openaiResponseId" TEXT,
  "outputJson" TEXT,
  "usageJson" TEXT,
  "latencyMs" INTEGER,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" DATETIME,
  "completedAt" DATETIME,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobIntelligenceRun_jobAnalysisId_fkey"
    FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "JobIntelligenceRun_jobAnalysisId_inputHash_promptVersion_schemaVersion_modelRequested_key"
  ON "JobIntelligenceRun"("jobAnalysisId", "inputHash", "promptVersion", "schemaVersion", "modelRequested");
CREATE INDEX "JobIntelligenceRun_jobAnalysisId_status_idx"
  ON "JobIntelligenceRun"("jobAnalysisId", "status");
CREATE INDEX "JobIntelligenceRun_status_createdAt_idx"
  ON "JobIntelligenceRun"("status", "createdAt");
CREATE INDEX "JobIntelligenceRun_inputHash_idx"
  ON "JobIntelligenceRun"("inputHash");
CREATE INDEX "JobIntelligenceRun_modelRequested_status_idx"
  ON "JobIntelligenceRun"("modelRequested", "status");
