import { createHash } from "node:crypto";
import { z } from "zod";
import { approvedEvaluationPlanSchema } from "@/lib/evaluation-framework/schema";
import {
  APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_DEPTHS,
  EVALUATION_FRAMEWORK_VERSION,
  EVALUATION_INTENTS,
} from "@/lib/evaluation-framework/types";
import {
  buildTrustedEvaluatorSourceLedgerIdentity,
  TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
  TRUSTED_EVALUATOR_SOURCE_TYPES,
} from "@/lib/evaluator-provenance";

export const GENERATION_CONTRACT_SNAPSHOT_VERSION =
  "generation-contract-snapshot-v1" as const;
export const GENERATION_CONTRACT_CANONICAL_HASH_VERSION =
  "generation-contract-canonical-json-v1" as const;
export const APPROVED_PLAN_SEMANTIC_HASH_VERSION =
  "approved-plan-semantic-sha256-v1" as const;
export const GENERATION_CONTRACT_SEMANTIC_HASH_VERSION =
  "generation-contract-semantic-sha256-v1" as const;
export const GENERATION_CONTRACT_SNAPSHOT_HASH_VERSION =
  "generation-contract-snapshot-sha256-v1" as const;
export const GENERATION_EXECUTION_IDENTITY_VERSION =
  "generation-execution-identity-v2" as const;
export const GENERATION_EXECUTION_IDENTITY_HASH_VERSION =
  "generation-execution-identity-sha256-v2" as const;
export const GENERATION_CONTRACT_EXECUTION_BINDING_VERSION =
  "generation-contract-execution-binding-v2" as const;
export const SELECTED_ANSWER_FIELD_COUNT_DERIVATION_VERSION =
  "selected-answer-field-count-v1" as const;
export const GENERATION_CONTRACT_EXCLUDED_DATA_POLICY_VERSION =
  "generation-contract-excluded-data-v1" as const;

export const GENERATION_LINEAGE_MODES = [
  "LEGACY_PRE_SNAPSHOT",
  "SNAPSHOT_BOUND",
] as const;

export type GenerationLineageMode =
  (typeof GENERATION_LINEAGE_MODES)[number];

export const GENERATION_CONTRACT_EXCLUDED_DATA = [
  "GENERATED_ARTIFACTS",
  "GENERATED_MATERIAL_CONTENT",
  "GENERATED_CANDIDATE_DELIVERABLES",
  "GENERATED_QUESTIONS",
  "GENERATED_RUBRICS",
  "GENERATED_EXPECTED_FINDINGS",
  "GENERATED_BUSINESS_RULE_MEANINGS",
  "GENERATED_DISQUALIFIERS",
  "GENERATED_CANDIDATE_BRIEF",
  "PROVIDER_RAW_OUTPUT",
  "FINAL_CASE_PACK",
  "FINAL_PUBLIC_PACK",
  "FINAL_EVALUATOR_PACK",
  "SCENARIO_PACKAGE_ID",
  "CASE_HASH",
  "PACK_HASH",
  "WORK_PACK_ATTEMPT_ID",
  "RETRY_COUNTERS",
  "FLIGHT_LEASES",
  "DEBUG_EVENT_IDS",
  "CACHE_STATUS",
  "EXECUTION_PROVIDER",
  "EXECUTION_MODEL",
  "RUNTIME_REQUEST_IDS",
  "EXECUTION_ONLY_TIMESTAMPS",
] as const;

export const GENERATION_SOURCE_COMPARISON_STATUSES = [
  "MATCH",
  "MISMATCH",
  "NOT_COMPARABLE",
  "SOURCE_ABSENT",
  "SOURCE_INVALID",
  "UNRESOLVED_AUTHORITY",
] as const;

export type GenerationSourceComparisonStatus =
  (typeof GENERATION_SOURCE_COMPARISON_STATUSES)[number];

export const GENERATION_CONTRACT_IDENTITY_ERROR_CODES = [
  "GENERATION_CONTRACT_SNAPSHOT_MISSING",
  "GENERATION_CONTRACT_SNAPSHOT_VERSION_UNSUPPORTED",
  "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
  "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED",
  "GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH",
  "GENERATION_CONTRACT_COMPANY_OWNER_MISMATCH",
  "GENERATION_CONTRACT_SELECTED_SCENARIO_MISMATCH",
  "GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH",
  "GENERATION_CONTRACT_PACKAGE_STAGING_LINEAGE_MISMATCH",
  "GENERATION_CONTRACT_LINEAGE_MODE_INVALID",
  "GENERATION_EXECUTION_IDENTITY_MISMATCH",
  "AUTHORITATIVE_WORK_PACK_ATTEMPT_MISMATCH",
  "INVALID_GENERATION_SOURCE_METADATA",
  "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
] as const;

export type GenerationContractIdentityErrorCode =
  (typeof GENERATION_CONTRACT_IDENTITY_ERROR_CODES)[number];

export class GenerationContractIdentityError extends Error {
  readonly phase = "generation_contract" as const;
  readonly code: GenerationContractIdentityErrorCode;
  readonly source?: string;
  readonly details: readonly string[];

  constructor({
    code,
    message,
    source,
    details = [],
    cause,
  }: {
    code: GenerationContractIdentityErrorCode;
    message: string;
    source?: string;
    details?: readonly string[];
    cause?: unknown;
  }) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "GenerationContractIdentityError";
    this.code = code;
    this.source = source;
    this.details = [...details];
  }
}

export function isGenerationContractIdentityError(
  error: unknown
): error is GenerationContractIdentityError {
  return error instanceof GenerationContractIdentityError;
}

const nonEmptySourceStringSchema = z
  .string()
  .refine((value) => value.trim().length > 0, "Expected a non-empty string.");
const optionalSourceStringSchema = nonEmptySourceStringSchema.nullable();
const versionSchema = nonEmptySourceStringSchema;
const sha256Schema = z
  .string()
  .regex(/^[a-f0-9]{64}$/, "Expected a lowercase SHA-256 digest.");
const compatibilityHashSchema = nonEmptySourceStringSchema.nullable();
const normalizedIsoDateTimeSchema = z.string().refine((value) => {
  const parsed = new Date(value);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString() === value
  );
}, "Expected a normalized ISO-8601 UTC timestamp.");

const trustedEvaluatorSourceLedgerEntrySchema = z
  .object({
    id: nonEmptySourceStringSchema,
    sourceType: z.enum(TRUSTED_EVALUATOR_SOURCE_TYPES),
    sourcePath: nonEmptySourceStringSchema,
    statement: nonEmptySourceStringSchema,
  })
  .strict();

const selectedScenarioMetadataDescriptorSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("VALID"),
      availableGenerationRelevantFields: z.array(nonEmptySourceStringSchema),
    })
    .strict(),
  z
    .object({
      status: z.literal("ABSENT_LEGACY"),
      availableGenerationRelevantFields: z.tuple([]),
    })
    .strict(),
  z
    .object({
      status: z.literal("LEGACY_UNVERIFIABLE"),
      availableGenerationRelevantFields: z.tuple([]),
    })
    .strict(),
]);

export type SelectedScenarioMetadataDescriptor = z.infer<
  typeof selectedScenarioMetadataDescriptorSchema
>;

const selectedScenarioGenerationMetadataSchema = z
  .object({
    approvedEvaluationPlanHash: optionalSourceStringSchema.optional(),
    evaluationApproach: z
      .object({ id: nonEmptySourceStringSchema })
      .passthrough()
      .nullable()
      .optional(),
    evaluationApproachId: optionalSourceStringSchema.optional(),
    approachId: optionalSourceStringSchema.optional(),
    evaluationApproachLabel: optionalSourceStringSchema.optional(),
    evaluationTaskClass: optionalSourceStringSchema.optional(),
    taskClass: optionalSourceStringSchema.optional(),
    trustedEvaluatorSourceLedger: z
      .array(trustedEvaluatorSourceLedgerEntrySchema)
      .nullable()
      .optional(),
  })
  .passthrough();

const SELECTED_METADATA_GENERATION_RELEVANT_FIELDS = [
  "approvedEvaluationPlanHash",
  "evaluationApproach",
  "evaluationApproachId",
  "approachId",
  "evaluationApproachLabel",
  "evaluationTaskClass",
  "taskClass",
  "trustedEvaluatorSourceLedger",
] as const;

export type SelectedScenarioGenerationMetadataParseResult =
  | Readonly<{
      descriptor: Readonly<{
        status: "VALID";
        availableGenerationRelevantFields: readonly string[];
      }>;
      metadata: Readonly<Record<string, unknown>>;
    }>
  | Readonly<{
      descriptor: Readonly<{
        status: "ABSENT_LEGACY" | "LEGACY_UNVERIFIABLE";
        availableGenerationRelevantFields: readonly string[];
      }>;
      metadata: null;
    }>;

/**
 * Strict parser for the generation-relevant part of ScenarioSuggestion.aiMetadataJson.
 * A missing legacy payload is representable; malformed or structurally invalid
 * generation metadata is never converted to an empty object.
 */
