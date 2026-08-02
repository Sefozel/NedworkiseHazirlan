import "server-only";
import { prisma } from "@/lib/prisma";
import { aiDebugWriteCoordinator } from "@/lib/ai-debug-write-coordinator";
import { buildCandidateEvidenceDebugSummary } from "@/lib/candidate-evidence-debug-summary";
import type {
  AiDebugGenerationContractMetadata,
  AiDebugPayloadEvent,
  AiDebugPayloadStage,
} from "@/lib/ai-debug-payloads.types";
export type {
  AiDebugGenerationContractMetadata,
  AiDebugPayloadEvent,
  AiDebugPayloadStage,
} from "@/lib/ai-debug-payloads.types";

type AiDebugStore = {
  events: AiDebugPayloadEvent[];
};

const MAX_EVENTS = 300;
const MAX_STRING_LENGTH = 40_000;
const MAX_ARRAY_LENGTH = 100;
const MAX_OBJECT_KEYS = 200;
const SECRET_KEY_PATTERN =
  /(?:api[-_]?key|authorization|access[-_]?token|refresh[-_]?token|cookie|password|secret|client[-_]?secret|openai_api_key|bearer|session|token)/i;
const HIDDEN_CANDIDATE_KEYS =
  /answerKey|expectedAnswer|expectedStrongSignals|weakSignals|rubric|evaluator|evaluatorNote|scoring|hidden/i;

export class AiDebugDatabaseSchemaRequiredError extends Error {
  readonly code = "AI_DEBUG_DATABASE_MIGRATION_REQUIRED" as const;

  constructor(cause?: unknown) {
    super(
      "AiDebugEvent schema is not current; apply Prisma migrations before starting the application.",
      cause === undefined ? undefined : { cause }
    );
    this.name = "AiDebugDatabaseSchemaRequiredError";
  }
}

export class AuthoritativeWorkPackAttemptMismatchError extends Error {
  readonly code = "AUTHORITATIVE_WORK_PACK_ATTEMPT_MISMATCH" as const;

  constructor() {
    super(
      "Authoritative Work-pack diagnostics contained a different attempt identity."
    );
    this.name = "AuthoritativeWorkPackAttemptMismatchError";
  }
}

function compactGenerationContractDebugMetadata(
  fields: AiDebugGenerationContractMetadata
): AiDebugGenerationContractMetadata {
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined)
  ) as AiDebugGenerationContractMetadata;
}

const globalStore = globalThis as typeof globalThis & {
  __nedaAiDebugStore?: AiDebugStore;
  __nedaAiDebugStorageReady?: Promise<void>;
};

function store() {
  globalStore.__nedaAiDebugStore ??= { events: [] };
  return globalStore.__nedaAiDebugStore;
}

export function isAiPayloadDebugEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.NODE_ENV === "development" ||
    env.NEXT_PUBLIC_ENABLE_AI_DEBUG_PANEL === "true" ||
    env.ENABLE_AI_DEBUG_PAYLOADS === "true"
  );
}

