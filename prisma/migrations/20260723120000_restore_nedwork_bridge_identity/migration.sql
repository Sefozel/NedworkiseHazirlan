-- Persist the external Nedwork identity on both the candidate profile and
-- individual applications. This keeps account linking stable after the
-- one-time signed handoff cookie is consumed.
ALTER TABLE "CandidateProfile" ADD COLUMN "nedworkUserId" TEXT;
ALTER TABLE "CandidateApplication" ADD COLUMN "nedworkUserId" TEXT;

CREATE UNIQUE INDEX "CandidateProfile_nedworkUserId_key"
ON "CandidateProfile"("nedworkUserId");

CREATE INDEX "CandidateApplication_nedworkUserId_idx"
ON "CandidateApplication"("nedworkUserId");
