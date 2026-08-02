import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import {
  basename,
  dirname,
  isAbsolute,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";
import type { PrismaClient } from "@prisma/client";
import { isGenerationContractIdentityError } from "../lib/generation-contract-snapshot";
import type { ScenarioPackageGenerationFlightTiming } from "../lib/scenario-package-generation-flight-db";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import type {
  AiWorkPackOutput,
  GeneratedScenarioDataPackResult,
  WorkPackGenerationContractContext,
} from "../lib/scenario-work-pack-ai";

type PreparationOptions =
  import("../lib/scenario-packages-db").ScenarioPackagePreparationOptions;
type FlightTelemetryEvent = Parameters<
  NonNullable<PreparationOptions["flightTelemetryRecorder"]>
>[0];
type SuccessTelemetryEvent = Parameters<
  NonNullable<PreparationOptions["successTelemetryRecorder"]>
>[0];

const INPUT_FIXTURE_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p23-input.json";
const INITIAL_FIXTURE_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p23-initial.json";
const REPAIR_PATCH_FIXTURE_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p23-repair-patch.json";
const EXPECTED_ARTIFACT_IDS_BY_SECTION = {
  q_1: ["art_1", "art_2", "art_3", "art_4"],
  q_2: ["art_1", "art_2", "art_4", "art_5"],
  q_3: ["art_1", "art_2", "art_3", "art_4"],
  q_4: ["art_1", "art_2", "art_3", "art_4", "art_5"],
} as const;
const runId = `p23_flight_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`;
const companyId = `${runId}_company`;
const liveDatabasePath = resolve(process.cwd(), "prisma/dev.db");

let createPreparationService!: typeof import("../lib/scenario-packages-db")["createScenarioPackagePreparationService"];
let isTransactionError!: typeof import("../lib/scenario-packages-db")["isScenarioPackageTransactionError"];
let assertInputGenerationContractBinding!: typeof import("../lib/scenario-packages-db")["assertScenarioDataPackInputGenerationContractBinding"];
let assertPublicationGenerationLineage!: typeof import("../lib/scenario-packages-db")["assertScenarioPackagePublicationGenerationLineage"];
let generationContractDebugMetadataForTest!: typeof import("../lib/scenario-packages-db")["generationContractDebugMetadata"];
let regenerateScenarioPackage!: typeof import("../lib/scenario-packages-db")["regenerateScenarioDataPackForPackage"];
let generateDataPack!: typeof import("../lib/scenario-work-pack-ai")["generateScenarioDataPack"];
let generateDataPackWithRetry!: typeof import("../lib/scenario-work-pack-ai")["generateScenarioDataPackWithRetry"];
let flushAiDebugWrites!: typeof import("../lib/ai-debug-payloads")["flushAiDebugPayloadEventWrites"];
let listAiDebugEvents!: typeof import("../lib/ai-debug-payloads")["listAiDebugPayloadEvents"];
let recordAiDebugEvent!: typeof import("../lib/ai-debug-payloads")["recordAiDebugPayloadEvent"];

type Fixture = {
  input: ScenarioDataPackBuildInput;
  initial: AiWorkPackOutput;
  repairPatch: unknown;
  jobAnalysisId: string;
  suggestionId: string;
};

type DatabaseSafetySnapshot = {
  databasePath: string;
  live: ReturnType<typeof snapshotFile>;
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function readFixture<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return String(hash >>> 0);
}

function scenarioBriefJson(input: ScenarioDataPackBuildInput) {
  return JSON.stringify({ measuredSkillAreas: input.measuredSkillAreas });
}

function deferred() {
  let resolvePromise!: () => void;
  let rejectPromise!: (reason?: unknown) => void;
  const promise = new Promise<void>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });
  return { promise, resolve: resolvePromise, reject: rejectPromise };
}

function quietHeartbeatDelay() {
  return new Promise<void>(() => undefined);
}

const quietSuccessTelemetry = async () => undefined;
const quietFlightTelemetry = async () => null;

const flightTiming: ScenarioPackageGenerationFlightTiming = {
  leaseDurationMs: 10_000,
  heartbeatIntervalMs: 1_000,
  followerWaitTimeoutMs: 5_000,
  pollIntervalMs: 10,
};
const fixtureGenerationEnv = {
  NODE_ENV: "test",
  AI_SCENARIO_PROVIDER: "openai",
  OPENAI_API_KEY: "p23-flight-fixture-key",
  WORK_PACK_VALIDATION_MODE: "strict",
  ENABLE_AI_DEBUG_PAYLOADS: "true",
} satisfies Partial<NodeJS.ProcessEnv>;

function assertGenerationContractLineage(
  value: {
    generationContractVersion: string | null;
    generationContractSemanticHash: string | null;
    generationContractSnapshotHash: string | null;
    generationExecutionIdentityHash: string | null;
    workPackAttemptId: string | null;
  },
  context: WorkPackGenerationContractContext
) {
  assert.equal(
    value.generationContractVersion,
    context.snapshot.contractIdentity.version
  );
  assert.equal(
    value.generationContractSemanticHash,
    context.snapshot.contractIdentity.semanticHash
  );
  assert.equal(
    value.generationContractSnapshotHash,
    context.snapshot.contractIdentity.snapshotHash
  );
  assert.equal(
    value.generationExecutionIdentityHash,
    context.executionIdentity.hash
  );
  assert.equal(value.workPackAttemptId, context.workPackAttemptId);
}

