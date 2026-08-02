-- Phase B1.1 cutover. Existing all-null lineage is classified once, during
-- migration. After this point omitted lineage defaults to SNAPSHOT_BOUND and
-- therefore fails the complete-lineage CHECK instead of becoming historical.
PRAGMA foreign_keys=OFF;

CREATE TABLE "_B11GenerationContractMigrationGuard" (
    "ok" INTEGER NOT NULL CHECK ("ok" = 1)
);

CREATE TABLE "new_GenerationContractSnapshotRecord" (
    "snapshotHash" TEXT NOT NULL PRIMARY KEY,
    "semanticHash" TEXT NOT NULL,
    "contractVersion" TEXT NOT NULL,
    "canonicalHashVersion" TEXT NOT NULL,
    "jobAnalysisId" TEXT NOT NULL,
    "companyProfileId" TEXT NOT NULL,
    "selectedScenarioId" TEXT NOT NULL,
    "snapshotJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GenerationContractSnapshotRecord_canonical_payload_check"
      CHECK (
        CASE
          WHEN json_valid("snapshotJson") = 1
          THEN
            length("snapshotHash") = 64
            AND "snapshotHash" NOT GLOB '*[^0-9a-f]*'
            AND length("semanticHash") = 64
            AND "semanticHash" NOT GLOB '*[^0-9a-f]*'
            AND length(
              trim(
                "contractVersion",
                ' ' || char(9) || char(10) || char(13)
              )
            ) > 0
            AND length(
              trim(
                "canonicalHashVersion",
                ' ' || char(9) || char(10) || char(13)
              )
            ) > 0
            AND length(trim("jobAnalysisId")) > 0
            AND length(trim("companyProfileId")) > 0
            AND length(trim("selectedScenarioId")) > 0
            AND "snapshotHash" IS
              json_extract(
                "snapshotJson",
                '$.contractIdentity.snapshotHash'
              )
            AND "semanticHash" IS
              json_extract(
                "snapshotJson",
                '$.contractIdentity.semanticHash'
              )
            AND "contractVersion" IS
              json_extract(
                "snapshotJson",
                '$.contractIdentity.version'
              )
            AND "canonicalHashVersion" IS
              json_extract(
                "snapshotJson",
                '$.contractIdentity.canonicalHashVersion'
              )
            AND "jobAnalysisId" IS
              json_extract(
                "snapshotJson",
                '$.currentSourceIdentities.jobAnalysisId'
              )
            AND "companyProfileId" IS
              json_extract(
                "snapshotJson",
                '$.currentSourceIdentities.companyProfileId'
              )
            AND "selectedScenarioId" IS
              json_extract(
                "snapshotJson",
                '$.currentSourceIdentities.selectedScenarioSource.selectedScenarioId'
              )
          ELSE 0
        END
      )
);

INSERT INTO "new_GenerationContractSnapshotRecord" (
    "snapshotHash",
    "semanticHash",
    "contractVersion",
    "canonicalHashVersion",
    "jobAnalysisId",
    "companyProfileId",
    "selectedScenarioId",
    "snapshotJson",
    "createdAt"
)
SELECT
    "snapshotHash",
    "semanticHash",
    "contractVersion",
    "canonicalHashVersion",
    json_extract(
      "snapshotJson",
      '$.currentSourceIdentities.jobAnalysisId'
    ),
    json_extract(
      "snapshotJson",
      '$.currentSourceIdentities.companyProfileId'
    ),
    json_extract(
      "snapshotJson",
      '$.currentSourceIdentities.selectedScenarioSource.selectedScenarioId'
    ),
    "snapshotJson",
    "createdAt"
FROM "GenerationContractSnapshotRecord";

DROP TABLE "GenerationContractSnapshotRecord";
ALTER TABLE "new_GenerationContractSnapshotRecord"
  RENAME TO "GenerationContractSnapshotRecord";

CREATE INDEX "GenerationContractSnapshotRecord_semanticHash_idx"
  ON "GenerationContractSnapshotRecord"("semanticHash");
CREATE INDEX "GenerationContractSnapshotRecord_jobAnalysisId_idx"
  ON "GenerationContractSnapshotRecord"("jobAnalysisId");
CREATE INDEX "GenerationContractSnapshotRecord_companyProfileId_idx"
  ON "GenerationContractSnapshotRecord"("companyProfileId");
CREATE INDEX "GenerationContractSnapshotRecord_selectedScenarioId_idx"
  ON "GenerationContractSnapshotRecord"("selectedScenarioId");

CREATE TABLE "new_ScenarioPackage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobAnalysisId" TEXT NOT NULL,
    "sourceScenarioSuggestionId" TEXT NOT NULL,
    "generationLineageMode" TEXT NOT NULL DEFAULT 'SNAPSHOT_BOUND',
    "generationContractVersion" TEXT,
    "generationContractSemanticHash" TEXT,
    "generationContractSnapshotHash" TEXT,
    "generationExecutionIdentityHash" TEXT,
    "workPackAttemptId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'READY',
    "title" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "scenarioMode" TEXT NOT NULL DEFAULT 'STANDARD_SCENARIO',
    "scenarioType" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "estimatedDurationMinutes" INTEGER NOT NULL,
    "companyContext" TEXT NOT NULL,
    "problemContext" TEXT NOT NULL,
    "reportedProblemJson" TEXT NOT NULL DEFAULT '[]',
    "candidateTask" TEXT NOT NULL,
    "answerFieldsJson" TEXT NOT NULL DEFAULT '[]',
    "measuredSkillAreasJson" TEXT NOT NULL DEFAULT '[]',
    "testedSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "supportingSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "expectedStrongSignalsJson" TEXT NOT NULL DEFAULT '[]',
    "weakSignalsJson" TEXT NOT NULL DEFAULT '[]',
    "followUpQuestionsJson" TEXT NOT NULL DEFAULT '[]',
    "rubricProfile" TEXT NOT NULL,
    "companyExplanation" TEXT NOT NULL,
    "seniorReviewCaseJson" TEXT,
    "candidatePreviewJson" TEXT NOT NULL DEFAULT '{}',
    "companyEvidenceJson" TEXT NOT NULL DEFAULT '{}',
    "scenarioDataPackJson" TEXT,
    "scenarioDataPackEvaluationJson" TEXT,
    "scenarioDataPackVersion" TEXT,
    "scenarioDataPackHash" TEXT,
    "scenarioDataPackGeneratedAt" DATETIME,
    "scenarioDataPackSource" TEXT,
    "preparedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScenarioPackage_generation_lineage_shape_check"
      CHECK (
        (
          "generationLineageMode" = 'LEGACY_PRE_SNAPSHOT'
          AND "generationContractVersion" IS NULL
          AND "generationContractSemanticHash" IS NULL
          AND "generationContractSnapshotHash" IS NULL
          AND "generationExecutionIdentityHash" IS NULL
          AND "workPackAttemptId" IS NULL
        )
        OR
        (
          "generationLineageMode" = 'SNAPSHOT_BOUND'
          AND "generationContractVersion" IS NOT NULL
          AND length(
            trim(
              "generationContractVersion",
              ' ' || char(9) || char(10) || char(13)
            )
          ) > 0
          AND "generationContractSemanticHash" IS NOT NULL
          AND length("generationContractSemanticHash") = 64
          AND "generationContractSemanticHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "generationContractSnapshotHash" IS NOT NULL
          AND length("generationContractSnapshotHash") = 64
          AND "generationContractSnapshotHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "generationExecutionIdentityHash" IS NOT NULL
          AND length("generationExecutionIdentityHash") = 64
          AND "generationExecutionIdentityHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "workPackAttemptId" IS NOT NULL
          AND length(
            trim(
              "workPackAttemptId",
              ' ' || char(9) || char(10) || char(13)
            )
          ) > 0
        )
      ),
    CONSTRAINT "ScenarioPackage_jobAnalysisId_fkey"
      FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackage_generationContractSnapshotHash_fkey"
      FOREIGN KEY ("generationContractSnapshotHash")
      REFERENCES "GenerationContractSnapshotRecord" ("snapshotHash")
      ON DELETE RESTRICT ON UPDATE RESTRICT
);

