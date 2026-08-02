import type {
  GenerationContractSnapshotRecord,
  PrismaClient,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  GenerationContractIdentityError,
  canonicalGenerationContractStringify,
  isGenerationContractIdentityError,
  parseGenerationContractSnapshot,
  type GenerationContractIdentityErrorCode,
  type GenerationContractSnapshot,
} from "@/lib/generation-contract-snapshot";

export type GenerationContractSnapshotPersistenceClient = Pick<
  PrismaClient,
  "generationContractSnapshotRecord"
>;

export type PersistedGenerationContractSnapshot = Readonly<{
  record: GenerationContractSnapshotRecord;
  snapshot: GenerationContractSnapshot;
}>;

export type GenerationContractSnapshotOwnerBinding = Readonly<{
  jobAnalysisId: string;
  companyProfileId: string;
  selectedScenarioId: string;
}>;

/**
 * Content-addressed create-or-verify-exact persistence.
 *
 * The canonical row is only created. A duplicate hash is reusable solely when
 * every persisted identity field and the canonical snapshot bytes match
 * exactly; this module intentionally exposes no update, upsert or delete path.
 */
export async function persistImmutableGenerationContractSnapshot({
  snapshot: rawSnapshot,
  client = prisma,
}: {
  snapshot: unknown;
  client?: GenerationContractSnapshotPersistenceClient;
}): Promise<
  PersistedGenerationContractSnapshot & Readonly<{ created: boolean }>
> {
  const snapshot = parseGenerationContractSnapshot(rawSnapshot);
  const expected = persistedSnapshotValues(snapshot);

  try {
    const record = await client.generationContractSnapshotRecord.create({
      data: expected,
    });
    assertExactPersistedSnapshot({
      record,
      snapshot,
      expectedSnapshotJson: expected.snapshotJson,
      mismatchCode: "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED",
    });
    return { record, snapshot, created: true };
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
  }

  const existing = await client.generationContractSnapshotRecord.findUnique({
    where: { snapshotHash: expected.snapshotHash },
  });
  if (!existing) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED",
      message:
        "Generation contract snapshot identity conflict could not be reconciled.",
      details: [expected.snapshotHash],
    });
  }
  assertExactPersistedSnapshot({
    record: existing,
    snapshot,
    expectedSnapshotJson: expected.snapshotJson,
    mismatchCode: "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED",
  });
  return { record: existing, snapshot, created: false };
}

export async function findGenerationContractSnapshotRecord(
  snapshotHash: string,
  client: GenerationContractSnapshotPersistenceClient = prisma
) {
  return client.generationContractSnapshotRecord.findUnique({
    where: { snapshotHash },
  });
}

/**
 * Recovers and verifies the exact canonical snapshot payload by content hash.
 */
export async function loadImmutableGenerationContractSnapshot({
  snapshotHash,
  client = prisma,
}: {
  snapshotHash: string;
  client?: GenerationContractSnapshotPersistenceClient;
}): Promise<PersistedGenerationContractSnapshot> {
  const record = await findGenerationContractSnapshotRecord(
    snapshotHash,
    client
  );
  if (!record) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_MISSING",
      message: "Persisted generation contract snapshot was not found.",
      details: [snapshotHash],
    });
  }

  const snapshot = parsePersistedSnapshot(record);
  assertExactPersistedSnapshot({
    record,
    snapshot,
    expectedSnapshotJson:
      canonicalGenerationContractStringify(snapshot),
    mismatchCode: "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
  });
  return { record, snapshot };
}

function persistedSnapshotValues(snapshot: GenerationContractSnapshot) {
  return {
    snapshotHash: snapshot.contractIdentity.snapshotHash,
    semanticHash: snapshot.contractIdentity.semanticHash,
    contractVersion: snapshot.contractIdentity.version,
    canonicalHashVersion:
      snapshot.contractIdentity.canonicalHashVersion,
    jobAnalysisId:
      snapshot.currentSourceIdentities.jobAnalysisId,
    companyProfileId:
      snapshot.currentSourceIdentities.companyProfileId,
    selectedScenarioId:
      snapshot.currentSourceIdentities.selectedScenarioSource
        .selectedScenarioId,
    snapshotJson: canonicalGenerationContractStringify(snapshot),
  };
}

