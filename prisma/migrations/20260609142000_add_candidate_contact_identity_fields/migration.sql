ALTER TABLE "CandidateApplication" ADD COLUMN "normalizedEmail" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "phone" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "normalizedPhone" TEXT;

ALTER TABLE "CandidateProfile" ADD COLUMN "phone" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "normalizedPhone" TEXT;

CREATE INDEX "CandidateApplication_jobAnalysisId_normalizedEmail_idx" ON "CandidateApplication"("jobAnalysisId", "normalizedEmail");
CREATE INDEX "CandidateApplication_jobAnalysisId_normalizedPhone_idx" ON "CandidateApplication"("jobAnalysisId", "normalizedPhone");
CREATE INDEX "CandidateProfile_normalizedPhone_idx" ON "CandidateProfile"("normalizedPhone");
