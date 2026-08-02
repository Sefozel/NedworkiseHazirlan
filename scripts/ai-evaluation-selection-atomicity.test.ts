import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { prisma } from "../lib/prisma";
import {
  clearAiDebugPayloadEvents,
  clearPersistedAiDebugPayloadEventsForTest,
  flushAiDebugPayloadEventWrites,
  listAiDebugPayloadEvents,
  recordAiDebugPayloadEvent,
} from "../lib/ai-debug-payloads";
import {
  isScenarioPackageTransactionError,
  prepareReadyScenarioPackageForSuggestion,
} from "../lib/scenario-packages-db";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  AI_WORK_PACK_VALIDATOR_VERSION,
  compileAiWorkPackOutput,
  isScenarioWorkPackGenerationFailedError,
  type GeneratedScenarioDataPackResult,
} from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

const runId = `codex_atomic_${Date.now()}`;
const companyId = `${runId}_company`;
const invalidJobId = `${runId}_invalid_job`;
const validJobId = `${runId}_valid_job`;
const invalidSuggestionId = `${runId}_invalid_suggestion`;
const validSuggestionId = `${runId}_valid_suggestion`;
const successJobId = `${runId}_success_job`;
const successSuggestionId = `${runId}_success_suggestion`;
const validPackageId = `${runId}_valid_package`;
const commitJobId = `${runId}_commit_job`;
const commitPreviousSuggestionId = `${runId}_commit_previous_suggestion`;
const commitSuggestionId = `${runId}_commit_suggestion`;
const telemetryFailureJobId = `${runId}_telemetry_failure_job`;
const telemetryFailureSuggestionId = `${runId}_telemetry_failure_suggestion`;
const selectionFailureJobId = `${runId}_selection_failure_job`;
const selectionFailurePreviousSuggestionId = `${runId}_selection_failure_previous`;
const selectionFailureSuggestionId = `${runId}_selection_failure_suggestion`;
const packageFailureJobId = `${runId}_package_failure_job`;
const packageFailurePreviousSuggestionId = `${runId}_package_failure_previous`;
const packageFailureSuggestionId = `${runId}_package_failure_suggestion`;

function json(value: unknown) {
  return JSON.stringify(value);
}

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return String(hash >>> 0);
}

async function createJobAnalysis(id: string) {
  return prisma.jobAnalysis.create({
    data: {
      id,
      companyProfileId: companyId,
      jobTitle: "AI Chatbot Tester",
      roleFamily: "AI Evaluation",
      seniority: "Mid",
      jobPostText: "AI chatbot response evaluation role",
      firstMonthResponsibilities: "Evaluate AI chatbot responses.",
      successDefinition: "Structured evidence-based feedback.",
      techStack: "[]",
      mustHaveSkills: json(["AI chatbot response evaluation"]),
      niceToHaveSkills: "[]",
      criticalSkillAreas: json(["LLM çıktı değerlendirme"]),
      evaluationPriorities: "[]",
      analysisDepth: "STANDARD",
      candidateTimeLimit: "45 dakika",
      scenarioPreference: "AI / LLM workflow evaluation",
      analysisOutputJson: json({ recommendedScenarioType: "Yanıt değerlendirme senaryosu" }),
      scenarioBriefJson: json({ measuredSkillAreas: ["LLM çıktı değerlendirme"] }),
      draftInputJson: "{}",
    },
  });
}

async function createSuggestion(
  id: string,
  jobAnalysisId: string,
  selected: boolean,
  variant = "FAST"
) {
  return prisma.scenarioSuggestion.create({
    data: {
      id,
      jobAnalysisId,
      variant,
      scenarioMode: "STANDARD_SCENARIO",
      title: "Halüsinasyon ve doğrulanmamış iddia tespiti",
      scenarioType: "Yanıt değerlendirme senaryosu",
      difficulty: "Orta",
      estimatedDurationMinutes: 35,
      companyContext: "AI chatbot evaluation context",
      problemContext:
        "Chatbot kaynak yokken uydurma teslim garantisi söylüyor.",
      reportedProblemJson: json(["Uydurma iddia var."]),
      candidateTask:
        "Doğrulanamayan iddiayı kanıtla işaretle ve güvenli düzeltme öner.",
      answerFieldsJson: json(["issue_category", "evidence_quote_or_turn_reference"]),
      measuredSkillAreasJson: json(["LLM çıktı değerlendirme"]),
      testedSkillsJson: json(["AI chatbot response evaluation"]),
      supportingSkillsJson: "[]",
      expectedStrongSignalsJson: json([
        "Aday yanıt içindeki iddiayı metin kanıtı veya verilen bağlamla karşılaştırır.",
      ]),
      weakSignalsJson: json([
        "Aday problemli iddianın hangi mesajdan geldiğini belirtmez.",
      ]),
      followUpQuestionsJson: json(["Hangi ek prompt ile doğrularsınız?"]),
      rubricProfile: "ai-evaluation-response-quality-mid-v1",
      companyExplanation: "AI Evaluation atomicity test suggestion",
      isSelected: selected,
      selectedAt: selected ? new Date() : null,
    },
  });
}