function snapshotFile(path: string) {
  if (!existsSync(path)) return { exists: false as const };
  const stat = statSync(path, { bigint: true });
  return {
    exists: true as const,
    mtimeNs: stat.mtimeNs.toString(),
    size: stat.size.toString(),
    ino: stat.ino.toString(),
  };
}

function isWithin(candidate: string, root: string) {
  const path = relative(root, candidate);
  return (
    path === "" ||
    (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path))
  );
}

function assertSafeTemporaryDatabase(): DatabaseSafetySnapshot {
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL is required for P2.3 flight tests");
  const parsed = new URL(databaseUrl);
  assert.equal(parsed.protocol, "file:", "only SQLite file: URLs are allowed");
  assert.ok(
    parsed.hostname === "" || parsed.hostname === "localhost",
    "remote file URL hosts are not allowed"
  );
  const rawPath = fileURLToPath(parsed);
  assert.ok(rawPath.startsWith(sep), "an absolute SQLite path is required");
  const databasePath = existsSync(rawPath)
    ? realpathSync(rawPath)
    : resolve(realpathSync(dirname(rawPath)), basename(rawPath));
  const temporaryRoots = [tmpdir(), "/tmp", "/private/tmp"]
    .filter((value, index, values) => values.indexOf(value) === index)
    .filter((value) => existsSync(value))
    .map((value) => realpathSync(value));
  assert.ok(
    temporaryRoots.some((root) => isWithin(databasePath, root)),
    `P2.3 flight tests refuse non-temporary database ${databasePath}`
  );
  const livePath = existsSync(liveDatabasePath)
    ? realpathSync(liveDatabasePath)
    : liveDatabasePath;
  assert.notEqual(databasePath, livePath, "P2.3 flight tests refuse prisma/dev.db");
  assert.doesNotMatch(databasePath, /(?:^|\/)prisma\/dev\.db$/);
  return { databasePath, live: snapshotFile(liveDatabasePath) };
}

function assertLiveDatabaseUnchanged(snapshot: DatabaseSafetySnapshot) {
  assert.deepEqual(
    snapshotFile(liveDatabasePath),
    snapshot.live,
    "prisma/dev.db changed while P2.3 flight tests were running"
  );
}

function fixtureFor(
  label: "exact" | "retry" | "identity_failure"
): Fixture {
  const capturedInput = readFixture<ScenarioDataPackBuildInput>(
    INPUT_FIXTURE_PATH
  );
  const input = {
    ...capturedInput,
    approvedJobContextHash: hashText(scenarioBriefJson(capturedInput)),
    approvedEvaluationPlanHash: null,
  };
  const initial = readFixture<AiWorkPackOutput>(INITIAL_FIXTURE_PATH);
  const repairPatch = readFixture<unknown>(REPAIR_PATCH_FIXTURE_PATH);
  const jobAnalysisId = `${runId}_${label}_job`;
  const suggestionId = `${runId}_${label}_suggestion`;
  return {
    input: {
      ...input,
      jobAnalysisId,
      selectedScenarioId: suggestionId,
      generationKey: `${input.generationKey}:${runId}:${label}`,
    },
    initial,
    repairPatch,
    jobAnalysisId,
    suggestionId,
  };
}

async function seedFixture(client: PrismaClient, fixture: Fixture) {
  const { input, initial } = fixture;
  const selectedScenarioSnapshot = input.selectedScenarioSnapshot as
    | { evaluationTaskClass?: unknown; taskClass?: unknown }
    | undefined;
  await client.jobAnalysis.create({
    data: {
      id: fixture.jobAnalysisId,
      companyProfileId: companyId,
      jobTitle: input.jobTitle,
      roleFamily: input.roleFamily,
      seniority: input.seniority ?? "Mid",
      jobPostText:
        "Synthetic MaviLiman QA role for the exact P2.3 closure fixture.",
      firstMonthResponsibilities:
        "Investigate typed API, log, source and observed-run evidence.",
      successDefinition:
        "Produce candidate-visible, evaluator-grounded diagnostic evidence.",
      techStack: JSON.stringify(input.testedSkills),
      mustHaveSkills: JSON.stringify(input.testedSkills),
      niceToHaveSkills: JSON.stringify(input.supportingSkills),
      criticalSkillAreas: JSON.stringify(input.measuredSkillAreas),
      evaluationPriorities: "[]",
      analysisDepth: "STANDARD",
      candidateTimeLimit: `${input.assessmentDurationMinutes ?? 45} minutes`,
      scenarioPreference: "QA investigation",
      analysisOutputJson: JSON.stringify({
        recommendedScenarioType: input.scenarioType,
      }),
      scenarioBriefJson: scenarioBriefJson(input),
      draftInputJson: "{}",
    },
  });
  await client.scenarioSuggestion.create({
    data: {
      id: fixture.suggestionId,
      jobAnalysisId: fixture.jobAnalysisId,
      variant: "DIFFERENTIATING",
      scenarioMode: "STANDARD_SCENARIO",
      title: input.selectedScenarioTitle ?? initial.packageTitle,
      scenarioType: input.scenarioType,
      difficulty: input.scenarioDifficulty ?? "discriminating",
      estimatedDurationMinutes: input.assessmentDurationMinutes ?? 45,
      companyContext: input.companyContext ?? "",
      problemContext: input.problemContext,
      reportedProblemJson: JSON.stringify(input.reportedProblems),
      candidateTask: input.candidateTask,
      answerFieldsJson: JSON.stringify(
        initial.questions.map((question) => question.id)
      ),
      measuredSkillAreasJson: JSON.stringify(input.measuredSkillAreas),
      testedSkillsJson: JSON.stringify(input.testedSkills),
      supportingSkillsJson: JSON.stringify(input.supportingSkills),
      expectedStrongSignalsJson: JSON.stringify(
        initial.hiddenEvaluator.strongSignals
      ),
      weakSignalsJson: JSON.stringify(initial.hiddenEvaluator.weakSignals),
      followUpQuestionsJson: JSON.stringify(
        initial.ownershipPrompts.map((prompt) => prompt.prompt)
      ),
      rubricProfile: "maviliman-question-evidence-closure-v1",
      companyExplanation: "Exact disposable MaviLiman P2.3 flight fixture",
      source: "AI",
      generationKey: input.generationKey,
      aiMetadataJson: JSON.stringify({
        evaluationApproach: input.evaluationApproach,
        evaluationTaskClass:
          selectedScenarioSnapshot?.evaluationTaskClass ?? null,
        taskClass: selectedScenarioSnapshot?.taskClass ?? null,
        approvedEvaluationPlanHash:
          input.selectedScenarioApprovedEvaluationPlanHash ?? null,
        trustedEvaluatorSourceLedger: input.trustedEvaluatorSourceLedger ?? [],
      }),
    },
  });
}

