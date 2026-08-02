import { z } from "zod";
import { sha256Json } from "@/lib/ai-call-cache";
import {
  ARTIFACT_PLANNER_VERSION,
  SCENARIO_WORK_PACK_EVALUATION_VERSION,
  scenarioCaseSpecSchema,
  scenarioDataPackEvaluationSchema,
  scenarioDataPackSchema,
  validateScenarioDataPack,
} from "@/lib/scenario-work-pack";
import type {
  GeneratedScenarioDataPackResult,
  WorkPackGenerationMetadata,
} from "@/lib/scenario-work-pack-ai";
import {
  EVALUATION_APPROACH_TASK_CLASSES,
  parseEvaluationApproachMaterialContract,
  parseEvaluationApproachSnapshot,
  type EvaluationApproachTaskClass,
} from "@/lib/evaluation-approach-material-contract";
import {
  buildTrustedEvaluatorSourceLedgerIdentity,
  type TrustedEvaluatorSourceLedger,
} from "@/lib/evaluator-provenance";
import {
  CANDIDATE_EVIDENCE_ABSOLUTE_MAX,
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  CANDIDATE_EVIDENCE_BUDGET_PROFILE_IDS,
  resolveCandidateEvidenceBudget,
  type CandidateEvidenceBudgetProfile,
  type CandidateEvidenceBudgetProfileId,
} from "@/lib/candidate-evidence-budget";
import {
  CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
  buildAndValidateCandidateEvidencePlan,
  type CandidateEvidenceArtifactContribution,
  type CandidateEvidencePlanIssue,
} from "@/lib/candidate-evidence-plan";
import { CANDIDATE_ARTIFACT_POLICY_VERSION } from "@/lib/candidate-artifact-policy";
import { CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION } from "@/lib/candidate-artifact-content-contract";
import {
  LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
  classifyLogicalEvidenceIdentifier,
} from "@/lib/logical-evidence-identifier-contract";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "@/lib/work-pack-repair-patch";
import {
  buildCandidateEvidenceIndex,
  validateEvaluatorEvidenceContract,
} from "@/lib/evaluator-integrity";
import { QUESTION_EVIDENCE_CLOSURE_VERSION } from "@/lib/question-evidence-closure";
import {
  assertGenerationContractBoundaryBinding,
  buildGenerationContractExecutionBinding,
  generationContractExecutionBindingSchema,
  generationContractSnapshotSchema,
  generationExecutionIdentitySchema,
  parseGenerationContractExecutionBinding,
  parseGenerationExecutionIdentity,
  verifyGenerationContractSnapshot,
  type GenerationContractExecutionBinding,
  type GenerationContractSnapshot,
  type GenerationExecutionIdentity,
} from "@/lib/generation-contract-snapshot";

export const SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION =
  "scenario-package-prepared-output-v3" as const;

export const SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION =
  "scenario-package-generation-flight-v3" as const;

export const SCENARIO_PACKAGE_STAGING_STATUSES = [
  "VALIDATED",
  "COMMITTING",
  "COMMITTED",
  "INVALIDATED",
] as const;

export type ScenarioPackageStagingStatus =
  (typeof SCENARIO_PACKAGE_STAGING_STATUSES)[number];

export type ScenarioPackageStagingIdentityInput = {
  jobAnalysisId: string;
  selectedScenarioId: string;
  selectedScenarioGenerationKey: string;
  selectedScenarioInputHash: string;
  approvedJobContextHash: string | null;
  approvedEvaluationPlanHash: string | null;
  evaluationApproachId?: string | null;
  materialContractVersion?: string | null;
  promptVersion: string;
  schemaVersion: string;
  compilerVersion: string;
  plannerVersion: string;
  evaluatorVersion?: string;
  trustedSourceLedgerIdentity?: string;
  evidenceBudgetVersion?: string;
  evidenceRedundancyVersion?: string;
  evidenceBudgetProfileId?: CandidateEvidenceBudgetProfileId | null;
  candidateArtifactPolicyVersion?: string;
  candidateArtifactEvidenceContractVersion?: string;
  logicalEvidenceIdentifierContractVersion?: string;
  workPackRepairPatchVersion?: string;
  questionEvidenceClosureVersion?: string;
  generationContractSnapshotHash?: string | null;
  generationExecutionIdentityHash?: string | null;
  stagingPayloadVersion?: string;
};

export type ScenarioPackageStagingIdentity = Omit<
  Required<ScenarioPackageStagingIdentityInput>,
  | "stagingPayloadVersion"
  | "evaluationApproachId"
  | "materialContractVersion"
  | "evaluatorVersion"
  | "trustedSourceLedgerIdentity"
> & {
  stagingPayloadVersion: string;
  evaluationApproachId: string | null;
  materialContractVersion: string | null;
  generationContractSnapshotHash: string | null;
  generationExecutionIdentityHash: string | null;
  stagingKey: string;
};

export type ScenarioPackageGenerationFlightIdentity = {
  version: string;
  inputFingerprint: string;
  flightKey: string;
  stagingKey: string;
};

export type ScenarioPackagePreparedFields = {
  jobAnalysisId: string;
  sourceScenarioSuggestionId: string;
  selectedScenarioGenerationKey: string;
  selectedScenarioInputHash: string;
  title: string;
  variant: string;
  scenarioMode: string;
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
  candidatePreview: Record<string, unknown>;
  companyEvidence: Record<string, unknown>;
};

const stagingIdentitySchema = z.object({
  stagingKey: z.string().trim().min(16),
  stagingPayloadVersion: z.literal(SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION),
  jobAnalysisId: z.string().trim().min(1),
  selectedScenarioId: z.string().trim().min(1),
  selectedScenarioGenerationKey: z.string().trim().min(1),
  selectedScenarioInputHash: z.string().trim().min(16),
  approvedJobContextHash: z.string().trim().nullable(),
  approvedEvaluationPlanHash: z.string().trim().nullable(),
  evaluationApproachId: z.string().trim().nullable(),
  materialContractVersion: z.string().trim().nullable(),
  promptVersion: z.string().trim().min(1),
  schemaVersion: z.string().trim().min(1),
  compilerVersion: z.string().trim().min(1),
  plannerVersion: z.string().trim().min(1),
  evidenceBudgetVersion: z.string().trim().min(1),
  evidenceRedundancyVersion: z.string().trim().min(1),
  evidenceBudgetProfileId: z
    .enum(CANDIDATE_EVIDENCE_BUDGET_PROFILE_IDS)
    .nullable(),
  candidateArtifactPolicyVersion: z.string().trim().min(1),
  candidateArtifactEvidenceContractVersion: z.string().trim().min(1),
  logicalEvidenceIdentifierContractVersion: z.string().trim().min(1),
  workPackRepairPatchVersion: z.string().trim().min(1),
  questionEvidenceClosureVersion: z.string().trim().min(1),
  generationContractSnapshotHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),
  generationExecutionIdentityHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),
});

const preparedFieldsSchema = z.object({
  jobAnalysisId: z.string().trim().min(1),
  sourceScenarioSuggestionId: z.string().trim().min(1),
  selectedScenarioGenerationKey: z.string().trim().min(1),
  selectedScenarioInputHash: z.string().trim().min(16),
  title: z.string().trim().min(1),
  variant: z.string().trim().min(1),
  scenarioMode: z.string().trim().min(1),
  scenarioType: z.string().trim().min(1),
  difficulty: z.string().trim().min(1),
  estimatedDurationMinutes: z.number().int().positive(),
  companyContext: z.string(),
  problemContext: z.string().trim().min(1),
  reportedProblemJson: z.string(),
  candidateTask: z.string().trim().min(1),
  answerFieldsJson: z.string(),
  measuredSkillAreasJson: z.string(),
  testedSkillsJson: z.string(),
  supportingSkillsJson: z.string(),
  expectedStrongSignalsJson: z.string(),
  weakSignalsJson: z.string(),
  followUpQuestionsJson: z.string(),
  rubricProfile: z.string().trim().min(1),
  companyExplanation: z.string(),
  seniorReviewCaseJson: z.string().nullable(),
  candidatePreview: z.record(z.string(), z.unknown()),
  companyEvidence: z.record(z.string(), z.unknown()),
});