function buildGeneratedDataPack({
  jobAnalysisId,
  scenarioSuggestionId,
  debugEventIds = [],
  generationEventId,
}: {
  jobAnalysisId: string;
  scenarioSuggestionId: string;
  debugEventIds?: string[];
  generationEventId?: string;
}): GeneratedScenarioDataPackResult {
  const built = compileAiWorkPackOutput(
    buildAiWorkPackTestInput({
      jobAnalysisId,
      selectedScenarioId: scenarioSuggestionId,
      selectedScenarioTitle: "Halüsinasyon ve doğrulanmamış iddia tespiti",
      generationKey: "default",
      roleFamily: "AI Evaluation",
      scenarioType: "Yanıt değerlendirme senaryosu",
      jobTitle: "AI Chatbot Tester",
      companyContext: "AI chatbot evaluation context",
      problemContext:
        "Chatbot kaynak yokken uydurma teslim garantisi söylüyor.",
      candidateTask:
        "Doğrulanamayan iddiayı kanıtla işaretle ve güvenli düzeltme öner.",
      reportedProblems: ["Uydurma iddia var."],
      seniority: "Mid",
      measuredSkillAreas: ["LLM çıktı değerlendirme"],
      testedSkills: ["AI chatbot response evaluation"],
      supportingSkills: [],
      approvedJobContextHash: hashText(
        json({ measuredSkillAreas: ["LLM çıktı değerlendirme"] })
      ),
      approvedEvaluationPlanHash: null,
    }),
    buildValidAiWorkPackOutput()
  );
  assert.equal(built.validation.ok, true, built.validation.errors.join("; "));
  return {
    ...built,
    generationMetadata: {
      source: "AI_GENERATED",
      model: "fixture-work-pack-model",
      promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
      schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
      artifactGeneratorVersion: AI_ARTIFACT_GENERATOR_VERSION,
      validatorVersion: AI_WORK_PACK_VALIDATOR_VERSION,
      cacheStatus: "not_used",
      cacheDisabled: true,
      cacheDisabledReason: "test_fixture",
      repairCount: 0,
      validationReport: built.validation,
      debugEventIds,
      generationEventId,
    },
  };
}

