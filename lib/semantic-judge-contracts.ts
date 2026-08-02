import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";
import {
  candidateExposureBundleSchema,
} from "@/lib/candidate-exposure-bundle";
import type {
  ScenarioWorkPackEvaluationV1,
  ScenarioWorkPackV1,
} from "@/lib/scenario-work-pack";

export const SEMANTIC_JUDGE_INPUT_SCHEMA_VERSION =
  "semantic-judge-input-v1" as const;
export const ASSESSMENT_DESIGN_JUDGE_PROMPT_VERSION =
  "assessment-design-judge-prompt-v1" as const;
export const ASSESSMENT_DESIGN_JUDGE_OUTPUT_VERSION =
  "assessment-design-judge-output-v1" as const;
export const CANDIDATE_INTEGRITY_JUDGE_PROMPT_VERSION =
  "candidate-integrity-judge-prompt-v1" as const;
export const CANDIDATE_INTEGRITY_JUDGE_OUTPUT_VERSION =
  "candidate-integrity-judge-output-v1" as const;
export const SEMANTIC_JUDGE_PROVIDER_ADAPTER_VERSION =
  "semantic-judge-provider-adapter-v1" as const;
export const SEMANTIC_JUDGE_EXECUTION_VERSION =
  "semantic-judge-execution-v1" as const;

export const SEMANTIC_JUDGE_LANES = [
  "assessment_design",
  "candidate_integrity",
] as const;

export const SEMANTIC_JUDGE_CRITERION_VERDICTS = [
  "PASS",
  "FAIL",
  "NEEDS_REVIEW",
  "NOT_APPLICABLE",
] as const;

export const SEMANTIC_JUDGE_OVERALL_DECISIONS = [
  "PASS",
  "FAIL",
  "NEEDS_REVIEW",
  "ABSTAIN",
] as const;

export const SEMANTIC_JUDGE_UNCERTAINTY_REASONS = [
  "INSUFFICIENT_CONTEXT",
  "AMBIGUOUS_REQUIREMENT",
  "CONFLICTING_EVIDENCE",
  "ANCHOR_CONTEXT_UNAVAILABLE",
  "INPUT_TOO_COMPLEX",
  "MODEL_LIMITATION",
  "NONE",
] as const;

export const ASSESSMENT_DESIGN_CRITERIA = [
  "MATERIAL_RELEVANCE",
  "MATERIAL_NECESSITY",
  "MATERIAL_SUFFICIENCY",
  "MATERIAL_REDUNDANCY",
  "QUESTION_ROLE_LEVEL_FIT",
  "QUESTION_DURATION_LOAD_FIT",
  "QUESTION_MATERIAL_SOLVABILITY",
  "ARTIFACT_REMOVAL_IMPACT",
] as const;

export const CANDIDATE_INTEGRITY_CRITERIA = [
  "DIRECT_ANSWER_LEAKAGE",
  "PARAPHRASED_ANSWER_LEAKAGE",
  "FILENAME_METADATA_LEAKAGE",
  "PREVIEW_DOWNLOAD_LEAKAGE",
  "CROSS_ARTIFACT_LEAKAGE",
  "RUBRIC_EXPECTED_FINDING_OVERLAP",
  "EVALUATOR_ONLY_BOUNDARY_LEAKAGE",
  "ROLE_TOPIC_REALISM",
] as const;

export const CANDIDATE_EVIDENCE_SURFACES = [
  "SCENARIO",
  "INSTRUCTIONS",
  "QUESTION",
  "ARTIFACT_TITLE",
  "ARTIFACT_DESCRIPTION",
  "ARTIFACT_METADATA",
  "ARTIFACT_PREVIEW",
  "DOWNLOAD_FILENAME",
  "DOWNLOAD_PAYLOAD",
] as const;

export const INTEGRITY_FINDING_SURFACES = [
  ...CANDIDATE_EVIDENCE_SURFACES,
  "CROSS_ARTIFACT",
  "PACKAGE_LEVEL",
] as const;

export const INTEGRITY_FINDING_CODES = [
  "EXACT_CANDIDATE_VALUE_EXPOSURE",
  "DIRECT_ANSWER_LEAKAGE",
  "PARAPHRASED_ANSWER_LEAKAGE",
  "FILENAME_METADATA_LEAKAGE",
  "PREVIEW_DOWNLOAD_LEAKAGE",
  "CROSS_ARTIFACT_LEAKAGE",
  "RUBRIC_EXPECTED_FINDING_OVERLAP",
  "EVALUATOR_ONLY_BOUNDARY_LEAKAGE",
  "ROLE_TOPIC_REALISM",
] as const;

export const SEMANTIC_JUDGE_OPERATIONAL_STATUSES = [
  "SUCCEEDED",
  "REFUSED",
  "TIMEOUT",
  "RATE_LIMITED",
  "PROVIDER_ERROR",
  "INVALID_STRUCTURED_OUTPUT",
  "INVALID_EVIDENCE_REFERENCE",
  "INPUT_TOO_LARGE",
  "UNSUPPORTED_MODEL_CAPABILITY",
  "CONFIGURATION_ERROR",
] as const;

const nonEmptyString = z.string().trim().min(1);
const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/);
const sourceIdentityReferencesSchema = z.array(nonEmptyString);

export const candidateEvidenceSchema = z
  .object({
    sourceReference: nonEmptyString,
    surface: z.enum(CANDIDATE_EVIDENCE_SURFACES),
    excerpt: nonEmptyString,
  })
  .strict();

