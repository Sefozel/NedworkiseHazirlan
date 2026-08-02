import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@prisma/client";
import { runWithAiDebugWriteBarrier } from "@/lib/ai-debug-write-coordinator";
import { GenerationContractIdentityError } from "@/lib/generation-contract-snapshot";
import {
  SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  ScenarioPackageStagingError,
  type ScenarioPackagePreparedOutput,
  type ScenarioPackageStagingIdentity,
} from "@/lib/scenario-package-staging";

export async function findScenarioPackageStaging(
  stagingKey: string,
  client: PrismaClient = prisma
) {
  return client.scenarioPackageStaging.findUnique({ where: { stagingKey } });
}

export type ScenarioPackageStagingRow = NonNullable<
  Awaited<ReturnType<typeof findScenarioPackageStaging>>
>;

export async function createCanonicalScenarioPackageStaging({
  identity,
  prepared,
  client = prisma,
}: {
  identity: ScenarioPackageStagingIdentity;
  prepared: ScenarioPackagePreparedOutput;
  client?: PrismaClient;
}): Promise<{ row: ScenarioPackageStagingRow; created: boolean }> {
  if (
    !prepared.generationContract ||
    !identity.generationContractSnapshotHash ||
    !identity.generationExecutionIdentityHash
  ) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "Post-cutover scenario package staging requires complete snapshot-bound lineage.",
      source: "createCanonicalScenarioPackageStaging",
    });
  }
  try {
    const row = await runWithAiDebugWriteBarrier(() =>
      client.scenarioPackageStaging.create({
        data: {
          stagingKey: identity.stagingKey,
          stagingPayloadVersion: SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
          jobAnalysisId: identity.jobAnalysisId,
          scenarioSuggestionId: identity.selectedScenarioId,
          generationLineageMode: "SNAPSHOT_BOUND",
          selectedScenarioGenerationKey:
            identity.selectedScenarioGenerationKey,
          selectedScenarioInputHash: identity.selectedScenarioInputHash,
          approvedJobContextHash: identity.approvedJobContextHash,
          approvedEvaluationPlanHash: identity.approvedEvaluationPlanHash,
          promptVersion: identity.promptVersion,
          schemaVersion: identity.schemaVersion,
          compilerVersion: identity.compilerVersion,
          generationContractVersion:
            prepared.generationContract?.snapshot.contractIdentity.version,
          generationContractSemanticHash:
            prepared.generationContract?.snapshot.contractIdentity.semanticHash,
          generationContractSnapshotHash:
            prepared.generationContract?.snapshot.contractIdentity.snapshotHash,
          generationExecutionIdentityHash:
            prepared.generationContract?.executionIdentity.hash,
          workPackAttemptId:
            prepared.generationContract?.workPackAttemptId,
          status: "VALIDATED",
          caseId: prepared.publicPack.caseId,
          caseHash: prepared.publicPack.caseHash,
          packHash: prepared.publicPack.packHash,
          source: prepared.generationMetadata.source,
          cacheStatus: prepared.generationMetadata.cacheStatus,
          preparedPackageJson: JSON.stringify(prepared),
          originGenerationEventId: prepared.originGenerationEventId,
          originDebugEventIdsJson: JSON.stringify(
            prepared.originDebugEventIds
          ),
          validatedAt: new Date(),
        },
      })
    );
    return { row, created: true };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const canonical = await findScenarioPackageStaging(
        identity.stagingKey,
        client
      );
      if (canonical) return { row: canonical, created: false };
    }
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_FAILED",
      message: "Validated Work-pack could not be written to durable staging.",
      stagingKey: identity.stagingKey,
      packHash: prepared.publicPack.packHash,
      cause: error,
    });
  }
}

export async function invalidateScenarioPackageStaging({
  stagingId,
  client = prisma,
}: {
  stagingId: string;
  client?: PrismaClient;
}) {
  try {
    await runWithAiDebugWriteBarrier(() =>
      client.scenarioPackageStaging.updateMany({
        where: {
          id: stagingId,
          status: { in: ["VALIDATED", "INVALIDATED"] },
        },
        data: { status: "INVALIDATED" },
      })
    );
  } catch (error) {
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_FAILED",
      message: "Invalid scenario package staging could not be quarantined.",
      stagingId,
      cause: error,
    });
  }
}

function isUniqueConstraintError(error: unknown) {
  return (
    error !== null &&
    error !== undefined &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
