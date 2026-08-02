import { createHash } from "crypto";
import { z } from "zod";
import { ARTIFACT_TYPES } from "@/lib/artifact-contract-types";
import {
  assessmentDurationWarningMessage,
  resolveEffectiveAssessmentDuration,
} from "@/lib/assessment-duration";
import {
  buildCreativeWorkSamplePlan,
  CREATIVE_WORK_SAMPLE_PLANNER_VERSION,
  type CreativeWorkSamplePlan,
} from "@/lib/work-sample/creative-work-sample-planner";
import { extractWorkActivity } from "@/lib/work-sample/work-activity-extractor";
import { critiqueScenarioWorkPack } from "@/lib/work-sample/work-sample-soft-critic";
import {
  formatEvaluationApproachMaterialIssues,
  validateCompiledEvaluationApproachMaterialContract,
  type EvaluationApproachMaterialContract,
  type EvaluationApproachSnapshot,
} from "@/lib/evaluation-approach-material-contract";
import {
  LEGACY_ROLE_CAPABILITY_TAXONOMY_VERSION,
  ROLE_CAPABILITY_FAMILY_IDS,
  ROLE_CAPABILITY_TAXONOMY_VERSION,
  resolveRoleCapabilityClassification,
  type RoleCapabilityFamilyId,
} from "@/lib/role-capability-resolver";
import { resolveAssessmentWorkModes } from "@/lib/assessment-work-mode-resolver";
import { resolveAssessmentTaskClass } from "@/lib/assessment-work-mode-resolver";
import {
  resolveCandidateEvidenceBudget,
  normalizeCandidateEvidenceModality,
} from "@/lib/candidate-evidence-budget";
import {
  buildTrustedEvaluatorSourceLedgerIdentity,
  resolveCanonicalBusinessRulesProvenance,
  type TrustedEvaluatorSourceLedger,
} from "@/lib/evaluator-provenance";
import {
  buildCandidateEvidenceIndex,
  buildEvaluatorArtifactEvidenceIndex,
  stableDedupeEvaluatorStrings,
  validateEvaluatorSignalCollections,
  validateEvaluatorEvidenceContract,
} from "@/lib/evaluator-integrity";

export {
  LEGACY_ROLE_CAPABILITY_TAXONOMY_VERSION,
  ROLE_CAPABILITY_FAMILY_IDS,
  ROLE_CAPABILITY_TAXONOMY_VERSION,
} from "@/lib/role-capability-resolver";
export type { RoleCapabilityFamilyId } from "@/lib/role-capability-resolver";
export { ARTIFACT_TYPES } from "@/lib/artifact-contract-types";
export const SCENARIO_CASE_SPEC_VERSION = "scenario-case-spec-v2" as const;
export const SCENARIO_WORK_PACK_VERSION = "scenario-work-pack-v2" as const;
export const SCENARIO_WORK_PACK_EVALUATION_VERSION =
  "scenario-work-pack-evaluation-v3" as const;
export const LEGACY_SCENARIO_WORK_PACK_EVALUATION_VERSION =
  "scenario-work-pack-evaluation-v2" as const;
export const EVALUATOR_CONTRACT_VERSION = "evaluator-integrity-v1" as const;
export const SCENARIO_WORK_PACK_PROMPT_VERSION =
  "scenario-work-pack-prompt-v2" as const;
export const SCENARIO_WORK_PACK_CONTEXT_VERSION =
  "scenario-work-pack-context-v3" as const;
export const ARTIFACT_PLANNER_VERSION = "artifact-planner-v7" as const;
export const RESPONSE_MODE_CONTRACT_VERSION = "response-mode-contract-v1" as const;
export const METRIC_CONTRACT_VERSION = "metric-contract-v1" as const;

export const LEGACY_SCENARIO_DATA_PACK_VERSION = "scenario-data-pack-v1" as const;

export const WORK_MODE_IDS = [
  "implement",
  "debug",
  "review",
  "design",
  "analyze",
  "diagnose",
  "test",
  "operate_respond",
  "migrate_integrate",
  "plan_prioritize",
  "communicate_explain",
  "research_experiment",
] as const;

export const RESPONSE_MODES = [
  "text",
  "structured_text",
  "code",
  "sql",
  "code_and_explanation",
  "sql_and_findings",
  "test_plan",
  "api_design",
  "ui_decision",
  "architecture_explanation",
  "diagnosis_and_recommendation",
  "product_decision",
  "checklist",
  "issue_evidence_recommendation",
  "conversation_annotation",
  "response_quality_review",
  "safety_bias_review",
  "prompt_rewrite_with_rationale",
  "rubric_review",
] as const;

const primitiveSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

const sourceEvidenceSchema = z.object({
  origin: z.string().trim().min(1),
  value: z.string().trim().min(1),
  weight: z.number(),
  quote: z.string().trim().optional(),
});

export const roleCapabilityProfileSchema = z.object({
  version: z.union([
    z.literal(ROLE_CAPABILITY_TAXONOMY_VERSION),
    z.literal(LEGACY_ROLE_CAPABILITY_TAXONOMY_VERSION),
  ]),
  primaryFamilyId: z.enum(ROLE_CAPABILITY_FAMILY_IDS),
  secondaryFamilyIds: z.array(z.enum(ROLE_CAPABILITY_FAMILY_IDS)),
  specializations: z.array(z.string().trim().min(1)),
  capabilityIds: z.array(z.string().trim().min(1)),
  preferredWorkModes: z.array(z.enum(WORK_MODE_IDS)),
  preferredArtifactTypes: z.array(z.enum(ARTIFACT_TYPES)),
  confidence: z.number().min(0).max(1),
  evidence: z.array(sourceEvidenceSchema),
});

export const reproObservationRecordSchema = z
  .object({
    observationId: z.string().trim().min(1),
    input: z.string().trim().nullable().optional(),
    steps: z.array(z.string().trim().min(1)).min(1),
    observedBehavior: z.string().trim().min(1),
    environment: z.string().trim().nullable().optional(),
    expectedBehavior: z.string().trim().nullable().optional(),
    sourceRef: z.string().trim().nullable().optional(),
    notes: z.string().trim().nullable().optional(),
  })
  .strict();

export const existingTestCaseRecordSchema = z
  .object({
    testId: z.string().trim().min(1),
    name: z.string().trim().nullable().optional(),
    input: z.string().trim().nullable().optional(),
    expected: z.string().trim().min(1),
    actual: z.string().trim().nullable().optional(),
    assertion: z.string().trim().nullable().optional(),
    status: z.string().trim().nullable().optional(),
    sourceRef: z.string().trim().nullable().optional(),
    evaluatorNotes: z.string().trim().nullable().optional(),
  })
  .strict();

export const reproObservationContentSchema = z
  .object({
    kind: z.literal("repro_observation"),
    reproObservations: z.array(reproObservationRecordSchema).min(1),
  })
  .strict();

export const existingTestCaseContentSchema = z
  .object({
    kind: z.literal("existing_test_case"),
    existingTestCases: z.array(existingTestCaseRecordSchema).min(1),
  })
  .strict();

export const scenarioArtifactSchema = z.object({
  id: z.string().trim().min(1),
  type: z.enum(ARTIFACT_TYPES),
  subtype: z.string().trim().min(1),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  fileName: z.string().trim().min(1).optional(),
  content: z.unknown(),
  languageOrFormat: z.string().trim().min(1),
  downloadable: z.boolean().optional(),
  candidateVisible: z.boolean(),
  /** Safe presentation tier. Legacy v2 packs may omit it. */
  evidenceTier: z.enum(["core", "supporting"]).optional(),
  sourceCaseHash: z.string().trim().min(16),
}).superRefine((artifact, context) => {
  const typedSchema =
    artifact.type === "repro_observation"
      ? reproObservationContentSchema
      : artifact.type === "existing_test_case"
        ? existingTestCaseContentSchema
        : null;
  if (!typedSchema) return;
  const parsed = typedSchema.safeParse(artifact.content);
  if (parsed.success) return;
  for (const issue of parsed.error.issues) {
    context.addIssue({
      code: "custom",
      path: ["content", ...issue.path],
      message: issue.message,
    });
  }
});

const compiledStateCardSchema = z.object({
  stateName: z.string().trim().min(1),
  platform: z.string().trim().min(1).optional(),
  currentBehavior: z.string().trim().min(1),
  issue: z.string().trim().min(1).nullable().optional(),
  userImpact: z.string().trim().min(1).nullable().optional(),
  designDecisionNeeded: z.string().trim().min(1).nullable().optional(),
});

const compiledStateCardsSchema = z
  .array(compiledStateCardSchema)
  .min(1)
  .superRefine((cards, context) => {
    const seen = new Set<string>();
    for (const [index, card] of cards.entries()) {
      const fingerprint = JSON.stringify(card);
      if (seen.has(fingerprint)) {
        context.addIssue({
          code: "custom",
          path: [index],
          message: "Duplicate state card is not allowed.",
        });
      }
      seen.add(fingerprint);
    }
  });

const compiledStateCardsContentSchema = z.object({
  kind: z.literal("state_cards"),
  cards: compiledStateCardsSchema,
});

export const answerSectionSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  phase: z.enum(["diagnosis", "analysis", "implementation", "validation", "recommendation"]),
  prompt: z.string().trim().min(1),
  responseMode: z.enum(RESPONSE_MODES),
  expectedResponseParts: z.array(z.string().trim().min(1)).min(1),
  relevantArtifactIds: z.array(z.string().trim().min(1)).min(1),
  required: z.boolean(),
  estimatedMinutes: z.number().int().min(1).max(45),
});

export const ownershipPromptSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  prompt: z.string().trim().min(1),
  evidenceHint: z.string().trim().min(1),
  relevantArtifactIds: z.array(z.string().trim().min(1)).min(1),
});

export const scenarioCaseSpecSchema = z.object({
  version: z.literal(SCENARIO_CASE_SPEC_VERSION),
  caseId: z.string().trim().min(1),
  scenarioFormat: z.string().trim().min(1),
  durationMinutes: z.number().int().min(8).max(90),
  selectedScenarioSnapshot: z.record(z.string(), z.unknown()),
  approvedJobAnalysisSnapshotHash: z.string().trim().nullable(),
  approvedEvaluationPlanSnapshotHash: z.string().trim().nullable(),
  roleCapabilityProfile: roleCapabilityProfileSchema,
  seniority: z.string().trim(),
  businessContext: z.string().trim(),
  domainActors: z.array(z.string().trim().min(1)),
  domainEntities: z.array(z.string().trim().min(1)),
  domainEvents: z.array(z.string().trim().min(1)),
  constraints: z.array(z.string().trim().min(1)),
  workModes: z.object({
    primary: z.enum(WORK_MODE_IDS),
    secondary: z.array(z.enum(WORK_MODE_IDS)),
  }),
  candidateGoal: z.string().trim().min(1),
  expectedOutputs: z.array(z.string().trim().min(1)),
  entityDefinitions: z.array(
    z.object({
      id: z.string().trim().min(1),
      label: z.string().trim().min(1),
      description: z.string().trim().min(1),
    })
  ),
  fieldDefinitions: z.array(
    z.object({
      id: z.string().trim().min(1),
      label: z.string().trim().min(1),
      type: z.string().trim().min(1),
      unitId: z.string().trim().nullable(),
      description: z.string().trim().min(1),
    })
  ),
  metricDefinitions: z.array(
    z.object({
      id: z.string().trim().min(1),
      label: z.string().trim().min(1),
      formula: z.string().trim().min(1),
      unitId: z.string().trim().min(1),
      requiredFieldIds: z.array(z.string().trim().min(1)).min(1),
      interpretation: z.string().trim().min(1),
    })
  ),
  unitDefinitions: z.array(
    z.object({
      id: z.string().trim().min(1),
      label: z.string().trim().min(1),
      symbol: z.string().trim().min(1),
      description: z.string().trim().min(1),
    })
  ),
  endpointDefinitions: z.array(
    z.object({
      id: z.string().trim().min(1),
      method: z.string().trim().min(1),
      path: z.string().trim().min(1),
      description: z.string().trim().min(1),
    })
  ),
  anomalyDefinitions: z.array(
    z.object({
      id: z.string().trim().min(1),
      description: z.string().trim().min(1),
      evidenceFieldIds: z.array(z.string().trim().min(1)).min(1),
    })
  ),
  artifactPlan: z.array(
    z.object({
      plannerVersion: z.literal(ARTIFACT_PLANNER_VERSION),
      type: z.enum(ARTIFACT_TYPES),
      artifactType: z.enum(ARTIFACT_TYPES),
      subtype: z.string().trim().min(1),
      purpose: z.string().trim().min(1),
      reason: z.string().trim().min(1),
      supportedCapabilityIds: z.array(z.string().trim().min(1)).min(1),
      supportedMeasurementAreaIds: z.array(z.string().trim().min(1)).min(1),
      supportedWorkModes: z.array(z.enum(WORK_MODE_IDS)).min(1),
      supportedQuestionIds: z.array(z.string().trim().min(1)).min(1),
      requiredByMaterialContract: z.boolean(),
      evidenceTier: z.enum(["core", "supporting"]),
      evidenceModality: z.string().trim().min(1),
      uniqueContributionRatio: z.number().min(0).max(1),
      soleEvidenceForQuestionIds: z.array(z.string().trim().min(1)),
      required: z.boolean(),
      priority: z.number().int().min(1).max(10),
    })
  ),
  publicFacts: z.array(z.string().trim().min(1)),
  hiddenFacts: z.array(z.string().trim().min(1)),
  hiddenAnomalies: z.array(z.string().trim().min(1)),
  expectedFindings: z.array(z.string().trim().min(1)),
  acceptableAlternatives: z.array(z.string().trim().min(1)),
  scoringEvidenceMap: z.array(
    z.object({
      answerSectionId: z.string().trim().min(1),
      artifactIds: z.array(z.string().trim().min(1)).min(1),
      strongEvidence: z.array(z.string().trim().min(1)).min(1),
    })
  ),
  caseHash: z.string().trim().min(16),
});

export const scenarioWorkPackSchema = z.object({
  version: z.literal(SCENARIO_WORK_PACK_VERSION),
  kind: z.literal("scenario_work_pack"),
  caseId: z.string().trim().min(1),
  caseHash: z.string().trim().min(16),
  packHash: z.string().trim().min(16),
  scenarioFormat: z.string().trim().min(1),
  durationMinutes: z.number().int().min(8).max(90),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  syntheticDataNotice: z.string().trim().min(1),
  candidateBrief: z.object({
    problem: z.string().trim().min(1),
    task: z.string().trim().min(1),
    expectedDeliverables: z.array(z.string().trim().min(1)).min(1),
  }),
  roleCapabilityProfile: roleCapabilityProfileSchema,
  workModes: z.object({
    primary: z.enum(WORK_MODE_IDS),
    secondary: z.array(z.enum(WORK_MODE_IDS)),
  }),
  artifacts: z.array(scenarioArtifactSchema).min(1).max(12),
  answerSections: z.array(answerSectionSchema).min(1).max(6),
  ownershipPrompts: z.array(ownershipPromptSchema).min(1).max(5),
  reportedObservations: z.array(z.string().trim().min(1)).optional(),
  publicFacts: z.array(z.string().trim().min(1)),
  candidateVisibleNotes: z.array(z.string().trim().min(1)),
  legacyAdapterSource: z.literal(LEGACY_SCENARIO_DATA_PACK_VERSION).optional(),
});

const evaluatorBusinessRuleSchema = z.object({
  id: z.string().trim().min(1),
  description: z.string().trim().min(1),
  sourceType: z.enum([
    "company_provided",
    "ai_proposed",
    "deterministic_default",
    "manual_override",
  ]),
  value: z.union([z.string(), z.number(), z.boolean()]),
  unit: z.string().trim().nullable(),
  scope: z.string().trim().min(1),
  rationale: z.string().trim().min(1),
  candidateVisible: z.literal(false),
  sourceRefIds: z.array(z.string().trim().min(1)),
});

export const evaluatorEvidenceRefSchema = z.object({
  artifactId: z.string().trim().min(1),
  fieldId: z.string().trim().min(1),
});

export const evaluatorRubricCriterionSchema = z.object({
  id: z.string().trim().min(1),
  capabilityId: z.string().trim().min(1),
  evidenceRefs: z.array(evaluatorEvidenceRefSchema).min(1),
  strongSignal: z.string().trim().min(1),
  weakSignal: z.string().trim().min(1),
  disqualifyingError: z.string().trim().min(1),
});

export const evaluatorExpectedFindingSchema = z.object({
  id: z.string().trim().min(1),
  description: z.string().trim().min(1),
  derivationMode: z.enum(["calculate", "validate", "diagnose", "explain"]),
  requiredEvidenceRefs: z.array(evaluatorEvidenceRefSchema).min(1),
  requiredRuleIds: z.array(z.string().trim().min(1)),
  candidateVisible: z.literal(false),
});

export const scenarioWorkPackEvaluationSchema = z.object({
  version: z.literal(SCENARIO_WORK_PACK_EVALUATION_VERSION),
  evaluatorContractVersion: z.literal(EVALUATOR_CONTRACT_VERSION),
  trustedSourceLedgerIdentity: z.string().trim().min(16),
  caseId: z.string().trim().min(1),
  caseHash: z.string().trim().min(16),
  candidatePackHash: z.string().trim().min(16),
  evaluatorArtifacts: z
    .array(
      scenarioArtifactSchema.refine(
        (artifact) => artifact.candidateVisible === false,
        "Evaluator artifact must not be candidate-visible."
      )
    )
    .optional(),
  businessRules: z.array(evaluatorBusinessRuleSchema).optional(),
  expectedFindings: z.array(evaluatorExpectedFindingSchema).min(1),
  acceptableAlternatives: z.array(z.string().trim().min(1)),
  packageGuidance: z.object({
    strongSignals: z.array(z.string().trim().min(1)).min(1),
    weakSignals: z.array(z.string().trim().min(1)).min(1),
    disqualifyingErrors: z.array(z.string().trim().min(1)),
  }),
  keyEvidenceBehaviors: z.array(z.string().trim().min(1)),
  hiddenAnomalies: z.array(z.string().trim().min(1)),
  failureModes: z.array(z.string().trim().min(1)),
  roleSeniorityExpectations: z.array(z.string().trim().min(1)),
  artifactEvidenceMap: z.array(
    z.object({
      artifactId: z.string().trim().min(1),
      expectedUse: z.string().trim().min(1),
      visibleFieldIds: z.array(z.string().trim().min(1)),
      answerSectionIds: z.array(z.string().trim().min(1)),
    })
  ),
  answerSectionRubric: z.array(
    z.object({
      answerSectionId: z.string().trim().min(1),
      measuredCapabilityIds: z.array(z.string().trim().min(1)).min(1),
      criteria: z.array(evaluatorRubricCriterionSchema).min(1).max(4),
    })
  ),
  ownershipEvidenceExpectations: z.array(z.string().trim().min(1)),
});

/** Read-only compatibility shape. It is never used to generate or stage new work. */
export const legacyScenarioWorkPackEvaluationSchema = z.object({
  version: z.literal(LEGACY_SCENARIO_WORK_PACK_EVALUATION_VERSION),
  caseId: z.string().trim().min(1),
  caseHash: z.string().trim().min(16),
  candidatePackHash: z.string().trim().min(16),
  businessRules: z.array(
    evaluatorBusinessRuleSchema.omit({ sourceRefIds: true })
  ).optional(),
  expectedFindings: z.array(z.string().trim().min(1)),
  acceptableAlternatives: z.array(z.string().trim().min(1)),
  keyEvidenceBehaviors: z.array(z.string().trim().min(1)),
  hiddenAnomalies: z.array(z.string().trim().min(1)),
  failureModes: z.array(z.string().trim().min(1)),
  roleSeniorityExpectations: z.array(z.string().trim().min(1)),
  artifactEvidenceMap: z.array(
    z.object({
      artifactId: z.string().trim().min(1),
      expectedUse: z.string().trim().min(1),
    })
  ),
  answerSectionRubric: z.array(
    z.object({
      answerSectionId: z.string().trim().min(1),
      strongSignals: z.array(z.string().trim().min(1)).min(1),
      weakSignals: z.array(z.string().trim().min(1)).min(1),
    })
  ),
  ownershipEvidenceExpectations: z.array(z.string().trim().min(1)),
});

export type RoleCapabilityProfile = z.infer<
  typeof roleCapabilityProfileSchema
>;
export type ScenarioArtifact = z.infer<typeof scenarioArtifactSchema>;
export type ScenarioCaseSpecV1 = z.infer<typeof scenarioCaseSpecSchema>;
export type ScenarioWorkPackV1 = z.infer<typeof scenarioWorkPackSchema>;
export type ScenarioWorkPackEvaluationV1 = z.infer<
  typeof scenarioWorkPackEvaluationSchema
>;
export type LegacyScenarioWorkPackEvaluationV2 = z.infer<
  typeof legacyScenarioWorkPackEvaluationSchema
>;
export type ScenarioWorkPackValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

export type ScenarioWorkPackBuildInput = {
  jobAnalysisId: string;
  selectedScenarioId: string;
  selectedScenarioTitle?: string;
  /** Durable selected-scenario complexity; never inferred from provider copy. */
  scenarioDifficulty?: string | null;
  /** Durable selected/approved assessment duration used for material budgeting. */
  assessmentDurationMinutes?: number | null;
  /** Durable selected-scenario required answer count used for prompt budgeting. */
  requiredQuestionCount?: number | null;
  generationKey: string;
  roleFamily: string;
  scenarioType: string;
  jobTitle: string;
  problemContext: string;
  candidateTask: string;
  companyContext?: string;
  reportedProblems?: string[];
  seniority?: string | null;
  measuredSkillAreas: string[];
  testedSkills: string[];
  supportingSkills: string[];
  evaluationApproach?: EvaluationApproachSnapshot | null;
  /**
   * Typed, durable scenario metadata used only as the second-precedence task
   * class source when an approved evaluation approach does not provide one.
   */
  selectedScenarioSnapshot?: unknown;
  materialContract?: EvaluationApproachMaterialContract | null;
  selectedScenarioApprovedEvaluationPlanHash?: string | null;
  approvedEvaluationPlanHash?: string | null;
  approvedJobContextHash?: string | null;
  /** Server-owned provenance sources. This ledger is evaluator-only. */
  trustedEvaluatorSourceLedger?: TrustedEvaluatorSourceLedger;
};

