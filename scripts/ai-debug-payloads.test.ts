import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import {
  buildScenarioPackageDebugSnapshotEvent,
  clearAiDebugPayloadEvents,
  clearPersistedAiDebugPayloadEventsForTest,
  findLatestWorkPackAttemptId,
  flushAiDebugPayloadEventWrites,
  linkAiDebugPayloadEvents,
  listAiDebugPayloadEvents,
  listAiDebugPayloadEventsByAttempt,
  recordAiDebugPayloadEvent,
  recordScenarioPackageSuccessDebugEvent,
  type AiDebugPayloadEvent,
} from "../lib/ai-debug-payloads";
import { getAiDebugPayloadBlocksForTab } from "../lib/ai-debug-payload-view";

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  assert.equal(
    isDisposableSqliteDatabaseUrl(databaseUrl),
    true,
    "ai-debug-payloads tests must use the operating system's temporary directory"
  );
  assert.doesNotMatch(databaseUrl, /(?:^file:\.\/dev\.db$|prisma\/dev\.db$)/);
  assertRuntimeSchemaProbeBehavior(databaseUrl);
  process.env.ENABLE_AI_DEBUG_PAYLOADS = "true";
  await clearPersistedAiDebugPayloadEventsForTest();
  clearAiDebugPayloadEvents();

  const sharedJobAnalysisId = "job-debug-1";
  const sharedScenarioPackageId = "package-debug-1";
  const generationContractDebugMetadata = {
    workPackAttemptId: "work-pack-attempt-debug-1",
    generationContractVersion: "generation-contract-v1",
    generationContractSemanticHash: "a".repeat(64),
    generationContractSnapshotHash: "b".repeat(64),
    generationExecutionIdentityHash: "c".repeat(64),
    sourceConflictStatusCodes: [
      "effectiveDurationAuthority:UNRESOLVED_AUTHORITY",
      "approvedPlanRelation:MISMATCH",
    ],
  };
  const otherGenerationContractDebugMetadata = {
    ...generationContractDebugMetadata,
    workPackAttemptId: "work-pack-attempt-debug-2",
    generationContractSemanticHash: "d".repeat(64),
    generationContractSnapshotHash: "e".repeat(64),
    generationExecutionIdentityHash: "f".repeat(64),
  };

  const legacyEvent = recordAiDebugPayloadEvent({
    id: "ai-debug-test-legacy",
    stage: "work_pack_generation",
    provider: "openai",
    jobAnalysisId: sharedJobAnalysisId,
    scenarioSuggestionId: "suggestion-debug-1",
    scenarioPackageId: sharedScenarioPackageId,
    generationKey: "generation-debug-1",
    model: "gpt-test",
    status: "success",
    requestPayload: { model: "gpt-test", input: "prompt" },
    requestMessages: [{ role: "user", content: "Build work pack" }],
    responseRaw: { id: "resp_1", status: "completed" },
    responseParsed: { title: "Parsed work pack" },
    normalizedOutput: { final: true },
    metadata: generationContractDebugMetadata,
  });
  assert.ok(legacyEvent);
  assertGenerationIdentityMetadata(
    legacyEvent,
    generationContractDebugMetadata
  );
  assert.equal(
    legacyEvent.metadata?.workPackAttemptId,
    generationContractDebugMetadata.workPackAttemptId
  );
  assert.equal(
    legacyEvent.metadata?.generationContractVersion,
    generationContractDebugMetadata.generationContractVersion
  );
  assert.equal(
    legacyEvent.metadata?.generationContractSemanticHash,
    generationContractDebugMetadata.generationContractSemanticHash
  );
  assert.equal(
    legacyEvent.metadata?.generationContractSnapshotHash,
    generationContractDebugMetadata.generationContractSnapshotHash
  );
  assert.equal(
    legacyEvent.metadata?.generationExecutionIdentityHash,
    generationContractDebugMetadata.generationExecutionIdentityHash,
    "Sanitization must preserve non-secret generation contract identity fields."
  );
  assert.deepEqual(
    legacyEvent.metadata?.sourceConflictStatusCodes,
    generationContractDebugMetadata.sourceConflictStatusCodes,
    "Sanitization must preserve scalar and structured unresolved source statuses."
  );
  await flushAiDebugPayloadEventWrites();

  const byJob = await listAiDebugPayloadEvents({ jobAnalysisId: "job-debug-1" });
  assert.equal(byJob.some((event) => event.id === "ai-debug-test-legacy"), true);

  const otherAttemptEvent = recordAiDebugPayloadEvent({
    id: "ai-debug-test-other-attempt",
    stage: "work_pack_generation",
    provider: "openai",
    jobAnalysisId: sharedJobAnalysisId,
    scenarioSuggestionId: "suggestion-debug-1",
    scenarioPackageId: sharedScenarioPackageId,
    generationKey: "generation-debug-1",
    status: "failed",
    metadata: otherGenerationContractDebugMetadata,
  });
  assert.ok(otherAttemptEvent);
  await flushAiDebugPayloadEventWrites();
  clearAiDebugPayloadEvents();

  const broadSharedContext = await listAiDebugPayloadEvents({
    jobAnalysisId: sharedJobAnalysisId,
    scenarioPackageId: sharedScenarioPackageId,
  });
  assert.deepEqual(
    new Set(broadSharedContext.map((event) => event.id)),
    new Set(["ai-debug-test-legacy", "ai-debug-test-other-attempt"]),
    "A broad job/package diagnostics search may return both persisted attempts."
  );
  const latestAttemptId =
    findLatestWorkPackAttemptId(broadSharedContext);
  assert.ok(latestAttemptId);
  assert.equal(
    latestAttemptId,
    broadSharedContext[0]?.metadata?.workPackAttemptId,
    "The authoritative company view must select the latest attempt before extracting diagnostics."
  );
  const latestAttemptEvents =
    await listAiDebugPayloadEventsByAttempt({
      workPackAttemptId: latestAttemptId,
    });
  assert.equal(
    latestAttemptEvents.every(
      (event) =>
        event.metadata?.workPackAttemptId === latestAttemptId
    ),
    true,
    "The company diagnostics input must contain only the selected exact attempt."
  );

  const byExactAttempt = await listAiDebugPayloadEventsByAttempt({
    workPackAttemptId: generationContractDebugMetadata.workPackAttemptId,
  });
  assert.deepEqual(
    byExactAttempt.map((event) => event.id),
    ["ai-debug-test-legacy"],
    "The authoritative exact-attempt selector must isolate the first persisted attempt."
  );
  assertGenerationIdentityMetadata(
    byExactAttempt[0],
    generationContractDebugMetadata
  );

  const byOtherExactAttempt = await listAiDebugPayloadEventsByAttempt({
    workPackAttemptId:
      otherGenerationContractDebugMetadata.workPackAttemptId,
  });
  assert.deepEqual(
    byOtherExactAttempt.map((event) => event.id),
    ["ai-debug-test-other-attempt"],
    "The authoritative exact-attempt selector must isolate the second persisted attempt."
  );
  assertGenerationIdentityMetadata(
    byOtherExactAttempt[0],
    otherGenerationContractDebugMetadata
  );

  const bySuggestion = await listAiDebugPayloadEvents({
    scenarioSuggestionId: "suggestion-debug-1",
  });
  assert.equal(
    bySuggestion.some((event) => event.id === "ai-debug-test-legacy"),
    true
  );

  await linkAiDebugPayloadEvents({
    scenarioPackageId: "package-debug-1",
    eventIds: [legacyEvent.id],
  });

  const byPackage = await listAiDebugPayloadEvents({
    scenarioPackageId: "package-debug-1",
  });
  assert.equal(
    byPackage.some((event) => event.id === "ai-debug-test-legacy"),
    true
  );

  const requestBlocks = getAiDebugPayloadBlocksForTab(
    byPackage.find((event) => event.id === "ai-debug-test-legacy")!,
    "openai_requests"
  );
  assert.equal(requestBlocks.some((block) => block.key === "requestPayload"), true);

  const responseBlocks = getAiDebugPayloadBlocksForTab(
    byPackage.find((event) => event.id === "ai-debug-test-legacy")!,
    "openai_responses"
  );
  assert.equal(responseBlocks.some((block) => block.key === "responseRaw"), true);

  recordAiDebugPayloadEvent({
    id: "ai-debug-test-final-output",
    stage: "final_candidate_package",
    provider: "internal",
    jobAnalysisId: "job-debug-1",
    scenarioSuggestionId: "suggestion-debug-1",
    scenarioPackageId: "package-debug-1",
    status: "skipped",
    normalizedOutput: { candidate: "visible package" },
    systemOutput: {
      finalUsedOutput: { candidate: "visible package" },
      candidateVisiblePackage: { candidate: "visible package" },
    },
    metadata: {
      source: "SCENARIO_PACKAGE_SNAPSHOT",
    },
  });
  await flushAiDebugPayloadEventWrites();

  const finalOutputEvents = await listAiDebugPayloadEvents({
    scenarioPackageId: "package-debug-1",
  });
  const finalOutputEvent = finalOutputEvents.find(
    (event) => event.id === "ai-debug-test-final-output"
  );
  assert.ok(finalOutputEvent);
  const systemBlocks = getAiDebugPayloadBlocksForTab(
    finalOutputEvent,
    "system_outputs"
  );
  assert.equal(
    systemBlocks.some((block) => block.key === "candidateVisiblePackage"),
    true
  );

  const evidenceSnapshot = buildScenarioPackageDebugSnapshotEvent({
    jobAnalysisId: "job-debug-1",
    scenarioPackageId: "package-evidence-summary",
    scenarioDataPack: {
      artifacts: [
        {
          id: "core-source",
          candidateVisible: true,
          evidenceTier: "core",
          content: "SECRET_RAW_ARTIFACT_CONTENT",
        },
        {
          id: "support-trace",
          candidateVisible: true,
          evidenceTier: "supporting",
        },
      ],
    },
    scenarioDataPackEvaluation: {
      rubric: "SECRET_RUBRIC_TEXT",
      generationMetadata: {
        evidenceBudgetVersion: "candidate-evidence-budget-v1",
        evidenceRedundancyVersion: "candidate-evidence-redundancy-v1",
        evidenceBudgetProfile: "balanced",
        targetCoreArtifactCount: 3,
        maximumCandidateArtifactCount: 4,
        initialCandidateArtifactCount: 5,
        finalCandidateArtifactCount: 2,
        exactDuplicateCount: 1,
        semanticRedundancyCount: 1,
        simplificationRepairApplied: true,
        requiredEvidenceModalities: ["source_code"],
        validationReport: { ok: true },
      },
    },
  });
  assert.equal(evidenceSnapshot.metadata?.evidenceBudgetProfile, "balanced");
  assert.equal(evidenceSnapshot.metadata?.actualCoreArtifactCount, 1);
  assert.equal(evidenceSnapshot.metadata?.actualSupportingArtifactCount, 1);
  assert.equal(evidenceSnapshot.metadata?.actualCandidateArtifactCount, 2);
  assert.equal(evidenceSnapshot.metadata?.legacyEvidenceBudgetMode, false);
  assert.equal(evidenceSnapshot.metadata?.redundancyIssueCount, 2);
  assert.doesNotMatch(JSON.stringify(evidenceSnapshot.metadata), /SECRET_/);
  assert.doesNotMatch(
    JSON.stringify(evidenceSnapshot.metadata),
    /(?:artifactContent|rubricText|candidateResponse|hiddenFinding)/i
  );

  clearAiDebugPayloadEvents();
  const persistedAfterMemoryClear = await listAiDebugPayloadEvents({
    jobAnalysisId: "job-debug-1",
  });
  assert.equal(
    persistedAfterMemoryClear.some(
      (event) => event.id === "ai-debug-test-legacy"
    ),
    true
  );

  const failedAttempt = recordAiDebugPayloadEvent({
    id: "ai-debug-test-failed-attempt",
    stage: "scenario_package_db_persist_failed",
    provider: "internal",
    jobAnalysisId: "job-debug-exact-link",
    scenarioSuggestionId: "suggestion-debug-exact-link",
    status: "failed",
    error: { message: "simulated rollback" },
  });
  const successfulAttempt = recordAiDebugPayloadEvent({
    id: "ai-debug-test-successful-attempt",
    stage: "final_candidate_package",
    provider: "internal",
    jobAnalysisId: "job-debug-exact-link",
    scenarioSuggestionId: "suggestion-debug-exact-link",
    status: "success",
    normalizedOutput: { packHash: "pack-hash-exact" },
  });
  assert.ok(failedAttempt);
  assert.ok(successfulAttempt);
  await flushAiDebugPayloadEventWrites();
  await linkAiDebugPayloadEvents({
    scenarioPackageId: "package-debug-exact-link",
    eventIds: [successfulAttempt.id],
  });

  clearAiDebugPayloadEvents();
  const exactLinkEvents = await listAiDebugPayloadEvents({
    jobAnalysisId: "job-debug-exact-link",
  });
  assert.equal(
    exactLinkEvents.find((event) => event.id === failedAttempt.id)
      ?.scenarioPackageId,
    undefined,
    "A failed attempt must not gain a later successful package ID."
  );
  assert.equal(
    exactLinkEvents.find((event) => event.id === successfulAttempt.id)
      ?.scenarioPackageId,
    "package-debug-exact-link"
  );

  await recordScenarioPackageSuccessDebugEvent({
    jobAnalysisId: "job-debug-exact-link",
    scenarioSuggestionId: "suggestion-debug-exact-link",
    scenarioPackageId: "package-debug-exact-link",
    generationKey: "generation-debug-exact-link",
    selectedScenarioTitle: "Exact link scenario",
    caseId: "case-exact-link",
    caseHash: "case-hash-exact-link",
    packHash: "pack-hash-exact",
    promptVersion: "ai-scenario-work-pack-v3",
    schemaVersion: "ai-scenario-work-pack-schema-v4",
    source: "AI_GENERATED",
    cacheStatus: "not_used",
    transactionDurationMs: 17,
    generationEventId: successfulAttempt.id,
    ...generationContractDebugMetadata,
  });
  const successEvents = await listAiDebugPayloadEvents({
    scenarioPackageId: "package-debug-exact-link",
  });
  const persistenceSuccess = successEvents.find(
    (event) => event.stage === "scenario_package_db_persist_succeeded"
  );
  assert.ok(persistenceSuccess);
  assert.equal(persistenceSuccess.status, "success");
  assert.equal(
    persistenceSuccess.metadata?.eventName,
    "scenario_package_persist_succeeded"
  );
  assert.equal(
    persistenceSuccess.metadata?.promptVersion,
    "ai-scenario-work-pack-v3"
  );
  assert.equal(
    persistenceSuccess.metadata?.schemaVersion,
    "ai-scenario-work-pack-schema-v4"
  );
  assert.equal(persistenceSuccess.metadata?.source, "AI_GENERATED");
  assert.equal(persistenceSuccess.metadata?.cacheStatus, "not_used");
  assert.equal(persistenceSuccess.metadata?.packageWrite, "created");
  assert.equal(persistenceSuccess.metadata?.transactionResult, "committed");
  assert.equal(persistenceSuccess.metadata?.reusedGeneratedOutput, false);
  assert.equal(persistenceSuccess.metadata?.transactionDurationMs, 17);
  assert.equal(persistenceSuccess.metadata?.generationEventId, successfulAttempt.id);
  assert.equal(
    persistenceSuccess.metadata?.workPackAttemptId,
    generationContractDebugMetadata.workPackAttemptId
  );
  assert.equal(
    persistenceSuccess.metadata?.generationContractVersion,
    generationContractDebugMetadata.generationContractVersion
  );
  assert.equal(
    persistenceSuccess.metadata?.generationContractSemanticHash,
    generationContractDebugMetadata.generationContractSemanticHash
  );
  assert.equal(
    persistenceSuccess.metadata?.generationContractSnapshotHash,
    generationContractDebugMetadata.generationContractSnapshotHash
  );
  assert.equal(
    persistenceSuccess.metadata?.generationExecutionIdentityHash,
    generationContractDebugMetadata.generationExecutionIdentityHash
  );
  assert.equal(
    (persistenceSuccess.normalizedOutput as Record<string, unknown>)
      .selectedScenarioId,
    "suggestion-debug-exact-link"
  );
  assert.equal(
    (persistenceSuccess.normalizedOutput as Record<string, unknown>).caseId,
    "case-exact-link"
  );
  assert.equal(
    (persistenceSuccess.normalizedOutput as Record<string, unknown>).caseHash,
    "case-hash-exact-link"
  );
  assert.equal(
    (persistenceSuccess.normalizedOutput as Record<string, unknown>).packHash,
    "pack-hash-exact"
  );
  assert.equal(
    getAiDebugPayloadBlocksForTab(persistenceSuccess, "system_outputs").some(
      (block) => block.key === "uiFieldValues"
    ),
    true,
    "Admin serialization must expose the persistence success metadata."
  );

  await clearPersistedAiDebugPayloadEventsForTest();
  console.log("ai-debug-payloads.test.ts PASS");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