INSERT INTO "new_ScenarioPackage" (
    "id",
    "jobAnalysisId",
    "sourceScenarioSuggestionId",
    "generationLineageMode",
    "generationContractVersion",
    "generationContractSemanticHash",
    "generationContractSnapshotHash",
    "generationExecutionIdentityHash",
    "workPackAttemptId",
    "status",
    "title",
    "variant",
    "scenarioMode",
    "scenarioType",
    "difficulty",
    "estimatedDurationMinutes",
    "companyContext",
    "problemContext",
    "reportedProblemJson",
    "candidateTask",
    "answerFieldsJson",
    "measuredSkillAreasJson",
    "testedSkillsJson",
    "supportingSkillsJson",
    "expectedStrongSignalsJson",
    "weakSignalsJson",
    "followUpQuestionsJson",
    "rubricProfile",
    "companyExplanation",
    "seniorReviewCaseJson",
    "candidatePreviewJson",
    "companyEvidenceJson",
    "scenarioDataPackJson",
    "scenarioDataPackEvaluationJson",
    "scenarioDataPackVersion",
    "scenarioDataPackHash",
    "scenarioDataPackGeneratedAt",
    "scenarioDataPackSource",
    "preparedAt",
    "publishedAt",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    "jobAnalysisId",
    "sourceScenarioSuggestionId",
    CASE
      WHEN
        "generationContractVersion" IS NULL
        AND "generationContractSemanticHash" IS NULL
        AND "generationContractSnapshotHash" IS NULL
        AND "generationExecutionIdentityHash" IS NULL
        AND "workPackAttemptId" IS NULL
      THEN 'LEGACY_PRE_SNAPSHOT'
      WHEN
        "generationContractVersion" IS NOT NULL
        AND "generationContractSemanticHash" IS NOT NULL
        AND "generationContractSnapshotHash" IS NOT NULL
        AND "generationExecutionIdentityHash" IS NOT NULL
        AND "workPackAttemptId" IS NOT NULL
      THEN 'SNAPSHOT_BOUND'
      ELSE 'INVALID_PARTIAL_LINEAGE'
    END,
    "generationContractVersion",
    "generationContractSemanticHash",
    "generationContractSnapshotHash",
    "generationExecutionIdentityHash",
    "workPackAttemptId",
    "status",
    "title",
    "variant",
    "scenarioMode",
    "scenarioType",
    "difficulty",
    "estimatedDurationMinutes",
    "companyContext",
    "problemContext",
    "reportedProblemJson",
    "candidateTask",
    "answerFieldsJson",
    "measuredSkillAreasJson",
    "testedSkillsJson",
    "supportingSkillsJson",
    "expectedStrongSignalsJson",
    "weakSignalsJson",
    "followUpQuestionsJson",
    "rubricProfile",
    "companyExplanation",
    "seniorReviewCaseJson",
    "candidatePreviewJson",
    "companyEvidenceJson",
    "scenarioDataPackJson",
    "scenarioDataPackEvaluationJson",
    "scenarioDataPackVersion",
    "scenarioDataPackHash",
    "scenarioDataPackGeneratedAt",
    "scenarioDataPackSource",
    "preparedAt",
    "publishedAt",
    "createdAt",
    "updatedAt"
FROM "ScenarioPackage";

DROP TABLE "ScenarioPackage";
ALTER TABLE "new_ScenarioPackage" RENAME TO "ScenarioPackage";

CREATE UNIQUE INDEX "ScenarioPackage_jobAnalysisId_key"
  ON "ScenarioPackage"("jobAnalysisId");
CREATE INDEX "ScenarioPackage_status_idx"
  ON "ScenarioPackage"("status");
CREATE INDEX "ScenarioPackage_sourceScenarioSuggestionId_idx"
  ON "ScenarioPackage"("sourceScenarioSuggestionId");
CREATE INDEX "ScenarioPackage_generationContractSnapshotHash_idx"
  ON "ScenarioPackage"("generationContractSnapshotHash");
CREATE INDEX "ScenarioPackage_workPackAttemptId_idx"
  ON "ScenarioPackage"("workPackAttemptId");

CREATE TABLE "new_ScenarioPackageStaging" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stagingKey" TEXT NOT NULL,
    "stagingPayloadVersion" TEXT NOT NULL,
    "jobAnalysisId" TEXT NOT NULL,
    "scenarioSuggestionId" TEXT NOT NULL,
    "generationLineageMode" TEXT NOT NULL DEFAULT 'SNAPSHOT_BOUND',
    "generationContractVersion" TEXT,
    "generationContractSemanticHash" TEXT,
    "generationContractSnapshotHash" TEXT,
    "generationExecutionIdentityHash" TEXT,
    "workPackAttemptId" TEXT,
    "selectedScenarioGenerationKey" TEXT NOT NULL,
    "selectedScenarioInputHash" TEXT NOT NULL,
    "approvedJobContextHash" TEXT,
    "approvedEvaluationPlanHash" TEXT,
    "promptVersion" TEXT NOT NULL,
    "schemaVersion" TEXT NOT NULL,
    "compilerVersion" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'VALIDATED',
    "caseId" TEXT NOT NULL,
    "caseHash" TEXT NOT NULL,
    "packHash" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "cacheStatus" TEXT NOT NULL,
    "preparedPackageJson" TEXT NOT NULL,
    "originGenerationEventId" TEXT,
    "originDebugEventIdsJson" TEXT NOT NULL DEFAULT '[]',
    "validatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "committedScenarioPackageId" TEXT,
    "committedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScenarioPackageStaging_generation_lineage_shape_check"
      CHECK (
        (
          "generationLineageMode" = 'LEGACY_PRE_SNAPSHOT'
          AND "generationContractVersion" IS NULL
          AND "generationContractSemanticHash" IS NULL
          AND "generationContractSnapshotHash" IS NULL
          AND "generationExecutionIdentityHash" IS NULL
          AND "workPackAttemptId" IS NULL
        )
        OR
        (
          "generationLineageMode" = 'SNAPSHOT_BOUND'
          AND "generationContractVersion" IS NOT NULL
          AND length(
            trim(
              "generationContractVersion",
              ' ' || char(9) || char(10) || char(13)
            )
          ) > 0
          AND "generationContractSemanticHash" IS NOT NULL
          AND length("generationContractSemanticHash") = 64
          AND "generationContractSemanticHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "generationContractSnapshotHash" IS NOT NULL
          AND length("generationContractSnapshotHash") = 64
          AND "generationContractSnapshotHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "generationExecutionIdentityHash" IS NOT NULL
          AND length("generationExecutionIdentityHash") = 64
          AND "generationExecutionIdentityHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "workPackAttemptId" IS NOT NULL
          AND length(
            trim(
              "workPackAttemptId",
              ' ' || char(9) || char(10) || char(13)
            )
          ) > 0
        )
      ),
    CONSTRAINT "ScenarioPackageStaging_jobAnalysisId_fkey"
      FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackageStaging_scenarioSuggestionId_fkey"
      FOREIGN KEY ("scenarioSuggestionId") REFERENCES "ScenarioSuggestion" ("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackageStaging_generationContractSnapshotHash_fkey"
      FOREIGN KEY ("generationContractSnapshotHash")
      REFERENCES "GenerationContractSnapshotRecord" ("snapshotHash")
      ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "ScenarioPackageStaging_committedScenarioPackageId_fkey"
      FOREIGN KEY ("committedScenarioPackageId")
      REFERENCES "ScenarioPackage" ("id")
      ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_ScenarioPackageStaging" (
    "id",
    "stagingKey",
    "stagingPayloadVersion",
    "jobAnalysisId",
    "scenarioSuggestionId",
    "generationLineageMode",
    "generationContractVersion",
    "generationContractSemanticHash",
    "generationContractSnapshotHash",
    "generationExecutionIdentityHash",
    "workPackAttemptId",
    "selectedScenarioGenerationKey",
    "selectedScenarioInputHash",
    "approvedJobContextHash",
    "approvedEvaluationPlanHash",
    "promptVersion",
    "schemaVersion",
    "compilerVersion",
    "status",
    "caseId",
    "caseHash",
    "packHash",
    "source",
    "cacheStatus",
    "preparedPackageJson",
    "originGenerationEventId",
    "originDebugEventIdsJson",
    "validatedAt",
    "committedScenarioPackageId",
    "committedAt",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    "stagingKey",
    "stagingPayloadVersion",
    "jobAnalysisId",
    "scenarioSuggestionId",
    CASE
      WHEN
        "generationContractVersion" IS NULL
        AND "generationContractSemanticHash" IS NULL
        AND "generationContractSnapshotHash" IS NULL
        AND "generationExecutionIdentityHash" IS NULL
        AND "workPackAttemptId" IS NULL
      THEN 'LEGACY_PRE_SNAPSHOT'
      WHEN
        "generationContractVersion" IS NOT NULL
        AND "generationContractSemanticHash" IS NOT NULL
        AND "generationContractSnapshotHash" IS NOT NULL
        AND "generationExecutionIdentityHash" IS NOT NULL
        AND "workPackAttemptId" IS NOT NULL
      THEN 'SNAPSHOT_BOUND'
      ELSE 'INVALID_PARTIAL_LINEAGE'
    END,
    "generationContractVersion",
    "generationContractSemanticHash",
    "generationContractSnapshotHash",
    "generationExecutionIdentityHash",
    "workPackAttemptId",
    "selectedScenarioGenerationKey",
    "selectedScenarioInputHash",
    "approvedJobContextHash",
    "approvedEvaluationPlanHash",
    "promptVersion",
    "schemaVersion",
    "compilerVersion",
    "status",
    "caseId",
    "caseHash",
    "packHash",
    "source",
    "cacheStatus",
    "preparedPackageJson",
    "originGenerationEventId",
    "originDebugEventIdsJson",
    "validatedAt",
    "committedScenarioPackageId",
    "committedAt",
    "createdAt",
    "updatedAt"
FROM "ScenarioPackageStaging";

DROP TABLE "ScenarioPackageStaging";
ALTER TABLE "new_ScenarioPackageStaging"
  RENAME TO "ScenarioPackageStaging";

CREATE UNIQUE INDEX "ScenarioPackageStaging_stagingKey_key"
  ON "ScenarioPackageStaging"("stagingKey");
CREATE UNIQUE INDEX "ScenarioPackageStaging_committedScenarioPackageId_key"
  ON "ScenarioPackageStaging"("committedScenarioPackageId");
CREATE INDEX "ScenarioPackageStaging_jobAnalysisId_idx"
  ON "ScenarioPackageStaging"("jobAnalysisId");
CREATE INDEX "ScenarioPackageStaging_scenarioSuggestionId_idx"
  ON "ScenarioPackageStaging"("scenarioSuggestionId");
CREATE INDEX "ScenarioPackageStaging_status_idx"
  ON "ScenarioPackageStaging"("status");
CREATE INDEX "ScenarioPackageStaging_generationContractSnapshotHash_idx"
  ON "ScenarioPackageStaging"("generationContractSnapshotHash");
CREATE INDEX "ScenarioPackageStaging_workPackAttemptId_idx"
  ON "ScenarioPackageStaging"("workPackAttemptId");

CREATE TABLE "new_ScenarioPackageGenerationFlight" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "flightKey" TEXT NOT NULL,
    "stagingKey" TEXT NOT NULL,
    "jobAnalysisId" TEXT NOT NULL,
    "scenarioSuggestionId" TEXT NOT NULL,
    "generationLineageMode" TEXT NOT NULL DEFAULT 'SNAPSHOT_BOUND',
    "generationContractVersion" TEXT,
    "generationContractSemanticHash" TEXT,
    "generationContractSnapshotHash" TEXT,
    "generationExecutionIdentityHash" TEXT,
    "workPackAttemptId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "ownerToken" TEXT,
    "attemptNumber" INTEGER NOT NULL DEFAULT 1,
    "leaseExpiresAt" DATETIME,
    "heartbeatAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stagingId" TEXT,
    "scenarioPackageId" TEXT,
    "originGenerationEventId" TEXT,
    "completedAt" DATETIME,
    "failedAt" DATETIME,
    "lastErrorCode" TEXT,
    "lastErrorPhase" TEXT,
    "lastErrorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScenarioPackageGenerationFlight_generation_lineage_shape_check"
      CHECK (
        (
          "generationLineageMode" = 'LEGACY_PRE_SNAPSHOT'
          AND "generationContractVersion" IS NULL
          AND "generationContractSemanticHash" IS NULL
          AND "generationContractSnapshotHash" IS NULL
          AND "generationExecutionIdentityHash" IS NULL
          AND "workPackAttemptId" IS NULL
        )
        OR
        (
          "generationLineageMode" = 'SNAPSHOT_BOUND'
          AND "generationContractVersion" IS NOT NULL
          AND length(
            trim(
              "generationContractVersion",
              ' ' || char(9) || char(10) || char(13)
            )
          ) > 0
          AND "generationContractSemanticHash" IS NOT NULL
          AND length("generationContractSemanticHash") = 64
          AND "generationContractSemanticHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "generationContractSnapshotHash" IS NOT NULL
          AND length("generationContractSnapshotHash") = 64
          AND "generationContractSnapshotHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "generationExecutionIdentityHash" IS NOT NULL
          AND length("generationExecutionIdentityHash") = 64
          AND "generationExecutionIdentityHash"
            NOT GLOB '*[^0-9a-f]*'
          AND "workPackAttemptId" IS NOT NULL
          AND length(
            trim(
              "workPackAttemptId",
              ' ' || char(9) || char(10) || char(13)
            )
          ) > 0
        )
      ),
    CONSTRAINT "ScenarioPackageGenerationFlight_jobAnalysisId_fkey"
      FOREIGN KEY ("jobAnalysisId") REFERENCES "JobAnalysis" ("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackageGenerationFlight_scenarioSuggestionId_fkey"
      FOREIGN KEY ("scenarioSuggestionId") REFERENCES "ScenarioSuggestion" ("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackageGenerationFlight_generationContractSnapshotHash_fkey"
      FOREIGN KEY ("generationContractSnapshotHash")
      REFERENCES "GenerationContractSnapshotRecord" ("snapshotHash")
      ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "ScenarioPackageGenerationFlight_stagingId_fkey"
      FOREIGN KEY ("stagingId") REFERENCES "ScenarioPackageStaging" ("id")
      ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ScenarioPackageGenerationFlight_scenarioPackageId_fkey"
      FOREIGN KEY ("scenarioPackageId") REFERENCES "ScenarioPackage" ("id")
      ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_ScenarioPackageGenerationFlight" (
    "id",
    "flightKey",
    "stagingKey",
    "jobAnalysisId",
    "scenarioSuggestionId",
    "generationLineageMode",
    "generationContractVersion",
    "generationContractSemanticHash",
    "generationContractSnapshotHash",
    "generationExecutionIdentityHash",
    "workPackAttemptId",
    "status",
    "ownerToken",
    "attemptNumber",
    "leaseExpiresAt",
    "heartbeatAt",
    "startedAt",
    "stagingId",
    "scenarioPackageId",
    "originGenerationEventId",
    "completedAt",
    "failedAt",
    "lastErrorCode",
    "lastErrorPhase",
    "lastErrorMessage",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    "flightKey",
    "stagingKey",
    "jobAnalysisId",
    "scenarioSuggestionId",
    CASE
      WHEN
        "generationContractVersion" IS NULL
        AND "generationContractSemanticHash" IS NULL
        AND "generationContractSnapshotHash" IS NULL
        AND "generationExecutionIdentityHash" IS NULL
        AND "workPackAttemptId" IS NULL
      THEN 'LEGACY_PRE_SNAPSHOT'
      WHEN
        "generationContractVersion" IS NOT NULL
        AND "generationContractSemanticHash" IS NOT NULL
        AND "generationContractSnapshotHash" IS NOT NULL
        AND "generationExecutionIdentityHash" IS NOT NULL
        AND "workPackAttemptId" IS NOT NULL
      THEN 'SNAPSHOT_BOUND'
      ELSE 'INVALID_PARTIAL_LINEAGE'
    END,
    "generationContractVersion",
    "generationContractSemanticHash",
    "generationContractSnapshotHash",
    "generationExecutionIdentityHash",
    "workPackAttemptId",
    "status",
    "ownerToken",
    "attemptNumber",
    "leaseExpiresAt",
    "heartbeatAt",
    "startedAt",
    "stagingId",
    "scenarioPackageId",
    "originGenerationEventId",
    "completedAt",
    "failedAt",
    "lastErrorCode",
    "lastErrorPhase",
    "lastErrorMessage",
    "createdAt",
    "updatedAt"
FROM "ScenarioPackageGenerationFlight";

DROP TABLE "ScenarioPackageGenerationFlight";
ALTER TABLE "new_ScenarioPackageGenerationFlight"
  RENAME TO "ScenarioPackageGenerationFlight";

CREATE UNIQUE INDEX "ScenarioPackageGenerationFlight_flightKey_key"
  ON "ScenarioPackageGenerationFlight"("flightKey");
CREATE INDEX "ScenarioPackageGenerationFlight_jobAnalysisId_idx"
  ON "ScenarioPackageGenerationFlight"("jobAnalysisId");
CREATE INDEX "ScenarioPackageGenerationFlight_scenarioSuggestionId_idx"
  ON "ScenarioPackageGenerationFlight"("scenarioSuggestionId");
CREATE INDEX "ScenarioPackageGenerationFlight_status_idx"
  ON "ScenarioPackageGenerationFlight"("status");
CREATE INDEX "ScenarioPackageGenerationFlight_leaseExpiresAt_idx"
  ON "ScenarioPackageGenerationFlight"("leaseExpiresAt");
CREATE INDEX "ScenarioPackageGenerationFlight_generationContractSnapshotHash_idx"
  ON "ScenarioPackageGenerationFlight"("generationContractSnapshotHash");
CREATE INDEX "ScenarioPackageGenerationFlight_workPackAttemptId_idx"
  ON "ScenarioPackageGenerationFlight"("workPackAttemptId");

-- Complete bound lineage must mechanically agree with immutable snapshot owner
-- and identity columns. The guard table converts any bad row into a migration
-- failure instead of silently reclassifying it.
INSERT INTO "_B11GenerationContractMigrationGuard" ("ok")
SELECT 0
WHERE EXISTS (
  SELECT 1
  FROM "GenerationContractSnapshotRecord" AS snapshot
  LEFT JOIN "JobAnalysis" AS job
    ON job."id" = snapshot."jobAnalysisId"
  LEFT JOIN "ScenarioSuggestion" AS scenario
    ON scenario."id" = snapshot."selectedScenarioId"
  WHERE job."id" IS NULL
    OR job."companyProfileId" <> snapshot."companyProfileId"
    OR scenario."id" IS NULL
    OR scenario."jobAnalysisId" <> snapshot."jobAnalysisId"
);

-- A pre-existing bound package is admitted through the cutover only when its
-- committed staging row and canonical prepared payload still bind the same
-- durable job/scenario, snapshot, execution attempt and generated pack.
INSERT INTO "_B11GenerationContractMigrationGuard" ("ok")
SELECT 0
WHERE EXISTS (
  SELECT 1
  FROM "ScenarioPackage" AS package
  LEFT JOIN "ScenarioPackageStaging" AS staging
    ON staging."committedScenarioPackageId" = package."id"
      AND staging."status" = 'COMMITTED'
  WHERE package."generationLineageMode" = 'SNAPSHOT_BOUND'
    AND (
      staging."id" IS NULL
      OR staging."generationLineageMode" <> 'SNAPSHOT_BOUND'
      OR staging."jobAnalysisId" <> package."jobAnalysisId"
      OR staging."scenarioSuggestionId" <>
        package."sourceScenarioSuggestionId"
      OR staging."generationContractVersion" <>
        package."generationContractVersion"
      OR staging."generationContractSemanticHash" <>
        package."generationContractSemanticHash"
      OR staging."generationContractSnapshotHash" <>
        package."generationContractSnapshotHash"
      OR staging."generationExecutionIdentityHash" <>
        package."generationExecutionIdentityHash"
      OR staging."workPackAttemptId" <> package."workPackAttemptId"
      OR package."scenarioDataPackHash" IS NULL
      OR staging."packHash" IS NOT package."scenarioDataPackHash"
      OR CASE
        WHEN
          json_valid(staging."preparedPackageJson") = 1
          AND json_valid(package."scenarioDataPackJson") = 1
        THEN
          json_extract(
            staging."preparedPackageJson",
            '$.identity.jobAnalysisId'
          ) IS NOT package."jobAnalysisId"
          OR json_extract(
            staging."preparedPackageJson",
            '$.identity.selectedScenarioId'
          ) IS NOT package."sourceScenarioSuggestionId"
          OR json_extract(
            staging."preparedPackageJson",
            '$.identity.generationContractSnapshotHash'
          ) IS NOT package."generationContractSnapshotHash"
          OR json_extract(
            staging."preparedPackageJson",
            '$.identity.generationExecutionIdentityHash'
          ) IS NOT package."generationExecutionIdentityHash"
          OR json_extract(
            staging."preparedPackageJson",
            '$.generationContract.snapshot.contractIdentity.snapshotHash'
          ) IS NOT package."generationContractSnapshotHash"
          OR json_extract(
            staging."preparedPackageJson",
            '$.generationContract.snapshot.contractIdentity.semanticHash'
          ) IS NOT package."generationContractSemanticHash"
          OR json_extract(
            staging."preparedPackageJson",
            '$.generationContract.snapshot.contractIdentity.version'
          ) IS NOT package."generationContractVersion"
          OR json_extract(
            staging."preparedPackageJson",
            '$.generationContract.executionIdentity.hash'
          ) IS NOT package."generationExecutionIdentityHash"
          OR json_extract(
            staging."preparedPackageJson",
            '$.generationContract.workPackAttemptId'
          ) IS NOT package."workPackAttemptId"
          OR json_extract(
            staging."preparedPackageJson",
            '$.packageFields.jobAnalysisId'
          ) IS NOT package."jobAnalysisId"
          OR json_extract(
            staging."preparedPackageJson",
            '$.packageFields.sourceScenarioSuggestionId'
          ) IS NOT package."sourceScenarioSuggestionId"
          OR json_extract(
            staging."preparedPackageJson",
            '$.publicPack.caseId'
          ) IS NOT staging."caseId"
          OR json_extract(
            staging."preparedPackageJson",
            '$.publicPack.caseHash'
          ) IS NOT staging."caseHash"
          OR json_extract(
            staging."preparedPackageJson",
            '$.publicPack.packHash'
          ) IS NOT staging."packHash"
          OR json_extract(
            package."scenarioDataPackJson",
            '$.caseId'
          ) IS NOT staging."caseId"
          OR json_extract(
            package."scenarioDataPackJson",
            '$.caseHash'
          ) IS NOT staging."caseHash"
          OR json_extract(
            package."scenarioDataPackJson",
            '$.packHash'
          ) IS NOT package."scenarioDataPackHash"
        ELSE 1
      END
    )
);

-- The inverse direction is also required: every pre-existing committed bound
-- staging row must point at the exact bound package it claims to have
-- committed. Orphan/cross-mode committed rows cannot survive the cutover.
INSERT INTO "_B11GenerationContractMigrationGuard" ("ok")
SELECT 0
WHERE EXISTS (
  SELECT 1
  FROM "ScenarioPackageStaging" AS staging
  WHERE staging."generationLineageMode" = 'SNAPSHOT_BOUND'
    AND staging."status" = 'COMMITTED'
    AND (
      staging."committedAt" IS NULL
      OR NOT EXISTS (
        SELECT 1
        FROM "ScenarioPackage" AS package
        WHERE package."id" = staging."committedScenarioPackageId"
          AND package."generationLineageMode" = 'SNAPSHOT_BOUND'
          AND package."jobAnalysisId" IS staging."jobAnalysisId"
          AND package."sourceScenarioSuggestionId"
            IS staging."scenarioSuggestionId"
          AND package."generationContractVersion"
            IS staging."generationContractVersion"
          AND package."generationContractSemanticHash"
            IS staging."generationContractSemanticHash"
          AND package."generationContractSnapshotHash"
            IS staging."generationContractSnapshotHash"
          AND package."generationExecutionIdentityHash"
            IS staging."generationExecutionIdentityHash"
          AND package."workPackAttemptId" IS staging."workPackAttemptId"
          AND package."scenarioDataPackHash" IS staging."packHash"
          AND CASE
            WHEN
              json_valid(staging."preparedPackageJson") = 1
              AND json_valid(package."scenarioDataPackJson") = 1
            THEN
              json_extract(
                staging."preparedPackageJson",
                '$.identity.jobAnalysisId'
              ) IS package."jobAnalysisId"
              AND json_extract(
                staging."preparedPackageJson",
                '$.identity.selectedScenarioId'
              ) IS package."sourceScenarioSuggestionId"
              AND json_extract(
                staging."preparedPackageJson",
                '$.identity.generationContractSnapshotHash'
              ) IS package."generationContractSnapshotHash"
              AND json_extract(
                staging."preparedPackageJson",
                '$.identity.generationExecutionIdentityHash'
              ) IS package."generationExecutionIdentityHash"
              AND json_extract(
                staging."preparedPackageJson",
                '$.generationContract.snapshot.contractIdentity.snapshotHash'
              ) IS package."generationContractSnapshotHash"
              AND json_extract(
                staging."preparedPackageJson",
                '$.generationContract.snapshot.contractIdentity.semanticHash'
              ) IS package."generationContractSemanticHash"
              AND json_extract(
                staging."preparedPackageJson",
                '$.generationContract.snapshot.contractIdentity.version'
              ) IS package."generationContractVersion"
              AND json_extract(
                staging."preparedPackageJson",
                '$.generationContract.executionIdentity.hash'
              ) IS package."generationExecutionIdentityHash"
              AND json_extract(
                staging."preparedPackageJson",
                '$.generationContract.workPackAttemptId'
              ) IS package."workPackAttemptId"
              AND json_extract(
                staging."preparedPackageJson",
                '$.packageFields.jobAnalysisId'
              ) IS package."jobAnalysisId"
              AND json_extract(
                staging."preparedPackageJson",
                '$.packageFields.sourceScenarioSuggestionId'
              ) IS package."sourceScenarioSuggestionId"
              AND json_extract(
                staging."preparedPackageJson",
                '$.publicPack.caseId'
              ) IS staging."caseId"
              AND json_extract(
                staging."preparedPackageJson",
                '$.publicPack.caseHash'
              ) IS staging."caseHash"
              AND json_extract(
                staging."preparedPackageJson",
                '$.publicPack.packHash'
              ) IS staging."packHash"
              AND json_extract(
                package."scenarioDataPackJson",
                '$.caseId'
              ) IS staging."caseId"
              AND json_extract(
                package."scenarioDataPackJson",
                '$.caseHash'
              ) IS staging."caseHash"
              AND json_extract(
                package."scenarioDataPackJson",
                '$.packHash'
              ) IS package."scenarioDataPackHash"
            ELSE 0
          END
      )
    )
);

INSERT INTO "_B11GenerationContractMigrationGuard" ("ok")
SELECT 0
WHERE EXISTS (
  SELECT 1
  FROM "ScenarioPackage" AS package
  JOIN "JobAnalysis" AS job ON job."id" = package."jobAnalysisId"
  LEFT JOIN "GenerationContractSnapshotRecord" AS snapshot
    ON snapshot."snapshotHash" =
      package."generationContractSnapshotHash"
  WHERE package."generationLineageMode" = 'SNAPSHOT_BOUND'
    AND (
      snapshot."snapshotHash" IS NULL
      OR snapshot."jobAnalysisId" <> package."jobAnalysisId"
      OR snapshot."companyProfileId" <> job."companyProfileId"
      OR snapshot."selectedScenarioId" <>
        package."sourceScenarioSuggestionId"
      OR snapshot."contractVersion" <>
        package."generationContractVersion"
      OR snapshot."semanticHash" <>
        package."generationContractSemanticHash"
    )
);

INSERT INTO "_B11GenerationContractMigrationGuard" ("ok")
SELECT 0
WHERE EXISTS (
  SELECT 1
  FROM "ScenarioPackageStaging" AS staging
  JOIN "JobAnalysis" AS job ON job."id" = staging."jobAnalysisId"
  LEFT JOIN "GenerationContractSnapshotRecord" AS snapshot
    ON snapshot."snapshotHash" =
      staging."generationContractSnapshotHash"
  WHERE staging."generationLineageMode" = 'SNAPSHOT_BOUND'
    AND (
      snapshot."snapshotHash" IS NULL
      OR snapshot."jobAnalysisId" <> staging."jobAnalysisId"
      OR snapshot."companyProfileId" <> job."companyProfileId"
      OR snapshot."selectedScenarioId" <>
        staging."scenarioSuggestionId"
      OR snapshot."contractVersion" <>
        staging."generationContractVersion"
      OR snapshot."semanticHash" <>
        staging."generationContractSemanticHash"
    )
);

INSERT INTO "_B11GenerationContractMigrationGuard" ("ok")
SELECT 0
WHERE EXISTS (
  SELECT 1
  FROM "ScenarioPackageGenerationFlight" AS flight
  JOIN "JobAnalysis" AS job ON job."id" = flight."jobAnalysisId"
  LEFT JOIN "GenerationContractSnapshotRecord" AS snapshot
    ON snapshot."snapshotHash" =
      flight."generationContractSnapshotHash"
  WHERE flight."generationLineageMode" = 'SNAPSHOT_BOUND'
    AND (
      snapshot."snapshotHash" IS NULL
      OR snapshot."jobAnalysisId" <> flight."jobAnalysisId"
      OR snapshot."companyProfileId" <> job."companyProfileId"
      OR snapshot."selectedScenarioId" <>
        flight."scenarioSuggestionId"
      OR snapshot."contractVersion" <>
        flight."generationContractVersion"
      OR snapshot."semanticHash" <>
        flight."generationContractSemanticHash"
      OR (
        flight."stagingId" IS NOT NULL
        AND NOT EXISTS (
          SELECT 1
          FROM "ScenarioPackageStaging" AS staging
          WHERE staging."id" = flight."stagingId"
            AND staging."stagingKey" = flight."stagingKey"
            AND staging."jobAnalysisId" = flight."jobAnalysisId"
            AND staging."scenarioSuggestionId" =
              flight."scenarioSuggestionId"
            AND staging."generationLineageMode" = 'SNAPSHOT_BOUND'
            AND staging."generationContractVersion" =
              flight."generationContractVersion"
            AND staging."generationContractSemanticHash" =
              flight."generationContractSemanticHash"
            AND staging."generationContractSnapshotHash" =
              flight."generationContractSnapshotHash"
            AND staging."generationExecutionIdentityHash" =
              flight."generationExecutionIdentityHash"
            AND staging."workPackAttemptId" =
              flight."workPackAttemptId"
        )
      )
      OR (
        flight."scenarioPackageId" IS NOT NULL
        AND NOT EXISTS (
          SELECT 1
          FROM "ScenarioPackage" AS package
          WHERE package."id" = flight."scenarioPackageId"
            AND package."jobAnalysisId" = flight."jobAnalysisId"
            AND package."sourceScenarioSuggestionId" =
              flight."scenarioSuggestionId"
            AND package."generationLineageMode" = 'SNAPSHOT_BOUND'
            AND package."generationContractVersion" =
              flight."generationContractVersion"
            AND package."generationContractSemanticHash" =
              flight."generationContractSemanticHash"
            AND package."generationContractSnapshotHash" =
              flight."generationContractSnapshotHash"
            AND package."generationExecutionIdentityHash" =
              flight."generationExecutionIdentityHash"
            AND package."workPackAttemptId" =
              flight."workPackAttemptId"
        )
      )
    )
);

INSERT INTO "_B11GenerationContractMigrationGuard" ("ok")
SELECT 0 FROM pragma_foreign_key_check LIMIT 1;

DROP TABLE "_B11GenerationContractMigrationGuard";

CREATE TRIGGER "GenerationContractSnapshotRecord_immutable_update"
BEFORE UPDATE ON "GenerationContractSnapshotRecord"
BEGIN
  SELECT RAISE(
    ABORT,
    'GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED'
  );
END;

CREATE TRIGGER "GenerationContractSnapshotRecord_job_owner_insert_guard"
BEFORE INSERT ON "GenerationContractSnapshotRecord"
WHEN NOT EXISTS (
  SELECT 1 FROM "JobAnalysis"
  WHERE "id" = NEW."jobAnalysisId"
)
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH');
END;

CREATE TRIGGER "GenerationContractSnapshotRecord_company_owner_insert_guard"
BEFORE INSERT ON "GenerationContractSnapshotRecord"
WHEN NOT EXISTS (
  SELECT 1 FROM "JobAnalysis"
  WHERE "id" = NEW."jobAnalysisId"
    AND "companyProfileId" = NEW."companyProfileId"
)
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_COMPANY_OWNER_MISMATCH');
END;

CREATE TRIGGER "GenerationContractSnapshotRecord_scenario_owner_insert_guard"
BEFORE INSERT ON "GenerationContractSnapshotRecord"
WHEN NOT EXISTS (
  SELECT 1 FROM "ScenarioSuggestion"
  WHERE "id" = NEW."selectedScenarioId"
    AND "jobAnalysisId" = NEW."jobAnalysisId"
)
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_SELECTED_SCENARIO_MISMATCH');
END;

CREATE TRIGGER "ScenarioPackage_reject_new_legacy_insert"
BEFORE INSERT ON "ScenarioPackage"
WHEN NEW."generationLineageMode" = 'LEGACY_PRE_SNAPSHOT'
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_LEGACY_WRITE_AFTER_CUTOVER');
END;

CREATE TRIGGER "ScenarioPackage_snapshot_owner_insert_guard"
BEFORE INSERT ON "ScenarioPackage"
WHEN NEW."generationLineageMode" = 'SNAPSHOT_BOUND'
  AND NOT EXISTS (
    SELECT 1
    FROM "GenerationContractSnapshotRecord" AS snapshot
    JOIN "JobAnalysis" AS job
      ON job."id" = NEW."jobAnalysisId"
    WHERE snapshot."snapshotHash" =
      NEW."generationContractSnapshotHash"
      AND snapshot."jobAnalysisId" = NEW."jobAnalysisId"
      AND snapshot."companyProfileId" = job."companyProfileId"
      AND snapshot."selectedScenarioId" =
        NEW."sourceScenarioSuggestionId"
      AND snapshot."contractVersion" =
        NEW."generationContractVersion"
      AND snapshot."semanticHash" =
        NEW."generationContractSemanticHash"
  )
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH');
END;

CREATE TRIGGER "ScenarioPackage_generation_content_immutable"
BEFORE UPDATE ON "ScenarioPackage"
WHEN
  OLD."id" IS NOT NEW."id"
  OR OLD."jobAnalysisId" IS NOT NEW."jobAnalysisId"
  OR OLD."sourceScenarioSuggestionId" IS NOT NEW."sourceScenarioSuggestionId"
  OR OLD."generationLineageMode" IS NOT NEW."generationLineageMode"
  OR OLD."generationContractVersion" IS NOT NEW."generationContractVersion"
  OR OLD."generationContractSemanticHash"
    IS NOT NEW."generationContractSemanticHash"
  OR OLD."generationContractSnapshotHash"
    IS NOT NEW."generationContractSnapshotHash"
  OR OLD."generationExecutionIdentityHash"
    IS NOT NEW."generationExecutionIdentityHash"
  OR OLD."workPackAttemptId" IS NOT NEW."workPackAttemptId"
  OR OLD."title" IS NOT NEW."title"
  OR OLD."variant" IS NOT NEW."variant"
  OR OLD."scenarioMode" IS NOT NEW."scenarioMode"
  OR OLD."scenarioType" IS NOT NEW."scenarioType"
  OR OLD."difficulty" IS NOT NEW."difficulty"
  OR OLD."estimatedDurationMinutes" IS NOT NEW."estimatedDurationMinutes"
  OR OLD."companyContext" IS NOT NEW."companyContext"
  OR OLD."problemContext" IS NOT NEW."problemContext"
  OR OLD."reportedProblemJson" IS NOT NEW."reportedProblemJson"
  OR OLD."candidateTask" IS NOT NEW."candidateTask"
  OR OLD."answerFieldsJson" IS NOT NEW."answerFieldsJson"
  OR OLD."measuredSkillAreasJson" IS NOT NEW."measuredSkillAreasJson"
  OR OLD."testedSkillsJson" IS NOT NEW."testedSkillsJson"
  OR OLD."supportingSkillsJson" IS NOT NEW."supportingSkillsJson"
  OR OLD."expectedStrongSignalsJson" IS NOT NEW."expectedStrongSignalsJson"
  OR OLD."weakSignalsJson" IS NOT NEW."weakSignalsJson"
  OR OLD."followUpQuestionsJson" IS NOT NEW."followUpQuestionsJson"
  OR OLD."rubricProfile" IS NOT NEW."rubricProfile"
  OR OLD."companyExplanation" IS NOT NEW."companyExplanation"
  OR OLD."seniorReviewCaseJson" IS NOT NEW."seniorReviewCaseJson"
  OR OLD."candidatePreviewJson" IS NOT NEW."candidatePreviewJson"
  OR OLD."companyEvidenceJson" IS NOT NEW."companyEvidenceJson"
  OR OLD."scenarioDataPackJson" IS NOT NEW."scenarioDataPackJson"
  OR OLD."scenarioDataPackEvaluationJson"
    IS NOT NEW."scenarioDataPackEvaluationJson"
  OR OLD."scenarioDataPackVersion" IS NOT NEW."scenarioDataPackVersion"
  OR OLD."scenarioDataPackHash" IS NOT NEW."scenarioDataPackHash"
  OR OLD."scenarioDataPackGeneratedAt"
    IS NOT NEW."scenarioDataPackGeneratedAt"
  OR OLD."scenarioDataPackSource" IS NOT NEW."scenarioDataPackSource"
  OR OLD."preparedAt" IS NOT NEW."preparedAt"
  OR OLD."createdAt" IS NOT NEW."createdAt"
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_GENERATED_CONTENT_IMMUTABLE');
END;

CREATE TRIGGER "ScenarioPackage_legacy_publication_immutable"
BEFORE UPDATE ON "ScenarioPackage"
WHEN OLD."generationLineageMode" = 'LEGACY_PRE_SNAPSHOT'
  AND (
    OLD."status" IS NOT NEW."status"
    OR OLD."publishedAt" IS NOT NEW."publishedAt"
  )
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_LEGACY_WRITE_AFTER_CUTOVER');
END;

CREATE TRIGGER "ScenarioPackageStaging_reject_new_legacy_insert"
BEFORE INSERT ON "ScenarioPackageStaging"
WHEN NEW."generationLineageMode" = 'LEGACY_PRE_SNAPSHOT'
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_LEGACY_WRITE_AFTER_CUTOVER');
END;

CREATE TRIGGER "ScenarioPackageStaging_snapshot_owner_insert_guard"
BEFORE INSERT ON "ScenarioPackageStaging"
WHEN NEW."generationLineageMode" = 'SNAPSHOT_BOUND'
  AND NOT EXISTS (
    SELECT 1
    FROM "GenerationContractSnapshotRecord" AS snapshot
    JOIN "JobAnalysis" AS job
      ON job."id" = NEW."jobAnalysisId"
    WHERE snapshot."snapshotHash" =
      NEW."generationContractSnapshotHash"
      AND snapshot."jobAnalysisId" = NEW."jobAnalysisId"
      AND snapshot."companyProfileId" = job."companyProfileId"
      AND snapshot."selectedScenarioId" =
        NEW."scenarioSuggestionId"
      AND snapshot."contractVersion" =
        NEW."generationContractVersion"
      AND snapshot."semanticHash" =
        NEW."generationContractSemanticHash"
  )
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH');
END;

CREATE TRIGGER "ScenarioPackageStaging_committed_binding_insert_guard"
BEFORE INSERT ON "ScenarioPackageStaging"
WHEN NEW."status" = 'COMMITTED'
  AND (
    NEW."committedScenarioPackageId" IS NULL
    OR NEW."committedAt" IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM "ScenarioPackage" AS package
      WHERE package."id" = NEW."committedScenarioPackageId"
        AND NEW."generationLineageMode" = 'SNAPSHOT_BOUND'
        AND package."generationLineageMode" = 'SNAPSHOT_BOUND'
        AND package."jobAnalysisId" IS NEW."jobAnalysisId"
        AND package."sourceScenarioSuggestionId"
          IS NEW."scenarioSuggestionId"
        AND package."generationContractVersion"
          IS NEW."generationContractVersion"
        AND package."generationContractSemanticHash"
          IS NEW."generationContractSemanticHash"
        AND package."generationContractSnapshotHash"
          IS NEW."generationContractSnapshotHash"
        AND package."generationExecutionIdentityHash"
          IS NEW."generationExecutionIdentityHash"
        AND package."workPackAttemptId" IS NEW."workPackAttemptId"
        AND package."scenarioDataPackHash" IS NEW."packHash"
        AND CASE
          WHEN
            json_valid(NEW."preparedPackageJson") = 1
            AND json_valid(package."scenarioDataPackJson") = 1
          THEN
            json_extract(
              NEW."preparedPackageJson",
              '$.identity.jobAnalysisId'
            ) IS package."jobAnalysisId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.identity.selectedScenarioId'
            ) IS package."sourceScenarioSuggestionId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.identity.generationContractSnapshotHash'
            ) IS package."generationContractSnapshotHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.identity.generationExecutionIdentityHash'
            ) IS package."generationExecutionIdentityHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.snapshot.contractIdentity.snapshotHash'
            ) IS package."generationContractSnapshotHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.snapshot.contractIdentity.semanticHash'
            ) IS package."generationContractSemanticHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.snapshot.contractIdentity.version'
            ) IS package."generationContractVersion"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.executionIdentity.hash'
            ) IS package."generationExecutionIdentityHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.workPackAttemptId'
            ) IS package."workPackAttemptId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.packageFields.jobAnalysisId'
            ) IS package."jobAnalysisId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.packageFields.sourceScenarioSuggestionId'
            ) IS package."sourceScenarioSuggestionId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.publicPack.caseId'
            ) IS NEW."caseId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.publicPack.caseHash'
            ) IS NEW."caseHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.publicPack.packHash'
            ) IS NEW."packHash"
            AND json_extract(
              package."scenarioDataPackJson",
              '$.caseId'
            ) IS NEW."caseId"
            AND json_extract(
              package."scenarioDataPackJson",
              '$.caseHash'
            ) IS NEW."caseHash"
            AND json_extract(
              package."scenarioDataPackJson",
              '$.packHash'
            ) IS package."scenarioDataPackHash"
          ELSE 0
        END
    )
  )