export type ScenarioWorkPackBuildResult = {
  caseSpec: ScenarioCaseSpecV1;
  publicPack: ScenarioWorkPackV1;
  evaluatorPack: ScenarioWorkPackEvaluationV1;
  validation: ScenarioWorkPackValidationResult;
};

type DomainSpec = {
  id: string;
  label: string;
  actors: string[];
  entities: string[];
  events: string[];
  metrics: string[];
  sampleRows: Array<Record<string, string | number | boolean | null>>;
};

const TELECOM_GEOSPATIAL_DOMAIN_ID = "telecom_geospatial_frontend";

function normalizeDomainSignalText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/\s+/g, " ")
    .trim();
}

function activeScenarioDomainText(input: ScenarioWorkPackBuildInput) {
  return [
    input.selectedScenarioTitle,
    input.scenarioType,
    input.jobTitle,
    input.roleFamily,
    input.problemContext,
    input.candidateTask,
    ...(input.reportedProblems ?? []),
    ...input.measuredSkillAreas,
    ...input.testedSkills,
    ...input.supportingSkills,
  ].join(" ");
}

function hasTelecomGeospatialFrontendSignals(value: string) {
  const text = normalizeDomainSignalText(value);
  const telecom = /\b(telecom|telecommunication|telekomunikasyon|mobil sebeke|mobile network|baz istasyonu|base station|network measurement|olcum nokta|canli olcum|performance parameter|engineering data|muhendislik verisi)\b/.test(text);
  const geospatial = /\b(gis|cbs|geospatial|cografi|mapping|map layer|harita|arazi profili|terrain profile|elevation|2d\/3d|3d|cesium|mapbox|leaflet|openlayers)\b/.test(text);
  const frontendDataViz = /\b(webgl|web worker|web workers|real[-\s]?time dashboard|gercek zamanli dashboard|data visualization|veri gorsellestirme|d3|chart\.?js|recharts|large dataset|buyuk veri|performans)\b/.test(text);
  return (
    (telecom && (geospatial || frontendDataViz)) ||
    (geospatial && frontendDataViz)
  );
}

function hasBankingDomainSignals(value: string) {
  const text = normalizeDomainSignalText(value);
  return /\b(bank|banking|bankacilik|finans|finance|financial|credit|loan|payment|checkout|investment|wallet|iban|transfer|otp)\b/.test(text);
}

function looksLikeBroadCompanySectorList(value: string) {
  const text = normalizeDomainSignalText(value);
  const sectorHits = [
    /\btelekomunikasyon\b/.test(text),
    /\bfinans\b|\bfinance\b|\bfinancial\b/.test(text),
    /\buretim\b|\bmanufacturing\b/.test(text),
    /\bkamu\b|\bpublic sector\b/.test(text),
    /\bhizmet\b|\bservices?\b/.test(text),
    /\bsaglik\b|\bhealthcare\b/.test(text),
    /\bperakende\b|\bretail\b/.test(text),
  ].filter(Boolean).length;
  return sectorHits >= 3;
}

type DomainContract = {
  entityDefinitions: ScenarioCaseSpecV1["entityDefinitions"];
  fieldDefinitions: ScenarioCaseSpecV1["fieldDefinitions"];
  metricDefinitions: ScenarioCaseSpecV1["metricDefinitions"];
  unitDefinitions: ScenarioCaseSpecV1["unitDefinitions"];
  endpointDefinitions: ScenarioCaseSpecV1["endpointDefinitions"];
  anomalyDefinitions: ScenarioCaseSpecV1["anomalyDefinitions"];
};

type CapabilitySignal = {
  familyId: RoleCapabilityFamilyId;
  patterns: RegExp[];
  artifacts: ScenarioArtifact["type"][];
  workModes: Array<(typeof WORK_MODE_IDS)[number]>;
  specializations: string[];
};

const CAPABILITY_SIGNALS: CapabilitySignal[] = [
  {
    familyId: "software_application_engineering",
    patterns: [
      /software|full.?stack|frontend|backend|api|web|mobile|react|next|node|nestjs|java|spring|developer|implementation|kod|uygulama/i,
    ],
    artifacts: ["code", "api", "database", "ui_ux", "repro_observation"],
    workModes: ["implement", "debug", "design", "test"],
    specializations: ["Application engineering"],
  },
  {
    familyId: "data_analytics_information",
    patterns: [/data analyst|analytics|sql|dashboard|metric|metrik|rapor|bi|veri analizi|analysis|query/i],
    artifacts: ["data", "database"],
    workModes: ["analyze", "diagnose", "communicate_explain"],
    specializations: ["Analytics and reporting"],
  },
  {
    familyId: "ai_ml_intelligent_systems",
    patterns: [
      /\b(ai\/ml|ai engineer|ai engineering|ai code evaluation|ai-generated code|machine learning|ml engineer|llm|rag|embedding|vector database|model evaluation|model output evaluation|prompt evaluation|retrieval augmented generation|prediction system)\b/i,
    ],
    artifacts: ["ai_ml", "code", "api"],
    workModes: ["research_experiment", "analyze", "implement"],
    specializations: ["AI/ML systems"],
  },
  {
    familyId: "quality_engineering_testing",
    patterns: [/qa|quality|test automation|test plan|bug|defect|requirement|acceptance criteria|coverage/i],
    artifacts: ["repro_observation", "code", "api"],
    workModes: ["test", "diagnose", "communicate_explain"],
    specializations: ["Quality engineering"],
  },
  {
    familyId: "platform_cloud_devops_sre",
    patterns: [/devops|sre|cloud|kubernetes|docker|ci\/cd|deployment|incident|on.?call|observability|monitoring|alert|runbook/i],
    artifacts: ["observability", "infrastructure"],
    workModes: ["operate_respond", "diagnose", "migrate_integrate"],
    specializations: ["Platform reliability"],
  },
  {
    familyId: "cybersecurity_privacy_trust",
    patterns: [/security|cyber|threat|vulnerability|privacy|access policy|auth|risk|remediation/i],
    artifacts: ["security", "observability", "infrastructure"],
    workModes: ["diagnose", "review", "communicate_explain"],
    specializations: ["Security review"],
  },
  {
    familyId: "product_project_delivery",
    patterns: [/product manager|roadmap|prioriti|user story|stakeholder|delivery|discovery|acceptance/i],
    artifacts: ["decision_board", "product_research", "flow_map", "document"],
    workModes: ["plan_prioritize", "communicate_explain", "analyze"],
    specializations: ["Product delivery"],
  },
  {
    familyId: "ux_research_design_content",
    patterns: [/ux|ui design|wireframe|research|usability|accessibility|content|prototype/i],
    artifacts: ["screen_mock", "flow_map", "component_audit", "accessibility_issue_cards"],
    workModes: ["design", "analyze", "communicate_explain"],
    specializations: ["UX and product design"],
  },
  {
    familyId: "it_operations_network_service_support",
    patterns: [/support|network|service desk|it operations|troubleshoot|ticket|sla/i],
    artifacts: ["observability", "document"],
    workModes: ["diagnose", "operate_respond", "communicate_explain"],
    specializations: ["Technical support"],
  },
  {
    familyId: "solutions_implementation_technical_consulting",
    patterns: [/solutions engineer|implementation consultant|technical consultant|customer integration|pre.?sales/i],
    artifacts: ["api", "document", "architecture"],
    workModes: ["migrate_integrate", "communicate_explain", "design"],
    specializations: ["Solutions implementation"],
  },
  {
    familyId: "embedded_firmware_hardware_robotics_iot_ot",
    patterns: [/embedded|firmware|iot|sensor|device|robot|plc|protocol|hardware/i],
    artifacts: ["device_system", "code", "observability"],
    workModes: ["implement", "diagnose", "test"],
    specializations: ["Device systems"],
  },
  {
    familyId: "game_interactive_media_engineering",
    patterns: [/game|oyun|in.?game|unity|unreal|player|level|interactive/i],
    artifacts: ["data", "code", "repro_observation"],
    workModes: ["implement", "analyze", "test"],
    specializations: ["Game systems"],
  },
  {
    familyId: "architecture_systems_design",
    patterns: [/architecture|system design|adr|sequence|component diagram|scalability|distributed/i],
    artifacts: ["architecture", "api", "document"],
    workModes: ["design", "review", "communicate_explain"],
    specializations: ["Systems design"],
  },
];

export function requiresScenarioDataPack(input: {
  roleFamily?: string | null;
  scenarioType?: string | null;
  measuredSkillAreas?: string[];
  testedSkills?: string[];
  supportingSkills?: string[];
}) {
  return buildRoleCapabilityProfile({
    roleFamily: input.roleFamily ?? "",
    scenarioType: input.scenarioType ?? "",
    jobTitle: "",
    measuredSkillAreas: input.measuredSkillAreas ?? [],
    testedSkills: input.testedSkills ?? [],
    supportingSkills: input.supportingSkills ?? [],
    problemContext: "",
    candidateTask: "",
    companyContext: "",
  }).preferredArtifactTypes.length > 0;
}

export function buildScenarioWorkPack(
  input: ScenarioWorkPackBuildInput
): ScenarioWorkPackBuildResult {
  const caseSpec = buildScenarioCaseSpec(input);
  const publicPack = projectCaseSpecToWorkPack(caseSpec);
  const trustedEvaluatorSourceLedger =
    input.trustedEvaluatorSourceLedger ?? [];
  const evaluatorPack = projectCaseSpecToEvaluationPack(
    caseSpec,
    publicPack,
    trustedEvaluatorSourceLedger
  );
  const validation = validateScenarioWorkPack(publicPack, evaluatorPack, {
    evaluationApproach: input.evaluationApproach,
    materialContract: input.materialContract,
    trustedEvaluatorSourceLedger,
  });
  return { caseSpec, publicPack, evaluatorPack, validation };
}

export function buildScenarioCaseSpec(
  input: ScenarioWorkPackBuildInput
): ScenarioCaseSpecV1 {
  const roleCapabilityProfile = buildRoleCapabilityProfile({
    roleFamily: input.roleFamily,
    scenarioType: input.scenarioType,
    jobTitle: input.jobTitle,
    measuredSkillAreas: input.measuredSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
    problemContext: input.problemContext,
    candidateTask: input.candidateTask,
    companyContext: input.companyContext ?? "",
  });
  const creativeWorkSamplePlan = buildCreativeWorkSamplePlan(input);
  const domain = inferDomainSpec(input);
  const domainContract = buildDomainContract(domain);
  const workModes = inferWorkModes(input, roleCapabilityProfile);
  const scenarioFormat = inferScenarioFormat(input, roleCapabilityProfile);
  const durationMinutes = estimateDurationMinutes(input, roleCapabilityProfile);
  const artifactPlan = buildArtifactPlan(roleCapabilityProfile, workModes, input);
  const caseId = `case_${sha256(
    [input.jobAnalysisId, input.selectedScenarioId, input.generationKey].join("|")
  ).slice(0, 14)}`;
  const selectedScenarioSnapshot = {
    id: input.selectedScenarioId,
    generationKey: input.generationKey,
    title: input.scenarioType,
    problemContext: input.problemContext,
    candidateTask: input.candidateTask,
    measuredSkillAreas: input.measuredSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
    scenarioDifficulty: input.scenarioDifficulty ?? null,
    assessmentDurationMinutes: input.assessmentDurationMinutes ?? null,
    requiredQuestionCount: input.requiredQuestionCount ?? null,
    scenarioType: input.scenarioType,
    evaluationApproach: input.evaluationApproach ?? null,
    materialContract: input.materialContract ?? null,
    approvedEvaluationPlanHash:
      input.selectedScenarioApprovedEvaluationPlanHash ?? null,
    creativeWorkSamplePlannerVersion: CREATIVE_WORK_SAMPLE_PLANNER_VERSION,
    workActivityExtraction: creativeWorkSamplePlan.extraction,
    creativeWorkSamplePlan,
  };
  const partial = {
    version: SCENARIO_CASE_SPEC_VERSION,
    caseId,
    scenarioFormat,
    durationMinutes,
    selectedScenarioSnapshot,
    approvedJobAnalysisSnapshotHash: input.approvedJobContextHash ?? null,
    approvedEvaluationPlanSnapshotHash: input.approvedEvaluationPlanHash ?? null,
    roleCapabilityProfile,
    seniority: input.seniority ?? "",
    businessContext: cleanText(input.companyContext) || domain.label,
    domainActors: domain.actors,
    domainEntities: domain.entities,
    domainEvents: domain.events,
    constraints: buildConstraints(input, domain),
    workModes,
    candidateGoal:
      cleanText(input.candidateTask) ||
      `Verilen materyallerle ${domain.label} bağlamındaki problemi kanıta dayalı çözün.`,
    expectedOutputs: expectedOutputsFor(roleCapabilityProfile, workModes, domain),
    ...domainContract,
    artifactPlan,
    publicFacts: [
      cleanText(input.problemContext),
      cleanText(input.candidateTask),
      ...input.measuredSkillAreas,
    ].filter(Boolean),
    hiddenFacts: [
      `Primary role capability: ${roleCapabilityProfile.primaryFamilyId}`,
      `Primary work mode: ${workModes.primary}`,
    ],
    hiddenAnomalies: hiddenAnomaliesFor(domain, roleCapabilityProfile),
    expectedFindings: expectedFindingsFor(domain, roleCapabilityProfile),
    acceptableAlternatives: [
      "Farklı ama mevcut artifact'lara referans veren kanıt sırası kabul edilebilir.",
      "Candidate açık varsayımlarını belirtirse pseudo-code veya pseudo-SQL kabul edilebilir.",
    ],
    scoringEvidenceMap: [] as ScenarioCaseSpecV1["scoringEvidenceMap"],
  };
  const caseHash = sha256(stableStringify(partial));
  const withHash = { ...partial, caseHash };
  const scoringEvidenceMap = buildScoringEvidenceMap(withHash, artifactPlan);
  return scenarioCaseSpecSchema.parse({ ...withHash, scoringEvidenceMap });
}

export function buildRoleCapabilityProfile(input: {
  roleFamily: string;
  scenarioType: string;
  jobTitle: string;
  measuredSkillAreas: string[];
  testedSkills: string[];
  supportingSkills: string[];
  problemContext: string;
  candidateTask: string;
  companyContext: string;
}): RoleCapabilityProfile {
  const measuredSkillAreas = filterWeakAssessmentSkillSignals(input.measuredSkillAreas, input);
  const testedSkills = filterWeakAssessmentSkillSignals(input.testedSkills, input);
  const supportingSkills = filterWeakAssessmentSkillSignals(input.supportingSkills, input);
  const classification = resolveRoleCapabilityClassification({
    roleFamily: input.roleFamily,
    jobTitle: input.jobTitle,
    candidateTask: input.candidateTask,
    problemContext: input.problemContext,
    scenarioType: input.scenarioType,
    measuredSkillAreas,
    testedSkills,
    supportingSkills,
  });
  const text = [
    input.scenarioType,
    input.problemContext,
    input.candidateTask,
    input.companyContext,
    ...measuredSkillAreas,
    ...testedSkills,
    ...supportingSkills,
  ].map(stripSystemMetadataSignals).join(" ");
  const scores = CAPABILITY_SIGNALS.map((signal) => {
    const score = signal.patterns.filter((pattern) => pattern.test(text)).length;
    return {
      signal,
      score,
    };
  }).sort((left, right) => right.score - left.score);
  const primarySignal =
    CAPABILITY_SIGNALS.find(
      (signal) => signal.familyId === classification.primaryFamilyId
    ) ?? fallbackCapabilitySignal(classification.primaryFamilyId);
  const secondary = scores
    .filter(
      (item) =>
        item.score > 0 &&
        item.signal.familyId !== classification.primaryFamilyId
    )
    .slice(0, 2);
  const artifactTypes = unique([
    ...primarySignal.artifacts,
    ...secondary.flatMap((item) =>
      item.signal.artifacts
        .filter((artifactType) => artifactType !== "ai_ml")
        .slice(0, 2)
    ),
  ]);
  const workModes = unique([
    ...primarySignal.workModes,
    ...secondary.flatMap((item) => item.signal.workModes.slice(0, 1)),
  ]);
  const explicitSpecialization =
    input.roleFamily.trim() &&
    !/^(other|unknown|generic|unspecified|belirtilmedi|diğer|diger)$/i.test(
      input.roleFamily.trim()
    )
      ? input.roleFamily.trim()
      : "";
  return roleCapabilityProfileSchema.parse({
    version: ROLE_CAPABILITY_TAXONOMY_VERSION,
    primaryFamilyId: classification.primaryFamilyId,
    secondaryFamilyIds: secondary.map((item) => item.signal.familyId),
    specializations: unique([
      explicitSpecialization,
      ...primarySignal.specializations,
      ...measuredSkillAreas,
      ...testedSkills,
      ...supportingSkills,
      ...secondary.flatMap((item) => item.signal.specializations),
    ]).filter(Boolean).slice(0, 12),
    capabilityIds: unique([
      classification.primaryFamilyId,
      ...secondary.map((item) => item.signal.familyId),
      ...measuredSkillAreas.map(slugify),
      ...testedSkills.map(slugify),
      ...supportingSkills.map(slugify),
    ])
      .filter(Boolean)
      .slice(0, 18),
    preferredWorkModes: workModes.length ? workModes : ["analyze"],
    preferredArtifactTypes: artifactTypes.length ? artifactTypes : ["document"],
    confidence: classification.confidence,
    evidence: classification.evidence,
  });
}

function fallbackCapabilitySignal(
  familyId: RoleCapabilityFamilyId
): CapabilitySignal {
  return {
    familyId,
    patterns: [],
    artifacts: ["document"],
    workModes: ["analyze", "communicate_explain"],
    specializations: [familyId.replace(/_/g, " ")],
  };
}

function stripSystemMetadataSignals(value: string) {
  return cleanText(value)
    .replace(
      /\b(ai_generated|deterministic_fallback|schemaVersion|schema_version|cacheStatus|cache_status|fallbackReason|fallback_reason|validatorVersion|validator_version|promptVersion|prompt_version|modelVersion|model_version)\b/gi,
      " "
    )
    .replace(
      /\b(ai[-_\s]?generated|deterministic validator|role[-_\s]?aware|fallback|cache|schema version|prompt version|model version|generation metadata)\b/gi,
      " "
    );
}

function filterWeakAssessmentSkillSignals(
  values: string[],
  input: {
    roleFamily: string;
    scenarioType: string;
    jobTitle: string;
    measuredSkillAreas: string[];
    testedSkills: string[];
    supportingSkills: string[];
    problemContext: string;
    candidateTask: string;
    companyContext: string;
  }
) {
  const context = [
    input.roleFamily,
    input.scenarioType,
    input.jobTitle,
    input.problemContext,
    input.candidateTask,
    input.companyContext,
  ].join(" ");
  return values
    .map(stripSystemMetadataSignals)
    .map(cleanText)
    .filter(Boolean)
    .filter((value) => !isWeakAssessmentSignal(value, context));
}

function isWeakAssessmentSignal(value: string, context: string) {
  const normalized = slugify(value);
  const tokens = new Set(normalized.split("_").filter(Boolean));
  const contextText = context.toLocaleLowerCase("tr-TR");
  if (/^(model|prompt|schema|validator|cache|fallback)$/.test(normalized)) return true;
  if (/ai_generated|schema_version|schemaversion|validator|prompt|fallback|cache/.test(normalized)) {
    return true;
  }
  if (/github|git_hub|profile|profil/.test(normalized)) return true;
  if (normalized === "r" || normalized === "r_programming") {
    return !/\b(data analyst|analytics|istatistik|statistics|r programming|r dili)\b/i.test(contextText);
  }
  if (["excel", "csv", "spreadsheet", "e", "tablo"].some((token) => tokens.has(token))) {
    return !/\b(import|export|upload|bulk|toplu|dosya aktar|file import|csv parsing|spreadsheet reporting|excel rapor|raporlama)\b/i.test(contextText);
  }
  if (["map", "harita", "route", "rota", "tracking", "takip"].some((token) => tokens.has(token))) {
    return !/\b(map ui|harita|route optimization|rota optimizasyon|gps|konum|lokasyon|vehicle tracking|araç takip|arac takip)\b/i.test(contextText);
  }
  return false;
}

function projectCaseSpecToWorkPack(caseSpec: ScenarioCaseSpecV1): ScenarioWorkPackV1 {
  const artifacts = buildArtifacts(caseSpec).filter((artifact) => artifact.candidateVisible);
  const answerSections = buildAnswerSections(caseSpec, artifacts);
  const ownershipPrompts = buildOwnershipPrompts(caseSpec, artifacts);
  const packWithoutHash = {
    version: SCENARIO_WORK_PACK_VERSION,
    kind: "scenario_work_pack" as const,
    caseId: caseSpec.caseId,
    caseHash: caseSpec.caseHash,
    scenarioFormat: caseSpec.scenarioFormat,
    durationMinutes: caseSpec.durationMinutes,
    title: titleForWorkPack(caseSpec),
    description:
      "Bu paket, seçilen senaryoya bağlı çalışma materyallerini ve cevap bölümlerini içerir.",
    syntheticDataNotice:
      syntheticNoticeForCase(caseSpec),
    candidateBrief: {
      problem:
        caseSpec.publicFacts[0] ||
        `${caseSpec.businessContext} bağlamında bir teknik problem bildirildi.`,
      task: caseSpec.candidateGoal,
      expectedDeliverables: caseSpec.expectedOutputs,
    },
    roleCapabilityProfile: caseSpec.roleCapabilityProfile,
    workModes: caseSpec.workModes,
    artifacts,
    answerSections,
    ownershipPrompts,
    reportedObservations: [
      caseSpec.publicFacts[0] ||
        `${caseSpec.businessContext} bağlamında bir teknik problem bildirildi.`,
    ],
    publicFacts: caseSpec.publicFacts,
    candidateVisibleNotes: candidateVisibleNotesForCase(caseSpec),
  };
  const packHash = sha256(stableStringify(packWithoutHash));
  return scenarioWorkPackSchema.parse({ ...packWithoutHash, packHash });
}

