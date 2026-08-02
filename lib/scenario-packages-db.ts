import { randomUUID } from "node:crypto";
import type { PrismaClient, ScenarioPackageGenerationFlight } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  parseAssessmentDurationMinutes,
  resolveEffectiveAssessmentDuration,
} from "@/lib/assessment-duration";
import { parseJsonArray } from "@/lib/job-analysis";
import {
  buildPublishedJobPresentation,
  type EnglishAssessmentMode,
} from "@/lib/published-job-presentation";
import type { ScenarioVariant } from "@/lib/scenario-engine";
import { getScenarioEngineV2Metadata } from "@/lib/scenario-template-registry";
import type { ScenarioMode, SeniorReviewCase } from "@/types";
import type {
  EnglishRoleFitIntensity,
  EnglishScoreImpact,
  VoiceInterviewLanguageMode,
} from "@/lib/english-role-fit";
import { parseApprovedEvaluationPlan } from "@/lib/evaluation-framework/schema";
import {
  APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_FRAMEWORK_VERSION,
} from "@/lib/evaluation-framework/types";
import {
  EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
  buildEvaluationApproachSnapshot,
  materialContractForEvaluationApproach,
  type EvaluationApproachSnapshot,
} from "@/lib/evaluation-approach-material-contract";
import {
  EVALUATION_APPROACH_RESOLVER_VERSION,
  hashApprovedEvaluationPlanJson,
  resolveEvaluationApproachWithProvenance,
} from "@/lib/evaluation-approach-resolution";
import {
  ARTIFACT_PLANNER_VERSION,
  EVALUATOR_CONTRACT_VERSION,
  METRIC_CONTRACT_VERSION,
  RESPONSE_MODE_CONTRACT_VERSION,
  SCENARIO_CASE_SPEC_VERSION,
  SCENARIO_WORK_PACK_CONTEXT_VERSION,
  SCENARIO_WORK_PACK_VERSION,
} from "@/lib/scenario-work-pack";
import {
  SCENARIO_DATA_PACK_VERSION,
  SCENARIO_DATA_PACK_EVALUATION_VERSION,
  parseScenarioDataPack,
  requiresScenarioDataPack,
  type ScenarioDataPackBuildInput,
  type ScenarioDataPackV1,
} from "@/lib/scenario-data-pack";
import {
  buildTrustedEvaluatorSourceLedgerIdentity,
  TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
  type TrustedEvaluatorSourceLedger,
} from "@/lib/evaluator-provenance";
import {
  getScenarioPackageVisibilityBlockReason,
  SCENARIO_PACKAGE_VISIBILITY_POLICY_VERSION,
} from "@/lib/scenario-package-visibility";
import {
  ScenarioWorkPackGenerationFailedError,
  generateScenarioDataPackWithRetry,
  resolveCandidateEvidenceBudgetForWorkPack,
  resolveScenarioWorkPackContractVersions,
  resolveWorkPackGenerationExecutionIdentity,
  type GeneratedScenarioDataPackResult,
  type WorkPackGenerationContractContext,
  type WorkPackGenerationMetadata,
} from "@/lib/scenario-work-pack-ai";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  resolveCandidateEvidenceDifficultyFromScenarioVariant,
} from "@/lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "@/lib/candidate-evidence-plan";
import {
  CANDIDATE_ARTIFACT_POLICY_VERSION,
  CANDIDATE_ARTIFACT_SEMANTIC_GATE_VERSION,
} from "@/lib/candidate-artifact-policy";
import { CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION } from "@/lib/candidate-artifact-content-contract";
import { LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION } from "@/lib/logical-evidence-identifier-contract";
import { WORK_PACK_LOGICAL_EVIDENCE_CANONICALIZER_VERSION } from "@/lib/work-pack-logical-evidence-canonicalizer";
import { QUESTION_EVIDENCE_CLOSURE_VERSION } from "@/lib/question-evidence-closure";
import { EVALUATOR_INTEGRITY_VERSION } from "@/lib/evaluator-integrity";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "@/lib/work-pack-repair-patch";
import {
  ASSESSMENT_WORK_MODE_RESOLVER_VERSION,
  resolveAssessmentTaskClass,
} from "@/lib/assessment-work-mode-resolver";
import {
  ROLE_CAPABILITY_TAXONOMY_VERSION,
  resolveRoleCapabilityClassification,
} from "@/lib/role-capability-resolver";
import {
  GenerationContractIdentityError,
  buildGenerationContractExecutionBinding,
  buildGenerationContractSnapshot,
  canonicalGenerationContractStringify,
  isGenerationContractIdentityError,
  parseSelectedScenarioGenerationMetadata,
  type GenerationContractExecutionBinding,
  type GenerationContractSnapshot,
  type GenerationExecutionIdentity,
} from "@/lib/generation-contract-snapshot";
import {
  assertGenerationContractSnapshotOwnerBinding,
  loadImmutableGenerationContractSnapshot,
  persistImmutableGenerationContractSnapshot,
} from "@/lib/generation-contract-snapshot-db";
import {
  linkAiDebugPayloadEvents,
  recordScenarioPackageGenerationFlightDebugEvent,
  recordScenarioPackageFailureDebugEvent,
  recordScenarioPackageStagingDebugEvent,
  recordScenarioPackageSuccessDebugEvent,
} from "@/lib/ai-debug-payloads";
import { runWithAiDebugWriteBarrier } from "@/lib/ai-debug-write-coordinator";
import {
  SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  ScenarioPackageStagingError,
  buildScenarioPackagePreparedOutput,
  buildScenarioPackageGenerationFlightIdentity,
  buildScenarioPackageStagingIdentity,
  buildSelectedScenarioInputHash,
  isScenarioPackageStagingError,
  parseCommittedScenarioPackagePreparedOutput,
  parseScenarioPackagePreparedOutput,
  toGeneratedScenarioDataPackResult,
  type ScenarioPackagePreparedFields,
  type ScenarioPackagePreparedOutput,
  type ScenarioPackageStagingIdentity,
} from "@/lib/scenario-package-staging";
import {
  findScenarioPackageStaging,
  invalidateScenarioPackageStaging,
  type ScenarioPackageStagingRow,
} from "@/lib/scenario-package-staging-db";
import {
  SCENARIO_PACKAGE_GENERATION_FLIGHT_TIMING,
  ScenarioPackageGenerationInProgressError,
  ScenarioPackageGenerationOwnershipLostError,
  claimScenarioPackageGenerationFlight,
  failScenarioPackageGenerationFlight,
  findScenarioPackageGenerationFlight,
  handoffScenarioPackageGenerationFlightToStaging,
  heartbeatScenarioPackageGenerationFlight,
  isScenarioPackageGenerationInProgressError,
  isScenarioPackageGenerationOwnershipLostError,
  startScenarioPackageGenerationFlightHeartbeat,
  waitForScenarioPackageGenerationFlight,
  type GenerationFlightClock,
  type GenerationFlightDelay,
  type ScenarioPackageGenerationFlightTiming,
} from "@/lib/scenario-package-generation-flight-db";

export type ReadyScenarioPackage = {
  id: string;
  jobAnalysisId: string;
  sourceScenarioSuggestionId: string;
  status: "READY" | "PUBLISHED" | string;
  scenarioMode: ScenarioMode | string;
  title: string;
  variant: ScenarioVariant | string;
  scenarioType: string;
  difficulty: string;
  estimatedDurationMinutes: number;
  assessmentDurationMinutes: number | null;
  companyContext: string;
  problemContext: string;
  reportedProblemJson: string[];
  candidateTask: string;
  answerFieldsJson: string[];
  measuredSkillAreasJson: string[];
  testedSkillsJson: string[];
  supportingSkillsJson: string[];
  expectedStrongSignalsJson: string[];
  weakSignalsJson: string[];
  followUpQuestionsJson: string[];
  rubricProfile: string;
  templateId?: string;
  templateVersion?: string;
  evaluationConfigVersion?: string;
  selectionTagsJson?: string[];
  templateNotes?: string;
  companyExplanation: string;
  seniorReviewCaseJson?: SeniorReviewCase;
  candidatePreviewJson: Record<string, unknown>;
  companyEvidenceJson: Record<string, unknown>;
  scenarioDataPack?: ScenarioDataPackV1;
  scenarioDataPackVersion?: string;
  scenarioDataPackHash?: string;
  scenarioDataPackSource?: string;
  scenarioDataPackGeneratedAt?: string;
  scenarioDataPackGenerationMetadata?: WorkPackGenerationMetadata;
  evaluationApproach?: EvaluationApproachSnapshot | null;
  preparedAt: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
};

async function findScenarioPackageRow(
  jobAnalysisId: string,
  client: PrismaClient = prisma
) {
  return client.scenarioPackage.findUnique({
    where: { jobAnalysisId },
  });
}

type ScenarioPackageRow = NonNullable<
  Awaited<ReturnType<typeof findScenarioPackageRow>>
>;

type ScenarioPackagePublicationClient = Pick<
  PrismaClient,
  | "generationContractSnapshotRecord"
  | "scenarioPackageStaging"
  | "jobAnalysis"
>;

export class ScenarioDataPackValidationError extends Error {
  readonly code = "SCENARIO_MATERIAL_VALIDATION_FAILED" as const;
  readonly phase = "validation" as const;
  readonly reasons: string[];
  readonly workPackAttemptId?: string;

  constructor(
    reasons: string[],
    options: { workPackAttemptId?: string } = {}
  ) {
    super(`Scenario data pack validation failed: ${reasons.join("; ")}`);
    this.name = "ScenarioDataPackValidationError";
    this.reasons = reasons;
    this.workPackAttemptId = options.workPackAttemptId;
  }
}

export type ScenarioPackageTransactionFailurePhase =
  | "persistence"
  | "selection_commit";

export type ScenarioPackageTransactionFailureCode =
  | "SCENARIO_PACKAGE_PERSISTENCE_FAILED"
  | "SCENARIO_SELECTION_COMMIT_FAILED";

export class ScenarioPackageTransactionError extends Error {
  readonly code: ScenarioPackageTransactionFailureCode;
  readonly phase: ScenarioPackageTransactionFailurePhase;
  readonly transactionStage: string;
  readonly workPackBuilt: boolean;
  readonly finalCandidatePackageBuilt: boolean;
  readonly validationPassed: boolean;
  readonly stagingId?: string;
  readonly stagingKey?: string;
  readonly packHash?: string;
  readonly persistenceAttemptId?: string;
  readonly preparedOutputDurable: boolean;

  constructor({
    code,
    phase,
    transactionStage,
    cause,
    workPackBuilt,
    finalCandidatePackageBuilt,
    validationPassed,
    stagingId,
    stagingKey,
    packHash,
    persistenceAttemptId,
    preparedOutputDurable = false,
  }: {
    code: ScenarioPackageTransactionFailureCode;
    phase: ScenarioPackageTransactionFailurePhase;
    transactionStage: string;
    cause: unknown;
    workPackBuilt: boolean;
    finalCandidatePackageBuilt: boolean;
    validationPassed: boolean;
    stagingId?: string;
    stagingKey?: string;
    packHash?: string;
    persistenceAttemptId?: string;
    preparedOutputDurable?: boolean;
  }) {
    const causeMessage =
      cause instanceof Error ? cause.message : String(cause ?? "Unknown error");
    super(
      `Scenario package ${phase} failed at ${transactionStage}: ${causeMessage}`,
      { cause }
    );
    this.name = "ScenarioPackageTransactionError";
    this.code = code;
    this.phase = phase;
    this.transactionStage = transactionStage;
    this.workPackBuilt = workPackBuilt;
    this.finalCandidatePackageBuilt = finalCandidatePackageBuilt;
    this.validationPassed = validationPassed;
    this.stagingId = stagingId;
    this.stagingKey = stagingKey;
    this.packHash = packHash;
    this.persistenceAttemptId = persistenceAttemptId;
    this.preparedOutputDurable = preparedOutputDurable;
  }
}

export function isScenarioPackageTransactionError(
  error: unknown
): error is ScenarioPackageTransactionError {
  return error instanceof ScenarioPackageTransactionError;
}

export function isScenarioDataPackValidationError(
  error: unknown
): error is ScenarioDataPackValidationError {
  return error instanceof ScenarioDataPackValidationError;
}

export async function getReadyScenarioPackage(
  jobAnalysisId: string
): Promise<ReadyScenarioPackage | null> {
  const row = await findScenarioPackageRow(jobAnalysisId);
  return row ? mapScenarioPackage(row) : null;
}

export async function getReadyScenarioPackageById(
  id: string
): Promise<
  | (ReadyScenarioPackage & {
      jobAnalysis: {
        id: string;
        jobTitle: string;
        roleFamily: string;
        seniority: string;
        companyProfileId: string;
        companyName: string;
        sector: string;
        productType: string;
        englishAssessmentMode: EnglishAssessmentMode;
        englishModuleEnabled: boolean;
        englishModuleUseCases: string[];
        englishModuleIntensity: EnglishRoleFitIntensity;
        englishScoreImpact: EnglishScoreImpact;
        voiceInterviewLanguageMode: VoiceInterviewLanguageMode;
        publicationStatus: string;
        publishedAt?: string;
      };
    })
  | null
> {
  const row = await prisma.scenarioPackage.findUnique({
    where: { id },
    include: {
      jobAnalysis: {
        include: { companyProfile: true },
      },
    },
  });

  if (!row) return null;
  if (
    row.status !== "PUBLISHED" ||
    !["PUBLISHED", "PAUSED"].includes(
      row.jobAnalysis.publicationStatus ?? ""
    )
  ) {
    return null;
  }
  try {
    await assertScenarioPackageSnapshotBoundForCandidateExposure(row);
  } catch (error) {
    if (isGenerationContractIdentityError(error)) return null;
    throw error;
  }
  const presentation = buildPublishedJobPresentation({
    ...row.jobAnalysis,
    scenarioPackage: row,
  });
  return {
    ...mapScenarioPackage(row),
    assessmentDurationMinutes: presentation.evaluation.durationMinutes,
    jobAnalysis: {
      id: row.jobAnalysis.id,
      jobTitle: row.jobAnalysis.jobTitle,
      roleFamily: row.jobAnalysis.roleFamily,
      seniority: row.jobAnalysis.seniority,
        companyProfileId: row.jobAnalysis.companyProfileId,
        companyName: presentation.displayCompanyName,
        sector: presentation.postingContext.sector ?? "",
        productType:
          presentation.postingContext.productType ??
          row.jobAnalysis.companyProfile.productType,
        englishAssessmentMode: presentation.evaluation.englishAssessmentMode,
        englishModuleEnabled:
          presentation.evaluation.englishAssessmentMode === "active",
        englishModuleUseCases: parseJsonArray(
          row.jobAnalysis.englishModuleUseCases ?? "[]"
        ),
        englishModuleIntensity:
          (row.jobAnalysis
            .englishModuleIntensity as EnglishRoleFitIntensity | null) ??
          "SHORT",
        englishScoreImpact:
          (row.jobAnalysis.englishScoreImpact as EnglishScoreImpact | null) ??
          "REPORT_ONLY",
        voiceInterviewLanguageMode:
          (row.jobAnalysis
            .voiceInterviewLanguageMode as VoiceInterviewLanguageMode | null) ??
          "TURKISH",
        publicationStatus: row.jobAnalysis.publicationStatus,
        publishedAt: row.jobAnalysis.publishedAt?.toISOString(),
      },
  };
}

