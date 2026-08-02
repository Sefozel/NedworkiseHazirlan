-- Durable, internal-only storage for validated Work-pack outputs awaiting the
-- atomic scenario selection/package transaction.

CREATE TABLE "ScenarioPackageStaging" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "stagingKey" TEXT NOT NULL,
  "stagingPayloadVersion" TEXT NOT NULL,
  "jobAnalysisId" TEXT NOT NULL,
  "scenarioSuggestionId" TEXT NOT NULL,
  "selectedScenarioGenerationKey" TEXT NOT NULL,
  "selectedScenarioInputHash" TEXT NOT NULL,
  "approvedJobContextHash" TEXT,
  "approvedEvaluationPlanHash" TEXT,
  "promptVersion" TEXT NOT NULL,
  "schemaVersion" TEXT NOT NULL,
  "compilerVersion" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'VALIDATED',
  "caseId" TEXT NOT NULL,
  "caseHash" TEXT NOT NULL,
  "packHash" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "cacheStatus" TEXT NOT NULL,
  "preparedPackageJson" TEXT NOT NULL,
  "originGenerationEventId" TEXT,
  "originDebugEventIdsJson" TEXT NOT NULL DEFAULT '[]',
  "validatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "committedScenarioPackageId" TEXT,
  "committedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ScenarioPackageStaging_jobAnalysisId_fkey"
    FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ScenarioPackageStaging_scenarioSuggestionId_fkey"
    FOREIGN KEY ("scenarioSuggestionId") REFERENCES "ScenarioSuggestion" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ScenarioPackageStaging_committedScenarioPackageId_fkey"
    FOREIGN KEY ("committedScenarioPackageId") REFERENCES "ScenarioPackage" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ScenarioPackageStaging_stagingKey_key"
  ON "ScenarioPackageStaging"("stagingKey");
CREATE UNIQUE INDEX "ScenarioPackageStaging_committedScenarioPackageId_key"
  ON "ScenarioPackageStaging"("committedScenarioPackageId");
CREATE INDEX "ScenarioPackageStaging_jobAnalysisId_idx"
  ON "ScenarioPackageStaging"("jobAnalysisId");
CREATE INDEX "ScenarioPackageStaging_scenarioSuggestionId_idx"
  ON "ScenarioPackageStaging"("scenarioSuggestionId");
CREATE INDEX "ScenarioPackageStaging_status_idx"
  ON "ScenarioPackageStaging"("status");