function assertCanonicalMembership(value: unknown) {
  assert.ok(value && typeof value === "object");
  const sections = (value as { answerSections?: unknown }).answerSections;
  assert.ok(Array.isArray(sections));
  assert.equal(sections.length, 4);
  for (const section of sections) {
    assert.ok(section && typeof section === "object");
    const id = (section as { id?: unknown }).id;
    assert.equal(typeof id, "string");
    const expected = EXPECTED_ARTIFACT_IDS_BY_SECTION[
      id as keyof typeof EXPECTED_ARTIFACT_IDS_BY_SECTION
    ];
    assert.ok(expected, `unexpected answer section ${id}`);
    assert.deepEqual(
      (section as { relevantArtifactIds?: unknown }).relevantArtifactIds,
      expected
    );
  }
}

function assertCanonicalGeneration(generated: GeneratedScenarioDataPackResult) {
  assert.equal(generated.validation.ok, true, generated.validation.errors.join("; "));
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(generated.generationMetadata.repairApplied, true);
  assert.equal(generated.generationMetadata.repairPatchApplied, true);
  assert.equal(generated.generationMetadata.repairPatchNoProgress, false);
  assert.equal(
    generated.generationMetadata.logicalEvidenceIdentifierContractVersion,
    "logical-evidence-identifier-contract-v1"
  );
  assert.equal(
    generated.generationMetadata.workPackRepairPatchVersion,
    "work-pack-repair-patch-v1"
  );
  assert.equal(generated.generationMetadata.placeholderIdentifierCount, 2);
  assert.equal(generated.generationMetadata.constrainedRepairChoiceCount, 6);
  assert.equal(
    generated.generationMetadata.unresolvedQuestionEvidenceMembershipCount,
    0
  );
  assert.equal(
    generated.generationMetadata.unresolvedConcreteIdentifierIssueCount,
    0
  );
  assertCanonicalMembership(generated.publicPack);
}

async function buildFixtureDataPack(
  fixture: Fixture,
  counters: { generation: number; repair: number },
  gates?: { entered: ReturnType<typeof deferred>; release: ReturnType<typeof deferred> },
  generationContract?: {
    input: ScenarioDataPackBuildInput;
    context: WorkPackGenerationContractContext;
    observedContexts: WorkPackGenerationContractContext[];
  }
) {
  return generateDataPack({
    input: clone(generationContract?.input ?? fixture.input),
    env: {
      ...fixtureGenerationEnv,
      ENABLE_AI_DEBUG_PAYLOADS: generationContract ? "true" : "false",
    },
    cacheEnabled: false,
    generationContractContext:
      generationContract?.context,
    requestWorkPack: async (options) => {
      if (generationContract) {
        assert.equal(
          options.generationContractContext,
          generationContract.context
        );
        generationContract.observedContexts.push(
          options.generationContractContext
        );
        recordAiDebugEvent({
          stage: "work_pack_generation",
          provider: "openai",
          jobAnalysisId: options.input.jobAnalysisId,
          scenarioSuggestionId: options.input.selectedScenarioId,
          generationKey: options.input.generationKey,
          model: options.model,
          status: "success",
          metadata: {
            retryAttempt:
              options.repairPatchContract ||
              options.repairInstructions?.length
                ? 1
                : 0,
            source: "STATIC_PROVIDER_FIXTURE",
            ...generationContractDebugMetadataForTest(
              generationContract.context
            ),
          },
        });
      }
      if (options.repairPatchContract) {
        counters.repair += 1;
        assert.doesNotMatch(
          JSON.stringify(options.repairPatchContract),
          /generationContract|contractIdentity|currentSourceIdentities|currentJobFacts|approvedPlan|selectedScenarioFacts|policyBindings|unresolvedSourceStates/
        );
        assert.equal(options.repairInstructions, undefined);
        assert.ok(options.repairSourceOutput);
        assert.equal(
          options.repairPatchContract.version,
          "work-pack-repair-patch-v1"
        );
        assert.equal(
          options.repairPatchContract.evaluatorEvidenceReplacements.length,
          1
        );
        assert.deepEqual(
          options.repairPatchContract.evaluatorEvidenceReplacements[0]
            ?.allowedReplacementRefKeys,
          [
            "art_4:run_id",
            "art_4:environment",
            "art_4:api_dock",
            "art_4:ws_dock",
            "art_4:ui_dock",
            "art_4:result",
          ]
        );
        return {
          ok: true as const,
          output: clone(fixture.repairPatch),
          rawOutput: clone(fixture.repairPatch),
        };
      }
      if (options.repairInstructions?.length) {
        throw new Error("P2.3 must use the constrained patch, not full-pack repair");
      }
      counters.generation += 1;
      assert.equal(options.repairSourceOutput, undefined);
      gates?.entered.resolve();
      if (gates) await gates.release.promise;
      return {
        ok: true as const,
        output: clone(fixture.initial),
        rawOutput: clone(fixture.initial),
      };
    },
  });
}