const designQuestionContextSchema = z
  .object({
    questionReference: nonEmptyString,
    intent: nonEmptyString.nullable(),
    expectedResponseParts: z.array(nonEmptyString),
    capabilityReferences: z.array(nonEmptyString),
    artifactReferences: z.array(nonEmptyString),
    evidenceReferences: z.array(nonEmptyString),
    sourceReferences: z.array(nonEmptyString).min(1),
  })
  .strict();

const designArtifactRequirementSchema = z
  .object({
    artifactReference: nonEmptyString,
    expectedUse: nonEmptyString.nullable(),
    relatedQuestionReferences: z.array(nonEmptyString),
    visibleFieldReferences: z.array(nonEmptyString),
    sourceReferences: z.array(nonEmptyString).min(1),
  })
  .strict();

export const assessmentDesignTrustedContextSchema = z
  .object({
    contextVersion: z.literal("assessment-design-trusted-context-v1"),
    roleFamily: nonEmptyString.nullable(),
    seniority: nonEmptyString.nullable(),
    jobTitle: nonEmptyString.nullable(),
    effectiveDurationMinutes: z.number().int().positive().nullable(),
    targetCapabilityReferences: z.array(nonEmptyString),
    questions: z.array(designQuestionContextSchema),
    artifactRequirements: z.array(designArtifactRequirementSchema),
    assessmentPlanIdentityHash: nonEmptyString.nullable(),
    packageIdentity: z
      .object({
        caseHash: nonEmptyString.nullable(),
        candidatePackHash: nonEmptyString.nullable(),
        evaluatorContractVersion: nonEmptyString.nullable(),
      })
      .strict(),
    generationContractIdentity: z
      .object({
        semanticHash: nonEmptyString.nullable(),
        snapshotHash: nonEmptyString.nullable(),
        executionHash: nonEmptyString.nullable(),
      })
      .strict(),
    provenance: z.array(
      z
        .object({
          field: nonEmptyString,
          sourceReference: nonEmptyString,
        })
        .strict()
    ),
  })
  .strict();

export const integrityAnchorSchema = z
  .object({
    anchorId: nonEmptyString,
    kind: z.enum([
      "RUBRIC_CRITERION",
      "EXPECTED_FINDING",
      "EXPECTED_RESPONSE_PART",
      "EXISTING_TEST_ASSERTION",
      "EXISTING_TEST_EXPECTED_OUTPUT",
      "ANSWER_KEY_VALUE",
      "EVALUATOR_EVIDENCE_ANCHOR",
    ]),
    normalizedText: nonEmptyString,
    relatedQuestionReferences: z.array(nonEmptyString),
    relatedArtifactReferences: z.array(nonEmptyString),
    sourceReferences: z.array(nonEmptyString).min(1),
  })
  .strict();

export const candidateIntegrityTrustedContextSchema = z
  .object({
    contextVersion: z.literal("candidate-integrity-trusted-context-v1"),
    anchors: z.array(integrityAnchorSchema),
    packageIdentity: z
      .object({
        caseHash: nonEmptyString.nullable(),
        candidatePackHash: nonEmptyString.nullable(),
        evaluatorContractVersion: nonEmptyString.nullable(),
      })
      .strict(),
    generationContractIdentity: z
      .object({
        semanticHash: nonEmptyString.nullable(),
        snapshotHash: nonEmptyString.nullable(),
        executionHash: nonEmptyString.nullable(),
      })
      .strict(),
    provenance: z.array(
      z
        .object({
          anchorId: nonEmptyString,
          sourceReference: nonEmptyString,
        })
        .strict()
    ),
  })
  .strict();

export const assessmentDesignJudgeInputSchema = z
  .object({
    inputSchemaVersion: z.literal(SEMANTIC_JUDGE_INPUT_SCHEMA_VERSION),
    lane: z.literal("assessment_design"),
    candidateExposureBundle: candidateExposureBundleSchema,
    trustedContext: assessmentDesignTrustedContextSchema,
    trustedContextHash: sha256Schema,
    judgeInputHash: sha256Schema,
    inputByteLength: z.number().int().nonnegative(),
    contextCoverage: z.enum(["NOT_AVAILABLE", "PARTIAL", "COMPLETE"]),
    sourceIdentityReferences: sourceIdentityReferencesSchema,
  })
  .strict()
  .superRefine(validateDerivedJudgeInputMetadata);

export const candidateIntegrityJudgeInputSchema = z
  .object({
    inputSchemaVersion: z.literal(SEMANTIC_JUDGE_INPUT_SCHEMA_VERSION),
    lane: z.literal("candidate_integrity"),
    candidateExposureBundle: candidateExposureBundleSchema,
    trustedContext: candidateIntegrityTrustedContextSchema,
    trustedContextHash: sha256Schema,
    judgeInputHash: sha256Schema,
    inputByteLength: z.number().int().nonnegative(),
    contextCoverage: z.enum(["NONE", "PARTIAL", "COMPLETE"]),
    sourceIdentityReferences: sourceIdentityReferencesSchema,
  })
  .strict()
  .superRefine(validateDerivedJudgeInputMetadata);

export const semanticJudgeEvaluationEnvelopeSchema = z.discriminatedUnion(
  "lane",
  [assessmentDesignJudgeInputSchema, candidateIntegrityJudgeInputSchema]
);

const designCriterionResultSchema = z
  .object({
    criterion: z.enum(ASSESSMENT_DESIGN_CRITERIA),
    verdict: z.enum(SEMANTIC_JUDGE_CRITERION_VERDICTS),
    candidateEvidence: z.array(candidateEvidenceSchema),
    rationaleSummary: nonEmptyString,
  })
  .strict();