const generationMetadataSchema = z
  .object({
    source: z.literal("AI_GENERATED"),
    model: z.string().trim().min(1),
    promptVersion: z.string().trim().min(1),
    schemaVersion: z.string().trim().min(1),
    artifactGeneratorVersion: z.string().trim().min(1),
    validatorVersion: z.string().trim().min(1),
    cacheStatus: z.enum(["hit", "miss", "bypass", "not_used"]),
    repairCount: z.number().int().nonnegative(),
    candidateArtifactPolicyVersion: z.string().trim().min(1),
    candidateArtifactEvidenceContractVersion: z.string().trim().min(1),
    logicalEvidenceIdentifierContractVersion: z.string().trim().min(1),
    workPackRepairPatchVersion: z.string().trim().min(1),
    questionEvidenceClosureVersion: z.string().trim().min(1),
    validationReport: z.object({
      ok: z.literal(true),
      errors: z.array(z.string()),
      warnings: z.array(z.string()),
    }),
    debugEventIds: z.array(z.string().trim().min(1)).optional(),
    generationEventId: z.string().trim().min(1).optional(),
  })
  .passthrough();

const candidateEvidenceBudgetProfileSchema = z
  .object({
    version: z.literal(CANDIDATE_EVIDENCE_BUDGET_VERSION),
    profileId: z.enum(CANDIDATE_EVIDENCE_BUDGET_PROFILE_IDS),
    minimumCoreArtifacts: z.number().int().min(1).max(CANDIDATE_EVIDENCE_ABSOLUTE_MAX),
    targetCoreArtifacts: z.number().int().min(1).max(CANDIDATE_EVIDENCE_ABSOLUTE_MAX),
    maximumCoreArtifacts: z.number().int().min(1).max(CANDIDATE_EVIDENCE_ABSOLUTE_MAX),
    maximumSupportingArtifacts: z.number().int().min(0).max(CANDIDATE_EVIDENCE_ABSOLUTE_MAX),
    maximumCandidateVisibleArtifacts: z
      .number()
      .int()
      .min(1)
      .max(CANDIDATE_EVIDENCE_ABSOLUTE_MAX),
    requiredEvidenceModalities: z.array(z.string().trim().min(1)),
    rationaleCodes: z.array(z.string().trim().min(1)),
  })
  .superRefine((profile, context) => {
    if (
      profile.minimumCoreArtifacts > profile.targetCoreArtifacts ||
      profile.targetCoreArtifacts > profile.maximumCoreArtifacts ||
      profile.maximumCoreArtifacts > profile.maximumCandidateVisibleArtifacts ||
      profile.maximumSupportingArtifacts >
        profile.maximumCandidateVisibleArtifacts
    ) {
      context.addIssue({
        code: "custom",
        message: "Candidate evidence budget limits are internally inconsistent.",
      });
    }
    const canonicalModalities = [
      ...new Set(profile.requiredEvidenceModalities),
    ].sort();
    if (
      !sameStringArray(
        profile.requiredEvidenceModalities,
        canonicalModalities
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["requiredEvidenceModalities"],
        message:
          "Candidate evidence modalities must be unique and canonically ordered.",
      });
    }
  });

export const scenarioPackagePreparedOutputSchema = z.object({
  version: z.literal(SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION),
  identity: stagingIdentitySchema,
  generationContract: z
    .object({
      snapshot: generationContractSnapshotSchema,
      executionIdentity: generationExecutionIdentitySchema,
      binding: generationContractExecutionBindingSchema,
      workPackAttemptId: z.string().trim().min(1),
    })
    .strict()
    .nullable(),
  packageFields: preparedFieldsSchema,
  caseSpec: scenarioCaseSpecSchema,
  publicPack: scenarioDataPackSchema,
  evaluatorPack: scenarioDataPackEvaluationSchema,
  generationMetadata: generationMetadataSchema,
  originGenerationEventId: z.string().trim().min(1).nullable(),
  originDebugEventIds: z.array(z.string().trim().min(1)),
});

export type ScenarioPackagePreparedOutput = z.infer<
  typeof scenarioPackagePreparedOutputSchema
>;

export type ScenarioPackageStagingRowSnapshot = {
  id: string;
  stagingKey: string;
  stagingPayloadVersion: string;
  jobAnalysisId: string;
  scenarioSuggestionId: string;
  generationLineageMode?: string;
  selectedScenarioGenerationKey: string;
  selectedScenarioInputHash: string;
  approvedJobContextHash: string | null;
  approvedEvaluationPlanHash: string | null;
  promptVersion: string;
  schemaVersion: string;
  compilerVersion: string;
  generationContractVersion?: string | null;
  generationContractSemanticHash?: string | null;
  generationContractSnapshotHash?: string | null;
  generationExecutionIdentityHash?: string | null;
  workPackAttemptId?: string | null;
  status: string;
  caseId: string;
  caseHash: string;
  packHash: string;
  source: string;
  cacheStatus: string;
  preparedPackageJson: string;
  originGenerationEventId: string | null;
  originDebugEventIdsJson: string;
  committedScenarioPackageId: string | null;
};

export type ScenarioPackageStagingFailureCode =
  | "SCENARIO_PACKAGE_STAGING_FAILED"
  | "SCENARIO_PACKAGE_STAGING_INVALID"
  | "SCENARIO_PACKAGE_STAGING_CONFLICT";

export class ScenarioPackageStagingError extends Error {
  readonly phase = "persistence" as const;
  readonly code: ScenarioPackageStagingFailureCode;
  readonly stagingId?: string;
  readonly stagingKey?: string;
  readonly packHash?: string;
  readonly reasons: string[];

  constructor({
    code,
    message,
    stagingId,
    stagingKey,
    packHash,
    reasons = [],
    cause,
  }: {
    code: ScenarioPackageStagingFailureCode;
    message: string;
    stagingId?: string;
    stagingKey?: string;
    packHash?: string;
    reasons?: string[];
    cause?: unknown;
  }) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ScenarioPackageStagingError";
    this.code = code;
    this.stagingId = stagingId;
    this.stagingKey = stagingKey;
    this.packHash = packHash;
    this.reasons = reasons;
  }
}

export function isScenarioPackageStagingError(
  error: unknown
): error is ScenarioPackageStagingError {
  return error instanceof ScenarioPackageStagingError;
}