async function assertProductionGenerationBypassesAreClosed(
  client: PrismaClient,
  fixture: Fixture
) {
  const previousNodeEnv = process.env.NODE_ENV;
  let packageBuilderCalls = 0;
  let providerCalls = 0;
  let retryProviderCalls = 0;
  Object.assign(process.env, { NODE_ENV: "production" });
  try {
    await assert.rejects(
      () =>
        createPreparationService(
          client
        ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
          dataPackBuilder: async () => {
            packageBuilderCalls += 1;
            return null;
          },
        }),
      (error: unknown) =>
        isGenerationContractIdentityError(error) &&
        error.code === "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED" &&
        error.source ===
          "prepareReadyScenarioPackageForSuggestion.dataPackBuilder"
    );
    await assert.rejects(
      () =>
        generateDataPack({
          input: clone(fixture.input),
          env: {
            ...fixtureGenerationEnv,
            NODE_ENV: "production",
          },
          cacheEnabled: false,
          requestWorkPack: async () => {
            providerCalls += 1;
            return {
              ok: true as const,
              output: clone(fixture.initial),
              rawOutput: clone(fixture.initial),
            };
          },
        }),
      (error: unknown) =>
        isGenerationContractIdentityError(error) &&
        error.code === "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED"
    );
    await assert.rejects(
      () =>
        generateDataPackWithRetry({
          input: clone(fixture.input),
          env: {
            ...fixtureGenerationEnv,
            NODE_ENV: "production",
          },
          cacheEnabled: false,
          requestWorkPack: async () => {
            retryProviderCalls += 1;
            return {
              ok: true as const,
              output: clone(fixture.initial),
              rawOutput: clone(fixture.initial),
            };
          },
        }),
      (error: unknown) =>
        isGenerationContractIdentityError(error) &&
        error.code === "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED"
    );
  } finally {
    if (previousNodeEnv === undefined) {
      Reflect.deleteProperty(process.env, "NODE_ENV");
    } else {
      Object.assign(process.env, { NODE_ENV: previousNodeEnv });
    }
  }
  assert.equal(packageBuilderCalls, 0);
  assert.equal(providerCalls, 0);
  assert.equal(retryProviderCalls, 0);
}

