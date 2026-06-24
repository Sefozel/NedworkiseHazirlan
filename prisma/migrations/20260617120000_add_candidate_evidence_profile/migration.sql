-- Candidate Evidence Profile v1
-- Existing candidate profiles remain valid; all new profile fields are nullable
-- except display defaults that are safe for old rows.

ALTER TABLE "CandidateProfile" ADD COLUMN "location" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "preferredWorkModel" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "salaryExpectationMin" INTEGER;
ALTER TABLE "CandidateProfile" ADD COLUMN "salaryExpectationMax" INTEGER;
ALTER TABLE "CandidateProfile" ADD COLUMN "salaryCurrency" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "salaryVisible" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CandidateProfile" ADD COLUMN "availabilityType" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "availabilityDate" DATETIME;
ALTER TABLE "CandidateProfile" ADD COLUMN "githubUrl" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "linkedinUrl" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "portfolioUrl" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "projectNote" TEXT;
ALTER TABLE "CandidateProfile" ADD COLUMN "updatedAt" DATETIME NOT NULL DEFAULT '1970-01-01 00:00:00';

CREATE TABLE "CandidateReference" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "candidateProfileId" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "company" TEXT,
  "title" TEXT,
  "relationship" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "note" TEXT,
  "sharingConsent" TEXT NOT NULL DEFAULT 'HIDDEN',
  "deletedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CandidateReference_candidateProfileId_fkey"
    FOREIGN KEY ("candidateProfileId") REFERENCES "CandidateProfile" ("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CandidateReference_candidateProfileId_idx" ON "CandidateReference"("candidateProfileId");
CREATE INDEX "CandidateReference_sharingConsent_idx" ON "CandidateReference"("sharingConsent");
CREATE INDEX "CandidateReference_deletedAt_idx" ON "CandidateReference"("deletedAt");