export function buildScenarioPackageStagingIdentity(
  input: ScenarioPackageStagingIdentityInput
): ScenarioPackageStagingIdentity {
  const stagingPayloadVersion =
    input.stagingPayloadVersion ?? SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION;
  const fingerprint = {
    jobAnalysisId: input.jobAnalysisId,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.selectedScenarioGenerationKey,
    selectedScenarioInputHash: input.selectedScenarioInputHash,
    approvedJobContextHash: input.approvedJobContextHash,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash,
    evaluationApproachId: input.evaluationApproachId ?? null,
    materialContractVersion: input.materialContractVersion ?? null,
    promptVersion: input.promptVersion,
    schemaVersion: input.schemaVersion,
    compilerVersion: input.compilerVersion,
    plannerVersion: input.plannerVersion,
    evaluatorVersion:
      input.evaluatorVersion ?? SCENARIO_WORK_PACK_EVALUATION_VERSION,
    trustedSourceLedgerIdentity:
      input.trustedSourceLedgerIdentity ??
      buildTrustedEvaluatorSourceLedgerIdentity([]),
    evidenceBudgetVersion:
      input.evidenceBudgetVersion ?? CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion:
      input.evidenceRedundancyVersion ??
      CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: input.evidenceBudgetProfileId ?? null,
    candidateArtifactPolicyVersion:
      input.candidateArtifactPolicyVersion ??
      CANDIDATE_ARTIFACT_POLICY_VERSION,
    candidateArtifactEvidenceContractVersion:
      input.candidateArtifactEvidenceContractVersion ??
      CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    logicalEvidenceIdentifierContractVersion:
      input.logicalEvidenceIdentifierContractVersion ??
      LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
    workPackRepairPatchVersion:
      input.workPackRepairPatchVersion ?? WORK_PACK_REPAIR_PATCH_VERSION,
    questionEvidenceClosureVersion:
      input.questionEvidenceClosureVersion ??
      QUESTION_EVIDENCE_CLOSURE_VERSION,
    generationContractSnapshotHash:
      input.generationContractSnapshotHash ?? null,
    generationExecutionIdentityHash:
      input.generationExecutionIdentityHash ?? null,
    stagingPayloadVersion,
  };
  const hasSnapshotHash =
    fingerprint.generationContractSnapshotHash !== null;
  const hasExecutionHash =
    fingerprint.generationExecutionIdentityHash !== null;
  if (hasSnapshotHash !== hasExecutionHash) {
    throw new Error(
      "Scenario package staging identity requires both generation contract and execution hashes."
    );
  }
  return {
    jobAnalysisId: input.jobAnalysisId,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioGenerationKey: input.selectedScenarioGenerationKey,
    selectedScenarioInputHash: input.selectedScenarioInputHash,
    approvedJobContextHash: input.approvedJobContextHash,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash,
    evaluationApproachId: input.evaluationApproachId ?? null,
    materialContractVersion: input.materialContractVersion ?? null,
    promptVersion: input.promptVersion,
    schemaVersion: input.schemaVersion,
    compilerVersion: input.compilerVersion,
    plannerVersion: input.plannerVersion,
    evidenceBudgetVersion: fingerprint.evidenceBudgetVersion,
    evidenceRedundancyVersion: fingerprint.evidenceRedundancyVersion,
    evidenceBudgetProfileId: fingerprint.evidenceBudgetProfileId,
    candidateArtifactPolicyVersion:
      fingerprint.candidateArtifactPolicyVersion,
    candidateArtifactEvidenceContractVersion:
      fingerprint.candidateArtifactEvidenceContractVersion,
    logicalEvidenceIdentifierContractVersion:
      fingerprint.logicalEvidenceIdentifierContractVersion,
    workPackRepairPatchVersion: fingerprint.workPackRepairPatchVersion,
    questionEvidenceClosureVersion:
      fingerprint.questionEvidenceClosureVersion,
    generationContractSnapshotHash:
      fingerprint.generationContractSnapshotHash,
    generationExecutionIdentityHash:
      fingerprint.generationExecutionIdentityHash,
    stagingPayloadVersion,
    stagingKey: hasSnapshotHash
      ? `scenario-package-staging:${
          buildGenerationContractExecutionBinding({
            snapshotHash:
              fingerprint.generationContractSnapshotHash as string,
            executionIdentityHash:
              fingerprint.generationExecutionIdentityHash as string,
          }).inputFingerprint
        }`
      : `scenario-package-staging:${sha256Json(fingerprint)}`,
  };
}

export function buildScenarioPackageGenerationFlightIdentity(
  identity: ScenarioPackageStagingIdentity,
  version: string = SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION
): ScenarioPackageGenerationFlightIdentity {
  const stagingPrefix = "scenario-package-staging:";
  if (!identity.stagingKey.startsWith(stagingPrefix)) {
    throw new Error("Scenario package staging identity has an invalid key.");
  }
  const inputFingerprint = identity.stagingKey.slice(stagingPrefix.length);
  if (!inputFingerprint) {
    throw new Error("Scenario package staging identity fingerprint is missing.");
  }
  return {
    version,
    inputFingerprint,
    flightKey: `${version}:${inputFingerprint}`,
    stagingKey: identity.stagingKey,
  };
}

export function buildSelectedScenarioInputHash(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return sha256Json(value);
  }
  const input = value as Record<string, unknown>;
  const trustedEvaluatorSourceLedger: TrustedEvaluatorSourceLedger = Array.isArray(
    input.trustedEvaluatorSourceLedger
  )
    ? input.trustedEvaluatorSourceLedger.flatMap((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
        const record = entry as Record<string, unknown>;
        if (
          typeof record.id !== "string" ||
          typeof record.sourcePath !== "string" ||
          typeof record.statement !== "string" ||
          (record.sourceType !== "company_provided" &&
            record.sourceType !== "manual_override" &&
            record.sourceType !== "deterministic_default")
        ) {
          return [];
        }
        return [
          {
            id: record.id,
            sourceType: record.sourceType,
            sourcePath: record.sourcePath,
            statement: record.statement,
          },
        ];
      })
    : [];
  const { trustedEvaluatorSourceLedger: _ledger, ...canonicalInput } = input;
  return sha256Json({
    ...canonicalInput,
    trustedEvaluatorSourceLedgerIdentity:
      buildTrustedEvaluatorSourceLedgerIdentity(
        trustedEvaluatorSourceLedger
      ),
  });
}

export function buildScenarioPackagePreparedOutput({
  identity,
  generationContract = null,
  packageFields,
  dataPackBuild,
}: {
  identity: ScenarioPackageStagingIdentity;
  generationContract?: {
    snapshot: GenerationContractSnapshot;
    executionIdentity: GenerationExecutionIdentity;
    binding: GenerationContractExecutionBinding;
    workPackAttemptId: string;
  } | null;
  packageFields: ScenarioPackagePreparedFields;
  dataPackBuild: GeneratedScenarioDataPackResult;
}): ScenarioPackagePreparedOutput {
  if (!dataPackBuild.validation.ok) {
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_INVALID",
      message: "Only a validated Work-pack can be staged.",
      stagingKey: identity.stagingKey,
      packHash: dataPackBuild.publicPack.packHash,
      reasons: dataPackBuild.validation.errors,
    });
  }
  const originDebugEventIds = uniqueStrings(
    dataPackBuild.generationMetadata.debugEventIds ?? []
  );
  if (generationContract) {
    const executionIdentity = parseGenerationExecutionIdentity(
      generationContract.executionIdentity
    );
    const binding = parseGenerationContractExecutionBinding(
      generationContract.binding
    );
    assertGenerationContractBoundaryBinding({
      snapshot: generationContract.snapshot,
      expectedSnapshotHash:
        generationContract.snapshot.contractIdentity.snapshotHash,
      executionIdentity,
      expectedExecutionIdentityHash: executionIdentity.hash,
    });
    if (
      identity.generationContractSnapshotHash !==
        generationContract.snapshot.contractIdentity.snapshotHash ||
      identity.generationExecutionIdentityHash !==
        executionIdentity.hash ||
      binding.snapshotHash !==
        generationContract.snapshot.contractIdentity.snapshotHash ||
      binding.executionIdentityHash !== executionIdentity.hash
    ) {
      throw new ScenarioPackageStagingError({
        code: "SCENARIO_PACKAGE_STAGING_INVALID",
        message:
          "Generation contract identity does not match the staging boundary.",
        stagingKey: identity.stagingKey,
        packHash: dataPackBuild.publicPack.packHash,
      });
    }
  } else if (
    identity.generationContractSnapshotHash !== null ||
    identity.generationExecutionIdentityHash !== null
  ) {
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_INVALID",
      message:
        "Generation contract payload is missing from a bound staging identity.",
      stagingKey: identity.stagingKey,
      packHash: dataPackBuild.publicPack.packHash,
    });
  }
  const parsed = scenarioPackagePreparedOutputSchema.safeParse({
    version: SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
    identity,
    generationContract,
    packageFields: {
      ...packageFields,
      estimatedDurationMinutes: dataPackBuild.publicPack.durationMinutes,
    },
    caseSpec: dataPackBuild.caseSpec,
    publicPack: dataPackBuild.publicPack,
    evaluatorPack: dataPackBuild.evaluatorPack,
    generationMetadata: dataPackBuild.generationMetadata,
    originGenerationEventId:
      dataPackBuild.generationMetadata.generationEventId ?? null,
    originDebugEventIds,
  });
  if (!parsed.success) {
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_INVALID",
      message: "Validated Work-pack could not satisfy the staging contract.",
      stagingKey: identity.stagingKey,
      packHash: dataPackBuild.publicPack.packHash,
      reasons: parsed.error.issues.map(
        (issue) => `${issue.path.join(".")}: ${issue.message}`
      ),
    });
  }
  const integrity = validateScenarioPackagePreparedOutput({
    prepared: parsed.data,
    expectedIdentity: identity,
  });
  if (!integrity.ok) {
    throw new ScenarioPackageStagingError({
      code: "SCENARIO_PACKAGE_STAGING_INVALID",
      message: "Validated Work-pack failed staging integrity checks.",
      stagingKey: identity.stagingKey,
      packHash: dataPackBuild.publicPack.packHash,
      reasons: integrity.reasons,
    });
  }
  return parsed.data;
}