export type ScenarioPackagePreparationOptions = {
  preservePublicationStatus?: boolean;
  publishPackage?: boolean;
  dataPackBuilder?: (
    selected: SelectedScenarioSuggestionForDataPack,
    generationContractContext: WorkPackGenerationContractContext,
    input: ScenarioDataPackBuildInput
  ) => Promise<GeneratedScenarioDataPackResult | null>;
  successTelemetryRecorder?: typeof recordScenarioPackageSuccessDebugEvent;
  flightTelemetryRecorder?: typeof recordScenarioPackageGenerationFlightDebugEvent;
  prismaClient?: PrismaClient;
  requestSignal?: AbortSignal;
  generationFlightClock?: GenerationFlightClock;
  generationFlightTiming?: ScenarioPackageGenerationFlightTiming;
  followerDelay?: GenerationFlightDelay;
  heartbeatDelay?: GenerationFlightDelay;
  generationEnv?: Partial<NodeJS.ProcessEnv>;
  /** Internal carrier; the authoritative preparation boundary always replaces it. */
  generationContractContext?: WorkPackGenerationContractContext;
  /** Read-only diagnostics hook fired once after the authoritative build-once boundary. */
  onGenerationContractBound?: (
    context: WorkPackGenerationContractContext
  ) => void;
};

export function createScenarioPackagePreparationService(client: PrismaClient) {
  return {
    prepareReadyScenarioPackageForSuggestion(
      suggestionId: string,
      options: Omit<ScenarioPackagePreparationOptions, "prismaClient"> = {}
    ) {
      return prepareReadyScenarioPackageForSuggestion(suggestionId, {
        ...options,
        prismaClient: client,
      });
    },
  };
}

export async function prepareReadyScenarioPackageForSuggestion(
  suggestionId: string,
  options: ScenarioPackagePreparationOptions = {}
): Promise<ReadyScenarioPackage> {
  const client = options.prismaClient ?? prisma;
  const selected = await client.scenarioSuggestion.findUnique({
    where: { id: suggestionId },
    include: {
      jobAnalysis: {
        include: { companyProfile: true },
      },
    },
  });
  if (!selected) {
    throw new Error("Scenario suggestion not found");
  }
  if (options.dataPackBuilder && process.env.NODE_ENV === "production") {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "Production package generation cannot replace the snapshot-bound Work-pack generator.",
      source: "prepareReadyScenarioPackageForSuggestion.dataPackBuilder",
    });
  }

  const sourceView = buildScenarioDataPackSourceView(selected);
  const dataPackInput = sourceView.input;
  const contractVersions = resolveScenarioWorkPackContractVersions(
    options.generationEnv ?? process.env
  );
  const evidenceBudget = resolveCandidateEvidenceBudgetForWorkPack(dataPackInput);
  const selectedScenarioInputHash =
    buildSelectedScenarioInputHash(dataPackInput);
  const generationContractSnapshot =
    buildGenerationContractSnapshotForSelected({
      selected,
      sourceView,
      selectedScenarioInputHash,
    });
  const generationExecutionIdentity =
    resolveWorkPackGenerationExecutionIdentity(
      options.generationEnv ?? process.env
    );
  const generationContractBinding =
    buildGenerationContractExecutionBinding({
      snapshotHash:
        generationContractSnapshot.contractIdentity.snapshotHash,
      executionIdentityHash: generationExecutionIdentity.hash,
    });
  const generationContractContext: WorkPackGenerationContractContext =
    Object.freeze({
      snapshot: generationContractSnapshot,
      executionIdentity: generationExecutionIdentity,
      binding: generationContractBinding,
      workPackAttemptId: randomUUID(),
    });
  assertScenarioDataPackInputGenerationContractBinding({
    input: dataPackInput,
    context: generationContractContext,
    boundary:
      "prepareReadyScenarioPackageForSuggestion.source_view",
  });
  options.onGenerationContractBound?.(generationContractContext);
  const stagingIdentity = buildScenarioPackageStagingIdentity({
    jobAnalysisId: selected.jobAnalysisId,
    selectedScenarioId: selected.id,
    selectedScenarioGenerationKey: selected.generationKey,
    selectedScenarioInputHash,
    approvedJobContextHash: dataPackInput.approvedJobContextHash ?? null,
    approvedEvaluationPlanHash:
      dataPackInput.approvedEvaluationPlanHash ?? null,
    evaluationApproachId:
      dataPackInput.evaluationApproach?.id ?? null,
    materialContractVersion:
      dataPackInput.materialContract?.version ?? null,
    evaluatorVersion: SCENARIO_DATA_PACK_EVALUATION_VERSION,
    trustedSourceLedgerIdentity: buildTrustedEvaluatorSourceLedgerIdentity(
      dataPackInput.trustedEvaluatorSourceLedger ?? []
    ),
    evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: evidenceBudget.profileId,
    generationContractSnapshotHash:
      generationContractSnapshot.contractIdentity.snapshotHash,
    generationExecutionIdentityHash:
      generationExecutionIdentity.hash,
    ...contractVersions,
  });
  const packageFields = buildScenarioPackagePreparedFields({
    selected,
    selectedScenarioInputHash,
  });
  const persistenceAttemptId = randomUUID();
  const existing = await findScenarioPackageRow(
    selected.jobAnalysisId,
    client
  );
  if (existing) {
    const committedStaging = await findScenarioPackageStaging(
      stagingIdentity.stagingKey,
      client
    );
    if (
      committedStaging?.status === "COMMITTED" &&
      isScenarioPackageCompatibleWithStaging(existing, committedStaging)
    ) {
      return mapScenarioPackage(existing);
    }
    if (committedStaging?.status === "COMMITTED") {
      throw new ScenarioPackageStagingError({
        code: "SCENARIO_PACKAGE_STAGING_CONFLICT",
        message: "Existing scenario package does not match committed staging.",
        stagingId: committedStaging.id,
        stagingKey: committedStaging.stagingKey,
        packHash: committedStaging.packHash,
      });
    }
    throw new Error("Scenario package is already prepared and locked");
  }

  await persistImmutableGenerationContractSnapshot({
    snapshot: generationContractSnapshot,
    client,
  });

  const attemptDebugEventIds: string[] = [];
  const stagingStartedAt = Date.now();
  const generationResolution =
    await resolveScenarioPackageGenerationOrStaging({
      selected,
      dataPackInput,
      identity: stagingIdentity,
      packageFields,
      generationContractContext,
      persistenceAttemptId,
      client,
      options: {
        ...options,
        generationContractContext,
      },
    });
  if (generationResolution.kind === "completed") {
    if (
      generationResolution.flightContext &&
      generationResolution.stagingRow &&
      generationResolution.prepared
    ) {
      const joined = generationResolution.flightContext;
      const joinedPrepared = generationResolution.prepared;
      try {
        await (
          options.successTelemetryRecorder ??
          recordScenarioPackageSuccessDebugEvent
        )({
          ...generationContractDebugMetadata(
            joinedPrepared.generationContract ?? undefined
          ),
          jobAnalysisId: generationResolution.row.jobAnalysisId,
          scenarioSuggestionId:
            generationResolution.row.sourceScenarioSuggestionId,
          scenarioPackageId: generationResolution.row.id,
          generationKey: selected.generationKey,
          selectedScenarioTitle: selected.title,
          caseId: joinedPrepared.publicPack.caseId,
          caseHash: joinedPrepared.publicPack.caseHash,
          packHash: joinedPrepared.publicPack.packHash,
          promptVersion: joinedPrepared.generationMetadata.promptVersion,
          schemaVersion: joinedPrepared.generationMetadata.schemaVersion,
          source: joinedPrepared.generationMetadata.source,
          cacheStatus: joinedPrepared.generationMetadata.cacheStatus,
          transactionDurationMs: 0,
          generationEventId:
            joinedPrepared.originGenerationEventId ?? undefined,
          stagingId: generationResolution.stagingRow.id,
          stagingKey: generationResolution.stagingRow.stagingKey,
          persistenceAttemptId,
          reusedGeneratedOutput: true,
          packageWrite: "existing",
          singleFlightRole: "follower",
          joinedExistingFlight: true,
          leaseTakeover: false,
          flightId: joined.flightId,
          flightKey: joined.flightKey,
          generationAttemptNumber: joined.attemptNumber,
          generatedOutputSource: "single_flight_join",
        });
      } catch {
        console.warn(
          "[SCENARIO_PACKAGE_SUCCESS_DEBUG_EVENT_WRITE_FAILED]",
          { scenarioPackageId: generationResolution.row.id }
        );
      }
    }
    return mapScenarioPackage(generationResolution.row);
  }
  let {
    stagingRow,
    prepared,
    dataPackBuild,
    reusedGeneratedOutput,
    flightContext,
  } = generationResolution;
  const preparedGenerationContract = prepared.generationContract;
  if (!preparedGenerationContract) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "New ScenarioPackage publication requires a durable generation contract binding.",
      source: "prepareReadyScenarioPackageForSuggestion.prepared",
    });
  }
  let activeStagingRow: ScenarioPackageStagingRow = stagingRow;

  const stagingEvent = await recordScenarioPackageStagingDebugEvent({
    ...generationContractDebugMetadata(
      preparedGenerationContract
    ),
    stage: reusedGeneratedOutput
      ? "scenario_package_staging_reused"
      : "scenario_package_staging_created",
    jobAnalysisId: selected.jobAnalysisId,
    scenarioSuggestionId: selected.id,
    generationKey: selected.generationKey,
    stagingId: activeStagingRow.id,
    stagingKey: activeStagingRow.stagingKey,
    caseHash: activeStagingRow.caseHash,
    packHash: activeStagingRow.packHash,
    originGenerationEventId:
      prepared.originGenerationEventId ?? undefined,
    payloadVersion: activeStagingRow.stagingPayloadVersion,
    durationMs: Date.now() - stagingStartedAt,
    reusedGeneratedOutput,
    persistenceAttemptId,
  });
  if (stagingEvent) attemptDebugEventIds.push(stagingEvent.id);

  let transactionStage = "scenario_package_transaction_start";
  let transactionDurationMs = 0;
  let packageWrite: "created" | "existing" = "created";
  let row: ScenarioPackageRow;
  try {
    row = await runWithAiDebugWriteBarrier(async () => {
      const transactionStartedAt = Date.now();
      try {
        return await client.$transaction(async (tx) => {
          const now =
            options.generationFlightClock?.now() ?? new Date();
          transactionStage = "scenario_package_staging_claim";
          const claimed = await tx.scenarioPackageStaging.updateMany({
            where: { id: activeStagingRow.id, status: "VALIDATED" },
            data: { status: "COMMITTING" },
          });
          if (claimed.count !== 1) {
            throw new ScenarioPackageStagingError({
              code: "SCENARIO_PACKAGE_STAGING_CONFLICT",
              message: "Validated scenario package staging could not be claimed.",
              stagingId: activeStagingRow.id,
              stagingKey: activeStagingRow.stagingKey,
              packHash: activeStagingRow.packHash,
            });
          }

          transactionStage = "scenario_suggestion_clear_previous_selection";
          await tx.scenarioSuggestion.updateMany({
            where: {
              jobAnalysisId: selected.jobAnalysisId,
              isSelected: true,
            },
            data: { isSelected: false, selectedAt: null },
          });
          transactionStage = "scenario_suggestion_mark_selected";
          await tx.scenarioSuggestion.update({
            where: { id: suggestionId },
            data: { isSelected: true, selectedAt: now },
          });

          const fields = prepared.packageFields;
          transactionStage = "scenario_package_create";
          const scenarioPackage = await tx.scenarioPackage.create({
            data: {
              jobAnalysisId: fields.jobAnalysisId,
              sourceScenarioSuggestionId: fields.sourceScenarioSuggestionId,
              generationLineageMode: "SNAPSHOT_BOUND",
              status: options.publishPackage ? "PUBLISHED" : "READY",
              scenarioMode: fields.scenarioMode,
              title: fields.title,
              variant: fields.variant,
              scenarioType: fields.scenarioType,
              difficulty: fields.difficulty,
              estimatedDurationMinutes: fields.estimatedDurationMinutes,
              companyContext: fields.companyContext,
              problemContext: fields.problemContext,
              reportedProblemJson: fields.reportedProblemJson,
              candidateTask: fields.candidateTask,
              answerFieldsJson: fields.answerFieldsJson,
              measuredSkillAreasJson: fields.measuredSkillAreasJson,
              testedSkillsJson: fields.testedSkillsJson,
              supportingSkillsJson: fields.supportingSkillsJson,
              expectedStrongSignalsJson: fields.expectedStrongSignalsJson,
              weakSignalsJson: fields.weakSignalsJson,
              followUpQuestionsJson: fields.followUpQuestionsJson,
              rubricProfile: fields.rubricProfile,
              companyExplanation: fields.companyExplanation,
              seniorReviewCaseJson: fields.seniorReviewCaseJson,
              candidatePreviewJson: JSON.stringify(fields.candidatePreview),
              companyEvidenceJson: JSON.stringify(fields.companyEvidence),
              scenarioDataPackJson: JSON.stringify(prepared.publicPack),
              scenarioDataPackEvaluationJson: JSON.stringify(
                withScenarioDataPackGenerationMetadata(dataPackBuild)
              ),
              scenarioDataPackVersion: SCENARIO_DATA_PACK_VERSION,
              scenarioDataPackHash: prepared.publicPack.packHash,
              scenarioDataPackGeneratedAt: activeStagingRow.validatedAt,
              scenarioDataPackSource: prepared.generationMetadata.source,
              generationContractVersion:
                preparedGenerationContract.snapshot.contractIdentity.version,
              generationContractSemanticHash:
                preparedGenerationContract.snapshot.contractIdentity.semanticHash,
              generationContractSnapshotHash:
                preparedGenerationContract.snapshot.contractIdentity.snapshotHash,
              generationExecutionIdentityHash:
                preparedGenerationContract.executionIdentity.hash,
              workPackAttemptId:
                preparedGenerationContract.workPackAttemptId,
              preparedAt: now,
              publishedAt: options.publishPackage ? now : undefined,
            },
          });

          if (!options.preservePublicationStatus) {
            transactionStage = "scenario_package_job_analysis_update";
            await tx.jobAnalysis.update({
              where: { id: selected.jobAnalysisId },
              data: {
                publicationStatus: "READY_TO_PUBLISH",
                publishedAt: null,
              },
            });
          }

          transactionStage = "scenario_package_staging_commit";
          const committed = await tx.scenarioPackageStaging.updateMany({
            where: { id: activeStagingRow.id, status: "COMMITTING" },
            data: {
              status: "COMMITTED",
              committedScenarioPackageId: scenarioPackage.id,
              committedAt: now,
            },
          });
          if (committed.count !== 1) {
            throw new ScenarioPackageStagingError({
              code: "SCENARIO_PACKAGE_STAGING_CONFLICT",
              message: "Scenario package staging commit invariant failed.",
              stagingId: activeStagingRow.id,
              stagingKey: activeStagingRow.stagingKey,
              packHash: activeStagingRow.packHash,
            });
          }
          if (flightContext) {
            transactionStage = "scenario_package_generation_flight_complete";
            const flightCompleted =
              await tx.scenarioPackageGenerationFlight.updateMany({
                where: {
                  id: flightContext.flightId,
                  flightKey: flightContext.flightKey,
                  jobAnalysisId: selected.jobAnalysisId,
                  scenarioSuggestionId: selected.id,
                  stagingId: activeStagingRow.id,
                  status: "STAGED",
                },
                data: {
                  status: "COMPLETED",
                  ownerToken: null,
                  leaseExpiresAt: null,
                  scenarioPackageId: scenarioPackage.id,
                  completedAt: now,
                },
              });
            if (flightCompleted.count !== 1) {
              throw new Error(
                "Scenario package generation flight completion invariant failed."
              );
            }
          }
          transactionStage = "scenario_package_transaction_complete";
          return scenarioPackage;
        });
      } finally {
        transactionDurationMs = Date.now() - transactionStartedAt;
      }
    });
  } catch (error) {
    const concurrentPackage = await findScenarioPackageRow(
      selected.jobAnalysisId,
      client
    );
    const refreshedStaging = await findScenarioPackageStaging(
      stagingIdentity.stagingKey,
      client
    );
    if (
      concurrentPackage &&
      refreshedStaging?.status === "COMMITTED" &&
      isScenarioPackageCompatibleWithStaging(
        concurrentPackage,
        refreshedStaging
      )
    ) {
      row = concurrentPackage;
      activeStagingRow = refreshedStaging;
      reusedGeneratedOutput = true;
      packageWrite = "existing";
    } else {
      const failureError = concurrentPackage
        ? new ScenarioPackageStagingError({
            code: "SCENARIO_PACKAGE_STAGING_CONFLICT",
            message:
              "A different scenario package was committed for this job analysis.",
            stagingId: activeStagingRow.id,
            stagingKey: activeStagingRow.stagingKey,
            packHash: activeStagingRow.packHash,
            cause: error,
          })
        : isScenarioPackageStagingError(error)
          ? error
          : buildScenarioPackageTransactionError({
              error,
              transactionStage,
              dataPackBuild,
              stagingRow: activeStagingRow,
              persistenceAttemptId,
            });
      await recordScenarioPackageFailureDebugEvent({
        ...generationContractDebugMetadata(
          preparedGenerationContract
        ),
        stage: scenarioPackageFailureStageForTransaction(transactionStage),
        jobAnalysisId: selected.jobAnalysisId,
        scenarioSuggestionId: selected.id,
        generationKey: selected.generationKey,
        selectedScenarioTitle: selected.title,
        route: "scenario-suggestions/[id]/select",
        transactionStage,
        error: failureError,
        workPackBuilt: true,
        finalCandidatePackageBuilt: true,
        validationPassed: true,
        cacheStatus: prepared.generationMetadata.cacheStatus,
        cacheDisabled: dataPackBuild.generationMetadata.cacheDisabled,
        metadata: {
          source: "SCENARIO_PACKAGE_DB_PERSIST_FAILED",
          scenarioKind: selected.scenarioType,
          code: failureError.code,
          phase: failureError.phase,
          transactionDurationMs,
          stagingId: activeStagingRow.id,
          stagingKey: activeStagingRow.stagingKey,
          packHash: activeStagingRow.packHash,
          persistenceAttemptId,
          preparedOutputDurable: true,
          retryMode: "persistence_only",
        },
      });
      throw failureError;
    }
  }

  if (flightContext) {
    await recordGenerationFlightTelemetry(options, {
      ...generationFlightLineageDebugMetadata(
        flightContext
      ),
      stage: "scenario_package_generation_flight_completed",
      flightId: flightContext.flightId,
      flightKey: flightContext.flightKey,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationKey: selected.generationKey,
      attemptNumber: flightContext.attemptNumber,
      role: flightContext.role,
      leaseTakeover: flightContext.leaseTakeover,
      stagingId: activeStagingRow.id,
      scenarioPackageId: row.id,
      originGenerationEventId:
        prepared.originGenerationEventId ?? undefined,
      flightStatus: "COMPLETED",
    });
  }

  await linkAiDebugPayloadEvents({
    scenarioPackageId: row.id,
    eventIds: uniqueStrings([
      ...prepared.originDebugEventIds,
      ...attemptDebugEventIds,
    ]),
  });
  try {
    await (
      options.successTelemetryRecorder ?? recordScenarioPackageSuccessDebugEvent
    )({
      ...generationContractDebugMetadata(
        preparedGenerationContract
      ),
      jobAnalysisId: row.jobAnalysisId,
      scenarioSuggestionId: row.sourceScenarioSuggestionId,
      scenarioPackageId: row.id,
      generationKey: selected.generationKey,
      selectedScenarioTitle: selected.title,
      caseId: prepared.publicPack.caseId,
      caseHash: prepared.publicPack.caseHash,
      packHash: prepared.publicPack.packHash,
      promptVersion: prepared.generationMetadata.promptVersion,
      schemaVersion: prepared.generationMetadata.schemaVersion,
      source: prepared.generationMetadata.source,
      cacheStatus: prepared.generationMetadata.cacheStatus,
      transactionDurationMs,
      generationEventId: prepared.originGenerationEventId ?? undefined,
      stagingId: activeStagingRow.id,
      stagingKey: activeStagingRow.stagingKey,
      persistenceAttemptId,
      reusedGeneratedOutput,
      packageWrite,
      singleFlightRole: flightContext?.role,
      joinedExistingFlight: flightContext?.joinedExistingFlight ?? false,
      leaseTakeover: flightContext?.leaseTakeover ?? false,
      flightId: flightContext?.flightId,
      flightKey: flightContext?.flightKey,
      generationAttemptNumber: flightContext?.attemptNumber,
      generatedOutputSource: flightContext?.joinedExistingFlight
        ? "single_flight_join"
        : reusedGeneratedOutput
          ? "durable_staging"
          : "fresh_generation",
    });
  } catch (telemetryError) {
    console.warn("[SCENARIO_PACKAGE_SUCCESS_DEBUG_EVENT_WRITE_FAILED]", {
      scenarioPackageId: row.id,
      error:
        telemetryError instanceof Error
          ? telemetryError.message
          : String(telemetryError),
    });
  }
  return mapScenarioPackage(row);
}