const artifactAssessmentSchema = z
  .object({
    artifactReference: nonEmptyString,
    classification: z.enum([
      "ESSENTIAL",
      "SUPPORTING",
      "REDUNDANT",
      "UNCERTAIN",
    ]),
    relatedQuestionReferences: z.array(nonEmptyString),
    removalImpact: z.enum([
      "BLOCKS_SOLVABILITY",
      "WEAKENS_SOLVABILITY",
      "NO_MATERIAL_EFFECT",
      "UNCERTAIN",
    ]),
    candidateEvidence: z.array(candidateEvidenceSchema),
    rationaleSummary: nonEmptyString,
  })
  .strict();

const questionAssessmentSchema = z
  .object({
    questionReference: nonEmptyString,
    solvability: z.enum([
      "SOLVABLE",
      "UNDER_SUPPORTED",
      "OVER_GUIDED",
      "UNCERTAIN",
    ]),
    roleLevelFit: z.enum(["FIT", "TOO_EASY", "TOO_HARD", "UNCERTAIN"]),
    workloadFit: z.enum(["FIT", "TOO_LIGHT", "TOO_HEAVY", "UNCERTAIN"]),
    supportingArtifactReferences: z.array(nonEmptyString),
    candidateEvidence: z.array(candidateEvidenceSchema),
    rationaleSummary: nonEmptyString,
  })
  .strict();

export const assessmentDesignJudgeReportSchema = z
  .object({
    outputSchemaVersion: z.literal(ASSESSMENT_DESIGN_JUDGE_OUTPUT_VERSION),
    lane: z.literal("assessment_design"),
    criteria: z.array(designCriterionResultSchema),
    artifactAssessments: z.array(artifactAssessmentSchema),
    questionAssessments: z.array(questionAssessmentSchema),
    overallDecision: z.enum(SEMANTIC_JUDGE_OVERALL_DECISIONS),
    uncertaintyReason: z.enum(SEMANTIC_JUDGE_UNCERTAINTY_REASONS),
    rationaleSummary: nonEmptyString,
  })
  .strict();

const integrityCriterionResultSchema = z
  .object({
    criterion: z.enum(CANDIDATE_INTEGRITY_CRITERIA),
    verdict: z.enum(SEMANTIC_JUDGE_CRITERION_VERDICTS),
    candidateEvidence: z.array(candidateEvidenceSchema),
    trustedAnchorReferences: z.array(nonEmptyString),
    rationaleSummary: nonEmptyString,
  })
  .strict();

export const integrityFindingSchema = z
  .object({
    findingCode: z.enum(INTEGRITY_FINDING_CODES),
    severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
    surface: z.enum(INTEGRITY_FINDING_SURFACES),
    artifactReferences: z.array(nonEmptyString),
    questionReferences: z.array(nonEmptyString),
    candidateEvidence: z.array(candidateEvidenceSchema).min(1),
    trustedAnchorReferences: z.array(nonEmptyString),
    matchType: z.enum([
      "DIRECT",
      "PARAPHRASED",
      "COMBINED",
      "METADATA",
      "BOUNDARY",
      "REALISM",
    ]),
    rationaleSummary: nonEmptyString,
  })
  .strict();

export const candidateIntegrityJudgeReportSchema = z
  .object({
    outputSchemaVersion: z.literal(CANDIDATE_INTEGRITY_JUDGE_OUTPUT_VERSION),
    lane: z.literal("candidate_integrity"),
    criteria: z.array(integrityCriterionResultSchema),
    findings: z.array(integrityFindingSchema),
    overallDecision: z.enum(SEMANTIC_JUDGE_OVERALL_DECISIONS),
    uncertaintyReason: z.enum(SEMANTIC_JUDGE_UNCERTAINTY_REASONS),
    rationaleSummary: nonEmptyString,
  })
  .strict();

export const ASSESSMENT_DESIGN_JUDGE_OUTPUT_JSON_SCHEMA =
  toProviderJsonSchema(assessmentDesignJudgeReportSchema);
export const CANDIDATE_INTEGRITY_JUDGE_OUTPUT_JSON_SCHEMA =
  toProviderJsonSchema(candidateIntegrityJudgeReportSchema);

export type AssessmentDesignJudgeInput = z.infer<
  typeof assessmentDesignJudgeInputSchema
>;
export type CandidateIntegrityJudgeInput = z.infer<
  typeof candidateIntegrityJudgeInputSchema
>;
export type SemanticJudgeEvaluationEnvelope =
  | AssessmentDesignJudgeInput
  | CandidateIntegrityJudgeInput;
export type AssessmentDesignJudgeReport = z.infer<
  typeof assessmentDesignJudgeReportSchema
>;
export type CandidateIntegrityJudgeReport = z.infer<
  typeof candidateIntegrityJudgeReportSchema
>;
export type SemanticJudgeReport =
  | AssessmentDesignJudgeReport
  | CandidateIntegrityJudgeReport;
export type SemanticJudgeLane = (typeof SEMANTIC_JUDGE_LANES)[number];
export type SemanticJudgeOperationalStatus =
  (typeof SEMANTIC_JUDGE_OPERATIONAL_STATUSES)[number];
export type RuntimeCandidateExposureBundle = z.infer<
  typeof candidateExposureBundleSchema
>;

