import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import {
  buildGenerationContractSnapshot,
  canonicalGenerationContractStringify,
  isGenerationContractIdentityError,
} from "../lib/generation-contract-snapshot";
import { TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION } from "../lib/evaluator-provenance";

async function main() {
  const repositoryRoot = resolve(process.cwd());
  const realDevDb = resolve(repositoryRoot, "prisma/dev.db");
  const temporaryDirectory = mkdtempSync(
    resolve(tmpdir(), "neda-generation-contract-persistence-")
  );
  const temporaryDb = resolve(temporaryDirectory, "snapshot-test.db");
  const temporaryDatabaseUrl = `file:${temporaryDb}`;
  assertSafeWriteTarget(temporaryDatabaseUrl, realDevDb);

  try {
    applyMigrationSql(repositoryRoot, temporaryDb);
    process.env.DATABASE_URL = temporaryDatabaseUrl;
    const { PrismaClient } = await import("@prisma/client");
    const {
      loadImmutableGenerationContractSnapshot,
      persistImmutableGenerationContractSnapshot,
    } = await import("../lib/generation-contract-snapshot-db");
    const client = new PrismaClient();
    const concurrentClient = new PrismaClient();

    try {
      await seedSnapshotOwners(client);
      await assertExplicitLineageCutover(client);
      const snapshot = buildFixtureSnapshot();
      const canonicalSnapshotJson =
        canonicalGenerationContractStringify(snapshot);

      const created = await persistImmutableGenerationContractSnapshot({
        snapshot,
        client,
      });
      assert.equal(created.created, true);
      assert.equal(
        created.record.snapshotHash,
        snapshot.contractIdentity.snapshotHash
      );
      assert.equal(created.record.snapshotJson, canonicalSnapshotJson);
      assert.equal(created.record.jobAnalysisId, "job_snapshot_fixture");
      assert.equal(
        created.record.companyProfileId,
        "company_snapshot_fixture"
      );
      assert.equal(
        created.record.selectedScenarioId,
        "scenario_snapshot_fixture"
      );

      const reused = await persistImmutableGenerationContractSnapshot({
        snapshot,
        client,
      });
      assert.equal(reused.created, false);
      assert.equal(
        await client.generationContractSnapshotRecord.count(),
        1,
        "The same content hash must be create-once and reusable."
      );

      const loaded = await loadImmutableGenerationContractSnapshot({
        snapshotHash: snapshot.contractIdentity.snapshotHash,
        client,
      });
      assert.equal(
        canonicalGenerationContractStringify(loaded.snapshot),
        canonicalSnapshotJson
      );
      assert.equal(
        loaded.snapshot.contractIdentity.semanticHash,
        snapshot.contractIdentity.semanticHash
      );

      await assert.rejects(
        () =>
          loadImmutableGenerationContractSnapshot({
            snapshotHash: "f".repeat(64),
            client,
          }),
        (error: unknown) =>
          isGenerationContractIdentityError(error) &&
          error.code === "GENERATION_CONTRACT_SNAPSHOT_MISSING"
      );

      await assert.rejects(
        () =>
          client.$executeRawUnsafe(
            'UPDATE "GenerationContractSnapshotRecord" SET "snapshotJson" = ? WHERE "snapshotHash" = ?',
            `${canonicalSnapshotJson} `,
            snapshot.contractIdentity.snapshotHash
          ),
        /GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED/
      );
      await assert.rejects(
        () =>
          client.$executeRawUnsafe(
            'UPDATE "GenerationContractSnapshotRecord" SET "snapshotHash" = ? WHERE "snapshotHash" = ?',
            "f".repeat(64),
            snapshot.contractIdentity.snapshotHash
          ),
        /GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED/
      );

      await assertSamePayloadConcurrentPersistence({
        client,
        concurrentClient,
        persistImmutableGenerationContractSnapshot,
      });
      await assertMismatchedPayloadConcurrentPersistenceFailsClosed({
        client,
        concurrentClient,
        persistImmutableGenerationContractSnapshot,
      });
    } finally {
      await concurrentClient.$disconnect();
      await client.$disconnect();
    }
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }

  console.log("generation-contract-snapshot-persistence.test.ts PASS");
}