function projectCaseSpecToEvaluationPack(
  caseSpec: ScenarioCaseSpecV1,
  publicPack: ScenarioWorkPackV1,
  trustedEvaluatorSourceLedger: TrustedEvaluatorSourceLedger
): ScenarioWorkPackEvaluationV1 {
  const evidenceIndex = buildCandidateEvidenceIndex({
    artifacts: publicPack.artifacts,
    questions: publicPack.answerSections,
  });
  const evidenceRefForArtifact = (artifactId: string) => {
    const fieldId = Array.from(
      evidenceIndex.artifactsById.get(artifactId)?.projectedFieldIds ?? []
    ).sort()[0];
    return fieldId ? { artifactId, fieldId } : null;
  };
  const sectionRubrics = publicPack.answerSections.map((section, index) => {
    const evidenceRefs = section.relevantArtifactIds
      .map(evidenceRefForArtifact)
      .filter(
        (ref): ref is { artifactId: string; fieldId: string } => Boolean(ref)
      )
      .slice(0, 2);
    return {
      answerSectionId: section.id,
      measuredCapabilityIds: [
        caseSpec.roleCapabilityProfile.capabilityIds[index] ??
          caseSpec.roleCapabilityProfile.capabilityIds[0] ??
          caseSpec.roleCapabilityProfile.primaryFamilyId,
      ],
      criteria: [
        {
          id: `criterion_${section.id}`,
          capabilityId:
            caseSpec.roleCapabilityProfile.capabilityIds[index] ??
            caseSpec.roleCapabilityProfile.capabilityIds[0] ??
            caseSpec.roleCapabilityProfile.primaryFamilyId,
          evidenceRefs,
          strongSignal: `${section.title} cevabı ilgili artifact alanındaki gözlemlenebilir kanıtı kararına bağlar.`,
          weakSignal: `${section.title} cevabı genel kalır ve ilgili artifact alanını kanıt olarak kullanmaz.`,
          disqualifyingError: `${section.title} cevabında candidate-visible materyalde olmayan bir sonucu gerçekleşmiş gibi sunar.`,
        },
      ],
    };
  });
  const expectedFindings = caseSpec.expectedFindings.flatMap(
    (description, index) => {
      const artifact = publicPack.artifacts[index % publicPack.artifacts.length];
      const evidenceRef = artifact
        ? evidenceRefForArtifact(artifact.id)
        : null;
      return evidenceRef
        ? [
            {
              id: `finding_${index + 1}`,
              description,
              derivationMode: "diagnose" as const,
              requiredEvidenceRefs: [evidenceRef],
              requiredRuleIds: [],
              candidateVisible: false as const,
            },
          ]
        : [];
    }
  );
  return scenarioWorkPackEvaluationSchema.parse({
    version: SCENARIO_WORK_PACK_EVALUATION_VERSION,
    evaluatorContractVersion: EVALUATOR_CONTRACT_VERSION,
    trustedSourceLedgerIdentity:
      buildTrustedEvaluatorSourceLedgerIdentity(trustedEvaluatorSourceLedger),
    caseId: caseSpec.caseId,
    caseHash: caseSpec.caseHash,
    candidatePackHash: publicPack.packHash,
    expectedFindings,
    acceptableAlternatives: stableDedupeEvaluatorStrings(
      caseSpec.acceptableAlternatives
    ),
    packageGuidance: {
      strongSignals: [
        "Aday kararını candidate-visible artifact kanıtına bağlar.",
      ],
      weakSignals: [
        "Aday materyale referans vermeden genel bir cevap verir.",
      ],
      disqualifyingErrors: [
        "Aday candidate-visible pakette olmayan veri veya sonucu gerçekmiş gibi sunar.",
      ],
    },
    keyEvidenceBehaviors: [
      "Aday kararını en az iki artifact referansına bağlar.",
      "Aday artifact'ta bulunmayan domain, tablo, endpoint veya log uydurmaz.",
      "Aday role ve seniority seviyesine uygun kapsamda çözüm önerir.",
    ],
    hiddenAnomalies: caseSpec.hiddenAnomalies,
    failureModes: failureModesFor(caseSpec),
    roleSeniorityExpectations: [
      `${caseSpec.seniority || "Belirtilen"} kıdem için kapsamı net, uygulanabilir ve kanıtlı tutmak.`,
    ],
    artifactEvidenceMap: publicPack.artifacts.map((artifact) => ({
      artifactId: artifact.id,
      expectedUse: `${artifact.title} materyalini ilgili cevap bölümünde kanıt olarak kullanır.`,
      visibleFieldIds: Array.from(
        evidenceIndex.artifactsById.get(artifact.id)?.projectedFieldIds ?? []
      ).sort(),
      answerSectionIds: publicPack.answerSections
        .filter((section) => section.relevantArtifactIds.includes(artifact.id))
        .map((section) => section.id),
    })),
    answerSectionRubric: sectionRubrics,
    ownershipEvidenceExpectations: publicPack.ownershipPrompts.map(
      (prompt) => `${prompt.title}: ${prompt.evidenceHint}`
    ),
  });
}

function syntheticNoticeForCase(caseSpec: ScenarioCaseSpecV1) {
  const domain = domainFromCase(caseSpec);
  if (domain.id === "fleet_fuel_reporting") {
    return "Bu değerlendirmedeki araç, plaka, yakıt ve kilometre kayıtları sentetiktir; gerçek filo veya müşteri verisi içermez.";
  }
  if (domain.id === "ai_feature_evaluation") {
    return "Bu değerlendirmedeki eval case, model çıktısı ve feedback örnekleri sentetiktir; gerçek kullanıcı veya model logu içermez.";
  }
  if (domain.id === "game_event_success") {
    return "Bu değerlendirmedeki oyuncu segmenti, event ve başarı oranı verileri sentetiktir; gerçek oyuncu verisi içermez.";
  }
  return "Bu değerlendirmedeki kayıt, kullanıcı, log ve veri örnekleri sentetiktir; gerçek kişi veya müşteri verisi içermez.";
}

function candidateVisibleNotesForCase(caseSpec: ScenarioCaseSpecV1) {
  const hasVisual = caseSpec.artifactPlan.some((plan) =>
    isVisualWorkSampleArtifactType(plan.type)
  );
  if (
    hasVisual ||
    caseSpec.roleCapabilityProfile.primaryFamilyId === "ux_research_design_content" ||
    caseSpec.roleCapabilityProfile.primaryFamilyId === "product_project_delivery"
  ) {
    return [
      "Yalnızca bu çalışma paketindeki materyallere dayanarak cevap verin.",
      "Ekran, akış, state, component veya kullanıcı etkisi için varsayım yaparsanız açıkça belirtin.",
    ];
  }
  return [
    "Yalnızca bu çalışma paketindeki materyallere dayanarak cevap verin.",
    "Kod, SQL veya tasarım gerekiyorsa pseudo format kabul edilir; varsayımlarınızı açık yazın.",
  ];
}

export function validateScenarioWorkPack(
  publicPack: unknown,
  evaluatorPack?: unknown,
  materialContext?: {
    evaluationApproach?: EvaluationApproachSnapshot | null;
    materialContract?: EvaluationApproachMaterialContract | null;
    trustedEvaluatorSourceLedger?: TrustedEvaluatorSourceLedger;
    trustedSourceLedgerIdentity?: string | null;
  }
): ScenarioWorkPackValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed = scenarioWorkPackSchema.safeParse(publicPack);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      warnings,
    };
  }
  const pack = parsed.data;
  if (!pack.answerSections.some((section) => section.required === true)) {
    errors.push(
      "Scenario work pack must include at least one required answer section."
    );
  }
  const artifactIds = new Set(pack.artifacts.map((artifact) => artifact.id));
  if (pack.artifacts.some((artifact) => !artifact.candidateVisible)) {
    errors.push("Candidate work pack contains candidateVisible=false artifact.");
  }
  const serialized = JSON.stringify(pack);
  if (/hiddenAnomalies|answerSectionRubric|scoringGuidance|expectedFindings/i.test(serialized)) {
    errors.push("Candidate-visible work pack contains evaluator-only keys.");
  }
  if (/assessmentBlueprint|assessmentMetadata|rubricUseOnly|influencesWorkPackGeneration/i.test(serialized)) {
    errors.push("Candidate-visible work pack contains assessment metadata.");
  }
  if (containsPii(serialized)) {
    errors.push("Candidate-visible work pack appears to contain PII.");
  }
  const critic = critiqueScenarioWorkPack({
    extraction: extractWorkActivity({
      jobAnalysisId: pack.caseId,
      selectedScenarioId: pack.caseId,
      generationKey: pack.packHash,
      roleFamily: pack.roleCapabilityProfile.primaryFamilyId,
      scenarioType: pack.scenarioFormat,
      jobTitle: pack.roleCapabilityProfile.specializations.join(" "),
      problemContext: pack.candidateBrief.problem,
      candidateTask: pack.candidateBrief.task,
      companyContext: pack.publicFacts.join(" "),
      reportedProblems: pack.candidateVisibleNotes,
      seniority: "",
      measuredSkillAreas: pack.roleCapabilityProfile.capabilityIds,
      testedSkills: [],
      supportingSkills: [],
    }),
    pack,
  });
  warnings.push(...critic.blockingIssues);
  warnings.push(...critic.warnings);
  if (/km\/litre|km\/liter|km_per_liter|kilometers_per_liter|litres_per_100_km/i.test(serialized)) {
    warnings.push("Work pack mixes fuel economy units; use canonical liters_per_100_km / L/100 km only.");
  }
  for (const artifact of pack.artifacts) {
    if (artifact.sourceCaseHash !== pack.caseHash) {
      errors.push(`${artifact.id} sourceCaseHash does not match pack caseHash.`);
    }
    if (artifact.type === "state_cards") {
      const primaryContent = compiledStateCardsContentSchema.safeParse(
        artifact.content
      );
      if (!primaryContent.success) {
        errors.push(
          ...primaryContent.error.issues.map((issue) => {
            const path = issue.path.length
              ? `.content.${issue.path.join(".")}`
              : ".content";
            return `${artifact.id} state_cards primary content is invalid at ${artifact.id}${path}: ${issue.message}`;
          })
        );
      }
    }
    const contentText = JSON.stringify(artifact.content);
    if (/TODO_COMPANY|REAL_CUSTOMER|answer_key/i.test(contentText)) {
      errors.push(`${artifact.id} contains unsafe placeholder or answer-key text.`);
    }
    if (artifact.type === "ai_ml" && pack.roleCapabilityProfile.primaryFamilyId !== "ai_ml_intelligent_systems") {
      warnings.push(`${artifact.id} is AI/ML material without primary AI/ML role capability.`);
    }
    if (/için\s+[a-z0-9_]+\s+alanı/i.test(contentText)) {
      warnings.push(`${artifact.id} contains generic field descriptions.`);
    }
  }
  const referencedArtifactIds = new Set<string>();
  for (const section of pack.answerSections) {
    for (const artifactId of section.relevantArtifactIds) {
      referencedArtifactIds.add(artifactId);
      if (!artifactIds.has(artifactId)) {
        errors.push(`${section.id} references missing artifact ${artifactId}.`);
      }
    }
    validateSectionReferences(section, pack, errors);
  }
  for (const prompt of pack.ownershipPrompts) {
    for (const artifactId of prompt.relevantArtifactIds) {
      if (!artifactIds.has(artifactId)) {
        errors.push(`${prompt.id} references missing artifact ${artifactId}.`);
      }
    }
  }
  if (!pack.answerSections.some((section) => section.relevantArtifactIds.length > 0)) {
    errors.push("No answer section references artifacts.");
  }
  for (const artifact of pack.artifacts) {
    if (!referencedArtifactIds.has(artifact.id)) {
      warnings.push(`${artifact.id} is candidate-visible but not used by any answer section.`);
    }
  }
  const durationResolution = resolveEffectiveAssessmentDuration({
    workPack: pack,
  });
  warnings.push(
    ...durationResolution.warnings.map(assessmentDurationWarningMessage)
  );
  if (evaluatorPack !== undefined) {
    const evaluation = scenarioWorkPackEvaluationSchema.safeParse(evaluatorPack);
    if (!evaluation.success) {
      errors.push(
        ...evaluation.error.issues.map(
          (issue) => `evaluation.${issue.path.join(".")}: ${issue.message}`
        )
      );
    } else {
      if (evaluation.data.caseId !== pack.caseId) {
        errors.push("Evaluator caseId does not match candidate pack.");
      }
      if (evaluation.data.caseHash !== pack.caseHash) {
        errors.push("Evaluator caseHash does not match candidate pack.");
      }
      if (evaluation.data.candidatePackHash !== pack.packHash) {
        errors.push("Evaluator candidatePackHash does not match candidate pack.");
      }
      for (const entry of evaluation.data.artifactEvidenceMap) {
        if (!artifactIds.has(entry.artifactId)) {
          errors.push(`Evaluator references missing artifact ${entry.artifactId}.`);
        }
      }
      const evidenceIndex = buildCandidateEvidenceIndex({
        artifacts: pack.artifacts,
        questions: pack.answerSections,
      });
      const evaluatorArtifactIds = new Set<string>();
      for (const artifact of evaluation.data.evaluatorArtifacts ?? []) {
        if (artifactIds.has(artifact.id) || evaluatorArtifactIds.has(artifact.id)) {
          errors.push(
            `[EVALUATOR_ARTIFACT_ID_DUPLICATE] artifact=${artifact.id}`
          );
        }
        evaluatorArtifactIds.add(artifact.id);
        if (artifact.sourceCaseHash !== pack.caseHash) {
          errors.push(
            `[EVALUATOR_ARTIFACT_CASE_HASH_MISMATCH] artifact=${artifact.id}`
          );
        }
      }
      const expectedFindingEvidenceIndex =
        buildEvaluatorArtifactEvidenceIndex({
          artifacts: [
            ...pack.artifacts,
            ...(evaluation.data.evaluatorArtifacts ?? []),
          ],
        });
      for (const artifact of pack.artifacts) {
        const matches = evaluation.data.artifactEvidenceMap.filter(
          (entry) => entry.artifactId === artifact.id
        );
        if (matches.length !== 1) {
          errors.push(
            `[EVALUATOR_EVIDENCE_MAP_INVALID] artifact=${artifact.id} expected exactly one evidence-map entry.`
          );
          continue;
        }
        const expectedFieldIds = Array.from(
          evidenceIndex.artifactsById.get(artifact.id)?.projectedFieldIds ?? []
        ).sort();
        const actualFieldIds = stableDedupeEvaluatorStrings(
          matches[0].visibleFieldIds
        ).sort();
        if (
          actualFieldIds.length !== matches[0].visibleFieldIds.length ||
          actualFieldIds.join("\u0000") !== expectedFieldIds.join("\u0000")
        ) {
          errors.push(
            `[EVALUATOR_EVIDENCE_MAP_INVALID] artifact=${artifact.id} visible fields do not match the candidate projection.`
          );
        }
        const expectedSectionIds = pack.answerSections
          .filter((section) => section.relevantArtifactIds.includes(artifact.id))
          .map((section) => section.id)
          .sort();
        const actualSectionIds = stableDedupeEvaluatorStrings(
          matches[0].answerSectionIds
        ).sort();
        if (
          actualSectionIds.length !== matches[0].answerSectionIds.length ||
          actualSectionIds.join("\u0000") !== expectedSectionIds.join("\u0000")
        ) {
          errors.push(
            `[EVALUATOR_EVIDENCE_MAP_INVALID] artifact=${artifact.id} answer sections do not match candidate references.`
          );
        }
      }
      const rubricBySectionId = new Map(
        evaluation.data.answerSectionRubric.map((rubric) => [
          rubric.answerSectionId,
          rubric,
        ])
      );
      for (const section of pack.answerSections) {
        const matches = evaluation.data.answerSectionRubric.filter(
          (rubric) => rubric.answerSectionId === section.id
        );
        if (matches.length !== 1) {
          errors.push(
            `[EVALUATOR_SECTION_RUBRIC_UNAVAILABLE] answerSection=${section.id}`
          );
        }
      }
      for (const rubric of evaluation.data.answerSectionRubric) {
        if (!pack.answerSections.some((section) => section.id === rubric.answerSectionId)) {
          errors.push(
            `[EVALUATOR_SECTION_RUBRIC_UNAVAILABLE] unknown answerSection=${rubric.answerSectionId}`
          );
        }
      }
      const integrity = validateEvaluatorEvidenceContract({
        index: evidenceIndex,
        expectedFindingIndex: expectedFindingEvidenceIndex,
        questions: pack.answerSections.map((section) => {
          const rubric = rubricBySectionId.get(section.id);
          const criteria = rubric?.criteria ?? [];
          return {
            answerSectionId: section.id,
            measuredCapabilityIds: rubric?.measuredCapabilityIds ?? [],
            referencedArtifactIds: section.relevantArtifactIds,
            criteria,
          };
        }),
        expectedFindings: evaluation.data.expectedFindings,
      });
      errors.push(
        ...integrity.issues.map((issue) =>
          [
            `[${issue.code}]`,
            issue.answerSectionId
              ? `answerSection=${issue.answerSectionId}`
              : "",
            issue.criterionId ? `criterion=${issue.criterionId}` : "",
            issue.expectedFindingId
              ? `finding=${issue.expectedFindingId}`
              : "",
            issue.artifactId ? `artifact=${issue.artifactId}` : "",
            issue.fieldId ? `field=${issue.fieldId}` : "",
          ]
            .filter(Boolean)
            .join(" ")
        )
      );
      const packageGuidanceIntegrity = validateEvaluatorSignalCollections(
        evaluation.data.packageGuidance
      );
      errors.push(
        ...packageGuidanceIntegrity.issues.map(
          (issue) => `[${issue.code}] packageGuidance`
        )
      );
      if (
        stableDedupeEvaluatorStrings(
          evaluation.data.acceptableAlternatives
        ).length !== evaluation.data.acceptableAlternatives.length
      ) {
        errors.push(
          "[EVALUATOR_ACCEPTABLE_ALTERNATIVES_DUPLICATE] Evaluator alternatives must be unique."
        );
      }
      const ruleIds = new Set<string>();
      for (const rule of evaluation.data.businessRules ?? []) {
        if (ruleIds.has(rule.id)) {
          errors.push(`[BUSINESS_RULE_ID_DUPLICATE] rule=${rule.id}`);
        }
        ruleIds.add(rule.id);
        if (
          rule.sourceType !== "ai_proposed" &&
          rule.sourceRefIds.length === 0
        ) {
          errors.push(
            `[BUSINESS_RULE_SOURCE_REFERENCE_INVALID] rule=${rule.id}`
          );
        }
        if (
          stableDedupeEvaluatorStrings(rule.sourceRefIds).length !==
          rule.sourceRefIds.length
        ) {
          errors.push(
            `[BUSINESS_RULE_SOURCE_REFERENCE_INVALID] duplicate sourceRefIds rule=${rule.id}`
          );
        }
      }
      const findingIds = new Set<string>();
      for (const finding of evaluation.data.expectedFindings) {
        if (findingIds.has(finding.id)) {
          errors.push(
            `[EVALUATOR_EXPECTED_FINDING_UNSUPPORTED] duplicate finding=${finding.id}`
          );
        }
        findingIds.add(finding.id);
        for (const requiredRuleId of finding.requiredRuleIds) {
          if (!ruleIds.has(requiredRuleId)) {
            errors.push(
              `[EVALUATOR_EXPECTED_FINDING_UNSUPPORTED] finding=${finding.id} rule=${requiredRuleId}`
            );
          }
        }
      }
      const trustedLedger = materialContext?.trustedEvaluatorSourceLedger;
      const expectedLedgerIdentity = trustedLedger
        ? buildTrustedEvaluatorSourceLedgerIdentity(trustedLedger)
        : materialContext?.trustedSourceLedgerIdentity ?? null;
      if (
        expectedLedgerIdentity &&
        evaluation.data.trustedSourceLedgerIdentity !== expectedLedgerIdentity
      ) {
        errors.push(
          "[BUSINESS_RULE_PROVENANCE_AMBIGUOUS] Evaluator trusted source ledger identity does not match the server input."
        );
      }
      if (trustedLedger) {
        const provenance = resolveCanonicalBusinessRulesProvenance(
          evaluation.data.businessRules ?? [],
          trustedLedger
        );
        errors.push(
          ...provenance.issues.map(
            (issue) => `[${issue.code}] rule=${issue.ruleId}`
          )
        );
        for (const [index, canonicalRule] of provenance.rules.entries()) {
          const storedRule = evaluation.data.businessRules?.[index];
          if (
            !storedRule ||
            storedRule.sourceType !== canonicalRule.sourceType ||
            storedRule.sourceRefIds.join("\u0000") !==
              canonicalRule.sourceRefIds.join("\u0000")
          ) {
            errors.push(
              `[BUSINESS_RULE_PROVENANCE_AMBIGUOUS] rule=${storedRule?.id ?? canonicalRule.id}`
            );
          }
        }
      } else if (
        !expectedLedgerIdentity &&
        (evaluation.data.businessRules ?? []).some(
          (rule) =>
            rule.sourceType !== "ai_proposed" || rule.sourceRefIds.length > 0
        )
      ) {
        errors.push(
          "[BUSINESS_RULE_SOURCE_REFERENCE_INVALID] Trusted provenance cannot be validated without the server ledger identity."
        );
      }
    }
  }
  if (materialContext?.evaluationApproach?.id === "code_review") {
    const materialValidation =
      validateCompiledEvaluationApproachMaterialContract({
        evaluationApproach: materialContext.evaluationApproach,
        materialContract: materialContext.materialContract,
        workPack: pack,
      });
    if (!materialValidation.ok) {
      errors.push(
        formatEvaluationApproachMaterialIssues(materialValidation.issues)
      );
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

function validateSectionReferences(
  section: ScenarioWorkPackV1["answerSections"][number],
  pack: ScenarioWorkPackV1,
  errors: string[]
) {
  const promptText = section.prompt.toLocaleLowerCase("tr-TR");
  for (const artifactId of section.relevantArtifactIds) {
    const artifact = pack.artifacts.find((item) => item.id === artifactId);
    if (!artifact) continue;
    if (artifact.type === "data" && /\b(sql|tablo|kolon|table|column)\b/i.test(promptText)) {
      const table = asTableContent(artifact.content);
      if (!table) {
        errors.push(`${section.id} asks for data/table reasoning but ${artifact.id} is not table content.`);
      }
    }
    if (artifact.type === "api" && /\bendpoint|request|response|api\b/i.test(promptText)) {
      const api = asApiContent(artifact.content);
      if (!api?.path || !api?.method) {
        errors.push(`${section.id} asks for API reasoning but ${artifact.id} has no API contract.`);
      }
    }
    if (artifact.type === "code" && /\bcode|kod|function|dosya|file\b/i.test(promptText)) {
      const code = asCodeContent(artifact.content);
      if (!code?.fileName || !code?.code) {
        errors.push(`${section.id} asks for code reasoning but ${artifact.id} has no code snippet.`);
      }
    }
  }
}

export function parseScenarioWorkPack(value?: string | null) {
  if (!value) return undefined;
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    const result = scenarioWorkPackSchema.safeParse(parsed);
    if (result.success) return result.data;
    const legacy = adaptLegacyRelationalDataPack(parsed);
    return legacy;
  } catch {
    return undefined;
  }
}

export function parseScenarioWorkPackEvaluation(value?: string | null) {
  if (!value) return undefined;
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    const result = scenarioWorkPackEvaluationSchema.safeParse(parsed);
    if (result.success) return result.data;
    const legacy = legacyScenarioWorkPackEvaluationSchema.safeParse(parsed);
    return legacy.success
      ? {
          ...legacy.data,
          acceptableAlternatives: stableDedupeEvaluatorStrings(
            legacy.data.acceptableAlternatives
          ),
        }
      : undefined;
  } catch {
    return undefined;
  }
}

