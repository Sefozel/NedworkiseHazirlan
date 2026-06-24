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
    "ownershipConfidence" TEXT,
    "aiUsageDeclared" TEXT,
    "aiUsageExplanation" TEXT,
    "ownershipSummary" TEXT,
    "showAiUsageToCompany" BOOLEAN NOT NULL DEFAULT false,
    "miniVerificationRequired" BOOLEAN NOT NULL DEFAULT false,
    "miniVerificationPriority" TEXT NOT NULL DEFAULT 'LOW',
    "miniVerificationReason" TEXT NOT NULL DEFAULT '',
    "miniVerificationQuestions" TEXT NOT NULL DEFAULT '[]',
    "miniVerificationStatus" TEXT NOT NULL DEFAULT 'NOT_INVITED',
    "miniVerificationResult" TEXT NOT NULL DEFAULT 'NOT_ASSESSED',
    "miniVerificationNote" TEXT,
    "evaluationSource" TEXT NOT NULL DEFAULT 'MANUAL',
    "evaluationConfigVersion" TEXT,
    "assessmentPromptVersion" TEXT,
    "reportPromptVersion" TEXT,
    "modelName" TEXT,
    "rubricDebugJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Evaluation_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "CandidateApplication" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Evaluation" ("aiUsageDeclared", "aiUsageExplanation", "assessmentPromptVersion", "candidateId", "createdAt", "estimatedCandidateLevel", "evaluationConfigVersion", "evaluationSource", "evidenceConfidence", "githubEvidenceScore", "id", "interviewQuestions", "levelFit", "modelName", "motivationScore", "nedaCandidateCommentDetailed", "nedaCandidateCommentShort", "overallFit", "ownershipConfidence", "ownershipScore", "ownershipSummary", "reportPromptVersion", "risks", "rubricDebugJson", "segment", "seniorityExplanation", "seniorityInterviewCheckpoints", "showAiUsageToCompany", "skillConsistencyScore", "strengths", "summary", "targetRoleLevel", "technicalScenarioScore", "updatedAt", "workStyleScore") SELECT "aiUsageDeclared", "aiUsageExplanation", "assessmentPromptVersion", "candidateId", "createdAt", "estimatedCandidateLevel", "evaluationConfigVersion", "evaluationSource", "evidenceConfidence", "githubEvidenceScore", "id", "interviewQuestions", "levelFit", "modelName", "motivationScore", "nedaCandidateCommentDetailed", "nedaCandidateCommentShort", "overallFit", "ownershipConfidence", "ownershipScore", "ownershipSummary", "reportPromptVersion", "risks", "rubricDebugJson", "segment", "seniorityExplanation", "seniorityInterviewCheckpoints", "showAiUsageToCompany", "skillConsistencyScore", "strengths", "summary", "targetRoleLevel", "technicalScenarioScore", "updatedAt", "workStyleScore" FROM "Evaluation";
DROP TABLE "Evaluation";
ALTER TABLE "new_Evaluation" RENAME TO "Evaluation";
CREATE UNIQUE INDEX "Evaluation_candidateId_key" ON "Evaluation"("candidateId");
PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