async function assertTransactionRolledBack({
  jobAnalysisId,
  previousSuggestionId,
  targetSuggestionId,
}: {
  jobAnalysisId: string;
  previousSuggestionId: string;
  targetSuggestionId: string;
}) {
  const [previous, target, scenarioPackage, jobAnalysis] = await Promise.all([
    prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: previousSuggestionId },
      select: { isSelected: true, selectedAt: true },
    }),
    prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: targetSuggestionId },
      select: { isSelected: true, selectedAt: true },
    }),
    prisma.scenarioPackage.findUnique({ where: { jobAnalysisId } }),
    prisma.jobAnalysis.findUniqueOrThrow({
      where: { id: jobAnalysisId },
      select: { publicationStatus: true },
    }),
  ]);
  assert.equal(previous.isSelected, true);
  assert.ok(previous.selectedAt);
  assert.equal(target.isSelected, false);
  assert.equal(target.selectedAt, null);
  assert.equal(scenarioPackage, null);
  assert.equal(jobAnalysis.publicationStatus, "DRAFT");
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  assert.match(
    databaseUrl,
    /^file:\/(?:private\/)?tmp\//,
    "selection atomicity tests must use a temporary SQLite database"
  );
  assert.doesNotMatch(databaseUrl, /(?:^file:\.\/dev\.db$|prisma\/dev\.db$)/);
  process.env.ENABLE_AI_DEBUG_PAYLOADS = "true";
  await clearPersistedAiDebugPayloadEventsForTest();
  clearAiDebugPayloadEvents();

  const routeSource = readFileSync(
    "app/api/scenario-suggestions/[id]/select/route.ts",
    "utf8"
  );
  assert.match(routeSource, /prepareReadyScenarioPackageForSuggestion/);
  assert.doesNotMatch(routeSource, /selectScenarioSuggestion/);
  assert.ok(
    routeSource.indexOf("prepareReadyScenarioPackageForSuggestion") <
      routeSource.indexOf("listScenarioSuggestions"),
    "route must prepare/validate package before reading selected suggestion state"
  );

  const packageSource = readFileSync("lib/scenario-packages-db.ts", "utf8");
  const generationResolutionIndex = packageSource.indexOf(
    "await resolveScenarioPackageGenerationOrStaging"
  );
  const selectionWriteIndex = packageSource.indexOf(
    "tx.scenarioSuggestion.updateMany"
  );
  assert.ok(
    generationResolutionIndex >= 0 &&
      generationResolutionIndex < selectionWriteIndex,
    "package finalizer must prepare validated material before writing selection state"
  );
  assert.match(packageSource, /handoffScenarioPackageGenerationFlightToStaging/);
  assert.match(packageSource, /status:\s*"STAGED"/);
  assert.match(packageSource, /runWithAiDebugWriteBarrier/);
  assert.match(
    packageSource,
    /jobAnalysisId:\s*selected\.jobAnalysisId,\s*isSelected:\s*true/
  );
  assert.ok(
    packageSource.indexOf("return scenarioPackage;") <
      packageSource.lastIndexOf("recordScenarioPackageSuccessDebugEvent"),
    "persistence success telemetry must run after the transaction returns"
  );
  assert.doesNotMatch(
    packageSource.slice(
      packageSource.indexOf("return await prisma.$transaction"),
      packageSource.indexOf("buildScenarioPackageTransactionError")
    ),
    /generateScenarioDataPack|buildValidScenarioDataPackOrThrow/,
    "generation and validation must remain outside the package transaction"
  );

  await prisma.companyProfile.create({
    data: {
      id: companyId,
      companyName: runId,
      sector: "AI / ML",
      productType: "AI chatbot evaluation",
      targetUsers: "AI research teams",
      companyDescription: "Synthetic test company",
      realBusinessProblems: "AI response quality evaluation",
    },
  });
  await createJobAnalysis(invalidJobId);
  await createSuggestion(invalidSuggestionId, invalidJobId, true);
  await createJobAnalysis(validJobId);
  await createSuggestion(validSuggestionId, validJobId, true);
  await createJobAnalysis(successJobId);
  await createSuggestion(successSuggestionId, successJobId, false);
  await createJobAnalysis(commitJobId);
  await createSuggestion(commitPreviousSuggestionId, commitJobId, true, "FAST");
  await createSuggestion(commitSuggestionId, commitJobId, false, "BALANCED");
  await createJobAnalysis(telemetryFailureJobId);
  await createSuggestion(
    telemetryFailureSuggestionId,
    telemetryFailureJobId,
    false
  );
  await createJobAnalysis(selectionFailureJobId);
  await createSuggestion(
    selectionFailurePreviousSuggestionId,
    selectionFailureJobId,
    true,
    "FAST"
  );
  await createSuggestion(
    selectionFailureSuggestionId,
    selectionFailureJobId,
    false,
    "BALANCED"
  );
  await createJobAnalysis(packageFailureJobId);
  await createSuggestion(
    packageFailurePreviousSuggestionId,
    packageFailureJobId,
    true,
    "FAST"
  );
  await createSuggestion(
    packageFailureSuggestionId,
    packageFailureJobId,
    false,
    "BALANCED"
  );
  await prisma.scenarioPackage.create({
    data: {
      id: validPackageId,
      jobAnalysisId: validJobId,
      sourceScenarioSuggestionId: validSuggestionId,
      status: "READY",
      title: "Valid selected package",
      variant: "FAST",
      scenarioMode: "STANDARD_SCENARIO",
      scenarioType: "Yanıt değerlendirme senaryosu",
      difficulty: "Orta",
      estimatedDurationMinutes: 35,
      companyContext: "AI chatbot evaluation context",
      problemContext: "Valid package exists.",
      reportedProblemJson: "[]",
      candidateTask: "Evaluate response.",
      answerFieldsJson: "[]",
      measuredSkillAreasJson: "[]",
      testedSkillsJson: "[]",
      supportingSkillsJson: "[]",
      expectedStrongSignalsJson: "[]",
      weakSignalsJson: "[]",
      followUpQuestionsJson: "[]",
      rubricProfile: "ai-evaluation-response-quality-mid-v1",
      companyExplanation: "Valid selected package",
      candidatePreviewJson: "{}",
      companyEvidenceJson: "{}",
    },
  });

  try {
    const previousProvider = process.env.AI_SCENARIO_PROVIDER;
    process.env.AI_SCENARIO_PROVIDER = "disabled";
    try {
      await assert.rejects(
        () => prepareReadyScenarioPackageForSuggestion(successSuggestionId),
        (error) => {
          assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
          return true;
        }
      );
    } finally {
      if (previousProvider === undefined) {
        delete process.env.AI_SCENARIO_PROVIDER;
      } else {
        process.env.AI_SCENARIO_PROVIDER = previousProvider;
      }
    }
    const finalized = await prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: successSuggestionId },
      select: { isSelected: true, selectedAt: true },
    });
    assert.equal(finalized.isSelected, false);
    assert.equal(finalized.selectedAt, null);
    const blockedPackage = await prisma.scenarioPackage.findUnique({
      where: { jobAnalysisId: successJobId },
    });
    assert.equal(blockedPackage, null);

    const failedAttemptEvent = recordAiDebugPayloadEvent({
      id: `${runId}_failed_attempt_event`,
      stage: "work_pack_generation",
      provider: "openai",
      jobAnalysisId: commitJobId,
      scenarioSuggestionId: commitSuggestionId,
      status: "failed",
      error: { message: "simulated previous attempt failure" },
    });
    const successfulAttemptEvent = recordAiDebugPayloadEvent({
      id: `${runId}_successful_attempt_event`,
      stage: "final_candidate_package",
      provider: "internal",
      jobAnalysisId: commitJobId,
      scenarioSuggestionId: commitSuggestionId,
      status: "success",
      normalizedOutput: { attempt: "current" },
    });
    assert.ok(failedAttemptEvent);
    assert.ok(successfulAttemptEvent);
    await flushAiDebugPayloadEventWrites();

    const commitDataPack = buildGeneratedDataPack({
      jobAnalysisId: commitJobId,
      scenarioSuggestionId: commitSuggestionId,
      debugEventIds: [successfulAttemptEvent.id],
      generationEventId: successfulAttemptEvent.id,
    });
    const committedPackage = await prepareReadyScenarioPackageForSuggestion(
      commitSuggestionId,
      { dataPackBuilder: async () => commitDataPack }
    );
    const [commitPrevious, commitSelected, commitJob] = await Promise.all([
      prisma.scenarioSuggestion.findUniqueOrThrow({
        where: { id: commitPreviousSuggestionId },
        select: { isSelected: true, selectedAt: true },
      }),
      prisma.scenarioSuggestion.findUniqueOrThrow({
        where: { id: commitSuggestionId },
        select: { isSelected: true, selectedAt: true },
      }),
      prisma.jobAnalysis.findUniqueOrThrow({
        where: { id: commitJobId },
        select: { publicationStatus: true },
      }),
    ]);
    assert.equal(commitPrevious.isSelected, false);
    assert.equal(commitPrevious.selectedAt, null);
    assert.equal(commitSelected.isSelected, true);
    assert.ok(commitSelected.selectedAt);
    assert.equal(commitJob.publicationStatus, "READY_TO_PUBLISH");

    clearAiDebugPayloadEvents();
    const commitEvents = await listAiDebugPayloadEvents({
      jobAnalysisId: commitJobId,
    });
    assert.equal(
      commitEvents.find((event) => event.id === failedAttemptEvent.id)
        ?.scenarioPackageId,
      undefined,
      "a failed attempt must not gain the later package ID"
    );
    assert.equal(
      commitEvents.find((event) => event.id === successfulAttemptEvent.id)
        ?.scenarioPackageId,
      committedPackage.id
    );
    const persistenceSuccess = commitEvents.find(
      (event) => event.stage === "scenario_package_db_persist_succeeded"
    );
    assert.ok(persistenceSuccess);
    assert.equal(persistenceSuccess.status, "success");
    assert.equal(persistenceSuccess.scenarioPackageId, committedPackage.id);
    assert.equal(persistenceSuccess.scenarioSuggestionId, commitSuggestionId);
    assert.equal(
      persistenceSuccess.metadata?.generationEventId,
      successfulAttemptEvent.id
    );
    assert.equal(
      persistenceSuccess.metadata?.transactionResult,
      "committed"
    );
    assert.equal(
      (persistenceSuccess.normalizedOutput as Record<string, unknown>).caseHash,
      commitDataPack.publicPack.caseHash
    );
    assert.equal(
      (persistenceSuccess.normalizedOutput as Record<string, unknown>).packHash,
      commitDataPack.publicPack.packHash
    );

    const telemetryFailureDataPack = buildGeneratedDataPack({
      jobAnalysisId: telemetryFailureJobId,
      scenarioSuggestionId: telemetryFailureSuggestionId,
    });
    let telemetryObservedCommittedState = false;
    const originalConsoleWarn = console.warn;
    const telemetryWarnings: unknown[][] = [];
    console.warn = (...args: unknown[]) => telemetryWarnings.push(args);
    let telemetryFailurePackage;
    try {
      telemetryFailurePackage = await prepareReadyScenarioPackageForSuggestion(
        telemetryFailureSuggestionId,
        {
          dataPackBuilder: async () => telemetryFailureDataPack,
          successTelemetryRecorder: async ({ scenarioPackageId }) => {
            const [scenarioPackage, suggestion, jobAnalysis] = await Promise.all([
              prisma.scenarioPackage.findUnique({
                where: { id: scenarioPackageId },
              }),
              prisma.scenarioSuggestion.findUniqueOrThrow({
                where: { id: telemetryFailureSuggestionId },
                select: { isSelected: true },
              }),
              prisma.jobAnalysis.findUniqueOrThrow({
                where: { id: telemetryFailureJobId },
                select: { publicationStatus: true },
              }),
            ]);
            assert.ok(scenarioPackage, "success telemetry must run after commit");
            assert.equal(suggestion.isSelected, true);
            assert.equal(jobAnalysis.publicationStatus, "READY_TO_PUBLISH");
            telemetryObservedCommittedState = true;
            throw new Error("simulated success telemetry failure");
          },
        }
      );
    } finally {
      console.warn = originalConsoleWarn;
    }
    assert.ok(telemetryFailurePackage);
    assert.equal(telemetryObservedCommittedState, true);
    assert.ok(
      telemetryWarnings.some((args) =>
        String(args[0]).includes(
          "SCENARIO_PACKAGE_SUCCESS_DEBUG_EVENT_WRITE_FAILED"
        )
      )
    );

    const selectionFailureDataPack = buildGeneratedDataPack({
      jobAnalysisId: selectionFailureJobId,
      scenarioSuggestionId: selectionFailureSuggestionId,
    });
    const selectionFailureTrigger = `${runId}_selection_failure_trigger`;
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER "${selectionFailureTrigger}"
      BEFORE UPDATE OF "isSelected" ON "ScenarioSuggestion"
      WHEN OLD."jobAnalysisId" = '${selectionFailureJobId}'
        AND OLD."isSelected" = 1
        AND NEW."isSelected" = 0
      BEGIN
        SELECT RAISE(ABORT, 'simulated selection clear failure');
      END
    `);
    try {
      await assert.rejects(
        () =>
          prepareReadyScenarioPackageForSuggestion(selectionFailureSuggestionId, {
            dataPackBuilder: async () => selectionFailureDataPack,
          }),
        (error) => {
          if (!isScenarioPackageTransactionError(error)) return false;
          assert.equal(error.code, "SCENARIO_SELECTION_COMMIT_FAILED");
          assert.equal(error.phase, "selection_commit");
          assert.equal(
            error.transactionStage,
            "scenario_suggestion_clear_previous_selection"
          );
          assert.equal(error.workPackBuilt, true);
          assert.equal(error.finalCandidatePackageBuilt, true);
          assert.equal(error.validationPassed, true);
          assert.ok(error.cause instanceof Error);
          assert.equal(
            (error.cause as Error & { code?: string }).code,
            "P2003"
          );
          assert.match(error.stack ?? "", /ScenarioPackageTransactionError/);
          return true;
        }
      );
    } finally {
      await prisma.$executeRawUnsafe(
        `DROP TRIGGER IF EXISTS "${selectionFailureTrigger}"`
      );
    }
    await assertTransactionRolledBack({
      jobAnalysisId: selectionFailureJobId,
      previousSuggestionId: selectionFailurePreviousSuggestionId,
      targetSuggestionId: selectionFailureSuggestionId,
    });
    const selectionFailureEvents = await listAiDebugPayloadEvents({
      jobAnalysisId: selectionFailureJobId,
    });
    const selectionFailureEvent = selectionFailureEvents.find(
      (event) => event.stage === "scenario_package_db_persist_failed"
    );
    assert.ok(selectionFailureEvent);
    assert.equal(
      selectionFailureEvent.metadata?.transactionStage,
      "scenario_suggestion_clear_previous_selection"
    );
    assert.equal(
      selectionFailureEvent.metadata?.code,
      "SCENARIO_SELECTION_COMMIT_FAILED"
    );
    assert.equal(selectionFailureEvent.metadata?.phase, "selection_commit");
    assert.match(
      JSON.stringify(selectionFailureEvent.error?.details),
      /P2003/
    );

    const packageFailureDataPack = buildGeneratedDataPack({
      jobAnalysisId: packageFailureJobId,
      scenarioSuggestionId: packageFailureSuggestionId,
    });
    const packageFailureTrigger = `${runId}_package_failure_trigger`;
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER "${packageFailureTrigger}"
      BEFORE INSERT ON "ScenarioPackage"
      WHEN NEW."jobAnalysisId" = '${packageFailureJobId}'
      BEGIN
        SELECT RAISE(ABORT, 'simulated package create failure');
      END
    `);
    try {
      await assert.rejects(
        () =>
          prepareReadyScenarioPackageForSuggestion(packageFailureSuggestionId, {
            dataPackBuilder: async () => packageFailureDataPack,
          }),
        (error) => {
          if (!isScenarioPackageTransactionError(error)) return false;
          assert.equal(error.code, "SCENARIO_PACKAGE_PERSISTENCE_FAILED");
          assert.equal(error.phase, "persistence");
          assert.equal(error.transactionStage, "scenario_package_create");
          assert.ok(error.cause instanceof Error);
          assert.equal(
            (error.cause as Error & { code?: string }).code,
            "P2003"
          );
          return true;
        }
      );
    } finally {
      await prisma.$executeRawUnsafe(
        `DROP TRIGGER IF EXISTS "${packageFailureTrigger}"`
      );
    }
    await assertTransactionRolledBack({
      jobAnalysisId: packageFailureJobId,
      previousSuggestionId: packageFailurePreviousSuggestionId,
      targetSuggestionId: packageFailureSuggestionId,
    });
    const packageFailureEvents = await listAiDebugPayloadEvents({
      jobAnalysisId: packageFailureJobId,
    });
    const packageFailureEvent = packageFailureEvents.find(
      (event) => event.stage === "scenario_package_create_failed"
    );
    assert.ok(packageFailureEvent);
    assert.equal(
      packageFailureEvent.metadata?.code,
      "SCENARIO_PACKAGE_PERSISTENCE_FAILED"
    );
    assert.equal(packageFailureEvent.metadata?.phase, "persistence");
    assert.equal(
      packageFailureEvent.metadata?.transactionStage,
      "scenario_package_create"
    );

    const dryRun = spawnSync(
      "npm",
      [
        "run",
        "repair:invalid-scenario-selections",
        "--",
        "--analysis-id",
        invalidJobId,
      ],
      { encoding: "utf8" }
    );
    assert.equal(dryRun.status, 0, dryRun.stderr || dryRun.stdout);
    assert.match(dryRun.stdout, /mode=dry-run/);
    assert.match(dryRun.stdout, /invalid=1/);
    const stillSelected = await prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: invalidSuggestionId },
      select: { isSelected: true, selectedAt: true },
    });
    assert.equal(stillSelected.isSelected, true);
    assert.ok(stillSelected.selectedAt);

    const apply = spawnSync(
      "npm",
      [
        "run",
        "repair:invalid-scenario-selections",
        "--",
        "--analysis-id",
        invalidJobId,
        "--apply",
      ],
      { encoding: "utf8" }
    );
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);
    assert.match(apply.stdout, /mode=apply/);
    assert.match(apply.stdout, /cleared=1/);
    const cleared = await prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: invalidSuggestionId },
      select: { isSelected: true, selectedAt: true },
    });
    assert.equal(cleared.isSelected, false);
    assert.equal(cleared.selectedAt, null);

    const valid = await prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: validSuggestionId },
      select: { isSelected: true, selectedAt: true },
    });
    assert.equal(valid.isSelected, true);
    assert.ok(valid.selectedAt);
  } finally {
    await prisma.companyProfile.delete({ where: { id: companyId } }).catch(() => null);
    await clearPersistedAiDebugPayloadEventsForTest();
    clearAiDebugPayloadEvents();
  }

  console.log("ai-evaluation-selection-atomicity tests passed");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