export function workPackArtifactToText(artifact: ScenarioArtifact) {
  const table = asTableContent(artifact.content);
  if (table) return tableContentToCsv(table);
  if (typeof artifact.content === "string") return artifact.content;
  return JSON.stringify(artifact.content, null, 2);
}

export function tableContentToCsv(table: {
  columns: Array<{ name: string }>;
  rows: Array<Record<string, unknown>>;
}) {
  const headers = table.columns.map((column) => column.name);
  const lines = [
    headers.join(","),
    ...table.rows.map((row) =>
      headers.map((header) => csvEscape(row[header])).join(",")
    ),
  ];
  return `${lines.join("\n")}\n`;
}

function buildArtifacts(caseSpec: ScenarioCaseSpecV1): ScenarioArtifact[] {
  return caseSpec.artifactPlan.map((plan) => {
    const content = contentForArtifact(caseSpec, plan.type, plan.subtype);
    return scenarioArtifactSchema.parse({
      id: `${plan.type}_${slugify(plan.subtype)}`,
      type: plan.type,
      subtype: plan.subtype,
      title: titleForArtifact(caseSpec, plan.type, plan.subtype),
      description: plan.purpose,
      content,
      languageOrFormat: formatForArtifact(plan.type, plan.subtype),
      downloadable: true,
      candidateVisible: plan.type !== "existing_test_case",
      evidenceTier: plan.evidenceTier,
      sourceCaseHash: caseSpec.caseHash,
    });
  });
}

function buildAnswerSections(
  caseSpec: ScenarioCaseSpecV1,
  artifacts: ScenarioArtifact[]
): ScenarioWorkPackV1["answerSections"] {
  const ids = new Set(artifacts.map((artifact) => artifact.id));
  const domain = domainFromCase(caseSpec);
  const isGeospatialFrontend = domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID;
  const has = (type: ScenarioArtifact["type"]) =>
    artifacts.find((artifact) => artifact.type === type)?.id;
  const sections: ScenarioWorkPackV1["answerSections"] = [];
  const visualArtifactIds = artifacts
    .filter((artifact) => isVisualWorkSampleArtifactType(artifact.type))
    .map((artifact) => artifact.id);
  if (visualArtifactIds.length > 0) {
    const isProduct =
      caseSpec.roleCapabilityProfile.primaryFamilyId === "product_project_delivery";
    sections.push({
      id: isProduct ? "product_design_decision" : "design_work_sample",
      title: isProduct
        ? "Ürün kararını ve trade-off'u netleştir"
        : "Ekran, akış ve component kararını gerekçelendir",
      phase: "recommendation",
      prompt: isProduct
        ? "Karar panosu, kullanıcı akışı ve ürün sinyallerini kullanarak hangi yönü önereceğinizi, trade-off'u ve başarı ölçütünü açıklayın."
        : "Ekran, akış, state, component veya erişilebilirlik materyallerini kullanarak ana sürtünmeyi, kullanıcı etkisini ve önerdiğiniz tasarım kararını açıklayın.",
      responseMode: isProduct ? "product_decision" : "ui_decision",
      expectedResponseParts: isProduct
        ? ["önerilen yön", "trade-off", "başarı ölçütü", "risk"]
        : ["akış/state bulgusu", "kullanıcı etkisi", "tasarım kararı", "erişilebilirlik veya microcopy notu"],
      relevantArtifactIds: unique([
        ...visualArtifactIds,
        has("decision_board"),
        has("product_research"),
        has("document"),
      ].filter(Boolean) as string[]),
      required: true,
      estimatedMinutes: 12,
    });
  }
  if (has("data") || has("database")) {
    sections.push({
      id: "evidence_diagnosis",
      title: isGeospatialFrontend
        ? "Geospatial veri ve render riskini yorumla"
        : has("data") ? "Veri/metric kanıtını çıkar" : "Veri modeli ve kayıt akışını incele",
      phase: "diagnosis",
      prompt: isGeospatialFrontend
        ? "Harita katmanı, ölçüm noktası, eksik koordinat ve render gecikmesi materyallerini kullanarak hangi frontend validation ve performans risklerini ele alacağınızı açıklayın."
        : has("data")
        ? "Verilen tablo veya metric materyalinden problemi doğrulayacak ana hesaplamayı SQL veya pseudo-SQL ile kurun; bulgunuzu açıklayın."
        : "Veri modeli ve kayıt akışında problemle ilişkili tablo/alanları belirleyip doğrulama yaklaşımınızı açıklayın.",
      responseMode: isGeospatialFrontend
        ? "structured_text"
        : has("data") ? "sql_and_findings" : "structured_text",
      expectedResponseParts: isGeospatialFrontend
        ? ["harita veri kanıtı", "validation", "render performansı", "kullanıcı etkisi"]
        : has("data")
        ? ["SQL/pseudo-SQL", "bulgu", "gerekçe"]
        : ["ilgili tablo/alan", "risk", "doğrulama"],
      relevantArtifactIds: [has("data"), has("database")].filter(Boolean) as string[],
      required: true,
      estimatedMinutes: 8,
    });
  }
  if (has("api")) {
    sections.push({
      id: "api_contract_design",
      title: isGeospatialFrontend
        ? "Harita veri contract'ı ve UI state davranışını tasarla"
        : "API sözleşmesi ve hata davranışını tasarla",
      phase: "implementation",
      prompt: isGeospatialFrontend
        ? "Verilen harita API response materyaline göre viewport, zoom, katman, eksik koordinat, loading/empty/error/partial state ve error handling kararlarını netleştirin."
        : "Verilen API ve veri modeli materyallerine göre endpoint davranışını, request/response alanlarını, validation ve error handling kararlarını netleştirin.",
      responseMode: "api_design",
      expectedResponseParts: isGeospatialFrontend
        ? ["viewport/layer contract", "loading/empty/error state", "validation", "performance risk"]
        : ["endpoint/method", "request/response", "validation", "error handling"],
      relevantArtifactIds: [has("api"), has("database")].filter(Boolean) as string[],
      required: true,
      estimatedMinutes: 8,
    });
  }
  if (has("code")) {
    sections.push({
      id: "implementation_plan",
      title: isGeospatialFrontend
        ? "Frontend adapter ve performans yaklaşımını yaz"
        : "Servis kodu ve hesaplama yaklaşımını yaz",
      phase: "implementation",
      prompt: isGeospatialFrontend
        ? "Verilen frontend TypeScript adapter/API materyallerine göre harita katmanı hazırlama, Web Worker/WebGL performansı, validation ve error handling yaklaşımınızı pseudo-code veya kısa kod taslağıyla açıklayın."
        : "Verilen code/API materyallerine göre hangi değişikliği yapacağınızı, validation ve error handling yaklaşımınızı pseudo-code veya kısa kod taslağıyla açıklayın.",
      responseMode: "code_and_explanation",
      expectedResponseParts: isGeospatialFrontend
        ? ["frontend pseudo-code", "katman hazırlama", "validation", "performance handling"]
        : ["kod/pseudo-code", "çözüm akışı", "validation", "error handling"],
      relevantArtifactIds: [has("code"), has("api"), has("database")].filter(Boolean) as string[],
      required: true,
      estimatedMinutes: 10,
    });
  }
  if (has("repro_observation")) {
    sections.push({
      id: "validation_plan",
      title: "Test ve validation planını yaz",
      phase: "validation",
      prompt: "Requirement, test veya bug materyaline göre hangi testleri ekleyeceğinizi ve hangi edge-case'leri doğrulayacağınızı yazın.",
      responseMode: "test_plan",
      expectedResponseParts: ["test case", "edge-case", "beklenen sonuç"],
      relevantArtifactIds: [
        has("repro_observation"),
        has("api"),
        has("code"),
      ].filter(Boolean) as string[],
      required: true,
      estimatedMinutes: 7,
    });
  }
  if (has("observability") || has("infrastructure") || has("security")) {
    sections.push({
      id: "diagnosis_and_response",
      title: "Operasyonel teşhis ve aksiyonu belirle",
      phase: "diagnosis",
      prompt: "Log, metric, config veya güvenlik bulgusundan olayın olası nedenini, hızlı aksiyonu ve kalıcı guardrail'i açıklayın.",
      responseMode: "diagnosis_and_recommendation",
      expectedResponseParts: ["kanıt", "neden", "aksiyon", "risk"],
      relevantArtifactIds: [
        has("observability"),
        has("infrastructure"),
        has("security"),
      ].filter(Boolean) as string[],
      required: true,
      estimatedMinutes: 12,
    });
  }
  if (has("ai_ml")) {
    sections.push({
      id: "model_evaluation",
      title: "Model/eval bulgusunu yorumla",
      phase: "analysis",
      prompt: "Model çıktısı, eval set veya metric materyaline göre başarısızlık paternini ve iyileştirme deneyini açıklayın.",
      responseMode: "structured_text",
      expectedResponseParts: ["metric", "failure pattern", "experiment"],
      relevantArtifactIds: [has("ai_ml"), has("code"), has("api")].filter(Boolean) as string[],
      required: true,
      estimatedMinutes: 10,
    });
  }
  if (has("ui_ux")) {
    sections.push({
      id: "ui_decision",
      title: "UI state kararını ver",
      phase: "recommendation",
      prompt: "UI state materyaline göre loading, empty, success ve error durumlarında kullanıcıya ne gösterileceğini ve metric bilgisinin nasıl açıklanacağını belirtin.",
      responseMode: "ui_decision",
      expectedResponseParts: ["state davranışı", "kullanıcı etkisi", "trade-off"],
      relevantArtifactIds: [has("ui_ux"), has("product_research"), has("api")].filter(Boolean) as string[],
      required: true,
      estimatedMinutes: 6,
    });
  }
  if (!visualArtifactIds.length && !has("ui_ux") && (has("product_research") || has("decision_board"))) {
    sections.push({
      id: "user_product_decision",
      title: "Kullanıcı ve ürün kararını netleştir",
      phase: "recommendation",
      prompt: "UI/state, kullanıcı geri bildirimi veya product metric materyaline göre önerinizi ve trade-off'unuzu açıklayın.",
      responseMode: "product_decision",
      expectedResponseParts: ["kullanıcı etkisi", "öneri", "trade-off"],
      relevantArtifactIds: [has("ui_ux"), has("product_research"), has("decision_board")].filter(Boolean) as string[],
      required: true,
      estimatedMinutes: 8,
    });
  }
  if (sections.length === 0 && artifacts[0]) {
    sections.push({
      id: "case_reasoning",
      title: "Senaryo materyalini değerlendir",
      phase: "analysis",
      prompt: "Verilen materyale göre problemi, kanıtı, riski ve önerinizi açıklayın.",
      responseMode: "structured_text",
      expectedResponseParts: ["problem", "kanıt", "öneri"],
      relevantArtifactIds: [artifacts[0].id],
      required: true,
      estimatedMinutes: 8,
    });
  }
  const normalized = sections.map((section) => ({
    ...section,
    relevantArtifactIds: section.relevantArtifactIds.filter((id) => ids.has(id)),
  }));
  const used = new Set(normalized.flatMap((section) => section.relevantArtifactIds));
  const unused = artifacts
    .map((artifact) => artifact.id)
    .filter((artifactId) => !used.has(artifactId));
  if (unused.length > 0 && normalized[0]) {
    normalized[0] = {
      ...normalized[0],
      relevantArtifactIds: unique([...normalized[0].relevantArtifactIds, ...unused]),
    };
  }
  return normalized;
}

function buildOwnershipPrompts(
  caseSpec: ScenarioCaseSpecV1,
  artifacts: ScenarioArtifact[]
): ScenarioWorkPackV1["ownershipPrompts"] {
  const first = artifacts[0]?.id;
  const second = artifacts[1]?.id ?? first;
  const third = artifacts[2]?.id ?? second;
  const hasVisual = artifacts.some((artifact) => isVisualWorkSampleArtifactType(artifact.type));
  if (hasVisual || caseSpec.roleCapabilityProfile.primaryFamilyId === "ux_research_design_content") {
    return [
      {
        id: "design_evidence_used",
        title: "Kullandığın tasarım kanıtı",
        prompt: "Kararını en çok hangi ekran, akış, state veya component kanıtı değiştirdi? Neden?",
        evidenceHint: "Cevabınızda somut materyal adını ve kullandığınız kullanıcı etkisi kanıtını belirtin.",
        relevantArtifactIds: [first].filter(Boolean) as string[],
      },
      {
        id: "alternative_design_direction",
        title: "Alternatif tasarım yönü",
        prompt: "Başka hangi tasarım yönü mümkün olabilir ve bunu mevcut materyaldeki hangi kullanıcı etkisiyle elerdiniz?",
        evidenceHint: "Alternatifleri ekran/akış/component kanıtıyla ayırın.",
        relevantArtifactIds: [second].filter(Boolean) as string[],
      },
      {
        id: "accessibility_and_rollout_risk",
        title: "Erişilebilirlik ve rollout riski",
        prompt: "Öneriniz hangi kullanıcı grubu veya durumda zayıf kalır; yayına almadan önce hangi tasarım doğrulamasını yapardınız?",
        evidenceHint: "Risk cevabını akış, state, component veya erişilebilirlik materyaline bağlayın.",
        relevantArtifactIds: [third].filter(Boolean) as string[],
      },
    ];
  }
  return [
    {
      id: "evidence_used",
      title: "Kullandığın kanıt",
      prompt: "Kararını en çok hangi materyal, alan, endpoint, dosya veya kayıt değiştirdi? Neden?",
      evidenceHint: "Cevabınızda somut artifact adını ve kullandığınız kanıtı belirtin.",
      relevantArtifactIds: [first].filter(Boolean) as string[],
    },
    {
      id: "alternative_explanation",
      title: "Alternatif açıklama",
      prompt: "Başka hangi açıklama mümkün olabilir ve bunu bu paketteki hangi materyalle elerdiniz?",
      evidenceHint: "Alternatif nedenleri mevcut artifact'larda doğrulanabilir kanıtla ayırın.",
      relevantArtifactIds: [second].filter(Boolean) as string[],
    },
    {
      id: "production_risk",
      title: "Risk ve kalıcı önlem",
      prompt: "Öneriniz hangi durumda zayıf kalır, yayına almadan önce hangi test/monitoring/validation adımını eklersiniz?",
      evidenceHint: "Risk cevabını artifact'lardaki veri, code, API, log veya requirement'a bağlayın.",
      relevantArtifactIds: [third].filter(Boolean) as string[],
    },
  ];
}

function contentForArtifact(
  caseSpec: ScenarioCaseSpecV1,
  type: ScenarioArtifact["type"],
  subtype: string
) {
  const domain = domainFromCase(caseSpec);
  switch (type) {
    case "screen_mock":
      return buildScreenMockContent(domain, caseSpec);
    case "wireframe_cards":
      return buildWireframeCardsContent(domain, caseSpec);
    case "flow_map":
      return buildFlowMapContent(domain, caseSpec);
    case "state_cards":
      return buildStateCardsContent(domain, caseSpec);
    case "component_audit":
      return buildComponentAuditContent(domain, caseSpec);
    case "accessibility_issue_cards":
      return buildAccessibilityIssueCardsContent(domain, caseSpec);
    case "decision_board":
      return buildDecisionBoardContent(domain, caseSpec);
    case "data":
      return buildTableContent(domain, caseSpec);
    case "database":
      return buildDatabaseSchemaContent(domain, caseSpec);
    case "api":
      return buildApiContractContent(domain, caseSpec);
    case "code":
      return buildCodeContent(domain, caseSpec);
    case "ui_ux":
      return buildUiStateContent(domain, caseSpec);
    case "repro_observation":
      return buildReproObservationContent(domain, caseSpec);
    case "existing_test_case":
      return buildExistingTestCaseContent(domain, caseSpec);
    case "testing":
      return buildTestingContent(domain, caseSpec);
    case "observability":
      return buildObservabilityContent(domain);
    case "infrastructure":
      return buildInfrastructureContent(domain);
    case "security":
      return buildSecurityContent(domain);
    case "ai_ml":
      return buildAiMlContent(domain);
    case "product_research":
      return buildProductResearchContent(domain);
    case "architecture":
      return buildArchitectureContent(domain);
    case "device_system":
      return buildDeviceSystemContent(domain);
    case "document":
      return buildDocumentContent(domain, subtype);
    default:
      return { note: `${type}/${subtype} artifact is not implemented.` };
  }
}