export function parseScenarioPackagePreparedOutput({
  row,
  expectedIdentity,
}: {
  row: ScenarioPackageStagingRowSnapshot;
  expectedIdentity: ScenarioPackageStagingIdentity;
}):
  | { ok: true; prepared: ScenarioPackagePreparedOutput }
  | { ok: false; reasons: string[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(row.preparedPackageJson);
  } catch {
    return { ok: false, reasons: ["preparedPackageJson is not valid JSON."] };
  }
  const parsed = scenarioPackagePreparedOutputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      reasons: parsed.error.issues.map(
        (issue) => `${issue.path.join(".")}: ${issue.message}`
      ),
    };
  }
  const integrity = validateScenarioPackagePreparedOutput({
    prepared: parsed.data,
    expectedIdentity,
    row,
  });
  return integrity.ok
    ? { ok: true, prepared: parsed.data }
    : { ok: false, reasons: integrity.reasons };
}

export function parseCommittedScenarioPackagePreparedOutput(
  row: ScenarioPackageStagingRowSnapshot
):
  | { ok: true; prepared: ScenarioPackagePreparedOutput }
  | { ok: false; reasons: string[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(row.preparedPackageJson);
  } catch {
    return { ok: false, reasons: ["preparedPackageJson is not valid JSON."] };
  }
  const parsed = scenarioPackagePreparedOutputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      reasons: parsed.error.issues.map(
        (issue) => `${issue.path.join(".")}: ${issue.message}`
      ),
    };
  }
  return parseScenarioPackagePreparedOutput({
    row,
    expectedIdentity:
      parsed.data.identity as ScenarioPackageStagingIdentity,
  });
}

export function toGeneratedScenarioDataPackResult(
  prepared: ScenarioPackagePreparedOutput
): GeneratedScenarioDataPackResult {
  const materialContext = materialContextFromCaseSpec(prepared.caseSpec);
  const validation = validateScenarioDataPack(
    prepared.publicPack,
    prepared.evaluatorPack,
    {
      ...materialContext,
      trustedSourceLedgerIdentity:
        generationTrustedSourceLedgerIdentity(prepared.generationMetadata),
    }
  );
  return {
    caseSpec: prepared.caseSpec,
    publicPack: prepared.publicPack,
    evaluatorPack: prepared.evaluatorPack,
    validation,
    generationMetadata:
      prepared.generationMetadata as unknown as WorkPackGenerationMetadata,
  };
}

/**
 * Prevents a prepared payload generated under an older candidate artifact
 * policy/evidence contract from being accepted under the current staging
 * identity. These versions deliberately live in the prepared JSON and the
 * staging fingerprint, so no database columns or migration are required.
 */
export function validatePreparedCandidateArtifactContractIntegrity(
  prepared: ScenarioPackagePreparedOutput
): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const metadata = prepared.generationMetadata;

  if (
    prepared.identity.candidateArtifactPolicyVersion !==
    CANDIDATE_ARTIFACT_POLICY_VERSION
  ) {
    reasons.push(
      "Staging identity candidate artifact policy version is missing or invalid."
    );
  }
  if (
    prepared.identity.candidateArtifactEvidenceContractVersion !==
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION
  ) {
    reasons.push(
      "Staging identity candidate artifact evidence contract version is missing or invalid."
    );
  }
  if (
    metadata.candidateArtifactPolicyVersion !==
    CANDIDATE_ARTIFACT_POLICY_VERSION
  ) {
    reasons.push(
      "Generation metadata candidate artifact policy version is missing or invalid."
    );
  }
  if (
    metadata.candidateArtifactEvidenceContractVersion !==
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION
  ) {
    reasons.push(
      "Generation metadata candidate artifact evidence contract version is missing or invalid."
    );
  }
  if (
    metadata.candidateArtifactPolicyVersion !==
    prepared.identity.candidateArtifactPolicyVersion
  ) {
    reasons.push(
      "Generation metadata candidate artifact policy version does not match staging identity."
    );
  }
  if (
    metadata.candidateArtifactEvidenceContractVersion !==
    prepared.identity.candidateArtifactEvidenceContractVersion
  ) {
    reasons.push(
      "Generation metadata candidate artifact evidence contract version does not match staging identity."
    );
  }

  return { ok: reasons.length === 0, reasons: uniqueStrings(reasons) };
}

/**
 * New prepared outputs are reusable only when their identity, telemetry and
 * compiled evaluator references all agree with the current concrete-ID
 * boundary. This runs before any ScenarioPackage write.
 */