export function assertGenerationContractSnapshotOwnerBinding({
  snapshot,
  expected,
  source,
}: {
  snapshot: GenerationContractSnapshot;
  expected: GenerationContractSnapshotOwnerBinding;
  source?: string;
}) {
  if (
    snapshot.currentSourceIdentities.jobAnalysisId !==
    expected.jobAnalysisId
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH",
      message:
        "Generation contract snapshot does not belong to the durable job owner.",
      source,
    });
  }
  if (
    snapshot.currentSourceIdentities.companyProfileId !==
    expected.companyProfileId
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_COMPANY_OWNER_MISMATCH",
      message:
        "Generation contract snapshot does not belong to the durable company owner.",
      source,
    });
  }
  if (
    snapshot.currentSourceIdentities.selectedScenarioSource
      .selectedScenarioId !== expected.selectedScenarioId
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SELECTED_SCENARIO_MISMATCH",
      message:
        "Generation contract snapshot does not match the durable selected-scenario binding.",
      source,
    });
  }
}

function parsePersistedSnapshot(
  record: GenerationContractSnapshotRecord
): GenerationContractSnapshot {
  let rawSnapshot: unknown;
  try {
    rawSnapshot = JSON.parse(record.snapshotJson);
  } catch (error) {
    throw persistedSnapshotMismatch(
      "Persisted generation contract snapshot is not valid JSON.",
      record.snapshotHash,
      error
    );
  }

  try {
    return parseGenerationContractSnapshot(rawSnapshot);
  } catch (error) {
    if (isGenerationContractIdentityError(error)) throw error;
    throw persistedSnapshotMismatch(
      "Persisted generation contract snapshot failed runtime validation.",
      record.snapshotHash,
      error
    );
  }
}

function assertExactPersistedSnapshot({
  record,
  snapshot,
  expectedSnapshotJson,
  mismatchCode,
}: {
  record: GenerationContractSnapshotRecord;
  snapshot: GenerationContractSnapshot;
  expectedSnapshotJson: string;
  mismatchCode: Extract<
    GenerationContractIdentityErrorCode,
    | "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH"
    | "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED"
  >;
}) {
  const expected = persistedSnapshotValues(snapshot);
  if (record.jobAnalysisId !== expected.jobAnalysisId) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH",
      message:
        "Persisted generation contract snapshot job owner does not match its canonical payload.",
      source: `GenerationContractSnapshotRecord:${record.snapshotHash}`,
    });
  }
  if (record.companyProfileId !== expected.companyProfileId) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_COMPANY_OWNER_MISMATCH",
      message:
        "Persisted generation contract snapshot company owner does not match its canonical payload.",
      source: `GenerationContractSnapshotRecord:${record.snapshotHash}`,
    });
  }
  if (record.selectedScenarioId !== expected.selectedScenarioId) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SELECTED_SCENARIO_MISMATCH",
      message:
        "Persisted generation contract snapshot scenario owner does not match its canonical payload.",
      source: `GenerationContractSnapshotRecord:${record.snapshotHash}`,
    });
  }
  const mismatches = [
    record.snapshotHash === expected.snapshotHash
      ? null
      : "snapshotHash",
    record.semanticHash === expected.semanticHash
      ? null
      : "semanticHash",
    record.contractVersion === expected.contractVersion
      ? null
      : "contractVersion",
    record.canonicalHashVersion === expected.canonicalHashVersion
      ? null
      : "canonicalHashVersion",
    record.snapshotJson === expectedSnapshotJson &&
    record.snapshotJson === expected.snapshotJson
      ? null
      : "snapshotJson",
  ].filter((field): field is string => field !== null);

  if (mismatches.length > 0) {
    throw new GenerationContractIdentityError({
      code: mismatchCode,
      message:
        "Persisted generation contract snapshot does not exactly match its content-addressed identity.",
      details: [
        `snapshotHash=${record.snapshotHash}`,
        `mismatchedFields=${mismatches.join(",")}`,
      ],
    });
  }
}

function persistedSnapshotMismatch(
  message: string,
  snapshotHash: string,
  cause?: unknown
) {
  return new GenerationContractIdentityError({
    code: "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
    message,
    details: [snapshotHash],
    cause,
  });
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
