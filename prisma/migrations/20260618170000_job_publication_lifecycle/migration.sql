-- Job draft/publication lifecycle

ALTER TABLE "JobAnalysis" ADD COLUMN "publicationStatus" TEXT NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "JobAnalysis" ADD COLUMN "publishedAt" DATETIME;
ALTER TABLE "JobAnalysis" ADD COLUMN "draftStep" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "JobAnalysis" ADD COLUMN "draftInputJson" TEXT NOT NULL DEFAULT '{}';

UPDATE "JobAnalysis"
SET
  "publicationStatus" = 'PUBLISHED',
  "publishedAt" = COALESCE(
    (
      SELECT "publishedAt"
      FROM "ScenarioPackage"
      WHERE "ScenarioPackage"."jobAnalysisId" = "JobAnalysis"."id"
      LIMIT 1
    ),
    CURRENT_TIMESTAMP
  )
WHERE EXISTS (
  SELECT 1
  FROM "ScenarioPackage"
  WHERE "ScenarioPackage"."jobAnalysisId" = "JobAnalysis"."id"
    AND "ScenarioPackage"."status" = 'PUBLISHED'
);

UPDATE "JobAnalysis"
SET "publicationStatus" = 'READY_TO_PUBLISH'
WHERE "publicationStatus" = 'DRAFT'
  AND EXISTS (
    SELECT 1
    FROM "ScenarioPackage"
    WHERE "ScenarioPackage"."jobAnalysisId" = "JobAnalysis"."id"
  );

CREATE INDEX "JobAnalysis_companyProfileId_publicationStatus_updatedAt_idx"
  ON "JobAnalysis"("companyProfileId", "publicationStatus", "updatedAt");