export type SemanticJudgeTrustedSource = Readonly<{
  publicPack?: ScenarioWorkPackV1 | null;
  evaluatorPack?: ScenarioWorkPackEvaluationV1 | null;
  roleFamily?: string | null;
  seniority?: string | null;
  jobTitle?: string | null;
  effectiveDurationMinutes?: number | null;
  targetCapabilityReferences?: readonly string[] | null;
  assessmentPlanIdentityHash?: string | null;
  generationContractIdentity?: Readonly<{
    semanticHash?: string | null;
    snapshotHash?: string | null;
    executionHash?: string | null;
  }> | null;
  sourceIdentityReferences: readonly string[];
  generatorIdentity?: Readonly<{
    provider: string;
    model: string;
  }> | null;
}>;

export class SemanticJudgeReportValidationError extends Error {
  readonly status = "INVALID_EVIDENCE_REFERENCE" as const;
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Semantic judge report failed evidence validation: ${issues.join("; ")}`);
    this.name = "SemanticJudgeReportValidationError";
    this.issues = Object.freeze([...issues]);
  }
}

export class SemanticJudgeStructuredOutputError extends Error {
  readonly status = "INVALID_STRUCTURED_OUTPUT" as const;
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Semantic judge output failed strict schema validation: ${issues.join("; ")}`);
    this.name = "SemanticJudgeStructuredOutputError";
    this.issues = Object.freeze([...issues]);
  }
}

export function buildAssessmentDesignJudgeInput(
  candidateExposureBundle: RuntimeCandidateExposureBundle,
  source: SemanticJudgeTrustedSource
): AssessmentDesignJudgeInput {
  const trustedContext = buildAssessmentDesignTrustedContext(source);
  const sourceIdentityReferences = stableStrings(
    source.sourceIdentityReferences
  );
  const contextCoverage = designCoverage(trustedContext);
  return finalizeJudgeInput(
    {
      inputSchemaVersion: SEMANTIC_JUDGE_INPUT_SCHEMA_VERSION,
      lane: "assessment_design",
      candidateExposureBundle,
      trustedContext,
      contextCoverage,
      sourceIdentityReferences,
    },
    assessmentDesignJudgeInputSchema
  );
}

export function buildCandidateIntegrityJudgeInput(
  candidateExposureBundle: RuntimeCandidateExposureBundle,
  source: SemanticJudgeTrustedSource
): CandidateIntegrityJudgeInput {
  const trustedContext = buildCandidateIntegrityTrustedContext(source);
  const sourceIdentityReferences = stableStrings(
    source.sourceIdentityReferences
  );
  const contextCoverage = integrityCoverage(trustedContext);
  return finalizeJudgeInput(
    {
      inputSchemaVersion: SEMANTIC_JUDGE_INPUT_SCHEMA_VERSION,
      lane: "candidate_integrity",
      candidateExposureBundle,
      trustedContext,
      contextCoverage,
      sourceIdentityReferences,
    },
    candidateIntegrityJudgeInputSchema
  );
}

export function validateAssessmentDesignJudgeReport(
  value: unknown,
  input: AssessmentDesignJudgeInput
): AssessmentDesignJudgeReport {
  const parsed = assessmentDesignJudgeReportSchema.safeParse(value);
  if (!parsed.success) {
    throw new SemanticJudgeStructuredOutputError(
      parsed.error.issues.map(
        (issue) => `schema:${issue.path.join(".")}:${issue.message}`
      )
    );
  }
  const issues = validateCriteriaCoverage(
    parsed.data.criteria.map((item) => item.criterion),
    ASSESSMENT_DESIGN_CRITERIA
  );
  issues.push(
    ...validateExactReferenceCoverage(
      parsed.data.artifactAssessments.map((item) => item.artifactReference),
      input.candidateExposureBundle.references.artifactReferences.map(
        (item) => item.artifactId
      ),
      "artifact"
    ),
    ...validateExactReferenceCoverage(
      parsed.data.questionAssessments.map((item) => item.questionReference),
      input.candidateExposureBundle.references.questionReferences.map(
        (item) => item.questionId
      ),
      "question"
    )
  );
  const artifactReferences = bundleArtifactReferenceSet(
    input.candidateExposureBundle
  );
  const questionReferences = bundleQuestionReferenceSet(
    input.candidateExposureBundle
  );
  const evidenceIndex = buildCandidateExposureIndex(
    input.candidateExposureBundle
  );
  for (const criterion of parsed.data.criteria) {
    validateCandidateEvidence(
      criterion.candidateEvidence,
      evidenceIndex,
      issues
    );
  }
  for (const assessment of parsed.data.artifactAssessments) {
    validateReferences(
      assessment.relatedQuestionReferences,
      questionReferences,
      "question",
      issues
    );
    validateCandidateEvidence(
      assessment.candidateEvidence,
      evidenceIndex,
      issues
    );
  }
  for (const assessment of parsed.data.questionAssessments) {
    validateReferences(
      assessment.supportingArtifactReferences,
      artifactReferences,
      "artifact",
      issues
    );
    validateCandidateEvidence(
      assessment.candidateEvidence,
      evidenceIndex,
      issues
    );
  }
  if (issues.length) throw new SemanticJudgeReportValidationError(issues);
  return deepFreeze(parsed.data);
}

