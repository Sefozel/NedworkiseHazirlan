-- CreateTable
CREATE TABLE "ScenarioPackageGenerationFlight" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "flightKey" TEXT NOT NULL,
    "stagingKey" TEXT NOT NULL,
    "jobAnalysisId" TEXT NOT NULL,
    "scenarioSuggestionId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "ownerToken" TEXT,
    "attemptNumber" INTEGER NOT NULL DEFAULT 1,
    "leaseExpiresAt" DATETIME,
    "heartbeatAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stagingId" TEXT,
    "scenarioPackageId" TEXT,
    "originGenerationEventId" TEXT,
    "completedAt" DATETIME,
    "failedAt" DATETIME,
    "lastErrorCode" TEXT,
    "lastErrorPhase" TEXT,
    "lastErrorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScenarioPackageGenerationFlight_jobAnalysisId_fkey" FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackageGenerationFlight_scenarioSuggestionId_fkey" FOREIGN KEY ("scenarioSuggestionId") REFERENCES "ScenarioSuggestion" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackageGenerationFlight_stagingId_fkey" FOREIGN KEY ("stagingId") REFERENCES "ScenarioPackageStaging" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackageGenerationFlight_scenarioPackageId_fkey" FOREIGN KEY ("scenarioPackageId") REFERENCES "ScenarioPackage" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ScenarioPackageGenerationFlight_flightKey_key" ON "ScenarioPackageGenerationFlight"("flightKey");

-- CreateIndex
CREATE INDEX "ScenarioPackageGenerationFlight_jobAnalysisId_idx" ON "ScenarioPackageGenerationFlight"("jobAnalysisId");

-- CreateIndex
CREATE INDEX "ScenarioPackageGenerationFlight_scenarioSuggestionId_idx" ON "ScenarioPackageGenerationFlight"("scenarioSuggestionId");

-- CreateIndex
CREATE INDEX "ScenarioPackageGenerationFlight_status_idx" ON "ScenarioPackageGenerationFlight"("status");

-- CreateIndex
CREATE INDEX "ScenarioPackageGenerationFlight_leaseExpiresAt_idx" ON "ScenarioPackageGenerationFlight"("leaseExpiresAt");