export function parseSelectedScenarioGenerationMetadata(
  rawJson: string | null | undefined
): SelectedScenarioGenerationMetadataParseResult {
  if (rawJson === null || rawJson === undefined) {
    return deepFreeze({
      descriptor: {
        status: "ABSENT_LEGACY" as const,
        availableGenerationRelevantFields: [] as const,
      },
      metadata: null,
    }) as SelectedScenarioGenerationMetadataParseResult;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    throw invalidSourceMetadataError(
      "selected_scenario.aiMetadataJson",
      "Selected scenario generation metadata is not valid JSON.",
      error
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw invalidSourceMetadataError(
      "selected_scenario.aiMetadataJson",
      "Selected scenario generation metadata must be a JSON object."
    );
  }

  const validated = selectedScenarioGenerationMetadataSchema.safeParse(parsed);
  if (!validated.success) {
    throw invalidSourceMetadataError(
      "selected_scenario.aiMetadataJson",
      "Selected scenario generation metadata has invalid generation-relevant fields.",
      validated.error,
      validated.error.issues.map((issue) =>
        `${issue.path.join(".") || "<root>"}: ${issue.message}`
      )
    );
  }

  const availableGenerationRelevantFields =
    SELECTED_METADATA_GENERATION_RELEVANT_FIELDS.filter((field) =>
      Object.prototype.hasOwnProperty.call(validated.data, field)
    ).sort();
  if (availableGenerationRelevantFields.length === 0) {
    return deepFreeze({
      descriptor: {
        status: "LEGACY_UNVERIFIABLE" as const,
        availableGenerationRelevantFields: [] as const,
      },
      metadata: null,
    }) as SelectedScenarioGenerationMetadataParseResult;
  }

  return deepFreeze({
    descriptor: {
      status: "VALID" as const,
      // This field is an explicitly unordered set of available metadata keys.
      availableGenerationRelevantFields,
    },
    metadata: validated.data as Readonly<Record<string, unknown>>,
  }) as SelectedScenarioGenerationMetadataParseResult;
}

const currentSourceIdentitiesInputSchema = z
  .object({
    jobAnalysisId: nonEmptySourceStringSchema,
    companyProfileId: nonEmptySourceStringSchema,
    approvedJobContextHash:
      compatibilityHashSchema.optional().default(null),
  })
  .strict();

const currentJobFactsInputSchema = z
  .object({
    jobTitle: nonEmptySourceStringSchema,
    rawRoleFamily: nonEmptySourceStringSchema,
    seniority: nonEmptySourceStringSchema,
    sector: z.string().nullable().optional().default(null),
    companyContext: z.string().nullable().optional().default(null),
  })
  .strict();

const selectedHistoricalJobFactsInputSchema = z
  .object({
    rawRoleFamily: optionalSourceStringSchema.optional().default(null),
    seniority: optionalSourceStringSchema.optional().default(null),
  })
  .strict();

const selectedScenarioFactsInputSchema = z
  .object({
    selectedScenarioId: nonEmptySourceStringSchema,
    generationKey: nonEmptySourceStringSchema,
    selectedScenarioInputHash: compatibilityHashSchema.optional().default(null),
    aiMetadataJson: z.string().nullable(),
    title: nonEmptySourceStringSchema,
    variant: nonEmptySourceStringSchema,
    historicalEvaluationTaskClass:
      optionalSourceStringSchema.optional().default(null),
    historicalTaskClass:
      optionalSourceStringSchema.optional().default(null),
    scenarioType: nonEmptySourceStringSchema,
    problemContext: nonEmptySourceStringSchema,
    candidateTask: nonEmptySourceStringSchema,
    companyContext: z.string(),
    reportedProblems: z.array(z.string()),
    measuredSkillAreas: z.array(z.string()),
    testedSkills: z.array(z.string()),
    supportingSkills: z.array(z.string()),
    difficulty: optionalSourceStringSchema.optional().default(null),
    estimatedDurationMinutes: z.number().int().positive(),
    answerFields: z.array(z.string()),
    historicalJobFacts: selectedHistoricalJobFactsInputSchema
      .nullable()
      .optional()
      .default(null),
  })
  .strict();

export const generationContractPolicyBindingsSchema = z
  .object({
    scenarioWorkPackVersion: versionSchema,
    scenarioWorkPackEvaluationVersion: versionSchema,
    scenarioCaseSpecVersion: versionSchema,
    evaluatorContractVersion: versionSchema,
    evaluationFrameworkVersion: versionSchema,
    approvedEvaluationPlanSchemaVersion: versionSchema,
    evaluationApproachMaterialContractVersion: versionSchema,
    candidateEvidenceBudgetVersion: versionSchema,
    candidateEvidenceRedundancyVersion: versionSchema,
    trustedEvaluatorSourceLedgerVersion: versionSchema,
    roleCapabilityTaxonomyVersion: versionSchema,
    assessmentWorkModeResolverVersion: versionSchema,
    responseModeContractVersion: versionSchema,
    metricContractVersion: versionSchema,
    stagingPayloadVersion: versionSchema,
  })
  .strict();

export type GenerationContractPolicyBindings = z.infer<
  typeof generationContractPolicyBindingsSchema
>;

export const generationContractSecurityAndVisibilityBindingsSchema = z
  .object({
    candidateArtifactPolicyVersion: versionSchema,
    candidateArtifactEvidenceContractVersion: versionSchema,
    candidateArtifactSemanticGateVersion: versionSchema,
    logicalEvidenceIdentifierContractVersion: versionSchema,
    logicalEvidenceCanonicalizerVersion: versionSchema,
    questionEvidenceClosureVersion: versionSchema,
    evaluatorIntegrityVersion: versionSchema,
    repairPatchVersion: versionSchema,
    downloadEligibilityPolicyVersion: versionSchema,
  })
  .strict();

export type GenerationContractSecurityAndVisibilityBindings = z.infer<
  typeof generationContractSecurityAndVisibilityBindingsSchema
>;

const evaluationApproachDerivationSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("RESOLVED"),
      resolverVersion: versionSchema,
      source: z.enum([
        "DURABLE_SELECTED_SNAPSHOT",
        "CURRENT_APPROVED_PLAN_HASH_MATCH",
        "LEGACY_EXACT_CODE_REVIEW",
      ]),
      id: nonEmptySourceStringSchema,
      label: nonEmptySourceStringSchema,
      taskClass: nonEmptySourceStringSchema,
      expectedMaterialKinds: z.array(nonEmptySourceStringSchema),
      materialContractVersion: versionSchema,
    })
    .strict(),
  z
    .object({
      status: z.literal("UNRESOLVED"),
      resolverVersion: versionSchema,
      source: z.literal("UNRESOLVED"),
      id: z.null(),
      taskClass: z.null(),
    })
    .strict(),
]);

const materialContractDerivationSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("RESOLVED"),
      version: versionSchema,
      approachId: nonEmptySourceStringSchema,
      taskClass: nonEmptySourceStringSchema,
      requiredRawArtifactTypes: z.array(nonEmptySourceStringSchema),
      minimumRequiredArtifactCount: z.number().int().nonnegative(),
      requiresRequiredQuestionReference: z.boolean(),
    })
    .strict(),
  z
    .object({
      status: z.enum(["NOT_APPLICABLE", "UNRESOLVED"]),
      version: versionSchema,
      approachId: optionalSourceStringSchema,
    })
    .strict(),
]);

const canonicalRoleDerivationSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("RESOLVED"),
      resolverVersion: versionSchema,
      canonicalRoleFamilyId: nonEmptySourceStringSchema,
      source: nonEmptySourceStringSchema,
    })
    .strict(),
  z
    .object({
      status: z.literal("UNRESOLVED"),
      resolverVersion: versionSchema,
      canonicalRoleFamilyId: z.null(),
      source: z.literal("UNRESOLVED"),
    })
    .strict(),
]);

const taskClassDerivationSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("RESOLVED"),
      resolverVersion: versionSchema,
      taskClass: nonEmptySourceStringSchema,
      source: nonEmptySourceStringSchema,
    })
    .strict(),
  z
    .object({
      status: z.literal("UNRESOLVED"),
      resolverVersion: versionSchema,
      taskClass: z.null(),
      source: z.literal("UNRESOLVED"),
    })
    .strict(),
]);

const candidateEvidenceDifficultyDerivationSchema = z.discriminatedUnion(
  "status",
  [
    z
      .object({
        status: z.literal("RESOLVED"),
        resolverVersion: versionSchema,
        source: z.literal("SELECTED_SCENARIO_VARIANT"),
        value: nonEmptySourceStringSchema,
      })
      .strict(),
    z
      .object({
        status: z.literal("UNRESOLVED"),
        resolverVersion: versionSchema,
        source: z.literal("SELECTED_SCENARIO_VARIANT"),
        value: z.null(),
      })
      .strict(),
  ]
);