export function validateCandidateIntegrityJudgeReport(
  value: unknown,
  input: CandidateIntegrityJudgeInput
): CandidateIntegrityJudgeReport {
  const parsed = candidateIntegrityJudgeReportSchema.safeParse(value);
  if (!parsed.success) {
    throw new SemanticJudgeStructuredOutputError(
      parsed.error.issues.map(
        (issue) => `schema:${issue.path.join(".")}:${issue.message}`
      )
    );
  }
  const issues = validateCriteriaCoverage(
    parsed.data.criteria.map((item) => item.criterion),
    CANDIDATE_INTEGRITY_CRITERIA
  );
  const artifactReferences = bundleArtifactReferenceSet(
    input.candidateExposureBundle
  );
  const questionReferences = bundleQuestionReferenceSet(
    input.candidateExposureBundle
  );
  const anchorReferences = new Set(
    input.trustedContext.anchors.map((anchor) => anchor.anchorId)
  );
  const evidenceIndex = buildCandidateExposureIndex(
    input.candidateExposureBundle
  );
  for (const criterion of parsed.data.criteria) {
    validateReferences(
      criterion.trustedAnchorReferences,
      anchorReferences,
      "anchor",
      issues
    );
    validateCandidateEvidence(
      criterion.candidateEvidence,
      evidenceIndex,
      issues
    );
  }
  for (const finding of parsed.data.findings) {
    validateReferences(
      finding.artifactReferences,
      artifactReferences,
      "artifact",
      issues
    );
    validateReferences(
      finding.questionReferences,
      questionReferences,
      "question",
      issues
    );
    validateReferences(
      finding.trustedAnchorReferences,
      anchorReferences,
      "anchor",
      issues
    );
    validateCandidateEvidence(
      finding.candidateEvidence,
      evidenceIndex,
      issues
    );
    validateFindingSurface(finding, issues);
    if (
      finding.surface === "CROSS_ARTIFACT" &&
      new Set(finding.artifactReferences).size < 2
    ) {
      issues.push("cross-artifact finding requires two distinct artifacts");
    }
  }
  if (issues.length) throw new SemanticJudgeReportValidationError(issues);
  return deepFreeze(parsed.data);
}

export function canonicalSemanticJudgeJson(value: unknown) {
  return canonicalJson(value);
}

export function hashSemanticJudgeValue(value: unknown) {
  return sha256(canonicalJson(value));
}

export function deepFreezeSemanticJudgeValue<Value>(value: Value): Value {
  return deepFreeze(value);
}

function buildAssessmentDesignTrustedContext(
  source: SemanticJudgeTrustedSource
) {
  const publicPack = source.publicPack ?? null;
  const evaluatorPack = source.evaluatorPack ?? null;
  const rubricByQuestion = new Map(
    (evaluatorPack?.answerSectionRubric ?? []).map((rubric) => [
      rubric.answerSectionId,
      rubric,
    ])
  );
  const questions = (publicPack?.answerSections ?? []).map((question) => {
    const rubric = rubricByQuestion.get(question.id);
    return {
      questionReference: question.id,
      intent: question.title || null,
      expectedResponseParts: stableStrings(question.expectedResponseParts),
      capabilityReferences: stableStrings(
        rubric?.measuredCapabilityIds ?? []
      ),
      artifactReferences: stableStrings(question.relevantArtifactIds),
      evidenceReferences: stableStrings(
        (rubric?.criteria ?? []).flatMap((criterion) =>
          criterion.evidenceRefs.map(
            (reference) =>
              `${reference.artifactId}#${reference.fieldId}`
          )
        )
      ),
      sourceReferences: [
        `scenario-work-pack:${publicPack?.packHash ?? "NOT_AVAILABLE"}:answerSections:${question.id}`,
        ...(rubric
          ? [
              `scenario-work-pack-evaluation:${evaluatorPack?.candidatePackHash}:answerSectionRubric:${question.id}`,
            ]
          : []),
      ],
    };
  });
  const artifactRequirements = (
    evaluatorPack?.artifactEvidenceMap ?? []
  ).map((requirement) => ({
    artifactReference: requirement.artifactId,
    expectedUse: requirement.expectedUse || null,
    relatedQuestionReferences: stableStrings(
      requirement.answerSectionIds
    ),
    visibleFieldReferences: stableStrings(requirement.visibleFieldIds),
    sourceReferences: [
      `scenario-work-pack-evaluation:${evaluatorPack?.candidatePackHash}:artifactEvidenceMap:${requirement.artifactId}`,
    ],
  }));
  const generationContractIdentity = normalizedGenerationIdentity(source);
  const context = {
    contextVersion: "assessment-design-trusted-context-v1" as const,
    roleFamily: cleanNullable(source.roleFamily),
    seniority: cleanNullable(source.seniority),
    jobTitle: cleanNullable(source.jobTitle),
    effectiveDurationMinutes:
      positiveInteger(source.effectiveDurationMinutes) ??
      positiveInteger(publicPack?.durationMinutes),
    targetCapabilityReferences: stableStrings(
      source.targetCapabilityReferences ??
        publicPack?.roleCapabilityProfile.capabilityIds ??
        []
    ),
    questions,
    artifactRequirements,
    assessmentPlanIdentityHash: cleanNullable(
      source.assessmentPlanIdentityHash
    ),
    packageIdentity: {
      caseHash: cleanNullable(publicPack?.caseHash),
      candidatePackHash: cleanNullable(
        evaluatorPack?.candidatePackHash ?? publicPack?.packHash
      ),
      evaluatorContractVersion: cleanNullable(
        evaluatorPack?.evaluatorContractVersion
      ),
    },
    generationContractIdentity,
    provenance: [
      ...[
        ["roleFamily", source.roleFamily],
        ["seniority", source.seniority],
        ["jobTitle", source.jobTitle],
        ["effectiveDurationMinutes", source.effectiveDurationMinutes],
        ["assessmentPlanIdentityHash", source.assessmentPlanIdentityHash],
      ]
        .filter(([, value]) => value !== null && value !== undefined)
        .map(([field]) => ({
          field: String(field),
          sourceReference: `package-bound-source:${String(field)}`,
        })),
      ...(publicPack
        ? [
            {
              field: "publicPack",
              sourceReference: `scenario-work-pack:${publicPack.packHash}`,
            },
          ]
        : []),
      ...(evaluatorPack
        ? [
            {
              field: "evaluatorPack",
              sourceReference: `scenario-work-pack-evaluation:${evaluatorPack.candidatePackHash}`,
            },
          ]
        : []),
    ],
  };
  return assessmentDesignTrustedContextSchema.parse(context);
}