async function testCrossClientSingleFlight(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = fixtureFor("exact");
  await seedFixture(clientA, fixture);
  await assertProductionGenerationBypassesAreClosed(clientA, fixture);
  const provider = { generation: 0, repair: 0 };
  const generationEntered = deferred();
  const releaseGeneration = deferred();
  const followerWaiting = deferred();
  const releaseFollower = deferred();
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let leaderBoundCount = 0;
  let followerBoundCount = 0;
  let leaderContext: WorkPackGenerationContractContext | undefined;
  let followerContext: WorkPackGenerationContractContext | undefined;
  let leaderInput: ScenarioDataPackBuildInput | undefined;
  const observedProviderContexts: WorkPackGenerationContractContext[] = [];
  const flightTelemetry: FlightTelemetryEvent[] = [];
  const successTelemetry: SuccessTelemetryEvent[] = [];
  let generated: GeneratedScenarioDataPackResult | undefined;
  const sharedOptions = {
    generationFlightTiming: flightTiming,
    heartbeatDelay: quietHeartbeatDelay,
    generationEnv: fixtureGenerationEnv,
    successTelemetryRecorder: async (event: SuccessTelemetryEvent) => {
      successTelemetry.push(event);
    },
    flightTelemetryRecorder: async (event: FlightTelemetryEvent) => {
      flightTelemetry.push(event);
      return null;
    },
  };

  const leaderPromise = createPreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
    ...sharedOptions,
    onGenerationContractBound: (context) => {
      leaderBoundCount += 1;
      leaderContext = context;
    },
    dataPackBuilder: async (_selected, context, input) => {
      leaderBuilderCalls += 1;
      assert.equal(context, leaderContext);
      leaderInput = input;
      generated = await buildFixtureDataPack(fixture, provider, {
        entered: generationEntered,
        release: releaseGeneration,
      }, {
        input,
        context,
        observedContexts: observedProviderContexts,
      });
      return generated;
    },
  });
  await generationEntered.promise;

  const followerPromise = createPreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
    ...sharedOptions,
    onGenerationContractBound: (context) => {
      followerBoundCount += 1;
      followerContext = context;
    },
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      throw new Error("joined follower must not generate");
    },
    followerDelay: async () => {
      followerWaiting.resolve();
      await releaseFollower.promise;
    },
  });
  await followerWaiting.promise;

  await Promise.all([
    clientA.jobAnalysis.update({
      where: { id: fixture.jobAnalysisId },
      data: { jobTitle: "MUTATED AFTER SNAPSHOT BINDING" },
    }),
    clientA.scenarioSuggestion.update({
      where: { id: fixture.suggestionId },
      data: { candidateTask: "MUTATED AFTER SNAPSHOT BINDING" },
    }),
  ]);

  releaseGeneration.resolve();
  const leader = await leaderPromise;
  releaseFollower.resolve();
  const follower = await followerPromise;

  assert.equal(leaderBoundCount, 1);
  assert.equal(followerBoundCount, 1);
  assert.ok(leaderContext);
  assert.ok(followerContext);
  assert.ok(leaderInput);
  const boundLeaderContext = leaderContext;
  const boundLeaderInput = leaderInput;
  assert.equal(Object.isFrozen(leaderContext), true);
  assert.equal(Object.isFrozen(leaderContext.snapshot), true);
  assert.equal(
    Object.isFrozen(leaderContext.snapshot.currentJobFacts),
    true
  );
  assert.equal(
    leaderContext.snapshot.contractIdentity.snapshotHash,
    followerContext.snapshot.contractIdentity.snapshotHash
  );
  assert.equal(
    leaderContext.executionIdentity.hash,
    followerContext.executionIdentity.hash
  );
  assert.notEqual(
    leaderContext.workPackAttemptId,
    followerContext.workPackAttemptId
  );
  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.deepEqual(provider, { generation: 1, repair: 1 });
  assert.equal(observedProviderContexts.length, 2);
  for (const observedContext of observedProviderContexts) {
    assert.equal(observedContext, leaderContext);
  }
  assert.equal(follower.id, leader.id);
  assert.ok(generated);
  assertCanonicalGeneration(generated);
  assert.equal(
    generated.generationMetadata.generationContractVersion,
    leaderContext.snapshot.contractIdentity.version
  );
  assert.equal(
    generated.generationMetadata.generationContractSemanticHash,
    leaderContext.snapshot.contractIdentity.semanticHash
  );
  assert.equal(
    generated.generationMetadata.generationContractSnapshotHash,
    leaderContext.snapshot.contractIdentity.snapshotHash
  );
  assert.equal(
    generated.generationMetadata.generationExecutionIdentityHash,
    leaderContext.executionIdentity.hash
  );
  assert.equal(
    generated.generationMetadata.workPackAttemptId,
    leaderContext.workPackAttemptId
  );
  const scalarConflictStatusCodes = Object.entries(
    leaderContext.snapshot.unresolvedSourceStates
  ).flatMap(([name, state]) =>
    typeof state === "string" ? [`${name}:${state}`] : []
  );
  assert.ok(scalarConflictStatusCodes.length > 0);
  for (const statusCode of scalarConflictStatusCodes) {
    assert.ok(
      generated.generationMetadata.sourceConflictStatusCodes?.includes(
        statusCode
      )
    );
  }

  assert.throws(
    () =>
      assertInputGenerationContractBinding({
        input: {
          ...clone(boundLeaderInput),
          jobTitle: "DELIBERATE INPUT/CONTRACT MISMATCH",
        },
        context: boundLeaderContext,
        boundary: "candidate-evidence-maviliman-p23-flight.mismatch",
      }),
    (error: unknown) =>
      isGenerationContractIdentityError(error) &&
      error.code === "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH"
  );

  const [
    staging,
    row,
    stagingCount,
    packageCount,
    flightCount,
    flight,
    snapshotRecord,
    snapshotRecordCount,
  ] =
    await Promise.all([
      clientA.scenarioPackageStaging.findFirstOrThrow({
        where: { jobAnalysisId: fixture.jobAnalysisId },
      }),
      clientA.scenarioPackage.findUniqueOrThrow({ where: { id: leader.id } }),
      clientA.scenarioPackageStaging.count({
        where: { jobAnalysisId: fixture.jobAnalysisId },
      }),
      clientA.scenarioPackage.count({
        where: { jobAnalysisId: fixture.jobAnalysisId },
      }),
      clientA.scenarioPackageGenerationFlight.count({
        where: { scenarioSuggestionId: fixture.suggestionId },
      }),
      clientA.scenarioPackageGenerationFlight.findFirstOrThrow({
        where: { scenarioSuggestionId: fixture.suggestionId },
      }),
      clientA.generationContractSnapshotRecord.findUniqueOrThrow({
        where: {
          snapshotHash:
            leaderContext.snapshot.contractIdentity.snapshotHash,
        },
      }),
      clientA.generationContractSnapshotRecord.count({
        where: {
          snapshotHash:
            leaderContext.snapshot.contractIdentity.snapshotHash,
        },
      }),
    ]);
  const prepared = JSON.parse(staging.preparedPackageJson) as {
    publicPack: { caseHash: string; packHash: string };
    generationMetadata: { repairCount?: unknown };
    generationContract: {
      snapshot: WorkPackGenerationContractContext["snapshot"];
      executionIdentity: WorkPackGenerationContractContext["executionIdentity"];
      binding: WorkPackGenerationContractContext["binding"];
      workPackAttemptId: string;
    };
  };
  const stored = JSON.parse(row.scenarioDataPackJson ?? "null") as {
    caseHash: string;
    packHash: string;
  };
  assert.equal(stagingCount, 1);
  assert.equal(packageCount, 1);
  assert.equal(flightCount, 1);
  assert.equal(snapshotRecordCount, 1);
  assert.equal(flight.status, "COMPLETED");
  assert.equal(flight.attemptNumber, 1);
  assert.equal(flight.scenarioPackageId, leader.id);
  assert.equal(prepared.generationMetadata.repairCount, 1);
  assert.equal(staging.caseHash, generated.publicPack.caseHash);
  assert.equal(staging.packHash, generated.publicPack.packHash);
  assert.equal(prepared.publicPack.caseHash, generated.publicPack.caseHash);
  assert.equal(prepared.publicPack.packHash, generated.publicPack.packHash);
  assert.equal(stored.caseHash, generated.publicPack.caseHash);
  assert.equal(stored.packHash, generated.publicPack.packHash);
  assert.equal(row.scenarioDataPackHash, generated.publicPack.packHash);
  assertGenerationContractLineage(staging, leaderContext);
  assertGenerationContractLineage(row, leaderContext);
  assertGenerationContractLineage(flight, leaderContext);
  assert.equal(
    await assertPublicationGenerationLineage(row, clientA),
    "SNAPSHOT_BOUND"
  );
  await assert.rejects(
    () => regenerateScenarioPackage(row.id),
    (error: unknown) =>
      isGenerationContractIdentityError(error) &&
      error.code === "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED" &&
      error.source === "regenerateScenarioDataPackForPackage"
  );
  assert.equal(
    prepared.generationContract.snapshot.contractIdentity.snapshotHash,
    leaderContext.snapshot.contractIdentity.snapshotHash
  );
  assert.equal(
    prepared.generationContract.snapshot.contractIdentity.semanticHash,
    leaderContext.snapshot.contractIdentity.semanticHash
  );
  assert.equal(
    prepared.generationContract.executionIdentity.hash,
    leaderContext.executionIdentity.hash
  );
  assert.equal(
    prepared.generationContract.binding.inputFingerprint,
    leaderContext.binding.inputFingerprint
  );
  assert.equal(
    prepared.generationContract.workPackAttemptId,
    leaderContext.workPackAttemptId
  );
  assert.equal(
    snapshotRecord.semanticHash,
    leaderContext.snapshot.contractIdentity.semanticHash
  );
  assert.equal(
    (
      JSON.parse(snapshotRecord.snapshotJson) as {
        contractIdentity: { snapshotHash: string };
      }
    ).contractIdentity.snapshotHash,
    leaderContext.snapshot.contractIdentity.snapshotHash
  );
  assertCanonicalMembership(prepared.publicPack);
  assertCanonicalMembership(stored);
  assertCanonicalMembership(leader.scenarioDataPack);
  assertCanonicalMembership(follower.scenarioDataPack);

  await assert.rejects(
    () =>
      clientA.scenarioPackage.update({
        where: { id: row.id },
        data: { generationExecutionIdentityHash: null },
      }),
    /GENERATION_CONTRACT_GENERATED_CONTENT_IMMUTABLE|Foreign key constraint failed/
  );
  assert.equal(
    (
      await clientA.scenarioPackage.findUniqueOrThrow({
        where: { id: row.id },
      })
    ).generationExecutionIdentityHash,
    leaderContext.executionIdentity.hash
  );

  const joinedTelemetry = flightTelemetry.find(
    (event) =>
      event.stage === "scenario_package_generation_flight_joined" &&
      event.role === "follower"
  );
  assert.ok(joinedTelemetry);
  assert.equal(joinedTelemetry.workPackAttemptId, leaderContext.workPackAttemptId);
  assert.equal(
    joinedTelemetry.generationContractSnapshotHash,
    leaderContext.snapshot.contractIdentity.snapshotHash
  );
  assert.equal(
    joinedTelemetry.generationExecutionIdentityHash,
    leaderContext.executionIdentity.hash
  );
  assert.ok(
    flightTelemetry.some(
      (event) =>
        event.stage === "scenario_package_generation_flight_completed" &&
        event.workPackAttemptId === leaderContext?.workPackAttemptId
    )
  );
  assert.ok(successTelemetry.length >= 1);
  for (const event of successTelemetry) {
    assert.equal(event.workPackAttemptId, leaderContext.workPackAttemptId);
    assert.equal(
      event.generationContractSnapshotHash,
      leaderContext.snapshot.contractIdentity.snapshotHash
    );
    assert.equal(
      event.generationExecutionIdentityHash,
      leaderContext.executionIdentity.hash
    );
  }

  await flushAiDebugWrites();
  const attemptEvents = await listAiDebugEvents({
    jobAnalysisId: fixture.jobAnalysisId,
    workPackAttemptId: leaderContext.workPackAttemptId,
  });
  for (const event of attemptEvents) {
    assert.equal(
      event.metadata?.generationContractSnapshotHash,
      leaderContext.snapshot.contractIdentity.snapshotHash
    );
    assert.equal(
      event.metadata?.generationExecutionIdentityHash,
      leaderContext.executionIdentity.hash
    );
  }
  assert.ok(
    attemptEvents.some((event) => event.stage === "work_pack_compile")
  );
  const providerAttemptEvents = attemptEvents.filter(
    (event) => event.stage === "work_pack_generation"
  );
  assert.equal(providerAttemptEvents.length, 2);
  assert.deepEqual(
    providerAttemptEvents
      .map((event) => event.metadata?.retryAttempt)
      .sort(),
    [0, 1]
  );
  assert.ok(
    attemptEvents.some((event) => event.stage === "final_candidate_package")
  );

  let freshContext: WorkPackGenerationContractContext | undefined;
  await assert.rejects(
    () =>
      createPreparationService(
        clientA
      ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
        ...sharedOptions,
        onGenerationContractBound: (context) => {
          freshContext = context;
        },
        dataPackBuilder: async () => {
          throw new Error("locked package must not regenerate");
        },
      }),
    /already prepared and locked/
  );
  assert.ok(freshContext);
  assert.notEqual(
    freshContext.snapshot.contractIdentity.snapshotHash,
    leaderContext.snapshot.contractIdentity.snapshotHash,
    "A fresh attempt after source mutation must build a new snapshot."
  );

  await clientA.scenarioSuggestion.update({
    where: { id: fixture.suggestionId },
    data: { reportedProblemJson: "{\"not\":\"an-array\"}" },
  });
  let corruptedSourceBuilderCalls = 0;
  await assert.rejects(
    () =>
      createPreparationService(
        clientA
      ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
        ...sharedOptions,
        dataPackBuilder: async () => {
          corruptedSourceBuilderCalls += 1;
          throw new Error("corrupted selected source reached provider");
        },
      }),
    (error: unknown) =>
      isGenerationContractIdentityError(error) &&
      error.code === "INVALID_GENERATION_SOURCE_METADATA" &&
      error.source === "ScenarioSuggestion.reportedProblemJson"
  );
  assert.equal(corruptedSourceBuilderCalls, 0);
}