export const generationContractDeterministicDerivationsInputSchema = z
  .object({
    evaluationApproach: evaluationApproachDerivationSchema,
    materialContract: materialContractDerivationSchema,
    canonicalRole: canonicalRoleDerivationSchema,
    taskClass: taskClassDerivationSchema,
    candidateEvidenceDifficulty:
      candidateEvidenceDifficultyDerivationSchema,
  })
  .strict();

export type GenerationContractDeterministicDerivationsInput = z.infer<
  typeof generationContractDeterministicDerivationsInputSchema
>;

const generationContractSnapshotBuildInputSchema = z
  .object({
    currentSourceIdentities: currentSourceIdentitiesInputSchema,
    currentJobFacts: currentJobFactsInputSchema,
    approvedEvaluationPlanJson: z.string().nullable(),
    selectedScenarioFacts: selectedScenarioFactsInputSchema,
    trustedEvaluatorSourceLedger: z.array(
      trustedEvaluatorSourceLedgerEntrySchema
    ),
    policyBindings: generationContractPolicyBindingsSchema,
    securityAndVisibilityBindings:
      generationContractSecurityAndVisibilityBindingsSchema,
    deterministicDerivations:
      generationContractDeterministicDerivationsInputSchema,
  })
  .strict();

type GenerationContractSnapshotBuildInputData = z.input<
  typeof generationContractSnapshotBuildInputSchema
>;

export type GenerationContractSnapshotBuildInput = Omit<
  GenerationContractSnapshotBuildInputData,
  "trustedEvaluatorSourceLedger"
> & {
  trustedEvaluatorSourceLedger: readonly GenerationContractSnapshotBuildInputData["trustedEvaluatorSourceLedger"][number][];
};

const approvedPlanSemanticFactsSchema = z
  .object({
    schemaVersion: z.literal(APPROVED_EVALUATION_PLAN_SCHEMA_VERSION),
    catalogVersion: z.literal(EVALUATION_FRAMEWORK_VERSION),
    evaluationIntent: z.enum(EVALUATION_INTENTS),
    measurementAreaIds: z
      .array(nonEmptySourceStringSchema)
      .min(3)
      .max(8),
    customMeasurementAreas: z
      .array(
        z
          .object({
            id: nonEmptySourceStringSchema,
            label: nonEmptySourceStringSchema,
            description: z.string().nullable(),
          })
          .strict()
      )
      .max(5),
    priorityIds: z.array(nonEmptySourceStringSchema).min(3).max(6),
    approachId: nonEmptySourceStringSchema,
    customApproach: z
      .object({
        label: nonEmptySourceStringSchema,
        description: nonEmptySourceStringSchema,
      })
      .strict()
      .nullable(),
    durationMinutes: z.number().int().min(8).max(90),
    depth: z.enum(EVALUATION_DEPTHS),
    companyNotes: z.string().nullable(),
  })
  .strict();

export type ApprovedPlanSemanticFacts = z.infer<
  typeof approvedPlanSemanticFactsSchema
>;

const approvedPlanSnapshotSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("PRESENT"),
      semanticFacts: approvedPlanSemanticFactsSchema,
      audit: z
        .object({
          approvedJobAnalysisId: nonEmptySourceStringSchema,
          approvedBy: nonEmptySourceStringSchema,
          approvedAt: normalizedIsoDateTimeSchema,
          sourceAiPlanRunId: nonEmptySourceStringSchema,
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      status: z.literal("SOURCE_ABSENT"),
      semanticFacts: z.null(),
      audit: z.null(),
    })
    .strict(),
]);

const currentSourceIdentitiesSchema = z
  .object({
    jobAnalysisId: nonEmptySourceStringSchema,
    companyProfileId: nonEmptySourceStringSchema,
    approvedJobContextHash: compatibilityHashSchema,
    currentApprovedPlanSource: z
      .object({
        state: z.enum(["PRESENT", "SOURCE_ABSENT"]),
        planInputHash: compatibilityHashSchema,
        rawCompatibilityHash: compatibilityHashSchema,
        canonicalSemanticHash: sha256Schema.nullable(),
        canonicalSemanticHashVersion: z.literal(
          APPROVED_PLAN_SEMANTIC_HASH_VERSION
        ),
      })
      .strict(),
    selectedScenarioSource: z
      .object({
        selectedScenarioId: nonEmptySourceStringSchema,
        generationKey: nonEmptySourceStringSchema,
        selectedScenarioInputHash: compatibilityHashSchema,
        historicalApprovedPlanHash: compatibilityHashSchema,
        metadata: selectedScenarioMetadataDescriptorSchema,
      })
      .strict(),
    trustedEvaluatorSourceLedger: z
      .object({
        version: z.literal(TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION),
        identity: nonEmptySourceStringSchema,
        sourceRefIds: z.array(nonEmptySourceStringSchema),
        entries: z.array(trustedEvaluatorSourceLedgerEntrySchema),
      })
      .strict(),
  })
  .strict();

const currentJobFactsSchema = currentJobFactsInputSchema.extend({
  sourceJobAnalysisId: nonEmptySourceStringSchema,
}).strict();

const selectedScenarioFactsSchema = selectedScenarioFactsInputSchema
  .omit({ aiMetadataJson: true })
  .extend({
    selectedScenarioId: nonEmptySourceStringSchema,
    generationKey: nonEmptySourceStringSchema,
    selectedScenarioInputHash: compatibilityHashSchema,
    historicalApprovedPlanHash: compatibilityHashSchema,
  })
  .strict();

const exactComparisonSchema = z
  .object({
    status: z.enum(GENERATION_SOURCE_COMPARISON_STATUSES),
    leftSource: nonEmptySourceStringSchema,
    rightSource: nonEmptySourceStringSchema,
  })
  .strict();

const unresolvedSourceStatesSchema = z
  .object({
    currentJobVsApprovedPlanJobIdentity: exactComparisonSchema,
    currentVsSelectedApprovedPlanRawIdentity: exactComparisonSchema,
    currentVsSelectedRoleFamily: exactComparisonSchema,
    currentVsSelectedSeniority: exactComparisonSchema,
    approvedVsSelectedDuration: exactComparisonSchema,
    approvedPlanAuthority: z.literal("UNRESOLVED_AUTHORITY"),
    roleAndSeniorityAuthority: z.literal("UNRESOLVED_AUTHORITY"),
    effectiveDurationAuthority: z.literal("UNRESOLVED_AUTHORITY"),
    exactQuestionCountAuthority: z
      .object({
        status: z.literal("UNRESOLVED_AUTHORITY"),
        selectedAnswerFieldCount: z.number().int().nonnegative(),
      })
      .strict(),
    selectedMetadataStatus: selectedScenarioMetadataDescriptorSchema,
  })
  .strict();

const deterministicDerivationsSchema =
  generationContractDeterministicDerivationsInputSchema
    .extend({
      selectedAnswerFieldCount: z
        .object({
          version: z.literal(SELECTED_ANSWER_FIELD_COUNT_DERIVATION_VERSION),
          source: z.literal("SELECTED_SCENARIO_ANSWER_FIELDS"),
          value: z.number().int().nonnegative(),
        })
        .strict(),
    })
    .strict();

const generationContractIdentitySchema = z
  .object({
    version: z.literal(GENERATION_CONTRACT_SNAPSHOT_VERSION),
    canonicalHashVersion: z.literal(
      GENERATION_CONTRACT_CANONICAL_HASH_VERSION
    ),
    semanticHashVersion: z.literal(
      GENERATION_CONTRACT_SEMANTIC_HASH_VERSION
    ),
    snapshotHashVersion: z.literal(
      GENERATION_CONTRACT_SNAPSHOT_HASH_VERSION
    ),
    semanticHash: sha256Schema,
    snapshotHash: sha256Schema,
  })
  .strict();

const generationContractExcludedDataSchema = z
  .object({
    policyVersion: z.literal(
      GENERATION_CONTRACT_EXCLUDED_DATA_POLICY_VERSION
    ),
    fields: z.tuple([
      z.literal("GENERATED_ARTIFACTS"),
      z.literal("GENERATED_MATERIAL_CONTENT"),
      z.literal("GENERATED_CANDIDATE_DELIVERABLES"),
      z.literal("GENERATED_QUESTIONS"),
      z.literal("GENERATED_RUBRICS"),
      z.literal("GENERATED_EXPECTED_FINDINGS"),
      z.literal("GENERATED_BUSINESS_RULE_MEANINGS"),
      z.literal("GENERATED_DISQUALIFIERS"),
      z.literal("GENERATED_CANDIDATE_BRIEF"),
      z.literal("PROVIDER_RAW_OUTPUT"),
      z.literal("FINAL_CASE_PACK"),
      z.literal("FINAL_PUBLIC_PACK"),
      z.literal("FINAL_EVALUATOR_PACK"),
      z.literal("SCENARIO_PACKAGE_ID"),
      z.literal("CASE_HASH"),
      z.literal("PACK_HASH"),
      z.literal("WORK_PACK_ATTEMPT_ID"),
      z.literal("RETRY_COUNTERS"),
      z.literal("FLIGHT_LEASES"),
      z.literal("DEBUG_EVENT_IDS"),
      z.literal("CACHE_STATUS"),
      z.literal("EXECUTION_PROVIDER"),
      z.literal("EXECUTION_MODEL"),
      z.literal("RUNTIME_REQUEST_IDS"),
      z.literal("EXECUTION_ONLY_TIMESTAMPS"),
    ]),
  })
  .strict();