type ScenarioPackageGenerationFlightContext = {
  flightId: string;
  flightKey: string;
  attemptNumber: number;
  role: "leader" | "follower";
  joinedExistingFlight: boolean;
  leaseTakeover: boolean;
  generationContractVersion: string | null;
  generationContractSemanticHash: string | null;
  generationContractSnapshotHash: string | null;
  generationExecutionIdentityHash: string | null;
  workPackAttemptId: string | null;
};

type ScenarioPackageGenerationResolution =
  | {
      kind: "completed";
      row: ScenarioPackageRow;
      stagingRow?: ScenarioPackageStagingRow;
      prepared?: ScenarioPackagePreparedOutput;
      flightContext?: ScenarioPackageGenerationFlightContext;
    }
  | {
      kind: "prepared";
      stagingRow: ScenarioPackageStagingRow;
      prepared: ScenarioPackagePreparedOutput;
      dataPackBuild: GeneratedScenarioDataPackResult;
      reusedGeneratedOutput: boolean;
      flightContext?: ScenarioPackageGenerationFlightContext;
    };

type ScenarioPackageGenerationLeader = {
  flight: ScenarioPackageGenerationFlight;
  ownerToken: string;
  leaseTakeover: boolean;
  joinedExistingFlight: boolean;
};

async function resolveScenarioPackageGenerationOrStaging({
  selected,
  dataPackInput,
  identity,
  packageFields,
  generationContractContext,
  persistenceAttemptId,
  client,
  options,
}: {
  selected: SelectedScenarioSuggestionForDataPack;
  dataPackInput: ScenarioDataPackBuildInput;
  identity: ScenarioPackageStagingIdentity;
  packageFields: ScenarioPackagePreparedFields;
  generationContractContext: WorkPackGenerationContractContext;
  persistenceAttemptId: string;
  client: PrismaClient;
  options: ScenarioPackagePreparationOptions;
}): Promise<ScenarioPackageGenerationResolution> {
  const flightIdentity =
    buildScenarioPackageGenerationFlightIdentity(identity);
  const clock = options.generationFlightClock ?? {
    now: () => new Date(),
  };
  const timing =
    options.generationFlightTiming ??
    SCENARIO_PACKAGE_GENERATION_FLIGHT_TIMING;

  const existingStaging = await findScenarioPackageStaging(
    identity.stagingKey,
    client
  );
  if (existingStaging) {
    if (
      existingStaging.status === "COMMITTED" &&
      existingStaging.committedScenarioPackageId
    ) {
      const completedFlight = await findScenarioPackageGenerationFlight(
        client,
        flightIdentity.flightKey
      );
      const completedContext =
        completedFlight?.status === "COMPLETED"
          ? flightContextFromRow(
              completedFlight,
              "follower",
              true,
              false
            )
          : undefined;
      if (completedContext) {
        await recordGenerationFlightTelemetry(options, {
          ...generationFlightLineageDebugMetadata(
            completedFlight
          ),
          stage: "scenario_package_generation_flight_joined",
          flightId: completedContext.flightId,
          flightKey: completedContext.flightKey,
          jobAnalysisId: selected.jobAnalysisId,
          scenarioSuggestionId: selected.id,
          generationKey: selected.generationKey,
          attemptNumber: completedContext.attemptNumber,
          role: "follower",
          scenarioPackageId: existingStaging.committedScenarioPackageId,
          originGenerationEventId:
            completedFlight?.originGenerationEventId ?? undefined,
          flightStatus: "COMPLETED",
        });
      }
      return loadCompletedGenerationResolution({
        client,
        scenarioPackageId: existingStaging.committedScenarioPackageId,
        selected,
        identity,
        flightContext: completedContext,
      });
    }
    const reusable = await loadValidatedScenarioPackageStaging({
      row: existingStaging,
      identity,
      persistenceAttemptId,
      client,
    });
    const flight = await findScenarioPackageGenerationFlight(
      client,
      flightIdentity.flightKey
    );
    if (flight?.status === "COMPLETED" && flight.scenarioPackageId) {
      const completedContext = flightContextFromRow(
        flight,
        "follower",
        true,
        false
      );
      await recordGenerationFlightTelemetry(options, {
        ...generationFlightLineageDebugMetadata(flight),
        stage: "scenario_package_generation_flight_joined",
        flightId: completedContext.flightId,
        flightKey: completedContext.flightKey,
        jobAnalysisId: selected.jobAnalysisId,
        scenarioSuggestionId: selected.id,
        generationKey: selected.generationKey,
        attemptNumber: completedContext.attemptNumber,
        role: "follower",
        scenarioPackageId: flight.scenarioPackageId,
        originGenerationEventId:
          flight.originGenerationEventId ?? undefined,
        flightStatus: "COMPLETED",
      });
      return loadCompletedGenerationResolution({
        client,
        scenarioPackageId: flight.scenarioPackageId,
        selected,
        identity,
        flightContext: completedContext,
      });
    }
    const flightContext =
      flight?.status === "STAGED" && flight.stagingId === existingStaging.id
        ? flightContextFromRow(flight, "follower", true, false)
        : undefined;
    if (flightContext) {
      await recordGenerationFlightTelemetry(options, {
        ...generationFlightLineageDebugMetadata(
          flightContext
        ),
        stage: "scenario_package_generation_flight_joined",
        flightId: flightContext.flightId,
        flightKey: flightContext.flightKey,
        jobAnalysisId: selected.jobAnalysisId,
        scenarioSuggestionId: selected.id,
        generationKey: selected.generationKey,
        attemptNumber: flightContext.attemptNumber,
        role: "follower",
        leaseTakeover: false,
        stagingId: existingStaging.id,
        originGenerationEventId:
          reusable.originGenerationEventId ?? undefined,
        flightStatus: "STAGED",
      });
    }
    return preparedGenerationResolution({
      stagingRow: existingStaging,
      prepared: reusable,
      reusedGeneratedOutput: true,
      flightContext,
    });
  }

  const initialClaim = await runWithAiDebugWriteBarrier(() =>
    claimScenarioPackageGenerationFlight({
      client,
      identity: flightIdentity,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationContractContext,
      explicitRequest: true,
      clock,
      leaseDurationMs: timing.leaseDurationMs,
    })
  );

  if (initialClaim.role === "completed") {
    await recordGenerationFlightTelemetry(options, {
      ...generationFlightLineageDebugMetadata(
        initialClaim.flight
      ),
      stage: "scenario_package_generation_flight_joined",
      flightId: initialClaim.flight.id,
      flightKey: initialClaim.flight.flightKey,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationKey: selected.generationKey,
      attemptNumber: initialClaim.flight.attemptNumber,
      role: "follower",
      scenarioPackageId: initialClaim.scenarioPackageId,
      flightStatus: "COMPLETED",
    });
    return loadCompletedGenerationResolution({
      client,
      scenarioPackageId: initialClaim.scenarioPackageId,
      selected,
      identity,
      flightContext: flightContextFromRow(
        initialClaim.flight,
        "follower",
        true,
        false
      ),
    });
  }
  if (initialClaim.role === "staged") {
    await recordGenerationFlightTelemetry(options, {
      ...generationFlightLineageDebugMetadata(
        initialClaim.flight
      ),
      stage: "scenario_package_generation_flight_joined",
      flightId: initialClaim.flight.id,
      flightKey: initialClaim.flight.flightKey,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationKey: selected.generationKey,
      attemptNumber: initialClaim.flight.attemptNumber,
      role: "follower",
      stagingId: initialClaim.stagingId,
      originGenerationEventId:
        initialClaim.flight.originGenerationEventId ?? undefined,
      flightStatus: "STAGED",
    });
    return loadPreparedResolutionFromStagingId({
      client,
      stagingId: initialClaim.stagingId,
      selected,
      identity,
      persistenceAttemptId,
      flightContext: flightContextFromRow(
        initialClaim.flight,
        "follower",
        true,
        false
      ),
    });
  }

  let leader: ScenarioPackageGenerationLeader;
  if (initialClaim.role === "follower") {
    const joined = await waitForJoinedScenarioPackageGenerationFlight({
      client,
      selected,
      identity,
      flightIdentity,
      flight: initialClaim.flight,
      persistenceAttemptId,
      clock,
      timing,
      options,
    });
    if (joined.kind !== "leader") return joined.resolution;
    leader = joined.leader;
  } else {
    leader = {
      flight: initialClaim.flight,
      ownerToken: initialClaim.ownerToken,
      leaseTakeover: initialClaim.leaseTakeover,
      joinedExistingFlight: initialClaim.leaseTakeover,
    };
    await recordGenerationFlightTelemetry(options, {
      stage: initialClaim.leaseTakeover
        ? "scenario_package_generation_flight_taken_over"
        : "scenario_package_generation_flight_claimed",
      flightId: leader.flight.id,
      flightKey: leader.flight.flightKey,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationKey: selected.generationKey,
      attemptNumber: leader.flight.attemptNumber,
      role: "leader",
      leaseTakeover: leader.leaseTakeover,
      flightStatus: "RUNNING",
    });
  }

  const racedPackage = await findScenarioPackageRow(
    selected.jobAnalysisId,
    client
  );
  if (racedPackage) {
    if (racedPackage.sourceScenarioSuggestionId !== selected.id) {
      throw new Error("Scenario package is already prepared and locked");
    }
    const committedStaging = await findScenarioPackageStaging(
      identity.stagingKey,
      client
    );
    if (
      !committedStaging ||
      !isScenarioPackageCompatibleWithStaging(
        racedPackage,
        committedStaging
      )
    ) {
      throw new Error("Scenario package is already prepared and locked");
    }
    const reconciled = await runWithAiDebugWriteBarrier(() =>
      client.$transaction(async (tx) => {
        const now = clock.now();
        const staged =
          await tx.scenarioPackageGenerationFlight.updateMany({
            where: {
              id: leader.flight.id,
              flightKey: leader.flight.flightKey,
              ownerToken: leader.ownerToken,
              status: "RUNNING",
              leaseExpiresAt: { gt: now },
            },
            data: {
              status: "STAGED",
              ownerToken: null,
              leaseExpiresAt: null,
              stagingId: committedStaging.id,
              originGenerationEventId:
                committedStaging.originGenerationEventId,
            },
          });
        if (staged.count !== 1) return false;
        const completed =
          await tx.scenarioPackageGenerationFlight.updateMany({
            where: {
              id: leader.flight.id,
              status: "STAGED",
              stagingId: committedStaging.id,
            },
            data: {
              status: "COMPLETED",
              scenarioPackageId: racedPackage.id,
              completedAt: now,
            },
          });
        if (completed.count !== 1) {
          throw new Error(
            "Generation flight existing-package reconciliation failed."
          );
        }
        return true;
      })
    );
    if (reconciled) {
      await recordGenerationFlightTelemetry(options, {
        stage: "scenario_package_generation_flight_completed",
        flightId: leader.flight.id,
        flightKey: leader.flight.flightKey,
        jobAnalysisId: selected.jobAnalysisId,
        scenarioSuggestionId: selected.id,
        generationKey: selected.generationKey,
        attemptNumber: leader.flight.attemptNumber,
        role: "leader",
        leaseTakeover: leader.leaseTakeover,
        stagingId: committedStaging.id,
        scenarioPackageId: racedPackage.id,
        originGenerationEventId:
          committedStaging.originGenerationEventId ?? undefined,
        flightStatus: "COMPLETED",
      });
    }
    return { kind: "completed", row: racedPackage };
  }
  const racedStaging = await findScenarioPackageStaging(
    identity.stagingKey,
    client
  );
  if (racedStaging) {
    let racedPrepared: ScenarioPackagePreparedOutput;
    try {
      racedPrepared = await loadValidatedScenarioPackageStaging({
        row: racedStaging,
        identity,
        persistenceAttemptId,
        client,
      });
    } catch (error) {
      const failure = await failGenerationFlightForStagingHandoff({
        error,
        client,
        selected,
        identity,
        leader,
        clock,
        options,
        packHash: racedStaging.packHash,
      });
      if (isScenarioPackageGenerationOwnershipLostError(failure)) {
        return resolveAfterScenarioPackageGenerationOwnershipLoss({
          client,
          selected,
          identity,
          flightIdentity,
          flight: leader.flight,
          persistenceAttemptId,
          clock,
          timing,
          options,
        });
      }
      throw failure;
    }
    let handoff;
    try {
      handoff = await runWithAiDebugWriteBarrier(() =>
        handoffScenarioPackageGenerationFlightToStaging({
          client,
          flightId: leader.flight.id,
          flightKey: leader.flight.flightKey,
          ownerToken: leader.ownerToken,
          identity,
          prepared: racedPrepared,
          clock,
        })
      );
    } catch (error) {
      if (isScenarioPackageGenerationOwnershipLostError(error)) {
        return resolveAfterScenarioPackageGenerationOwnershipLoss({
          client,
          selected,
          identity,
          flightIdentity,
          flight: leader.flight,
          persistenceAttemptId,
          clock,
          timing,
          options,
        });
      }
      const failure = await failGenerationFlightForStagingHandoff({
        error,
        client,
        selected,
        identity,
        leader,
        clock,
        options,
        packHash: racedPrepared.publicPack.packHash,
      });
      if (isScenarioPackageGenerationOwnershipLostError(failure)) {
        return resolveAfterScenarioPackageGenerationOwnershipLoss({
          client,
          selected,
          identity,
          flightIdentity,
          flight: leader.flight,
          persistenceAttemptId,
          clock,
          timing,
          options,
        });
      }
      throw failure;
    }
    await recordGenerationFlightTelemetry(options, {
      stage: "scenario_package_generation_flight_staged",
      flightId: handoff.flight.id,
      flightKey: handoff.flight.flightKey,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationKey: selected.generationKey,
      attemptNumber: handoff.flight.attemptNumber,
      role: "leader",
      leaseTakeover: leader.leaseTakeover,
      stagingId: handoff.staging.id,
      originGenerationEventId:
        handoff.prepared.originGenerationEventId ?? undefined,
      flightStatus: "STAGED",
    });
    return preparedGenerationResolution({
      stagingRow: handoff.staging,
      prepared: handoff.prepared,
      reusedGeneratedOutput: true,
      flightContext: flightContextFromRow(
        handoff.flight,
        "leader",
        true,
        leader.leaseTakeover
      ),
    });
  }

  const heartbeat = startScenarioPackageGenerationFlightHeartbeat({
    intervalMs: timing.heartbeatIntervalMs,
    leaseDurationMs: timing.leaseDurationMs,
    delay: options.heartbeatDelay,
    heartbeat: () =>
      runWithAiDebugWriteBarrier(() =>
        heartbeatScenarioPackageGenerationFlight({
          client,
          flightId: leader.flight.id,
          ownerToken: leader.ownerToken,
          clock,
          leaseDurationMs: timing.leaseDurationMs,
        })
      ),
    onError: () => {
      console.warn("[SCENARIO_PACKAGE_GENERATION_FLIGHT_HEARTBEAT_FAILED]", {
        flightId: leader.flight.id,
      });
    },
  });

  let prepared: ScenarioPackagePreparedOutput | undefined;
  let generationError: unknown;
  try {
    assertScenarioDataPackInputGenerationContractBinding({
      input: dataPackInput,
      context: generationContractContext,
      boundary:
        "resolveScenarioPackageGenerationOrStaging.provider",
    });
    const generated = await (
      options.dataPackBuilder ??
      ((source, context, input) =>
        buildValidScenarioDataPackOrThrow(source, {
          generationContractContext: context,
          input,
          env: options.generationEnv,
        }))
    )(selected, generationContractContext, dataPackInput);
    if (!generated) {
      throw new ScenarioDataPackValidationError([
        "Selected scenario did not produce a Work-pack for durable staging.",
      ]);
    }
    prepared = buildScenarioPackagePreparedOutput({
      identity,
      generationContract: generationContractContext,
      packageFields,
      dataPackBuild: generated,
    });
  } catch (error) {
    generationError = error;
  } finally {
    await heartbeat.stopAndDrain();
  }

  if (heartbeat.ownershipLost) {
    return resolveAfterScenarioPackageGenerationOwnershipLoss({
      client,
      selected,
      identity,
      flightIdentity,
      flight: leader.flight,
      persistenceAttemptId,
      clock,
      timing,
      options,
    });
  }

  if (generationError || !prepared) {
    const failure = generationFlightFailureMetadata(generationError);
    const failed = await runWithAiDebugWriteBarrier(() =>
      failScenarioPackageGenerationFlight({
        client,
        flightId: leader.flight.id,
        ownerToken: leader.ownerToken,
        code: failure.code,
        phase: failure.phase,
        safeMessage: failure.safeMessage,
        clock,
      })
    );
    if (failed.count !== 1) {
      return resolveAfterScenarioPackageGenerationOwnershipLoss({
        client,
        selected,
        identity,
        flightIdentity,
        flight: leader.flight,
        persistenceAttemptId,
        clock,
        timing,
        options,
      });
    }
    await recordGenerationFlightTelemetry(options, {
      stage: "scenario_package_generation_flight_failed",
      flightId: leader.flight.id,
      flightKey: leader.flight.flightKey,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationKey: selected.generationKey,
      attemptNumber: leader.flight.attemptNumber,
      role: "leader",
      leaseTakeover: leader.leaseTakeover,
      flightStatus: "FAILED",
    });
    throw generationError;
  }

  let handoff;
  try {
    handoff = await runWithAiDebugWriteBarrier(() =>
      handoffScenarioPackageGenerationFlightToStaging({
        client,
        flightId: leader.flight.id,
        flightKey: leader.flight.flightKey,
        ownerToken: leader.ownerToken,
        identity,
        prepared,
        clock,
      })
    );
  } catch (error) {
    if (isScenarioPackageGenerationOwnershipLostError(error)) {
      return resolveAfterScenarioPackageGenerationOwnershipLoss({
        client,
        selected,
        identity,
        flightIdentity,
        flight: leader.flight,
        persistenceAttemptId,
        clock,
        timing,
        options,
      });
    }
    const failure = await failGenerationFlightForStagingHandoff({
      error,
      client,
      selected,
      identity,
      leader,
      clock,
      options,
      packHash: prepared.publicPack.packHash,
    });
    if (isScenarioPackageGenerationOwnershipLostError(failure)) {
      return resolveAfterScenarioPackageGenerationOwnershipLoss({
        client,
        selected,
        identity,
        flightIdentity,
        flight: leader.flight,
        persistenceAttemptId,
        clock,
        timing,
        options,
      });
    }
    throw failure;
  }

  await recordGenerationFlightTelemetry(options, {
    stage: "scenario_package_generation_flight_staged",
    flightId: handoff.flight.id,
    flightKey: handoff.flight.flightKey,
    jobAnalysisId: selected.jobAnalysisId,
    scenarioSuggestionId: selected.id,
    generationKey: selected.generationKey,
    attemptNumber: handoff.flight.attemptNumber,
    role: "leader",
    leaseTakeover: leader.leaseTakeover,
    stagingId: handoff.staging.id,
    originGenerationEventId:
      handoff.prepared.originGenerationEventId ?? undefined,
    flightStatus: "STAGED",
  });
  return preparedGenerationResolution({
    stagingRow: handoff.staging,
    prepared: handoff.prepared,
    reusedGeneratedOutput: !handoff.created,
    flightContext: flightContextFromRow(
      handoff.flight,
      "leader",
      leader.joinedExistingFlight || !handoff.created,
      leader.leaseTakeover
    ),
  });
}