BEGIN
  SELECT RAISE(
    ABORT,
    'GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH'
  );
END;

CREATE TRIGGER "ScenarioPackageStaging_committed_binding_update_guard"
BEFORE UPDATE ON "ScenarioPackageStaging"
WHEN NEW."status" = 'COMMITTED'
  AND (
    NEW."committedScenarioPackageId" IS NULL
    OR NEW."committedAt" IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM "ScenarioPackage" AS package
      WHERE package."id" = NEW."committedScenarioPackageId"
        AND NEW."generationLineageMode" = 'SNAPSHOT_BOUND'
        AND package."generationLineageMode" = 'SNAPSHOT_BOUND'
        AND package."jobAnalysisId" IS NEW."jobAnalysisId"
        AND package."sourceScenarioSuggestionId"
          IS NEW."scenarioSuggestionId"
        AND package."generationContractVersion"
          IS NEW."generationContractVersion"
        AND package."generationContractSemanticHash"
          IS NEW."generationContractSemanticHash"
        AND package."generationContractSnapshotHash"
          IS NEW."generationContractSnapshotHash"
        AND package."generationExecutionIdentityHash"
          IS NEW."generationExecutionIdentityHash"
        AND package."workPackAttemptId" IS NEW."workPackAttemptId"
        AND package."scenarioDataPackHash" IS NEW."packHash"
        AND CASE
          WHEN
            json_valid(NEW."preparedPackageJson") = 1
            AND json_valid(package."scenarioDataPackJson") = 1
          THEN
            json_extract(
              NEW."preparedPackageJson",
              '$.identity.jobAnalysisId'
            ) IS package."jobAnalysisId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.identity.selectedScenarioId'
            ) IS package."sourceScenarioSuggestionId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.identity.generationContractSnapshotHash'
            ) IS package."generationContractSnapshotHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.identity.generationExecutionIdentityHash'
            ) IS package."generationExecutionIdentityHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.snapshot.contractIdentity.snapshotHash'
            ) IS package."generationContractSnapshotHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.snapshot.contractIdentity.semanticHash'
            ) IS package."generationContractSemanticHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.snapshot.contractIdentity.version'
            ) IS package."generationContractVersion"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.executionIdentity.hash'
            ) IS package."generationExecutionIdentityHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.generationContract.workPackAttemptId'
            ) IS package."workPackAttemptId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.packageFields.jobAnalysisId'
            ) IS package."jobAnalysisId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.packageFields.sourceScenarioSuggestionId'
            ) IS package."sourceScenarioSuggestionId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.publicPack.caseId'
            ) IS NEW."caseId"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.publicPack.caseHash'
            ) IS NEW."caseHash"
            AND json_extract(
              NEW."preparedPackageJson",
              '$.publicPack.packHash'
            ) IS NEW."packHash"
            AND json_extract(
              package."scenarioDataPackJson",
              '$.caseId'
            ) IS NEW."caseId"
            AND json_extract(
              package."scenarioDataPackJson",
              '$.caseHash'
            ) IS NEW."caseHash"
            AND json_extract(
              package."scenarioDataPackJson",
              '$.packHash'
            ) IS package."scenarioDataPackHash"
          ELSE 0
        END
    )
  )