type ExpectedGenerationIdentityMetadata = {
  workPackAttemptId: string;
  generationContractSemanticHash: string;
  generationContractSnapshotHash: string;
  generationExecutionIdentityHash: string;
};

function assertGenerationIdentityMetadata(
  event: AiDebugPayloadEvent,
  expected: ExpectedGenerationIdentityMetadata
) {
  assert.equal(
    event.metadata?.workPackAttemptId,
    expected.workPackAttemptId
  );
  assert.equal(
    event.metadata?.generationContractSemanticHash,
    expected.generationContractSemanticHash
  );
  assert.equal(
    event.metadata?.generationContractSnapshotHash,
    expected.generationContractSnapshotHash
  );
  assert.equal(
    event.metadata?.generationExecutionIdentityHash,
    expected.generationExecutionIdentityHash
  );
}

function assertRuntimeSchemaProbeBehavior(databaseUrl: string) {
  const databasePath = decodeURIComponent(new URL(databaseUrl).pathname);
  assert.equal(
    isPathInsideSystemTemporaryDirectory(databasePath),
    true,
    "Runtime schema probes must use a disposable SQLite database."
  );
  const readySchemaBefore = readSqliteSchema(databasePath);
  const readyProbe = runRuntimeSchemaProbe(databasePath, "ready");
  assert.equal(readyProbe.status, 0, readyProbe.stderr);
  assert.match(readyProbe.stdout, /PASS \(ready\)/);
  assert.equal(
    readSqliteSchema(databasePath),
    readySchemaBefore,
    "A successful runtime schema probe must not mutate the database schema."
  );

  const missingSchemaPath = `${databasePath}.missing-schema-probe`;
  assert.equal(isPathInsideSystemTemporaryDirectory(missingSchemaPath), true);
  rmSync(missingSchemaPath, { force: true });
  try {
    const failedProbe = runRuntimeSchemaProbe(missingSchemaPath, "ready");
    assert.notEqual(
      failedProbe.status,
      0,
      "A missing runtime schema must fail startup probing."
    );
    assert.match(
      failedProbe.stderr,
      /AiDebugEvent schema is not current; apply Prisma migrations before starting the application\./
    );
    assert.match(
      failedProbe.stderr,
      /AI_DEBUG_DATABASE_MIGRATION_REQUIRED/
    );
    assert.equal(
      readSqliteSchema(missingSchemaPath),
      "",
      "A failed runtime schema probe must not create tables or columns."
    );

    const typedMissingProbe = runRuntimeSchemaProbe(
      missingSchemaPath,
      "missing"
    );
    assert.equal(typedMissingProbe.status, 0, typedMissingProbe.stderr);
    assert.match(typedMissingProbe.stdout, /PASS \(missing\)/);
    assert.equal(
      readSqliteSchema(missingSchemaPath),
      "",
      "The typed missing-schema probe must remain read-only."
    );
  } finally {
    rmSync(missingSchemaPath, { force: true });
  }
}

function runRuntimeSchemaProbe(
  databasePath: string,
  expected: "missing" | "ready"
) {
  return spawnSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      resolve(process.cwd(), "scripts/ai-debug-schema-probe.ts"),
      expected,
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_URL: `file:${databasePath}`,
      },
      encoding: "utf8",
    }
  );
}

function readSqliteSchema(databasePath: string) {
  if (!existsSync(databasePath)) return "";
  return spawnSync(
    "sqlite3",
    [
      databasePath,
      "SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name;",
    ],
    { encoding: "utf8" }
  ).stdout;
}

function isDisposableSqliteDatabaseUrl(databaseUrl: string) {
  if (!databaseUrl.startsWith("file:")) return false;
  try {
    return isPathInsideSystemTemporaryDirectory(
      decodeURIComponent(new URL(databaseUrl).pathname)
    );
  } catch {
    return false;
  }
}

function isPathInsideSystemTemporaryDirectory(path: string) {
  const temporaryRoot = resolve(tmpdir());
  const candidate = resolve(path);
  return (
    candidate !== temporaryRoot &&
    candidate.startsWith(`${temporaryRoot}/`)
  );
}