export function validatePreparedLogicalEvidenceIdentifierIntegrity(
  prepared: ScenarioPackagePreparedOutput
): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const metadata = prepared.generationMetadata;
  const identity = prepared.identity;

  if (
    identity.logicalEvidenceIdentifierContractVersion !==
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  ) {
    reasons.push(
      "Staging identity logical evidence identifier contract version is missing or invalid."
    );
  }
  if (identity.workPackRepairPatchVersion !== WORK_PACK_REPAIR_PATCH_VERSION) {
    reasons.push(
      "Staging identity Work-pack repair patch version is missing or invalid."
    );
  }
  if (
    metadata.logicalEvidenceIdentifierContractVersion !==
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
  ) {
    reasons.push(
      "Generation metadata logical evidence identifier contract version is missing or invalid."
    );
  }
  if (metadata.workPackRepairPatchVersion !== WORK_PACK_REPAIR_PATCH_VERSION) {
    reasons.push(
      "Generation metadata Work-pack repair patch version is missing or invalid."
    );
  }
  if (
    metadata.logicalEvidenceIdentifierContractVersion !==
      identity.logicalEvidenceIdentifierContractVersion ||
    metadata.workPackRepairPatchVersion !== identity.workPackRepairPatchVersion
  ) {
    reasons.push(
      "Generation logical-evidence contract versions do not match staging identity."
    );
  }

  for (const artifact of prepared.publicPack.artifacts) {
    const content = artifact.content as unknown;
    if (!content || typeof content !== "object" || Array.isArray(content)) {
      continue;
    }
    const record = content as Record<string, unknown>;
    const columns = Array.isArray(record.columns) ? record.columns : [];
    for (const column of columns) {
      const identifierValues: unknown[] = [];
      if (typeof column === "string") {
        identifierValues.push(column);
      } else if (column && typeof column === "object" && !Array.isArray(column)) {
        const columnRecord = column as Record<string, unknown>;
        if ("id" in columnRecord) identifierValues.push(columnRecord.id);
        if ("name" in columnRecord) identifierValues.push(columnRecord.name);
      }
      if (
        identifierValues.some(
          (value) =>
            classifyLogicalEvidenceIdentifier(value).kind !==
            "concrete_candidate"
        )
      ) {
        reasons.push(
          "Prepared candidate artifact contains a non-concrete logical identifier in a column slot."
        );
      }
    }
    const rows = Array.isArray(record.rows) ? record.rows : [];
    for (const row of rows) {
      if (!row || typeof row !== "object" || Array.isArray(row)) continue;
      const rowRecord = row as Record<string, unknown>;
      const cells = Array.isArray(rowRecord.cells) ? rowRecord.cells : [];
      for (const cell of cells) {
        if (!cell || typeof cell !== "object" || Array.isArray(cell)) continue;
        const cellRecord = cell as Record<string, unknown>;
        if (
          "columnId" in cellRecord &&
          classifyLogicalEvidenceIdentifier(cellRecord.columnId).kind !==
            "concrete_candidate"
        ) {
          reasons.push(
            "Prepared candidate artifact contains a non-concrete logical identifier in a cell column slot."
          );
        }
      }
      if (columns.length > 0 && cells.length === 0) {
        for (const fieldId of Object.keys(rowRecord)) {
          if (
            classifyLogicalEvidenceIdentifier(fieldId).kind !==
            "concrete_candidate"
          ) {
            reasons.push(
              "Prepared candidate artifact contains a non-concrete logical identifier in a table row slot."
            );
          }
        }
      }
    }
  }

  const evidenceIndex = buildCandidateEvidenceIndex({
    artifacts: prepared.publicPack.artifacts,
    questions: prepared.publicPack.answerSections.map((section) => ({
      id: section.id,
      referencedArtifactIds: section.relevantArtifactIds,
    })),
  });
  const evidenceValidation = validateEvaluatorEvidenceContract({
    index: evidenceIndex,
    questions: prepared.evaluatorPack.answerSectionRubric.map((section) => ({
      answerSectionId: section.answerSectionId,
      measuredCapabilityIds: section.measuredCapabilityIds,
      referencedArtifactIds:
        prepared.publicPack.answerSections.find(
          (candidate) => candidate.id === section.answerSectionId
        )?.relevantArtifactIds ?? [],
      criteria: section.criteria,
    })),
    expectedFindings: prepared.evaluatorPack.expectedFindings,
  });
  if (!evidenceValidation.ok) {
    reasons.push(
      ...evidenceValidation.issues.map(
        (issue) =>
          `Prepared evaluator logical evidence is invalid: ${issue.code}.`
      )
    );
  }
  for (const entry of prepared.evaluatorPack.artifactEvidenceMap) {
    const projectedFieldIds = evidenceIndex.artifactsById.get(
      entry.artifactId
    )?.projectedFieldIds;
    const expectedFieldIds = Array.from(projectedFieldIds ?? []).sort();
    const actualFieldIds = uniqueStrings(entry.visibleFieldIds).sort();
    if (JSON.stringify(actualFieldIds) !== JSON.stringify(expectedFieldIds)) {
      reasons.push(
        "Prepared evaluator artifact field inventory does not match the server projection."
      );
    }
    for (const fieldId of entry.visibleFieldIds) {
      if (
        classifyLogicalEvidenceIdentifier(fieldId).kind !==
          "concrete_candidate" ||
        !projectedFieldIds?.has(fieldId)
      ) {
        reasons.push(
          "Prepared evaluator artifact field inventory contains a non-concrete or unavailable identifier."
        );
      }
    }
  }

  return { ok: reasons.length === 0, reasons: uniqueStrings(reasons) };
}

/**
 * Rejects durable output created without the current server-authoritative
 * question-evidence closure contract. The version is carried in both the
 * staging identity and generation metadata so a payload cannot claim a newer
 * identity while reusing older, unclosed question memberships.
 */
export function validatePreparedQuestionEvidenceClosureIntegrity(
  prepared: ScenarioPackagePreparedOutput
): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const identityVersion = prepared.identity.questionEvidenceClosureVersion;
  const metadataVersion =
    prepared.generationMetadata.questionEvidenceClosureVersion;

  if (identityVersion !== QUESTION_EVIDENCE_CLOSURE_VERSION) {
    reasons.push(
      "Staging identity question evidence closure version is missing or invalid."
    );
  }
  if (metadataVersion !== QUESTION_EVIDENCE_CLOSURE_VERSION) {
    reasons.push(
      "Generation metadata question evidence closure version is missing or invalid."
    );
  }
  if (metadataVersion !== identityVersion) {
    reasons.push(
      "Generation metadata question evidence closure version does not match staging identity."
    );
  }

  return { ok: reasons.length === 0, reasons: uniqueStrings(reasons) };
}

