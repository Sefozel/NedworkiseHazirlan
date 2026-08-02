import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

const B1_MIGRATION = "20260723143000_add_generation_contract_snapshot";
const B11_MIGRATION =
  "20260724120000_generation_contract_integrity_remediation";

function main() {
  const repositoryRoot = resolve(process.cwd());
  const liveDevDb = resolve(repositoryRoot, "prisma/dev.db");
  const liveDevDbHash = sha256File(liveDevDb);
  const temporaryRoot = mkdtempSync(
    resolve(tmpdir(), "neda-generation-contract-migration-")
  );

  try {
    previousSchemaAndUpgradeTest(repositoryRoot, temporaryRoot);
    freshDeployTest(repositoryRoot, temporaryRoot);
  } finally {
    try {
      assert.equal(
        sha256File(liveDevDb),
        liveDevDbHash,
        "Migration tests must not modify prisma/dev.db."
      );
    } finally {
      rmSync(temporaryRoot, { recursive: true, force: true });
    }
  }

  console.log(
    "generation-contract-snapshot-migration.test.ts PASS (3 test cases)"
  );
}

function previousSchemaAndUpgradeTest(
  repositoryRoot: string,
  temporaryRoot: string
) {
  const projectRoot = resolve(temporaryRoot, "upgrade-project");
  const databasePath = resolve(temporaryRoot, "upgrade.db");
  const databaseUrl = `file:${databasePath}`;
  createMigrationProject({
    repositoryRoot,
    projectRoot,
    throughMigration: "20260723120000_restore_nedwork_bridge_identity",
  });
  sqlite(databasePath, "PRAGMA user_version=0;");
  migrateDeploy(repositoryRoot, projectRoot, databaseUrl);

  const beforeColumns = tableColumns(databasePath, "AiDebugEvent");
  assert.equal(beforeColumns.includes("workPackAttemptId"), false);
  runDebugSchemaProbe(repositoryRoot, databaseUrl, "missing");
  assert.deepEqual(
    tableColumns(databasePath, "AiDebugEvent"),
    beforeColumns,
    "Runtime schema probing must not mutate a previous-schema database."
  );

  copyMigration(repositoryRoot, projectRoot, B1_MIGRATION);
  migrateDeploy(repositoryRoot, projectRoot, databaseUrl);
  runDebugSchemaProbe(repositoryRoot, databaseUrl, "ready");
  assert.equal(
    tableColumns(databasePath, "AiDebugEvent").includes("workPackAttemptId"),
    true
  );

  sqlite(
    databasePath,
    representativeHistoricalSql() + representativePreB11BoundSql()
  );
  copyMigration(repositoryRoot, projectRoot, B11_MIGRATION);
  migrateDeploy(repositoryRoot, projectRoot, databaseUrl);

  const historicalModes = sqliteJson<{
    id: string;
    generationLineageMode: string;
  }>(
    databasePath,
    `SELECT "id", "generationLineageMode"
     FROM "ScenarioPackage"
     WHERE "id" LIKE 'legacy-package-%'
     ORDER BY "id"`
  );
  assert.deepEqual(
    historicalModes,
    [
      {
        id: "legacy-package-published",
        generationLineageMode: "LEGACY_PRE_SNAPSHOT",
      },
      {
        id: "legacy-package-ready",
        generationLineageMode: "LEGACY_PRE_SNAPSHOT",
      },
    ]
  );
  assert.deepEqual(
    sqliteJson<{
      snapshotHash: string;
      jobAnalysisId: string;
      companyProfileId: string;
      selectedScenarioId: string;
    }>(
      databasePath,
      `SELECT
         "snapshotHash", "jobAnalysisId", "companyProfileId",
         "selectedScenarioId"
       FROM "GenerationContractSnapshotRecord"
       ORDER BY "snapshotHash"`
    ),
    [
      {
        snapshotHash: "3".repeat(64),
        jobAnalysisId: "upgrade-bound-job",
        companyProfileId: "legacy-company",
        selectedScenarioId: "upgrade-bound-scenario",
      },
    ],
    "Historical cutover must preserve valid B1 snapshots without fabricating records."
  );
  assert.equal(
    sqliteJson<{ generationLineageMode: string }>(
      databasePath,
      `SELECT "generationLineageMode"
       FROM "ScenarioPackageStaging"
       WHERE "id" = 'legacy-staging'`
    )[0]?.generationLineageMode,
    "LEGACY_PRE_SNAPSHOT"
  );
  for (const [table, id] of [
    ["ScenarioPackage", "upgrade-bound-package"],
    ["ScenarioPackageStaging", "upgrade-bound-staging"],
    ["ScenarioPackageGenerationFlight", "upgrade-bound-flight"],
  ] as const) {
    assert.equal(
      sqliteJson<{ generationLineageMode: string }>(
        databasePath,
        `SELECT "generationLineageMode"
         FROM "${table}"
         WHERE "id" = '${id}'`
      )[0]?.generationLineageMode,
      "SNAPSHOT_BOUND",
      `${table} must preserve complete pre-B1.1 snapshot-bound lineage.`
    );
  }
  assert.equal(
    sqliteJson<{ generationLineageMode: string }>(
      databasePath,
      `SELECT "generationLineageMode"
       FROM "ScenarioPackageGenerationFlight"
       WHERE "id" = 'legacy-flight'`
    )[0]?.generationLineageMode,
    "LEGACY_PRE_SNAPSHOT"
  );

  assertSqlFails(
    databasePath,
    oldWriterPackageInsertSql("old-writer-package"),
    "GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH"
  );
  assertSqlFails(
    databasePath,
    oldWriterPackageInsertSql(
      "explicit-new-legacy-package",
      "'LEGACY_PRE_SNAPSHOT'"
    ),
    "GENERATION_CONTRACT_LEGACY_WRITE_AFTER_CUTOVER"
  );
  assertSqlFails(
    databasePath,
    `UPDATE "ScenarioPackage"
     SET "candidateTask" = 'old writer replacement'
     WHERE "id" = 'legacy-package-published'`,
    "GENERATION_CONTRACT_GENERATED_CONTENT_IMMUTABLE"
  );
  assertSqlFails(
    databasePath,
    `UPDATE "ScenarioPackage"
     SET "status" = 'PUBLISHED', "publishedAt" = CURRENT_TIMESTAMP
     WHERE "id" = 'legacy-package-ready'`,
    "GENERATION_CONTRACT_LEGACY_WRITE_AFTER_CUTOVER"
  );

  insertBoundDatabaseFixture(databasePath);
  sqlite(
    databasePath,
    `UPDATE "ScenarioPackage"
     SET "status" = 'PUBLISHED',
         "publishedAt" = CURRENT_TIMESTAMP,
         "updatedAt" = CURRENT_TIMESTAMP
     WHERE "id" = 'bound-package'`
  );
  assert.equal(
    sqliteJson<{ status: string }>(
      databasePath,
      `SELECT "status" FROM "ScenarioPackage"
       WHERE "id" = 'bound-package'`
    )[0]?.status,
    "PUBLISHED"
  );
  assertSqlFails(
    databasePath,
    `UPDATE "GenerationContractSnapshotRecord"
     SET "snapshotJson" = "snapshotJson" || ' '
     WHERE "snapshotHash" = '${"a".repeat(64)}'`,
    "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED"
  );
  assertSqlFails(
    databasePath,
    `UPDATE "GenerationContractSnapshotRecord"
     SET "snapshotHash" = '${"d".repeat(64)}'
     WHERE "snapshotHash" = '${"a".repeat(64)}'`,
    "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED"
  );
  assertSqlFails(
    databasePath,
    `INSERT INTO "GenerationContractSnapshotRecord" (
       "snapshotHash", "semanticHash", "contractVersion",
       "canonicalHashVersion", "jobAnalysisId", "companyProfileId",
       "selectedScenarioId", "snapshotJson"
     ) VALUES (
       '${"1".repeat(64)}', '${"2".repeat(64)}',
       'generation-contract-snapshot-v1',
       'generation-contract-canonical-json-v1',
       'bound-job', 'legacy-company', 'bound-scenario',
       '{"contractIdentity":{"snapshotHash":"${"1".repeat(64)}","semanticHash":"${"2".repeat(64)}","version":"generation-contract-snapshot-v1","canonicalHashVersion":"generation-contract-canonical-json-v1"}}'
    )`,
    "GenerationContractSnapshotRecord_canonical_payload_check"
  );
  sqlite(
    databasePath,
    `INSERT INTO "ScenarioPackageGenerationFlight" (
       "id", "flightKey", "stagingKey", "jobAnalysisId",
       "scenarioSuggestionId", "generationLineageMode",
       "generationContractVersion", "generationContractSemanticHash",
       "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       "status", "attemptNumber", "updatedAt"
     )
     SELECT
       'unlinked-bound-flight', 'unlinked-bound-flight-key',
       "stagingKey", "jobAnalysisId", "scenarioSuggestionId",
       "generationLineageMode", "generationContractVersion",
       "generationContractSemanticHash", "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       'RUNNING', 1, CURRENT_TIMESTAMP
     FROM "ScenarioPackageGenerationFlight"
     WHERE "id" = 'bound-flight'`
  );
  assertSqlFails(
    databasePath,
    `UPDATE "ScenarioPackageGenerationFlight"
     SET "workPackAttemptId" = 'rebound-attempt'
     WHERE "id" = 'unlinked-bound-flight'`,
    "GENERATION_CONTRACT_FLIGHT_LINEAGE_IMMUTABLE"
  );
  sqlite(
    databasePath,
    `INSERT INTO "ScenarioPackageGenerationFlight" (
       "id", "flightKey", "stagingKey", "jobAnalysisId",
       "scenarioSuggestionId", "generationLineageMode",
       "generationContractVersion", "generationContractSemanticHash",
       "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       "status", "ownerToken", "attemptNumber", "leaseExpiresAt",
       "heartbeatAt", "startedAt", "updatedAt"
     )
     SELECT
       'live-bound-flight', 'live-bound-flight-key',
       "stagingKey", "jobAnalysisId", "scenarioSuggestionId",
       "generationLineageMode", "generationContractVersion",
       "generationContractSemanticHash", "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       'RUNNING', 'live-owner', 1, datetime('now', '+5 minutes'),
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
     FROM "ScenarioPackageGenerationFlight"
     WHERE "id" = 'bound-flight'`
  );
  assertSqlFails(
    databasePath,
    `UPDATE "ScenarioPackageGenerationFlight"
     SET "ownerToken" = 'premature-takeover-owner',
         "attemptNumber" = 2,
         "leaseExpiresAt" = datetime('now', '+10 minutes'),
         "heartbeatAt" = CURRENT_TIMESTAMP,
         "startedAt" = CURRENT_TIMESTAMP,
         "workPackAttemptId" = 'premature-takeover-attempt',
         "updatedAt" = CURRENT_TIMESTAMP
     WHERE "id" = 'live-bound-flight'`,
    "GENERATION_CONTRACT_FLIGHT_LINEAGE_IMMUTABLE"
  );
  sqlite(
    databasePath,
    `INSERT INTO "ScenarioPackageGenerationFlight" (
       "id", "flightKey", "stagingKey", "jobAnalysisId",
       "scenarioSuggestionId", "generationLineageMode",
       "generationContractVersion", "generationContractSemanticHash",
       "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       "status", "ownerToken", "attemptNumber", "leaseExpiresAt",
       "heartbeatAt", "startedAt", "updatedAt"
     )
     SELECT
       'expired-bound-flight', 'expired-bound-flight-key',
       "stagingKey", "jobAnalysisId", "scenarioSuggestionId",
       "generationLineageMode", "generationContractVersion",
       "generationContractSemanticHash", "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       'RUNNING', 'expired-owner', 1, datetime('now', '-5 minutes'),
       datetime('now', '-10 minutes'), datetime('now', '-10 minutes'),
       CURRENT_TIMESTAMP
     FROM "ScenarioPackageGenerationFlight"
     WHERE "id" = 'bound-flight';
     UPDATE "ScenarioPackageGenerationFlight"
     SET "ownerToken" = 'takeover-owner',
         "attemptNumber" = 2,
         "leaseExpiresAt" = datetime('now', '+5 minutes'),
         "heartbeatAt" = CURRENT_TIMESTAMP,
         "startedAt" = CURRENT_TIMESTAMP,
         "workPackAttemptId" = 'takeover-attempt',
         "updatedAt" = CURRENT_TIMESTAMP
     WHERE "id" = 'expired-bound-flight'`
  );
  assert.deepEqual(
    sqliteJson<{
      status: string;
      attemptNumber: number;
      workPackAttemptId: string;
    }>(
      databasePath,
      `SELECT "status", "attemptNumber", "workPackAttemptId"
       FROM "ScenarioPackageGenerationFlight"
       WHERE "id" = 'expired-bound-flight'`
    )[0],
    {
      status: "RUNNING",
      attemptNumber: 2,
      workPackAttemptId: "takeover-attempt",
    }
  );
  sqlite(
    databasePath,
    `INSERT INTO "ScenarioPackageGenerationFlight" (
       "id", "flightKey", "stagingKey", "jobAnalysisId",
       "scenarioSuggestionId", "generationLineageMode",
       "generationContractVersion", "generationContractSemanticHash",
       "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       "status", "attemptNumber", "updatedAt"
     )
     SELECT
       'reclaimable-bound-flight', 'reclaimable-bound-flight-key',
       "stagingKey", "jobAnalysisId", "scenarioSuggestionId",
       "generationLineageMode", "generationContractVersion",
       "generationContractSemanticHash", "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       'FAILED', 1, CURRENT_TIMESTAMP
     FROM "ScenarioPackageGenerationFlight"
     WHERE "id" = 'bound-flight';
     UPDATE "ScenarioPackageGenerationFlight"
     SET "status" = 'RUNNING',
         "ownerToken" = 'reclaim-owner',
         "attemptNumber" = 2,
         "leaseExpiresAt" = datetime('now', '+5 minutes'),
         "heartbeatAt" = CURRENT_TIMESTAMP,
         "startedAt" = CURRENT_TIMESTAMP,
         "workPackAttemptId" = 'reclaimed-attempt',
         "updatedAt" = CURRENT_TIMESTAMP
     WHERE "id" = 'reclaimable-bound-flight'`
  );
  assert.deepEqual(
    sqliteJson<{
      status: string;
      attemptNumber: number;
      workPackAttemptId: string;
    }>(
      databasePath,
      `SELECT "status", "attemptNumber", "workPackAttemptId"
       FROM "ScenarioPackageGenerationFlight"
       WHERE "id" = 'reclaimable-bound-flight'`
    )[0],
    {
      status: "RUNNING",
      attemptNumber: 2,
      workPackAttemptId: "reclaimed-attempt",
    }
  );
  assertSqlFails(
    databasePath,
    `UPDATE "ScenarioPackageGenerationFlight"
     SET "stagingId" = NULL
     WHERE "id" = 'bound-flight'`,
    "GENERATION_CONTRACT_FLIGHT_LINEAGE_IMMUTABLE"
  );
  sqlite(
    databasePath,
    `INSERT INTO "ScenarioPackageStaging" (
       "id", "stagingKey", "stagingPayloadVersion", "jobAnalysisId",
       "scenarioSuggestionId", "generationLineageMode",
       "generationContractVersion", "generationContractSemanticHash",
       "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       "selectedScenarioGenerationKey", "selectedScenarioInputHash",
       "promptVersion", "schemaVersion", "compilerVersion", "status",
       "caseId", "caseHash", "packHash", "source", "cacheStatus",
       "preparedPackageJson", "updatedAt"
     )
     SELECT
       'invalid-bound-staging', 'invalid-bound-staging-key',
       "stagingPayloadVersion", "jobAnalysisId", "scenarioSuggestionId",
       "generationLineageMode", "generationContractVersion",
       "generationContractSemanticHash", "generationContractSnapshotHash",
       "generationExecutionIdentityHash", "workPackAttemptId",
       "selectedScenarioGenerationKey", "selectedScenarioInputHash",
       "promptVersion", "schemaVersion", "compilerVersion", 'VALIDATED',
       "caseId", "caseHash", "packHash", "source", "cacheStatus",
       "preparedPackageJson", CURRENT_TIMESTAMP
     FROM "ScenarioPackageStaging"
     WHERE "id" = 'bound-staging'`
  );
  assertSqlFails(
    databasePath,
    `UPDATE "ScenarioPackageStaging"
     SET "status" = 'COMMITTED',
         "committedScenarioPackageId" = 'legacy-package-published',
         "committedAt" = CURRENT_TIMESTAMP
     WHERE "id" = 'invalid-bound-staging'`,
    "GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH"
  );
  assertSqlFails(
    databasePath,
    invalidCommittedStagingCaseBindingSql(),
    "GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH"
  );
  assertSqlFails(
    databasePath,
    `DELETE FROM "GenerationContractSnapshotRecord"
     WHERE "snapshotHash" = '${"a".repeat(64)}'`,
    "FOREIGN KEY constraint failed"
  );

  for (const table of [
    "ScenarioPackage",
    "ScenarioPackageStaging",
    "ScenarioPackageGenerationFlight",
  ]) {
    const snapshotForeignKeys = sqliteJson<{
      table: string;
      from: string;
      to: string;
      on_update: string;
      on_delete: string;
    }>(databasePath, `PRAGMA foreign_key_list("${table}")`);
    const snapshotForeignKey = snapshotForeignKeys.find(
      (entry) =>
        entry.table === "GenerationContractSnapshotRecord" &&
        entry.from === "generationContractSnapshotHash"
    );
    assert.equal(snapshotForeignKey?.on_update, "RESTRICT");
    assert.equal(snapshotForeignKey?.on_delete, "RESTRICT");
  }
  assert.deepEqual(
    sqliteJson(databasePath, "PRAGMA foreign_key_check"),
    []
  );

  const triggers = new Set(
    sqliteJson<{ name: string }>(
      databasePath,
      `SELECT "name" FROM "sqlite_master"
       WHERE "type" = 'trigger'`
    ).map((row) => row.name)
  );
  for (const trigger of [
    "GenerationContractSnapshotRecord_immutable_update",
    "ScenarioPackage_reject_new_legacy_insert",
    "ScenarioPackage_generation_content_immutable",
    "ScenarioPackageStaging_committed_binding_insert_guard",
    "ScenarioPackageStaging_committed_binding_update_guard",
    "ScenarioPackageStaging_payload_immutable",
    "ScenarioPackageGenerationFlight_linked_rows_insert_guard",
    "ScenarioPackageGenerationFlight_linked_rows_update_guard",
    "ScenarioPackageGenerationFlight_link_rebind_guard",
    "ScenarioPackageGenerationFlight_lineage_immutable",
  ]) {
    assert.ok(triggers.has(trigger), `Missing integrity trigger ${trigger}.`);
  }
  assert.equal(
    sqliteJson<{ id: string }>(
      databasePath,
      `SELECT "id" FROM "ScenarioPackage"
       WHERE "id" = 'legacy-package-published'`
    )[0]?.id,
    "legacy-package-published",
    "Historical package must remain readable."
  );

  const seedSource = readFileSync(
    resolve(repositoryRoot, "prisma/seed.cjs"),
    "utf8"
  );
  assert.equal(
    /prisma\.scenarioPackage\.(?:create|upsert|createMany)\s*\(/.test(
      seedSource
    ),
    false,
    "Production seed must not directly create unbound ScenarioPackage rows."
  );
}

function freshDeployTest(repositoryRoot: string, temporaryRoot: string) {
  const projectRoot = resolve(temporaryRoot, "fresh-project");
  const databasePath = resolve(temporaryRoot, "fresh.db");
  const databaseUrl = `file:${databasePath}`;
  createMigrationProject({ repositoryRoot, projectRoot });
  sqlite(databasePath, "PRAGMA user_version=0;");
  migrateDeploy(repositoryRoot, projectRoot, databaseUrl);
  migrateDeploy(repositoryRoot, projectRoot, databaseUrl);
  assert.deepEqual(
    sqliteJson(databasePath, "PRAGMA foreign_key_check"),
    []
  );
  const applied = sqliteJson<{ migration_name: string; finished_at: string }>(
    databasePath,
    `SELECT "migration_name", "finished_at"
     FROM "_prisma_migrations"
     WHERE "migration_name" = '${B11_MIGRATION}'`
  );
  assert.equal(applied.length, 1);
  assert.ok(applied[0]?.finished_at);
}

function createMigrationProject({
  repositoryRoot,
  projectRoot,
  throughMigration,
}: {
  repositoryRoot: string;
  projectRoot: string;
  throughMigration?: string;
}) {
  const prismaRoot = resolve(projectRoot, "prisma");
  const migrationsRoot = resolve(prismaRoot, "migrations");
  mkdirSync(migrationsRoot, { recursive: true });
  cpSync(
    resolve(repositoryRoot, "prisma/schema.prisma"),
    resolve(prismaRoot, "schema.prisma")
  );
  cpSync(
    resolve(repositoryRoot, "prisma/migrations/migration_lock.toml"),
    resolve(migrationsRoot, "migration_lock.toml")
  );
  const migrationNames = readdirSync(
    resolve(repositoryRoot, "prisma/migrations")
  )
    .filter((name) => /^\d+/.test(name))
    .sort();
  for (const migrationName of migrationNames) {
    if (throughMigration && migrationName > throughMigration) break;
    copyMigration(repositoryRoot, projectRoot, migrationName);
  }
}

function copyMigration(
  repositoryRoot: string,
  projectRoot: string,
  migrationName: string
) {
  cpSync(
    resolve(repositoryRoot, "prisma/migrations", migrationName),
    resolve(projectRoot, "prisma/migrations", migrationName),
    { recursive: true }
  );
}

function migrateDeploy(
  repositoryRoot: string,
  projectRoot: string,
  databaseUrl: string
) {
  const prismaBinary = resolve(repositoryRoot, "node_modules/.bin/prisma");
  execFileSync(
    prismaBinary,
    [
      "migrate",
      "deploy",
      "--schema",
      resolve(projectRoot, "prisma/schema.prisma"),
    ],
    {
      cwd: repositoryRoot,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
}

function runDebugSchemaProbe(
  repositoryRoot: string,
  databaseUrl: string,
  expected: "missing" | "ready"
) {
  execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      resolve(repositoryRoot, "scripts/ai-debug-schema-probe.ts"),
      expected,
    ],
    {
      cwd: repositoryRoot,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
}

function insertBoundDatabaseFixture(databasePath: string) {
  const snapshotHash = "a".repeat(64);
  const semanticHash = "b".repeat(64);
  const executionHash = "c".repeat(64);
  const caseHash = "f".repeat(64);
  const packHash = "9".repeat(64);
  const snapshotJson = JSON.stringify({
    contractIdentity: {
      snapshotHash,
      semanticHash,
      version: "generation-contract-snapshot-v1",
      canonicalHashVersion: "generation-contract-canonical-json-v1",
    },
    currentSourceIdentities: {
      jobAnalysisId: "bound-job",
      companyProfileId: "legacy-company",
      selectedScenarioSource: {
        selectedScenarioId: "bound-scenario",
      },
    },
  }).replaceAll("'", "''");
  const publicPackJson = JSON.stringify({
    caseId: "bound-case",
    caseHash,
    packHash,
  }).replaceAll("'", "''");
  const preparedPackageJson = JSON.stringify({
    identity: {
      jobAnalysisId: "bound-job",
      selectedScenarioId: "bound-scenario",
      generationContractSnapshotHash: snapshotHash,
      generationExecutionIdentityHash: executionHash,
    },
    generationContract: {
      snapshot: JSON.parse(snapshotJson),
      executionIdentity: { hash: executionHash },
      workPackAttemptId: "bound-attempt",
    },
    packageFields: {
      jobAnalysisId: "bound-job",
      sourceScenarioSuggestionId: "bound-scenario",
    },
    publicPack: {
      caseId: "bound-case",
      caseHash,
      packHash,
    },
  }).replaceAll("'", "''");
  sqlite(
    databasePath,
    `
    INSERT INTO "JobAnalysis" (
      "id", "companyProfileId", "jobTitle", "roleFamily", "seniority",
      "jobPostText", "firstMonthResponsibilities", "successDefinition",
      "analysisDepth", "candidateTimeLimit", "scenarioPreference",
      "analysisOutputJson", "scenarioBriefJson", "updatedAt"
    ) VALUES (
      'bound-job', 'legacy-company', 'Bound role', 'Engineering', 'Mid',
      'Fixture', 'Fixture', 'Fixture', 'balanced', '30', 'WORK_SAMPLE',
      '{}', '{}', CURRENT_TIMESTAMP
    );
    INSERT INTO "ScenarioSuggestion" (
      "id", "jobAnalysisId", "variant", "title", "scenarioType",
      "difficulty", "estimatedDurationMinutes", "companyContext",
      "problemContext", "candidateTask", "rubricProfile",
      "companyExplanation", "generationKey", "updatedAt"
    ) VALUES (
      'bound-scenario', 'bound-job', 'bound', 'Bound scenario',
      'WORK_SAMPLE', 'MID', 30, 'Company', 'Problem', 'Task', 'fixture',
      'Fixture', 'bound-generation', CURRENT_TIMESTAMP
    );
    INSERT INTO "GenerationContractSnapshotRecord" (
      "snapshotHash", "semanticHash", "contractVersion",
      "canonicalHashVersion", "jobAnalysisId", "companyProfileId",
      "selectedScenarioId", "snapshotJson"
    ) VALUES (
      '${snapshotHash}', '${semanticHash}',
      'generation-contract-snapshot-v1',
      'generation-contract-canonical-json-v1',
      'bound-job', 'legacy-company', 'bound-scenario',
      '${snapshotJson}'
    );
    INSERT INTO "ScenarioPackage" (
      "id", "jobAnalysisId", "sourceScenarioSuggestionId",
      "generationLineageMode", "generationContractVersion",
      "generationContractSemanticHash", "generationContractSnapshotHash",
      "generationExecutionIdentityHash", "workPackAttemptId",
      "status", "title", "variant", "scenarioType", "difficulty",
      "estimatedDurationMinutes", "companyContext", "problemContext",
      "candidateTask", "rubricProfile", "companyExplanation",
      "scenarioDataPackJson", "scenarioDataPackHash", "updatedAt"
    ) VALUES (
      'bound-package', 'bound-job', 'bound-scenario',
      'SNAPSHOT_BOUND', 'generation-contract-snapshot-v1',
      '${semanticHash}', '${snapshotHash}', '${executionHash}',
      'bound-attempt', 'READY', 'Bound', 'bound', 'WORK_SAMPLE', 'MID',
      30, 'Company', 'Problem', 'Task', 'fixture', 'Fixture',
      '${publicPackJson}', '${packHash}', CURRENT_TIMESTAMP
    );
    INSERT INTO "ScenarioPackageStaging" (
      "id", "stagingKey", "stagingPayloadVersion", "jobAnalysisId",
      "scenarioSuggestionId", "generationLineageMode",
      "generationContractVersion", "generationContractSemanticHash",
      "generationContractSnapshotHash",
      "generationExecutionIdentityHash", "workPackAttemptId",
      "selectedScenarioGenerationKey", "selectedScenarioInputHash",
      "promptVersion", "schemaVersion", "compilerVersion", "status",
      "caseId", "caseHash", "packHash", "source", "cacheStatus",
      "preparedPackageJson", "committedScenarioPackageId",
      "committedAt", "updatedAt"
    ) VALUES (
      'bound-staging', 'bound-staging-key',
      'scenario-package-staging-payload-v3', 'bound-job',
      'bound-scenario', 'SNAPSHOT_BOUND',
      'generation-contract-snapshot-v1', '${semanticHash}',
      '${snapshotHash}', '${executionHash}', 'bound-attempt',
      'bound-generation', '${"e".repeat(64)}', 'fixture-prompt',
      'fixture-schema', 'fixture-compiler', 'COMMITTED',
      'bound-case', '${caseHash}', '${packHash}',
      'AI_GENERATED', 'miss', '${preparedPackageJson}', 'bound-package',
      CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    );
    INSERT INTO "ScenarioPackageGenerationFlight" (
      "id", "flightKey", "stagingKey", "jobAnalysisId",
      "scenarioSuggestionId", "generationLineageMode",
      "generationContractVersion", "generationContractSemanticHash",
      "generationContractSnapshotHash",
      "generationExecutionIdentityHash", "workPackAttemptId",
      "status", "attemptNumber", "stagingId", "scenarioPackageId",
      "updatedAt"
    ) VALUES (
      'bound-flight', 'bound-flight-key', 'bound-staging-key',
      'bound-job', 'bound-scenario', 'SNAPSHOT_BOUND',
      'generation-contract-snapshot-v1', '${semanticHash}',
      '${snapshotHash}', '${executionHash}', 'bound-attempt',
      'COMPLETED', 1, 'bound-staging', 'bound-package',
      CURRENT_TIMESTAMP
    );
    `
  );
}

function representativeHistoricalSql() {
  return `
  PRAGMA foreign_keys=ON;
  INSERT INTO "CompanyProfile" (
    "id", "companyName", "sector", "productType", "targetUsers",
    "companyDescription", "realBusinessProblems", "updatedAt"
  ) VALUES (
    'legacy-company', 'Legacy Company', 'SaaS', 'Platform', 'Teams',
    'Legacy fixture', 'Legacy fixture', CURRENT_TIMESTAMP
  );
  INSERT INTO "JobAnalysis" (
    "id", "companyProfileId", "jobTitle", "roleFamily", "seniority",
    "jobPostText", "firstMonthResponsibilities", "successDefinition",
    "analysisDepth", "candidateTimeLimit", "scenarioPreference",
    "analysisOutputJson", "scenarioBriefJson", "updatedAt"
  ) VALUES
  (
    'legacy-job-ready', 'legacy-company', 'Ready role', 'Engineering', 'Mid',
    'Fixture', 'Fixture', 'Fixture', 'balanced', '30', 'WORK_SAMPLE',
    '{}', '{}', CURRENT_TIMESTAMP
  ),
  (
    'legacy-job-published', 'legacy-company', 'Published role',
    'Engineering', 'Senior', 'Fixture', 'Fixture', 'Fixture', 'balanced',
    '30', 'WORK_SAMPLE', '{}', '{}', CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioSuggestion" (
    "id", "jobAnalysisId", "variant", "title", "scenarioType",
    "difficulty", "estimatedDurationMinutes", "companyContext",
    "problemContext", "candidateTask", "rubricProfile",
    "companyExplanation", "generationKey", "updatedAt"
  ) VALUES
  (
    'legacy-scenario-ready', 'legacy-job-ready', 'ready', 'Ready scenario',
    'WORK_SAMPLE', 'MID', 30, 'Company', 'Problem', 'Task', 'fixture',
    'Fixture', 'legacy-generation-ready', CURRENT_TIMESTAMP
  ),
  (
    'legacy-scenario-published', 'legacy-job-published', 'published',
    'Published scenario', 'WORK_SAMPLE', 'SENIOR', 30, 'Company', 'Problem',
    'Task', 'fixture', 'Fixture', 'legacy-generation-published',
    CURRENT_TIMESTAMP
  );
  ${oldWriterPackageInsertSql("legacy-package-ready")}
  INSERT INTO "ScenarioPackage" (
    "id", "jobAnalysisId", "sourceScenarioSuggestionId", "status",
    "title", "variant", "scenarioType", "difficulty",
    "estimatedDurationMinutes", "companyContext", "problemContext",
    "candidateTask", "rubricProfile", "companyExplanation",
    "publishedAt", "updatedAt"
  ) VALUES (
    'legacy-package-published', 'legacy-job-published',
    'legacy-scenario-published', 'PUBLISHED', 'Published legacy',
    'published', 'WORK_SAMPLE', 'SENIOR', 30, 'Company', 'Problem', 'Task',
    'fixture', 'Fixture', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioPackageStaging" (
    "id", "stagingKey", "stagingPayloadVersion", "jobAnalysisId",
    "scenarioSuggestionId", "selectedScenarioGenerationKey",
    "selectedScenarioInputHash", "promptVersion", "schemaVersion",
    "compilerVersion", "status", "caseId", "caseHash", "packHash",
    "source", "cacheStatus", "preparedPackageJson",
    "committedScenarioPackageId", "committedAt", "updatedAt"
  ) VALUES (
    'legacy-staging', 'legacy-staging-key', 'legacy-payload-v1',
    'legacy-job-published', 'legacy-scenario-published',
    'legacy-generation-published', '${"d".repeat(64)}', 'legacy-prompt',
    'legacy-schema', 'legacy-compiler', 'COMMITTED', 'legacy-case',
    '${"e".repeat(64)}', '${"f".repeat(64)}', 'AI_GENERATED', 'miss', '{}',
    'legacy-package-published', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioPackageGenerationFlight" (
    "id", "flightKey", "stagingKey", "jobAnalysisId",
    "scenarioSuggestionId", "status", "attemptNumber", "stagingId",
    "scenarioPackageId", "updatedAt"
  ) VALUES (
    'legacy-flight', 'legacy-flight-key', 'legacy-staging-key',
    'legacy-job-published', 'legacy-scenario-published', 'COMPLETED', 1,
    'legacy-staging', 'legacy-package-published', CURRENT_TIMESTAMP
  );
  `;
}

function representativePreB11BoundSql() {
  const snapshotHash = "3".repeat(64);
  const semanticHash = "4".repeat(64);
  const executionHash = "5".repeat(64);
  const caseHash = "6".repeat(64);
  const packHash = "7".repeat(64);
  const snapshotJson = JSON.stringify({
    contractIdentity: {
      snapshotHash,
      semanticHash,
      version: "generation-contract-snapshot-v1",
      canonicalHashVersion: "generation-contract-canonical-json-v1",
    },
    currentSourceIdentities: {
      jobAnalysisId: "upgrade-bound-job",
      companyProfileId: "legacy-company",
      selectedScenarioSource: {
        selectedScenarioId: "upgrade-bound-scenario",
      },
    },
  }).replaceAll("'", "''");
  const publicPackJson = JSON.stringify({
    caseId: "upgrade-bound-case",
    caseHash,
    packHash,
  }).replaceAll("'", "''");
  const preparedPackageJson = JSON.stringify({
    identity: {
      jobAnalysisId: "upgrade-bound-job",
      selectedScenarioId: "upgrade-bound-scenario",
      generationContractSnapshotHash: snapshotHash,
      generationExecutionIdentityHash: executionHash,
    },
    generationContract: {
      snapshot: JSON.parse(snapshotJson),
      executionIdentity: { hash: executionHash },
      workPackAttemptId: "upgrade-bound-attempt",
    },
    packageFields: {
      jobAnalysisId: "upgrade-bound-job",
      sourceScenarioSuggestionId: "upgrade-bound-scenario",
    },
    publicPack: {
      caseId: "upgrade-bound-case",
      caseHash,
      packHash,
    },
  }).replaceAll("'", "''");

  return `
  INSERT INTO "JobAnalysis" (
    "id", "companyProfileId", "jobTitle", "roleFamily", "seniority",
    "jobPostText", "firstMonthResponsibilities", "successDefinition",
    "analysisDepth", "candidateTimeLimit", "scenarioPreference",
    "analysisOutputJson", "scenarioBriefJson", "updatedAt"
  ) VALUES (
    'upgrade-bound-job', 'legacy-company', 'Upgrade bound role',
    'Engineering', 'Mid', 'Fixture', 'Fixture', 'Fixture', 'balanced',
    '30', 'WORK_SAMPLE', '{}', '{}', CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioSuggestion" (
    "id", "jobAnalysisId", "variant", "title", "scenarioType",
    "difficulty", "estimatedDurationMinutes", "companyContext",
    "problemContext", "candidateTask", "rubricProfile",
    "companyExplanation", "generationKey", "updatedAt"
  ) VALUES (
    'upgrade-bound-scenario', 'upgrade-bound-job', 'upgrade-bound',
    'Upgrade bound scenario', 'WORK_SAMPLE', 'MID', 30, 'Company',
    'Problem', 'Task', 'fixture', 'Fixture', 'upgrade-bound-generation',
    CURRENT_TIMESTAMP
  );
  INSERT INTO "GenerationContractSnapshotRecord" (
    "snapshotHash", "semanticHash", "contractVersion",
    "canonicalHashVersion", "snapshotJson"
  ) VALUES (
    '${snapshotHash}', '${semanticHash}',
    'generation-contract-snapshot-v1',
    'generation-contract-canonical-json-v1', '${snapshotJson}'
  );
  INSERT INTO "ScenarioPackage" (
    "id", "jobAnalysisId", "sourceScenarioSuggestionId",
    "generationContractVersion", "generationContractSemanticHash",
    "generationContractSnapshotHash", "generationExecutionIdentityHash",
    "workPackAttemptId", "status", "title", "variant", "scenarioType",
    "difficulty", "estimatedDurationMinutes", "companyContext",
    "problemContext", "candidateTask", "rubricProfile",
    "companyExplanation", "scenarioDataPackJson",
    "scenarioDataPackHash", "updatedAt"
  ) VALUES (
    'upgrade-bound-package', 'upgrade-bound-job',
    'upgrade-bound-scenario', 'generation-contract-snapshot-v1',
    '${semanticHash}', '${snapshotHash}', '${executionHash}',
    'upgrade-bound-attempt', 'READY', 'Upgrade bound package',
    'upgrade-bound', 'WORK_SAMPLE', 'MID', 30, 'Company', 'Problem',
    'Task', 'fixture', 'Fixture', '${publicPackJson}', '${packHash}',
    CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioPackageStaging" (
    "id", "stagingKey", "stagingPayloadVersion", "jobAnalysisId",
    "scenarioSuggestionId", "generationContractVersion",
    "generationContractSemanticHash", "generationContractSnapshotHash",
    "generationExecutionIdentityHash", "workPackAttemptId",
    "selectedScenarioGenerationKey", "selectedScenarioInputHash",
    "promptVersion", "schemaVersion", "compilerVersion", "status",
    "caseId", "caseHash", "packHash", "source", "cacheStatus",
    "preparedPackageJson", "committedScenarioPackageId",
    "committedAt", "updatedAt"
  ) VALUES (
    'upgrade-bound-staging', 'upgrade-bound-staging-key',
    'scenario-package-staging-payload-v2', 'upgrade-bound-job',
    'upgrade-bound-scenario', 'generation-contract-snapshot-v1',
    '${semanticHash}', '${snapshotHash}', '${executionHash}',
    'upgrade-bound-attempt', 'upgrade-bound-generation',
    '${"8".repeat(64)}', 'fixture-prompt', 'fixture-schema',
    'fixture-compiler', 'COMMITTED', 'upgrade-bound-case',
    '${caseHash}', '${packHash}', 'AI_GENERATED', 'miss',
    '${preparedPackageJson}', 'upgrade-bound-package', CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioPackageGenerationFlight" (
    "id", "flightKey", "stagingKey", "jobAnalysisId",
    "scenarioSuggestionId", "generationContractVersion",
    "generationContractSemanticHash", "generationContractSnapshotHash",
    "generationExecutionIdentityHash", "workPackAttemptId", "status",
    "attemptNumber", "stagingId", "scenarioPackageId", "updatedAt"
  ) VALUES (
    'upgrade-bound-flight', 'upgrade-bound-flight-key',
    'upgrade-bound-staging-key', 'upgrade-bound-job',
    'upgrade-bound-scenario', 'generation-contract-snapshot-v1',
    '${semanticHash}', '${snapshotHash}', '${executionHash}',
    'upgrade-bound-attempt', 'COMPLETED', 1, 'upgrade-bound-staging',
    'upgrade-bound-package', CURRENT_TIMESTAMP
  );
  `;
}

function invalidCommittedStagingCaseBindingSql() {
  const snapshotHash = "0".repeat(64);
  const semanticHash = "1".repeat(64);
  const executionHash = "2".repeat(64);
  const packageCaseHash = "3".repeat(64);
  const stagingCaseHash = "4".repeat(64);
  const packHash = "5".repeat(64);
  const snapshotJson = JSON.stringify({
    contractIdentity: {
      snapshotHash,
      semanticHash,
      version: "generation-contract-snapshot-v1",
      canonicalHashVersion: "generation-contract-canonical-json-v1",
    },
    currentSourceIdentities: {
      jobAnalysisId: "cross-case-job",
      companyProfileId: "legacy-company",
      selectedScenarioSource: {
        selectedScenarioId: "cross-case-scenario",
      },
    },
  }).replaceAll("'", "''");
  const publicPackJson = JSON.stringify({
    caseId: "package-case",
    caseHash: packageCaseHash,
    packHash,
  }).replaceAll("'", "''");
  const preparedPackageJson = JSON.stringify({
    identity: {
      jobAnalysisId: "cross-case-job",
      selectedScenarioId: "cross-case-scenario",
      generationContractSnapshotHash: snapshotHash,
      generationExecutionIdentityHash: executionHash,
    },
    generationContract: {
      snapshot: JSON.parse(snapshotJson),
      executionIdentity: { hash: executionHash },
      workPackAttemptId: "cross-case-attempt",
    },
    packageFields: {
      jobAnalysisId: "cross-case-job",
      sourceScenarioSuggestionId: "cross-case-scenario",
    },
    publicPack: {
      caseId: "staging-case",
      caseHash: stagingCaseHash,
      packHash,
    },
  }).replaceAll("'", "''");

  return `
  INSERT INTO "JobAnalysis" (
    "id", "companyProfileId", "jobTitle", "roleFamily", "seniority",
    "jobPostText", "firstMonthResponsibilities", "successDefinition",
    "analysisDepth", "candidateTimeLimit", "scenarioPreference",
    "analysisOutputJson", "scenarioBriefJson", "updatedAt"
  ) VALUES (
    'cross-case-job', 'legacy-company', 'Cross case role', 'Engineering',
    'Mid', 'Fixture', 'Fixture', 'Fixture', 'balanced', '30',
    'WORK_SAMPLE', '{}', '{}', CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioSuggestion" (
    "id", "jobAnalysisId", "variant", "title", "scenarioType",
    "difficulty", "estimatedDurationMinutes", "companyContext",
    "problemContext", "candidateTask", "rubricProfile",
    "companyExplanation", "generationKey", "updatedAt"
  ) VALUES (
    'cross-case-scenario', 'cross-case-job', 'cross-case',
    'Cross case scenario', 'WORK_SAMPLE', 'MID', 30, 'Company',
    'Problem', 'Task', 'fixture', 'Fixture', 'cross-case-generation',
    CURRENT_TIMESTAMP
  );
  INSERT INTO "GenerationContractSnapshotRecord" (
    "snapshotHash", "semanticHash", "contractVersion",
    "canonicalHashVersion", "jobAnalysisId", "companyProfileId",
    "selectedScenarioId", "snapshotJson"
  ) VALUES (
    '${snapshotHash}', '${semanticHash}',
    'generation-contract-snapshot-v1',
    'generation-contract-canonical-json-v1', 'cross-case-job',
    'legacy-company', 'cross-case-scenario', '${snapshotJson}'
  );
  INSERT INTO "ScenarioPackage" (
    "id", "jobAnalysisId", "sourceScenarioSuggestionId",
    "generationLineageMode", "generationContractVersion",
    "generationContractSemanticHash", "generationContractSnapshotHash",
    "generationExecutionIdentityHash", "workPackAttemptId", "status",
    "title", "variant", "scenarioType", "difficulty",
    "estimatedDurationMinutes", "companyContext", "problemContext",
    "candidateTask", "rubricProfile", "companyExplanation",
    "scenarioDataPackJson", "scenarioDataPackHash", "updatedAt"
  ) VALUES (
    'cross-case-package', 'cross-case-job', 'cross-case-scenario',
    'SNAPSHOT_BOUND', 'generation-contract-snapshot-v1',
    '${semanticHash}', '${snapshotHash}', '${executionHash}',
    'cross-case-attempt', 'READY', 'Cross case package', 'cross-case',
    'WORK_SAMPLE', 'MID', 30, 'Company', 'Problem', 'Task', 'fixture',
    'Fixture', '${publicPackJson}', '${packHash}', CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioPackageStaging" (
    "id", "stagingKey", "stagingPayloadVersion", "jobAnalysisId",
    "scenarioSuggestionId", "generationLineageMode",
    "generationContractVersion", "generationContractSemanticHash",
    "generationContractSnapshotHash",
    "generationExecutionIdentityHash", "workPackAttemptId",
    "selectedScenarioGenerationKey", "selectedScenarioInputHash",
    "promptVersion", "schemaVersion", "compilerVersion", "status",
    "caseId", "caseHash", "packHash", "source", "cacheStatus",
    "preparedPackageJson", "committedScenarioPackageId",
    "committedAt", "updatedAt"
  ) VALUES (
    'cross-case-staging', 'cross-case-staging-key',
    'scenario-package-staging-payload-v3', 'cross-case-job',
    'cross-case-scenario', 'SNAPSHOT_BOUND',
    'generation-contract-snapshot-v1', '${semanticHash}',
    '${snapshotHash}', '${executionHash}', 'cross-case-attempt',
    'cross-case-generation', '${"6".repeat(64)}', 'fixture-prompt',
    'fixture-schema', 'fixture-compiler', 'COMMITTED', 'staging-case',
    '${stagingCaseHash}', '${packHash}', 'AI_GENERATED', 'miss',
    '${preparedPackageJson}', 'cross-case-package', CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  );`;
}

function oldWriterPackageInsertSql(
  id: string,
  explicitMode?: string
) {
  const modeColumn = explicitMode ? ', "generationLineageMode"' : "";
  const modeValue = explicitMode ? `, ${explicitMode}` : "";
  return `
  INSERT INTO "ScenarioPackage" (
    "id", "jobAnalysisId", "sourceScenarioSuggestionId"${modeColumn},
    "status", "title", "variant", "scenarioType", "difficulty",
    "estimatedDurationMinutes", "companyContext", "problemContext",
    "candidateTask", "rubricProfile", "companyExplanation", "updatedAt"
  ) VALUES (
    '${id}', 'legacy-job-ready', 'legacy-scenario-ready'${modeValue},
    'READY', 'Legacy ready', 'ready', 'WORK_SAMPLE', 'MID', 30,
    'Company', 'Problem', 'Task', 'fixture', 'Fixture', CURRENT_TIMESTAMP
  );`;
}

function tableColumns(databasePath: string, table: string) {
  return sqliteJson<{ name: string }>(
    databasePath,
    `PRAGMA table_info("${table}")`
  ).map((row) => row.name);
}

function assertSqlFails(
  databasePath: string,
  sql: string,
  expectedMessage: string
) {
  assert.throws(
    () => sqlite(databasePath, sql),
    (error: unknown) =>
      error instanceof Error &&
      error.message.includes(expectedMessage)
  );
}

function sqlite(databasePath: string, sql: string) {
  try {
    return execFileSync("sqlite3", [databasePath], {
      input: `PRAGMA foreign_keys=ON;\n${sql}`,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch (error) {
    const stderr =
      error &&
      typeof error === "object" &&
      "stderr" in error &&
      typeof error.stderr === "string"
        ? error.stderr
        : "";
    throw new Error(stderr || String(error));
  }
}

function sqliteJson<T = Record<string, unknown>>(
  databasePath: string,
  sql: string
): T[] {
  const output = execFileSync("sqlite3", ["-json", databasePath, sql], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
  return output ? (JSON.parse(output) as T[]) : [];
}

function sha256File(path: string) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

main();