async function failGenerationFlightForStagingHandoff({
  error,
  client,
  selected,
  identity,
  leader,
  clock,
  options,
  packHash,
}: {
  error: unknown;
  client: PrismaClient;
  selected: SelectedScenarioSuggestionForDataPack;
  identity: ScenarioPackageStagingIdentity;
  leader: ScenarioPackageGenerationLeader;
  clock: GenerationFlightClock;
  options: ScenarioPackagePreparationOptions;
  packHash: string;
}) {
  const stagingError = isScenarioPackageStagingError(error)
    ? error
    : new ScenarioPackageStagingError({
        code: "SCENARIO_PACKAGE_STAGING_FAILED",
        message: "Validated Work-pack could not be written to durable staging.",
        stagingKey: identity.stagingKey,
        packHash,
        cause: error,
      });
  const failed = await runWithAiDebugWriteBarrier(() =>
    failScenarioPackageGenerationFlight({
      client,
      flightId: leader.flight.id,
      ownerToken: leader.ownerToken,
      code: stagingError.code,
      phase: stagingError.phase,
      safeMessage:
        "Validated Work-pack could not be handed off to durable staging.",
      clock,
    })
  );
  if (failed.count === 1) {
    await recordGenerationFlightTelemetry(options, {
      stage: "scenario_package_generation_flight_failed",
      flightId: leader.flight.id,
      flightKey: leader.flight.flightKey,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationKey: selected.generationKey,
      attemptNumber: leader.flight.attemptNumber,
      role: "leader",
      leaseTakeover: leader.leaseTakeover,
      flightStatus: "FAILED",
    });
  } else {
    return new ScenarioPackageGenerationOwnershipLostError({
      flightId: leader.flight.id,
      flightKey: leader.flight.flightKey,
    });
  }
  return stagingError;
}

async function waitForJoinedScenarioPackageGenerationFlight({
  client,
  selected,
  identity,
  flightIdentity,
  flight,
  persistenceAttemptId,
  clock,
  timing,
  options,
  allowTakeover = true,
}: {
  client: PrismaClient;
  selected: SelectedScenarioSuggestionForDataPack;
  identity: ScenarioPackageStagingIdentity;
  flightIdentity: ReturnType<
    typeof buildScenarioPackageGenerationFlightIdentity
  >;
  flight: ScenarioPackageGenerationFlight;
  persistenceAttemptId: string;
  clock: GenerationFlightClock;
  timing: ScenarioPackageGenerationFlightTiming;
  options: ScenarioPackagePreparationOptions;
  allowTakeover?: boolean;
}): Promise<
  | { kind: "resolution"; resolution: ScenarioPackageGenerationResolution }
  | { kind: "leader"; leader: ScenarioPackageGenerationLeader }
