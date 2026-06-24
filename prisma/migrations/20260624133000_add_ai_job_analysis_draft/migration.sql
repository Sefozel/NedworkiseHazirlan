ALTER TABLE "JobAnalysis" ADD COLUMN "aiJobAnalysisDraftJson" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "aiJobAnalysisRunId" TEXT;

CREATE INDEX "JobAnalysis_aiJobAnalysisRunId_idx" ON "JobAnalysis"("aiJobAnalysisRunId");