function buildArtifactPlan(
  profile: RoleCapabilityProfile,
  workModes: ScenarioCaseSpecV1["workModes"],
  input: ScenarioWorkPackBuildInput
): ScenarioCaseSpecV1["artifactPlan"] {
  const preferred = unique(profile.preferredArtifactTypes);
  const creativePlan = buildCreativeWorkSamplePlan(input);
  const plannerText = [
    input.roleFamily,
    input.scenarioType,
    input.jobTitle,
    input.problemContext,
    input.candidateTask,
    ...input.measuredSkillAreas,
    ...input.testedSkills,
    ...input.supportingSkills,
  ].map(stripSystemMetadataSignals).join(" ");
  const isGeospatialFrontend = hasTelecomGeospatialFrontendSignals(plannerText);
  const plan: ScenarioCaseSpecV1["artifactPlan"] = [];
  const measurementIds = inferMeasurementAreaIds(input, profile);
  const capabilityIds = profile.capabilityIds.length
    ? profile.capabilityIds
    : [profile.primaryFamilyId];
  const add = (
    type: ScenarioArtifact["type"],
    subtype: string,
    purpose: string,
    questionIds: string[],
    priority: number,
    required = true
  ) => {
    if (plan.some((item) => item.type === type && item.subtype === subtype)) return;
    plan.push({
      plannerVersion: ARTIFACT_PLANNER_VERSION,
      type,
      artifactType: type,
      subtype,
      purpose,
      reason: reasonForArtifact(type, profile, workModes),
      supportedCapabilityIds: capabilityIds.slice(0, 6),
      supportedMeasurementAreaIds: measurementIds.slice(0, 6),
      supportedWorkModes: unique([workModes.primary, ...workModes.secondary]).slice(0, 4),
      supportedQuestionIds: questionIds,
      requiredByMaterialContract:
        input.materialContract?.approachId === "code_review" && type === "code",
      evidenceTier: required ? "core" : "supporting",
      evidenceModality: deterministicEvidenceModality(type),
      uniqueContributionRatio: 1,
      soleEvidenceForQuestionIds: required ? questionIds : [],
      required,
      priority,
    });
  };
  for (const creativeArtifact of creativePlan.artifacts) {
    if (!isScenarioArtifactType(creativeArtifact.artifactType)) continue;
    if (!shouldPreAddCreativeArtifact(creativeArtifact.artifactType)) continue;
    add(
      creativeArtifact.artifactType,
      creativeArtifact.artifactType,
      creativeArtifact.purpose,
      questionIdsForArtifact(creativeArtifact.artifactType),
      creativeArtifact.priority,
      creativeArtifact.required
    );
  }
  const needsCodeArtifact = /code|kod|service|logic|implement|feature|debug|typescript|javascript/i.test(
    [input.scenarioType, input.problemContext, input.candidateTask].join(" ")
  );
  const needsApiArtifact = /api|endpoint|rest|request|response|integration/i.test(plannerText);
  const needsDatabaseArtifact = /database|db|schema|sql|query|relational|persistence/i.test(plannerText);
  const needsUiArtifact = /ui|frontend|react|component|state|screen|responsive|panel/i.test(plannerText);
  const needsTestingArtifact = /test|validation|edge|regression|acceptance/i.test(plannerText);
  const requiresCodeArtifact =
    input.materialContract?.requiredRawArtifactTypes.some(
      (type) => normalizeCandidateEvidenceModality(type) === "source_code"
    ) || needsCodeArtifact;
  if (preferred.includes("code") || requiresCodeArtifact) {
    add(
      "code",
      "service_logic",
      "Adayın implementasyon ve debugging yaklaşımını ölçmek.",
      ["implementation_plan"],
      2,
      requiresCodeArtifact
    );
  }
  if (preferred.includes("api") || needsApiArtifact) add("api", "rest_contract", "Request/response ve hata yönetimi tasarımını ölçmek.", ["api_contract_design", "implementation_plan"], 2, needsApiArtifact);
  if (!isGeospatialFrontend && (preferred.includes("database") || needsDatabaseArtifact)) add("database", "schema", "Veri modeli ve kayıt tutarlılığı düşüncesini ölçmek.", ["evidence_diagnosis", "implementation_plan"], 3, needsDatabaseArtifact);
  if (preferred.includes("ui_ux") || needsUiArtifact) add("ui_ux", "state_matrix", "UI state ve kullanıcı davranışı kararlarını ölçmek.", ["ui_decision"], 5, needsUiArtifact);
  if (preferred.includes("repro_observation") || needsTestingArtifact) {
    add(
      "repro_observation",
      "reproduction_observation",
      "Factual reproduction input, steps and observed behavior üzerinden validation düşüncesini ölçmek.",
      ["validation_plan"],
      4,
      needsTestingArtifact
    );
  }
  const needsDataArtifact = /metric|metrik|rapor|report|yakıt|yakit|fuel|km|sql|query|veri|data/i.test(
    [
      plannerText,
    ].join(" ")
  );
  if (preferred.includes("data") || workModes.primary === "analyze" || needsDataArtifact) {
    add("data", "sample_table", "Metric, SQL ve veri kanıtı yorumlamayı ölçmek.", ["evidence_diagnosis"], 1, needsDataArtifact);
  }
  if (preferred.includes("observability")) add("observability", "logs_metrics", "Log/metric korelasyonu ile teşhis becerisini ölçmek.", ["diagnosis_and_response"], 2);
  if (preferred.includes("infrastructure")) add("infrastructure", "config", "Config/deployment/runbook kararlarını ölçmek.", ["diagnosis_and_response"], 4);
  if (preferred.includes("security")) add("security", "finding", "Güvenlik riski ve remediation kararını ölçmek.", ["diagnosis_and_response"], 2);
  if (shouldIncludeAiMlArtifact(profile, input)) {
    add("ai_ml", "evaluation_dataset", "Model/evaluation reasoning becerisini ölçmek.", ["model_evaluation"], 3);
  }
  if (
    preferred.includes("product_research") &&
    ["product_project_delivery", "ux_research_design_content"].includes(profile.primaryFamilyId)
  ) {
    add("product_research", "user_feedback", "Ürün etkisi ve önceliklendirme kararını ölçmek.", ["user_product_decision"], 3);
  }
  if (preferred.includes("architecture")) add("architecture", "component_flow", "Sistem tasarımı ve trade-off düşüncesini ölçmek.", ["architecture_review"], 5, false);
  if (preferred.includes("device_system")) add("device_system", "telemetry", "Cihaz/telemetry/protocol teşhis becerisini ölçmek.", ["diagnosis_and_response"], 3);
  if (plan.length === 0) add("document", "technical_brief", "Adayın kanıtlı açıklama ve karar verme becerisini ölçmek.", ["case_reasoning"], 1);
  const taskClass = resolveAssessmentTaskClass({
    evaluationApproach: input.evaluationApproach,
    selectedScenarioSnapshot: input.selectedScenarioSnapshot,
    candidateTask: input.candidateTask,
    scenarioType: input.scenarioType,
    packageTitle: input.selectedScenarioTitle,
    measuredSkillAreas: input.measuredSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
  }).taskClass;
  const budget = resolveCandidateEvidenceBudget({
    evaluationApproach: input.evaluationApproach?.id ?? null,
    taskClass,
    scenarioDifficulty: input.scenarioDifficulty ?? null,
    durationMinutes:
      typeof input.assessmentDurationMinutes === "number" &&
      input.assessmentDurationMinutes > 0
        ? input.assessmentDurationMinutes
        : estimateDurationMinutes(input, profile),
    requiredQuestionCount:
      typeof input.requiredQuestionCount === "number" &&
      input.requiredQuestionCount > 0
        ? Math.floor(input.requiredQuestionCount)
        : 3,
    measuredCapabilityCount: profile.capabilityIds.length,
    requiredMaterialContract: input.materialContract ?? null,
    roleCapabilityFamily: profile.primaryFamilyId,
  });
  const requiredCreativeArtifactTypes = new Set<string>(
    creativePlan.artifacts
      .filter((artifact) => artifact.required)
      .map((artifact) => artifact.artifactType)
  );
  const creativeArtifactPriorities = new Map<string, number>(
    creativePlan.artifacts.map((artifact) => [
      artifact.artifactType,
      artifact.priority,
    ])
  );
  const requiredModalities = new Set(budget.requiredEvidenceModalities);
  const ordered = [...plan].sort((left, right) => {
    const leftRequired = left.requiredByMaterialContract ? 1 : 0;
    const rightRequired = right.requiredByMaterialContract ? 1 : 0;
    if (leftRequired !== rightRequired) return rightRequired - leftRequired;
    const leftCreativeRequired = requiredCreativeArtifactTypes.has(left.type) ? 1 : 0;
    const rightCreativeRequired = requiredCreativeArtifactTypes.has(right.type) ? 1 : 0;
    if (leftCreativeRequired !== rightCreativeRequired) {
      return rightCreativeRequired - leftCreativeRequired;
    }
    const leftModality = requiredModalities.has(
      normalizeCandidateEvidenceModality(left.evidenceModality)
    )
      ? 1
      : 0;
    const rightModality = requiredModalities.has(
      normalizeCandidateEvidenceModality(right.evidenceModality)
    )
      ? 1
      : 0;
    if (leftModality !== rightModality) return rightModality - leftModality;
    if (left.required !== right.required) return left.required ? -1 : 1;
    const leftCreativePriority = creativeArtifactPriorities.get(left.type);
    const rightCreativePriority = creativeArtifactPriorities.get(right.type);
    const leftCreativePlanned = leftCreativePriority === undefined ? 0 : 1;
    const rightCreativePlanned = rightCreativePriority === undefined ? 0 : 1;
    if (leftCreativePlanned !== rightCreativePlanned) {
      return rightCreativePlanned - leftCreativePlanned;
    }
    if (
      leftCreativePriority !== undefined &&
      rightCreativePriority !== undefined &&
      leftCreativePriority !== rightCreativePriority
    ) {
      return leftCreativePriority - rightCreativePriority;
    }
    if (left.supportedQuestionIds.length !== right.supportedQuestionIds.length) {
      return right.supportedQuestionIds.length - left.supportedQuestionIds.length;
    }
    if (left.priority !== right.priority) return left.priority - right.priority;
    return `${left.type}:${left.subtype}`.localeCompare(
      `${right.type}:${right.subtype}`
    );
  });
  return ordered
    .slice(
      0,
      Math.min(
        budget.maximumCandidateVisibleArtifacts,
        budget.targetCoreArtifacts + budget.maximumSupportingArtifacts
      )
    )
    .map((entry, index) => ({
      ...entry,
      evidenceTier:
        index < budget.targetCoreArtifacts ? ("core" as const) : ("supporting" as const),
      required: index < budget.minimumCoreArtifacts || entry.required,
      priority: index + 1,
    }));
}

function deterministicEvidenceModality(type: ScenarioArtifact["type"]) {
  if (type === "code") return "source_code";
  if (["screen_mock", "wireframe_cards", "ui_ux", "state_cards"].includes(type)) {
    return "current_render";
  }
  if (["observability", "api", "data"].includes(type)) {
    return "raw_trace";
  }
  if (type === "repro_observation" || type === "testing") {
    return "failing_test";
  }
  if (["database", "infrastructure"].includes(type)) return "schema_configuration";
  return type;
}

function shouldPreAddCreativeArtifact(type: ScenarioArtifact["type"]) {
  return (
    isVisualWorkSampleArtifactType(type) ||
    ["decision_board", "product_research", "document", "ai_ml"].includes(type)
  );
}

function isScenarioArtifactType(value: string): value is ScenarioArtifact["type"] {
  return (ARTIFACT_TYPES as readonly string[]).includes(value);
}

function isVisualWorkSampleArtifactType(type: ScenarioArtifact["type"]) {
  return [
    "screen_mock",
    "wireframe_cards",
    "flow_map",
    "state_cards",
    "component_audit",
    "accessibility_issue_cards",
  ].includes(type);
}

function questionIdsForArtifact(type: ScenarioArtifact["type"]) {
  if (isVisualWorkSampleArtifactType(type)) return ["design_work_sample"];
  if (type === "decision_board" || type === "product_research") return ["user_product_decision"];
  if (type === "data") return ["evidence_diagnosis"];
  if (type === "api") return ["api_contract_design"];
  if (type === "code") return ["implementation_plan"];
  if (type === "database") return ["evidence_diagnosis", "implementation_plan"];
  if (type === "repro_observation" || type === "testing") {
    return ["validation_plan"];
  }
  if (type === "ai_ml") return ["model_evaluation"];
  if (type === "observability" || type === "infrastructure" || type === "security") {
    return ["diagnosis_and_response"];
  }
  return ["case_reasoning"];
}

function shouldIncludeAiMlArtifact(
  profile: RoleCapabilityProfile,
  input: ScenarioWorkPackBuildInput
) {
  const text = [
    input.roleFamily,
    input.scenarioType,
    input.jobTitle,
    input.problemContext,
    input.candidateTask,
    ...input.measuredSkillAreas,
    ...input.testedSkills,
    ...input.supportingSkills,
  ].map(stripSystemMetadataSignals).join(" ");
  const hasStrongAiRole = profile.primaryFamilyId === "ai_ml_intelligent_systems";
  const hasEvaluationWorkflow = /\b(llm|rag|embedding|vector database|model output|model evaluation|prompt evaluation|retrieval augmented generation|ground truth|failure mode|hallucination|fine.?tuning)\b/i.test(text);
  const hasAiQuestion = /\b(model output|eval dataset|ai evaluation|llm output|rag answer quality|prompt evaluation)\b/i.test(text);
  return hasStrongAiRole && (hasEvaluationWorkflow || hasAiQuestion);
}

function reasonForArtifact(
  type: ScenarioArtifact["type"],
  profile: RoleCapabilityProfile,
  workModes: ScenarioCaseSpecV1["workModes"]
) {
  const family = profile.primaryFamilyId.replace(/_/g, " ");
  const mode = workModes.primary.replace(/_/g, " ");
  const labels: Record<ScenarioArtifact["type"], string> = {
    screen_mock: "ekran, görünür öğeler ve durum kanıtını aday için somutlaştırır",
    wireframe_cards: "bilgi hiyerarşisi ve layout kararını görünür kılar",
    flow_map: "kullanıcı akışı, dallanma ve kopma noktalarını ölçülebilir yapar",
    state_cards: "hata/boş/başarı durumlarını role uygun kanıta bağlar",
    component_audit: "tasarım sistemi tutarlılığı ve component kararını ölçer",
    accessibility_issue_cards: "erişilebilirlik etkisi ve önceliklendirmeyi görünür kılar",
    decision_board: "seçenek, trade-off ve önerilen yön kararını yapılandırır",
    data: "ölçüm ve veri kanıtı gerektiren soru için doğrudan kaynak sağlar",
    database: "veri modeli ve persistence kararlarını doğrulanabilir hale getirir",
    code: "implementasyon, edge-case ve sorumluluk ayrımı kararını görünür kılar",
    api: "request/response, validation ve hata davranışını ölçülebilir yapar",
    observability: "teşhis ve operasyonel kanıt gerektiren sorulara kaynak olur",
    infrastructure: "deployment/config/trade-off kararını role uygun kanıta bağlar",
    ui_ux: "UI state, empty/error/success davranışı ve kullanıcı etkisini ölçer",
    repro_observation: "factual yeniden üretim girdi, adım ve gözlemlerini ölçer",
    existing_test_case: "mevcut exact test doğrulamasını evaluator kanıtına bağlar",
    testing: "test kapsamı, regression ve acceptance düşüncesini ölçer",
    architecture: "sistem sınırı ve trade-off kararını görünür kılar",
    product_research: "ürün etkisi ve önceliklendirme kararını kanıtlar",
    security: "güvenlik riski ve remediation kararını ölçer",
    ai_ml: "model/eval failure mode ve deney tasarımını ölçer",
    device_system: "telemetry/protocol kanıtıyla teşhis becerisini ölçer",
    document: "kanıta dayalı teknik açıklama için kontrollü brief sağlar",
  };
  return `${labels[type]} (${family}, ${mode}).`;
}

function inferMeasurementAreaIds(
  input: ScenarioWorkPackBuildInput,
  profile: RoleCapabilityProfile
) {
  const text = [
    input.roleFamily,
    input.scenarioType,
    input.candidateTask,
    ...input.measuredSkillAreas,
    ...input.testedSkills,
  ].map(stripSystemMetadataSignals).join(" ");
  const ids: string[] = [];
  if (/ui|react|frontend|component|state/i.test(text)) ids.push("ui_component_behavior");
  if (/api|service|endpoint|rest/i.test(text)) ids.push("api_service_behavior");
  if (/data|database|sql|schema|query|metric|metrik/i.test(text)) {
    ids.push("data_modeling_persistence", "data_validation_quality");
  }
  if (/test|validation|edge|regression/i.test(text)) ids.push("test_design", "validation_quality");
  if (/code|debug|implementation|feature|kod/i.test(text)) ids.push("code_reading_debugging");
  if (/\b(ai code evaluation|ai-generated code|model output|model evaluation|llm|rag|embedding|vector database|prompt evaluation|eval dataset)\b/i.test(text) && profile.primaryFamilyId === "ai_ml_intelligent_systems") {
    ids.push("model_ml_evaluation", "llm_output_evaluation");
  }
  if (/incident|log|metric|observability|runbook|deployment/i.test(text)) {
    ids.push("observability_incident_analysis", "operational_reliability");
  }
  const normalized = unique([...ids, "evidence_based_reasoning", "technical_business_communication"]);
  return normalized
    .filter((id) => !(id === "validation_quality" && normalized.includes("data_validation_quality")))
    .slice(0, 8);
}

function inferScenarioFormat(
  input: ScenarioWorkPackBuildInput,
  profile: RoleCapabilityProfile
) {
  const text = [input.roleFamily, input.scenarioType, input.candidateTask].join(" ");
  const supportText = [
    input.roleFamily,
    input.jobTitle,
    input.scenarioType,
    input.problemContext,
    input.candidateTask,
  ].join(" ");
  if (
    profile.primaryFamilyId === "it_operations_network_service_support" &&
    hasExplicitSupportScenarioSignal(supportText)
  ) {
    return "customer_support_troubleshooting";
  }
  if (/incident|on.?call|runbook|monitoring/i.test(text) && profile.primaryFamilyId === "platform_cloud_devops_sre") {
    return "incident_diagnosis";
  }
  if (/internal|dashboard|rapor|report|admin|panel/i.test(text)) {
    return "internal_tool_implementation";
  }
  if (/feature|implement|ui|api|full.?stack|frontend|backend|geliştir|gelistir|tasarla/i.test(text)) {
    return "feature_implementation";
  }
  if (profile.primaryFamilyId === "ai_ml_intelligent_systems") return "ai_evaluation_case";
  return "technical_case_analysis";
}

function hasExplicitSupportScenarioSignal(value: string) {
  return /\b(support engineer|technical support|customer support|implementation consultant|integration consultant|customer engineer|customer implementation|client onboarding|customer onboarding|ticket|sla|incident escalation|escalation)\b|müşteri destek|musteri destek|müşteri şikayeti|musteri sikayeti|destek talebi|müşteri kurulumu|musteri kurulumu|konfigürasyon destek vakası|konfigurasyon destek vakasi|teknik destek/i.test(
    value
  );
}

function estimateDurationMinutes(
  input: ScenarioWorkPackBuildInput,
  profile: RoleCapabilityProfile
) {
  const requestedScope = unique([
    ...input.measuredSkillAreas,
    ...input.testedSkills,
    ...input.supportingSkills,
  ]).length;
  const fullStackScope =
    profile.primaryFamilyId === "software_application_engineering" &&
    /full.?stack|ui|frontend|backend|api|database/i.test(
      [input.roleFamily, input.jobTitle, input.candidateTask, ...input.testedSkills].join(" ")
    );
  if (fullStackScope || requestedScope >= 6) return 40;
  if (/senior|lead/i.test(input.seniority ?? "")) return 35;
  if (/junior/i.test(input.seniority ?? "")) return 25;
  return 30;
}

function inferWorkModes(
  input: ScenarioWorkPackBuildInput,
  _profile: RoleCapabilityProfile
): ScenarioCaseSpecV1["workModes"] {
  return resolveAssessmentWorkModes({
    evaluationApproach: input.evaluationApproach,
    candidateTask: input.candidateTask,
    scenarioType: input.scenarioType,
    packageTitle: input.selectedScenarioTitle,
    measuredSkillAreas: input.measuredSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
  });
}

function inferDomainSpec(input: ScenarioWorkPackBuildInput): DomainSpec {
  const activeText = activeScenarioDomainText(input);
  const companyText = input.companyContext ?? "";
  const text = [activeText, companyText].join(" ");
  if (hasTelecomGeospatialFrontendSignals(activeText)) {
    return {
      id: TELECOM_GEOSPATIAL_DOMAIN_ID,
      label: "2D/3D harita dashboard",
      actors: ["saha ekibi", "şebeke mühendisliği kullanıcısı", "operasyon analisti"],
      entities: [
        "map_layers",
        "terrain_profile",
        "network_measurement_points",
        "base_stations",
        "realtime_dashboard_state",
      ],
      events: [
        "map_layer_toggled",
        "measurement_points_loaded",
        "terrain_profile_rendered",
        "viewport_filter_changed",
      ],
      metrics: ["render_latency_ms", "visible_point_count", "layer_error_count"],
      sampleRows: [
        {
          layer_id: "terrain_2d_3d",
          base_station_id: "BS-1042",
          measurement_points: 1840,
          render_latency_ms: 420,
          missing_coordinates: 3,
          status: "needs_filtering",
        },
        {
          layer_id: "live_signal_points",
          base_station_id: "BS-2088",
          measurement_points: 620,
          render_latency_ms: 180,
          missing_coordinates: 0,
          status: "ok",
        },
        {
          layer_id: "coverage_heatmap",
          base_station_id: "BS-3317",
          measurement_points: 4380,
          render_latency_ms: 760,
          missing_coordinates: 12,
          status: "performance_risk",
        },
      ],
    };
  }
  const companyOnlyBanking =
    hasBankingDomainSignals(companyText) &&
    !looksLikeBroadCompanySectorList(companyText);
  if (hasBankingDomainSignals(activeText) || companyOnlyBanking) {
    return {
      id: "digital_banking_experience",
      label: "Dijital bankacılık işlem deneyimi",
      actors: ["mobil bankacılık kullanıcısı", "web bankacılık kullanıcısı", "şube operasyon kullanıcısı"],
      entities: ["transfer_flow", "confirmation_state", "security_step", "design_system_components"],
      events: ["recipient_selected", "amount_entered", "otp_confirmed", "transfer_completed"],
      metrics: ["task_completion_confidence", "form_error_rate", "accessibility_issue_count"],
      sampleRows: [
        { step_id: "transfer_recipient", platform: "mobile", status: "needs_clarity", value: 2 },
        { step_id: "amount_review", platform: "web", status: "ok", value: 1 },
        { step_id: "otp_confirmation", platform: "mobile", status: "accessibility_risk", value: 3 },
      ],
    };
  }
  if (/patient|clinic|hospital|healthcare|appointment|sağlık|saglik/i.test(text)) {
    return {
      id: "patient_portal_experience",
      label: "Hasta portalı randevu ve form deneyimi",
      actors: ["hasta", "klinik operasyon kullanıcısı", "doktor"],
      entities: ["appointment_flow", "intake_form", "confirmation_state"],
      events: ["appointment_selected", "form_submitted", "confirmation_shown"],
      metrics: ["form_completion_rate", "error_recovery_rate"],
      sampleRows: [
        { step_id: "appointment_pick", platform: "web", status: "ok", value: 1 },
        { step_id: "intake_form", platform: "mobile", status: "needs_clarity", value: 2 },
      ],
    };
  }
  if (/checkout|cart|catalog|e-?commerce|order|marketplace/i.test(text)) {
    return {
      id: "commerce_checkout_experience",
      label: "E-ticaret sepet ve ödeme deneyimi",
      actors: ["müşteri", "ürün ekibi", "destek ekibi"],
      entities: ["checkout_flow", "cart_state", "payment_confirmation"],
      events: ["cart_reviewed", "payment_submitted", "order_confirmed"],
      metrics: ["checkout_completion_rate", "payment_error_rate"],
      sampleRows: [
        { step_id: "cart_review", platform: "web", status: "ok", value: 1 },
        { step_id: "payment_error", platform: "mobile", status: "friction", value: 3 },
      ],
    };
  }
  if (/araç|arac|yakıt|yakit|fuel|km|kilometre|fleet|taşımacılık|tasicilik/i.test(text)) {
    return {
      id: "fleet_fuel_reporting",
      label: "Araç bazlı yakıt tüketimi ve kilometre raporlama",
      actors: ["operasyon ekibi", "sürücü", "raporlama kullanıcısı"],
      entities: ["vehicles", "fuel_logs", "trip_logs", "fuel_consumption_report"],
      events: ["fuel_entry_created", "trip_completed", "report_generated"],
      metrics: ["liters_per_100_km", "fuel_cost_per_km", "km_delta"],
      sampleRows: [
        { vehicle_id: "VH-014", plate_code: "TR-FLEET-014", month: "2026-05", km_total: 4820, fuel_liters: 612, liters_per_100_km: 12.7 },
        { vehicle_id: "VH-022", plate_code: "TR-FLEET-022", month: "2026-05", km_total: 3910, fuel_liters: 728, liters_per_100_km: 18.6 },
        { vehicle_id: "VH-031", plate_code: "TR-FLEET-031", month: "2026-05", km_total: 5145, fuel_liters: 640, liters_per_100_km: 12.4 },
      ],
    };
  }
  if (/game|oyun|in.?game|player|event başarı|event basari|success ratio/i.test(text)) {
    return {
      id: "game_event_success",
      label: "Oyun içi event başarı oranı analizi",
      actors: ["player", "game operations", "product analytics"],
      entities: ["players", "game_events", "event_results"],
      events: ["event_started", "event_completed", "reward_claimed"],
      metrics: ["event_success_ratio", "completion_rate", "reward_claim_rate"],
      sampleRows: [
        { event_id: "evt_1001", player_segment: "new", attempts: 420, completions: 318, event_success_ratio: 0.76 },
        { event_id: "evt_1002", player_segment: "returning", attempts: 510, completions: 306, event_success_ratio: 0.6 },
        { event_id: "evt_1003", player_segment: "vip", attempts: 180, completions: 142, event_success_ratio: 0.79 },
      ],
    };
  }
  if (/purchase|payment|checkout|satın alma|satin alma|ödeme|odeme/i.test(text)) {
    return {
      id: "purchase_checkout",
      label: "Satın alma ve ödeme akışı",
      actors: ["user", "payment provider", "product team"],
      entities: ["customers", "checkout_events", "orders"],
      events: ["checkout_started", "payment_authorized", "order_completed"],
      metrics: ["checkout_conversion_rate", "payment_success_rate"],
      sampleRows: [
        { order_id: "ord_001", segment: "new", checkout_started: 80, order_completed: 54, payment_success_rate: 0.83 },
        { order_id: "ord_002", segment: "returning", checkout_started: 120, order_completed: 96, payment_success_rate: 0.92 },
      ],
    };
  }
  if (/ai|model|llm|rag|embedding|vector|eval/i.test(text)) {
    return {
      id: "ai_feature_evaluation",
      label: "AI özellik değerlendirme ve entegrasyon",
      actors: ["end user", "model service", "product team"],
      entities: ["eval_cases", "model_outputs", "feedback_items"],
      events: ["prompt_received", "response_generated", "feedback_submitted"],
      metrics: ["grounded_answer_rate", "latency_ms", "manual_review_rate"],
      sampleRows: [
        { case_id: "eval_001", expected: "grounded", actual: "grounded", latency_ms: 820, reviewer_score: 4 },
        { case_id: "eval_002", expected: "refuse", actual: "answered", latency_ms: 910, reviewer_score: 2 },
      ],
    };
  }
  return {
    id: "business_application",
    label: "Web tabanlı iş uygulaması",
    actors: ["user", "service", "operations team"],
    entities: ["records", "requests", "reports"],
    events: ["record_created", "request_processed", "report_viewed"],
    metrics: ["success_rate", "processing_time", "error_count"],
    sampleRows: [
      { record_id: "rec_001", status: "processed", processing_time: 420, error_count: 0 },
      { record_id: "rec_002", status: "needs_review", processing_time: 880, error_count: 1 },
      { record_id: "rec_003", status: "processed", processing_time: 390, error_count: 0 },
    ],
  };
}