> {
  await recordGenerationFlightTelemetry(options, {
    ...generationFlightLineageDebugMetadata(flight),
    stage: "scenario_package_generation_flight_joined",
    flightId: flight.id,
    flightKey: flight.flightKey,
    jobAnalysisId: selected.jobAnalysisId,
    scenarioSuggestionId: selected.id,
    generationKey: selected.generationKey,
    attemptNumber: flight.attemptNumber,
    role: "follower",
    flightStatus: flight.status,
  });
  try {
    const waited = await waitForScenarioPackageGenerationFlight({
      client,
      identity: flightIdentity,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationContractContext:
        options.generationContractContext,
      signal: options.requestSignal,
      clock,
      delay: options.followerDelay,
      timing,
      allowTakeover,
      coordinateWrite: runWithAiDebugWriteBarrier,
      findMatchingScenarioPackageId: async () => {
        const row = await findScenarioPackageRow(
          selected.jobAnalysisId,
          client
        );
        if (!row) return null;
        if (row.sourceScenarioSuggestionId !== selected.id) {
          throw new Error("Scenario package is already prepared and locked");
        }
        const committedStaging = await findScenarioPackageStaging(
          identity.stagingKey,
          client
        );
        if (
          committedStaging?.status === "COMMITTED" &&
          isScenarioPackageCompatibleWithStaging(row, committedStaging)
        ) {
          return row.id;
        }
        throw new ScenarioPackageStagingError({
          code: "SCENARIO_PACKAGE_STAGING_CONFLICT",
          message:
            "Existing scenario package does not match the current generation identity.",
          stagingId: committedStaging?.id,
          stagingKey: identity.stagingKey,
          packHash: committedStaging?.packHash,
        });
      },
      findMatchingReusableStagingId: async () => {
        const row = await findScenarioPackageStaging(
          identity.stagingKey,
          client
        );
        return row?.status === "VALIDATED" ? row.id : null;
      },
    });
    if (waited.kind === "completed") {
      const completedFlight = await findScenarioPackageGenerationFlight(
        client,
        flightIdentity.flightKey
      );
      return {
        kind: "resolution",
        resolution: await loadCompletedGenerationResolution({
          client,
          scenarioPackageId: waited.scenarioPackageId,
          selected,
          identity,
          flightContext:
            completedFlight?.status === "COMPLETED"
              ? flightContextFromRow(
                  completedFlight,
                  "follower",
                  true,
                  false
                )
              : undefined,
        }),
      };
    }
    if (waited.kind === "staged") {
      const stagedFlight = await findScenarioPackageGenerationFlight(
        client,
        flightIdentity.flightKey
      );
      return {
        kind: "resolution",
        resolution: await loadPreparedResolutionFromStagingId({
          client,
          stagingId: waited.stagingId,
          selected,
          identity,
          persistenceAttemptId,
          flightContext:
            stagedFlight?.stagingId === waited.stagingId &&
            (stagedFlight.status === "STAGED" ||
              stagedFlight.status === "COMPLETED")
              ? flightContextFromRow(
                  stagedFlight,
                  "follower",
                  true,
                  false
                )
              : undefined,
        }),
      };
    }
    if (waited.kind === "failed") {
      throw followerGenerationFailure(waited);
    }
    await recordGenerationFlightTelemetry(options, {
      ...generationFlightLineageDebugMetadata(
        waited.flight
      ),
      stage: "scenario_package_generation_flight_taken_over",
      flightId: waited.flight.id,
      flightKey: waited.flight.flightKey,
      jobAnalysisId: selected.jobAnalysisId,
      scenarioSuggestionId: selected.id,
      generationKey: selected.generationKey,
      attemptNumber: waited.flight.attemptNumber,
      role: "leader",
      leaseTakeover: waited.leaseTakeover,
      flightStatus: "RUNNING",
    });
    return {
      kind: "leader",
      leader: {
        flight: waited.flight,
        ownerToken: waited.ownerToken,
        leaseTakeover: waited.leaseTakeover,
        joinedExistingFlight: true,
      },
    };
  } catch (error) {
    if (isScenarioPackageGenerationInProgressError(error)) {
      const latestFlight = await findScenarioPackageGenerationFlight(
        client,
        flightIdentity.flightKey
      ).catch(() => null);
      const telemetryFlight = latestFlight ?? flight;
      await recordGenerationFlightTelemetry(options, {
        stage: "scenario_package_generation_flight_wait_timed_out",
        flightId: telemetryFlight.id,
        flightKey: telemetryFlight.flightKey,
        jobAnalysisId: selected.jobAnalysisId,
        scenarioSuggestionId: selected.id,
        generationKey: selected.generationKey,
        attemptNumber: telemetryFlight.attemptNumber,
        role: "follower",
        waitDurationMs: error.waitDurationMs,
        flightStatus: telemetryFlight.status,
      });
    }
    throw error;
  }
}

async function resolveAfterScenarioPackageGenerationOwnershipLoss({
  client,
  selected,
  identity,
  flightIdentity,
  flight,
  persistenceAttemptId,
  clock,
  timing,
  options,
}: {
  client: PrismaClient;
  selected: SelectedScenarioSuggestionForDataPack;
  identity: ScenarioPackageStagingIdentity;
  flightIdentity: ReturnType<
    typeof buildScenarioPackageGenerationFlightIdentity
  >;
  flight: ScenarioPackageGenerationFlight;
  persistenceAttemptId: string;
  clock: GenerationFlightClock;
  timing: ScenarioPackageGenerationFlightTiming;
  options: ScenarioPackagePreparationOptions;
}): Promise<ScenarioPackageGenerationResolution> {
  await recordGenerationFlightTelemetry(options, {
    stage: "scenario_package_generation_flight_ownership_lost",
    flightId: flight.id,
    flightKey: flight.flightKey,
    jobAnalysisId: selected.jobAnalysisId,
    scenarioSuggestionId: selected.id,
    generationKey: selected.generationKey,
    attemptNumber: flight.attemptNumber,
    role: "leader",
    flightStatus: "RUNNING",
  });
  const current = await findScenarioPackageGenerationFlight(
    client,
    flightIdentity.flightKey
  );
  if (!current) {
    throw new ScenarioPackageGenerationInProgressError(0);
  }
  const joined = await waitForJoinedScenarioPackageGenerationFlight({
    client,
    selected,
    identity,
    flightIdentity,
    flight: current,
    persistenceAttemptId,
    clock,
    timing,
    options,
    allowTakeover: false,
  });
  if (joined.kind === "leader") {
    throw new ScenarioPackageGenerationOwnershipLostError({
      flightId: flight.id,
      flightKey: flight.flightKey,
    });
  }
  return joined.resolution;
}

async function loadPreparedResolutionFromStagingId({
  client,
  stagingId,
  selected,
  identity,
  persistenceAttemptId,
  flightContext,
}: {
  client: PrismaClient;
  stagingId: string;
  selected: SelectedScenarioSuggestionForDataPack;
  identity: ScenarioPackageStagingIdentity;
  persistenceAttemptId: string;
  flightContext?: ScenarioPackageGenerationFlightContext;
}): Promise<ScenarioPackageGenerationResolution> {
  const stagingRow = await client.scenarioPackageStaging.findUnique({
    where: { id: stagingId },
  });
  if (!stagingRow || stagingRow.stagingKey !== identity.stagingKey) {
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_CONFLICT",
      message: "Generation flight referenced a non-matching staging output.",
      stagingId,
      stagingKey: identity.stagingKey,
    });
  }
  if (
    stagingRow.status === "COMMITTED" &&
    stagingRow.committedScenarioPackageId
  ) {
    return loadCompletedGenerationResolution({
      client,
      scenarioPackageId: stagingRow.committedScenarioPackageId,
      selected,
      identity,
      flightContext,
    });
  }
  const prepared = await loadValidatedScenarioPackageStaging({
    row: stagingRow,
    identity,
    persistenceAttemptId,
    client,
  });
  return preparedGenerationResolution({
    stagingRow,
    prepared,
    reusedGeneratedOutput: true,
    flightContext,
  });
}

function preparedGenerationResolution({
  stagingRow,
  prepared,
  reusedGeneratedOutput,
  flightContext,
}: {
  stagingRow: ScenarioPackageStagingRow;
  prepared: ScenarioPackagePreparedOutput;
  reusedGeneratedOutput: boolean;
  flightContext?: ScenarioPackageGenerationFlightContext;
}): ScenarioPackageGenerationResolution {
  return {
    kind: "prepared",
    stagingRow,
    prepared,
    dataPackBuild: toGeneratedScenarioDataPackResult(prepared),
    reusedGeneratedOutput,
    flightContext,
  };
}

async function loadCompletedGenerationResolution({
  client,
  scenarioPackageId,
  selected,
  identity,
  flightContext,
}: {
  client: PrismaClient;
  scenarioPackageId: string;
  selected: SelectedScenarioSuggestionForDataPack;
  identity: ScenarioPackageStagingIdentity;
  flightContext?: ScenarioPackageGenerationFlightContext;
}): Promise<ScenarioPackageGenerationResolution> {
  const row = await client.scenarioPackage.findUnique({
    where: { id: scenarioPackageId },
  });
  if (
    !row ||
    row.jobAnalysisId !== selected.jobAnalysisId ||
    row.sourceScenarioSuggestionId !== selected.id
  ) {
    throw new Error("Generation flight referenced a non-matching scenario package.");
  }
  const stagingRow = await findScenarioPackageStaging(
    identity.stagingKey,
    client
  );
  if (
    !stagingRow ||
    stagingRow.status !== "COMMITTED" ||
    !isScenarioPackageCompatibleWithStaging(row, stagingRow)
  ) {
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_CONFLICT",
      message:
        "Completed generation flight does not match the current staging identity.",
      stagingId: stagingRow?.id,
      stagingKey: identity.stagingKey,
      packHash: stagingRow?.packHash,
    });
  }
  const parsed = parseScenarioPackagePreparedOutput({
    row: stagingRow,
    expectedIdentity: identity,
  });
  if (!parsed.ok) {
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_INVALID",
      message: "Completed generation staging failed integrity validation.",
      stagingId: stagingRow.id,
      stagingKey: stagingRow.stagingKey,
      packHash: stagingRow.packHash,
      reasons: parsed.reasons,
    });
  }
  return {
    kind: "completed",
    row,
    stagingRow,
    prepared: parsed.prepared,
    flightContext,
  };
}

function flightContextFromRow(
  flight: ScenarioPackageGenerationFlight,
  role: "leader" | "follower",
  joinedExistingFlight: boolean,
  leaseTakeover: boolean
): ScenarioPackageGenerationFlightContext {
  return {
    flightId: flight.id,
    flightKey: flight.flightKey,
    attemptNumber: flight.attemptNumber,
    role,
    joinedExistingFlight,
    leaseTakeover,
    generationContractVersion:
      flight.generationContractVersion,
    generationContractSemanticHash:
      flight.generationContractSemanticHash,
    generationContractSnapshotHash:
      flight.generationContractSnapshotHash,
    generationExecutionIdentityHash:
      flight.generationExecutionIdentityHash,
    workPackAttemptId: flight.workPackAttemptId,
  };
}

function generationFlightLineageDebugMetadata(
  flight:
    | Pick<
        ScenarioPackageGenerationFlight,
        | "generationContractVersion"
        | "generationContractSemanticHash"
        | "generationContractSnapshotHash"
        | "generationExecutionIdentityHash"
        | "workPackAttemptId"
      >
    | null
    | undefined
) {
  if (!flight) return {};
  return {
    generationContractVersion:
      flight.generationContractVersion ?? undefined,
    generationContractSemanticHash:
      flight.generationContractSemanticHash ?? undefined,
    generationContractSnapshotHash:
      flight.generationContractSnapshotHash ?? undefined,
    generationExecutionIdentityHash:
      flight.generationExecutionIdentityHash ?? undefined,
    workPackAttemptId: flight.workPackAttemptId ?? undefined,
  };
}

function generationFlightFailureMetadata(error: unknown) {
  if (error instanceof GenerationContractIdentityError) {
    return {
      code: error.code,
      phase: error.phase,
      safeMessage:
        "Generation contract identity validation failed before durable staging.",
    };
  }
  if (isScenarioDataPackValidationError(error)) {
    return {
      code: error.code,
      phase: error.phase,
      safeMessage:
        "Scenario Work-pack validation failed before durable staging.",
    };
  }
  if (error instanceof ScenarioWorkPackGenerationFailedError) {
    return {
      code: error.code,
      phase: error.phase,
      safeMessage:
        "Scenario Work-pack generation failed before durable staging.",
    };
  }
  return {
    code: "SCENARIO_PACKAGE_GENERATION_FAILED",
    phase: "generation",
    safeMessage:
      "Scenario Work-pack generation did not reach durable staging.",
  };
}

function followerGenerationFailure({
  attemptNumber,
  workPackAttemptId,
  code,
  phase,
  safeMessage,
}: {
  attemptNumber: number;
  workPackAttemptId: string | null;
  code: string | null;
  phase: string | null;
  safeMessage: string | null;
}) {
  const message =
    safeMessage ?? "Scenario Work-pack generation failed before durable staging.";
  if (phase === "validation" && code !== "WORK_PACK_GENERATION_FAILED") {
    return new ScenarioDataPackValidationError([message], {
      workPackAttemptId: workPackAttemptId ?? undefined,
    });
  }
  return new ScenarioWorkPackGenerationFailedError({
    reasons: [message],
    attempts: attemptNumber,
    elapsedMs: 0,
    retryable: phase !== "validation",
    phase: phase === "validation" ? "validation" : "generation",
    workPackAttemptId: workPackAttemptId ?? undefined,
  });
}

async function recordGenerationFlightTelemetry(
  options: ScenarioPackagePreparationOptions,
  event: Parameters<
    typeof recordScenarioPackageGenerationFlightDebugEvent
  >[0]
) {
  try {
    await (
      options.flightTelemetryRecorder ??
      recordScenarioPackageGenerationFlightDebugEvent
    )({
      ...generationContractDebugMetadata(
        options.generationContractContext
      ),
      ...event,
    });
  } catch {
    console.warn("[SCENARIO_PACKAGE_GENERATION_FLIGHT_DEBUG_EVENT_FAILED]", {
      stage: event.stage,
      flightId: event.flightId,
    });
  }
}

export function generationContractDebugMetadata(
  context: WorkPackGenerationContractContext | undefined
) {
  if (!context) return {};
  const snapshot = context.snapshot;
  return {
    workPackAttemptId: context.workPackAttemptId,
    generationContractVersion: snapshot.contractIdentity.version,
    generationContractSemanticHash:
      snapshot.contractIdentity.semanticHash,
    generationContractSnapshotHash:
      snapshot.contractIdentity.snapshotHash,
    generationExecutionIdentityHash:
      context.executionIdentity.hash,
    currentApprovedPlanRawCompatibilityHash:
      snapshot.currentSourceIdentities.currentApprovedPlanSource
        .rawCompatibilityHash,
    canonicalApprovedPlanSemanticHash:
      snapshot.currentSourceIdentities.currentApprovedPlanSource
        .canonicalSemanticHash,
    selectedHistoricalPlanHash:
      snapshot.currentSourceIdentities.selectedScenarioSource
        .historicalApprovedPlanHash,
    selectedScenarioInputHash:
      snapshot.currentSourceIdentities.selectedScenarioSource
        .selectedScenarioInputHash,
    sourceConflictStatusCodes: Object.entries(
      snapshot.unresolvedSourceStates
    )
      .flatMap(([name, value]) => {
        if (typeof value === "string") {
          return [`${name}:${value}`];
        }
        if (value && typeof value === "object" && "status" in value) {
          return [
            `${name}:${String((value as { status: unknown }).status)}`,
          ];
        }
        return [];
      }),
  };
}

export function assertScenarioDataPackInputGenerationContractBinding({
  input,
  context,
  boundary,
}: {
  input: ScenarioDataPackBuildInput;
  context: WorkPackGenerationContractContext;
  boundary: string;
}) {
  const expectedInputHash =
    context.snapshot.currentSourceIdentities.selectedScenarioSource
      .selectedScenarioInputHash;
  const actualInputHash = buildSelectedScenarioInputHash(input);
  if (
    expectedInputHash === null ||
    actualInputHash !== expectedInputHash
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
      message:
        `Scenario generation input does not match the immutable snapshot at ${boundary}.`,
      source: boundary,
      details: [
        `expected=${expectedInputHash ?? "<missing>"}`,
        `actual=${actualInputHash}`,
      ],
    });
  }
}

