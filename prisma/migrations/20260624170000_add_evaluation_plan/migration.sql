ALTER TABLE "JobAnalysis" ADD COLUMN "evaluationIntent" TEXT NOT NULL DEFAULT 'balanced_evidence';
ALTER TABLE "JobAnalysis" ADD COLUMN "aiEvaluationPlanDraftJson" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "aiEvaluationPlanRunId" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "approvedEvaluationPlanJson" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "evaluationPlanInputHash" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "evaluationPlanApprovedAt" DATETIME;

CREATE INDEX "JobAnalysis_aiEvaluationPlanRunId_idx" ON "JobAnalysis"("aiEvaluationPlanRunId");
CREATE INDEX "JobAnalysis_evaluationIntent_idx" ON "JobAnalysis"("evaluationIntent");