const FIXED_GENERATION_CONTRACT_EXCLUDED_DATA = {
  policyVersion: GENERATION_CONTRACT_EXCLUDED_DATA_POLICY_VERSION,
  fields: GENERATION_CONTRACT_EXCLUDED_DATA,
} as const;

export const generationContractSnapshotSchema = z
  .object({
    contractIdentity: generationContractIdentitySchema,
    currentSourceIdentities: currentSourceIdentitiesSchema,
    currentJobFacts: currentJobFactsSchema,
    approvedPlan: approvedPlanSnapshotSchema,
    selectedScenarioFacts: selectedScenarioFactsSchema,
    policyBindings: generationContractPolicyBindingsSchema,
    deterministicDerivations: deterministicDerivationsSchema,
    unresolvedSourceStates: unresolvedSourceStatesSchema,
    securityAndVisibilityBindings:
      generationContractSecurityAndVisibilityBindingsSchema,
    excludedData: generationContractExcludedDataSchema,
  })
  .strict();

type GenerationContractSnapshotData = z.infer<
  typeof generationContractSnapshotSchema
>;

export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly (infer U)[]
    ? readonly DeepReadonly<U>[]
    : T extends object
      ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
      : T;

export type GenerationContractSnapshot =
  DeepReadonly<GenerationContractSnapshotData>;

export const generationExecutionConfigurationSchema = z
  .object({
    provider: nonEmptySourceStringSchema,
    model: nonEmptySourceStringSchema,
    promptVersion: versionSchema,
    providerJsonSchemaVersion: versionSchema,
    rawWorkPackSchemaVersion: versionSchema,
    compilerVersion: versionSchema,
    validatorVersion: versionSchema,
    validationMode: nonEmptySourceStringSchema,
    artifactPlannerVersion: versionSchema,
    workPackContextVersion: versionSchema,
    assessmentBlueprintVersion: versionSchema,
    materialComplexityVersion: versionSchema,
    materialRequirementsVersion: versionSchema,
    scenarioWorkPackEvaluationVersion: versionSchema,
    candidatePresentationRepairVersion: versionSchema,
    creativeWorkSamplePlannerVersion: versionSchema,
    workActivityExtractorVersion: versionSchema,
    workSampleFormatMatrixVersion: versionSchema,
    workSampleSoftCriticVersion: versionSchema,
    domainLeakageGuardVersion: versionSchema,
    storyFirstScenarioContractVersion: versionSchema,
  })
  .strict();

export type GenerationExecutionConfiguration = z.infer<
  typeof generationExecutionConfigurationSchema
>;

export const generationExecutionIdentitySchema = z
  .object({
    version: z.literal(GENERATION_EXECUTION_IDENTITY_VERSION),
    hashVersion: z.literal(GENERATION_EXECUTION_IDENTITY_HASH_VERSION),
    hash: sha256Schema,
    configuration: generationExecutionConfigurationSchema,
  })
  .strict();

type GenerationExecutionIdentityData = z.infer<
  typeof generationExecutionIdentitySchema
>;

export type GenerationExecutionIdentity =
  DeepReadonly<GenerationExecutionIdentityData>;

export const generationContractExecutionBindingSchema = z
  .object({
    version: z.literal(GENERATION_CONTRACT_EXECUTION_BINDING_VERSION),
    snapshotHash: sha256Schema,
    executionIdentityHash: sha256Schema,
    inputFingerprint: sha256Schema,
    stagingIdentityKey: nonEmptySourceStringSchema,
    flightIdentityKey: nonEmptySourceStringSchema,
  })
  .strict();

type GenerationContractExecutionBindingData = z.infer<
  typeof generationContractExecutionBindingSchema
>;

export type GenerationContractExecutionBinding =
  DeepReadonly<GenerationContractExecutionBindingData>;

/**
 * Builds the immutable source contract once. The build order is intentionally:
 * source parsing -> compatibility hashes -> semantic payload/hash -> exact
 * provenance payload/hash. Provider output and execution configuration are not
 * accepted by this API.
 */
export function buildGenerationContractSnapshot(
  rawInput: GenerationContractSnapshotBuildInput
): GenerationContractSnapshot {
  const input = parseBuildInput(rawInput);
  const selectedMetadata = parseSelectedScenarioGenerationMetadata(
    input.selectedScenarioFacts.aiMetadataJson
  );
  const selectedMetadataDescriptor =
    selectedScenarioMetadataDescriptorSchema.parse(
      selectedMetadata.descriptor
    );
  const approvedPlan = parseApprovedPlanSource(
    input.approvedEvaluationPlanJson
  );
  const canonicalTrustedLedger = canonicalizeTrustedEvaluatorSourceLedger(
    input.trustedEvaluatorSourceLedger
  );
  const trustedLedgerIdentity = buildTrustedEvaluatorSourceLedgerIdentity(
    canonicalTrustedLedger
  );
  const trustedLedgerSourceRefIds = stableUniqueStrings(
    canonicalTrustedLedger.map((entry) => entry.id)
  );

  if (
    input.policyBindings.trustedEvaluatorSourceLedgerVersion !==
    TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION
  ) {
    throw invalidSourceMetadataError(
      "policyBindings.trustedEvaluatorSourceLedgerVersion",
      "Trusted evaluator source-ledger policy version does not match the ledger identity algorithm."
    );
  }

  const selectedHistoricalPlanHash =
    selectedMetadata.metadata &&
    typeof selectedMetadata.metadata.approvedEvaluationPlanHash === "string"
      ? selectedMetadata.metadata.approvedEvaluationPlanHash
      : null;
  const selectedAnswerFieldCount =
    input.selectedScenarioFacts.answerFields.length;

  const currentSourceIdentities = {
    jobAnalysisId: input.currentSourceIdentities.jobAnalysisId,
    companyProfileId: input.currentSourceIdentities.companyProfileId,
    approvedJobContextHash:
      input.currentSourceIdentities.approvedJobContextHash,
    currentApprovedPlanSource: {
      state: approvedPlan.status,
      planInputHash:
        approvedPlan.status === "PRESENT"
          ? approvedPlan.planInputHash
          : null,
      rawCompatibilityHash:
        approvedPlan.status === "PRESENT"
          ? approvedPlan.rawCompatibilityHash
          : null,
      canonicalSemanticHash:
        approvedPlan.status === "PRESENT"
          ? approvedPlan.canonicalSemanticHash
          : null,
      canonicalSemanticHashVersion: APPROVED_PLAN_SEMANTIC_HASH_VERSION,
    },
    selectedScenarioSource: {
      selectedScenarioId:
        input.selectedScenarioFacts.selectedScenarioId,
      generationKey: input.selectedScenarioFacts.generationKey,
      selectedScenarioInputHash:
        input.selectedScenarioFacts.selectedScenarioInputHash,
      historicalApprovedPlanHash: selectedHistoricalPlanHash,
      metadata: selectedMetadataDescriptor,
    },
    trustedEvaluatorSourceLedger: {
      version: TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
      identity: trustedLedgerIdentity,
      // Ref IDs are an explicitly unordered set.
      sourceRefIds: trustedLedgerSourceRefIds,
      entries: canonicalTrustedLedger,
    },
  } satisfies z.input<typeof currentSourceIdentitiesSchema>;

  const currentJobFacts = {
    sourceJobAnalysisId: input.currentSourceIdentities.jobAnalysisId,
    ...input.currentJobFacts,
  };
  const approvedPlanSnapshot =
    approvedPlan.status === "PRESENT"
      ? {
          status: "PRESENT" as const,
          semanticFacts: approvedPlan.semanticFacts,
          audit: approvedPlan.audit,
        }
      : {
          status: "SOURCE_ABSENT" as const,
          semanticFacts: null,
          audit: null,
        };
  const selectedScenarioFacts = {
    ...input.selectedScenarioFacts,
    selectedScenarioInputHash:
      input.selectedScenarioFacts.selectedScenarioInputHash,
    historicalApprovedPlanHash: selectedHistoricalPlanHash,
  };
  delete (
    selectedScenarioFacts as Partial<typeof selectedScenarioFacts>
  ).aiMetadataJson;

  const deterministicDerivations = {
    ...input.deterministicDerivations,
    selectedAnswerFieldCount: {
      version: SELECTED_ANSWER_FIELD_COUNT_DERIVATION_VERSION,
      source: "SELECTED_SCENARIO_ANSWER_FIELDS" as const,
      value: selectedAnswerFieldCount,
    },
  };
  const unresolvedSourceStates = buildUnresolvedSourceStates({
    currentJobAnalysisId: input.currentSourceIdentities.jobAnalysisId,
    approvedPlan: approvedPlanSnapshot,
    currentApprovedPlanRawHash:
      currentSourceIdentities.currentApprovedPlanSource.rawCompatibilityHash,
    selectedHistoricalPlanHash,
    currentJobFacts,
    selectedScenarioFacts,
    metadata: selectedMetadataDescriptor,
    selectedAnswerFieldCount,
  });

  const semanticPayload = buildSemanticPayload({
    currentJobFacts,
    approvedPlan: approvedPlanSnapshot,
    selectedScenarioFacts,
    policyBindings: input.policyBindings,
    deterministicDerivations,
    unresolvedSourceStates,
    securityAndVisibilityBindings:
      input.securityAndVisibilityBindings,
    excludedData: FIXED_GENERATION_CONTRACT_EXCLUDED_DATA,
    trustedEvaluatorSourceLedgerIdentity: trustedLedgerIdentity,
  });
  const semanticHash = hashCanonicalPayload(
    GENERATION_CONTRACT_SEMANTIC_HASH_VERSION,
    semanticPayload
  );

  const exactSnapshotPayload = {
    contractVersion: GENERATION_CONTRACT_SNAPSHOT_VERSION,
    canonicalHashVersion: GENERATION_CONTRACT_CANONICAL_HASH_VERSION,
    semanticHashVersion: GENERATION_CONTRACT_SEMANTIC_HASH_VERSION,
    snapshotHashVersion: GENERATION_CONTRACT_SNAPSHOT_HASH_VERSION,
    semanticHash,
    currentSourceIdentities,
    currentJobFacts,
    approvedPlan: approvedPlanSnapshot,
    selectedScenarioFacts,
    policyBindings: input.policyBindings,
    deterministicDerivations,
    unresolvedSourceStates,
    securityAndVisibilityBindings:
      input.securityAndVisibilityBindings,
    excludedData: FIXED_GENERATION_CONTRACT_EXCLUDED_DATA,
  };
  const snapshotHash = hashCanonicalPayload(
    GENERATION_CONTRACT_SNAPSHOT_HASH_VERSION,
    exactSnapshotPayload
  );

  const snapshot = generationContractSnapshotSchema.parse({
    contractIdentity: {
      version: GENERATION_CONTRACT_SNAPSHOT_VERSION,
      canonicalHashVersion: GENERATION_CONTRACT_CANONICAL_HASH_VERSION,
      semanticHashVersion: GENERATION_CONTRACT_SEMANTIC_HASH_VERSION,
      snapshotHashVersion: GENERATION_CONTRACT_SNAPSHOT_HASH_VERSION,
      semanticHash,
      snapshotHash,
    },
    currentSourceIdentities,
    currentJobFacts,
    approvedPlan: approvedPlanSnapshot,
    selectedScenarioFacts,
    policyBindings: input.policyBindings,
    deterministicDerivations,
    unresolvedSourceStates,
    securityAndVisibilityBindings:
      input.securityAndVisibilityBindings,
    excludedData: FIXED_GENERATION_CONTRACT_EXCLUDED_DATA,
  });
  return deepFreeze(snapshot) as GenerationContractSnapshot;
}

