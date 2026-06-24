-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "shortTitle" TEXT NOT NULL,
    "tagline" TEXT NOT NULL,
    "promise" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "stack" TEXT NOT NULL,
    "evaluationAreas" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Skill" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    CONSTRAINT "Skill_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SkillArea" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    CONSTRAINT "SkillArea_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Scenario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "facts" TEXT NOT NULL,
    "evalPoints" TEXT NOT NULL,
    CONSTRAINT "Scenario_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CandidateApplication" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "linkedinUrl" TEXT,
    "githubUrl" TEXT,
    "experienceLevel" TEXT NOT NULL,
    "selectedSkills" TEXT NOT NULL,
    "scenarioProblemAnalysis" TEXT NOT NULL,
    "scenarioDebuggingApproach" TEXT NOT NULL,
    "scenarioProposedSolution" TEXT NOT NULL,
    "scenarioCodeSnippet" TEXT,
    "githubProjectRepoUrl" TEXT NOT NULL,
    "githubProjectNote" TEXT,
    "motivation" TEXT NOT NULL,
    "workStyleAnswers" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CandidateApplication_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Evaluation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "candidateId" TEXT NOT NULL,
    "segment" TEXT NOT NULL,
    "overallFit" INTEGER NOT NULL,
    "evidenceConfidence" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "strengths" TEXT NOT NULL,
    "risks" TEXT NOT NULL,
    "interviewQuestions" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Evaluation_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "CandidateApplication" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SkillAreaScore" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "evaluationId" TEXT NOT NULL,
    "skillAreaId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    CONSTRAINT "SkillAreaScore_evaluationId_fkey" FOREIGN KEY ("evaluationId") REFERENCES "Evaluation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SkillAreaScore_skillAreaId_fkey" FOREIGN KEY ("skillAreaId") REFERENCES "SkillArea" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Role_slug_key" ON "Role"("slug");

-- CreateIndex
CREATE INDEX "Skill_roleId_groupName_idx" ON "Skill"("roleId", "groupName");

-- CreateIndex
CREATE UNIQUE INDEX "Skill_roleId_name_key" ON "Skill"("roleId", "name");

-- CreateIndex
CREATE INDEX "SkillArea_roleId_idx" ON "SkillArea"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "SkillArea_roleId_key_key" ON "SkillArea"("roleId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "Scenario_roleId_slug_key" ON "Scenario"("roleId", "slug");

-- CreateIndex
CREATE INDEX "CandidateApplication_roleId_appliedAt_idx" ON "CandidateApplication"("roleId", "appliedAt");

-- CreateIndex
CREATE INDEX "CandidateApplication_status_idx" ON "CandidateApplication"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Evaluation_candidateId_key" ON "Evaluation"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "SkillAreaScore_evaluationId_skillAreaId_key" ON "SkillAreaScore"("evaluationId", "skillAreaId");