function buildDomainContract(domain: DomainSpec): DomainContract {
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      entityDefinitions: [
        {
          id: "map_layer",
          label: "Harita katmanı",
          description: "2D/3D harita üzerinde açılıp kapanan sentetik veri katmanı.",
        },
        {
          id: "terrain_profile",
          label: "Arazi profili",
          description: "Seçili viewport için gösterilen yükseklik ve arazi kesiti.",
        },
        {
          id: "network_measurement_point",
          label: "Ölçüm noktası",
          description: "Baz istasyonu veya saha ölçümünden gelen harita noktası.",
        },
      ],
      fieldDefinitions: [
        {
          id: "layer_id",
          label: "Katman ID",
          type: "string",
          unitId: null,
          description: "Harita katmanını tekil tanımlayan anahtar.",
        },
        {
          id: "base_station_id",
          label: "Baz istasyonu ID",
          type: "string",
          unitId: null,
          description: "Ölçüm noktasının ilişkilendirildiği sentetik baz istasyonu.",
        },
        {
          id: "measurement_points",
          label: "Ölçüm noktası sayısı",
          type: "number",
          unitId: "point_count",
          description: "Viewport içinde render edilecek canlı veya geçmiş ölçüm noktası adedi.",
        },
        {
          id: "render_latency_ms",
          label: "Render gecikmesi",
          type: "number",
          unitId: "millisecond",
          description: "Harita katmanının kullanıcıya stabil görünür hale gelme süresi.",
        },
        {
          id: "missing_coordinates",
          label: "Eksik koordinat",
          type: "number",
          unitId: "point_count",
          description: "Validation sırasında harita dışında bırakılması gereken eksik koordinatlı kayıt sayısı.",
        },
      ],
      metricDefinitions: [
        {
          id: "render_latency_ms",
          label: "Harita render gecikmesi",
          formula: "first_stable_layer_paint_at - layer_request_started_at",
          unitId: "millisecond",
          requiredFieldIds: ["layer_id", "measurement_points", "render_latency_ms"],
          interpretation: "Yüksek değer, WebGL/Web Worker veya viewport filtreleme ihtiyacını gösterir.",
        },
      ],
      unitDefinitions: [
        {
          id: "millisecond",
          label: "Milisaniye",
          symbol: "ms",
          description: "Frontend render ve veri hazırlama süresi.",
        },
        {
          id: "point_count",
          label: "Nokta sayısı",
          symbol: "adet",
          description: "Harita üzerinde işlenen ölçüm veya koordinat kaydı adedi.",
        },
      ],
      endpointDefinitions: [
        {
          id: "network_map_layers",
          method: "GET",
          path: "/api/network-map/layers",
          description: "Viewport, zoom ve katman filtresine göre frontend harita verisi döner.",
        },
      ],
      anomalyDefinitions: [
        {
          id: "dense_viewport_render_risk",
          description: "Yoğun ölçüm noktası ve eksik koordinatlar aynı viewport içinde render performansı ve validation riski yaratır.",
          evidenceFieldIds: ["layer_id", "measurement_points", "render_latency_ms", "missing_coordinates"],
        },
      ],
    };
  }
  if (domain.id === "fleet_fuel_reporting") {
    return {
      entityDefinitions: [
        {
          id: "vehicle",
          label: "Araç",
          description: "Yakıt ve kilometre tüketimi raporlanan filo aracı.",
        },
        {
          id: "fuel_consumption_report",
          label: "Yakıt tüketim raporu",
          description: "Araç bazında aylık kilometre, yakıt ve tüketim metriği özeti.",
        },
      ],
      fieldDefinitions: [
        {
          id: "vehicle_id",
          label: "Araç ID",
          type: "string",
          unitId: null,
          description: "Filo içinde aracı tekil olarak tanımlayan teknik anahtar.",
        },
        {
          id: "plate_code",
          label: "Plaka kodu",
          type: "string",
          unitId: null,
          description: "Adaya gösterilen sentetik araç/plaka etiketi.",
        },
        {
          id: "month",
          label: "Rapor ayı",
          type: "string",
          unitId: null,
          description: "Yakıt ve kilometre ölçümünün ait olduğu yıl-ay dönemi.",
        },
        {
          id: "km_total",
          label: "Toplam kilometre",
          type: "number",
          unitId: "kilometer",
          description: "Seçilen ayda araç için kaydedilen toplam sürüş kilometresi.",
        },
        {
          id: "fuel_liters",
          label: "Yakıt litresi",
          type: "number",
          unitId: "liter",
          description: "Seçilen ayda araç için kaydedilen toplam yakıt tüketimi.",
        },
        {
          id: "liters_per_100_km",
          label: "100 km başına litre",
          type: "number",
          unitId: "liters_per_100_km_unit",
          description: "Yakıt verimliliğini araçlar arasında karşılaştırmak için kullanılan normalize tüketim metriği.",
        },
      ],
      metricDefinitions: [
        {
          id: "liters_per_100_km",
          label: "100 km başına yakıt tüketimi",
          formula: "(fuel_liters / km_total) * 100",
          unitId: "liters_per_100_km_unit",
          requiredFieldIds: ["fuel_liters", "km_total"],
          interpretation: "Daha yüksek değer aynı kilometre için daha fazla yakıt tüketimi ve inceleme ihtimali gösterir.",
        },
      ],
      unitDefinitions: [
        {
          id: "kilometer",
          label: "Kilometre",
          symbol: "km",
          description: "Sürüş mesafesi birimi.",
        },
        {
          id: "liter",
          label: "Litre",
          symbol: "L",
          description: "Yakıt hacmi birimi.",
        },
        {
          id: "liters_per_100_km_unit",
          label: "100 km başına litre",
          symbol: "L/100 km",
          description: "Yakıt tüketim oranı birimi.",
        },
      ],
      endpointDefinitions: [
        {
          id: "vehicle_consumption_summary",
          method: "GET",
          path: "/api/fleet/consumption-summary",
          description: "Araç ve tarih filtresine göre aylık yakıt tüketim özetini döner.",
        },
      ],
      anomalyDefinitions: [
        {
          id: "high_liters_per_100_km",
          description: "Benzer kilometre aralığında fuel_liters yüksek olduğu için liters_per_100_km anormal yükselir.",
          evidenceFieldIds: ["vehicle_id", "km_total", "fuel_liters", "liters_per_100_km"],
        },
      ],
    };
  }

  const metricId = domain.metrics[0] ?? "metric_value";
  const entityId = domain.entities[0] ?? "records";
  return {
    entityDefinitions: domain.entities.slice(0, 4).map((entity) => ({
      id: entity,
      label: humanizeIdentifier(entity),
      description: `${humanizeIdentifier(entity)} bağlamındaki sentetik çalışma varlığı.`,
    })),
    fieldDefinitions: [
      {
        id: "id",
        label: "Kayıt ID",
        type: "string",
        unitId: null,
        description: "Sentetik kaydı tekil olarak tanımlayan anahtar.",
      },
      {
        id: metricId,
        label: humanizeIdentifier(metricId),
        type: "number",
        unitId: "ratio_or_count",
        description: `${domain.label} senaryosunda doğrulanacak ana ölçüm değeri.`,
      },
      {
        id: "status",
        label: "Durum",
        type: "string",
        unitId: null,
        description: "Kayıt veya işlem sonucunun mevcut değerlendirme durumu.",
      },
    ],
    metricDefinitions: [
      {
        id: metricId,
        label: humanizeIdentifier(metricId),
        formula: "domain-specific approved calculation",
        unitId: "ratio_or_count",
        requiredFieldIds: [metricId],
        interpretation: "Değer, senaryodaki domain bağlamına göre kanıtla yorumlanmalıdır.",
      },
    ],
    unitDefinitions: [
      {
        id: "ratio_or_count",
        label: "Oran veya adet",
        symbol: "value",
        description: "Domain'e göre oran, süre veya adet olarak yorumlanan sentetik ölçüm birimi.",
      },
    ],
    endpointDefinitions: [
      {
        id: `${entityId}_summary`,
        method: "GET",
        path: `/api/${slugify(entityId).replace(/_/g, "-")}/summary`,
        description: `${domain.label} için özet ve doğrulama sonucunu döner.`,
      },
    ],
    anomalyDefinitions: [
      {
        id: "metric_requires_validation",
        description: "Ana metric tek başına karar için yeterli değildir; kaynak alanlar ve edge-case kontrol edilmelidir.",
        evidenceFieldIds: [metricId],
      },
    ],
  };
}

function domainFromCase(caseSpec: ScenarioCaseSpecV1): DomainSpec {
  const text = [...caseSpec.domainEntities, ...caseSpec.domainEvents, caseSpec.businessContext].join(" ");
  return inferDomainSpec({
    jobAnalysisId: caseSpec.caseId,
    selectedScenarioId: caseSpec.caseId,
    generationKey: caseSpec.caseHash,
    roleFamily: caseSpec.roleCapabilityProfile.primaryFamilyId,
    scenarioType: String(caseSpec.selectedScenarioSnapshot.title ?? ""),
    jobTitle: "",
    problemContext: caseSpec.publicFacts.join(" "),
    candidateTask: caseSpec.candidateGoal,
    companyContext: text,
    measuredSkillAreas: [],
    testedSkills: [],
    supportingSkills: [],
  });
}

function creativePlanFromCase(caseSpec: ScenarioCaseSpecV1): CreativeWorkSamplePlan | undefined {
  const raw = caseSpec.selectedScenarioSnapshot.creativeWorkSamplePlan;
  if (!raw || typeof raw !== "object") return undefined;
  return raw as CreativeWorkSamplePlan;
}

function extractionFromCase(caseSpec: ScenarioCaseSpecV1) {
  return (
    creativePlanFromCase(caseSpec)?.extraction ??
    extractWorkActivity({
      jobAnalysisId: caseSpec.caseId,
      selectedScenarioId: caseSpec.caseId,
      generationKey: caseSpec.caseHash,
      roleFamily: caseSpec.roleCapabilityProfile.primaryFamilyId,
      scenarioType: String(caseSpec.selectedScenarioSnapshot.title ?? ""),
      jobTitle: caseSpec.roleCapabilityProfile.specializations.join(" "),
      problemContext: caseSpec.publicFacts.join(" "),
      candidateTask: caseSpec.candidateGoal,
      companyContext: caseSpec.businessContext,
      reportedProblems: [],
      seniority: caseSpec.seniority,
      measuredSkillAreas: caseSpec.roleCapabilityProfile.capabilityIds,
      testedSkills: [],
      supportingSkills: [],
    })
  );
}

function buildScreenMockContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  const extraction = extractionFromCase(caseSpec);
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      kind: "screen_mock",
      device: "desktop",
      screenName: "2D/3D arazi profili ve canlı ölçüm harita ekranı",
      context:
        "Saha ve şebeke ekipleri baz istasyonları, arazi profili ve canlı ölçüm noktalarını aynı harita dashboard'unda inceliyor.",
      visibleElements: [
        "2D/3D harita viewport",
        "Baz istasyonu marker katmanı",
        "Canlı ölçüm noktaları",
        "Arazi profili paneli",
        "Katman ve zaman aralığı filtreleri",
        "Render performansı ve eksik koordinat uyarısı",
      ],
      states: [
        { state: "loading", behavior: "Katmanlar ve ölçüm noktaları kademeli yüklenir.", trigger: "Viewport veya filtre değişti" },
        { state: "partial", behavior: "Eksik koordinatlı kayıtlar uyarı ile dışarıda bırakılır.", trigger: "Validation eksik koordinat buldu" },
        { state: "dense_viewport", behavior: "Yoğun nokta seti cluster veya Web Worker hazırlığı ile sadeleştirilir.", trigger: "Nokta sayısı eşik üstüne çıktı" },
        { state: "error", behavior: "Harita katmanı yüklenemezse retry ve teknik detay ayrılır.", trigger: "API veya tile hatası" },
      ],
      annotations: [
        "Harita ve grafik seçimleri aynı zaman/katman filtresine bağlı kalmalı.",
        "Yoğun veri durumunda UI donmadan ilerleme ve sadeleştirme davranışı göstermeli.",
        "Eksik koordinat uyarısı adayın validation kararını görünür kılmalı.",
      ],
      problems: [
        "Yoğun ölçüm noktaları tarayıcı render performansını düşürüyor.",
        "Eksik koordinat ve zoom seviyesi davranışı kullanıcıya yeterince açıklanmıyor.",
      ],
      accessibilityNotes: [
        "Renkle kodlanan performans katmanları text/legend ile desteklenmeli.",
        "Harita dışı liste veya özet paneli keyboard/screen reader için erişilebilir olmalı.",
      ],
      microcopyNotes: [
        "Eksik koordinat mesajı teknik ama aksiyon alınabilir olmalı.",
        "Cluster veya filtre önerisi kullanıcıya veri kaybı gibi görünmemeli.",
      ],
    };
  }
  const isBankingUx =
    extraction.roleFamily === "UX_UI_DESIGN" &&
    extraction.sector === "Finance" &&
    extraction.subSector === "Digital Banking";
  return {
    kind: "screen_mock",
    device: isBankingUx ? "mobile" : preferredDevice(extraction.workSurfaces),
    screenName: isBankingUx
      ? "Mobil para transferi - alıcı ve tutar ekranı"
      : `${domain.label} çalışma ekranı`,
    context: isBankingUx
      ? "Kullanıcı para transferinde alıcı, tutar, açıklama ve güvenli onay bilgisini tek akışta kontrol ediyor."
      : `${domain.label} bağlamında adayın görünür ekran kararlarını değerlendirmesi için sentetik ekran.`,
    visibleElements: isBankingUx
      ? [
          "Gönderen hesap özeti",
          "Alıcı IBAN veya kayıtlı alıcı alanı",
          "Tutar girişi",
          "Açıklama alanı",
          "Devam butonu",
          "Güvenli işlem bilgilendirmesi",
        ]
      : [
          "Ana başlık",
          "Durum özeti",
          "Birincil işlem alanı",
          "Yardımcı açıklama",
          "Birincil aksiyon",
        ],
    states: [
      { state: "default", behavior: "Kullanıcı bir sonraki adımı ve zorunlu alanları görür.", trigger: null },
      { state: "validation_error", behavior: "Eksik veya hatalı alan için alan yanında anlaşılır mesaj gösterilir.", trigger: "Eksik bilgi" },
      { state: "confirmation", behavior: "Kullanıcı kritik bilgileri onaydan önce tekrar görür.", trigger: "Devam" },
      { state: "success", behavior: "İşlem sonucu, referans bilgisi ve sonraki adım görünür.", trigger: "Onaylandı" },
    ],
    annotations: [
      "Birincil aksiyon görsel hiyerarşide en güçlü öğe olmalı.",
      "Hata mesajı alanla birlikte okunabilir olmalı.",
      "Güvenlik bilgisini korkutucu değil yönlendirici yaz.",
    ],
    problems: isBankingUx
      ? [
          "Tutar ve alıcı kontrolü onay ekranında yeterince ayrışmıyor.",
          "OTP adımında hata/tekrar deneme beklentisi belirsiz.",
        ]
      : ["Kullanıcı etkisi ve next step metni netleştirilmeli."],
    accessibilityNotes: [
      "Kontrast, focus sırası ve screen reader label'ları kontrol edilmeli.",
      "Hata mesajı sadece renkle anlatılmamalı.",
    ],
    microcopyNotes: [
      "CTA metni işlem riskini abartmadan eylemi açıklamalı.",
      "Belirsiz teknik terimler yerine kullanıcı eylemi anlatılmalı.",
    ],
  };
}

function buildWireframeCardsContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  const extraction = extractionFromCase(caseSpec);
  return {
    kind: "wireframe_cards",
    screenName:
      extraction.sector === "Finance"
        ? "Web para transferi onay ekranı"
        : `${domain.label} wireframe`,
    layoutBlocks: [
      "Üstte işlem bağlamı ve kullanıcı hedefi",
      "Ortada birincil form veya karar alanı",
      "Alt bölümde risk/yardımcı bilgi",
      "Sabit veya görünür birincil aksiyon",
    ],
    hierarchyNotes: [
      "Kritik bilgi ve eylem aynı görsel bölgede tutulmalı.",
      "İkincil bilgiler karar akışını bölmemeli.",
    ],
    frictionPoints: [
      "Hata mesajları çok geç görünürse kullanıcı güveni düşer.",
      "Onay öncesi özet eksikse geri dönüş artar.",
    ],
    proposedFocusAreas: extraction.requiredOutputs,
  };
}

function buildFlowMapContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  const extraction = extractionFromCase(caseSpec);
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      kind: "flow_map",
      steps: [
        "Viewport ve zaman aralığını seç",
        "Harita katmanlarını yükle",
        "Eksik koordinatları validate et",
        "Yoğun ölçüm noktalarını cluster/Web Worker ile hazırla",
        "Arazi profili ve grafik panellerini senkronize et",
        "Loading/empty/error/partial state'i göster",
      ],
      edges: [
        "Eksik koordinat -> uyarı + kaydı harita dışında bırakma",
        "Yoğun viewport -> performans sadeleştirme",
        "API/tile hatası -> retry + fallback mesajı",
      ],
      branchStates: [
        "loading",
        "empty viewport",
        "partial data",
        "dense viewport",
        "render error",
      ],
      breakpoints: ["desktop dashboard", "tablet field review", "responsive compact"],
      platformDifferences: [
        "Desktop'ta harita ve grafik yan yana, dar ekranda özet paneli katlanabilir olmalı.",
      ],
    };
  }
  const banking = extraction.sector === "Finance" && extraction.subSector === "Digital Banking";
  return {
    kind: "flow_map",
    steps: banking
      ? [
          "Transfer başlat",
          "Alıcı seç veya IBAN gir",
          "Tutar ve açıklama gir",
          "Özet ve ücret bilgisini kontrol et",
          "OTP/güvenli onay",
          "Başarı veya düzeltilebilir hata",
        ]
      : [
          "Görevi başlat",
          "Gerekli bilgiyi gir",
          "Özet veya önizlemeyi kontrol et",
          "Kararı onayla",
          "Sonucu ve sonraki adımı gör",
        ],
    edges: [
      "Eksik bilgi -> alan içi düzeltme",
      "Güvenlik/uyarı -> açıklama ve geri dönüş",
      "Başarılı işlem -> sonuç ekranı",
    ],
    branchStates: [
      "boş veri",
      "validation hatası",
      "onay bekliyor",
      "başarılı",
      "düzeltilebilir hata",
    ],
    breakpoints: extraction.workSurfaces.includes("mobile app")
      ? ["mobile compact", "web confirmation"]
      : ["responsive compact", "desktop"],
    platformDifferences: extraction.workSurfaces.includes("branch screen")
      ? ["Şube ekranında işlem özeti daha yoğun, mobilde rehberli adımlar daha kısa olmalı."]
      : ["Mobilde tek adım odağı, webde karşılaştırmalı özet daha rahat gösterilebilir."],
  };
}

function buildStateCardsContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      kind: "state_cards",
      cards: [
        {
          stateName: "Loading map layers",
          platform: "web dashboard",
          currentBehavior: "Harita katmanları ve canlı ölçüm noktaları parça parça yükleniyor.",
          issue: "Loading state yoksa kullanıcı veri gelmediğini sanabilir.",
          userImpact: "Saha ekibi yanlış filtre veya boş veri varsayımı yapabilir.",
          designDecisionNeeded: "Katman bazlı skeleton/progress ve iptal edilebilir istek davranışı belirlenmeli.",
        },
        {
          stateName: "Partial geospatial data",
          platform: "web dashboard",
          currentBehavior: "Bazı ölçüm kayıtlarında koordinat eksik.",
          issue: "Eksik kayıtlar sessizce düşerse ölçüm güveni azalır.",
          userImpact: "Haritadaki yoğunluk gerçek durumu eksik gösterebilir.",
          designDecisionNeeded: "Eksik koordinat sayısı ve etkilenen katman görünür uyarıyla anlatılmalı.",
        },
        {
          stateName: "Dense viewport",
          platform: "web dashboard",
          currentBehavior: "Çok yoğun nokta seti render gecikmesi yaratıyor.",
          issue: "UI donması analiz akışını keser.",
          userImpact: "Kullanıcı zoom/filtre davranışını güvenilmez algılar.",
          designDecisionNeeded: "Cluster, sampling veya Web Worker preprocessing eşiği tanımlanmalı.",
        },
      ],
    };
  }
  return {
    kind: "state_cards",
    cards: [
      {
        stateName: "Default",
        platform: "mobile/web",
        currentBehavior: `${domain.label} ekranında kullanıcı ana bilgileri görür.`,
        issue: "Zorunlu alan ve next step ayrımı zayıf olabilir.",
        userImpact: "Kullanıcı hangi bilgiyle ilerleyeceğini kaçırabilir.",
        designDecisionNeeded: "Alan hiyerarşisi ve CTA görünürlüğü netleştirilmeli.",
      },
      {
        stateName: "Validation error",
        platform: "mobile/web",
        currentBehavior: "Hatalı veya eksik bilgi sonrası mesaj gösterilir.",
        issue: "Mesaj alanla ilişkilendirilmezse kullanıcı hatayı bulmakta zorlanır.",
        userImpact: "Tekrar deneme ve terk riski artar.",
        designDecisionNeeded: "Alan yanında açıklayıcı hata ve recovery metni tasarlanmalı.",
      },
      {
        stateName: "Confirmation",
        platform: "web",
        currentBehavior: "Kullanıcı kritik bilgileri son kez kontrol eder.",
        issue: "Özet bilgisi dağınıksa güven azalır.",
        userImpact: "Yanlış işlem korkusu veya geri dönüş artabilir.",
        designDecisionNeeded: "Özet hiyerarşisi ve geri düzenleme davranışı belirlenmeli.",
      },
    ],
  };
}

function buildComponentAuditContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  return {
    kind: "component_audit",
    componentName:
      domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID
        ? "GeoMapLayerPanel"
        : domain.id === "digital_banking_experience"
        ? "TransferSummaryCard"
        : `${pascalCase(domain.entities[0] ?? "Work")}DecisionCard`,
    currentVariants: ["default", "warning", "error", "success"],
    inconsistency:
      "Variant isimleri ve helper text kullanımı ekranlar arasında aynı karar mantığıyla uygulanmıyor.",
    designSystemDecision:
      "Durum, vurgu rengi, ikon, helper text ve aksiyon sırası için tek reuse kuralı belirlenmeli.",
    accessibilityImpact:
      "Durum sadece renkle aktarılırsa görme veya dikkat kısıtı olan kullanıcılar kritik bilgiyi kaçırabilir.",
    reuseRule:
      "Aynı karar kartı mobil, web ve operasyon ekranında içerik yoğunluğu değişerek kullanılmalı.",
  };
}

function buildAccessibilityIssueCardsContent(domain: DomainSpec, _caseSpec: ScenarioCaseSpecV1) {
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      kind: "accessibility_issue_cards",
      issues: [
        {
          issue: "Harita yoğunluk ve performans uyarıları yalnızca renk/katman opaklığıyla anlatılıyor.",
          affectedScreen: "2D/3D harita dashboard",
          evidence: "Baz istasyonu ve ölçüm noktası katmanlarında legend/metinsel özet eksik.",
          userImpact: "Renk algısı veya klavye kullanımı olan kullanıcılar kritik şebeke sinyalini kaçırabilir.",
          proposedFix: "Legend, liste özeti ve keyboard erişilebilir katman kontrolü ekle.",
          severity: "medium",
        },
        {
          issue: "Eksik koordinat uyarısı harita üzerinde görünse de liste/panel eşleşmesi net değil.",
          affectedScreen: "Arazi profili ve ölçüm noktası paneli",
          evidence: "Partial data state'i kullanıcıya hangi kayıtların dışarıda kaldığını açıklamıyor.",
          userImpact: "Kullanıcı haritadaki kapsama ve performans parametrelerini yanlış yorumlayabilir.",
          proposedFix: "Eksik kayıt sayısını, katman adını ve recovery önerisini panelde göster.",
          severity: "high",
        },
      ],
    };
  }
  return {
    kind: "accessibility_issue_cards",
    issues: [
      {
        issue: "Focus sırası birincil işlemden önce yardımcı linklere kayıyor.",
        affectedScreen: domain.id === "digital_banking_experience" ? "Mobil transfer formu" : `${domain.label} form ekranı`,
        evidence: "CTA ve hata mesajı görsel hiyerarşide ayrışıyor.",
        userImpact: "Klavye veya screen reader kullanan aday kullanıcı işlemi tamamlamakta zorlanabilir.",
        proposedFix: "Focus sırasını form alanları, hata, CTA ve yardımcı bilgi şeklinde düzenle.",
        severity: "medium",
      },
      {
        issue: "Hata durumu yalnızca renk ile anlatılıyor.",
        affectedScreen: "Onay veya form ekranı",
        evidence: "Metinsel açıklama ve ikon eşleşmesi eksik.",
        userImpact: "Hatanın nedeni anlaşılmazsa tekrar deneme başarısı düşer.",
        proposedFix: "Alan yanında kısa, eyleme dönük hata metni ve erişilebilir etiket ekle.",
        severity: "high",
      },
    ],
  };
}

function buildDecisionBoardContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  return {
    kind: "decision_board",
    decision: `${domain.label} için adayın öncelikli çözüm yönünü seçmesi.`,
    options: [
      "Akışı adım adım sadeleştir",
      "Onay ekranındaki bilgi hiyerarşisini güçlendir",
      "Hata ve recovery durumlarını görünür hale getir",
    ],
    tradeOffs: [
      "Daha az adım hız sağlar ama kritik kontrol bilgisini saklayabilir.",
      "Daha fazla açıklama güven verir ama mobil yoğunluğu artırabilir.",
      "Component reuse tutarlılık sağlar ama lokal ihtiyaçları sınırlayabilir.",
    ],
    recommendedDirection:
      caseSpec.roleCapabilityProfile.primaryFamilyId === "product_project_delivery"
        ? "Kullanıcı etkisi ve başarı metriğine göre iki aşamalı rollout öner."
        : "Akış, state ve component kararlarını birlikte ele alan dengeli öneri üret.",
    rationale:
      "Güçlü cevap yalnızca görsel öneri değil, kullanıcı etkisi ve uygulanabilir trade-off gerekçesi içerir.",
  };
}

function preferredDevice(workSurfaces: string[]) {
  if (workSurfaces.some((surface) => /mobile|mobil/i.test(surface))) return "mobile";
  if (workSurfaces.some((surface) => /web/i.test(surface))) return "web";
  return "responsive";
}

function buildTableContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  const rows = domain.sampleRows;
  const columns = Object.keys(rows[0] ?? { id: "sample" }).map((key) => ({
    name: key,
    type: inferPrimitiveType(rows[0]?.[key]),
    nullable: rows.some((row) => row[key] === null),
    description:
      caseSpec.fieldDefinitions.find((field) => field.id === key)?.description ??
      `${humanizeIdentifier(key)} senaryo hesaplamasında kullanılan sentetik alan.`,
  }));
  return {
    kind: "table",
    tableName: domain.entities[0] ?? "records",
    description: `${domain.label} için sentetik örnek kayıtlar.`,
    columns,
    metricDefinitions: caseSpec.metricDefinitions,
    unitDefinitions: caseSpec.unitDefinitions,
    primaryKey: [columns[0]?.name ?? "id"],
    rows,
  };
}

function buildDatabaseSchemaContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  if (domain.id === "fleet_fuel_reporting") {
    return {
      kind: "schema",
      metricContractVersion: METRIC_CONTRACT_VERSION,
      tables: [
        {
          name: "vehicle_monthly_consumption",
          columns: caseSpec.fieldDefinitions.map((field) => ({
            name: field.id,
            type: field.type,
            unit: field.unitId
              ? caseSpec.unitDefinitions.find((unit) => unit.id === field.unitId)?.symbol
              : null,
            description: field.description,
          })),
        },
      ],
      relationships: ["vehicle_monthly_consumption.vehicle_id -> vehicles.vehicle_id"],
      metricDefinitions: caseSpec.metricDefinitions,
    };
  }
  return {
    kind: "schema",
    tables: [
      {
        name: domain.entities[0] ?? "records",
        columns: [
          { name: "id", type: "string", description: "Sentetik kayıt anahtarı" },
          { name: "status", type: "string", description: "İş akışı durumu" },
          { name: domain.metrics[0] ?? "metric_value", type: "number", description: "Ana metric değeri" },
          { name: "created_at", type: "datetime", description: "Kayıt zamanı" },
        ],
      },
      {
        name: domain.entities[1] ?? "events",
        columns: [
          { name: "id", type: "string", description: "Event anahtarı" },
          { name: "parent_id", type: "string", description: "Ana kayıt ilişkisi" },
          { name: "event_type", type: "string", description: "Domain event türü" },
          { name: "created_at", type: "datetime", description: "Event zamanı" },
        ],
      },
    ],
    relationships: [`${domain.entities[1] ?? "events"}.parent_id -> ${domain.entities[0] ?? "records"}.id`],
  };
}

function buildApiContractContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  const endpoint = caseSpec.endpointDefinitions[0];
  const metric = caseSpec.metricDefinitions[0];
  const resource = slugify(domain.entities[0] ?? "records").replace(/_/g, "-");
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      kind: "rest_contract",
      method: endpoint?.method ?? "GET",
      path: endpoint?.path ?? "/api/network-map/layers",
      query: ["viewport", "zoom", "layerIds", "from", "to"],
      successResponse: {
        viewport: "bbox:29.01,40.91,29.18,41.06",
        layers: [
          { layer_id: "terrain_2d_3d", status: "ok", render_latency_ms: 420 },
          { layer_id: "coverage_heatmap", status: "performance_risk", render_latency_ms: 760 },
        ],
        validation: {
          missing_coordinates: 12,
          skipped_point_ids: ["mp_104", "mp_118"],
        },
        performance: {
          visible_point_count: 4380,
          worker_preprocessing: true,
        },
      },
      errorResponse: {
        code: "MAP_LAYER_VALIDATION_ERROR",
        message: "Invalid viewport, zoom level or layer filter.",
      },
      notes: [
        "Frontend consumes this contract for map layer state, not backend ownership.",
        "Viewport and zoom validation",
        "Partial data state for missing coordinates",
        "Web Worker preprocessing when visible_point_count is high",
      ],
    };
  }
  return {
    kind: "rest_contract",
    method: endpoint?.method ?? "GET",
    path: endpoint?.path ?? `/api/${resource}/summary`,
    query: domain.id === "fleet_fuel_reporting" ? ["from", "to", "vehicleId"] : ["from", "to", "entityId"],
    successResponse: {
      [domain.id === "fleet_fuel_reporting" ? "vehicle_id" : "entityId"]: domain.id === "fleet_fuel_reporting" ? "VH-022" : "sample_001",
      metric_id: metric?.id ?? domain.metrics[0] ?? "success_rate",
      [metric?.id ?? domain.metrics[0] ?? "value"]: domain.id === "fleet_fuel_reporting" ? 18.6 : 12.7,
      unit: metric
        ? caseSpec.unitDefinitions.find((unit) => unit.id === metric.unitId)?.symbol
        : "value",
      status: "needs_review",
    },
    errorResponse: {
      code: "VALIDATION_ERROR",
      message:
        domain.id === "fleet_fuel_reporting"
          ? "Invalid date range or vehicleId."
          : "Invalid date range or entityId.",
    },
    notes: [
      "Date range validation",
      domain.id === "fleet_fuel_reporting"
        ? "Vehicle permission check"
        : "Entity permission check",
      `Metric formula: ${metric?.formula ?? "approved domain calculation"}`,
      ...(domain.id === "fleet_fuel_reporting"
        ? ["Business rule: liters_per_100_km > 17 L/100 km should be marked needs_review and explained as a review threshold."]
        : []),
    ],
  };
}

function buildCodeContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  const resource = camelCase(domain.entities[0] ?? "records");
  const metric = caseSpec.metricDefinitions[0]?.id ?? domain.metrics[0] ?? "success_rate";
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      kind: "source_file",
      fileName: "networkMapLayerAdapter.ts",
      language: "typescript",
      code: [
        "type NetworkLayerRow = { layer_id: string; measurement_points: number; render_latency_ms: number; missing_coordinates: number };",
        "const DENSE_VIEWPORT_POINT_LIMIT = 3000;",
        "",
        "export function prepareNetworkMapLayers(rows: NetworkLayerRow[]) {",
        "  return rows.map((row) => ({",
        "    layerId: row.layer_id,",
        "    state: row.missing_coordinates > 0 ? \"partial\" : \"ready\",",
        "    shouldUseWorker: row.measurement_points > DENSE_VIEWPORT_POINT_LIMIT,",
        "    performanceRisk: row.render_latency_ms > 600,",
        "  }));",
        "}",
      ].join("\n"),
      notes: [
        "Frontend adapter/pseudo-code: API response'u harita state ve performans kararına çevirir.",
        "Web Worker eşiği ve eksik koordinat validation'ı adayın açıklaması beklenen ana kararlardır.",
        "Adaydan backend servis sahipliği değil, frontend render ve state yaklaşımı beklenir.",
      ],
    };
  }
  if (domain.id === "fleet_fuel_reporting") {
    return {
      kind: "source_file",
      fileName: "vehicleConsumptionSummary.service.ts",
      language: "typescript",
      code: [
        "type ConsumptionRow = { vehicle_id: string; km_total: number; fuel_liters: number };",
        "const REVIEW_THRESHOLD_LITERS_PER_100_KM = 17;",
        "",
        "export function calculateLitersPer100Km(row: ConsumptionRow) {",
        "  if (row.km_total <= 0) throw new Error(\"VALIDATION_ERROR\");",
        "  return Number(((row.fuel_liters / row.km_total) * 100).toFixed(1));",
        "}",
        "",
        "export async function buildVehicleConsumptionSummary(input: SummaryInput) {",
        "  validateDateRange(input.from, input.to);",
        "  const rows = await repository.findVehicleMonthlyConsumptionRows(input);",
        "  return rows.map((row) => ({",
        "    vehicle_id: row.vehicle_id,",
        "    liters_per_100_km: calculateLitersPer100Km(row),",
        "    unit: \"L/100 km\",",
        "    status: calculateLitersPer100Km(row) > REVIEW_THRESHOLD_LITERS_PER_100_KM ? \"needs_review\" : \"ok\",",
        "  }));",
        "}",
      ].join("\n"),
      notes: [
        `Metric contract: ${metric} = ${caseSpec.metricDefinitions[0]?.formula ?? "(fuel_liters / km_total) * 100"}`,
        "Business rule: 17 L/100 km is a review threshold, not a hidden answer key.",
        "Adaydan production kodu çalıştırması değil, yaklaşımı ve edge-case'leri açıklaması beklenir.",
      ],
    };
  }
  return {
    kind: "source_file",
    fileName: `${resource}Summary.service.ts`,
    language: "typescript",
    code: [
      `export async function build${capitalize(resource)}Summary(input: SummaryInput) {`,
      "  validateDateRange(input.from, input.to);",
      `  const rows = await repository.find${capitalize(resource)}Rows(input);`,
      `  const ${camelCase(metric)} = calculateMetric(rows);`,
      `  return { entityId: input.entityId, ${camelCase(metric)}, rowsChecked: rows.length };`,
      "}",
    ].join("\n"),
    notes: [
      `Selected scenario: ${String(caseSpec.selectedScenarioSnapshot.title ?? "")}`,
      "Adaydan production kodu çalıştırması değil, yaklaşımı ve edge-case'leri açıklaması beklenir.",
    ],
  };
}

function buildUiStateContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  const metric = caseSpec.metricDefinitions[0]?.id ?? domain.metrics[0] ?? "metric";
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      kind: "state_matrix",
      component: "NetworkMapDashboard",
      states: [
        { state: "loading", description: "Katman ve ölçüm noktaları yüklenirken harita skeleton/progress gösterilir." },
        { state: "empty", description: "Seçilen viewport ve zamanda ölçüm noktası yoksa harita boş state ve filtre önerisi gösterir." },
        { state: "partial", description: "Eksik koordinatlı kayıtlar sayıyla açıklanır ve harita dışında bırakılır." },
        { state: "dense", description: "Yoğun nokta setinde cluster/Web Worker preprocessing devreye girer." },
        { state: "error", description: "Katman veya tile hatası retry ve teknik ayrıntı ayrımıyla gösterilir." },
      ],
      fields: ["layer_id", "base_station_id", "measurement_points", "missing_coordinates", "render_latency_ms"],
    };
  }
  return {
    kind: "state_matrix",
    component: `${pascalCase(domain.entities[0] ?? "Records")}SummaryPanel`,
    states: [
      { state: "loading", description: "Metric ve detay kayıtları yükleniyor." },
      { state: "empty", description: "Seçilen filtrede kayıt yok." },
      { state: "success", description: `${metric} değeri, birimi ve inceleme durumu gösterilir.` },
      { state: "error", description: "API/validation hatası kullanıcıya aksiyon aldıracak şekilde gösterilir." },
    ],
    fields: [metric, "unit", "comparison", "last_updated", "status"],
  };
}

function buildTestingContent(domain: DomainSpec, caseSpec: ScenarioCaseSpecV1) {
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return {
      kind: "test_case",
      requirements: [
        "Eksik koordinatlı ölçüm noktaları partial state ve uyarı üretmeli.",
        "Yoğun viewport Web Worker/cluster davranışını tetiklemeli.",
        "API error, empty ve loading state'leri kullanıcıya ayrı görünmeli.",
        "Harita ve grafik panelleri aynı zaman/katman filtresiyle senkron kalmalı.",
      ],
      testCases: [
        { id: "TC-GEO-01", title: "Missing coordinates", expected: "Partial data warning and skipped point count are visible." },
        { id: "TC-GEO-02", title: "Dense viewport", expected: "Worker preprocessing or clustering is selected before render." },
        { id: "TC-GEO-03", title: "Layer API error", expected: "Retryable error state does not freeze the map UI." },
      ],
    };
  }
  return {
    kind: "test_case",
    requirements: [
      `Ana metric (${caseSpec.metricDefinitions[0]?.id ?? domain.metrics[0] ?? "metric"}) aynı input için API ve UI'da tutarlı olmalı.`,
      "Geçersiz tarih veya entity id input'u kullanıcı dostu hata dönmeli.",
      "Boş veri seti success değil empty state üretmeli.",
      ...(domain.id === "fleet_fuel_reporting"
        ? ["liters_per_100_km formülü (fuel_liters / km_total) * 100 olarak doğrulanmalı."]
        : []),
    ],
    testCases: [
      { id: "TC-01", title: "Happy path metric calculation", expected: "Correct metric and row count returned." },
      { id: "TC-02", title: "Invalid date range", expected: "Validation error without partial data." },
      { id: "TC-03", title: "Anomaly visibility", expected: caseSpec.expectedFindings[0] ?? "Risk visibly explained." },
    ],
  };
}

function buildReproObservationContent(
  domain: DomainSpec,
  caseSpec: ScenarioCaseSpecV1
) {
  return {
    kind: "repro_observation" as const,
    reproObservations: [
      {
        observationId: "REPRO-01",
        input: `Synthetic ${domain.entities[0] ?? "record"} request`,
        steps: [
          "Open the current synthetic scenario material.",
          "Submit the documented input once.",
          "Record the returned state and visible output.",
        ],
        observedBehavior:
          caseSpec.publicFacts[0] ??
          `The current ${domain.label} flow returns an inconsistent result.`,
        environment: "Synthetic assessment environment",
        expectedBehavior:
          "The same valid input should produce a stable, internally consistent result.",
        sourceRef: caseSpec.caseId,
        notes: "This record contains observed reproduction facts, not a test assertion.",
      },
    ],
  };
}

function buildExistingTestCaseContent(
  domain: DomainSpec,
  caseSpec: ScenarioCaseSpecV1
) {
  return {
    kind: "existing_test_case" as const,
    existingTestCases: [
      {
        testId: "EXISTING-TEST-01",
        name: `Existing ${domain.label} verification`,
        input: `Synthetic ${domain.entities[0] ?? "record"} fixture`,
        expected: "The existing exact verification expectation is satisfied.",
        actual: "The existing verification currently fails.",
        assertion: "expect(actual).toEqual(expected)",
        status: "failed",
        sourceRef: caseSpec.caseId,
        evaluatorNotes: "Evaluator-only deterministic compatibility payload.",
      },
    ],
  };
}

function buildObservabilityContent(domain: DomainSpec) {
  return {
    kind: "logs_metrics",
    logLines: [
      {
        timestamp: "2026-06-25T09:12:10Z",
        level: "INFO",
        message: `metric=${domain.metrics[0] ?? "success_rate"} status=ok p95_latency_ms=240 error_rate=0.01`,
        correlationId: "req_101",
      },
      {
        timestamp: "2026-06-25T09:14:42Z",
        level: "WARN",
        message: `entity=${domain.entities[0] ?? "records"} status=degraded p95_latency_ms=410 error_rate=0.04`,
        correlationId: "req_117",
      },
      {
        timestamp: "2026-06-25T09:15:08Z",
        level: "ERROR",
        message: "code=VALIDATION_ERROR",
        correlationId: "req_118",
      },
    ],
  };
}

function buildInfrastructureContent(domain: DomainSpec) {
  return {
    kind: "config",
    fileName: "service-deployment.yaml",
    format: "yaml",
    content: [
      "service:",
      `  name: ${slugify(domain.entities[0] ?? "records")}-summary`,
      "  replicas: 2",
      "  timeoutMs: 3000",
      "  retries: 1",
      "observability:",
      "  alerts:",
      "    - error_rate_over_3_percent",
      "    - p95_latency_over_500ms",
    ].join("\n"),
  };
}

function buildSecurityContent(domain: DomainSpec) {
  return {
    kind: "finding",
    summary: `Synthetic access-control review for ${domain.label}.`,
    findings: [
      { id: "SEC-01", risk: "Missing entity-level authorization check", remediation: "Authorize entityId before metric query." },
      { id: "SEC-02", risk: "Overly broad export access", remediation: "Limit export by role and audit usage." },
    ],
  };
}