function buildFixtureSnapshot(
  jobTitle = "Frontend Developer"
) {
  return buildGenerationContractSnapshot({
    currentSourceIdentities: {
      jobAnalysisId: "job_snapshot_fixture",
      companyProfileId: "company_snapshot_fixture",
    },
    currentJobFacts: {
      jobTitle,
      rawRoleFamily: "Frontend",
      seniority: "Mid",
      sector: "SaaS",
      companyContext: "B2B workflow platform",
    },
    approvedEvaluationPlanJson: null,
    selectedScenarioFacts: {
      selectedScenarioId: "scenario_snapshot_fixture",
      generationKey: "scenario-generation-fixture",
      selectedScenarioInputHash: "a".repeat(64),
      aiMetadataJson: null,
      title: "Dashboard reliability",
      variant: "BALANCED",
      scenarioType: "WORK_SAMPLE",
      problemContext: "Users observe stale dashboard state.",
      candidateTask: "Diagnose and propose a safe implementation.",
      companyContext: "B2B workflow platform",
      reportedProblems: ["Stale dashboard state"],
      measuredSkillAreas: ["Frontend state management"],
      testedSkills: ["React"],
      supportingSkills: ["TypeScript"],
      difficulty: "MID",
      estimatedDurationMinutes: 30,
      answerFields: ["analysis", "implementation"],
      historicalJobFacts: null,
    },
    trustedEvaluatorSourceLedger: [],
    policyBindings: {
      scenarioWorkPackVersion: "scenario-work-pack-fixture-v1",
      scenarioWorkPackEvaluationVersion:
        "scenario-work-pack-evaluation-fixture-v1",
      scenarioCaseSpecVersion: "scenario-case-fixture-v1",
      evaluatorContractVersion: "evaluator-fixture-v1",
      evaluationFrameworkVersion: "evaluation-framework-fixture-v1",
      approvedEvaluationPlanSchemaVersion: "approved-plan-fixture-v1",
      evaluationApproachMaterialContractVersion:
        "material-contract-fixture-v1",
      candidateEvidenceBudgetVersion: "evidence-budget-fixture-v1",
      candidateEvidenceRedundancyVersion: "redundancy-fixture-v1",
      trustedEvaluatorSourceLedgerVersion:
        TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
      roleCapabilityTaxonomyVersion: "role-taxonomy-fixture-v1",
      assessmentWorkModeResolverVersion: "work-mode-fixture-v1",
      responseModeContractVersion: "response-mode-fixture-v1",
      metricContractVersion: "metric-contract-fixture-v1",
      stagingPayloadVersion: "staging-fixture-v1",
    },
    deterministicDerivations: {
      evaluationApproach: {
        status: "UNRESOLVED",
        resolverVersion: "evaluation-approach-resolver-fixture-v1",
        source: "UNRESOLVED",
        id: null,
        taskClass: null,
      },
      materialContract: {
        status: "UNRESOLVED",
        version: "material-contract-fixture-v1",
        approachId: null,
      },
      canonicalRole: {
        status: "UNRESOLVED",
        resolverVersion: "role-resolver-fixture-v1",
        canonicalRoleFamilyId: null,
        source: "UNRESOLVED",
      },
      taskClass: {
        status: "UNRESOLVED",
        resolverVersion: "task-class-resolver-fixture-v1",
        taskClass: null,
        source: "UNRESOLVED",
      },
      candidateEvidenceDifficulty: {
        status: "RESOLVED",
        resolverVersion: "evidence-budget-fixture-v1",
        source: "SELECTED_SCENARIO_VARIANT",
        value: "balanced",
      },
    },
    securityAndVisibilityBindings: {
      candidateArtifactPolicyVersion: "artifact-policy-fixture-v1",
      candidateArtifactEvidenceContractVersion:
        "artifact-evidence-fixture-v1",
      candidateArtifactSemanticGateVersion: "semantic-gate-fixture-v1",
      logicalEvidenceIdentifierContractVersion:
        "logical-identifier-fixture-v1",
      logicalEvidenceCanonicalizerVersion:
        "logical-canonicalizer-fixture-v1",
      questionEvidenceClosureVersion: "question-closure-fixture-v1",
      evaluatorIntegrityVersion: "evaluator-integrity-fixture-v1",
      repairPatchVersion: "repair-patch-fixture-v1",
      downloadEligibilityPolicyVersion: "download-policy-fixture-v1",
    },
  });
}

