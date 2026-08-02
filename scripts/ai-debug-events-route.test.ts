import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { isAbsolute, relative, resolve, sep } from "node:path";
import type { PrismaClient } from "@prisma/client";
import {
  buildGenerationContractSnapshot,
  canonicalGenerationContractStringify,
} from "../lib/generation-contract-snapshot";
import { TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION } from "../lib/evaluator-provenance";

const runId =
  `ai_debug_route_${Date.now().toString(36)}_` + randomUUID().slice(0, 8);
const companyId = `${runId}_company`;
const jobAnalysisId = `${runId}_job`;
const scenarioSuggestionId = `${runId}_suggestion`;
const scenarioPackageId = `${runId}_package`;
let snapshotHash = "";
let semanticHash = "";
const executionIdentityHash = "3".repeat(64);
const firstAttemptId = `${runId}_attempt_1`;
const secondAttemptId = `${runId}_attempt_2`;
const firstEventId = `${runId}_event_1`;
const secondEventId = `${runId}_event_2`;
const adminToken = `${runId}_admin_token`;
const nonAdminToken = `${runId}_candidate_token`;

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  assertDisposableDatabaseUrl(databaseUrl);

  const { PrismaClient } = await import("@prisma/client");
  const client = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });
  let nextServer: ChildProcess | undefined;
  let nextOutput = "";

  try {
    await seedDatabase(client);
    const port = await availablePort();
    nextServer = startNextServer({
      databaseUrl,
      port,
      onOutput: (chunk) => {
        nextOutput = `${nextOutput}${chunk}`.slice(-40_000);
      },
    });
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForRoute(baseUrl, nextServer, () => nextOutput);

    const unauthenticated = await getJson(
      `${baseUrl}/api/admin/ai-debug-events?workPackAttemptId=${encodeURIComponent(firstAttemptId)}`
    );
    assert.equal(unauthenticated.status, 401);
    assert.deepEqual(unauthenticated.body, {
      ok: false,
      error: "Unauthorized",
    });

    const forbidden = await getJson(
      `${baseUrl}/api/admin/ai-debug-events?workPackAttemptId=${encodeURIComponent(firstAttemptId)}`,
      nonAdminToken
    );
    assert.equal(forbidden.status, 403);
    assert.deepEqual(forbidden.body, {
      ok: false,
      error: "Forbidden",
    });

    const broad = await getJson(
      `${baseUrl}/api/admin/ai-debug-events?jobAnalysisId=${encodeURIComponent(jobAnalysisId)}&scenarioPackageId=${encodeURIComponent(scenarioPackageId)}`,
      adminToken
    );
    assert.equal(
      broad.status,
      200,
      `Broad admin diagnostics request failed: ${JSON.stringify(broad.body)}\n${nextOutput}`
    );
    const broadEvents = responseEvents(broad.body);
    assert.equal(broadEvents.some((event) => event.id === firstEventId), true);
    assert.equal(broadEvents.some((event) => event.id === secondEventId), true);
    assert.equal(
      broadEvents.some(
        (event) =>
          event.id === `scenario-package-snapshot-${scenarioPackageId}`
      ),
      true,
      "The broad fixture must prove that this package can produce a synthetic snapshot."
    );

    const exactUrl = new URL("/api/admin/ai-debug-events", baseUrl);
    exactUrl.searchParams.set("jobAnalysisId", jobAnalysisId);
    exactUrl.searchParams.set("scenarioSuggestionId", scenarioSuggestionId);
    exactUrl.searchParams.set("scenarioPackageId", scenarioPackageId);
    exactUrl.searchParams.set("generationKey", `${runId}_generation`);
    exactUrl.searchParams.set("workPackAttemptId", firstAttemptId);
    const exact = await getJson(exactUrl.toString(), adminToken);
    assert.equal(
      exact.status,
      200,
      `Exact-attempt admin diagnostics request failed: ${JSON.stringify(exact.body)}\n${nextOutput}`
    );
    assert.equal(exact.body.ok, true);
    const exactFilters = asRecord(exact.body.filters);
    assert.equal(exactFilters.jobAnalysisId, jobAnalysisId);
    assert.equal(exactFilters.scenarioSuggestionId, scenarioSuggestionId);
    assert.equal(exactFilters.scenarioPackageId, scenarioPackageId);
    assert.equal(exactFilters.generationKey, `${runId}_generation`);
    assert.equal(exactFilters.workPackAttemptId, firstAttemptId);

    const exactEvents = responseEvents(exact.body);
    assert.deepEqual(
      exactEvents.map((event) => event.id),
      [firstEventId],
      "The actual admin GET boundary must return only the authoritative attempt."
    );
    assert.equal(
      exactEvents.some((event) => event.id === secondEventId),
      false
    );
    assert.equal(
      exactEvents.some(
        (event) =>
          event.id === `scenario-package-snapshot-${scenarioPackageId}`
      ),
      false,
      "Exact-attempt responses must not append the unbound synthetic package snapshot."
    );
    assert.equal(
      asRecord(exactEvents[0]?.metadata).workPackAttemptId,
      firstAttemptId
    );

    const exactWithMismatchedLink = new URL(
      "/api/admin/ai-debug-events",
      baseUrl
    );
    exactWithMismatchedLink.searchParams.set(
      "jobAnalysisId",
      `${runId}_different_job`
    );
    exactWithMismatchedLink.searchParams.set(
      "workPackAttemptId",
      firstAttemptId
    );
    const mismatchedLink = await getJson(
      exactWithMismatchedLink.toString(),
      adminToken
    );
    assert.equal(mismatchedLink.status, 200);
    assert.deepEqual(
      responseEvents(mismatchedLink.body),
      [],
      "Exact-attempt retrieval must AND-bind any supplied durable links."
    );
  } finally {
    if (nextServer) await stopServer(nextServer);
    await client.$disconnect();
  }

  console.log("ai-debug-events-route.test.ts PASS");
}