BEGIN
  SELECT RAISE(
    ABORT,
    'GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH'
  );
END;

CREATE TRIGGER "ScenarioPackageStaging_payload_immutable"
BEFORE UPDATE ON "ScenarioPackageStaging"
WHEN
  OLD."id" IS NOT NEW."id"
  OR OLD."stagingKey" IS NOT NEW."stagingKey"
  OR OLD."stagingPayloadVersion" IS NOT NEW."stagingPayloadVersion"
  OR OLD."jobAnalysisId" IS NOT NEW."jobAnalysisId"
  OR OLD."scenarioSuggestionId" IS NOT NEW."scenarioSuggestionId"
  OR OLD."generationLineageMode" IS NOT NEW."generationLineageMode"
  OR OLD."generationContractVersion" IS NOT NEW."generationContractVersion"
  OR OLD."generationContractSemanticHash"
    IS NOT NEW."generationContractSemanticHash"
  OR OLD."generationContractSnapshotHash"
    IS NOT NEW."generationContractSnapshotHash"
  OR OLD."generationExecutionIdentityHash"
    IS NOT NEW."generationExecutionIdentityHash"
  OR OLD."workPackAttemptId" IS NOT NEW."workPackAttemptId"
  OR OLD."selectedScenarioGenerationKey"
    IS NOT NEW."selectedScenarioGenerationKey"
  OR OLD."selectedScenarioInputHash" IS NOT NEW."selectedScenarioInputHash"
  OR OLD."approvedJobContextHash" IS NOT NEW."approvedJobContextHash"
  OR OLD."approvedEvaluationPlanHash"
    IS NOT NEW."approvedEvaluationPlanHash"
  OR OLD."promptVersion" IS NOT NEW."promptVersion"
  OR OLD."schemaVersion" IS NOT NEW."schemaVersion"
  OR OLD."compilerVersion" IS NOT NEW."compilerVersion"
  OR OLD."caseId" IS NOT NEW."caseId"
  OR OLD."caseHash" IS NOT NEW."caseHash"
  OR OLD."packHash" IS NOT NEW."packHash"
  OR OLD."source" IS NOT NEW."source"
  OR OLD."cacheStatus" IS NOT NEW."cacheStatus"
  OR OLD."preparedPackageJson" IS NOT NEW."preparedPackageJson"
  OR OLD."originGenerationEventId" IS NOT NEW."originGenerationEventId"
  OR OLD."originDebugEventIdsJson" IS NOT NEW."originDebugEventIdsJson"
  OR OLD."validatedAt" IS NOT NEW."validatedAt"
  OR OLD."createdAt" IS NOT NEW."createdAt"
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_STAGING_PAYLOAD_IMMUTABLE');
END;