function validateScenarioPackagePreparedOutput({
  prepared,
  expectedIdentity,
  row,
}: {
  prepared: ScenarioPackagePreparedOutput;
  expectedIdentity: ScenarioPackageStagingIdentity;
  row?: ScenarioPackageStagingRowSnapshot;
}): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  for (const key of Object.keys(expectedIdentity) as Array<
    keyof ScenarioPackageStagingIdentity
  >) {
    if (prepared.identity[key] !== expectedIdentity[key]) {
      reasons.push(`identity.${key} does not match the current staging identity.`);
    }
  }
  const expectedSnapshotHash =
    expectedIdentity.generationContractSnapshotHash;
  const expectedExecutionHash =
    expectedIdentity.generationExecutionIdentityHash;
  if (expectedSnapshotHash !== null && expectedExecutionHash !== null) {
    if (!prepared.generationContract) {
      reasons.push("Bound prepared output is missing its generation contract.");
    } else {
      try {
        verifyGenerationContractSnapshot(
          prepared.generationContract.snapshot
        );
      } catch {
        reasons.push("Prepared generation contract snapshot failed hash verification.");
      }
      try {
        parseGenerationExecutionIdentity(
          prepared.generationContract.executionIdentity
        );
      } catch {
        reasons.push(
          "Prepared generation execution identity failed hash verification."
        );
      }
      try {
        parseGenerationContractExecutionBinding(
          prepared.generationContract.binding
        );
      } catch {
        reasons.push(
          "Prepared generation contract binding failed hash verification."
        );
      }
      if (
        prepared.generationContract.snapshot.contractIdentity.snapshotHash !==
        expectedSnapshotHash
      ) {
        reasons.push("Prepared snapshot hash does not match staging identity.");
      }
      if (
        prepared.generationContract.snapshot.currentSourceIdentities
          .jobAnalysisId !== expectedIdentity.jobAnalysisId
      ) {
        reasons.push(
          "Prepared snapshot job owner does not match staging identity."
        );
      }
      if (
        prepared.generationContract.snapshot.currentSourceIdentities
          .selectedScenarioSource.selectedScenarioId !==
        expectedIdentity.selectedScenarioId
      ) {
        reasons.push(
          "Prepared snapshot selected scenario does not match staging identity."
        );
      }
      if (
        prepared.generationContract.executionIdentity.hash !==
        expectedExecutionHash
      ) {
        reasons.push("Prepared execution hash does not match staging identity.");
      }
      const expectedBinding =
        buildGenerationContractExecutionBinding({
          snapshotHash: expectedSnapshotHash,
          executionIdentityHash: expectedExecutionHash,
        });
      if (
        prepared.generationContract.binding.inputFingerprint !==
          expectedBinding.inputFingerprint ||
        prepared.generationContract.binding.snapshotHash !==
          expectedSnapshotHash ||
        prepared.generationContract.binding.executionIdentityHash !==
          expectedExecutionHash
      ) {
        reasons.push(
          "Prepared generation contract binding does not match staging identity."
        );
      }
      if (
        expectedIdentity.stagingKey !==
        `scenario-package-staging:${expectedBinding.inputFingerprint}`
      ) {
        reasons.push("Staging key is not bound to the snapshot/execution pair.");
      }
    }
  } else if (prepared.generationContract) {
    reasons.push(
      "Legacy staging identity cannot carry a generation contract payload."
    );
  }
  const fields = prepared.packageFields;
  if (fields.jobAnalysisId !== expectedIdentity.jobAnalysisId) {
    reasons.push("packageFields.jobAnalysisId does not match staging identity.");
  }
  if (fields.sourceScenarioSuggestionId !== expectedIdentity.selectedScenarioId) {
    reasons.push(
      "packageFields.sourceScenarioSuggestionId does not match staging identity."
    );
  }
  if (
    fields.selectedScenarioGenerationKey !==
    expectedIdentity.selectedScenarioGenerationKey
  ) {
    reasons.push("packageFields generationKey does not match staging identity.");
  }
  if (fields.selectedScenarioInputHash !== expectedIdentity.selectedScenarioInputHash) {
    reasons.push("packageFields input hash does not match staging identity.");
  }
  if (prepared.publicPack.caseId !== prepared.caseSpec.caseId) {
    reasons.push("Candidate pack caseId does not match caseSpec.");
  }
  if (prepared.publicPack.caseHash !== prepared.caseSpec.caseHash) {
    reasons.push("Candidate pack caseHash does not match caseSpec.");
  }
  if (
    fields.estimatedDurationMinutes !== prepared.publicPack.durationMinutes
  ) {
    reasons.push(
      "packageFields duration does not match the final candidate pack duration."
    );
  }
  if (prepared.evaluatorPack.caseId !== prepared.caseSpec.caseId) {
    reasons.push("Evaluator caseId does not match caseSpec.");
  }
  if (prepared.evaluatorPack.caseHash !== prepared.caseSpec.caseHash) {
    reasons.push("Evaluator caseHash does not match caseSpec.");
  }
  if (prepared.evaluatorPack.candidatePackHash !== prepared.publicPack.packHash) {
    reasons.push("Evaluator candidatePackHash does not match candidate pack.");
  }
  if (hashWithout(prepared.caseSpec, "caseHash") !== prepared.caseSpec.caseHash) {
    reasons.push("caseHash failed deterministic recomputation.");
  }
  if (hashWithout(prepared.publicPack, "packHash") !== prepared.publicPack.packHash) {
    reasons.push("packHash failed deterministic recomputation.");
  }
  if (
    prepared.caseSpec.approvedJobAnalysisSnapshotHash !==
    expectedIdentity.approvedJobContextHash
  ) {
    reasons.push("caseSpec approved job context hash does not match staging identity.");
  }
  if (
    prepared.caseSpec.approvedEvaluationPlanSnapshotHash !==
    expectedIdentity.approvedEvaluationPlanHash
  ) {
    reasons.push("caseSpec evaluation plan hash does not match staging identity.");
  }
  const scenarioSnapshot = prepared.caseSpec.selectedScenarioSnapshot;
  const materialContext = materialContextFromCaseSpec(prepared.caseSpec);
  if (
    (materialContext.evaluationApproach?.id ?? null) !==
    expectedIdentity.evaluationApproachId
  ) {
    reasons.push(
      "caseSpec evaluation approach does not match staging identity."
    );
  }
  if (
    (materialContext.materialContract?.version ?? null) !==
    expectedIdentity.materialContractVersion
  ) {
    reasons.push(
      "caseSpec material contract version does not match staging identity."
    );
  }
  const snapshotScenarioId =
    scenarioSnapshot.selectedScenarioId ?? scenarioSnapshot.id;
  if (snapshotScenarioId !== expectedIdentity.selectedScenarioId) {
    reasons.push("caseSpec selected scenario does not match staging identity.");
  }
  if (
    prepared.generationMetadata.promptVersion !== expectedIdentity.promptVersion ||
    prepared.generationMetadata.schemaVersion !== expectedIdentity.schemaVersion ||
    prepared.generationMetadata.artifactGeneratorVersion !==
      expectedIdentity.compilerVersion
  ) {
    reasons.push("Generation contract versions do not match staging identity.");
  }
  reasons.push(
    ...validatePreparedCandidateArtifactContractIntegrity(prepared).reasons
  );
  reasons.push(
    ...validatePreparedLogicalEvidenceIdentifierIntegrity(prepared).reasons
  );
  reasons.push(
    ...validatePreparedQuestionEvidenceClosureIntegrity(prepared).reasons
  );
  if (
    expectedIdentity.plannerVersion !== ARTIFACT_PLANNER_VERSION ||
    prepared.caseSpec.artifactPlan.some(
      (plan) => plan.plannerVersion !== expectedIdentity.plannerVersion
    )
  ) {
    reasons.push("Artifact planner version does not match staging identity.");
  }
  reasons.push(
    ...validatePreparedCandidateEvidenceIntegrity(prepared).reasons
  );
  if (
    prepared.originGenerationEventId &&
    !prepared.originDebugEventIds.includes(prepared.originGenerationEventId)
  ) {
    reasons.push("Origin generation event is missing from origin debug lineage.");
  }
  const validation = validateScenarioDataPack(
    prepared.publicPack,
    prepared.evaluatorPack,
    {
      ...materialContextFromCaseSpec(prepared.caseSpec),
      trustedSourceLedgerIdentity:
        generationTrustedSourceLedgerIdentity(prepared.generationMetadata),
    }
  );
  if (!validation.ok) reasons.push(...validation.errors);

  if (row) {
    const rowOriginIds = parseStringArray(row.originDebugEventIdsJson);
    const rowChecks: Array<[string, unknown, unknown]> = [
      [
        "generationLineageMode",
        row.generationLineageMode ?? null,
        "SNAPSHOT_BOUND",
      ],
      ["stagingKey", row.stagingKey, expectedIdentity.stagingKey],
      ["stagingPayloadVersion", row.stagingPayloadVersion, prepared.version],
      ["jobAnalysisId", row.jobAnalysisId, expectedIdentity.jobAnalysisId],
      ["scenarioSuggestionId", row.scenarioSuggestionId, expectedIdentity.selectedScenarioId],
      [
        "selectedScenarioGenerationKey",
        row.selectedScenarioGenerationKey,
        expectedIdentity.selectedScenarioGenerationKey,
      ],
      [
        "selectedScenarioInputHash",
        row.selectedScenarioInputHash,
        expectedIdentity.selectedScenarioInputHash,
      ],
      ["approvedJobContextHash", row.approvedJobContextHash, expectedIdentity.approvedJobContextHash],
      [
        "approvedEvaluationPlanHash",
        row.approvedEvaluationPlanHash,
        expectedIdentity.approvedEvaluationPlanHash,
      ],
      ["promptVersion", row.promptVersion, expectedIdentity.promptVersion],
      ["schemaVersion", row.schemaVersion, expectedIdentity.schemaVersion],
      ["compilerVersion", row.compilerVersion, expectedIdentity.compilerVersion],
      [
        "generationContractVersion",
        row.generationContractVersion ?? null,
        prepared.generationContract?.snapshot.contractIdentity.version ?? null,
      ],
      [
        "generationContractSemanticHash",
        row.generationContractSemanticHash ?? null,
        prepared.generationContract?.snapshot.contractIdentity.semanticHash ?? null,
      ],
      [
        "generationContractSnapshotHash",
        row.generationContractSnapshotHash ?? null,
        prepared.generationContract?.snapshot.contractIdentity.snapshotHash ?? null,
      ],
      [
        "generationExecutionIdentityHash",
        row.generationExecutionIdentityHash ?? null,
        prepared.generationContract?.executionIdentity.hash ?? null,
      ],
      [
        "workPackAttemptId",
        row.workPackAttemptId ?? null,
        prepared.generationContract?.workPackAttemptId ?? null,
      ],
      ["caseId", row.caseId, prepared.publicPack.caseId],
      ["caseHash", row.caseHash, prepared.publicPack.caseHash],
      ["packHash", row.packHash, prepared.publicPack.packHash],
      ["source", row.source, prepared.generationMetadata.source],
      ["cacheStatus", row.cacheStatus, prepared.generationMetadata.cacheStatus],
      [
        "originGenerationEventId",
        row.originGenerationEventId,
        prepared.originGenerationEventId,
      ],
      ["originDebugEventIdsJson", rowOriginIds.join("\n"), prepared.originDebugEventIds.join("\n")],
    ];
    for (const [name, actual, expected] of rowChecks) {
      if (actual !== expected) reasons.push(`Staging row ${name} does not match payload.`);
    }
  }
  return { ok: reasons.length === 0, reasons: uniqueStrings(reasons) };
}

