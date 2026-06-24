-- AlterTable
ALTER TABLE "JobAnalysis" ADD COLUMN "aiScenarioGenerationCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "JobAnalysis" ADD COLUMN "aiScenarioLastStatus" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "aiScenarioLastProvider" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "aiScenarioLastModel" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "aiScenarioLastGeneratedAt" DATETIME;
ALTER TABLE "JobAnalysis" ADD COLUMN "aiScenarioFallbackMessage" TEXT;

-- AlterTable
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "isAiGenerated" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "aiProvider" TEXT;
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "aiModel" TEXT;
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "aiPromptVersion" TEXT;
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "aiSchemaVersion" TEXT;
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "aiAttemptId" TEXT;
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "aiMetadataJson" TEXT;

-- CreateTable
CREATE TABLE "AiScenarioGenerationAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobAnalysisId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "schemaVersion" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "inputHash" TEXT,
    "inputSnapshotJson" TEXT NOT NULL,
    "rawOutputJson" TEXT,
    "normalizedOutputJson" TEXT,
    "validationWarningsJson" TEXT,
    "validationErrorsJson" TEXT,
    "fallbackUsed" BOOLEAN NOT NULL DEFAULT false,
    "errorMessage" TEXT,
    "tokenUsageJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiScenarioGenerationAttempt_jobAnalysisId_fkey" FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ScenarioSuggestion_aiAttemptId_idx" ON "ScenarioSuggestion"("aiAttemptId");

-- CreateIndex
CREATE INDEX "AiScenarioGenerationAttempt_jobAnalysisId_createdAt_idx" ON "AiScenarioGenerationAttempt"("jobAnalysisId", "createdAt");

-- CreateIndex
CREATE INDEX "AiScenarioGenerationAttempt_status_idx" ON "AiScenarioGenerationAttempt"("status");

-- CreateIndex
CREATE INDEX "AiScenarioGenerationAttempt_provider_model_idx" ON "AiScenarioGenerationAttempt"("provider", "model");