export function buildGenerationExecutionIdentity(
  rawConfiguration: GenerationExecutionConfiguration
): GenerationExecutionIdentity {
  const configuration =
    generationExecutionConfigurationSchema.parse(rawConfiguration);
  const hash = hashCanonicalPayload(
    GENERATION_EXECUTION_IDENTITY_HASH_VERSION,
    {
      version: GENERATION_EXECUTION_IDENTITY_VERSION,
      configuration,
    }
  );
  return deepFreeze(
    generationExecutionIdentitySchema.parse({
      version: GENERATION_EXECUTION_IDENTITY_VERSION,
      hashVersion: GENERATION_EXECUTION_IDENTITY_HASH_VERSION,
      hash,
      configuration,
    })
  ) as GenerationExecutionIdentity;
}

/**
 * Staging and single-flight share this exact boundary. Attempt IDs, leases and
 * retry counters are intentionally absent.
 */
export function buildGenerationContractExecutionBinding({
  snapshotHash,
  executionIdentityHash,
}: {
  snapshotHash: string;
  executionIdentityHash: string;
}): GenerationContractExecutionBinding {
  const parsed = z
    .object({
      snapshotHash: sha256Schema,
      executionIdentityHash: sha256Schema,
    })
    .strict()
    .parse({ snapshotHash, executionIdentityHash });
  const inputFingerprint = hashCanonicalPayload(
    GENERATION_CONTRACT_EXECUTION_BINDING_VERSION,
    parsed
  );
  return deepFreeze(
    generationContractExecutionBindingSchema.parse({
      version: GENERATION_CONTRACT_EXECUTION_BINDING_VERSION,
      ...parsed,
      inputFingerprint,
      stagingIdentityKey: `${GENERATION_CONTRACT_EXECUTION_BINDING_VERSION}:staging:${inputFingerprint}`,
      flightIdentityKey: `${GENERATION_CONTRACT_EXECUTION_BINDING_VERSION}:flight:${inputFingerprint}`,
    })
  ) as GenerationContractExecutionBinding;
}

export function parseGenerationContractExecutionBinding(
  value: unknown
): GenerationContractExecutionBinding {
  if (!value) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "New package generation requires a snapshot/execution identity binding.",
    });
  }
  const parsed = generationContractExecutionBindingSchema.safeParse(value);
  if (!parsed.success) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "New package generation has an invalid snapshot/execution identity binding.",
      details: parsed.error.issues.map((issue) =>
        `${issue.path.join(".") || "<root>"}: ${issue.message}`
      ),
      cause: parsed.error,
    });
  }
  const expected = buildGenerationContractExecutionBinding({
    snapshotHash: parsed.data.snapshotHash,
    executionIdentityHash: parsed.data.executionIdentityHash,
  });
  if (
    expected.inputFingerprint !== parsed.data.inputFingerprint ||
    expected.stagingIdentityKey !== parsed.data.stagingIdentityKey ||
    expected.flightIdentityKey !== parsed.data.flightIdentityKey
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_EXECUTION_IDENTITY_MISMATCH",
      message:
        "Generation snapshot/execution binding does not match its staging and flight identities.",
    });
  }
  return deepFreeze(parsed.data) as GenerationContractExecutionBinding;
}

export function parseGenerationContractSnapshot(
  value: unknown
): GenerationContractSnapshot {
  assertSupportedSnapshotVersion(value);
  const parsed = generationContractSnapshotSchema.safeParse(value);
  if (!parsed.success) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
      message: "Generation contract snapshot payload is structurally invalid.",
      details: parsed.error.issues.map((issue) =>
        `${issue.path.join(".") || "<root>"}: ${issue.message}`
      ),
      cause: parsed.error,
    });
  }
  const snapshot = parsed.data;
  verifyGenerationContractSnapshot(snapshot);
  return deepFreeze(snapshot) as GenerationContractSnapshot;
}

export function verifyGenerationContractSnapshot(
  snapshot: GenerationContractSnapshotData | GenerationContractSnapshot
): void {
  assertSupportedSnapshotVersion(snapshot);
  const validation = generationContractSnapshotSchema.safeParse(snapshot);
  if (!validation.success) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
      message: "Generation contract snapshot payload is structurally invalid.",
      details: validation.error.issues.map((issue) =>
        `${issue.path.join(".") || "<root>"}: ${issue.message}`
      ),
      cause: validation.error,
    });
  }
  const parsed = validation.data;
  verifySnapshotInternalDerivations(parsed);
  const expectedSemanticHash = hashCanonicalPayload(
    GENERATION_CONTRACT_SEMANTIC_HASH_VERSION,
    buildSemanticPayload({
      currentJobFacts: parsed.currentJobFacts,
      approvedPlan: parsed.approvedPlan,
      selectedScenarioFacts: parsed.selectedScenarioFacts,
      policyBindings: parsed.policyBindings,
      deterministicDerivations: parsed.deterministicDerivations,
      unresolvedSourceStates: parsed.unresolvedSourceStates,
      securityAndVisibilityBindings:
        parsed.securityAndVisibilityBindings,
      excludedData: parsed.excludedData,
      trustedEvaluatorSourceLedgerIdentity:
        parsed.currentSourceIdentities.trustedEvaluatorSourceLedger.identity,
    })
  );
  if (expectedSemanticHash !== parsed.contractIdentity.semanticHash) {
    throw snapshotHashMismatch(
      "Generation contract semantic hash does not match the snapshot payload."
    );
  }

  const expectedSnapshotHash = hashCanonicalPayload(
    GENERATION_CONTRACT_SNAPSHOT_HASH_VERSION,
    exactSnapshotPayloadFromSnapshot(parsed)
  );
  if (expectedSnapshotHash !== parsed.contractIdentity.snapshotHash) {
    throw snapshotHashMismatch(
      "Generation contract snapshot hash does not match the exact provenance payload."
    );
  }
  // Verification is also the mutation barrier for recovered or staged values.
  deepFreeze(snapshot);
}