function buildCandidateIntegrityTrustedContext(
  source: SemanticJudgeTrustedSource
) {
  const publicPack = source.publicPack ?? null;
  const evaluatorPack = source.evaluatorPack ?? null;
  const anchors: z.infer<typeof integrityAnchorSchema>[] = [];
  for (const finding of evaluatorPack?.expectedFindings ?? []) {
    anchors.push({
      anchorId: `expected-finding:${finding.id}`,
      kind: "EXPECTED_FINDING",
      normalizedText: normalizeAnchorText(finding.description),
      relatedQuestionReferences: stableStrings(
        finding.requiredEvidenceRefs.flatMap((reference) =>
          (evaluatorPack?.artifactEvidenceMap ?? [])
            .filter((entry) => entry.artifactId === reference.artifactId)
            .flatMap((entry) => entry.answerSectionIds)
        )
      ),
      relatedArtifactReferences: stableStrings(
        finding.requiredEvidenceRefs.map((reference) => reference.artifactId)
      ),
      sourceReferences: [
        `scenario-work-pack-evaluation:${evaluatorPack?.candidatePackHash}:expectedFindings:${finding.id}`,
      ],
    });
  }
  for (const rubric of evaluatorPack?.answerSectionRubric ?? []) {
    for (const criterion of rubric.criteria) {
      anchors.push({
        anchorId: `rubric-criterion:${rubric.answerSectionId}:${criterion.id}`,
        kind: "RUBRIC_CRITERION",
        normalizedText: normalizeAnchorText(
          [
            criterion.strongSignal,
            criterion.weakSignal,
            criterion.disqualifyingError,
          ].join("\n")
        ),
        relatedQuestionReferences: [rubric.answerSectionId],
        relatedArtifactReferences: stableStrings(
          criterion.evidenceRefs.map((reference) => reference.artifactId)
        ),
        sourceReferences: [
          `scenario-work-pack-evaluation:${evaluatorPack?.candidatePackHash}:answerSectionRubric:${rubric.answerSectionId}:${criterion.id}`,
        ],
      });
    }
  }
  for (const question of publicPack?.answerSections ?? []) {
    for (const [index, part] of question.expectedResponseParts.entries()) {
      anchors.push({
        anchorId: `expected-response-part:${question.id}:${index + 1}`,
        kind: "EXPECTED_RESPONSE_PART",
        normalizedText: normalizeAnchorText(part),
        relatedQuestionReferences: [question.id],
        relatedArtifactReferences: stableStrings(
          question.relevantArtifactIds
        ),
        sourceReferences: [
          `scenario-work-pack:${publicPack?.packHash}:answerSections:${question.id}:expectedResponseParts:${index}`,
        ],
      });
    }
  }
  for (const artifact of evaluatorPack?.evaluatorArtifacts ?? []) {
    if (artifact.type !== "existing_test_case") continue;
    const content = asRecord(artifact.content);
    const tests = Array.isArray(content?.existingTestCases)
      ? content.existingTestCases.map(asRecord).filter(isPresent)
      : [];
    for (const [index, test] of tests.entries()) {
      const testId = cleanNullable(test.testId) ?? String(index + 1);
      const assertion = cleanNullable(test.assertion);
      const expected = cleanNullable(test.expected);
      if (assertion) {
        anchors.push({
          anchorId: `existing-test-assertion:${artifact.id}:${testId}`,
          kind: "EXISTING_TEST_ASSERTION",
          normalizedText: normalizeAnchorText(assertion),
          relatedQuestionReferences: [],
          relatedArtifactReferences: [artifact.id],
          sourceReferences: [
            `scenario-work-pack-evaluation:${evaluatorPack?.candidatePackHash}:evaluatorArtifacts:${artifact.id}:${testId}:assertion`,
          ],
        });
      }
      if (expected) {
        anchors.push({
          anchorId: `existing-test-expected:${artifact.id}:${testId}`,
          kind: "EXISTING_TEST_EXPECTED_OUTPUT",
          normalizedText: normalizeAnchorText(expected),
          relatedQuestionReferences: [],
          relatedArtifactReferences: [artifact.id],
          sourceReferences: [
            `scenario-work-pack-evaluation:${evaluatorPack?.candidatePackHash}:evaluatorArtifacts:${artifact.id}:${testId}:expected`,
          ],
        });
      }
    }
  }
  const uniqueAnchors = Array.from(
    new Map(anchors.map((anchor) => [anchor.anchorId, anchor])).values()
  );
  const context = {
    contextVersion: "candidate-integrity-trusted-context-v1" as const,
    anchors: uniqueAnchors,
    packageIdentity: {
      caseHash: cleanNullable(publicPack?.caseHash),
      candidatePackHash: cleanNullable(
        evaluatorPack?.candidatePackHash ?? publicPack?.packHash
      ),
      evaluatorContractVersion: cleanNullable(
        evaluatorPack?.evaluatorContractVersion
      ),
    },
    generationContractIdentity: normalizedGenerationIdentity(source),
    provenance: uniqueAnchors.map((anchor) => ({
      anchorId: anchor.anchorId,
      sourceReference: anchor.sourceReferences[0],
    })),
  };
  return candidateIntegrityTrustedContextSchema.parse(context);
}