/**
 * Rebuilds the P2 plan from the candidate/evaluator payload at the final
 * staging boundary. The stored model or public tier label is never used as a
 * planning input. Pre-P2 planner identities are deliberately left on their
 * existing read-only compatibility path.
 */
export function validatePreparedCandidateEvidenceIntegrity(
  prepared: ScenarioPackagePreparedOutput
): { ok: boolean; reasons: string[] } {
  if (prepared.identity.plannerVersion !== ARTIFACT_PLANNER_VERSION) {
    return { ok: true, reasons: [] };
  }

  const reasons: string[] = [];
  const snapshot = prepared.caseSpec.selectedScenarioSnapshot;
  if (
    prepared.identity.evidenceBudgetVersion !==
    CANDIDATE_EVIDENCE_BUDGET_VERSION
  ) {
    reasons.push(
      "Staging identity candidate evidence budget version is missing or invalid."
    );
  }
  if (
    prepared.identity.evidenceRedundancyVersion !==
    CANDIDATE_EVIDENCE_REDUNDANCY_VERSION
  ) {
    reasons.push(
      "Staging identity candidate evidence redundancy version is missing or invalid."
    );
  }
  if (
    snapshot.candidateEvidenceBudgetVersion !==
    CANDIDATE_EVIDENCE_BUDGET_VERSION
  ) {
    reasons.push(
      "caseSpec candidate evidence budget version is missing or invalid."
    );
  }
  if (
    snapshot.candidateEvidenceRedundancyVersion !==
    CANDIDATE_EVIDENCE_REDUNDANCY_VERSION
  ) {
    reasons.push(
      "caseSpec candidate evidence redundancy version is missing or invalid."
    );
  }

  const parsedProfile = candidateEvidenceBudgetProfileSchema.safeParse(
    snapshot.candidateEvidenceBudgetProfile
  );
  if (!parsedProfile.success) {
    reasons.push(
      ...parsedProfile.error.issues.map(
        (issue) =>
          `caseSpec candidate evidence budget profile ${
            issue.path.length ? issue.path.join(".") : "root"
          }: ${issue.message}`
      )
    );
    return { ok: false, reasons: uniqueStrings(reasons) };
  }
  const budgetProfile = parsedProfile.data as CandidateEvidenceBudgetProfile;
  if (
    prepared.identity.evidenceBudgetProfileId !== budgetProfile.profileId
  ) {
    reasons.push(
      "Staging identity candidate evidence budget profile does not match caseSpec."
    );
  }
  const canonicalBudgetProfile = resolvePreparedCandidateEvidenceBudgetProfile(
    prepared
  );
  if (!canonicalBudgetProfile) {
    reasons.push(
      "caseSpec cannot reconstruct the canonical server-resolved candidate evidence budget profile."
    );
  } else if (
    !sameCandidateEvidenceBudgetContract(
      canonicalBudgetProfile,
      budgetProfile
    )
  ) {
    reasons.push(
      "caseSpec candidate evidence budget profile does not match the canonical server-resolved profile."
    );
  }
  const rebuilt = buildAndValidateCandidateEvidencePlan({
    candidatePack: {
      artifacts: prepared.publicPack.artifacts,
      answerSections: prepared.publicPack.answerSections,
    },
    budgetProfile,
    evaluatorPack: prepared.evaluatorPack,
  });
  if (!rebuilt.ok) {
    reasons.push(
      ...rebuilt.issues.map(
        (issue) => `candidateEvidence.${formatCandidateEvidenceIssue(issue)}`
      )
    );
  }

  reasons.push(
    ...validatePreparedArtifactPlannerAgreement(
      prepared,
      rebuilt.plan.artifactContributions
    )
  );
  reasons.push(
    ...validatePreparedEvidenceTelemetry(
      prepared.generationMetadata,
      budgetProfile,
      rebuilt.plan.coreArtifactIds.length,
      rebuilt.plan.supportingArtifactIds.length,
      prepared.publicPack.artifacts.filter(
        (artifact) => artifact.candidateVisible !== false
      ).length
    )
  );
  const deduped = uniqueStrings(reasons);
  return { ok: deduped.length === 0, reasons: deduped };
}

function sameCandidateEvidenceBudgetContract(
  left: CandidateEvidenceBudgetProfile,
  right: CandidateEvidenceBudgetProfile
) {
  return (
    left.version === right.version &&
    left.profileId === right.profileId &&
    left.minimumCoreArtifacts === right.minimumCoreArtifacts &&
    left.targetCoreArtifacts === right.targetCoreArtifacts &&
    left.maximumCoreArtifacts === right.maximumCoreArtifacts &&
    left.maximumSupportingArtifacts === right.maximumSupportingArtifacts &&
    left.maximumCandidateVisibleArtifacts ===
      right.maximumCandidateVisibleArtifacts &&
    sameStringArray(
      left.requiredEvidenceModalities,
      right.requiredEvidenceModalities
    )
  );
}

function resolvePreparedCandidateEvidenceBudgetProfile(
  prepared: ScenarioPackagePreparedOutput
): CandidateEvidenceBudgetProfile | null {
  const snapshot = prepared.caseSpec.selectedScenarioSnapshot;
  const taskClass = parsePreparedEvaluationTaskClass(
    snapshot.evaluationTaskClass
  );
  if (!taskClass) return null;
  const materialContext = materialContextFromCaseSpec(prepared.caseSpec);
  return resolveCandidateEvidenceBudget({
    evaluationApproach: materialContext.evaluationApproach?.id ?? null,
    taskClass,
    scenarioDifficulty:
      typeof snapshot.scenarioDifficulty === "string"
        ? snapshot.scenarioDifficulty
        : null,
    durationMinutes:
      positiveIntegerOrNull(snapshot.assessmentDurationMinutes) ?? 60,
    requiredQuestionCount:
      positiveIntegerOrNull(snapshot.requiredQuestionCount) ?? 3,
    measuredCapabilityCount:
      prepared.caseSpec.roleCapabilityProfile.capabilityIds.length,
    requiredMaterialContract: materialContext.materialContract,
    roleCapabilityFamily:
      prepared.caseSpec.roleCapabilityProfile.primaryFamilyId,
  });
}

function parsePreparedEvaluationTaskClass(
  value: unknown
): EvaluationApproachTaskClass | null {
  return typeof value === "string" &&
    EVALUATION_APPROACH_TASK_CLASSES.includes(
      value as EvaluationApproachTaskClass
    )
    ? (value as EvaluationApproachTaskClass)
    : null;
}