async function testIdentityMismatchFailsFlightBeforePublication(
  client: PrismaClient
) {
  const fixture = fixtureFor("identity_failure");
  await seedFixture(client, fixture);
  let boundContext: WorkPackGenerationContractContext | undefined;
  let providerCalls = 0;
  const flightTelemetry: FlightTelemetryEvent[] = [];

  await assert.rejects(
    () =>
      createPreparationService(
        client
      ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
        generationFlightTiming: flightTiming,
        heartbeatDelay: quietHeartbeatDelay,
        generationEnv: fixtureGenerationEnv,
        onGenerationContractBound: (context) => {
          boundContext = context;
        },
        flightTelemetryRecorder: async (event) => {
          flightTelemetry.push(event);
          return null;
        },
        successTelemetryRecorder: quietSuccessTelemetry,
        dataPackBuilder: async (_selected, context, input) => {
          assert.equal(context, boundContext);
          assertInputGenerationContractBinding({
            input: {
              ...clone(input),
              candidateTask: "DELIBERATE PRE-PROVIDER IDENTITY DRIFT",
            },
            context,
            boundary:
              "candidate-evidence-maviliman-p23-flight.identity-failure",
          });
          providerCalls += 1;
          return buildFixtureDataPack(fixture, { generation: 0, repair: 0 });
        },
      }),
    (error: unknown) =>
      isGenerationContractIdentityError(error) &&
      error.code === "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH"
  );

  assert.ok(boundContext);
  assert.equal(providerCalls, 0);
  assert.equal(
    await client.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
  assert.equal(
    await client.scenarioPackageStaging.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
  const flight =
    await client.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: { scenarioSuggestionId: fixture.suggestionId },
    });
  assert.equal(flight.status, "FAILED");
  assert.equal(
    flight.lastErrorCode,
    "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH"
  );
  assert.equal(flight.lastErrorPhase, "generation_contract");
  assertGenerationContractLineage(flight, boundContext);
  const failureTelemetry = flightTelemetry.find(
    (event) =>
      event.stage === "scenario_package_generation_flight_failed"
  );
  assert.ok(failureTelemetry);
  assert.equal(
    failureTelemetry.workPackAttemptId,
    boundContext.workPackAttemptId
  );
  assert.equal(
    failureTelemetry.generationContractSnapshotHash,
    boundContext.snapshot.contractIdentity.snapshotHash
  );
  assert.equal(
    failureTelemetry.generationExecutionIdentityHash,
    boundContext.executionIdentity.hash
  );
}