function verifySnapshotInternalDerivations(
  snapshot: GenerationContractSnapshotData
): void {
  const sourcePlan =
    snapshot.currentSourceIdentities.currentApprovedPlanSource;
  if (
    (snapshot.approvedPlan.status === "PRESENT") !==
    (sourcePlan.state === "PRESENT")
  ) {
    throw snapshotHashMismatch(
      "Approved-plan source state does not match the snapshot facts."
    );
  }
  if (snapshot.approvedPlan.status === "PRESENT") {
    const expectedApprovedPlanSemanticHash =
      buildApprovedPlanSemanticHash(
        snapshot.approvedPlan.semanticFacts
      );
    if (
      sourcePlan.canonicalSemanticHash !==
      expectedApprovedPlanSemanticHash
    ) {
      throw snapshotHashMismatch(
        "Canonical approved-plan semantic hash does not match its semantic facts."
      );
    }
  } else if (
    sourcePlan.planInputHash !== null ||
    sourcePlan.rawCompatibilityHash !== null ||
    sourcePlan.canonicalSemanticHash !== null
  ) {
    throw snapshotHashMismatch(
      "Absent approved-plan source carries unexpected plan identities."
    );
  }

  if (
    snapshot.currentJobFacts.sourceJobAnalysisId !==
    snapshot.currentSourceIdentities.jobAnalysisId
  ) {
    throw snapshotHashMismatch(
      "Current job facts do not match their source identity."
    );
  }
  const selectedSource =
    snapshot.currentSourceIdentities.selectedScenarioSource;
  if (
    selectedSource.selectedScenarioId !==
      snapshot.selectedScenarioFacts.selectedScenarioId ||
    selectedSource.generationKey !==
      snapshot.selectedScenarioFacts.generationKey ||
    selectedSource.selectedScenarioInputHash !==
      snapshot.selectedScenarioFacts.selectedScenarioInputHash ||
    selectedSource.historicalApprovedPlanHash !==
      snapshot.selectedScenarioFacts.historicalApprovedPlanHash
  ) {
    throw snapshotHashMismatch(
      "Selected scenario facts do not match their source identities."
    );
  }

  const selectedAnswerFieldCount =
    snapshot.selectedScenarioFacts.answerFields.length;
  if (
    snapshot.deterministicDerivations.selectedAnswerFieldCount.value !==
      selectedAnswerFieldCount ||
    snapshot.unresolvedSourceStates.exactQuestionCountAuthority
      .selectedAnswerFieldCount !== selectedAnswerFieldCount
  ) {
    throw snapshotHashMismatch(
      "Selected answer-field count does not match the selected source array."
    );
  }

  const ledger =
    snapshot.currentSourceIdentities.trustedEvaluatorSourceLedger;
  const canonicalLedger = canonicalizeTrustedEvaluatorSourceLedger(
    ledger.entries
  );
  if (
    ledger.version !== TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION ||
    snapshot.policyBindings.trustedEvaluatorSourceLedgerVersion !==
      TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION ||
    ledger.identity !==
      buildTrustedEvaluatorSourceLedgerIdentity(canonicalLedger) ||
    canonicalGenerationContractStringify(ledger.entries) !==
      canonicalGenerationContractStringify(canonicalLedger) ||
    canonicalGenerationContractStringify(ledger.sourceRefIds) !==
      canonicalGenerationContractStringify(
        stableUniqueStrings(canonicalLedger.map((entry) => entry.id))
      )
  ) {
    throw snapshotHashMismatch(
      "Trusted evaluator source-ledger identity is not canonical."
    );
  }

  const expectedUnresolvedStates = buildUnresolvedSourceStates({
    currentJobAnalysisId:
      snapshot.currentSourceIdentities.jobAnalysisId,
    approvedPlan: snapshot.approvedPlan,
    currentApprovedPlanRawHash: sourcePlan.rawCompatibilityHash,
    selectedHistoricalPlanHash:
      selectedSource.historicalApprovedPlanHash,
    currentJobFacts: snapshot.currentJobFacts,
    selectedScenarioFacts: snapshot.selectedScenarioFacts,
    metadata: selectedSource.metadata,
    selectedAnswerFieldCount,
  });
  if (
    canonicalGenerationContractStringify(expectedUnresolvedStates) !==
    canonicalGenerationContractStringify(
      snapshot.unresolvedSourceStates
    )
  ) {
    throw snapshotHashMismatch(
      "Generation source comparison states are not mechanically reproducible."
    );
  }

  if (
    canonicalGenerationContractStringify(snapshot.excludedData) !==
    canonicalGenerationContractStringify(
      FIXED_GENERATION_CONTRACT_EXCLUDED_DATA
    )
  ) {
    throw snapshotHashMismatch(
      "Generation contract excluded-data policy is invalid."
    );
  }
}

export function parseGenerationExecutionIdentity(
  value: unknown
): GenerationExecutionIdentity {
  const validation = generationExecutionIdentitySchema.safeParse(value);
  if (!validation.success) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_EXECUTION_IDENTITY_MISMATCH",
      message: "Generation execution identity is missing or invalid.",
      details: validation.error.issues.map((issue) =>
        `${issue.path.join(".") || "<root>"}: ${issue.message}`
      ),
      cause: validation.error,
    });
  }
  const parsed = validation.data;
  const expected = buildGenerationExecutionIdentity(parsed.configuration);
  if (expected.hash !== parsed.hash) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_EXECUTION_IDENTITY_MISMATCH",
      message:
        "Generation execution identity hash does not match its configuration.",
    });
  }
  return deepFreeze(parsed) as GenerationExecutionIdentity;
}

export function assertGenerationContractBoundaryBinding({
  snapshot,
  expectedSnapshotHash,
  executionIdentity,
  expectedExecutionIdentityHash,
}: {
  snapshot: unknown;
  expectedSnapshotHash: string;
  executionIdentity: unknown;
  expectedExecutionIdentityHash: string;
}): Readonly<{
  snapshot: GenerationContractSnapshot;
  executionIdentity: GenerationExecutionIdentity;
}> {
  if (!snapshot) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_MISSING",
      message: "Generation contract snapshot is required at this boundary.",
    });
  }
  const parsedSnapshot = parseGenerationContractSnapshot(snapshot);
  if (parsedSnapshot.contractIdentity.snapshotHash !== expectedSnapshotHash) {
    throw snapshotHashMismatch(
      "Generation contract snapshot does not match the boundary binding."
    );
  }
  const parsedExecutionIdentity =
    parseGenerationExecutionIdentity(executionIdentity);
  if (
    parsedExecutionIdentity.hash !== expectedExecutionIdentityHash
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_EXECUTION_IDENTITY_MISMATCH",
      message:
        "Generation execution identity does not match the boundary binding.",
    });
  }
  return deepFreeze({
    snapshot: parsedSnapshot,
    executionIdentity: parsedExecutionIdentity,
  });
}

const SNAPSHOT_IDENTITY_REPAIR_KEYS = new Set([
  "generationContract",
  "generationContractSnapshot",
  "generationContractVersion",
  "generationContractSemanticHash",
  "generationContractSnapshotHash",
  "generationExecutionIdentity",
  "generationExecutionIdentityHash",
  "contractIdentity",
]);

const SNAPSHOT_SECTION_REPAIR_KEYS = new Set([
  "currentSourceIdentities",
  "currentJobFacts",
  "approvedPlan",
  "selectedScenarioFacts",
  "policyBindings",
  "deterministicDerivations",
  "unresolvedSourceStates",
  "securityAndVisibilityBindings",
  "excludedData",
]);

/**
 * Provider repair payloads are output-only. Snapshot-owned paths are rejected
 * before any repair merge, even if a future provider schema becomes permissive.
 */
export function assertNoGenerationContractMutationPayload(
  value: unknown
): void {
  const found = findForbiddenRepairEnvelopePath(value);
  if (!found) return;
  throw new GenerationContractIdentityError({
    code: "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED",
    message:
      "Repair payload attempted to include generation-contract-owned data.",
    source: found,
  });
}

export function hashApprovedPlanRawJsonCompatibility(rawJson: string): string {
  return sha256Text(rawJson);
}

export function buildApprovedPlanSemanticHash(
  semanticFacts: ApprovedPlanSemanticFacts
): string {
  return hashCanonicalPayload(
    APPROVED_PLAN_SEMANTIC_HASH_VERSION,
    approvedPlanSemanticFactsSchema.parse(semanticFacts)
  );
}