export function recordAiDebugPayloadEvent(
  event: Omit<AiDebugPayloadEvent, "id" | "createdAt"> & {
    id?: string;
    createdAt?: string;
  },
  env: NodeJS.ProcessEnv = process.env
): AiDebugPayloadEvent | null {
  if (!isAiPayloadDebugEnabled(env)) return null;
  try {
    const next: AiDebugPayloadEvent = sanitizeAiDebugEvent({
      ...event,
      id: event.id ?? createDebugEventId(),
      createdAt: event.createdAt ?? new Date().toISOString(),
    });
    const current = store();
    current.events.unshift(next);
    if (current.events.length > MAX_EVENTS) {
      current.events.splice(MAX_EVENTS);
    }
    if (!hasDebugLink(next)) {
      console.warn("[AI_DEBUG_EVENT_LINK_MISSING]", {
        id: next.id,
        stage: next.stage,
        provider: next.provider,
      });
    }
    aiDebugWriteCoordinator.enqueueWrite(
      () => persistAiDebugPayloadEvent(next),
      (error) => {
        console.warn("[AI_DEBUG_EVENT_WRITE_FAILED]", {
          id: next.id,
          stage: next.stage,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    );
    return next;
  } catch (error) {
    console.warn("[AI_DEBUG_EVENT_WRITE_FAILED]", error);
    return null;
  }
}

function createDebugEventId() {
  const browserCrypto = globalThis.crypto;
  if (browserCrypto && "randomUUID" in browserCrypto) {
    return browserCrypto.randomUUID();
  }
  return `ai-debug-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function listAiDebugPayloadEvents(filters: {
  jobAnalysisId?: string;
  draftAnalysisId?: string;
  scenarioSuggestionId?: string;
  scenarioPackageId?: string;
  generationKey?: string;
  workPackAttemptId?: string;
  limit?: number;
} = {}) {
  const limit = Math.max(1, Math.min(filters.limit ?? 100, MAX_EVENTS));
  const memoryEvents = store().events.filter((event) =>
    matchesAiDebugFilters(event, filters)
  );
  const persistedEvents = await listPersistedAiDebugPayloadEvents(filters, limit);
  const merged = new Map<string, AiDebugPayloadEvent>();
  for (const event of [...memoryEvents, ...persistedEvents]) {
    merged.set(event.id, event);
  }
  const output = [...merged.values()]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
  if (output.length === 0 && hasAnyFilter(filters)) {
    console.warn("[AI_DEBUG_EVENT_FETCH_EMPTY]", {
      jobAnalysisId: filters.jobAnalysisId,
      draftAnalysisId: filters.draftAnalysisId,
      scenarioSuggestionId: filters.scenarioSuggestionId,
      scenarioPackageId: filters.scenarioPackageId,
      generationKey: filters.generationKey,
      workPackAttemptId: filters.workPackAttemptId,
    });
  }
  return output;
}

export async function listAiDebugPayloadEventsByAttempt({
  workPackAttemptId,
  jobAnalysisId,
  draftAnalysisId,
  scenarioSuggestionId,
  scenarioPackageId,
  generationKey,
  limit,
}: {
  workPackAttemptId: string;
  jobAnalysisId?: string;
  draftAnalysisId?: string;
  scenarioSuggestionId?: string;
  scenarioPackageId?: string;
  generationKey?: string;
  limit?: number;
}) {
  const exactAttemptId = workPackAttemptId.trim();
  if (!exactAttemptId) {
    throw new AuthoritativeWorkPackAttemptMismatchError();
  }
  const events = await listAiDebugPayloadEvents({
    workPackAttemptId: exactAttemptId,
    jobAnalysisId,
    draftAnalysisId,
    scenarioSuggestionId,
    scenarioPackageId,
    generationKey,
    limit,
  });
  if (
    events.some(
      (event) =>
        event.metadata?.workPackAttemptId !== exactAttemptId
    )
  ) {
    throw new AuthoritativeWorkPackAttemptMismatchError();
  }
  return events;
}

export function findLatestWorkPackAttemptId(
  events: readonly AiDebugPayloadEvent[]
) {
  for (const event of events) {
    const attemptId = event.metadata?.workPackAttemptId;
    if (typeof attemptId !== "string") continue;
    const exactAttemptId = attemptId.trim();
    if (exactAttemptId) return exactAttemptId;
  }
  return null;
}

export function clearAiDebugPayloadEvents() {
  store().events = [];
}

export async function flushAiDebugPayloadEventWrites() {
  await aiDebugWriteCoordinator.drain();
}

export async function clearPersistedAiDebugPayloadEventsForTest() {
  await ensureAiDebugEventStorage();
  await prisma.$executeRawUnsafe(`DELETE FROM "AiDebugEvent"`);
}

export async function linkAiDebugPayloadEvents({
  scenarioPackageId,
  eventIds,
}: {
  scenarioPackageId: string;
  eventIds: string[];
}) {
  const exactEventIds = Array.from(new Set(eventIds.filter(Boolean)));
  if (!scenarioPackageId || exactEventIds.length === 0) return;
  try {
    await aiDebugWriteCoordinator.runExclusive(async () => {
      await ensureAiDebugEventStorage();
      const values: unknown[] = [scenarioPackageId, ...exactEventIds];
      const scenarioPackagePlaceholder = sqlPlaceholder(1);
      const eventIdPlaceholders = exactEventIds
        .map((_, index) => sqlPlaceholder(index + 2))
        .join(", ");
      await prisma.$executeRawUnsafe(
        `UPDATE "AiDebugEvent" SET "scenarioPackageId" = ${scenarioPackagePlaceholder}, "updatedAt" = CURRENT_TIMESTAMP WHERE "eventId" IN (${eventIdPlaceholders}) AND ("scenarioPackageId" IS NULL OR "scenarioPackageId" = '')`,
        ...values
      );
      const linkedIds = new Set(exactEventIds);
      for (const event of store().events) {
        if (linkedIds.has(event.id)) {
          event.scenarioPackageId = scenarioPackageId;
        }
      }
    });
  } catch (error) {
    console.warn("[AI_DEBUG_EVENT_WRITE_FAILED]", {
      scenarioPackageId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function recordScenarioPackageSuccessDebugEvent({
  jobAnalysisId,
  scenarioSuggestionId,
  scenarioPackageId,
  generationKey,
  selectedScenarioTitle,
  caseId,
  caseHash,
  packHash,
  promptVersion,
  schemaVersion,
  source,
  cacheStatus,
  transactionDurationMs,
  generationEventId,
  stagingId,
  stagingKey,
  persistenceAttemptId,
  reusedGeneratedOutput = false,
  packageWrite = "created",
  singleFlightRole,
  joinedExistingFlight = false,
  leaseTakeover = false,
  flightId,
  flightKey,
  generationAttemptNumber,
  generatedOutputSource,
  workPackAttemptId,
  generationContractVersion,
  generationContractSemanticHash,
  generationContractSnapshotHash,
  generationExecutionIdentityHash,
  currentApprovedPlanRawCompatibilityHash,
  canonicalApprovedPlanSemanticHash,
  selectedHistoricalPlanHash,
  selectedScenarioInputHash,
  sourceConflictStatusCodes,
}: {
  jobAnalysisId: string;
  scenarioSuggestionId: string;
  scenarioPackageId: string;
  generationKey: string;
  selectedScenarioTitle: string;
  caseId?: string;
  caseHash?: string;
  packHash?: string;
  promptVersion?: string;
  schemaVersion?: string;
  source?: string;
  cacheStatus?: string;
  transactionDurationMs: number;
  generationEventId?: string;
  stagingId?: string;
  stagingKey?: string;
  persistenceAttemptId?: string;
  reusedGeneratedOutput?: boolean;
  packageWrite?: "created" | "existing";
  singleFlightRole?: "leader" | "follower";
  joinedExistingFlight?: boolean;
  leaseTakeover?: boolean;
  flightId?: string;
  flightKey?: string;
  generationAttemptNumber?: number;
  generatedOutputSource?:
    | "fresh_generation"
    | "durable_staging"
    | "single_flight_join";
} & AiDebugGenerationContractMetadata) {
  const resolvedGeneratedOutputSource =
    generatedOutputSource ??
    (reusedGeneratedOutput ? "durable_staging" : "fresh_generation");
  const persisted = {
    scenarioPackageId,
    selectedScenarioId: scenarioSuggestionId,
    caseId: caseId ?? null,
    caseHash: caseHash ?? null,
    packHash: packHash ?? null,
    packageWrite,
    transactionResult: "committed",
    reusedGeneratedOutput,
    generatedOutputSource: resolvedGeneratedOutputSource,
    stagingId: stagingId ?? null,
    stagingKey: stagingKey ?? null,
    originGenerationEventId: generationEventId ?? null,
    persistenceAttemptId: persistenceAttemptId ?? null,
  };
  recordAiDebugPayloadEvent(
    {
      stage: "scenario_package_db_persist_succeeded",
      provider: "internal",
      status: "success",
      jobAnalysisId,
      scenarioSuggestionId,
      scenarioPackageId,
      generationKey,
      requestPayload: {
        jobAnalysisId,
        selectedScenarioId: scenarioSuggestionId,
        selectedScenarioTitle,
        generationEventId: generationEventId ?? null,
      },
      normalizedOutput: persisted,
      systemOutput: {
        normalizedOutput: persisted,
        finalUsedOutput: persisted,
        uiFieldValues: {
          ...persisted,
          promptVersion: promptVersion ?? null,
          schemaVersion: schemaVersion ?? null,
          source: source ?? null,
          cacheStatus: cacheStatus ?? null,
          transactionDurationMs,
          generationEventId: generationEventId ?? null,
          originGenerationEventId: generationEventId ?? null,
          stagingId: stagingId ?? null,
          stagingKey: stagingKey ?? null,
          persistenceAttemptId: persistenceAttemptId ?? null,
          reusedGeneratedOutput,
          generatedOutputSource: resolvedGeneratedOutputSource,
          singleFlightRole: singleFlightRole ?? null,
          joinedExistingFlight,
          leaseTakeover,
          flightId: flightId ?? null,
          flightKey: flightKey ?? null,
          generationAttemptNumber: generationAttemptNumber ?? null,
        },
      },
      metadata: {
        eventName: "scenario_package_persist_succeeded",
        selectedScenarioTitle,
        promptVersion,
        schemaVersion,
        source,
        cacheStatus,
        transactionDurationMs,
        generationEventId,
        originGenerationEventId: generationEventId,
        stagingId,
        stagingKey,
        persistenceAttemptId,
        packageWrite,
        transactionResult: "committed",
        reusedGeneratedOutput,
        generatedOutputSource: resolvedGeneratedOutputSource,
        singleFlightRole,
        joinedExistingFlight,
        leaseTakeover,
        flightId,
        flightKey,
        generationAttemptNumber,
        ...compactGenerationContractDebugMetadata({
          workPackAttemptId,
          generationContractVersion,
          generationContractSemanticHash,
          generationContractSnapshotHash,
          generationExecutionIdentityHash,
          currentApprovedPlanRawCompatibilityHash,
          canonicalApprovedPlanSemanticHash,
          selectedHistoricalPlanHash,
          selectedScenarioInputHash,
          sourceConflictStatusCodes,
        }),
      },
    },
    { ...process.env, ENABLE_AI_DEBUG_PAYLOADS: "true" }
  );
  await flushAiDebugPayloadEventWrites();
}

type ScenarioPackageGenerationFlightDebugStage =
  | "scenario_package_generation_flight_claimed"
  | "scenario_package_generation_flight_joined"
  | "scenario_package_generation_flight_taken_over"
  | "scenario_package_generation_flight_staged"
  | "scenario_package_generation_flight_completed"
  | "scenario_package_generation_flight_failed"
  | "scenario_package_generation_flight_wait_timed_out"
  | "scenario_package_generation_flight_ownership_lost";

export async function recordScenarioPackageGenerationFlightDebugEvent({
  stage,
  flightId,
  flightKey,
  jobAnalysisId,
  scenarioSuggestionId,
  generationKey,
  attemptNumber,
  role,
  leaseTakeover = false,
  stagingId,
  scenarioPackageId,
  originGenerationEventId,
  waitDurationMs,
  flightStatus,
  workPackAttemptId,
  generationContractVersion,
  generationContractSemanticHash,
  generationContractSnapshotHash,
  generationExecutionIdentityHash,
  currentApprovedPlanRawCompatibilityHash,
  canonicalApprovedPlanSemanticHash,
  selectedHistoricalPlanHash,
  selectedScenarioInputHash,
  sourceConflictStatusCodes,
}: {
  stage: ScenarioPackageGenerationFlightDebugStage;
  flightId: string;
  flightKey: string;
  jobAnalysisId: string;
  scenarioSuggestionId: string;
  generationKey: string;
  attemptNumber: number;
  role: "leader" | "follower";
  leaseTakeover?: boolean;
  stagingId?: string;
  scenarioPackageId?: string;
  originGenerationEventId?: string;
  waitDurationMs?: number;
  flightStatus: string;
} & AiDebugGenerationContractMetadata) {
  try {
    const failed =
      stage === "scenario_package_generation_flight_failed" ||
      stage === "scenario_package_generation_flight_wait_timed_out" ||
      stage === "scenario_package_generation_flight_ownership_lost";
    const output = {
      flightId,
      flightKey,
      status: flightStatus,
      attemptNumber,
      role,
      leaseTakeover,
      stagingId: stagingId ?? null,
      scenarioPackageId: scenarioPackageId ?? null,
      originGenerationEventId: originGenerationEventId ?? null,
      waitDurationMs: waitDurationMs ?? null,
    };
    const event = recordAiDebugPayloadEvent(
      {
        stage,
        provider: "internal",
        status: failed ? "failed" : "success",
        jobAnalysisId,
        scenarioSuggestionId,
        scenarioPackageId,
        generationKey,
        normalizedOutput: output,
        metadata: {
          eventName: stage,
          ...output,
          cacheStatus: "not_used",
          ...compactGenerationContractDebugMetadata({
            workPackAttemptId,
            generationContractVersion,
            generationContractSemanticHash,
            generationContractSnapshotHash,
            generationExecutionIdentityHash,
            currentApprovedPlanRawCompatibilityHash,
            canonicalApprovedPlanSemanticHash,
            selectedHistoricalPlanHash,
            selectedScenarioInputHash,
            sourceConflictStatusCodes,
          }),
        },
      },
      { ...process.env, ENABLE_AI_DEBUG_PAYLOADS: "true" }
    );
    await flushAiDebugPayloadEventWrites();
    return event;
  } catch (error) {
    console.warn("[SCENARIO_PACKAGE_GENERATION_FLIGHT_DEBUG_EVENT_FAILED]", {
      stage,
      flightId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function recordScenarioPackageStagingDebugEvent({
  stage,
  jobAnalysisId,
  scenarioSuggestionId,
  generationKey,
  stagingId,
  stagingKey,
  caseHash,
  packHash,
  originGenerationEventId,
  payloadVersion,
  durationMs,
  reusedGeneratedOutput,
  persistenceAttemptId,
  error,
  workPackAttemptId,
  generationContractVersion,
  generationContractSemanticHash,
  generationContractSnapshotHash,
  generationExecutionIdentityHash,
  currentApprovedPlanRawCompatibilityHash,
  canonicalApprovedPlanSemanticHash,
  selectedHistoricalPlanHash,
  selectedScenarioInputHash,
  sourceConflictStatusCodes,
}: {
  stage:
    | "scenario_package_staging_created"
    | "scenario_package_staging_reused"
    | "scenario_package_staging_invalidated";
  jobAnalysisId: string;
  scenarioSuggestionId: string;
  generationKey: string;
  stagingId: string;
  stagingKey: string;
  caseHash: string;
  packHash: string;
  originGenerationEventId?: string;
  payloadVersion: string;
  durationMs: number;
  reusedGeneratedOutput: boolean;
  persistenceAttemptId: string;
  error?: unknown;
} & AiDebugGenerationContractMetadata) {
  const status =
    stage === "scenario_package_staging_invalidated" ? "failed" : "success";
  const eventName =
    stage === "scenario_package_staging_created"
      ? "scenario_package_staging_created"
      : stage === "scenario_package_staging_reused"
        ? "scenario_package_staging_reused"
        : "scenario_package_staging_invalidated";
  const event = recordAiDebugPayloadEvent(
    {
      stage,
      provider: "internal",
      status,
      jobAnalysisId,
      scenarioSuggestionId,
      generationKey,
      error: error === undefined ? undefined : toScenarioPackageDebugError(error),
      normalizedOutput: {
        stagingId,
        stagingKey,
        status:
          stage === "scenario_package_staging_invalidated"
            ? "INVALIDATED"
            : "VALIDATED",
        caseHash,
        packHash,
      },
      metadata: {
        eventName,
        stagingId,
        stagingKey,
        stagingStatus:
          stage === "scenario_package_staging_invalidated"
            ? "INVALIDATED"
            : "VALIDATED",
        caseHash,
        packHash,
        originGenerationEventId,
        reusedGeneratedOutput,
        generatedOutputSource: reusedGeneratedOutput
          ? "durable_staging"
          : "fresh_generation",
        cacheStatus: "not_used",
        payloadVersion,
        durationMs,
        persistenceAttemptId,
        ...compactGenerationContractDebugMetadata({
          workPackAttemptId,
          generationContractVersion,
          generationContractSemanticHash,
          generationContractSnapshotHash,
          generationExecutionIdentityHash,
          currentApprovedPlanRawCompatibilityHash,
          canonicalApprovedPlanSemanticHash,
          selectedHistoricalPlanHash,
          selectedScenarioInputHash,
          sourceConflictStatusCodes,
        }),
      },
    },
    { ...process.env, ENABLE_AI_DEBUG_PAYLOADS: "true" }
  );
  await flushAiDebugPayloadEventWrites();
  return event;
}

type ScenarioPackageFailureDebugStage =
  | "scenario_suggestion_select_route_failed"
  | "scenario_package_db_persist_failed"
  | "scenario_package_transaction_failed"
  | "scenario_package_create_failed"
  | "scenario_package_job_analysis_update_failed";

export async function recordScenarioPackageFailureDebugEvent({
  stage,
  jobAnalysisId,
  scenarioSuggestionId,
  scenarioPackageId,
  generationKey,
  selectedScenarioTitle,
  route,
  transactionStage,
  error,
  workPackBuilt,
  finalCandidatePackageBuilt,
  validationPassed,
  cacheStatus,
  cacheDisabled,
  metadata,
  workPackAttemptId,
  generationContractVersion,
  generationContractSemanticHash,
  generationContractSnapshotHash,
  generationExecutionIdentityHash,
  currentApprovedPlanRawCompatibilityHash,
  canonicalApprovedPlanSemanticHash,
  selectedHistoricalPlanHash,
  selectedScenarioInputHash,
  sourceConflictStatusCodes,
}: {
  stage: ScenarioPackageFailureDebugStage;
  jobAnalysisId?: string;
  scenarioSuggestionId?: string;
  scenarioPackageId?: string | null;
  generationKey?: string;
  selectedScenarioTitle?: string;
  route?: string;
  transactionStage?: string;
  error: unknown;
  workPackBuilt?: boolean;
  finalCandidatePackageBuilt?: boolean;
  validationPassed?: boolean;
  cacheStatus?: string;
  cacheDisabled?: boolean;
  metadata?: Record<string, unknown>;
} & AiDebugGenerationContractMetadata) {
  try {
    const debugError = toScenarioPackageDebugError(error);
    recordAiDebugPayloadEvent(
      {
        stage,
        provider: "internal",
        status: "failed",
        jobAnalysisId,
        scenarioSuggestionId,
        scenarioPackageId: scenarioPackageId ?? undefined,
        generationKey,
        error: debugError,
        requestPayload: {
          jobAnalysisId,
          scenarioSuggestionId,
          scenarioPackageId: scenarioPackageId ?? null,
          selectedScenarioTitle,
          route,
        },
        systemOutput: {
          validationResult:
            validationPassed === undefined ? undefined : { ok: validationPassed },
          finalUsedOutput: finalCandidatePackageBuilt
            ? "final_candidate_package_built"
            : null,
          candidateVisiblePackage: finalCandidatePackageBuilt
            ? "candidate_visible_package_built"
            : null,
        },
        metadata: {
          eventName:
            stage === "scenario_suggestion_select_route_failed"
              ? "scenario_suggestion_select_failed"
              : "scenario_package_persist_failed",
          stage,
          route,
          transactionStage,
          selectedScenarioTitle,
          errorName: debugError.name,
          errorMessage: debugError.message,
          workPackBuilt,
          finalCandidatePackageBuilt,
          validationPassed,
          cacheStatus,
          cacheDisabled,
          timestamp: new Date().toISOString(),
          ...metadata,
          ...compactGenerationContractDebugMetadata({
            workPackAttemptId,
            generationContractVersion,
            generationContractSemanticHash,
            generationContractSnapshotHash,
            generationExecutionIdentityHash,
            currentApprovedPlanRawCompatibilityHash,
            canonicalApprovedPlanSemanticHash,
            selectedHistoricalPlanHash,
            selectedScenarioInputHash,
            sourceConflictStatusCodes,
          }),
        },
      },
      { ...process.env, ENABLE_AI_DEBUG_PAYLOADS: "true" }
    );
    await flushAiDebugPayloadEventWrites();
  } catch (debugError) {
    console.warn("[SCENARIO_PACKAGE_FAILURE_DEBUG_EVENT_WRITE_FAILED]", {
      stage,
      jobAnalysisId,
      scenarioSuggestionId,
      scenarioPackageId,
      error: debugError instanceof Error ? debugError.message : String(debugError),
    });
  }
}

function toScenarioPackageDebugError(error: unknown) {
  const debugError = toAiDebugError(error);
  const originalCause = error instanceof Error ? error.cause : undefined;
  return {
    ...debugError,
    stack: limitStackLines(debugError.stack),
    details: originalCause
      ? {
          wrappedErrorDetails: debugError.details,
          originalCause: toAiDebugError(originalCause),
        }
      : debugError.details,
  };
}

function limitStackLines(stack?: string) {
  if (!stack) return undefined;
  return stack.split("\n").slice(0, 10).join("\n");
}

export function buildScenarioPackageDebugSnapshotEvent({
  jobAnalysisId,
  scenarioSuggestionId,
  scenarioPackageId,
  candidatePreview,
  scenarioDataPack,
  scenarioDataPackEvaluation,
  source,
  model,
}: {
  jobAnalysisId: string;
  scenarioSuggestionId?: string;
  scenarioPackageId: string;
  candidatePreview?: unknown;
  scenarioDataPack?: unknown;
  scenarioDataPackEvaluation?: unknown;
  source?: string | null;
  model?: string | null;
}): AiDebugPayloadEvent {
  const now = new Date().toISOString();
  const finalUsedOutput = scenarioDataPack ?? candidatePreview;
  const candidateEvidenceSummary = buildCandidateEvidenceDebugSummary({
    candidatePackage: finalUsedOutput,
    scenarioDataPackEvaluation,
  });
  return sanitizeAiDebugEvent({
    id: `scenario-package-snapshot-${scenarioPackageId}`,
    jobAnalysisId,
    scenarioSuggestionId,
    scenarioPackageId,
    stage: "final_candidate_package",
    provider: "internal",
    model: model ?? undefined,
    status: "skipped",
    createdAt: now,
    normalizedOutput: finalUsedOutput,
    systemOutput: {
      normalizedOutput: finalUsedOutput,
      finalUsedOutput,
      candidateVisiblePackage: finalUsedOutput,
      validationResult: scenarioDataPackEvaluation,
      uiFieldValues: {
        candidatePreview,
        scenarioDataPackSource: source ?? "existing_package",
        candidateEvidenceSummary,
      },
    },
    metadata: {
      source: source ?? "SCENARIO_PACKAGE_SNAPSHOT",
      ...candidateEvidenceSummary,
      warnings: [
        "Bu event mevcut scenario package snapshot’ından üretildi.",
      ],
      warningCount: 1,
    },
  });
}

export function sanitizeAiDebugEvent(event: AiDebugPayloadEvent): AiDebugPayloadEvent {
  return sanitizeForDebug(event) as AiDebugPayloadEvent;
}

export function sanitizeForDebug(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return truncateString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    const sliced = value.slice(0, MAX_ARRAY_LENGTH).map((item) =>
      sanitizeForDebug(item, depth + 1)
    );
    if (value.length > MAX_ARRAY_LENGTH) {
      sliced.push(`[TRUNCATED_ARRAY:${value.length - MAX_ARRAY_LENGTH}]`);
    }
    return sliced;
  }
  if (typeof value === "object") {
    if (depth > 8) return "[TRUNCATED_DEPTH]";
    const entries = Object.entries(value as Record<string, unknown>);
    const output: Record<string, unknown> = {};
    for (const [key, entryValue] of entries.slice(0, MAX_OBJECT_KEYS)) {
      output[key] = SECRET_KEY_PATTERN.test(key)
        ? "[REDACTED]"
        : sanitizeForDebug(entryValue, depth + 1);
    }
    if (entries.length > MAX_OBJECT_KEYS) {
      output.__truncatedKeys = entries.length - MAX_OBJECT_KEYS;
    }
    return output;
  }
  return String(value);
}

export function toAiDebugError(error: unknown, details?: unknown) {
  if (error instanceof Error) {
    const errorCode = (error as Error & { code?: unknown }).code;
    return {
      name: error.name,
      message: truncateString(error.message),
      code: typeof errorCode === "string" ? errorCode : undefined,
      stack:
        process.env.NODE_ENV === "production"
          ? undefined
          : truncateString(error.stack ?? ""),
      details: sanitizeForDebug(details),
    };
  }
  return {
    message: truncateString(String(error ?? "Unknown error")),
    details: sanitizeForDebug(details),
  };
}

export function candidateVisiblePackageWarnings(value: unknown) {
  const warnings: string[] = [];
  scanCandidateVisible(value, [], warnings);
  return warnings;
}

function scanCandidateVisible(value: unknown, path: string[], warnings: string[]) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      scanCandidateVisible(item, [...path, String(index)], warnings)
    );
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (HIDDEN_CANDIDATE_KEYS.test(key)) {
      warnings.push(`candidate-visible package contains hidden-looking key: ${[...path, key].join(".")}`);
    }
    scanCandidateVisible(nested, [...path, key], warnings);
  }
}

type AiDebugPayloadFilters = {
  jobAnalysisId?: string;
  draftAnalysisId?: string;
  scenarioSuggestionId?: string;
  scenarioPackageId?: string;
  generationKey?: string;
  workPackAttemptId?: string;
};

function hasDebugLink(event: AiDebugPayloadEvent) {
  return Boolean(
    event.jobAnalysisId ||
      event.draftAnalysisId ||
      event.scenarioSuggestionId ||
      event.scenarioPackageId ||
      event.generationKey
  );
}

function hasAnyFilter(filters: AiDebugPayloadFilters) {
  return Boolean(
    filters.jobAnalysisId ||
      filters.draftAnalysisId ||
      filters.scenarioSuggestionId ||
      filters.scenarioPackageId ||
      filters.generationKey ||
      filters.workPackAttemptId
  );
}

function matchesAiDebugFilters(
  event: AiDebugPayloadEvent,
  filters: AiDebugPayloadFilters
) {
  if (!hasAnyFilter(filters)) return true;
  if (
    filters.workPackAttemptId &&
    event.metadata?.workPackAttemptId !== filters.workPackAttemptId
  ) {
    return false;
  }
  const hasLinkFilter = Boolean(
    filters.jobAnalysisId ||
      filters.draftAnalysisId ||
      filters.scenarioSuggestionId ||
      filters.scenarioPackageId ||
      filters.generationKey
  );
  if (!hasLinkFilter) return true;
  return Boolean(
    (filters.jobAnalysisId && event.jobAnalysisId === filters.jobAnalysisId) ||
      (filters.draftAnalysisId && event.draftAnalysisId === filters.draftAnalysisId) ||
      (filters.scenarioSuggestionId &&
        event.scenarioSuggestionId === filters.scenarioSuggestionId) ||
      (filters.scenarioPackageId &&
        event.scenarioPackageId === filters.scenarioPackageId) ||
      (filters.generationKey && event.generationKey === filters.generationKey)
  );
}

function addWhereClause(
  clauses: string[],
  values: unknown[],
  column: string,
  value?: string
) {
  if (!value) return;
  values.push(value);
  clauses.push(`"${column}" = ${sqlPlaceholder(values.length)}`);
}

async function ensureAiDebugEventStorage() {
  globalStore.__nedaAiDebugStorageReady ??=
    assertAiDebugEventStorageSchemaReady().catch(
      (error) => {
        globalStore.__nedaAiDebugStorageReady = undefined;
        throw error;
      }
    );
  await globalStore.__nedaAiDebugStorageReady;
}

export async function assertAiDebugEventStorageSchemaReady() {
  try {
    const columns = isPostgresDatabase()
      ? await prisma.$queryRawUnsafe<Array<{ name: string }>>(
          `SELECT "column_name" AS "name"
           FROM "information_schema"."columns"
           WHERE "table_name" = 'AiDebugEvent'`
        )
      : await prisma.$queryRawUnsafe<Array<{ name: string }>>(
          `PRAGMA table_info("AiDebugEvent")`
        );
    if (!columns.some((column) => column.name === "workPackAttemptId")) {
      throw new AiDebugDatabaseSchemaRequiredError();
    }
  } catch (error) {
    if (error instanceof AiDebugDatabaseSchemaRequiredError) throw error;
    throw new AiDebugDatabaseSchemaRequiredError(error);
  }
}

async function persistAiDebugPayloadEvent(event: AiDebugPayloadEvent) {
  await ensureAiDebugEventStorage();
  const values = [
    event.id,
    event.id,
    event.jobAnalysisId ?? null,
    event.draftAnalysisId ?? null,
    event.scenarioSuggestionId ?? null,
    event.scenarioPackageId ?? null,
    event.generationKey ?? null,
    event.metadata?.workPackAttemptId ?? null,
    event.stage,
    event.provider,
    event.model ?? null,
    event.status,
    stringifyDebugJson(event.requestPayload),
    stringifyDebugJson(event.requestMessages),
    stringifyDebugJson(event.responseRaw),
    stringifyDebugJson(event.responseParsed),
    stringifyDebugJson(event.normalizedOutput),
    stringifyDebugJson(event.openaiRequest),
    stringifyDebugJson(event.openaiResponse),
    stringifyDebugJson(event.systemOutput),
    stringifyDebugJson(event.error),
    stringifyDebugJson(event.metadata),
    JSON.stringify(event),
    event.createdAt,
    event.completedAt ?? null,
    event.durationMs ?? null,
  ];
  const placeholders = values.map((_, index) => sqlPlaceholder(index + 1)).join(", ");
  await prisma.$executeRawUnsafe(
    `
      INSERT INTO "AiDebugEvent" (
        "id",
        "eventId",
        "jobAnalysisId",
        "draftAnalysisId",
        "scenarioSuggestionId",
        "scenarioPackageId",
        "generationKey",
        "workPackAttemptId",
        "stage",
        "provider",
        "model",
        "status",
        "requestPayloadJson",
        "requestMessagesJson",
        "responseRawJson",
        "responseParsedJson",
        "normalizedOutputJson",
        "openaiRequestJson",
        "openaiResponseJson",
        "systemOutputJson",
        "errorJson",
        "metadataJson",
        "eventJson",
        "createdAt",
        "completedAt",
        "durationMs"
      ) VALUES (${placeholders})
      ON CONFLICT("eventId") DO UPDATE SET
        "jobAnalysisId" = excluded."jobAnalysisId",
        "draftAnalysisId" = excluded."draftAnalysisId",
        "scenarioSuggestionId" = excluded."scenarioSuggestionId",
        "scenarioPackageId" = excluded."scenarioPackageId",
        "generationKey" = excluded."generationKey",
        "workPackAttemptId" = excluded."workPackAttemptId",
        "stage" = excluded."stage",
        "provider" = excluded."provider",
        "model" = excluded."model",
        "status" = excluded."status",
        "requestPayloadJson" = excluded."requestPayloadJson",
        "requestMessagesJson" = excluded."requestMessagesJson",
        "responseRawJson" = excluded."responseRawJson",
        "responseParsedJson" = excluded."responseParsedJson",
        "normalizedOutputJson" = excluded."normalizedOutputJson",
        "openaiRequestJson" = excluded."openaiRequestJson",
        "openaiResponseJson" = excluded."openaiResponseJson",
        "systemOutputJson" = excluded."systemOutputJson",
        "errorJson" = excluded."errorJson",
        "metadataJson" = excluded."metadataJson",
        "eventJson" = excluded."eventJson",
        "completedAt" = excluded."completedAt",
        "durationMs" = excluded."durationMs",
        "updatedAt" = CURRENT_TIMESTAMP
    `,
    ...values
  );
}

type AiDebugEventRow = {
  eventJson: string;
  jobAnalysisId: string | null;
  draftAnalysisId: string | null;
  scenarioSuggestionId: string | null;
  scenarioPackageId: string | null;
  generationKey: string | null;
  workPackAttemptId: string | null;
  createdAt: Date | string;
};

async function listPersistedAiDebugPayloadEvents(
  filters: AiDebugPayloadFilters,
  limit: number
): Promise<AiDebugPayloadEvent[]> {
  try {
    await ensureAiDebugEventStorage();
    const clauses: string[] = [];
    const values: unknown[] = [];
    addWhereClause(clauses, values, "jobAnalysisId", filters.jobAnalysisId);
    addWhereClause(clauses, values, "draftAnalysisId", filters.draftAnalysisId);
    addWhereClause(
      clauses,
      values,
      "scenarioSuggestionId",
      filters.scenarioSuggestionId
    );
    addWhereClause(
      clauses,
      values,
      "scenarioPackageId",
      filters.scenarioPackageId
    );
    addWhereClause(clauses, values, "generationKey", filters.generationKey);
    const linkClause = clauses.length ? `(${clauses.join(" OR ")})` : "";
    const attemptClauses: string[] = [];
    addWhereClause(
      attemptClauses,
      values,
      "workPackAttemptId",
      filters.workPackAttemptId
    );
    values.push(limit);
    const limitPlaceholder = sqlPlaceholder(values.length);
    const rows = await prisma.$queryRawUnsafe<AiDebugEventRow[]>(
      `
        SELECT
          "eventJson",
          "jobAnalysisId",
          "draftAnalysisId",
          "scenarioSuggestionId",
          "scenarioPackageId",
          "generationKey",
          "workPackAttemptId",
          "createdAt"
        FROM "AiDebugEvent"
        ${
          linkClause || attemptClauses.length
            ? `WHERE ${[linkClause, ...attemptClauses]
                .filter(Boolean)
                .join(" AND ")}`
            : ""
        }
        ORDER BY "createdAt" DESC
        LIMIT ${limitPlaceholder}
      `,
      ...values
    );
    return rows
      .map((row) => parsePersistedAiDebugEvent(row))
      .filter((event): event is AiDebugPayloadEvent => Boolean(event));
  } catch (error) {
    if (error instanceof AiDebugDatabaseSchemaRequiredError) throw error;
    console.warn("[AI_DEBUG_EVENT_FETCH_EMPTY]", {
      error: error instanceof Error ? error.message : String(error),
    });
    return [];
  }
}

function parsePersistedAiDebugEvent(row: AiDebugEventRow): AiDebugPayloadEvent | null {
  try {
    const event = JSON.parse(row.eventJson) as AiDebugPayloadEvent;
    return {
      ...event,
      jobAnalysisId: row.jobAnalysisId ?? event.jobAnalysisId,
      draftAnalysisId: row.draftAnalysisId ?? event.draftAnalysisId,
      scenarioSuggestionId: row.scenarioSuggestionId ?? event.scenarioSuggestionId,
      scenarioPackageId: row.scenarioPackageId ?? event.scenarioPackageId,
      generationKey: row.generationKey ?? event.generationKey,
      metadata: {
        ...event.metadata,
        workPackAttemptId:
          row.workPackAttemptId ??
          event.metadata?.workPackAttemptId,
      },
    };
  } catch {
    return null;
  }
}

function stringifyDebugJson(value: unknown) {
  return value === undefined ? null : JSON.stringify(value);
}

function isPostgresDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

function sqlPlaceholder(index: number) {
  return isPostgresDatabase() ? `$${index}` : "?";
}

function truncateString(value: string) {
  if (value.length <= MAX_STRING_LENGTH) return value;
  return `${value.slice(0, MAX_STRING_LENGTH)}\n[TRUNCATED_STRING:${
    value.length - MAX_STRING_LENGTH
  }]`;
}