CREATE TRIGGER "ScenarioPackageStaging_committed_state_immutable"
BEFORE UPDATE ON "ScenarioPackageStaging"
WHEN OLD."status" = 'COMMITTED'
  AND (
    OLD."status" IS NOT NEW."status"
    OR OLD."committedScenarioPackageId"
      IS NOT NEW."committedScenarioPackageId"
    OR OLD."committedAt" IS NOT NEW."committedAt"
  )
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_STAGING_PAYLOAD_IMMUTABLE');
END;

CREATE TRIGGER "ScenarioPackageGenerationFlight_reject_new_legacy_insert"
BEFORE INSERT ON "ScenarioPackageGenerationFlight"
WHEN NEW."generationLineageMode" = 'LEGACY_PRE_SNAPSHOT'
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_LEGACY_WRITE_AFTER_CUTOVER');
END;

CREATE TRIGGER "ScenarioPackageGenerationFlight_snapshot_owner_insert_guard"
BEFORE INSERT ON "ScenarioPackageGenerationFlight"
WHEN NEW."generationLineageMode" = 'SNAPSHOT_BOUND'
  AND NOT EXISTS (
    SELECT 1
    FROM "GenerationContractSnapshotRecord" AS snapshot
    JOIN "JobAnalysis" AS job
      ON job."id" = NEW."jobAnalysisId"
    WHERE snapshot."snapshotHash" =
      NEW."generationContractSnapshotHash"
      AND snapshot."jobAnalysisId" = NEW."jobAnalysisId"
      AND snapshot."companyProfileId" = job."companyProfileId"
      AND snapshot."selectedScenarioId" =
        NEW."scenarioSuggestionId"
      AND snapshot."contractVersion" =
        NEW."generationContractVersion"
      AND snapshot."semanticHash" =
        NEW."generationContractSemanticHash"
  )
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH');
END;

