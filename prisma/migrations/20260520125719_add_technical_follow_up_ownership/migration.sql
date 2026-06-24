-- AlterTable
ALTER TABLE "CandidateApplication" ADD COLUMN "followUpAiUsage" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "followUpCriticalDecision" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "followUpReproductionPlan" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "followUpTradeoffChoice" TEXT;

-- AlterTable
ALTER TABLE "Evaluation" ADD COLUMN "ownershipConfidence" TEXT;