function quoteSqlLiteral(value: string) {
  return value.replace(/'/g, "''");
}

async function installPackageAbortTrigger(
  client: PrismaClient,
  fixture: Fixture,
  trigger: string
) {
  await client.$executeRawUnsafe(`
    CREATE TRIGGER "${trigger}"
    BEFORE INSERT ON "ScenarioPackage"
    WHEN NEW."jobAnalysisId" = '${quoteSqlLiteral(fixture.jobAnalysisId)}'
    BEGIN
      SELECT RAISE(ABORT, 'controlled P2.3 persistence failure');
    END
  `);
}

async function testPersistenceOnlyRetry(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = fixtureFor("retry");
  await seedFixture(clientA, fixture);
  const provider = { generation: 0, repair: 0 };
  const observedProviderContexts: WorkPackGenerationContractContext[] = [];
  let builderCalls = 0;
  let generated: GeneratedScenarioDataPackResult | undefined;
  const trigger = `${runId}_p23_package_abort`.replace(/[^A-Za-z0-9_]/g, "_");
  const sharedOptions = {
    generationFlightTiming: flightTiming,
    heartbeatDelay: quietHeartbeatDelay,
    generationEnv: fixtureGenerationEnv,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };

  await installPackageAbortTrigger(clientA, fixture, trigger);
  try {
    await assert.rejects(
      () =>
        createPreparationService(
          clientA
        ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
          ...sharedOptions,
          dataPackBuilder: async (_selected, context, input) => {
            builderCalls += 1;
            generated = await buildFixtureDataPack(
              fixture,
              provider,
              undefined,
              {
                input,
                context,
                observedContexts: observedProviderContexts,
              }
            );
            return generated;
          },
        }),
      (error) => {
        if (!isTransactionError(error)) return false;
        assert.equal(error.transactionStage, "scenario_package_create");
        assert.equal(error.preparedOutputDurable, true);
        assert.equal(typeof error.packHash, "string");
        return true;
      }
    );
  } finally {
    await clientA.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${trigger}"`);
  }

  assert.equal(builderCalls, 1);
  assert.deepEqual(provider, { generation: 1, repair: 1 });
  assert.equal(observedProviderContexts.length, 2);
  assert.ok(generated);
  assertCanonicalGeneration(generated);
  const stagingBefore = await clientA.scenarioPackageStaging.findFirstOrThrow({
    where: { jobAnalysisId: fixture.jobAnalysisId },
  });
  const durablePreparedJson = stagingBefore.preparedPackageJson;
  const durablePrepared = JSON.parse(durablePreparedJson) as {
    publicPack: { caseHash: string; packHash: string };
  };
  assert.equal(stagingBefore.status, "VALIDATED");
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
  assert.equal(
    (
      await clientA.scenarioPackageGenerationFlight.findFirstOrThrow({
        where: { scenarioSuggestionId: fixture.suggestionId },
      })
    ).status,
    "STAGED"
  );
  assertCanonicalMembership(durablePrepared.publicPack);

  const completed = await createPreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      builderCalls += 1;
      throw new Error("persistence-only retry must not call the model");
    },
  });

  assert.equal(builderCalls, 1);
  assert.deepEqual(provider, { generation: 1, repair: 1 });
  const [stagingAfter, row, packageCount, flight] = await Promise.all([
    clientB.scenarioPackageStaging.findUniqueOrThrow({
      where: { id: stagingBefore.id },
    }),
    clientB.scenarioPackage.findUniqueOrThrow({ where: { id: completed.id } }),
    clientB.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    clientB.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: { scenarioSuggestionId: fixture.suggestionId },
    }),
  ]);
  const stored = JSON.parse(row.scenarioDataPackJson ?? "null") as {
    caseHash: string;
    packHash: string;
  };
  assert.equal(packageCount, 1);
  assert.equal(stagingAfter.status, "COMMITTED");
  assert.equal(stagingAfter.preparedPackageJson, durablePreparedJson);
  assert.equal(stagingAfter.committedScenarioPackageId, completed.id);
  assert.equal(flight.status, "COMPLETED");
  assert.equal(flight.scenarioPackageId, completed.id);
  assert.equal(stagingAfter.caseHash, generated.publicPack.caseHash);
  assert.equal(stagingAfter.packHash, generated.publicPack.packHash);
  assert.equal(stored.caseHash, durablePrepared.publicPack.caseHash);
  assert.equal(stored.packHash, durablePrepared.publicPack.packHash);
  assert.equal(row.scenarioDataPackHash, stagingBefore.packHash);
  assertCanonicalMembership(stored);
  assertCanonicalMembership(completed.scenarioDataPack);
}