CREATE TRIGGER "ScenarioPackageGenerationFlight_linked_rows_insert_guard"
BEFORE INSERT ON "ScenarioPackageGenerationFlight"
WHEN (
    NEW."stagingId" IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM "ScenarioPackageStaging" AS staging
      WHERE staging."id" = NEW."stagingId"
        AND staging."stagingKey" IS NEW."stagingKey"
        AND staging."jobAnalysisId" IS NEW."jobAnalysisId"
        AND staging."scenarioSuggestionId" IS NEW."scenarioSuggestionId"
        AND staging."generationLineageMode" = 'SNAPSHOT_BOUND'
        AND staging."generationContractVersion"
          IS NEW."generationContractVersion"
        AND staging."generationContractSemanticHash"
          IS NEW."generationContractSemanticHash"
        AND staging."generationContractSnapshotHash"
          IS NEW."generationContractSnapshotHash"
        AND staging."generationExecutionIdentityHash"
          IS NEW."generationExecutionIdentityHash"
        AND staging."workPackAttemptId" IS NEW."workPackAttemptId"
    )
  )
  OR (
    NEW."scenarioPackageId" IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM "ScenarioPackage" AS package
      WHERE package."id" = NEW."scenarioPackageId"
        AND package."jobAnalysisId" IS NEW."jobAnalysisId"
        AND package."sourceScenarioSuggestionId"
          IS NEW."scenarioSuggestionId"
        AND package."generationLineageMode" = 'SNAPSHOT_BOUND'
        AND package."generationContractVersion"
          IS NEW."generationContractVersion"
        AND package."generationContractSemanticHash"
          IS NEW."generationContractSemanticHash"
        AND package."generationContractSnapshotHash"
          IS NEW."generationContractSnapshotHash"
        AND package."generationExecutionIdentityHash"
          IS NEW."generationExecutionIdentityHash"
        AND package."workPackAttemptId" IS NEW."workPackAttemptId"
    )
  )