export async function prepareReadyScenarioPackage(
  jobAnalysisId: string,
  options: {
    preservePublicationStatus?: boolean;
    publishPackage?: boolean;
  } = {}
): Promise<ReadyScenarioPackage> {
  const existing = await findScenarioPackageRow(jobAnalysisId);
  if (existing) {
    if (!options.publishPackage) {
      throw new Error("Scenario package is already prepared and locked");
    }
    let current = existing;
    if (!existing.scenarioDataPackJson && existing.status !== "PUBLISHED") {
      throw new GenerationContractIdentityError({
        code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
        message:
          "Legacy package enrichment is disabled until it is routed through immutable snapshot staging.",
        source: "prepareReadyScenarioPackage.existing_missing_work_pack",
      });
    }
    await assertScenarioPackagePublicationGenerationLineage(existing);
    assertScenarioPackagePublishable(current);
    if (existing.status !== "PUBLISHED") {
      const published = await prisma.scenarioPackage.update({
        where: { jobAnalysisId },
        data: {
          status: "PUBLISHED",
          publishedAt: existing.publishedAt ?? new Date(),
        },
      });
      return mapScenarioPackage(published);
    }
    if (!options.preservePublicationStatus && current.status !== "PUBLISHED") {
      await prisma.jobAnalysis.update({
        where: { id: jobAnalysisId },
        data: { publicationStatus: "READY_TO_PUBLISH" },
      });
    }
    return mapScenarioPackage(current);
  }

  const selected = await prisma.scenarioSuggestion.findFirst({
    where: { jobAnalysisId, isSelected: true },
    select: { id: true },
  });

  if (!selected) {
    throw new Error("Selected scenario suggestion not found");
  }

  return prepareReadyScenarioPackageForSuggestion(selected.id, {
    preservePublicationStatus: options.preservePublicationStatus,
    publishPackage: options.publishPackage,
  });
}

export async function assertScenarioPackagePublicationGenerationLineage(
  row: ScenarioPackageRow,
  client: ScenarioPackagePublicationClient = prisma
): Promise<"LEGACY_PRE_SNAPSHOT" | "SNAPSHOT_BOUND"> {
  const lineage = {
    generationContractVersion: row.generationContractVersion,
    generationContractSemanticHash:
      row.generationContractSemanticHash,
    generationContractSnapshotHash:
      row.generationContractSnapshotHash,
    generationExecutionIdentityHash:
      row.generationExecutionIdentityHash,
    workPackAttemptId: row.workPackAttemptId,
  };
  const presentCount = Object.values(lineage).filter(
    (value) => value !== null
  ).length;
  if (row.generationLineageMode === "LEGACY_PRE_SNAPSHOT") {
    if (presentCount !== 0) {
      throw new GenerationContractIdentityError({
        code: "GENERATION_CONTRACT_LINEAGE_MODE_INVALID",
        message:
          "Historical ScenarioPackage lineage must remain explicitly unbound.",
        source: `ScenarioPackage:${row.id}`,
      });
    }
    if (row.status !== "PUBLISHED" || row.publishedAt === null) {
      throw new GenerationContractIdentityError({
        code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
        message:
          "An unpublished historical ScenarioPackage cannot be newly published after the snapshot cutover.",
        source: `ScenarioPackage:${row.id}`,
      });
    }
    return "LEGACY_PRE_SNAPSHOT";
  }
  if (row.generationLineageMode !== "SNAPSHOT_BOUND") {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_LINEAGE_MODE_INVALID",
      message: "ScenarioPackage has an invalid generation-lineage mode.",
      source: `ScenarioPackage:${row.id}`,
    });
  }
  if (presentCount !== Object.keys(lineage).length) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_LINEAGE_MODE_INVALID",
      message:
        "ScenarioPackage has incomplete generation-contract publication lineage.",
      source: `ScenarioPackage:${row.id}`,
    });
  }

  const snapshotHash = lineage.generationContractSnapshotHash as string;
  const recovered = await loadImmutableGenerationContractSnapshot({
    snapshotHash,
    client,
  });
  const durableJob = await client.jobAnalysis.findUnique({
    where: { id: row.jobAnalysisId },
    select: { id: true, companyProfileId: true },
  });
  if (!durableJob) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH",
      message:
        "ScenarioPackage publication job owner could not be recovered.",
      source: `ScenarioPackage:${row.id}`,
    });
  }
  assertGenerationContractSnapshotOwnerBinding({
    snapshot: recovered.snapshot,
    expected: {
      jobAnalysisId: row.jobAnalysisId,
      companyProfileId: durableJob.companyProfileId,
      selectedScenarioId: row.sourceScenarioSuggestionId,
    },
    source: `ScenarioPackage:${row.id}`,
  });
  if (
    recovered.snapshot.contractIdentity.version !==
      lineage.generationContractVersion ||
    recovered.snapshot.contractIdentity.semanticHash !==
      lineage.generationContractSemanticHash
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
      message:
        "ScenarioPackage publication lineage does not match its immutable snapshot.",
      source: `ScenarioPackage:${row.id}`,
    });
  }

  const staging = await client.scenarioPackageStaging.findFirst({
    where: {
      committedScenarioPackageId: row.id,
      status: "COMMITTED",
    },
  });
  if (!staging) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "Snapshot-bound ScenarioPackage publication requires its committed staging lineage.",
      source: `ScenarioPackage:${row.id}`,
    });
  }
  if (
    staging.generationLineageMode !== "SNAPSHOT_BOUND" ||
    staging.jobAnalysisId !== row.jobAnalysisId
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_PACKAGE_STAGING_LINEAGE_MISMATCH",
      message:
        "ScenarioPackage and committed staging durable owners do not match.",
      source: `ScenarioPackage:${row.id}`,
    });
  }
  if (
    staging.scenarioSuggestionId !==
    row.sourceScenarioSuggestionId
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SELECTED_SCENARIO_MISMATCH",
      message:
        "ScenarioPackage and committed staging selected-scenario bindings do not match.",
      source: `ScenarioPackage:${row.id}`,
    });
  }
  if (
    staging.generationContractVersion !==
      lineage.generationContractVersion ||
    staging.generationContractSemanticHash !==
      lineage.generationContractSemanticHash ||
    staging.generationContractSnapshotHash !== snapshotHash
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_PACKAGE_STAGING_LINEAGE_MISMATCH",
      message:
        "ScenarioPackage and committed staging snapshot lineage do not match.",
      source: `ScenarioPackage:${row.id}`,
    });
  }
  if (
    staging.generationExecutionIdentityHash !==
    lineage.generationExecutionIdentityHash
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_EXECUTION_IDENTITY_MISMATCH",
      message:
        "ScenarioPackage and committed staging execution lineage do not match.",
      source: `ScenarioPackage:${row.id}`,
    });
  }
  if (staging.workPackAttemptId !== lineage.workPackAttemptId) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "ScenarioPackage and committed staging outer attempt lineage do not match.",
      source: `ScenarioPackage:${row.id}`,
    });
  }

  const parsedPrepared =
    parseCommittedScenarioPackagePreparedOutput(staging);
  if (!parsedPrepared.ok) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH",
      message:
        "Committed staging prepared payload failed publication integrity validation.",
      source: `ScenarioPackageStaging:${staging.id}`,
      details: parsedPrepared.reasons.map(
        (_reason, index) => `integrityIssue=${index + 1}`
      ),
    });
  }
  const prepared = parsedPrepared.prepared;
  const preparedContract = prepared.generationContract;
  if (
    !preparedContract ||
    preparedContract.workPackAttemptId !== row.workPackAttemptId ||
    preparedContract.executionIdentity.hash !==
      row.generationExecutionIdentityHash ||
    canonicalGenerationContractStringify(
      preparedContract.snapshot
    ) !==
      canonicalGenerationContractStringify(recovered.snapshot)
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH",
      message:
        "Committed staging prepared payload does not match the exact publication contract.",
      source: `ScenarioPackageStaging:${staging.id}`,
    });
  }
  assertGenerationContractSnapshotOwnerBinding({
    snapshot: preparedContract.snapshot,
    expected: {
      jobAnalysisId: row.jobAnalysisId,
      companyProfileId: durableJob.companyProfileId,
      selectedScenarioId: row.sourceScenarioSuggestionId,
    },
    source: `ScenarioPackageStaging:${staging.id}`,
  });
  assertScenarioPackagePreparedPublicationFields({
    row,
    prepared,
    stagingId: staging.id,
  });
  return "SNAPSHOT_BOUND";
}

export async function assertScenarioPackageSnapshotBoundForCandidateExposure(
  row: ScenarioPackageRow,
  client: ScenarioPackagePublicationClient = prisma
): Promise<"SNAPSHOT_BOUND"> {
  const mode = await assertScenarioPackagePublicationGenerationLineage(
    row,
    client
  );
  if (mode !== "SNAPSHOT_BOUND") {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "Candidate-facing ScenarioPackage exposure requires trusted snapshot-bound lineage.",
      source: `ScenarioPackage:${row.id}`,
    });
  }
  return mode;
}

function assertScenarioPackagePreparedPublicationFields({
  row,
  prepared,
  stagingId,
}: {
  row: ScenarioPackageRow;
  prepared: ScenarioPackagePreparedOutput;
  stagingId: string;
}) {
  const fields = prepared.packageFields;
  const expectedEvaluationJson = JSON.stringify({
    ...prepared.evaluatorPack,
    generationMetadata: prepared.generationMetadata,
  });
  const mismatches: string[] = [];
  const compare = (
    name: string,
    actual: unknown,
    expected: unknown
  ) => {
    if (actual !== expected) mismatches.push(name);
  };
  compare("jobAnalysisId", row.jobAnalysisId, fields.jobAnalysisId);
  compare(
    "sourceScenarioSuggestionId",
    row.sourceScenarioSuggestionId,
    fields.sourceScenarioSuggestionId
  );
  for (const name of [
    "title",
    "variant",
    "scenarioMode",
    "scenarioType",
    "difficulty",
    "estimatedDurationMinutes",
    "companyContext",
    "problemContext",
    "reportedProblemJson",
    "candidateTask",
    "answerFieldsJson",
    "measuredSkillAreasJson",
    "testedSkillsJson",
    "supportingSkillsJson",
    "expectedStrongSignalsJson",
    "weakSignalsJson",
    "followUpQuestionsJson",
    "rubricProfile",
    "companyExplanation",
    "seniorReviewCaseJson",
  ] as const) {
    compare(name, row[name], fields[name]);
  }
  compare(
    "candidatePreviewJson",
    row.candidatePreviewJson,
    JSON.stringify(fields.candidatePreview)
  );
  compare(
    "companyEvidenceJson",
    row.companyEvidenceJson,
    JSON.stringify(fields.companyEvidence)
  );
  compare(
    "scenarioDataPackJson",
    row.scenarioDataPackJson,
    JSON.stringify(prepared.publicPack)
  );
  compare(
    "scenarioDataPackEvaluationJson",
    row.scenarioDataPackEvaluationJson,
    expectedEvaluationJson
  );
  compare(
    "scenarioDataPackVersion",
    row.scenarioDataPackVersion,
    SCENARIO_DATA_PACK_VERSION
  );
  compare(
    "scenarioDataPackHash",
    row.scenarioDataPackHash,
    prepared.publicPack.packHash
  );
  compare(
    "scenarioDataPackSource",
    row.scenarioDataPackSource,
    prepared.generationMetadata.source
  );
  if (mismatches.length > 0) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH",
      message:
        "ScenarioPackage generated content does not match its committed prepared payload.",
      source: `ScenarioPackageStaging:${stagingId}`,
      details: mismatches.map((field) => `mismatchedField=${field}`),
    });
  }
}

export async function regenerateScenarioDataPackForPackage(
  packageId: string,
  options: {
    bypassCache?: boolean;
  } = {}
): Promise<{
  before: ReadyScenarioPackage;
  after: ReadyScenarioPackage;
}> {
  const existing = await prisma.scenarioPackage.findUnique({
    where: { id: packageId },
  });
  if (!existing) {
    throw new Error(`Scenario package not found: ${packageId}`);
  }
  void options;
  throw new GenerationContractIdentityError({
    code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
    message:
      "In-place Work-pack regeneration is disabled until revision staging owns immutable snapshot lineage.",
    source: "regenerateScenarioDataPackForPackage",
  });
}