function finalizeJudgeInput<
  Schema extends z.ZodTypeAny,
  Core extends Record<string, unknown>,
>(core: Core, schema: Schema): z.infer<Schema> {
  const trustedContextHash = hashSemanticJudgeValue(core.trustedContext);
  const semanticBytes = canonicalJson(core);
  const judgeInputHash = sha256(semanticBytes);
  const envelopeWithoutLength = {
    ...core,
    trustedContextHash,
    judgeInputHash,
  };
  const parsed = schema.parse({
    ...envelopeWithoutLength,
    inputByteLength: Buffer.byteLength(
      canonicalJson(envelopeWithoutLength),
      "utf8"
    ),
  });
  return deepFreeze(parsed);
}

function validateDerivedJudgeInputMetadata(
  input: {
    trustedContext: unknown;
    trustedContextHash: string;
    judgeInputHash: string;
    inputByteLength: number;
    [key: string]: unknown;
  },
  context: z.RefinementCtx
) {
  const {
    trustedContextHash,
    judgeInputHash,
    inputByteLength,
    ...core
  } = input;
  const expectedTrustedContextHash = hashSemanticJudgeValue(
    input.trustedContext
  );
  const expectedJudgeInputHash = hashSemanticJudgeValue(core);
  const expectedInputByteLength = Buffer.byteLength(
    canonicalJson({
      ...core,
      trustedContextHash,
      judgeInputHash,
    }),
    "utf8"
  );
  if (trustedContextHash !== expectedTrustedContextHash) {
    context.addIssue({
      code: "custom",
      path: ["trustedContextHash"],
      message: "Trusted context hash is inconsistent.",
    });
  }
  if (judgeInputHash !== expectedJudgeInputHash) {
    context.addIssue({
      code: "custom",
      path: ["judgeInputHash"],
      message: "Judge input hash is inconsistent.",
    });
  }
  if (inputByteLength !== expectedInputByteLength) {
    context.addIssue({
      code: "custom",
      path: ["inputByteLength"],
      message: "Judge input byte length is inconsistent.",
    });
  }
}

function designCoverage(
  context: z.infer<typeof assessmentDesignTrustedContextSchema>
): "NOT_AVAILABLE" | "PARTIAL" | "COMPLETE" {
  const hasAny =
    Boolean(context.roleFamily || context.seniority || context.jobTitle) ||
    context.questions.length > 0 ||
    context.artifactRequirements.length > 0;
  if (!hasAny) return "NOT_AVAILABLE";
  const complete =
    Boolean(
      context.roleFamily &&
        context.seniority &&
        context.jobTitle &&
        context.effectiveDurationMinutes &&
        context.packageIdentity.candidatePackHash
    ) &&
    context.targetCapabilityReferences.length > 0 &&
    context.questions.length > 0 &&
    context.artifactRequirements.length > 0;
  return complete ? "COMPLETE" : "PARTIAL";
}

function integrityCoverage(
  context: z.infer<typeof candidateIntegrityTrustedContextSchema>
): "NONE" | "PARTIAL" | "COMPLETE" {
  if (context.anchors.length === 0) return "NONE";
  return context.packageIdentity.evaluatorContractVersion &&
    context.packageIdentity.candidatePackHash
    ? "COMPLETE"
    : "PARTIAL";
}

type ExposureIndexEntry = Readonly<{
  sourceReference: string;
  surface: (typeof CANDIDATE_EVIDENCE_SURFACES)[number];
  text: string;
  artifactReference?: string;
  questionReference?: string;
}>;

export function buildCandidateExposureIndex(
  bundle: RuntimeCandidateExposureBundle
): readonly ExposureIndexEntry[] {
  const entries: ExposureIndexEntry[] = [
    {
      sourceReference: "scenario",
      surface: "SCENARIO",
      text: canonicalJson(bundle.exposure.scenario),
    },
    {
      sourceReference: "instructions",
      surface: "INSTRUCTIONS",
      text: canonicalJson(bundle.exposure.instructions),
    },
  ];
  for (const reference of bundle.references.questionReferences) {
    const question = findObjectByReference(
      bundle.exposure.questions,
      reference.questionId
    );
    if (!question) continue;
    const questionText =
      cleanNullable(question.prompt) ??
      cleanNullable(question.question) ??
      canonicalJson(question);
    entries.push({
      sourceReference: reference.questionId,
      questionReference: reference.questionId,
      surface: "QUESTION",
      text: questionText,
    });
  }
  for (const artifact of bundle.exposure.artifacts) {
    const artifactReference = artifact.reference.artifactId;
    const display = asRecord(artifact.display);
    entries.push(
      {
        sourceReference: artifactReference,
        artifactReference,
        surface: "ARTIFACT_TITLE",
        text: cleanNullable(display?.title) ?? "",
      },
      {
        sourceReference: artifactReference,
        artifactReference,
        surface: "ARTIFACT_DESCRIPTION",
        text: cleanNullable(display?.description) ?? "",
      },
      {
        sourceReference: artifactReference,
        artifactReference,
        surface: "ARTIFACT_METADATA",
        text: canonicalJson(display?.metadata ?? null),
      },
      {
        sourceReference: artifactReference,
        artifactReference,
        surface: "ARTIFACT_PREVIEW",
        text: canonicalJson(artifact.preview),
      }
    );
    if (artifact.download.availability === "available") {
      entries.push(
        {
          sourceReference: artifactReference,
          artifactReference,
          surface: "DOWNLOAD_FILENAME",
          text: artifact.download.fileName,
        },
        {
          sourceReference: artifactReference,
          artifactReference,
          surface: "DOWNLOAD_PAYLOAD",
          text: artifact.download.payload,
        }
      );
    }
  }
  return deepFreeze(entries.filter((entry) => entry.text.length > 0));
}