/**
 * Canonical JSON used by this contract:
 * - object keys are sorted;
 * - array order is preserved;
 * - null is retained;
 * - absent/undefined object properties are omitted;
 * - undefined array elements and non-JSON values are rejected;
 * - Date values are normalized to ISO-8601 UTC.
 *
 * Snapshot schemas normalize optional contract fields to explicit null before
 * hashing, so callers cannot accidentally vary a contract by omitting them.
 */
export function canonicalGenerationContractStringify(value: unknown): string {
  return JSON.stringify(
    canonicalGenerationContractValue(value, "$", new Set<object>())
  );
}

function parseBuildInput(rawInput: GenerationContractSnapshotBuildInput) {
  const parsed = generationContractSnapshotBuildInputSchema.safeParse(rawInput);
  if (parsed.success) return parsed.data;
  throw invalidSourceMetadataError(
    "generation_contract_source_input",
    "Generation contract source input is structurally invalid.",
    parsed.error,
    parsed.error.issues.map((issue) =>
      `${issue.path.join(".") || "<root>"}: ${issue.message}`
    )
  );
}

type ParsedApprovedPlanSource =
  | Readonly<{
      status: "PRESENT";
      semanticFacts: ApprovedPlanSemanticFacts;
      audit: {
        approvedJobAnalysisId: string;
        approvedBy: string;
        approvedAt: string;
        sourceAiPlanRunId: string;
      };
      planInputHash: string;
      rawCompatibilityHash: string;
      canonicalSemanticHash: string;
    }>
  | Readonly<{
      status: "SOURCE_ABSENT";
    }>;

function parseApprovedPlanSource(
  rawJson: string | null
): ParsedApprovedPlanSource {
  if (rawJson === null) return { status: "SOURCE_ABSENT" };
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch (error) {
    throw invalidSourceMetadataError(
      "jobAnalysis.approvedEvaluationPlanJson",
      "Current approved evaluation-plan JSON is malformed.",
      error
    );
  }
  const parsed = approvedEvaluationPlanSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw invalidSourceMetadataError(
      "jobAnalysis.approvedEvaluationPlanJson",
      "Current approved evaluation-plan JSON is structurally invalid.",
      parsed.error,
      parsed.error.issues.map((issue) =>
        `${issue.path.join(".") || "<root>"}: ${issue.message}`
      )
    );
  }
  const semanticFacts = approvedPlanSemanticFactsSchema.parse({
    schemaVersion: parsed.data.schemaVersion,
    catalogVersion: parsed.data.catalogVersion,
    evaluationIntent: parsed.data.evaluationIntent,
    measurementAreaIds: parsed.data.measurementAreaIds,
    customMeasurementAreas: parsed.data.customMeasurementAreas,
    priorityIds: parsed.data.priorityIds,
    approachId: parsed.data.approachId,
    customApproach: parsed.data.customApproach,
    durationMinutes: parsed.data.durationMinutes,
    depth: parsed.data.depth,
    companyNotes: parsed.data.companyNotes,
  });
  return {
    status: "PRESENT" as const,
    semanticFacts,
    audit: {
      approvedJobAnalysisId: parsed.data.approvedJobAnalysisId,
      approvedBy: parsed.data.approvedBy,
      approvedAt: normalizeIsoDateTime(
        parsed.data.approvedAt,
        "jobAnalysis.approvedEvaluationPlanJson.approvedAt"
      ),
      sourceAiPlanRunId: parsed.data.sourceAiPlanRunId,
    },
    planInputHash: parsed.data.planInputHash,
    rawCompatibilityHash: hashApprovedPlanRawJsonCompatibility(rawJson),
    canonicalSemanticHash:
      buildApprovedPlanSemanticHash(semanticFacts),
  };
}

function buildUnresolvedSourceStates({
  currentJobAnalysisId,
  approvedPlan,
  currentApprovedPlanRawHash,
  selectedHistoricalPlanHash,
  currentJobFacts,
  selectedScenarioFacts,
  metadata,
  selectedAnswerFieldCount,
}: {
  currentJobAnalysisId: string;
  approvedPlan: z.infer<typeof approvedPlanSnapshotSchema>;
  currentApprovedPlanRawHash: string | null;
  selectedHistoricalPlanHash: string | null;
  currentJobFacts: z.input<typeof currentJobFactsSchema>;
  selectedScenarioFacts: z.input<typeof selectedScenarioFactsSchema>;
  metadata: SelectedScenarioMetadataDescriptor;
  selectedAnswerFieldCount: number;
}) {
  const historicalJobFacts = selectedScenarioFacts.historicalJobFacts;
  const currentVsSelectedRoleFamily =
    historicalJobFacts?.rawRoleFamily == null
      ? "NOT_COMPARABLE"
      : exactComparison(
          currentJobFacts.rawRoleFamily,
          historicalJobFacts.rawRoleFamily
        );
  const currentVsSelectedSeniority =
    historicalJobFacts?.seniority == null
      ? "NOT_COMPARABLE"
      : exactComparison(
          currentJobFacts.seniority,
          historicalJobFacts.seniority
        );
  const planRawComparison =
    metadata.status !== "VALID"
      ? "NOT_COMPARABLE"
      : compareOptionalExact(
          currentApprovedPlanRawHash,
          selectedHistoricalPlanHash
        );
  const approvedDuration =
    approvedPlan.status === "PRESENT"
      ? approvedPlan.semanticFacts.durationMinutes
      : null;
  return unresolvedSourceStatesSchema.parse({
    currentJobVsApprovedPlanJobIdentity: {
      status:
        approvedPlan.status === "PRESENT"
          ? exactComparison(
              currentJobAnalysisId,
              approvedPlan.audit.approvedJobAnalysisId
            )
          : "SOURCE_ABSENT",
      leftSource: "CURRENT_JOB_ANALYSIS",
      rightSource: "CURRENT_APPROVED_PLAN",
    },
    currentVsSelectedApprovedPlanRawIdentity: {
      status: planRawComparison,
      leftSource: "CURRENT_APPROVED_PLAN_RAW_COMPATIBILITY_HASH",
      rightSource: "SELECTED_HISTORICAL_APPROVED_PLAN_HASH",
    },
    currentVsSelectedRoleFamily: {
      status: currentVsSelectedRoleFamily,
      leftSource: "CURRENT_JOB_ANALYSIS_ROLE_FAMILY",
      rightSource: "SELECTED_HISTORICAL_ROLE_FAMILY",
    },
    currentVsSelectedSeniority: {
      status: currentVsSelectedSeniority,
      leftSource: "CURRENT_JOB_ANALYSIS_SENIORITY",
      rightSource: "SELECTED_HISTORICAL_SENIORITY",
    },
    approvedVsSelectedDuration: {
      status: compareOptionalExact(
        approvedDuration,
        selectedScenarioFacts.estimatedDurationMinutes
      ),
      leftSource: "CURRENT_APPROVED_PLAN_DURATION",
      rightSource: "SELECTED_SCENARIO_ESTIMATED_DURATION",
    },
    approvedPlanAuthority: "UNRESOLVED_AUTHORITY",
    roleAndSeniorityAuthority: "UNRESOLVED_AUTHORITY",
    effectiveDurationAuthority: "UNRESOLVED_AUTHORITY",
    exactQuestionCountAuthority: {
      status: "UNRESOLVED_AUTHORITY",
      selectedAnswerFieldCount,
    },
    selectedMetadataStatus: metadata,
  });
}

