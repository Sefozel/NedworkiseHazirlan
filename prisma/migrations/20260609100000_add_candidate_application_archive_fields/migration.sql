ALTER TABLE "CandidateApplication" ADD COLUMN "archivedAt" DATETIME;
ALTER TABLE "CandidateApplication" ADD COLUMN "archivedBy" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "archiveReason" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "archiveReasonNote" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "excludedFromReevaluation" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CandidateApplication" ADD COLUMN "isTestApplication" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "CandidateApplication_archivedAt_idx" ON "CandidateApplication"("archivedAt");
CREATE INDEX "CandidateApplication_excludedFromReevaluation_idx" ON "CandidateApplication"("excludedFromReevaluation");
CREATE INDEX "CandidateApplication_isTestApplication_idx" ON "CandidateApplication"("isTestApplication");
