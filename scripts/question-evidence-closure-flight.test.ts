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
import type { ScenarioPackageGenerationFlightTiming } from "../lib/scenario-package-generation-flight-db";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import type {
  AiWorkPackOutput,
  GeneratedScenarioDataPackResult,
} from "../lib/scenario-work-pack-ai";

const INPUT_FIXTURE_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p22-input.json";
const INITIAL_FIXTURE_PATH =
  "scripts/fixtures/candidate-evidence-maviliman-p22-initial.json";
const ALL_ARTIFACT_IDS = ["art_1", "art_2", "art_3", "art_4"];
const runId = `p22_flight_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`;
const companyId = `${runId}_company`;
const liveDatabasePath = resolve(process.cwd(), "prisma/dev.db");

let createPreparationService!: typeof import("../lib/scenario-packages-db")["createScenarioPackagePreparationService"];
let isTransactionError!: typeof import("../lib/scenario-packages-db")["isScenarioPackageTransactionError"];
let generateDataPack!: typeof import("../lib/scenario-work-pack-ai")["generateScenarioDataPack"];

type Fixture = {
  input: ScenarioDataPackBuildInput;
  initial: AiWorkPackOutput;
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
  assert.ok(databaseUrl, "DATABASE_URL is required for P2.2 flight tests");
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
    `P2.2 flight tests refuse non-temporary database ${databasePath}`
  );
  const livePath = existsSync(liveDatabasePath)
    ? realpathSync(liveDatabasePath)
    : liveDatabasePath;
  assert.notEqual(databasePath, livePath, "P2.2 flight tests refuse prisma/dev.db");
  assert.doesNotMatch(databasePath, /(?:^|\/)prisma\/dev\.db$/);
  return { databasePath, live: snapshotFile(liveDatabasePath) };
}

function assertLiveDatabaseUnchanged(snapshot: DatabaseSafetySnapshot) {
  assert.deepEqual(
    snapshotFile(liveDatabasePath),
    snapshot.live,
    "prisma/dev.db changed while P2.2 flight tests were running"
  );
}

function fixtureFor(label: "exact" | "retry"): Fixture {
  const capturedInput = readFixture<ScenarioDataPackBuildInput>(
    INPUT_FIXTURE_PATH
  );
  const input = {
    ...capturedInput,
    approvedJobContextHash: hashText(scenarioBriefJson(capturedInput)),
    approvedEvaluationPlanHash: null,
  };
  const initial = readFixture<AiWorkPackOutput>(INITIAL_FIXTURE_PATH);
  if (label === "exact") {
    return {
      input,
      initial,
      jobAnalysisId: input.jobAnalysisId,
      suggestionId: input.selectedScenarioId,
    };
  }
  const jobAnalysisId = `${runId}_retry_job`;
  const suggestionId = `${runId}_retry_suggestion`;
  return {
    input: {
      ...input,
      jobAnalysisId,
      selectedScenarioId: suggestionId,
      generationKey: `${input.generationKey}:${runId}:retry`,
    },
    initial,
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
        "Synthetic MaviLiman QA role for the exact P2.2 closure fixture.",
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
      companyExplanation: "Exact disposable MaviLiman P2.2 flight fixture",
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
    assert.deepEqual(
      (section as { relevantArtifactIds?: unknown }).relevantArtifactIds,
      ALL_ARTIFACT_IDS
    );
  }
}

function assertCanonicalGeneration(generated: GeneratedScenarioDataPackResult) {
  assert.equal(generated.validation.ok, true, generated.validation.errors.join("; "));
  assert.equal(generated.generationMetadata.repairCount, 0);
  assert.equal(generated.generationMetadata.repairApplied, false);
  assert.equal(generated.generationMetadata.questionEvidenceClosureApplied, true);
  assert.equal(generated.generationMetadata.canonicalizedQuestionCount, 4);
  assert.equal(
    generated.generationMetadata.canonicalizedArtifactMembershipCount,
    4
  );
  assert.equal(
    generated.generationMetadata.unresolvedQuestionEvidenceMembershipCount,
    0
  );
  assert.equal(
    generated.generationMetadata.repairAvoidedByQuestionEvidenceClosure,
    true
  );
  assert.deepEqual(
    generated.generationMetadata.questionEvidenceClosureIssueCodes,
    []
  );
  assertCanonicalMembership(generated.publicPack);
}