function buildSemanticPayload({
  currentJobFacts,
  approvedPlan,
  selectedScenarioFacts,
  policyBindings,
  deterministicDerivations,
  unresolvedSourceStates,
  securityAndVisibilityBindings,
  excludedData,
  trustedEvaluatorSourceLedgerIdentity,
}: {
  currentJobFacts: z.input<typeof currentJobFactsSchema>;
  approvedPlan: z.input<typeof approvedPlanSnapshotSchema>;
  selectedScenarioFacts: z.input<typeof selectedScenarioFactsSchema>;
  policyBindings: GenerationContractPolicyBindings;
  deterministicDerivations: z.input<
    typeof deterministicDerivationsSchema
  >;
  unresolvedSourceStates: z.input<typeof unresolvedSourceStatesSchema>;
  securityAndVisibilityBindings:
    GenerationContractSecurityAndVisibilityBindings;
  excludedData: DeepReadonly<
    z.infer<typeof generationContractExcludedDataSchema>
  >;
  trustedEvaluatorSourceLedgerIdentity: string;
}) {
  return {
    contractVersion: GENERATION_CONTRACT_SNAPSHOT_VERSION,
    canonicalHashVersion: GENERATION_CONTRACT_CANONICAL_HASH_VERSION,
    semanticHashVersion: GENERATION_CONTRACT_SEMANTIC_HASH_VERSION,
    currentJobFacts: {
      jobTitle: currentJobFacts.jobTitle,
      rawRoleFamily: currentJobFacts.rawRoleFamily,
      seniority: currentJobFacts.seniority,
      sector: currentJobFacts.sector,
      companyContext: currentJobFacts.companyContext,
    },
    approvedPlanSemanticFacts:
      approvedPlan.status === "PRESENT"
        ? approvedPlan.semanticFacts
        : null,
    selectedScenarioSemanticFacts: {
      title: selectedScenarioFacts.title,
      variant: selectedScenarioFacts.variant,
      historicalEvaluationTaskClass:
        selectedScenarioFacts.historicalEvaluationTaskClass,
      historicalTaskClass:
        selectedScenarioFacts.historicalTaskClass,
      scenarioType: selectedScenarioFacts.scenarioType,
      problemContext: selectedScenarioFacts.problemContext,
      candidateTask: selectedScenarioFacts.candidateTask,
      companyContext: selectedScenarioFacts.companyContext,
      reportedProblems: selectedScenarioFacts.reportedProblems,
      measuredSkillAreas: selectedScenarioFacts.measuredSkillAreas,
      testedSkills: selectedScenarioFacts.testedSkills,
      supportingSkills: selectedScenarioFacts.supportingSkills,
      difficulty: selectedScenarioFacts.difficulty,
      estimatedDurationMinutes:
        selectedScenarioFacts.estimatedDurationMinutes,
      answerFields: selectedScenarioFacts.answerFields,
      historicalJobFacts: selectedScenarioFacts.historicalJobFacts,
    },
    policyBindings,
    securityAndVisibilityBindings,
    excludedData,
    deterministicDerivations,
    trustedEvaluatorSourceLedgerIdentity,
    unresolvedSourceStates: {
      currentJobVsApprovedPlanJobIdentity:
        unresolvedSourceStates.currentJobVsApprovedPlanJobIdentity.status,
      currentVsSelectedRoleFamily:
        unresolvedSourceStates.currentVsSelectedRoleFamily.status,
      currentVsSelectedSeniority:
        unresolvedSourceStates.currentVsSelectedSeniority.status,
      approvedVsSelectedDuration:
        unresolvedSourceStates.approvedVsSelectedDuration.status,
      approvedPlanAuthority:
        unresolvedSourceStates.approvedPlanAuthority,
      roleAndSeniorityAuthority:
        unresolvedSourceStates.roleAndSeniorityAuthority,
      effectiveDurationAuthority:
        unresolvedSourceStates.effectiveDurationAuthority,
      exactQuestionCountAuthority:
        unresolvedSourceStates.exactQuestionCountAuthority.status,
      selectedMetadataStatus:
        unresolvedSourceStates.selectedMetadataStatus.status,
    },
  };
}

function exactSnapshotPayloadFromSnapshot(
  snapshot: GenerationContractSnapshotData
) {
  return {
    contractVersion: snapshot.contractIdentity.version,
    canonicalHashVersion:
      snapshot.contractIdentity.canonicalHashVersion,
    semanticHashVersion: snapshot.contractIdentity.semanticHashVersion,
    snapshotHashVersion: snapshot.contractIdentity.snapshotHashVersion,
    semanticHash: snapshot.contractIdentity.semanticHash,
    currentSourceIdentities: snapshot.currentSourceIdentities,
    currentJobFacts: snapshot.currentJobFacts,
    approvedPlan: snapshot.approvedPlan,
    selectedScenarioFacts: snapshot.selectedScenarioFacts,
    policyBindings: snapshot.policyBindings,
    deterministicDerivations: snapshot.deterministicDerivations,
    unresolvedSourceStates: snapshot.unresolvedSourceStates,
    securityAndVisibilityBindings:
      snapshot.securityAndVisibilityBindings,
    excludedData: snapshot.excludedData,
  };
}

function assertSupportedSnapshotVersion(value: unknown): void {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_MISSING",
      message: "Generation contract snapshot is missing or invalid.",
    });
  }
  const contractIdentity = (
    value as { contractIdentity?: unknown }
  ).contractIdentity;
  if (
    !contractIdentity ||
    typeof contractIdentity !== "object" ||
    Array.isArray(contractIdentity) ||
    (contractIdentity as { version?: unknown }).version !==
      GENERATION_CONTRACT_SNAPSHOT_VERSION
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_VERSION_UNSUPPORTED",
      message: "Generation contract snapshot version is unsupported.",
    });
  }
}

function snapshotHashMismatch(
  message: string
): GenerationContractIdentityError {
  return new GenerationContractIdentityError({
    code: "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
    message,
  });
}

function invalidSourceMetadataError(
  source: string,
  message: string,
  cause?: unknown,
  details: readonly string[] = []
) {
  return new GenerationContractIdentityError({
    code: "INVALID_GENERATION_SOURCE_METADATA",
    message,
    source,
    cause,
    details,
  });
}

function normalizeIsoDateTime(value: string, source: string): string {
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) {
    throw invalidSourceMetadataError(
      source,
      "Approved-plan audit timestamp is invalid."
    );
  }
  return parsed.toISOString();
}

function exactComparison<T>(left: T, right: T): "MATCH" | "MISMATCH" {
  return Object.is(left, right) ? "MATCH" : "MISMATCH";
}

function compareOptionalExact<T>(
  left: T | null | undefined,
  right: T | null | undefined
): "MATCH" | "MISMATCH" | "SOURCE_ABSENT" {
  if (left === null || left === undefined || right === null || right === undefined) {
    return "SOURCE_ABSENT";
  }
  return exactComparison(left, right);
}

function stableUniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values)].sort();
}

function canonicalizeTrustedEvaluatorSourceLedger(
  entries: readonly z.infer<
    typeof trustedEvaluatorSourceLedgerEntrySchema
  >[]
) {
  return entries
    .map((entry) => ({
      id: normalizeLedgerIdentityString(entry.id),
      sourceType: entry.sourceType,
      sourcePath: normalizeLedgerIdentityString(entry.sourcePath),
      statement: normalizeLedgerIdentityString(entry.statement),
    }))
    .sort((left, right) => {
      const leftKey = [
        left.id,
        left.sourceType,
        left.sourcePath,
        left.statement,
      ].join("\u0000");
      const rightKey = [
        right.id,
        right.sourceType,
        right.sourcePath,
        right.statement,
      ].join("\u0000");
      return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
    });
}

function normalizeLedgerIdentityString(value: string) {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ");
}

function hashCanonicalPayload(version: string, payload: unknown): string {
  return sha256Text(
    canonicalGenerationContractStringify({
      hashFormatVersion: version,
      payload,
    })
  );
}

function sha256Text(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function canonicalGenerationContractValue(
  value: unknown,
  path: string,
  seen: Set<object>
): unknown {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError(`Non-finite number is not canonical JSON at ${path}.`);
    }
    return Object.is(value, -0) ? 0 : value;
  }
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) {
      throw new TypeError(`Invalid Date is not canonical JSON at ${path}.`);
    }
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) {
      throw new TypeError(`Circular value is not canonical JSON at ${path}.`);
    }
    seen.add(value);
    const result = value.map((item, index) => {
      if (item === undefined) {
        throw new TypeError(
          `Undefined array element is not canonical JSON at ${path}[${index}].`
        );
      }
      return canonicalGenerationContractValue(
        item,
        `${path}[${index}]`,
        seen
      );
    });
    seen.delete(value);
    return result;
  }
  if (typeof value !== "object" || value === null) {
    throw new TypeError(`Unsupported canonical JSON value at ${path}.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(
      `Non-plain object is not canonical JSON at ${path}.`
    );
  }
  if (seen.has(value)) {
    throw new TypeError(`Circular value is not canonical JSON at ${path}.`);
  }
  seen.add(value);
  const record = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    const item = record[key];
    if (item === undefined) continue;
    result[key] = canonicalGenerationContractValue(
      item,
      `${path}.${key}`,
      seen
    );
  }
  seen.delete(value);
  return result;
}

function findForbiddenRepairEnvelopePath(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const root = value as Record<string, unknown>;
  for (const key of Object.keys(root)) {
    if (
      SNAPSHOT_IDENTITY_REPAIR_KEYS.has(key) ||
      SNAPSHOT_SECTION_REPAIR_KEYS.has(key)
    ) {
      return `$.${key}`;
    }
  }

  const fragments = root.issueOwnedFragments;
  if (
    !fragments ||
    typeof fragments !== "object" ||
    Array.isArray(fragments)
  ) {
    return null;
  }
  for (const key of Object.keys(fragments as Record<string, unknown>)) {
    if (
      SNAPSHOT_IDENTITY_REPAIR_KEYS.has(key) ||
      SNAPSHOT_SECTION_REPAIR_KEYS.has(key)
    ) {
      return `$.issueOwnedFragments.${key}`;
    }
  }
  return null;
}

function deepFreeze<T>(value: T, seen = new Set<object>()): DeepReadonly<T> {
  if (!value || typeof value !== "object" || seen.has(value)) {
    return value as DeepReadonly<T>;
  }
  seen.add(value);
  for (const item of Object.values(value as Record<string, unknown>)) {
    deepFreeze(item, seen);
  }
  return Object.freeze(value) as DeepReadonly<T>;
}