async function main() {
  const safety = assertSafeTemporaryDatabase();
  const [{ PrismaClient }, packagesDb, scenarioAi, prismaModule, aiDebug] =
    await Promise.all([
      import("@prisma/client"),
      import("../lib/scenario-packages-db"),
      import("../lib/scenario-work-pack-ai"),
      import("../lib/prisma"),
      import("../lib/ai-debug-payloads"),
    ]);
  createPreparationService = packagesDb.createScenarioPackagePreparationService;
  isTransactionError = packagesDb.isScenarioPackageTransactionError;
  assertInputGenerationContractBinding =
    packagesDb.assertScenarioDataPackInputGenerationContractBinding;
  assertPublicationGenerationLineage =
    packagesDb.assertScenarioPackagePublicationGenerationLineage;
  generationContractDebugMetadataForTest =
    packagesDb.generationContractDebugMetadata;
  regenerateScenarioPackage =
    packagesDb.regenerateScenarioDataPackForPackage;
  generateDataPack = scenarioAi.generateScenarioDataPack;
  generateDataPackWithRetry = scenarioAi.generateScenarioDataPackWithRetry;
  flushAiDebugWrites = aiDebug.flushAiDebugPayloadEventWrites;
  listAiDebugEvents = aiDebug.listAiDebugPayloadEvents;
  recordAiDebugEvent = aiDebug.recordAiDebugPayloadEvent;
  const dataSource = { db: { url: process.env.DATABASE_URL! } };
  const clientA = new PrismaClient({ datasources: dataSource });
  const clientB = new PrismaClient({ datasources: dataSource });
  process.env.ENABLE_AI_DEBUG_PAYLOADS = "true";

  try {
    await clientA.companyProfile.create({
      data: {
        id: companyId,
        companyName: runId,
        sector: "Maritime software",
        productType: "Port operations automation",
        targetUsers: "Synthetic operations teams",
        companyDescription: "Disposable MaviLiman P2.3 flight fixture",
        realBusinessProblems: "Synthetic berth-state test flakiness",
      },
    });
    await testCrossClientSingleFlight(clientA, clientB);
    await testIdentityMismatchFailsFlightBeforePublication(clientA);
    await testPersistenceOnlyRetry(clientA, clientB);
    console.log("logical evidence identifier flight tests passed", {
      crossClientGenerationCalls: 1,
      crossClientRepairCalls: 1,
      canonicalStagingRows: 1,
      canonicalScenarioPackages: 1,
      persistenceRetryRegenerated: false,
    });
  } finally {
    await Promise.allSettled([
      clientA.$disconnect(),
      clientB.$disconnect(),
      prismaModule.prisma.$disconnect(),
    ]);
    assertLiveDatabaseUnchanged(safety);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