function mapScenarioPackage(row: ScenarioPackageRow): ReadyScenarioPackage {
  const template = scenarioTemplateSnapshot(row);
  const scenarioDataPack = parseScenarioDataPack(row.scenarioDataPackJson);
  const assessmentDurationMinutes = resolveEffectiveAssessmentDuration({
    workPack: scenarioDataPack,
  }).durationMinutes;
  const generationMetadata = parseScenarioDataPackGenerationMetadata(
    row.scenarioDataPackEvaluationJson
  );
  return {
    id: row.id,
    jobAnalysisId: row.jobAnalysisId,
    sourceScenarioSuggestionId: row.sourceScenarioSuggestionId,
    status: row.status,
    scenarioMode: row.scenarioMode,
    title: row.title,
    variant: row.variant,
    scenarioType: row.scenarioType,
    difficulty: row.difficulty,
    estimatedDurationMinutes: row.estimatedDurationMinutes,
    assessmentDurationMinutes,
    companyContext: row.companyContext,
    problemContext: row.problemContext,
    reportedProblemJson: parseJsonArray(row.reportedProblemJson),
    candidateTask: row.candidateTask,
    answerFieldsJson: parseJsonArray(row.answerFieldsJson),
    measuredSkillAreasJson: parseJsonArray(row.measuredSkillAreasJson),
    testedSkillsJson: parseJsonArray(row.testedSkillsJson),
    supportingSkillsJson: parseJsonArray(row.supportingSkillsJson),
    expectedStrongSignalsJson: parseJsonArray(row.expectedStrongSignalsJson),
    weakSignalsJson: parseJsonArray(row.weakSignalsJson),
    followUpQuestionsJson: parseJsonArray(row.followUpQuestionsJson),
    rubricProfile: row.rubricProfile,
    templateId: template.templateId,
    templateVersion: template.templateVersion,
    evaluationConfigVersion: template.evaluationConfigVersion,
    selectionTagsJson: template.selectionTagsJson,
    templateNotes: template.templateNotes,
    companyExplanation: row.companyExplanation,
    seniorReviewCaseJson: row.seniorReviewCaseJson
      ? parseJsonObject<SeniorReviewCase>(row.seniorReviewCaseJson)
      : undefined,
    candidatePreviewJson: parseJsonObject(row.candidatePreviewJson),
    companyEvidenceJson: parseJsonObject(row.companyEvidenceJson),
    scenarioDataPack,
    scenarioDataPackVersion: row.scenarioDataPackVersion ?? undefined,
    scenarioDataPackHash: row.scenarioDataPackHash ?? undefined,
    scenarioDataPackSource: row.scenarioDataPackSource ?? undefined,
    scenarioDataPackGeneratedAt: row.scenarioDataPackGeneratedAt?.toISOString(),
    scenarioDataPackGenerationMetadata: generationMetadata,
    evaluationApproach:
      buildEvaluationApproachSnapshot(
        generationMetadata?.evaluationApproachId
      ),
    preparedAt: row.preparedAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

type SelectedScenarioSuggestionForDataPack = {
  id: string;
  jobAnalysisId: string;
  title: string;
  variant: string;
  scenarioMode: string;
  generationKey: string;
  scenarioType: string;
  difficulty: string;
  estimatedDurationMinutes: number;
  companyContext: string;
  problemContext: string;
  reportedProblemJson: string;
  candidateTask: string;
  answerFieldsJson: string;
  measuredSkillAreasJson: string;
  testedSkillsJson: string;
  supportingSkillsJson: string;
  expectedStrongSignalsJson: string;
  weakSignalsJson: string;
  followUpQuestionsJson: string;
  rubricProfile: string;
  companyExplanation: string;
  seniorReviewCaseJson: string | null;
  aiMetadataJson: string | null;
  jobAnalysis: {
    id: string;
    companyProfileId: string;
    roleFamily: string;
    jobTitle: string;
    seniority: string;
    sectorLabel?: string | null;
    approvedEvaluationPlanJson?: string | null;
    evaluationPlanInputHash?: string | null;
    scenarioBriefJson?: string | null;
    candidateTimeLimit?: string | null;
    companyProfile?: {
      sector: string;
    };
  };
};

type ScenarioDataPackSourceView = Readonly<{
  input: ScenarioDataPackBuildInput;
  durableMetadata: Readonly<Record<string, unknown>>;
  selectedScenarioArrays: {
    answerFields: string[];
    reportedProblems: string[];
    measuredSkillAreas: string[];
    testedSkills: string[];
    supportingSkills: string[];
  };
  metadataStatus: ReturnType<
    typeof parseSelectedScenarioGenerationMetadata
  >["descriptor"];
  currentApprovedEvaluationPlanHash: string | null;
  evaluationApproachResolution: ReturnType<
    typeof resolveEvaluationApproachWithProvenance
  >;
}>;

function parseGenerationSourceStringArray({
  value,
  source,
}: {
  value: string;
  source: string;
}) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch (error) {
    throw new GenerationContractIdentityError({
      code: "INVALID_GENERATION_SOURCE_METADATA",
      message: `${source} is not valid JSON for new package generation.`,
      source,
      cause: error,
    });
  }
  if (
    !Array.isArray(parsed) ||
    parsed.some((item) => typeof item !== "string")
  ) {
    throw new GenerationContractIdentityError({
      code: "INVALID_GENERATION_SOURCE_METADATA",
      message:
        `${source} must be a JSON array containing only strings for new package generation.`,
      source,
    });
  }
  return parsed;
}

function buildScenarioDataPackSourceView(
  selected: SelectedScenarioSuggestionForDataPack
): ScenarioDataPackSourceView {
  const parsedMetadata = parseSelectedScenarioGenerationMetadata(
    selected.aiMetadataJson
  );
  const durableMetadata = parsedMetadata.metadata ?? {};
  const currentApprovedEvaluationPlanHash =
    selected.jobAnalysis.approvedEvaluationPlanJson
      ? hashApprovedEvaluationPlanJson(
          selected.jobAnalysis.approvedEvaluationPlanJson
        )
      : null;
  const evaluationApproachResolution =
    resolveEvaluationApproachWithProvenance({
    durableSnapshot: durableMetadata.evaluationApproach,
    selectedScenarioApprovedEvaluationPlanHash:
      durableMetadata.approvedEvaluationPlanHash,
    currentApprovedEvaluationPlanJson:
      selected.jobAnalysis.approvedEvaluationPlanJson,
    currentApprovedEvaluationPlanHash,
    legacyApproachValues: [
      durableMetadata.evaluationApproachId,
      durableMetadata.approachId,
      durableMetadata.evaluationApproachLabel,
      selected.scenarioType,
    ],
  });
  const evaluationApproach = evaluationApproachResolution.snapshot;
  const selectedScenarioArrays = {
    answerFields: parseGenerationSourceStringArray({
      value: selected.answerFieldsJson,
      source: "ScenarioSuggestion.answerFieldsJson",
    }),
    reportedProblems: parseGenerationSourceStringArray({
      value: selected.reportedProblemJson,
      source: "ScenarioSuggestion.reportedProblemJson",
    }),
    measuredSkillAreas: parseGenerationSourceStringArray({
      value: selected.measuredSkillAreasJson,
      source: "ScenarioSuggestion.measuredSkillAreasJson",
    }),
    testedSkills: parseGenerationSourceStringArray({
      value: selected.testedSkillsJson,
      source: "ScenarioSuggestion.testedSkillsJson",
    }),
    supportingSkills: parseGenerationSourceStringArray({
      value: selected.supportingSkillsJson,
      source: "ScenarioSuggestion.supportingSkillsJson",
    }),
  };
  const input: ScenarioDataPackBuildInput = {
    jobAnalysisId: selected.jobAnalysisId,
    selectedScenarioId: selected.id,
    selectedScenarioTitle: selected.title,
    scenarioDifficulty:
      resolveCandidateEvidenceDifficultyFromScenarioVariant(selected.variant),
    assessmentDurationMinutes: selected.estimatedDurationMinutes,
    requiredQuestionCount: selectedScenarioArrays.answerFields.length,
    generationKey: selected.generationKey,
    roleFamily: selected.jobAnalysis.roleFamily,
    scenarioType: selected.scenarioType,
    jobTitle: selected.jobAnalysis.jobTitle,
    problemContext: selected.problemContext,
    candidateTask: selected.candidateTask,
    companyContext: selected.companyContext,
    reportedProblems: selectedScenarioArrays.reportedProblems,
    seniority: selected.jobAnalysis.seniority,
    measuredSkillAreas: selectedScenarioArrays.measuredSkillAreas,
    testedSkills: selectedScenarioArrays.testedSkills,
    supportingSkills: selectedScenarioArrays.supportingSkills,
    evaluationApproach,
    selectedScenarioSnapshot: {
      evaluationTaskClass:
        typeof durableMetadata.evaluationTaskClass === "string"
          ? durableMetadata.evaluationTaskClass
          : null,
      taskClass:
        typeof durableMetadata.taskClass === "string"
          ? durableMetadata.taskClass
          : null,
      evaluationApproach:
        evaluationApproachResolution.snapshot,
    },
    materialContract:
      materialContractForEvaluationApproach(evaluationApproach),
    selectedScenarioApprovedEvaluationPlanHash:
      typeof durableMetadata.approvedEvaluationPlanHash === "string"
        ? durableMetadata.approvedEvaluationPlanHash
        : null,
    approvedEvaluationPlanHash: currentApprovedEvaluationPlanHash,
    approvedJobContextHash: selected.jobAnalysis.scenarioBriefJson
      ? hashText(selected.jobAnalysis.scenarioBriefJson)
      : null,
    trustedEvaluatorSourceLedger: parseTrustedEvaluatorSourceLedger(
      durableMetadata.trustedEvaluatorSourceLedger
    ),
  };
  return Object.freeze({
    input: deepFreezeGenerationInput(input),
    durableMetadata,
    selectedScenarioArrays: Object.freeze(selectedScenarioArrays),
    metadataStatus: parsedMetadata.descriptor,
    currentApprovedEvaluationPlanHash,
    evaluationApproachResolution,
  });
}

function buildScenarioDataPackInput(
  selected: SelectedScenarioSuggestionForDataPack
): ScenarioDataPackBuildInput {
  return buildScenarioDataPackSourceView(selected).input;
}

function buildGenerationContractSnapshotForSelected({
  selected,
  sourceView,
  selectedScenarioInputHash,
}: {
  selected: SelectedScenarioSuggestionForDataPack;
  sourceView: ScenarioDataPackSourceView;
  selectedScenarioInputHash: string;
}): GenerationContractSnapshot {
  const input = sourceView.input;
  const roleClassification = resolveRoleCapabilityClassification({
    roleFamily: input.roleFamily,
    jobTitle: input.jobTitle,
    candidateTask: input.candidateTask,
    problemContext: input.problemContext,
    scenarioType: input.scenarioType,
    measuredSkillAreas: input.measuredSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
  });
  const taskClass = resolveAssessmentTaskClass({
    evaluationApproach: input.evaluationApproach,
    selectedScenarioSnapshot: input.selectedScenarioSnapshot,
    candidateTask: input.candidateTask,
    scenarioType: input.scenarioType,
    measuredSkillAreas: input.measuredSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
  });
  const approach = sourceView.evaluationApproachResolution;
  const materialContract = input.materialContract;

  return buildGenerationContractSnapshot({
    currentSourceIdentities: {
      jobAnalysisId: selected.jobAnalysisId,
      companyProfileId: selected.jobAnalysis.companyProfileId,
      approvedJobContextHash:
        input.approvedJobContextHash ?? null,
    },
    currentJobFacts: {
      jobTitle: selected.jobAnalysis.jobTitle,
      rawRoleFamily: selected.jobAnalysis.roleFamily,
      seniority: selected.jobAnalysis.seniority,
      sector:
        selected.jobAnalysis.sectorLabel ??
        selected.jobAnalysis.companyProfile?.sector ??
        null,
      companyContext: null,
    },
    approvedEvaluationPlanJson:
      selected.jobAnalysis.approvedEvaluationPlanJson ?? null,
    selectedScenarioFacts: {
      selectedScenarioId: selected.id,
      generationKey: selected.generationKey,
      selectedScenarioInputHash,
      aiMetadataJson: selected.aiMetadataJson,
      title: selected.title,
      variant: selected.variant,
      historicalEvaluationTaskClass:
        typeof sourceView.durableMetadata
          .evaluationTaskClass === "string"
          ? sourceView.durableMetadata.evaluationTaskClass
          : null,
      historicalTaskClass:
        typeof sourceView.durableMetadata.taskClass === "string"
          ? sourceView.durableMetadata.taskClass
          : null,
      scenarioType: selected.scenarioType,
      problemContext: selected.problemContext,
      candidateTask: selected.candidateTask,
      companyContext: selected.companyContext,
      reportedProblems: sourceView.selectedScenarioArrays.reportedProblems,
      measuredSkillAreas: sourceView.selectedScenarioArrays.measuredSkillAreas,
      testedSkills: sourceView.selectedScenarioArrays.testedSkills,
      supportingSkills: sourceView.selectedScenarioArrays.supportingSkills,
      difficulty: selected.difficulty,
      estimatedDurationMinutes: selected.estimatedDurationMinutes,
      answerFields: sourceView.selectedScenarioArrays.answerFields,
      // Exact historical role/seniority were not persisted with existing
      // suggestions, so B1 records NOT_COMPARABLE instead of inferring them.
      historicalJobFacts: null,
    },
    trustedEvaluatorSourceLedger:
      input.trustedEvaluatorSourceLedger ?? [],
    policyBindings: {
      scenarioWorkPackVersion: SCENARIO_WORK_PACK_VERSION,
      scenarioWorkPackEvaluationVersion:
        SCENARIO_DATA_PACK_EVALUATION_VERSION,
      scenarioCaseSpecVersion: SCENARIO_CASE_SPEC_VERSION,
      evaluatorContractVersion: EVALUATOR_CONTRACT_VERSION,
      evaluationFrameworkVersion: EVALUATION_FRAMEWORK_VERSION,
      approvedEvaluationPlanSchemaVersion:
        APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
      evaluationApproachMaterialContractVersion:
        EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
      candidateEvidenceBudgetVersion:
        CANDIDATE_EVIDENCE_BUDGET_VERSION,
      candidateEvidenceRedundancyVersion:
        CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
      trustedEvaluatorSourceLedgerVersion:
        TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
      roleCapabilityTaxonomyVersion:
        ROLE_CAPABILITY_TAXONOMY_VERSION,
      assessmentWorkModeResolverVersion:
        ASSESSMENT_WORK_MODE_RESOLVER_VERSION,
      responseModeContractVersion: RESPONSE_MODE_CONTRACT_VERSION,
      metricContractVersion: METRIC_CONTRACT_VERSION,
      stagingPayloadVersion:
        SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
    },
    securityAndVisibilityBindings: {
      candidateArtifactPolicyVersion:
        CANDIDATE_ARTIFACT_POLICY_VERSION,
      candidateArtifactEvidenceContractVersion:
        CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
      candidateArtifactSemanticGateVersion:
        CANDIDATE_ARTIFACT_SEMANTIC_GATE_VERSION,
      logicalEvidenceIdentifierContractVersion:
        LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
      logicalEvidenceCanonicalizerVersion:
        WORK_PACK_LOGICAL_EVIDENCE_CANONICALIZER_VERSION,
      questionEvidenceClosureVersion:
        QUESTION_EVIDENCE_CLOSURE_VERSION,
      evaluatorIntegrityVersion: EVALUATOR_INTEGRITY_VERSION,
      repairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
      downloadEligibilityPolicyVersion:
        SCENARIO_PACKAGE_VISIBILITY_POLICY_VERSION,
    },
    deterministicDerivations: {
      evaluationApproach: approach.snapshot
        ? {
            status: "RESOLVED",
            resolverVersion: approach.resolverVersion,
            source: approach.source as Exclude<
              typeof approach.source,
              "UNRESOLVED"
            >,
            id: approach.snapshot.id,
            label: approach.snapshot.label,
            taskClass: approach.snapshot.taskClass,
            expectedMaterialKinds: [
              ...approach.snapshot.expectedMaterialKinds,
            ],
            materialContractVersion:
              approach.snapshot.materialContractVersion,
          }
        : {
            status: "UNRESOLVED",
            resolverVersion: EVALUATION_APPROACH_RESOLVER_VERSION,
            source: "UNRESOLVED",
            id: null,
            taskClass: null,
          },
      materialContract: materialContract
        ? {
            status: "RESOLVED",
            version: materialContract.version,
            approachId: materialContract.approachId,
            taskClass: materialContract.taskClass,
            requiredRawArtifactTypes: [
              ...materialContract.requiredRawArtifactTypes,
            ],
            minimumRequiredArtifactCount:
              materialContract.minimumRequiredArtifactCount,
            requiresRequiredQuestionReference:
              materialContract.requiresRequiredQuestionReference,
          }
        : {
            status: approach.snapshot
              ? "NOT_APPLICABLE"
              : "UNRESOLVED",
            version:
              EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
            approachId: approach.snapshot?.id ?? null,
          },
      canonicalRole: {
        status: "RESOLVED",
        resolverVersion: roleClassification.version,
        canonicalRoleFamilyId:
          roleClassification.primaryFamilyId,
        source: roleClassification.source,
      },
      taskClass: {
        status: "RESOLVED",
        resolverVersion: ASSESSMENT_WORK_MODE_RESOLVER_VERSION,
        taskClass: taskClass.taskClass,
        source: taskClass.source,
      },
      candidateEvidenceDifficulty:
        input.scenarioDifficulty
          ? {
              status: "RESOLVED",
              resolverVersion:
                CANDIDATE_EVIDENCE_BUDGET_VERSION,
              source: "SELECTED_SCENARIO_VARIANT",
              value: input.scenarioDifficulty,
            }
          : {
              status: "UNRESOLVED",
              resolverVersion:
                CANDIDATE_EVIDENCE_BUDGET_VERSION,
              source: "SELECTED_SCENARIO_VARIANT",
              value: null,
            },
    },
  });
}

function deepFreezeGenerationInput<T>(value: T): T {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) {
    return value;
  }
  for (const item of Object.values(value as Record<string, unknown>)) {
    deepFreezeGenerationInput(item);
  }
  return Object.freeze(value);
}