BEGIN
  SELECT RAISE(
    ABORT,
    'GENERATION_CONTRACT_PACKAGE_STAGING_LINEAGE_MISMATCH'
  );
END;

CREATE TRIGGER "ScenarioPackageGenerationFlight_linked_rows_update_guard"
BEFORE UPDATE ON "ScenarioPackageGenerationFlight"
WHEN (
    NEW."stagingId" IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM "ScenarioPackageStaging" AS staging
      WHERE staging."id" = NEW."stagingId"
        AND staging."stagingKey" IS NEW."stagingKey"
        AND staging."jobAnalysisId" IS NEW."jobAnalysisId"
        AND staging."scenarioSuggestionId" IS NEW."scenarioSuggestionId"
        AND staging."generationLineageMode" = 'SNAPSHOT_BOUND'
        AND staging."generationContractVersion"
          IS NEW."generationContractVersion"
        AND staging."generationContractSemanticHash"
          IS NEW."generationContractSemanticHash"
        AND staging."generationContractSnapshotHash"
          IS NEW."generationContractSnapshotHash"
        AND staging."generationExecutionIdentityHash"
          IS NEW."generationExecutionIdentityHash"
        AND staging."workPackAttemptId" IS NEW."workPackAttemptId"
    )
  )
  OR (
    NEW."scenarioPackageId" IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM "ScenarioPackage" AS package
      WHERE package."id" = NEW."scenarioPackageId"
        AND package."jobAnalysisId" IS NEW."jobAnalysisId"
        AND package."sourceScenarioSuggestionId"
          IS NEW."scenarioSuggestionId"
        AND package."generationLineageMode" = 'SNAPSHOT_BOUND'
        AND package."generationContractVersion"
          IS NEW."generationContractVersion"
        AND package."generationContractSemanticHash"
          IS NEW."generationContractSemanticHash"
        AND package."generationContractSnapshotHash"
          IS NEW."generationContractSnapshotHash"
        AND package."generationExecutionIdentityHash"
          IS NEW."generationExecutionIdentityHash"
        AND package."workPackAttemptId" IS NEW."workPackAttemptId"
    )
  )
