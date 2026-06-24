-- CreateTable
CREATE TABLE "ScenarioSuggestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobAnalysisId" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "title" TEXT NOT NULL,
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
    "isSelected" BOOLEAN NOT NULL DEFAULT false,
    "selectedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScenarioSuggestion_jobAnalysisId_fkey" FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ScenarioSuggestion_jobAnalysisId_variant_key" ON "ScenarioSuggestion"("jobAnalysisId", "variant");

-- CreateIndex
CREATE INDEX "ScenarioSuggestion_jobAnalysisId_isSelected_idx" ON "ScenarioSuggestion"("jobAnalysisId", "isSelected");