function validateCandidateEvidence(
  evidenceItems: readonly z.infer<typeof candidateEvidenceSchema>[],
  index: readonly ExposureIndexEntry[],
  issues: string[]
) {
  for (const evidence of evidenceItems) {
    const entry = index.find(
      (candidate) =>
        candidate.sourceReference === evidence.sourceReference &&
        candidate.surface === evidence.surface
    );
    if (!entry) {
      issues.push(
        `unknown evidence surface ${evidence.sourceReference}:${evidence.surface}`
      );
      continue;
    }
    if (!entry.text.includes(evidence.excerpt)) {
      issues.push(
        `evidence excerpt is not an exact substring at ${evidence.sourceReference}:${evidence.surface}`
      );
    }
  }
}

function validateFindingSurface(
  finding: z.infer<typeof integrityFindingSchema>,
  issues: string[]
) {
  if (
    CANDIDATE_EVIDENCE_SURFACES.includes(
      finding.surface as (typeof CANDIDATE_EVIDENCE_SURFACES)[number]
    ) &&
    finding.candidateEvidence.some(
      (evidence) => evidence.surface !== finding.surface
    )
  ) {
    issues.push(`finding surface ${finding.surface} does not match evidence`);
  }
  if (
    finding.surface === "QUESTION" &&
    finding.questionReferences.length === 0
  ) {
    issues.push("question finding requires a question reference");
  }
  if (
    finding.surface.startsWith("ARTIFACT_") ||
    finding.surface.startsWith("DOWNLOAD_")
  ) {
    if (finding.artifactReferences.length === 0) {
      issues.push(`${finding.surface} finding requires an artifact reference`);
    }
  }
}

function validateCriteriaCoverage(
  actual: readonly string[],
  expected: readonly string[]
) {
  return validateExactReferenceCoverage(actual, expected, "criterion");
}

function validateExactReferenceCoverage(
  actual: readonly string[],
  expected: readonly string[],
  label: string
) {
  const issues: string[] = [];
  const counts = new Map<string, number>();
  for (const value of actual) counts.set(value, (counts.get(value) ?? 0) + 1);
  for (const value of expected) {
    const count = counts.get(value) ?? 0;
    if (count === 0) issues.push(`missing ${label} ${value}`);
    if (count > 1) issues.push(`duplicate ${label} ${value}`);
  }
  for (const value of actual) {
    if (!expected.includes(value)) issues.push(`unknown ${label} ${value}`);
  }
  return issues;
}

function validateReferences(
  values: readonly string[],
  allowed: ReadonlySet<string>,
  label: string,
  issues: string[]
) {
  for (const value of values) {
    if (!allowed.has(value)) issues.push(`unknown ${label} reference ${value}`);
  }
}

function bundleArtifactReferenceSet(bundle: RuntimeCandidateExposureBundle) {
  return new Set(
    bundle.references.artifactReferences.map((item) => item.artifactId)
  );
}

function bundleQuestionReferenceSet(bundle: RuntimeCandidateExposureBundle) {
  return new Set(
    bundle.references.questionReferences.map((item) => item.questionId)
  );
}

function normalizedGenerationIdentity(source: SemanticJudgeTrustedSource) {
  const fallback = source.generationContractIdentity ?? {};
  return {
    semanticHash: cleanNullable(fallback.semanticHash),
    snapshotHash: cleanNullable(fallback.snapshotHash),
    executionHash: cleanNullable(fallback.executionHash),
  };
}

function normalizeAnchorText(value: string) {
  return value.normalize("NFC").replace(/\s+/gu, " ").trim();
}

function positiveInteger(value: unknown) {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
    ? value
    : null;
}

function cleanNullable(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function stableStrings(values: readonly string[]) {
  return Array.from(
    new Set(values.map((value) => value.trim()).filter(Boolean))
  ).sort();
}

function findObjectByReference(
  value: unknown,
  reference: string
): Record<string, unknown> | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findObjectByReference(item, reference);
      if (found) return found;
    }
    return null;
  }
  const record = asRecord(value);
  if (!record) return null;
  if (record.questionId === reference || record.id === reference) return record;
  for (const child of Object.values(record)) {
    const found = findObjectByReference(child, reference);
    if (found) return found;
  }
  return null;
}

function toProviderJsonSchema(schema: z.ZodTypeAny) {
  const jsonSchema = z.toJSONSchema(schema, {
    target: "draft-7",
    unrepresentable: "throw",
  }) as Record<string, unknown>;
  delete jsonSchema.$schema;
  return deepFreeze(jsonSchema);
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .filter((key) => record[key] !== undefined)
    .map(
      (key) =>
        `${JSON.stringify(key)}:${canonicalJson(record[key])}`
    )
    .join(",")}}`;
}

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isPresent<Value>(value: Value | null): value is Value {
  return value !== null;
}

function deepFreeze<Value>(value: Value): Value {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) {
    return value;
  }
  Object.freeze(value);
  for (const child of Object.values(value as Record<string, unknown>)) {
    deepFreeze(child);
  }
  return value;
}