function buildAiMlContent(domain: DomainSpec) {
  return {
    kind: "evaluation_dataset",
    metricDefinitions: [
      { name: "grounded_answer_rate", description: "Yanıtın verilen context'e bağlı kalma oranı." },
      { name: "manual_review_rate", description: "İnsan incelemesi gerektiren çıktı payı." },
    ],
    evalRows: [
      { case_id: "eval_001", input_type: "retrieval", expected_behavior: "grounded", observed_behavior: "grounded" },
      { case_id: "eval_002", input_type: "ambiguous", expected_behavior: "ask_clarification", observed_behavior: "answered" },
    ],
  };
}

function buildProductResearchContent(domain: DomainSpec) {
  return {
    kind: "user_feedback",
    feedback: [
      `${domain.label} ekranında metricin ne anlama geldiği anlaşılmıyor.`,
      "Filtre değişince sonuç güncellendi mi belirsiz kalıyor.",
      "Hata mesajı aksiyon önermiyor.",
    ],
    options: ["Improve empty/error state", "Add metric definition tooltip", "Prioritize anomaly explanation"],
  };
}

function buildArchitectureContent(domain: DomainSpec) {
  return {
    kind: "component_diagram",
    diagramText: [
      "UI panel -> API contract -> service layer -> data repository",
      `Repository -> ${domain.entities.slice(0, 2).join(" + ")}`,
      "Service layer -> validation + metric calculator + audit log",
    ],
    constraints: ["Keep metric formula server-side", "Expose only candidate-safe synthetic data"],
  };
}

function buildDeviceSystemContent(domain: DomainSpec) {
  return {
    kind: "telemetry",
    protocol: "synthetic-jsonl",
    samples: [
      { device_id: "device_001", timestamp: "2026-06-25T09:00:00Z", signal: domain.metrics[0] ?? "status", value: 12.4 },
      { device_id: "device_002", timestamp: "2026-06-25T09:01:00Z", signal: "heartbeat", value: 1 },
    ],
  };
}

function buildDocumentContent(domain: DomainSpec, subtype: string) {
  return {
    kind: subtype,
    title: `${domain.label} karar notu`,
    sections: [
      "Problem ve etki",
      "Mevcut kanıt",
      "Önerilen aksiyon",
      "Risk ve doğrulama",
    ],
  };
}

function expectedOutputsFor(
  profile: RoleCapabilityProfile,
  workModes: ScenarioCaseSpecV1["workModes"],
  domain?: DomainSpec
) {
  const outputs = ["Kanıta dayalı teknik değerlendirme"];
  if (profile.preferredArtifactTypes.some(isVisualWorkSampleArtifactType)) {
    outputs.push("Ekran/akış/component kararı ve kullanıcı etkisi gerekçesi");
  }
  if (profile.preferredArtifactTypes.includes("decision_board")) {
    outputs.push("Karar, trade-off ve önerilen yön");
  }
  if (profile.preferredArtifactTypes.includes("code")) outputs.push("Kod veya pseudo-code yaklaşımı");
  if (profile.preferredArtifactTypes.includes("api")) outputs.push("API contract ve hata yönetimi notu");
  if (profile.preferredArtifactTypes.includes("data")) {
    outputs.push(
      domain?.id === TELECOM_GEOSPATIAL_DOMAIN_ID
        ? "Geospatial veri validation ve render performansı bulgusu"
        : "SQL/pseudo-SQL ve metric bulgusu"
    );
  }
  if (profile.preferredArtifactTypes.includes("repro_observation")) {
    outputs.push("Test/validation planı");
  }
  if (workModes.primary === "operate_respond") outputs.push("Incident aksiyonu ve kalıcı önlem");
  return unique(outputs).slice(0, 5);
}

function buildConstraints(input: ScenarioWorkPackBuildInput, domain: DomainSpec) {
  return unique([
    input.seniority ? `Kıdem beklentisi: ${input.seniority}` : "",
    `Domain entity'leri: ${domain.entities.join(", ")}`,
    "Aday yalnızca candidate-visible materyallere dayanmalıdır.",
  ].filter(Boolean));
}

function hiddenAnomaliesFor(domain: DomainSpec, profile: RoleCapabilityProfile) {
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return [
      "Yoğun ölçüm noktası ve eksik koordinat aynı viewport içinde partial data ve render performansı riski yaratır.",
    ];
  }
  if (domain.id === "fleet_fuel_reporting") {
    return [
      "VH-022 aracında km_total normal görünürken fuel_liters anormal yüksek; UI/API validation bunu işaretlemeli.",
    ];
  }
  if (domain.id === "game_event_success") {
    return [
      "Returning segmentte event_success_ratio düşmüş; önceki dönem karşılaştırması ve event definition kontrolü gerekir.",
    ];
  }
  if (profile.primaryFamilyId === "platform_cloud_devops_sre") {
    return ["Metric artışı config değişikliğiyle aynı zaman penceresinde başlıyor."];
  }
  return ["Ana risk mevcut artifact'larda birden fazla kanıtla doğrulanmalıdır."];
}

function expectedFindingsFor(domain: DomainSpec, profile: RoleCapabilityProfile) {
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) {
    return [
      "Harita katmanı, ölçüm noktası ve arazi profili state'leri aynı filtre/viewport bağlamına bağlanmalı.",
      "Eksik koordinatlı kayıtlar validation ile ayrılmalı ve kullanıcıya partial data olarak açıklanmalı.",
      "Yoğun nokta setlerinde WebGL/Web Worker, cluster veya filtreleme yaklaşımı render performansı için gerekçelendirilmeli.",
    ];
  }
  if (domain.id === "fleet_fuel_reporting") {
    return [
      "Araç bazında yakıt/km oranı hesaplanmalı; yüksek tüketim tek başına ham litreyle yorumlanmamalı.",
      "API, DB ve UI aynı metric formülünü kullanmalı.",
      "17 L/100 km üzerindeki sonuçlar business rule gereği inceleme eşiği olarak ele alınmalı.",
      "Validation düşük km veya eksik yakıt kaydı edge-case'ini ele almalı.",
    ];
  }
  if (domain.id === "game_event_success") {
    return [
      "event_success_ratio segment veya dönem kırılımında hesaplanmalı.",
      "Event definition veya tracking değişikliği başarı oranı düşüşüyle karıştırılmamalı.",
    ];
  }
  if (profile.primaryFamilyId === "ai_ml_intelligent_systems") {
    return ["Model çıktıları metric ve örnek hata sınıflarıyla değerlendirilmelidir."];
  }
  return [
    "Aday problem, kanıt, çözüm ve validation adımlarını mevcut artifact'lara bağlamalıdır.",
  ];
}

function failureModesFor(caseSpec: ScenarioCaseSpecV1) {
  const base = [
    "Generic cevap verip artifact kanıtı kullanmamak.",
    "Candidate-visible materyalde olmayan hidden finding'i varsaymak.",
  ];
  const domain = domainFromCase(caseSpec);
  if (domain.id === "game_event_success" || domain.id === "purchase_checkout") {
    return [
      ...base,
      "Seçilen senaryo dışı purchase funnel veya farklı domain üretmek.",
    ];
  }
  return [
    ...base,
    "Seçilen senaryo dışı tablo, endpoint, metrik veya farklı domain üretmek.",
  ];
}

function titleForWorkPack(caseSpec: ScenarioCaseSpecV1) {
  const domain = domainFromCase(caseSpec);
  if (domain.id === TELECOM_GEOSPATIAL_DOMAIN_ID) return "2D/3D harita dashboard çalışma paketi";
  if (caseSpec.roleCapabilityProfile.primaryFamilyId === "ux_research_design_content") {
    if (domain.id === "digital_banking_experience") return "Dijital bankacılık UX çalışma paketi";
    return `${domain.label} tasarım çalışma paketi`;
  }
  if (domain.id === "fleet_fuel_reporting") return "Araç tüketim çalışma paketi";
  if (domain.id === "ai_feature_evaluation") return "AI değerlendirme çalışma paketi";
  if (domain.id === "game_event_success") return "Oyun event analizi çalışma paketi";
  if (domain.id === "purchase_checkout") return "Ödeme akışı çalışma paketi";
  const entity = caseSpec.entityDefinitions[0]?.label ?? caseSpec.domainEntities[0];
  const label = naturalWorkPackLabel(entity ?? domain.label);
  return `${label} çalışma paketi`;
}

function buildScoringEvidenceMap(
  caseSpec: Omit<ScenarioCaseSpecV1, "scoringEvidenceMap">,
  artifactPlan: ScenarioCaseSpecV1["artifactPlan"]
): ScenarioCaseSpecV1["scoringEvidenceMap"] {
  return artifactPlan.slice(0, 4).map((plan, index) => ({
    answerSectionId: index === 0 ? "evidence_diagnosis" : `${plan.type}_reasoning`,
    artifactIds: [`${plan.type}_${slugify(plan.subtype)}`],
    strongEvidence: [
      `${plan.type}/${plan.subtype} materyaline açık referans verir.`,
      `Case hash ${caseSpec.caseHash.slice(0, 8)} ile aynı senaryoya bağlı kalır.`,
    ],
  }));
}

function titleForArtifact(
  caseSpec: ScenarioCaseSpecV1,
  type: ScenarioArtifact["type"],
  subtype: string
) {
  const domainLabel =
    domainFromCase(caseSpec).id === TELECOM_GEOSPATIAL_DOMAIN_ID
      ? "Harita dashboard"
      : domainFromCase(caseSpec).id === "fleet_fuel_reporting"
      ? "Araç tüketim"
      : humanizeIdentifier(caseSpec.domainEntities[0] ?? "Senaryo");
  const labels: Record<ScenarioArtifact["type"], string> = {
    screen_mock: `${domainLabel} ekran mock'u`,
    wireframe_cards: `${domainLabel} wireframe kartları`,
    flow_map: `${domainLabel} akış haritası`,
    state_cards: `${domainLabel} durum kartları`,
    component_audit: `${domainLabel} bileşen denetimi`,
    accessibility_issue_cards: `${domainLabel} erişilebilirlik bulguları`,
    decision_board: `${domainLabel} karar panosu`,
    data: `${domainLabel} örnek verisi`,
    database: `${domainLabel} veri modeli`,
    code: `${domainLabel} servis mantığı`,
    api: `${domainLabel} API sözleşmesi`,
    observability: `${domainLabel} log ve metrikleri`,
    infrastructure: `${domainLabel} yapılandırma notu`,
    ui_ux: `${domainLabel} ekran durumları`,
    repro_observation: `${domainLabel} yeniden üretim gözlemleri`,
    existing_test_case: `${domainLabel} mevcut test kanıtı`,
    testing: `${domainLabel} test senaryoları`,
    architecture: `${domainLabel} sistem akışı`,
    product_research: `${domainLabel} kullanıcı ve ürün sinyalleri`,
    security: `${domainLabel} güvenlik bulgusu`,
    ai_ml: `${domainLabel} model değerlendirme materyali`,
    device_system: `${domainLabel} cihaz telemetri örneği`,
    document: `${domainLabel} teknik not`,
  };
  return labels[type] ?? subtype;
}

function formatForArtifact(type: ScenarioArtifact["type"], subtype: string) {
  if (isVisualWorkSampleArtifactType(type)) return "structured visual/json";
  if (type === "code") return "typescript";
  if (type === "infrastructure") return "yaml";
  if (type === "data") return "csv/json";
  if (type === "database") return "schema/json";
  if (type === "api") return "http/json";
  if (type === "observability") return "log/json";
  return subtype.includes("diagram") ? "text/diagram" : "json";
}

function asTableContent(value: unknown):
  | {
      kind?: string;
      tableName?: string;
      columns: Array<{ name: string; type?: string; description?: string }>;
      rows: Array<Record<string, unknown>>;
    }
  | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.columns) || !Array.isArray(raw.rows)) return null;
  return raw as ReturnType<typeof asTableContent>;
}

function asApiContent(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  return {
    method: typeof raw.method === "string" ? raw.method : null,
    path: typeof raw.path === "string" ? raw.path : null,
  };
}

function asCodeContent(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  return {
    fileName: typeof raw.fileName === "string" ? raw.fileName : null,
    code: typeof raw.code === "string" ? raw.code : null,
  };
}

function adaptLegacyRelationalDataPack(value: unknown): ScenarioWorkPackV1 | undefined {
  if (!value || typeof value !== "object") return undefined;
  const legacy = value as Record<string, unknown>;
  if (legacy.version !== LEGACY_SCENARIO_DATA_PACK_VERSION) return undefined;
  const caseHash =
    typeof legacy.datasetHash === "string" ? legacy.datasetHash : sha256(stableStringify(legacy));
  const caseId =
    typeof legacy.datasetId === "string" ? `legacy_${legacy.datasetId}` : `legacy_${caseHash.slice(0, 12)}`;
  const tables = Array.isArray(legacy.tables)
    ? (legacy.tables as Array<Record<string, unknown>>)
    : [];
  const artifacts: ScenarioArtifact[] = tables.map((table, index) =>
    scenarioArtifactSchema.parse({
      id: `legacy_table_${slugify(String(table.name ?? index))}`,
      type: "data",
      subtype: "table",
      title: `Legacy table: ${String(table.name ?? index)}`,
      description:
        typeof table.description === "string"
          ? table.description
          : "Historical relational data pack table.",
      content: {
        kind: "table",
        tableName: String(table.name ?? `table_${index + 1}`),
        columns: Array.isArray(table.columns) ? table.columns : [],
        rows: Array.isArray(table.rows) ? table.rows : [],
      },
      languageOrFormat: "csv/json",
      downloadable: true,
      candidateVisible: true,
      sourceCaseHash: caseHash,
    })
  );
  const firstArtifactId = artifacts[0]?.id ?? "legacy_table";
  const packWithoutHash = {
    version: SCENARIO_WORK_PACK_VERSION,
    kind: "scenario_work_pack" as const,
    caseId,
    caseHash,
    scenarioFormat: "legacy_relational_data_case",
    durationMinutes: 30,
    title:
      typeof legacy.title === "string"
        ? `${legacy.title} (legacy)`
        : "Legacy relational data pack",
    description:
      typeof legacy.description === "string"
        ? `${legacy.description} Bu historical compatibility adapter ile gösteriliyor.`
        : "Historical compatibility adapter ile gösterilen eski veri paketi.",
    syntheticDataNotice:
      typeof legacy.syntheticDataNotice === "string"
        ? legacy.syntheticDataNotice
        : "Historical synthetic data pack.",
    candidateBrief: normalizeCandidateBrief(legacy.candidateBrief),
    roleCapabilityProfile: buildRoleCapabilityProfile({
      roleFamily: "data_analytics_information",
      scenarioType: String(legacy.title ?? "legacy data pack"),
      jobTitle: "",
      measuredSkillAreas: [],
      testedSkills: [],
      supportingSkills: [],
      problemContext: "",
      candidateTask: "",
      companyContext: "",
    }),
    workModes: { primary: "analyze" as const, secondary: ["diagnose" as const] },
    artifacts,
    answerSections: normalizeLegacyAnswerSections(legacy.answerSections, firstArtifactId),
    ownershipPrompts: normalizeLegacyOwnershipPrompts(legacy.ownershipPrompts, firstArtifactId),
    publicFacts: ["Historical scenario-data-pack-v1 record."],
    candidateVisibleNotes: ["Bu paket eski formatta üretilmiş ve compatibility adapter ile gösteriliyor."],
    legacyAdapterSource: LEGACY_SCENARIO_DATA_PACK_VERSION,
  };
  const packHash = sha256(stableStringify(packWithoutHash));
  const parsed = scenarioWorkPackSchema.safeParse({ ...packWithoutHash, packHash });
  return parsed.success ? parsed.data : undefined;
}

function normalizeCandidateBrief(value: unknown) {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    problem: typeof raw.problem === "string" ? raw.problem : "Historical data pack problem.",
    task: typeof raw.task === "string" ? raw.task : "Analyze the provided historical data pack.",
    expectedDeliverables: Array.isArray(raw.expectedDeliverables)
      ? raw.expectedDeliverables.filter((item): item is string => typeof item === "string")
      : ["Analysis", "Findings", "Recommendation"],
  };
}

function normalizeLegacyAnswerSections(value: unknown, artifactId: string) {
  if (!Array.isArray(value) || value.length === 0) {
    return [
      {
        id: "legacy_analysis",
        title: "Legacy analiz",
        phase: "analysis" as const,
        prompt: "Historical data pack materyalini kullanarak bulgunuzu açıklayın.",
        responseMode: "sql_and_findings" as const,
        expectedResponseParts: ["SQL/pseudo-SQL", "bulgu"],
        relevantArtifactIds: [artifactId],
        required: true,
        estimatedMinutes: 10,
      },
    ];
  }
  return value.slice(0, 5).map((item, index) => {
    const raw = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    return {
      id: typeof raw.id === "string" ? raw.id : `legacy_section_${index + 1}`,
      title: typeof raw.title === "string" ? raw.title : `Legacy bölüm ${index + 1}`,
      phase: "analysis" as const,
      prompt:
        typeof raw.prompt === "string"
          ? raw.prompt
          : "Historical data pack materyalini kullanarak cevabınızı yazın.",
      responseMode: raw.sqlRequired === true ? ("sql_and_findings" as const) : ("structured_text" as const),
      expectedResponseParts: ["bulgu", "gerekçe"],
      relevantArtifactIds: [artifactId],
      required: true,
      estimatedMinutes: 10,
    };
  });
}

function normalizeLegacyOwnershipPrompts(value: unknown, artifactId: string) {
  if (!Array.isArray(value) || value.length === 0) {
    return [
      {
        id: "legacy_evidence",
        title: "Legacy kanıt",
        prompt: "Kararınızı hangi tablo veya alana dayandırdınız?",
        evidenceHint: "Historical data pack artifact'ını referans alın.",
        relevantArtifactIds: [artifactId],
      },
    ];
  }
  return value.slice(0, 4).map((item, index) => {
    const raw = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    return {
      id: typeof raw.id === "string" ? raw.id : `legacy_prompt_${index + 1}`,
      title: typeof raw.title === "string" ? raw.title : `Legacy follow-up ${index + 1}`,
      prompt:
        typeof raw.prompt === "string"
          ? raw.prompt
          : "Kararınızı hangi materyale dayandırdınız?",
      evidenceHint:
        typeof raw.evidenceHint === "string"
          ? raw.evidenceHint
          : "Historical data pack artifact'ını referans alın.",
      relevantArtifactIds: [artifactId],
    };
  });
}

function inferPrimitiveType(value: unknown) {
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  if (typeof value === "boolean") return "boolean";
  return "string";
}

function containsPii(value: string) {
  return (
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value) ||
    /(?:\+\d{8,}\b|\b0\d{10}\b)/.test(value) ||
    /\b(Ahmet|Mehmet|Ayşe|Fatma|John|Jane|Doe)\b/i.test(value)
  );
}

function csvEscape(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items.filter(Boolean)));
}

function cleanText(value?: string | null) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function humanizeIdentifier(value: string) {
  const words = slugify(value)
    .split("_")
    .filter(Boolean)
    .map((word) => {
      const domainLabels: Record<string, string> = {
        km: "km",
        api: "API",
        ui: "UI",
        id: "ID",
      };
      return domainLabels[word] ?? `${word[0]?.toLocaleUpperCase("tr-TR") ?? ""}${word.slice(1)}`;
    });
  return words.join(" ") || value;
}

function naturalWorkPackLabel(value: string) {
  const normalized = slugify(value);
  const labels: Record<string, string> = {
    vehicles: "Araç",
    vehicle: "Araç",
    fuel_logs: "Yakıt kayıtları",
    trip_logs: "Kilometre kayıtları",
    fuel_consumption_report: "Yakıt tüketim raporu",
    records: "Kayıt",
    requests: "Talep",
    reports: "Rapor",
    eval_cases: "AI değerlendirme",
    model_outputs: "Model çıktısı",
    feedback_items: "Feedback",
  };
  return labels[normalized] ?? humanizeIdentifier(value);
}

function slugify(value: string) {
  return cleanText(value)
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function camelCase(value: string) {
  const slug = slugify(value);
  return slug.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

function pascalCase(value: string) {
  const camel = camelCase(value);
  return camel ? `${camel[0].toUpperCase()}${camel.slice(1)}` : "Scenario";
}

function capitalize(value: string) {
  return value ? `${value[0].toUpperCase()}${value.slice(1)}` : value;
}

export {
  buildScenarioWorkPack as buildScenarioDataPack,
  parseScenarioWorkPack as parseScenarioDataPack,
  parseScenarioWorkPackEvaluation as parseScenarioDataPackEvaluation,
  validateScenarioWorkPack as validateScenarioDataPack,
  workPackArtifactToText as dataPackArtifactToText,
};

export const SCENARIO_DATA_PACK_VERSION = SCENARIO_WORK_PACK_VERSION;
export const SCENARIO_DATA_PACK_EVALUATION_VERSION =
  SCENARIO_WORK_PACK_EVALUATION_VERSION;
export const SCENARIO_DATA_PACK_BLUEPRINT_VERSION = SCENARIO_CASE_SPEC_VERSION;
export const scenarioDataPackSchema = scenarioWorkPackSchema;
export const scenarioDataPackEvaluationSchema = scenarioWorkPackEvaluationSchema;
export type ScenarioDataPackV1 = ScenarioWorkPackV1;
export type ScenarioDataPackEvaluationV1 = ScenarioWorkPackEvaluationV1;
export type ScenarioDataPackBlueprintV1 = ScenarioCaseSpecV1;
export type ScenarioDataPackBuildInput = ScenarioWorkPackBuildInput;
export type ScenarioDataPackBuildResult = ScenarioWorkPackBuildResult;
export type ScenarioDataPackValidationResult = ScenarioWorkPackValidationResult;

export function dataPackTableToCsv(
  artifactOrTable:
    | ScenarioArtifact
    | { columns: Array<{ name: string }>; rows: Array<Record<string, unknown>> }
) {
  if ("content" in artifactOrTable) {
    const table = asTableContent(artifactOrTable.content);
    return table ? tableContentToCsv(table) : workPackArtifactToText(artifactOrTable);
  }
  return tableContentToCsv(artifactOrTable);
}
