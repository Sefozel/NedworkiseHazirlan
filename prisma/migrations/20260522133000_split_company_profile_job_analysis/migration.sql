-- CreateTable
CREATE TABLE "CompanyProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyName" TEXT NOT NULL,
    "sector" TEXT NOT NULL,
    "productType" TEXT NOT NULL,
    "targetUsers" TEXT NOT NULL,
    "companyDescription" TEXT NOT NULL,
    "realBusinessProblems" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "JobAnalysis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyProfileId" TEXT NOT NULL,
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
    "scenarioBriefJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "JobAnalysis_companyProfileId_fkey" FOREIGN KEY ("companyProfileId") REFERENCES "CompanyProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Migrate existing v1 records into the normalized model.
INSERT OR IGNORE INTO "CompanyProfile" (
    "id",
    "companyName",
    "sector",
    "productType",
    "targetUsers",
    "companyDescription",
    "realBusinessProblems",
    "createdAt",
    "updatedAt"
)
SELECT
    'cp_' || "id",
    "companyName",
    "sector",
    "productType",
    "targetUsers",
    "companyDescription",
    "realBusinessProblems",
    "createdAt",
    "updatedAt"
FROM "CompanyJobAnalysis";

INSERT INTO "JobAnalysis" (
    "id",
    "companyProfileId",
    "jobTitle",
    "roleFamily",
    "seniority",
    "jobPostText",
    "firstMonthResponsibilities",
    "successDefinition",
    "techStack",
    "mustHaveSkills",
    "niceToHaveSkills",
    "criticalSkillAreas",
    "evaluationPriorities",
    "analysisDepth",
    "candidateTimeLimit",
    "scenarioPreference",
    "wantsCustomScenario",
    "customScenarioText",
    "customScenarioGoal",
    "analysisOutputJson",
    "scenarioBriefJson",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    'cp_' || "id",
    "jobTitle",
    "roleFamily",
    "seniority",
    "jobPostText",
    "firstMonthResponsibilities",
    "successDefinition",
    "techStack",
    "mustHaveSkills",
    "niceToHaveSkills",
    "criticalSkillAreas",
    "evaluationPriorities",
    "analysisDepth",
    "candidateTimeLimit",
    "scenarioPreference",
    "wantsCustomScenario",
    "customScenarioText",
    "customScenarioGoal",
    "analysisOutputJson",
    "analysisOutputJson",
    "createdAt",
    "updatedAt"
FROM "CompanyJobAnalysis";

-- DropTable
DROP TABLE "CompanyJobAnalysis";

-- CreateIndex
CREATE UNIQUE INDEX "CompanyProfile_companyName_key" ON "CompanyProfile"("companyName");

-- CreateIndex
CREATE INDEX "CompanyProfile_sector_idx" ON "CompanyProfile"("sector");

-- CreateIndex
CREATE INDEX "JobAnalysis_companyProfileId_createdAt_idx" ON "JobAnalysis"("companyProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "JobAnalysis_roleFamily_seniority_idx" ON "JobAnalysis"("roleFamily", "seniority");
