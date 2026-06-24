-- CreateTable
CREATE TABLE "ScenarioPackage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobAnalysisId" TEXT NOT NULL,
    "sourceScenarioSuggestionId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'READY',
    "title" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "scenarioType" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "estimatedDurationMinutes" INTEGER NOT NULL,
    "companyContext" TEXT NOT NULL,
    "problemContext" TEXT NOT NULL,
    "reportedProblemJson" TEXT NOT NULL DEFAULT '[]',
    "candidateTask" TEXT NOT NULL,
    "answerFieldsJson" TEXT NOT NULL DEFAULT '[]',
    "measuredSkillAreasJson" TEXT NOT NULL DEFAULT '[]',
    "testedSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "supportingSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "expectedStrongSignalsJson" TEXT NOT NULL DEFAULT '[]',
    "weakSignalsJson" TEXT NOT NULL DEFAULT '[]',
    "followUpQuestionsJson" TEXT NOT NULL DEFAULT '[]',
    "rubricProfile" TEXT NOT NULL,
    "companyExplanation" TEXT NOT NULL,
    "candidatePreviewJson" TEXT NOT NULL DEFAULT '{}',
    "companyEvidenceJson" TEXT NOT NULL DEFAULT '{}',
    "preparedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScenarioPackage_jobAnalysisId_fkey" FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ScenarioPackage_jobAnalysisId_key" ON "ScenarioPackage"("jobAnalysisId");

-- CreateIndex
CREATE INDEX "ScenarioPackage_status_idx" ON "ScenarioPackage"("status");

-- CreateIndex
CREATE INDEX "ScenarioPackage_sourceScenarioSuggestionId_idx" ON "ScenarioPackage"("sourceScenarioSuggestionId");