BEGIN
  SELECT RAISE(
    ABORT,
    'GENERATION_CONTRACT_PACKAGE_STAGING_LINEAGE_MISMATCH'
  );
END;

CREATE TRIGGER "ScenarioPackageGenerationFlight_link_rebind_guard"
BEFORE UPDATE ON "ScenarioPackageGenerationFlight"
WHEN (
    OLD."stagingId" IS NOT NULL
    AND OLD."stagingId" IS NOT NEW."stagingId"
  )
  OR (
    OLD."scenarioPackageId" IS NOT NULL
    AND OLD."scenarioPackageId" IS NOT NEW."scenarioPackageId"
  )
BEGIN
  SELECT RAISE(
    ABORT,
    'GENERATION_CONTRACT_FLIGHT_LINEAGE_IMMUTABLE'
  );
END;

CREATE TRIGGER "ScenarioPackageGenerationFlight_lineage_immutable"
BEFORE UPDATE ON "ScenarioPackageGenerationFlight"
WHEN
  OLD."id" IS NOT NEW."id"
  OR OLD."flightKey" IS NOT NEW."flightKey"
  OR OLD."stagingKey" IS NOT NEW."stagingKey"
  OR OLD."jobAnalysisId" IS NOT NEW."jobAnalysisId"
  OR OLD."scenarioSuggestionId" IS NOT NEW."scenarioSuggestionId"
  OR OLD."generationLineageMode" IS NOT NEW."generationLineageMode"
  OR OLD."generationContractVersion" IS NOT NEW."generationContractVersion"
  OR OLD."generationContractSemanticHash"
    IS NOT NEW."generationContractSemanticHash"
  OR OLD."generationContractSnapshotHash"
    IS NOT NEW."generationContractSnapshotHash"
  OR OLD."generationExecutionIdentityHash"
    IS NOT NEW."generationExecutionIdentityHash"
  OR (
    OLD."workPackAttemptId" IS NOT NEW."workPackAttemptId"
    AND NOT (
      OLD."stagingId" IS NULL
      AND OLD."scenarioPackageId" IS NULL
      AND NEW."stagingId" IS NULL
      AND NEW."scenarioPackageId" IS NULL
      AND NEW."status" = 'RUNNING'
      AND NEW."attemptNumber" = OLD."attemptNumber" + 1
      AND NEW."ownerToken" IS NOT NULL
      AND NEW."leaseExpiresAt" IS NOT NULL
      AND NEW."startedAt" IS NOT NULL
      AND NEW."heartbeatAt" IS NOT NULL
      AND (
        (
          typeof(NEW."leaseExpiresAt") IN ('integer', 'real')
          AND typeof(NEW."startedAt") IN ('integer', 'real')
          AND NEW."leaseExpiresAt" > NEW."startedAt"
        )
        OR
        (
          typeof(NEW."leaseExpiresAt") = 'text'
          AND typeof(NEW."startedAt") = 'text'
          AND julianday(NEW."leaseExpiresAt") >
            julianday(NEW."startedAt")
        )
      )
      AND (
        (
          OLD."status" = 'RUNNING'
          AND OLD."ownerToken" IS NOT NULL
          AND OLD."leaseExpiresAt" IS NOT NULL
          AND (
            (
              typeof(OLD."leaseExpiresAt") IN ('integer', 'real')
              AND OLD."leaseExpiresAt" <=
                CAST(strftime('%s', 'now') AS INTEGER) * 1000
            )
            OR
            (
              typeof(OLD."leaseExpiresAt") = 'text'
              AND julianday(OLD."leaseExpiresAt") <= julianday('now')
            )
          )
        )
        OR
        (
          OLD."status" = 'FAILED'
          AND OLD."ownerToken" IS NULL
          AND OLD."leaseExpiresAt" IS NULL
        )
      )
    )
  )
  OR OLD."createdAt" IS NOT NEW."createdAt"
BEGIN
  SELECT RAISE(ABORT, 'GENERATION_CONTRACT_FLIGHT_LINEAGE_IMMUTABLE');
END;

PRAGMA foreign_keys=ON;