function parseTrustedEvaluatorSourceLedger(
  value: unknown
): TrustedEvaluatorSourceLedger {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const record = entry as Record<string, unknown>;
    const sourceType = record.sourceType;
    if (
      typeof record.id !== "string" ||
      !record.id.trim() ||
      typeof record.sourcePath !== "string" ||
      !record.sourcePath.trim() ||
      typeof record.statement !== "string" ||
      !record.statement.trim() ||
      (sourceType !== "company_provided" &&
        sourceType !== "manual_override" &&
        sourceType !== "deterministic_default")
    ) {
      return [];
    }
    return [
      {
        id: record.id.trim(),
        sourceType,
        sourcePath: record.sourcePath.trim(),
        statement: record.statement.trim(),
      },
    ];
  });
}

function resolveScenarioPackagePersistenceDuration(
  selected: SelectedScenarioSuggestionForDataPack,
  dataPackBuild: GeneratedScenarioDataPackResult | null
) {
  let approvedEvaluationPlanDurationMinutes: number | null = null;
  if (selected.jobAnalysis.approvedEvaluationPlanJson) {
    try {
      approvedEvaluationPlanDurationMinutes =
        parseApprovedEvaluationPlan(
          JSON.parse(selected.jobAnalysis.approvedEvaluationPlanJson)
        )?.durationMinutes ?? null;
    } catch {
      approvedEvaluationPlanDurationMinutes = null;
    }
  }
  const resolution = resolveEffectiveAssessmentDuration({
    workPack: dataPackBuild?.publicPack,
    approvedEvaluationPlanDurationMinutes,
    candidateTimeLimitMinutes: parseAssessmentDurationMinutes(
      selected.jobAnalysis.candidateTimeLimit
    ),
  });
  if (resolution.durationMinutes === null) {
    throw new ScenarioDataPackValidationError([
      "Scenario package has no valid final assessment duration.",
    ]);
  }
  return resolution.durationMinutes;
}

function buildScenarioPackagePreparedFields({
  selected,
  selectedScenarioInputHash,
}: {
  selected: SelectedScenarioSuggestionForDataPack;
  selectedScenarioInputHash: string;
}): ScenarioPackagePreparedFields {
  const candidatePreview = {
    ...scenarioTemplateSnapshot(selected),
    scenarioContext: selected.companyContext,
    problemContext: selected.problemContext,
    reportedProblems: parseJsonArray(selected.reportedProblemJson),
    candidateTask: selected.candidateTask,
    answerFields: parseJsonArray(selected.answerFieldsJson),
    followUpQuestions: parseJsonArray(selected.followUpQuestionsJson),
    scenarioMode: selected.scenarioMode,
    seniorReviewCase: parseJsonObject<SeniorReviewCase>(
      selected.seniorReviewCaseJson ?? "{}"
    ),
  };
  const companyEvidence = {
    ...scenarioTemplateSnapshot(selected),
    measuredSkillAreas: parseJsonArray(selected.measuredSkillAreasJson),
    testedSkills: parseJsonArray(selected.testedSkillsJson),
    supportingSkills: parseJsonArray(selected.supportingSkillsJson),
    expectedStrongSignals: parseJsonArray(selected.expectedStrongSignalsJson),
    weakSignals: parseJsonArray(selected.weakSignalsJson),
  };
  return {
    jobAnalysisId: selected.jobAnalysisId,
    sourceScenarioSuggestionId: selected.id,
    selectedScenarioGenerationKey: selected.generationKey,
    selectedScenarioInputHash,
    title: selected.title,
    variant: selected.variant,
    scenarioMode: selected.scenarioMode,
    scenarioType: selected.scenarioType,
    difficulty: selected.difficulty,
    estimatedDurationMinutes: selected.estimatedDurationMinutes,
    companyContext: selected.companyContext,
    problemContext: selected.problemContext,
    reportedProblemJson: selected.reportedProblemJson,
    candidateTask: selected.candidateTask,
    answerFieldsJson: selected.answerFieldsJson,
    measuredSkillAreasJson: selected.measuredSkillAreasJson,
    testedSkillsJson: selected.testedSkillsJson,
    supportingSkillsJson: selected.supportingSkillsJson,
    expectedStrongSignalsJson: selected.expectedStrongSignalsJson,
    weakSignalsJson: selected.weakSignalsJson,
    followUpQuestionsJson: selected.followUpQuestionsJson,
    rubricProfile: selected.rubricProfile,
    companyExplanation: selected.companyExplanation,
    seniorReviewCaseJson: selected.seniorReviewCaseJson,
    candidatePreview,
    companyEvidence,
  };
}

async function maybeBuildScenarioDataPack(
  selected: SelectedScenarioSuggestionForDataPack,
  options: {
    bypassCache?: boolean;
    input: ScenarioDataPackBuildInput;
    generationContractContext: WorkPackGenerationContractContext;
    env?: Partial<NodeJS.ProcessEnv>;
  }
) {
  const { input, generationContractContext } = options;
  if (
    !requiresScenarioDataPack({
      roleFamily: selected.jobAnalysis.roleFamily,
      scenarioType: selected.scenarioType,
      measuredSkillAreas: input.measuredSkillAreas,
      testedSkills: input.testedSkills,
      supportingSkills: input.supportingSkills,
    })
  ) {
    return null;
  }
  return generateScenarioDataPackWithRetry({
    input,
    env: options.env,
    bypassCache: options.bypassCache,
    allowDeterministicFallback: false,
    generationContractContext,
  });
}

async function buildValidScenarioDataPackOrThrow(
  selected: SelectedScenarioSuggestionForDataPack,
  options: {
    bypassCache?: boolean;
    input: ScenarioDataPackBuildInput;
    generationContractContext: WorkPackGenerationContractContext;
    env?: Partial<NodeJS.ProcessEnv>;
  }
) {
  const firstBuild = await maybeBuildScenarioDataPack(selected, options);
  if (!firstBuild) return firstBuild;
  assertGeneratedScenarioDataPackIsPublishable(firstBuild);
  if (firstBuild.validation.ok) return firstBuild;

  const firstReasons = firstBuild.validation.errors;
  throw new ScenarioDataPackValidationError(firstReasons);
}

async function loadValidatedScenarioPackageStaging({
  row,
  identity,
  persistenceAttemptId,
  client = prisma,
}: {
  row: ScenarioPackageStagingRow;
  identity: ScenarioPackageStagingIdentity;
  persistenceAttemptId: string;
  client?: PrismaClient;
}): Promise<ScenarioPackagePreparedOutput> {
  if (row.status !== "VALIDATED") {
    throw new ScenarioPackageStagingError({
      code:
        row.status === "INVALIDATED"
          ? "SCENARIO_PACKAGE_STAGING_INVALID"
          : "SCENARIO_PACKAGE_STAGING_CONFLICT",
      message: `Scenario package staging is not reusable in status ${row.status}.`,
      stagingId: row.id,
      stagingKey: row.stagingKey,
      packHash: row.packHash,
    });
  }
  const parsed = parseScenarioPackagePreparedOutput({
    row,
    expectedIdentity: identity,
  });
  if (parsed.ok) return parsed.prepared;

  const integrityError = new ScenarioPackageStagingError({
    code: "SCENARIO_PACKAGE_STAGING_INVALID",
    message: "Durable scenario package staging failed integrity validation.",
    stagingId: row.id,
    stagingKey: row.stagingKey,
    packHash: row.packHash,
    reasons: parsed.reasons,
  });
  await invalidateScenarioPackageStaging({ stagingId: row.id, client });
  await recordScenarioPackageStagingDebugEvent({
    workPackAttemptId: row.workPackAttemptId ?? undefined,
    generationContractVersion:
      row.generationContractVersion ?? undefined,
    generationContractSemanticHash:
      row.generationContractSemanticHash ?? undefined,
    generationContractSnapshotHash:
      row.generationContractSnapshotHash ?? undefined,
    generationExecutionIdentityHash:
      row.generationExecutionIdentityHash ?? undefined,
    stage: "scenario_package_staging_invalidated",
    jobAnalysisId: row.jobAnalysisId,
    scenarioSuggestionId: row.scenarioSuggestionId,
    generationKey: row.selectedScenarioGenerationKey,
    stagingId: row.id,
    stagingKey: row.stagingKey,
    caseHash: row.caseHash,
    packHash: row.packHash,
    originGenerationEventId: row.originGenerationEventId ?? undefined,
    payloadVersion: row.stagingPayloadVersion,
    durationMs: 0,
    reusedGeneratedOutput: true,
    persistenceAttemptId,
    error: integrityError,
  });
  throw integrityError;
}

function isScenarioPackageCompatibleWithStaging(
  scenarioPackage: ScenarioPackageRow,
  staging: ScenarioPackageStagingRow
) {
  const publicPack = parseScenarioDataPack(scenarioPackage.scenarioDataPackJson);
  return (
    scenarioPackage.generationLineageMode === "SNAPSHOT_BOUND" &&
    staging.generationLineageMode === "SNAPSHOT_BOUND" &&
    staging.status === "COMMITTED" &&
    staging.committedScenarioPackageId === scenarioPackage.id &&
    staging.jobAnalysisId === scenarioPackage.jobAnalysisId &&
    staging.scenarioSuggestionId ===
      scenarioPackage.sourceScenarioSuggestionId &&
    staging.generationContractVersion ===
      scenarioPackage.generationContractVersion &&
    staging.generationContractSemanticHash ===
      scenarioPackage.generationContractSemanticHash &&
    staging.generationContractSnapshotHash ===
      scenarioPackage.generationContractSnapshotHash &&
    staging.generationExecutionIdentityHash ===
      scenarioPackage.generationExecutionIdentityHash &&
    staging.workPackAttemptId === scenarioPackage.workPackAttemptId &&
    staging.packHash === scenarioPackage.scenarioDataPackHash &&
    publicPack?.caseId === staging.caseId &&
    publicPack.caseHash === staging.caseHash &&
    publicPack.packHash === staging.packHash
  );
}

async function ensureScenarioDataPackForExistingPackage(
  existing: ScenarioPackageRow
): Promise<ScenarioPackageRow> {
  throw new GenerationContractIdentityError({
    code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
    message:
      "Legacy package enrichment cannot generate without immutable snapshot staging.",
    source: `ensureScenarioDataPackForExistingPackage:${existing.id}`,
  });
}

function withScenarioDataPackGenerationMetadata(
  dataPackBuild: GeneratedScenarioDataPackResult
) {
  return {
    ...dataPackBuild.evaluatorPack,
    generationMetadata: dataPackBuild.generationMetadata,
  };
}

function scenarioPackageFailureStageForTransaction(
  transactionStage: string
):
  | "scenario_package_db_persist_failed"
  | "scenario_package_create_failed"
  | "scenario_package_job_analysis_update_failed" {
  if (transactionStage === "scenario_package_create") {
    return "scenario_package_create_failed";
  }
  if (transactionStage === "scenario_package_job_analysis_update") {
    return "scenario_package_job_analysis_update_failed";
  }
  return "scenario_package_db_persist_failed";
}

function buildScenarioPackageTransactionError({
  error,
  transactionStage,
  dataPackBuild,
  stagingRow,
  persistenceAttemptId,
}: {
  error: unknown;
  transactionStage: string;
  dataPackBuild: GeneratedScenarioDataPackResult | null;
  stagingRow?: ScenarioPackageStagingRow;
  persistenceAttemptId?: string;
}) {
  const selectionCommitStages = new Set([
    "scenario_suggestion_clear_previous_selection",
    "scenario_suggestion_mark_selected",
    "scenario_package_job_analysis_update",
  ]);
  const phase: ScenarioPackageTransactionFailurePhase =
    selectionCommitStages.has(transactionStage)
      ? "selection_commit"
      : "persistence";
  const code: ScenarioPackageTransactionFailureCode =
    phase === "selection_commit"
      ? "SCENARIO_SELECTION_COMMIT_FAILED"
      : "SCENARIO_PACKAGE_PERSISTENCE_FAILED";
  return new ScenarioPackageTransactionError({
    code,
    phase,
    transactionStage,
    cause: error,
    workPackBuilt: Boolean(dataPackBuild),
    finalCandidatePackageBuilt: Boolean(dataPackBuild?.publicPack),
    validationPassed: dataPackBuild?.validation.ok ?? false,
    stagingId: stagingRow?.id,
    stagingKey: stagingRow?.stagingKey,
    packHash: stagingRow?.packHash,
    persistenceAttemptId,
    preparedOutputDurable: Boolean(stagingRow),
  });
}

function assertGeneratedScenarioDataPackIsPublishable(
  dataPackBuild: GeneratedScenarioDataPackResult
) {
  if (dataPackBuild.generationMetadata.source !== "DETERMINISTIC_FALLBACK") {
    return;
  }
  throw new ScenarioWorkPackGenerationFailedError({
    reasons: [
      dataPackBuild.generationMetadata.fallbackReason ??
        "Deterministic fallback cannot be published.",
    ],
    attempts: dataPackBuild.generationMetadata.generationAttempts ?? 1,
    elapsedMs: dataPackBuild.generationMetadata.elapsedMs ?? 0,
    retryable: true,
  });
}

function assertScenarioPackagePublishable(row: ScenarioPackageRow) {
  const blockReason = getScenarioPackageVisibilityBlockReason({
    scenarioDataPackSource: row.scenarioDataPackSource,
    scenarioDataPackGenerationMetadata: parseScenarioDataPackGenerationMetadata(
      row.scenarioDataPackEvaluationJson
    ),
  });
  if (!blockReason) return;
  throw new ScenarioWorkPackGenerationFailedError({
    reasons: [`Existing scenario package is not candidate-visible: ${blockReason}`],
    attempts: 0,
    elapsedMs: 0,
    retryable: true,
  });
}

function parseScenarioDataPackGenerationMetadata(
  value: string | null
): WorkPackGenerationMetadata | undefined {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    const metadata = parsed.generationMetadata;
    if (!metadata || typeof metadata !== "object") return undefined;
    const record = metadata as WorkPackGenerationMetadata;
    if (
      record.source !== "AI_GENERATED" &&
      record.source !== "DETERMINISTIC_FALLBACK"
    ) {
      return undefined;
    }
    return record;
  } catch {
    return undefined;
  }
}

function scenarioTemplateSnapshot(row: {
  scenarioMode?: string;
  rubricProfile?: string;
}) {
  const metadata = getScenarioEngineV2Metadata({
    scenarioMode: row.scenarioMode,
    rubricProfile: row.rubricProfile,
  });
  return {
    templateId: metadata?.templateId,
    templateVersion: metadata?.templateVersion,
    evaluationConfigVersion: metadata?.evaluationConfigVersion,
    selectionTagsJson: metadata?.selectionTags ?? [],
    templateNotes: metadata?.internalDescription,
  };
}

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return String(hash >>> 0);
}

function parseJsonObject<T = Record<string, unknown>>(value: string): T {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as T)
      : ({} as T);
  } catch {
    return {} as T;
  }
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}