function positiveIntegerOrNull(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : null;
}

function validatePreparedArtifactPlannerAgreement(
  prepared: ScenarioPackagePreparedOutput,
  contributions: CandidateEvidenceArtifactContribution[]
) {
  const reasons: string[] = [];
  const activeContributions = contributions.filter(
    (contribution) => contribution.evidenceTier !== "redundant"
  );
  const artifacts = prepared.publicPack.artifacts.filter(
    (artifact) => artifact.candidateVisible !== false
  );
  const artifactById = new Map(
    artifacts.map((artifact) => [artifact.id, artifact])
  );
  const planEntries = prepared.caseSpec.artifactPlan;
  const entriesByPriority = new Map<
    number,
    (typeof planEntries)[number][]
  >();
  for (const entry of planEntries) {
    const entries = entriesByPriority.get(entry.priority) ?? [];
    entries.push(entry);
    entriesByPriority.set(entry.priority, entries);
  }

  if (
    planEntries.length !== activeContributions.length ||
    artifacts.length !== activeContributions.length
  ) {
    reasons.push(
      "Artifact planner count does not match the reconstructed candidate evidence plan."
    );
  }
  if (
    !sameStringArray(
      artifacts.map((artifact) => artifact.id),
      activeContributions.map((contribution) => contribution.artifactId)
    )
  ) {
    reasons.push(
      "Candidate artifact order does not match deterministic evidence priority."
    );
  }

  for (const contribution of activeContributions) {
    const artifact = artifactById.get(contribution.artifactId);
    if (!artifact) {
      reasons.push(
        `Artifact planner contribution ${contribution.artifactId} is absent from the candidate pack.`
      );
      continue;
    }
    if (artifact.evidenceTier !== contribution.evidenceTier) {
      reasons.push(
        `Candidate artifact ${artifact.id} evidence tier does not match the reconstructed plan.`
      );
    }
    const matchingEntries = entriesByPriority.get(contribution.priority) ?? [];
    if (matchingEntries.length !== 1) {
      reasons.push(
        `Artifact planner priority ${contribution.priority} is missing or duplicated.`
      );
      continue;
    }
    const entry = matchingEntries[0];
    const scalarChecks: Array<[string, unknown, unknown]> = [
      ["plannerVersion", entry.plannerVersion, ARTIFACT_PLANNER_VERSION],
      ["type", entry.type, artifact.type],
      ["artifactType", entry.artifactType, artifact.type],
      ["subtype", entry.subtype, artifact.subtype],
      ["evidenceTier", entry.evidenceTier, contribution.evidenceTier],
      ["evidenceModality", entry.evidenceModality, contribution.modality],
      [
        "uniqueContributionRatio",
        entry.uniqueContributionRatio,
        contribution.uniqueContributionRatio,
      ],
      [
        "requiredByMaterialContract",
        entry.requiredByMaterialContract,
        contribution.requiredByMaterialContract,
      ],
      ["required", entry.required, contribution.evidenceTier === "core"],
      ["priority", entry.priority, contribution.priority],
    ];
    for (const [field, actual, expected] of scalarChecks) {
      if (actual !== expected) {
        reasons.push(
          `Artifact planner ${field} does not match reconstructed artifact ${artifact.id}.`
        );
      }
    }
    if (
      !sameStringArray(
        entry.supportedQuestionIds,
        contribution.supportedQuestionIds
      )
    ) {
      reasons.push(
        `Artifact planner supported questions do not match reconstructed artifact ${artifact.id}.`
      );
    }
    if (
      !sameStringArray(
        entry.soleEvidenceForQuestionIds,
        contribution.soleEvidenceForQuestionIds
      )
    ) {
      reasons.push(
        `Artifact planner sole-question evidence does not match reconstructed artifact ${artifact.id}.`
      );
    }
    if (
      contribution.supportedCapabilityIds.length > 0 &&
      !sameStringArray(
        entry.supportedCapabilityIds,
        contribution.supportedCapabilityIds.slice(0, 6)
      )
    ) {
      reasons.push(
        `Artifact planner supported capabilities do not match reconstructed artifact ${artifact.id}.`
      );
    }
  }
  return reasons;
}

function validatePreparedEvidenceTelemetry(
  metadata: ScenarioPackagePreparedOutput["generationMetadata"],
  budgetProfile: CandidateEvidenceBudgetProfile,
  coreCount: number,
  supportingCount: number,
  candidateArtifactCount: number
) {
  const reasons: string[] = [];
  const record = metadata as Record<string, unknown>;
  const checks: Array<[string, unknown]> = [
    ["evidenceBudgetVersion", CANDIDATE_EVIDENCE_BUDGET_VERSION],
    ["evidenceRedundancyVersion", CANDIDATE_EVIDENCE_REDUNDANCY_VERSION],
    ["evidenceBudgetProfile", budgetProfile.profileId],
    ["targetCoreArtifactCount", budgetProfile.targetCoreArtifacts],
    [
      "maximumCandidateArtifactCount",
      budgetProfile.maximumCandidateVisibleArtifacts,
    ],
    ["actualCoreArtifactCount", coreCount],
    ["actualSupportingArtifactCount", supportingCount],
    ["finalCandidateArtifactCount", candidateArtifactCount],
  ];
  for (const [field, expected] of checks) {
    if (!(field in record)) {
      reasons.push(
        `Generation metadata ${field} is required for the current candidate evidence contract.`
      );
    } else if (record[field] !== expected) {
      reasons.push(
        `Generation metadata ${field} does not match reconstructed candidate evidence.`
      );
    }
  }
  if (
    !("requiredEvidenceModalities" in record)
  ) {
    reasons.push(
      "Generation metadata requiredEvidenceModalities is required for the current candidate evidence contract."
    );
  } else if (
    !Array.isArray(record.requiredEvidenceModalities) ||
      !record.requiredEvidenceModalities.every(
        (value): value is string => typeof value === "string"
      ) ||
      !sameStringArray(
        record.requiredEvidenceModalities,
        budgetProfile.requiredEvidenceModalities
      )
  ) {
    reasons.push(
      "Generation metadata requiredEvidenceModalities does not match the budget profile."
    );
  }
  return reasons;
}

function formatCandidateEvidenceIssue(issue: CandidateEvidencePlanIssue) {
  return [
    issue.code,
    issue.artifactId ? `artifact=${issue.artifactId}` : "",
    issue.relatedArtifactId
      ? `relatedArtifact=${issue.relatedArtifactId}`
      : "",
    issue.questionId ? `question=${issue.questionId}` : "",
    issue.modality ? `modality=${issue.modality}` : "",
    typeof issue.count === "number" ? `count=${issue.count}` : "",
    issue.safeMessage,
  ]
    .filter(Boolean)
    .join(" ");
}

function sameStringArray(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function materialContextFromCaseSpec(
  caseSpec: z.infer<typeof scenarioCaseSpecSchema>
) {
  const snapshot = caseSpec.selectedScenarioSnapshot;
  const evaluationApproach = parseEvaluationApproachSnapshot(
    snapshot.evaluationApproach
  );
  return {
    evaluationApproach,
    materialContract: parseEvaluationApproachMaterialContract(
      snapshot.materialContract,
      evaluationApproach
    ),
  };
}

function generationTrustedSourceLedgerIdentity(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const identity = (value as Record<string, unknown>)[
    "trustedSourceLedgerIdentity"
  ];
  return typeof identity === "string" && identity.trim()
    ? identity.trim()
    : null;
}

function hashWithout(value: object, key: string) {
  const copy = { ...(value as Record<string, unknown>) };
  delete copy[key];
  return sha256Json(copy);
}

function parseStringArray(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}