async function assertExplicitLineageCutover(client: {
  $queryRawUnsafe<T>(query: string): Promise<T>;
}) {
  for (const table of [
    "ScenarioPackage",
    "ScenarioPackageStaging",
    "ScenarioPackageGenerationFlight",
  ]) {
    const columns = await client.$queryRawUnsafe<
      Array<{ name: string; notnull: number; dflt_value: string | null }>
    >(`PRAGMA table_info("${table}")`);
    const byName = new Map(columns.map((column) => [column.name, column]));
    assert.equal(
      Number(byName.get("generationLineageMode")?.notnull),
      1,
      `${table}.generationLineageMode must be explicit and non-null.`
    );
    assert.equal(
      byName.get("generationLineageMode")?.dflt_value,
      "'SNAPSHOT_BOUND'",
      `${table} omitted writers must default to the bound mode.`
    );
    for (const field of [
      "generationContractVersion",
      "generationContractSemanticHash",
      "generationContractSnapshotHash",
      "generationExecutionIdentityHash",
      "workPackAttemptId",
    ]) {
      assert.equal(
        Number(byName.get(field)?.notnull),
        0,
        `${table}.${field} must remain nullable only for explicit historical rows.`
      );
    }
  }
}

async function seedSnapshotOwners(client: {
  companyProfile: {
    create(args: unknown): Promise<unknown>;
  };
  jobAnalysis: {
    create(args: unknown): Promise<unknown>;
  };
  scenarioSuggestion: {
    create(args: unknown): Promise<unknown>;
  };
}) {
  await client.companyProfile.create({
    data: {
      id: "company_snapshot_fixture",
      companyName: "Snapshot Fixture Company",
      sector: "SaaS",
      productType: "Platform",
      targetUsers: "Teams",
      companyDescription: "Disposable snapshot test owner.",
      realBusinessProblems: "Testing immutable persistence.",
    },
  });
  await client.jobAnalysis.create({
    data: {
      id: "job_snapshot_fixture",
      companyProfileId: "company_snapshot_fixture",
      jobTitle: "Frontend Developer",
      roleFamily: "Frontend",
      seniority: "Mid",
      jobPostText: "Fixture",
      firstMonthResponsibilities: "Fixture",
      successDefinition: "Fixture",
      analysisDepth: "balanced",
      candidateTimeLimit: "30",
      scenarioPreference: "WORK_SAMPLE",
      analysisOutputJson: "{}",
      scenarioBriefJson: "{}",
    },
  });
  await client.scenarioSuggestion.create({
    data: {
      id: "scenario_snapshot_fixture",
      jobAnalysisId: "job_snapshot_fixture",
      variant: "snapshot-fixture",
      title: "Dashboard reliability",
      scenarioType: "WORK_SAMPLE",
      difficulty: "MID",
      estimatedDurationMinutes: 30,
      companyContext: "B2B workflow platform",
      problemContext: "Users observe stale dashboard state.",
      candidateTask: "Diagnose and propose a safe implementation.",
      rubricProfile: "fixture",
      companyExplanation: "Fixture",
      generationKey: "scenario-generation-fixture",
    },
  });
}

async function assertSamePayloadConcurrentPersistence({
  client,
  concurrentClient,
  persistImmutableGenerationContractSnapshot,
}: {
  client: any;
  concurrentClient: any;
  persistImmutableGenerationContractSnapshot: (args: any) => Promise<any>;
}) {
  await client.$queryRawUnsafe("PRAGMA journal_mode=WAL");
  await concurrentClient.$queryRawUnsafe("PRAGMA journal_mode=WAL");
  await client.$queryRawUnsafe("PRAGMA busy_timeout=5000");
  await concurrentClient.$queryRawUnsafe("PRAGMA busy_timeout=5000");
  const snapshot = buildFixtureSnapshot("Concurrent same payload");
  const barrier = createBarrier(2);
  const [first, second] = await Promise.all([
    persistImmutableGenerationContractSnapshot({
      snapshot,
      client: barrierPersistenceClient(client, barrier),
    }),
    persistImmutableGenerationContractSnapshot({
      snapshot,
      client: barrierPersistenceClient(concurrentClient, barrier),
    }),
  ]);
  assert.deepEqual(
    [first.created, second.created].sort(),
    [false, true],
    "Exactly one concurrent caller must create the content-addressed row."
  );
  assert.equal(first.record.snapshotJson, second.record.snapshotJson);
  assert.equal(
    await client.generationContractSnapshotRecord.count({
      where: { snapshotHash: snapshot.contractIdentity.snapshotHash },
    }),
    1
  );
}

