ALTER TABLE "CandidateApplication" ADD COLUMN "scenarioPackageId" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "jobAnalysisId" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "companyProfileId" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "applicationSource" TEXT NOT NULL DEFAULT 'FIXED_PRODUCT_FRONTEND';
ALTER TABLE "CandidateApplication" ADD COLUMN "scenarioPackageSnapshotJson" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "dynamicScenarioAnswersJson" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "CandidateApplication" ADD COLUMN "dynamicFollowUpAnswersJson" TEXT NOT NULL DEFAULT '[]';

CREATE INDEX "CandidateApplication_applicationSource_idx" ON "CandidateApplication"("applicationSource");
CREATE INDEX "CandidateApplication_scenarioPackageId_idx" ON "CandidateApplication"("scenarioPackageId");
CREATE INDEX "CandidateApplication_jobAnalysisId_idx" ON "CandidateApplication"("jobAnalysisId");