async function buildFixtureDataPack(
  fixture: Fixture,
  counters: { generation: number; repair: number },
  gates?: { entered: ReturnType<typeof deferred>; release: ReturnType<typeof deferred> }
) {
  return generateDataPack({
    input: clone(fixture.input),
    env: {
      NODE_ENV: "test",
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "p22-flight-fixture-key",
      WORK_PACK_VALIDATION_MODE: "strict",
      ENABLE_AI_DEBUG_PAYLOADS: "false",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      if (options.repairInstructions?.length) {
        counters.repair += 1;
        throw new Error("safe P2.2 membership closure must not request AI repair");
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

async function testCrossClientSingleFlight(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = fixtureFor("exact");
  await seedFixture(clientA, fixture);
  const provider = { generation: 0, repair: 0 };
  const generationEntered = deferred();
  const releaseGeneration = deferred();
  const followerWaiting = deferred();
  const releaseFollower = deferred();
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let generated: GeneratedScenarioDataPackResult | undefined;
  const sharedOptions = {
    generationFlightTiming: flightTiming,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };

  const leaderPromise = createPreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      leaderBuilderCalls += 1;
      generated = await buildFixtureDataPack(fixture, provider, {
        entered: generationEntered,
        release: releaseGeneration,
      });
      return generated;
    },
  });
  await generationEntered.promise;

  const followerPromise = createPreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestionId, {
    ...sharedOptions,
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
  releaseGeneration.resolve();
  const leader = await leaderPromise;
  releaseFollower.resolve();
  const follower = await followerPromise;

  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.deepEqual(provider, { generation: 1, repair: 0 });
  assert.equal(follower.id, leader.id);
  assert.ok(generated);
  assertCanonicalGeneration(generated);

  const [staging, row, stagingCount, packageCount, flightCount, flight] =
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
    ]);
  const prepared = JSON.parse(staging.preparedPackageJson) as {
    publicPack: { caseHash: string; packHash: string };
    generationMetadata: { repairCount?: unknown };
  };
  const stored = JSON.parse(row.scenarioDataPackJson ?? "null") as {
    caseHash: string;
    packHash: string;
  };
  assert.equal(stagingCount, 1);
  assert.equal(packageCount, 1);
  assert.equal(flightCount, 1);
  assert.equal(flight.status, "COMPLETED");
  assert.equal(flight.attemptNumber, 1);
  assert.equal(flight.scenarioPackageId, leader.id);
  assert.equal(prepared.generationMetadata.repairCount, 0);
  assert.equal(staging.caseHash, generated.publicPack.caseHash);
  assert.equal(staging.packHash, generated.publicPack.packHash);
  assert.equal(prepared.publicPack.caseHash, generated.publicPack.caseHash);
  assert.equal(prepared.publicPack.packHash, generated.publicPack.packHash);
  assert.equal(stored.caseHash, generated.publicPack.caseHash);
  assert.equal(stored.packHash, generated.publicPack.packHash);
  assert.equal(row.scenarioDataPackHash, generated.publicPack.packHash);
  assertCanonicalMembership(prepared.publicPack);
  assertCanonicalMembership(stored);
  assertCanonicalMembership(leader.scenarioDataPack);
  assertCanonicalMembership(follower.scenarioDataPack);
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
      SELECT RAISE(ABORT, 'controlled P2.2 persistence failure');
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
  let builderCalls = 0;
  let generated: GeneratedScenarioDataPackResult | undefined;
  const trigger = `${runId}_p22_package_abort`.replace(/[^A-Za-z0-9_]/g, "_");
  const sharedOptions = {
    generationFlightTiming: flightTiming,
    heartbeatDelay: quietHeartbeatDelay,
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
          dataPackBuilder: async () => {
            builderCalls += 1;
            generated = await buildFixtureDataPack(fixture, provider);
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
  assert.deepEqual(provider, { generation: 1, repair: 0 });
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
  assert.deepEqual(provider, { generation: 1, repair: 0 });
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
  const [{ PrismaClient }, packagesDb, scenarioAi, prismaModule] =
    await Promise.all([
      import("@prisma/client"),
      import("../lib/scenario-packages-db"),
      import("../lib/scenario-work-pack-ai"),
      import("../lib/prisma"),
    ]);
  createPreparationService = packagesDb.createScenarioPackagePreparationService;
  isTransactionError = packagesDb.isScenarioPackageTransactionError;
  generateDataPack = scenarioAi.generateScenarioDataPack;
  const dataSource = { db: { url: process.env.DATABASE_URL! } };
  const clientA = new PrismaClient({ datasources: dataSource });
  const clientB = new PrismaClient({ datasources: dataSource });
  process.env.ENABLE_AI_DEBUG_PAYLOADS = "false";

  try {
    await clientA.companyProfile.create({
      data: {
        id: companyId,
        companyName: runId,
        sector: "Maritime software",
        productType: "Port operations automation",
        targetUsers: "Synthetic operations teams",
        companyDescription: "Disposable MaviLiman P2.2 flight fixture",
        realBusinessProblems: "Synthetic berth-state test flakiness",
      },
    });
    await testCrossClientSingleFlight(clientA, clientB);
    await testPersistenceOnlyRetry(clientA, clientB);
    console.log("question evidence closure flight tests passed", {
      crossClientGenerationCalls: 1,
      crossClientRepairCalls: 0,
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