async function seedDatabase(client: PrismaClient) {
  const adminUserId = `${runId}_admin`;
  const nonAdminUserId = `${runId}_candidate`;
  await client.$transaction([
    client.user.create({
      data: {
        id: adminUserId,
        name: "AI Debug Route Admin",
        email: `${adminUserId}@route.invalid`,
        passwordHash: "test-only",
        role: "ADMIN",
      },
    }),
    client.user.create({
      data: {
        id: nonAdminUserId,
        name: "AI Debug Route Candidate",
        email: `${nonAdminUserId}@route.invalid`,
        passwordHash: "test-only",
        role: "CANDIDATE",
      },
    }),
  ]);
  await client.$transaction([
    client.session.create({
      data: {
        id: `${runId}_admin_session`,
        userId: adminUserId,
        sessionTokenHash: hashSessionToken(adminToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    }),
    client.session.create({
      data: {
        id: `${runId}_candidate_session`,
        userId: nonAdminUserId,
        sessionTokenHash: hashSessionToken(nonAdminToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    }),
  ]);
  await client.companyProfile.create({
    data: {
      id: companyId,
      companyName: `AI Debug Route Company ${runId}`,
      sector: "Test",
      productType: "Diagnostics",
      targetUsers: "Administrators",
      companyDescription: "Disposable admin diagnostics route fixture.",
      realBusinessProblems: "Exact-attempt diagnostics isolation.",
    },
  });
  await client.jobAnalysis.create({
    data: {
      id: jobAnalysisId,
      companyProfileId: companyId,
      jobTitle: "Diagnostics Engineer",
      roleFamily: "Backend",
      seniority: "Mid",
      jobPostText: "Inspect isolated generation diagnostics.",
      firstMonthResponsibilities: "Verify attempt-scoped telemetry.",
      successDefinition: "No cross-attempt diagnostic contamination.",
      analysisDepth: "STANDARD",
      candidateTimeLimit: "30 minutes",
      scenarioPreference: "Debugging",
      analysisOutputJson: "{}",
      scenarioBriefJson: "{}",
      aiScenarioLastModel: "route-test-model",
    },
  });
  await client.scenarioSuggestion.create({
    data: {
      id: scenarioSuggestionId,
      jobAnalysisId,
      variant: "PRIMARY",
      title: "Diagnostics isolation",
      scenarioType: "debugging",
      difficulty: "Orta",
      estimatedDurationMinutes: 30,
      companyContext: "Disposable route fixture",
      problemContext: "Two attempts share the same job and package links.",
      candidateTask: "Inspect the correct attempt.",
      rubricProfile: "balanced",
      companyExplanation: "Tests exact-attempt diagnostics.",
      source: "ROUTE_TEST",
      generationKey: `${runId}_generation`,
      isSelected: true,
      selectedAt: new Date(),
    },
  });
  const snapshot = buildRouteSnapshot();
  snapshotHash = snapshot.contractIdentity.snapshotHash;
  semanticHash = snapshot.contractIdentity.semanticHash;
  await client.generationContractSnapshotRecord.create({
    data: {
      snapshotHash,
      semanticHash,
      contractVersion: snapshot.contractIdentity.version,
      canonicalHashVersion:
        snapshot.contractIdentity.canonicalHashVersion,
      jobAnalysisId,
      companyProfileId: companyId,
      selectedScenarioId: scenarioSuggestionId,
      snapshotJson: canonicalGenerationContractStringify(snapshot),
    },
  });
  await client.scenarioPackage.create({
    data: {
      id: scenarioPackageId,
      jobAnalysisId,
      sourceScenarioSuggestionId: scenarioSuggestionId,
      generationLineageMode: "SNAPSHOT_BOUND",
      generationContractVersion: snapshot.contractIdentity.version,
      generationContractSemanticHash: semanticHash,
      generationContractSnapshotHash: snapshotHash,
      generationExecutionIdentityHash: executionIdentityHash,
      workPackAttemptId: firstAttemptId,
      status: "READY",
      title: "Diagnostics isolation package",
      variant: "PRIMARY",
      scenarioType: "debugging",
      difficulty: "Orta",
      estimatedDurationMinutes: 30,
      companyContext: "Disposable route fixture",
      problemContext: "Two attempts share the same persisted links.",
      candidateTask: "Inspect the correct attempt.",
      rubricProfile: "balanced",
      companyExplanation: "Tests exact-attempt diagnostics.",
      candidatePreviewJson: JSON.stringify({ title: "Candidate preview" }),
      companyEvidenceJson: "{}",
      scenarioDataPackJson: JSON.stringify({ title: "Persisted work pack" }),
      scenarioDataPackEvaluationJson: JSON.stringify({ outcome: "VALID" }),
      scenarioDataPackSource: "AI_GENERATED",
    },
  });

  const firstEvent = debugEvent({
    id: firstEventId,
    workPackAttemptId: firstAttemptId,
    status: "success",
    createdAt: new Date(Date.now() - 1_000),
  });
  const secondEvent = debugEvent({
    id: secondEventId,
    workPackAttemptId: secondAttemptId,
    status: "failed",
    createdAt: new Date(),
  });
  await client.$transaction([
    client.aiDebugEvent.create({ data: firstEvent.row }),
    client.aiDebugEvent.create({ data: secondEvent.row }),
  ]);
}

function buildRouteSnapshot() {
  return buildGenerationContractSnapshot({
    currentSourceIdentities: {
      jobAnalysisId,
      companyProfileId: companyId,
    },
    currentJobFacts: {
      jobTitle: "Diagnostics Engineer",
      rawRoleFamily: "Backend",
      seniority: "Mid",
      sector: "Test",
      companyContext: "Disposable admin diagnostics route fixture.",
    },
    approvedEvaluationPlanJson: null,
    selectedScenarioFacts: {
      selectedScenarioId: scenarioSuggestionId,
      generationKey: `${runId}_generation`,
      selectedScenarioInputHash: "4".repeat(64),
      aiMetadataJson: null,
      title: "Diagnostics isolation",
      variant: "PRIMARY",
      scenarioType: "debugging",
      problemContext: "Two attempts share the same job and package links.",
      candidateTask: "Inspect the correct attempt.",
      companyContext: "Disposable route fixture",
      reportedProblems: ["Cross-attempt contamination"],
      measuredSkillAreas: ["Diagnostics isolation"],
      testedSkills: ["Backend"],
      supportingSkills: [],
      difficulty: "MID",
      estimatedDurationMinutes: 30,
      answerFields: ["analysis"],
      historicalJobFacts: null,
    },
    trustedEvaluatorSourceLedger: [],
    policyBindings: {
      scenarioWorkPackVersion: "scenario-work-pack-route-fixture-v1",
      scenarioWorkPackEvaluationVersion:
        "scenario-work-pack-evaluation-route-fixture-v1",
      scenarioCaseSpecVersion: "scenario-case-route-fixture-v1",
      evaluatorContractVersion: "evaluator-route-fixture-v1",
      evaluationFrameworkVersion: "evaluation-framework-route-fixture-v1",
      approvedEvaluationPlanSchemaVersion:
        "approved-plan-route-fixture-v1",
      evaluationApproachMaterialContractVersion:
        "material-contract-route-fixture-v1",
      candidateEvidenceBudgetVersion: "evidence-budget-route-fixture-v1",
      candidateEvidenceRedundancyVersion:
        "evidence-redundancy-route-fixture-v1",
      trustedEvaluatorSourceLedgerVersion:
        TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
      roleCapabilityTaxonomyVersion: "role-taxonomy-route-fixture-v1",
      assessmentWorkModeResolverVersion:
        "work-mode-route-fixture-v1",
      responseModeContractVersion: "response-mode-route-fixture-v1",
      metricContractVersion: "metric-contract-route-fixture-v1",
      stagingPayloadVersion: "staging-route-fixture-v1",
    },
    deterministicDerivations: {
      evaluationApproach: {
        status: "UNRESOLVED",
        resolverVersion: "evaluation-approach-route-fixture-v1",
        source: "UNRESOLVED",
        id: null,
        taskClass: null,
      },
      materialContract: {
        status: "UNRESOLVED",
        version: "material-contract-route-fixture-v1",
        approachId: null,
      },
      canonicalRole: {
        status: "UNRESOLVED",
        resolverVersion: "role-resolver-route-fixture-v1",
        canonicalRoleFamilyId: null,
        source: "UNRESOLVED",
      },
      taskClass: {
        status: "UNRESOLVED",
        resolverVersion: "task-class-resolver-route-fixture-v1",
        taskClass: null,
        source: "UNRESOLVED",
      },
      candidateEvidenceDifficulty: {
        status: "RESOLVED",
        resolverVersion: "evidence-budget-route-fixture-v1",
        source: "SELECTED_SCENARIO_VARIANT",
        value: "balanced",
      },
    },
    securityAndVisibilityBindings: {
      candidateArtifactPolicyVersion:
        "candidate-artifact-policy-route-fixture-v1",
      candidateArtifactEvidenceContractVersion:
        "candidate-artifact-evidence-route-fixture-v1",
      candidateArtifactSemanticGateVersion:
        "candidate-artifact-semantic-gate-route-fixture-v1",
      logicalEvidenceIdentifierContractVersion:
        "logical-evidence-identifier-route-fixture-v1",
      logicalEvidenceCanonicalizerVersion:
        "logical-evidence-canonicalizer-route-fixture-v1",
      questionEvidenceClosureVersion:
        "question-evidence-closure-route-fixture-v1",
      evaluatorIntegrityVersion:
        "evaluator-integrity-route-fixture-v1",
      repairPatchVersion: "repair-patch-route-fixture-v1",
      downloadEligibilityPolicyVersion:
        "download-policy-route-fixture-v1",
    },
  });
}

function debugEvent({
  id,
  workPackAttemptId,
  status,
  createdAt,
}: {
  id: string;
  workPackAttemptId: string;
  status: "success" | "failed";
  createdAt: Date;
}) {
  const metadata = {
    workPackAttemptId,
    generationContractSemanticHash: semanticHash,
    generationContractSnapshotHash: snapshotHash,
    generationExecutionIdentityHash: executionIdentityHash,
  };
  const event = {
    id,
    jobAnalysisId,
    scenarioSuggestionId,
    scenarioPackageId,
    generationKey: `${runId}_generation`,
    stage: "work_pack_generation",
    provider: "openai",
    status,
    createdAt: createdAt.toISOString(),
    metadata,
  };
  return {
    row: {
      id,
      eventId: id,
      jobAnalysisId,
      scenarioSuggestionId,
      scenarioPackageId,
      generationKey: `${runId}_generation`,
      workPackAttemptId,
      stage: event.stage,
      provider: event.provider,
      status,
      metadataJson: JSON.stringify(metadata),
      eventJson: JSON.stringify(event),
      createdAt,
    },
  };
}

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("base64url");
}

function responseEvents(body: Record<string, unknown>) {
  assert.ok(Array.isArray(body.events), "Expected an events array.");
  return body.events.map((event) => asRecord(event));
}

function asRecord(value: unknown): Record<string, unknown> {
  assert.ok(value && typeof value === "object" && !Array.isArray(value));
  return value as Record<string, unknown>;
}

async function getJson(url: string, sessionToken?: string) {
  const response = await fetch(url, {
    headers: sessionToken
      ? { cookie: `neda_session=${encodeURIComponent(sessionToken)}` }
      : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  return {
    status: response.status,
    body: asRecord(await response.json()),
  };
}

function startNextServer({
  databaseUrl,
  port,
  onOutput,
}: {
  databaseUrl: string;
  port: number;
  onOutput: (chunk: string) => void;
}) {
  const child = spawn(
    process.execPath,
    [
      resolve(process.cwd(), "node_modules/next/dist/bin/next"),
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "development",
        DATABASE_URL: databaseUrl,
        NEXT_TELEMETRY_DISABLED: "1",
        ENABLE_AI_DEBUG_PAYLOADS: "true",
        NEDWORK_INTERNAL_BASE_URL: "",
        NEDWORK_BRIDGE_HMAC_SECRET: "",
        NEDA_PUBLIC_BASE_URL: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  child.stdout?.on("data", (chunk) => onOutput(String(chunk)));
  child.stderr?.on("data", (chunk) => onOutput(String(chunk)));
  return child;
}

async function waitForRoute(
  baseUrl: string,
  server: ChildProcess,
  output: () => string
) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(
        `Next server exited early (${server.exitCode}):\n${output()}`
      );
    }
    try {
      const response = await fetch(`${baseUrl}/api/admin/ai-debug-events`, {
        signal: AbortSignal.timeout(2_000),
      });
      if (response.status === 401) return;
    } catch {
      // The route is still compiling.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 200));
  }
  throw new Error(`Timed out waiting for admin diagnostics route:\n${output()}`);
}

async function stopServer(server: ChildProcess) {
  if (server.exitCode !== null) return;
  server.kill("SIGTERM");
  await Promise.race([
    once(server, "exit"),
    new Promise((resolveTimeout) => setTimeout(resolveTimeout, 5_000)),
  ]);
  if (server.exitCode === null) {
    server.kill("SIGKILL");
    await once(server, "exit");
  }
}

function assertDisposableDatabaseUrl(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
  assert.equal(parsed.protocol, "file:");
  const databasePath = resolve(decodeURIComponent(parsed.pathname));
  const temporaryRoot = resolve(tmpdir());
  assert.ok(isWithin(databasePath, temporaryRoot));
  assert.ok(isAbsolute(databasePath));
  assert.doesNotMatch(databasePath, /(?:^|\/)prisma\/dev\.db$/);
}

function isWithin(candidate: string, root: string) {
  const path = relative(root, candidate);
  return (
    path !== "" &&
    path !== ".." &&
    !path.startsWith(`..${sep}`) &&
    !isAbsolute(path)
  );
}

async function availablePort() {
  const server = createServer();
  server.unref();
  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const port = address.port;
  await new Promise<void>((resolveClose, rejectClose) => {
    server.close((error) => (error ? rejectClose(error) : resolveClose()));
  });
  return port;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