async function assertMismatchedPayloadConcurrentPersistenceFailsClosed({
  client,
  concurrentClient,
  persistImmutableGenerationContractSnapshot,
}: {
  client: any;
  concurrentClient: any;
  persistImmutableGenerationContractSnapshot: (args: any) => Promise<any>;
}) {
  const snapshot = buildFixtureSnapshot("Concurrent mismatch payload");
  const corrupt = JSON.parse(
    canonicalGenerationContractStringify(snapshot)
  );
  corrupt.currentJobFacts.jobTitle =
    "Different canonical payload under retained identity";
  const canonicalSnapshotJson =
    canonicalGenerationContractStringify(snapshot);
  const corruptSnapshotJson =
    canonicalGenerationContractStringify(corrupt);
  const barrier = createBarrier(2);
  const results = await Promise.allSettled([
    persistImmutableGenerationContractSnapshot({
      snapshot,
      client: barrierPersistenceClient(client, barrier, {
        afterBarrier: () =>
          new Promise<void>((resolveDelay) => {
            setTimeout(resolveDelay, 50);
          }),
      }),
    }),
    persistImmutableGenerationContractSnapshot({
      snapshot,
      client: barrierPersistenceClient(concurrentClient, barrier, {
        transformCreateArgs: (args) => ({
          ...args,
          data: {
            ...args.data,
            snapshotJson: corruptSnapshotJson,
          },
        }),
      }),
    }),
  ]);
  for (const result of results) {
    assert.equal(result.status, "rejected");
    assert.ok(
      result.status === "rejected" &&
        isGenerationContractIdentityError(result.reason) &&
        result.reason.code ===
          "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED",
      "Both two-client collision callers must reject the mismatched durable bytes with a typed integrity error."
    );
  }
  const record =
    await client.generationContractSnapshotRecord.findUniqueOrThrow({
      where: {
        snapshotHash: snapshot.contractIdentity.snapshotHash,
      },
    });
  assert.notEqual(record.snapshotJson, canonicalSnapshotJson);
  assert.equal(record.snapshotJson, corruptSnapshotJson);
  assert.equal(
    await client.generationContractSnapshotRecord.count({
      where: { snapshotHash: snapshot.contractIdentity.snapshotHash },
    }),
    1
  );
}

function barrierPersistenceClient(
  client: any,
  barrier: () => Promise<void>,
  options: {
    afterBarrier?: () => Promise<void>;
    transformCreateArgs?: (args: any) => any;
  } = {}
) {
  return {
    generationContractSnapshotRecord: {
      create: async (args: any) => {
        await barrier();
        await options.afterBarrier?.();
        return client.generationContractSnapshotRecord.create(
          options.transformCreateArgs?.(args) ?? args
        );
      },
      findUnique: (args: unknown) =>
        client.generationContractSnapshotRecord.findUnique(args),
    },
  };
}

function createBarrier(parties: number) {
  let arrived = 0;
  let release!: () => void;
  const ready = new Promise<void>((resolveReady) => {
    release = resolveReady;
  });
  return async () => {
    arrived += 1;
    if (arrived === parties) release();
    await Promise.race([
      ready,
      new Promise<never>((_resolve, reject) => {
        setTimeout(
          () => reject(new Error("Concurrent persistence barrier timed out.")),
          5_000
        );
      }),
    ]);
  };
}

function assertSafeWriteTarget(databaseUrl: string, realDevDb: string) {
  if (!databaseUrl.startsWith("file:")) {
    throw new Error("Persistence test requires a disposable file: SQLite URL.");
  }
  const target = resolve(databaseUrl.slice("file:".length));
  if (target === realDevDb) {
    throw new Error("Refusing to run write test against prisma/dev.db.");
  }
}

function applyMigrationSql(repositoryRoot: string, databasePath: string) {
  const migrationsRoot = resolve(repositoryRoot, "prisma/migrations");
  const migrationFiles = readdirSync(migrationsRoot)
    .map((name) => resolve(migrationsRoot, name, "migration.sql"))
    .filter((path) => {
      try {
        return statSync(path).isFile();
      } catch {
        return false;
      }
    })
    .sort();
  assert.ok(migrationFiles.length > 0, "No Prisma migration SQL files found.");
  for (const migrationFile of migrationFiles) {
    execFileSync("sqlite3", [databasePath], {
      input: readFileSync(migrationFile),
      stdio: ["pipe", "pipe", "pipe"],
    });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
