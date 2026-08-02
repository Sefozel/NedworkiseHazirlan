-- Content-addressed, create-only storage for the exact immutable generation
-- contract snapshot. Historical package lineage remains nullable by design.
CREATE TABLE "GenerationContractSnapshotRecord" (
    "snapshotHash" TEXT NOT NULL PRIMARY KEY,
    "semanticHash" TEXT NOT NULL,
    "contractVersion" TEXT NOT NULL,
    "canonicalHashVersion" TEXT NOT NULL,
    "snapshotJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "GenerationContractSnapshotRecord_semanticHash_idx"
    ON "GenerationContractSnapshotRecord"("semanticHash");

ALTER TABLE "ScenarioPackage"
    ADD COLUMN "generationContractVersion" TEXT;
ALTER TABLE "ScenarioPackage"
    ADD COLUMN "generationContractSemanticHash" TEXT;
ALTER TABLE "ScenarioPackage"
    ADD COLUMN "generationContractSnapshotHash" TEXT
    REFERENCES "GenerationContractSnapshotRecord"("snapshotHash")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ScenarioPackage"
    ADD COLUMN "generationExecutionIdentityHash" TEXT;
ALTER TABLE "ScenarioPackage"
    ADD COLUMN "workPackAttemptId" TEXT;

ALTER TABLE "ScenarioPackageStaging"
    ADD COLUMN "generationContractVersion" TEXT;
ALTER TABLE "ScenarioPackageStaging"
    ADD COLUMN "generationContractSemanticHash" TEXT;
ALTER TABLE "ScenarioPackageStaging"
    ADD COLUMN "generationContractSnapshotHash" TEXT
    REFERENCES "GenerationContractSnapshotRecord"("snapshotHash")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ScenarioPackageStaging"
    ADD COLUMN "generationExecutionIdentityHash" TEXT;
ALTER TABLE "ScenarioPackageStaging"
    ADD COLUMN "workPackAttemptId" TEXT;

ALTER TABLE "ScenarioPackageGenerationFlight"
    ADD COLUMN "generationContractVersion" TEXT;
ALTER TABLE "ScenarioPackageGenerationFlight"
    ADD COLUMN "generationContractSemanticHash" TEXT;
ALTER TABLE "ScenarioPackageGenerationFlight"
    ADD COLUMN "generationContractSnapshotHash" TEXT
    REFERENCES "GenerationContractSnapshotRecord"("snapshotHash")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ScenarioPackageGenerationFlight"
    ADD COLUMN "generationExecutionIdentityHash" TEXT;
ALTER TABLE "ScenarioPackageGenerationFlight"
    ADD COLUMN "workPackAttemptId" TEXT;

CREATE INDEX "ScenarioPackage_generationContractSnapshotHash_idx"
    ON "ScenarioPackage"("generationContractSnapshotHash");
CREATE INDEX "ScenarioPackage_workPackAttemptId_idx"
    ON "ScenarioPackage"("workPackAttemptId");
CREATE INDEX "ScenarioPackageStaging_generationContractSnapshotHash_idx"
    ON "ScenarioPackageStaging"("generationContractSnapshotHash");
CREATE INDEX "ScenarioPackageStaging_workPackAttemptId_idx"
    ON "ScenarioPackageStaging"("workPackAttemptId");
CREATE INDEX "ScenarioPackageGenerationFlight_generationContractSnapshotHash_idx"
    ON "ScenarioPackageGenerationFlight"("generationContractSnapshotHash");
CREATE INDEX "ScenarioPackageGenerationFlight_workPackAttemptId_idx"
    ON "ScenarioPackageGenerationFlight"("workPackAttemptId");

ALTER TABLE "AiDebugEvent"
    ADD COLUMN "workPackAttemptId" TEXT;
CREATE INDEX "AiDebugEvent_workPackAttemptId_idx"
    ON "AiDebugEvent"("workPackAttemptId");
