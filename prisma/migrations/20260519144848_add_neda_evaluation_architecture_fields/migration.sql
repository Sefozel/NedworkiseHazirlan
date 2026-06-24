-- RedefineTables
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Evaluation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "candidateId" TEXT NOT NULL,
    "segment" TEXT NOT NULL,
    "overallFit" INTEGER NOT NULL,
    "evidenceConfidence" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "strengths" TEXT NOT NULL,
    "risks" TEXT NOT NULL,
    "interviewQuestions" TEXT NOT NULL,
    "nedaCandidateCommentShort" TEXT NOT NULL DEFAULT '',
    "nedaCandidateCommentDetailed" TEXT NOT NULL DEFAULT '',
    "targetRoleLevel" TEXT,
    "estimatedCandidateLevel" TEXT,
    "levelFit" TEXT,
    "seniorityExplanation" TEXT NOT NULL DEFAULT '',
    "seniorityInterviewCheckpoints" TEXT NOT NULL DEFAULT '[]',
    "technicalScenarioScore" INTEGER,
    "skillConsistencyScore" INTEGER,
    "githubEvidenceScore" INTEGER,
    "motivationScore" INTEGER,
    "workStyleScore" INTEGER,
    "ownershipScore" INTEGER,
    "aiUsageDeclared" TEXT,
    "aiUsageExplanation" TEXT,
    "ownershipSummary" TEXT,
    "showAiUsageToCompany" BOOLEAN NOT NULL DEFAULT false,
    "evaluationSource" TEXT NOT NULL DEFAULT 'MANUAL',
    "evaluationConfigVersion" TEXT,
    "assessmentPromptVersion" TEXT,
    "reportPromptVersion" TEXT,
    "modelName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Evaluation_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "CandidateApplication" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Evaluation" ("candidateId", "createdAt", "evidenceConfidence", "id", "interviewQuestions", "overallFit", "risks", "segment", "strengths", "summary", "updatedAt") SELECT "candidateId", "createdAt", "evidenceConfidence", "id", "interviewQuestions", "overallFit", "risks", "segment", "strengths", "summary", "updatedAt" FROM "Evaluation";
DROP TABLE "Evaluation";
ALTER TABLE "new_Evaluation" RENAME TO "Evaluation";
CREATE UNIQUE INDEX "Evaluation_candidateId_key" ON "Evaluation"("candidateId");
PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
