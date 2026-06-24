-- CreateTable
CREATE TABLE "CompanyJobAnalysis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyName" TEXT NOT NULL,
    "sector" TEXT NOT NULL,
    "productType" TEXT NOT NULL,
    "targetUsers" TEXT NOT NULL,
    "companyDescription" TEXT NOT NULL,
    "realBusinessProblems" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "roleFamily" TEXT NOT NULL,
    "seniority" TEXT NOT NULL,
    "jobPostText" TEXT NOT NULL,
    "firstMonthResponsibilities" TEXT NOT NULL,
    "successDefinition" TEXT NOT NULL,
    "techStack" TEXT NOT NULL DEFAULT '[]',
    "mustHaveSkills" TEXT NOT NULL DEFAULT '[]',
    "niceToHaveSkills" TEXT NOT NULL DEFAULT '[]',
    "criticalSkillAreas" TEXT NOT NULL DEFAULT '[]',
    "evaluationPriorities" TEXT NOT NULL DEFAULT '[]',
    "analysisDepth" TEXT NOT NULL,
    "candidateTimeLimit" TEXT NOT NULL,
    "scenarioPreference" TEXT NOT NULL,
    "wantsCustomScenario" BOOLEAN NOT NULL DEFAULT false,
    "customScenarioText" TEXT,
    "customScenarioGoal" TEXT,
    "analysisOutputJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "CompanyJobAnalysis_createdAt_idx" ON "CompanyJobAnalysis"("createdAt");

-- CreateIndex
CREATE INDEX "CompanyJobAnalysis_companyName_idx" ON "CompanyJobAnalysis"("companyName");

-- CreateIndex
CREATE INDEX "CompanyJobAnalysis_roleFamily_seniority_idx" ON "CompanyJobAnalysis"("roleFamily", "seniority");
