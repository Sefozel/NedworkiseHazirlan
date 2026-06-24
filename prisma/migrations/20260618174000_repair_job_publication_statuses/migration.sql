-- Repair inconsistent publication statuses after introducing explicit lifecycle.

UPDATE "JobAnalysis"
SET
  "publicationStatus" = 'PUBLISHED',
  "publishedAt" = COALESCE("publishedAt", CURRENT_TIMESTAMP)
WHERE "publicationStatus" != 'UNPUBLISHED_FROM_PUBLIC'
  AND (
    "publishedAt" IS NOT NULL
    OR EXISTS (
      SELECT 1 FROM "CandidateApplication"
      WHERE "CandidateApplication"."jobAnalysisId" = "JobAnalysis"."id"
    )
    OR EXISTS (
      SELECT 1 FROM "ScenarioPackage"
      WHERE "ScenarioPackage"."jobAnalysisId" = "JobAnalysis"."id"
        AND (
          "ScenarioPackage"."status" = 'PUBLISHED'
          OR "ScenarioPackage"."publishedAt" IS NOT NULL
        )
    )
  );

UPDATE "ScenarioPackage"
SET
  "status" = 'PUBLISHED',
  "publishedAt" = COALESCE("publishedAt", CURRENT_TIMESTAMP)
WHERE EXISTS (
  SELECT 1 FROM "JobAnalysis"
  WHERE "JobAnalysis"."id" = "ScenarioPackage"."jobAnalysisId"
    AND "JobAnalysis"."publicationStatus" = 'PUBLISHED'
);

UPDATE "JobAnalysis"
SET
  "publicationStatus" = 'READY_TO_PUBLISH',
  "publishedAt" = NULL
WHERE "publicationStatus" = 'DRAFT'
  AND NOT EXISTS (
    SELECT 1 FROM "CandidateApplication"
    WHERE "CandidateApplication"."jobAnalysisId" = "JobAnalysis"."id"
  )
  AND (
    EXISTS (
      SELECT 1 FROM "ScenarioPackage"
      WHERE "ScenarioPackage"."jobAnalysisId" = "JobAnalysis"."id"
    )
    OR EXISTS (
      SELECT 1 FROM "ScenarioSuggestion"
      WHERE "ScenarioSuggestion"."jobAnalysisId" = "JobAnalysis"."id"
        AND "ScenarioSuggestion"."isSelected" = true
    )
  );
