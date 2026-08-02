import type { EvaluationApproachTaskClass } from "./evaluation-approach-material-contract";
import {
  canonicalizeCandidateArtifactSchemaFillers,
  getCandidateArtifactAllowedNonEmptyPaths,
  resolveCandidateArtifactContentContract,
  validateDeclaredCandidateArtifactSampleData,
} from "./candidate-artifact-content-contract";
import {
  ARTIFACT_CANDIDATE_FIELD_CLASSES,
  getArtifactContract,
  normalizeArtifactContractPolicyText,
  resolveDeclaredArtifactContractFieldClass,
  resolveNormalizedArtifactContract,
  resolveProviderCompatibleArtifactFieldClass,
  useLegacyArtifactPolicyCompatibility,
  type ArtifactCandidateFieldClass,
  type ArtifactContract,
} from "./artifact-contract-registry";

export {
  ARTIFACT_CANDIDATE_FIELD_CLASSES,
};
export type { ArtifactCandidateFieldClass };
export const normalizeArtifactPolicyText =
  normalizeArtifactContractPolicyText;

export const CANDIDATE_ARTIFACT_POLICY_VERSION =
  "candidate-artifact-policy-v2" as const;
export const CANDIDATE_ARTIFACT_SEMANTIC_GATE_VERSION =
  "candidate-artifact-semantic-gate-v1" as const;

/**
 * Internal assessment purpose attached to an AI artifact. The model-provided
 * value is only a claim: callers must resolve/validate it before projection.
 */
export const ARTIFACT_ASSESSMENT_ROLES = [
  "current_state_evidence",
  "raw_failure_evidence",
  "existing_artifact_to_review",
  "source_material_to_transform",
  "supporting_context",
  "evaluator_only",
] as const;

export type ArtifactAssessmentRole =
  (typeof ARTIFACT_ASSESSMENT_ROLES)[number];

export type ArtifactAssessmentTaskClass = EvaluationApproachTaskClass;

export const CANDIDATE_ARTIFACT_POLICY_ISSUE_CODES = [
  "ARTIFACT_ASSESSMENT_ROLE_INVALID",
  "EXISTING_ARTIFACT_REVIEW_CONTRACT_UNSATISFIED",
  "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
  "ARTIFACT_DECLARED_SAMPLE_DATA_MISSING",
  "CANDIDATE_ARTIFACT_PURPOSE_INVALID",
  "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP",
  "CANDIDATE_ARTIFACT_ANSWER_LEAKAGE",
  "CANDIDATE_ARTIFACT_EMPTY_AFTER_PROJECTION",
  "CANDIDATE_QUESTION_EVIDENCE_UNAVAILABLE_AFTER_PROJECTION",
] as const;

export type CandidateArtifactPolicyIssueCode =
  (typeof CANDIDATE_ARTIFACT_POLICY_ISSUE_CODES)[number];

export type CandidateArtifactPolicyIssueClass =
  | "assessment_role"
  | "review_contract"
  | "field_policy"
  | "sample_data_semantics"
  | "purpose"
  | "hidden_overlap"
  | "answer_leakage"
  | "projection"
  | "question_evidence";

/** Safe metadata only. Candidate/hidden text is deliberately never copied. */
export type CandidateArtifactPolicyIssue = {
  code: CandidateArtifactPolicyIssueCode;
  artifactId: string;
  artifactType: string;
  assessmentRole: ArtifactAssessmentRole | null;
  fieldPath?: string;
  questionId?: string;
  issueClass: CandidateArtifactPolicyIssueClass;
  safeMessage: string;
};

export type ArtifactPolicyQuestion = {
  id: string;
  title?: string | null;
  phase?: string | null;
  prompt?: string | null;
  required?: boolean | null;
  referencedArtifactIds?: readonly string[] | null;
  relevantArtifactIds?: readonly string[] | null;
  requiredParts?: readonly string[] | null;
  expectedResponseParts?: readonly string[] | null;
  responseMode?: string | null;
  estimatedMinutes?: number | null;
  rubricCriteria?: readonly {
    evidenceRefs?: readonly {
      artifactId: string;
      fieldId: string;
    }[] | null;
  }[] | null;
};

export type ArtifactPolicyArtifact = {
  id: string;
  type: string;
  subtype?: string | null;
  title?: string | null;
  description?: string | null;
  candidateDescription?: string | null;
  fileName?: string | null;
  languageOrFormat?: string | null;
  mimeType?: string | null;
  assessmentRole?: unknown;
  candidateVisible?: boolean | null;
  downloadable?: boolean | null;
  /** Server-owned presentation tier; provider claims are ignored upstream. */
  evidenceTier?: unknown;
  content: unknown;
  referencedFieldIds?: readonly string[] | null;
};

export type ExistingArtifactReviewContractResult = {
  ok: boolean;
  matchedQuestionIds: string[];
  issues: CandidateArtifactPolicyIssue[];
};

export type EffectiveArtifactAssessmentRoleResolution = {
  role: ArtifactAssessmentRole;
  declaredRole: ArtifactAssessmentRole | null;
  source: "declared_validated" | "legacy_inference" | "safe_fallback";
  existingReviewContractSatisfied: boolean;
  issues: CandidateArtifactPolicyIssue[];
};

export type CandidateArtifactContentProjection = {
  content: unknown | null;
  empty: boolean;
  removedFieldPaths: string[];
  removedFieldIds: string[];
  issues: CandidateArtifactPolicyIssue[];
};

export type CandidateArtifactPolicyIntegrationResolution = {
  contract: ArtifactContract | null;
  source:
    | "canonical_registry"
    | "normalized_provider_compatibility"
    | "unknown_artifact_type";
  legacyCompatibility: boolean;
};

export function resolveCandidateArtifactPolicyIntegration(
  artifactType: unknown
): CandidateArtifactPolicyIntegrationResolution {
  const canonicalContract = getArtifactContract(artifactType);
  if (canonicalContract) {
    return {
      contract: canonicalContract,
      source: "canonical_registry",
      legacyCompatibility:
        useLegacyArtifactPolicyCompatibility(canonicalContract),
    };
  }
  const normalizedContract =
    resolveNormalizedArtifactContract(artifactType);
  if (normalizedContract) {
    return {
      contract: normalizedContract,
      source: "normalized_provider_compatibility",
      legacyCompatibility:
        useLegacyArtifactPolicyCompatibility(normalizedContract),
    };
  }
  return {
    contract: null,
    source: "unknown_artifact_type",
    legacyCompatibility: false,
  };
}

export type CandidateSafeArtifact = {
  id: string;
  type: string;
  subtype: string;
  title: string;
  description: string;
  fileName?: string;
  languageOrFormat: string;
  downloadable: boolean;
  candidateVisible: true;
  evidenceTier?: "core" | "supporting";
  content: unknown;
};

export type CandidateProjectedQuestion = {
  id: string;
  title?: string;
  phase?: string;
  prompt?: string;
  responseMode?: string;
  requiredParts?: string[];
  expectedResponseParts?: string[];
  relevantArtifactIds: string[];
  referencedArtifactIds: string[];
  required: boolean;
  estimatedMinutes?: number;
};

export type CandidateWorkPackProjectionResult = {
  artifacts: CandidateSafeArtifact[];
  questions: CandidateProjectedQuestion[];
  omittedArtifactIds: string[];
  issues: CandidateArtifactPolicyIssue[];
};

export type CandidateArtifactHiddenMaterial = {
  expectedFindings?: readonly string[] | null;
  hiddenAnomalies?: readonly string[] | null;
  businessRuleRationales?: readonly string[] | null;
  strongSignals?: readonly string[] | null;
  weakSignals?: readonly string[] | null;
  evaluatorFailureModes?: readonly string[] | null;
};

export type CandidateVisibleSemanticSurface = {
  fieldPath: string;
  text: string;
  questionId?: string;
};

export const CANDIDATE_ARTIFACT_SEMANTIC_OVERLAP_THRESHOLDS = {
  minimumExactNormalizedCharacters: 20,
  minimumNearDuplicateTokens: 8,
  minimumNearDuplicateTokenContainment: 0.82,
  minimumNearDuplicateTokenJaccard: 0.72,
} as const;

const DEFAULT_ALLOWED_CLASSES: Readonly<
  Record<ArtifactAssessmentRole, ReadonlySet<ArtifactCandidateFieldClass>>
> = {
  current_state_evidence: new Set([
    "raw_evidence",
    "observed_fact",
    "neutral_context",
  ]),
  raw_failure_evidence: new Set([
    "raw_evidence",
    "observed_fact",
    "neutral_context",
  ]),
  existing_artifact_to_review: new Set(ARTIFACT_CANDIDATE_FIELD_CLASSES.filter(
    (fieldClass) => fieldClass !== "evaluator_only"
  )),
  source_material_to_transform: new Set([
    "raw_evidence",
    "observed_fact",
    "neutral_context",
    "interpreted_issue",
    "inferred_impact",
  ]),
  supporting_context: new Set(["observed_fact", "neutral_context"]),
  evaluator_only: new Set(),
};

const INTERPRETIVE_ONLY_ARTIFACT_TYPES = new Set([
  "accessibility_issue_cards",
  "decision_board",
]);

const RAW_FAILURE_ARTIFACT_TYPES = new Set([
  "logs",
  "observability",
  "incident_timeline",
  "repro_observation",
  "test_cases",
  "testing",
]);

const TRANSFORM_SOURCE_ARTIFACT_TYPES = new Set([
  "document",
  "product_requirement",
]);

const REVIEW_ACTION_PATTERNS = [
  /\breview(?:ed|ing)?\b/u,
  /\bcritique(?:d|s|ing)?\b/u,
  /\bvalidat(?:e|ed|es|ing)\b/u,
  /\bcompar(?:e|ed|es|ing)\b/u,
  /\baudit(?:ed|ing)\b/u,
  /\b(?:please |must |should |to )audit\b/u,
  /\baudit (?:this|that|the|an?|existing|current|provided|attached)\b/u,
  /\bincele(?:yin|yiniz|mek)?\b/u,
  /\belestir(?:in|iniz|mek)?\b/u,
  /\bdogrula(?:yin|yiniz|mak)?\b/u,
  /\bkarsilastir(?:in|iniz|mak)?\b/u,
  /\bkiyasla(?:yin|yiniz|mak)?\b/u,
  /\bgozden gecir(?:in|iniz|mek)?\b/u,
] as const;

const EXPLICIT_REVIEW_PHASE_ACTIONS = new Set([
  "review",
  "critique",
  "validate",
  "compare",
  "audit",
  "incele",
  "inceleyin",
  "elestir",
  "elestirin",
  "dogrula",
  "dogrulayin",
  "karsilastir",
  "karsilastirin",
  "kiyasla",
  "kiyaslayin",
]);

const INDEPENDENT_DISCOVERY_PATTERNS = [
  /\bindependent(?:ly)?\b/u,
  /\bdiscover\b/u,
  /\bidentify (?:the )?(?:issue|problem|risk|root cause)s?\b/u,
  /\bfind (?:the )?(?:issue|problem|risk|root cause)s?\b/u,
  /\bbagimsiz (?:olarak )?(?:tespit|belirle|bul)/u,
  /\b(?:risk|sorun|problem|kok neden)(?:leri|lari)? (?:tespit|belirle|bul)/u,
] as const;

const QUESTION_OUTPUT_CLASS_PATTERNS: ReadonlyArray<{
  fieldClass: ArtifactCandidateFieldClass;
  patterns: readonly RegExp[];
}> = [
  {
    fieldClass: "interpreted_issue",
    patterns: [
      /\bissue(?:s)?\b/u,
      /\bproblem(?:s)?\b/u,
      /\binconsisten(?:cy|cies)\b/u,
      /\broot cause\b/u,
      /\bsorun(?:u|lar|lari)?\b/u,
      /\bproblem(?:i|ler|leri)?\b/u,
      /\btutarsizlik(?:lari|lar)?\b/u,
      /\bkok neden\b/u,
    ],
  },
  {
    fieldClass: "inferred_impact",
    patterns: [
      /\bimpact\b/u,
      /\bconsequence(?:s)?\b/u,
      /\betki(?:yi|si|sini|leri|lerini)?\b/u,
      /\bsonuc(?:u|lari|larini)?\b/u,
    ],
  },
  {
    fieldClass: "severity_priority",
    patterns: [
      /\bseverity\b/u,
      /\bpriorit(?:y|ize|ise|ization|isation)\b/u,
      /\brisk level\b/u,
      /\boncelik(?:lendir(?:in|iniz)?|lendirme|leri|lerini)?\b/u,
      /\bseviye(?:si|leri)?\b/u,
      /\bkritiklik\b/u,
    ],
  },
  {
    fieldClass: "recommendation_solution",
    patterns: [
      /\brecommend(?:ation|ations|ed|ing)?\b/u,
      /\bsolution(?:s)?\b/u,
      /\bproposed fix\b/u,
      /\bpatch\b/u,
      /\boneri(?:si|ler|leri)?\b/u,
      /\bcozum(?:u|ler|leri)?\b/u,
      /\bduzeltme\b/u,
    ],
  },
  {
    fieldClass: "design_decision",
    patterns: [
      /\bdesign decision\b/u,
      /\bengineering decision\b/u,
      /\btrade[ -]?off(?:s)?\b/u,
      /\btarget rule\b/u,
      /\btasarim karar(?:i|lari)?\b/u,
      /\bteknik karar(?:i|lari)?\b/u,
      /\bkarar(?:i|lari|larini)?\b/u,
    ],
  },
];

function normalizePath(path: readonly (string | number)[]) {
  return path.map((part) => (typeof part === "number" ? "*" : part)).join(".");
}

function candidateContractPathRelation(
  path: readonly (string | number)[],
  allowedPaths: readonly string[]
): "exact" | "prefix" | "none" {
  const normalizedParts = path.map((part) =>
    typeof part === "number" ? "*" : part
  );
  let prefix = false;
  for (const allowedPath of allowedPaths) {
    const allowedParts = allowedPath.split(".");
    if (
      normalizedParts.every(
        (part, index) =>
          index < allowedParts.length &&
          (allowedParts[index] === "*" || allowedParts[index] === part)
      )
    ) {
      if (normalizedParts.length === allowedParts.length) return "exact";
      prefix = true;
    }
  }
  return prefix ? "prefix" : "none";
}

function rejectDisallowedContractPath(input: {
  artifact: ArtifactPolicyArtifact;
  role: ArtifactAssessmentRole;
  path: readonly (string | number)[];
  removedFieldPaths: string[];
  issues: CandidateArtifactPolicyIssue[];
}) {
  const fieldPath = normalizePath(input.path);
  input.removedFieldPaths.push(fieldPath);
  input.issues.push(
    makeIssue(
      input.artifact,
      "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
      "field_policy",
      input.role,
      {
        fieldPath,
        safeMessage:
          "Artifact path is outside the exact type- and stage-specific content contract.",
      }
    )
  );
}

function validateDataTableContractPaths(input: {
  artifact: ArtifactPolicyArtifact;
  role: ArtifactAssessmentRole;
  value: unknown;
  allowedPaths: readonly string[];
  path?: readonly (string | number)[];
  removedFieldPaths: string[];
  issues: CandidateArtifactPolicyIssue[];
}) {
  const path = input.path ?? [];
  if (path.length > 0 && !isMeaningful(input.value)) return;
  const relation = candidateContractPathRelation(path, input.allowedPaths);
  if (path.length > 0 && relation === "none") {
    rejectDisallowedContractPath({
      artifact: input.artifact,
      role: input.role,
      path,
      removedFieldPaths: input.removedFieldPaths,
      issues: input.issues,
    });
    return;
  }
  if (Array.isArray(input.value)) {
    input.value.forEach((entry, index) =>
      validateDataTableContractPaths({
        ...input,
        value: entry,
        path: [...path, index],
      })
    );
    return;
  }
  if (isPlainObject(input.value)) {
    Object.entries(input.value).forEach(([key, value]) =>
      validateDataTableContractPaths({
        ...input,
        value,
        path: [...path, key],
      })
    );
    return;
  }
  if (path.length > 0 && relation !== "exact") {
    rejectDisallowedContractPath({
      artifact: input.artifact,
      role: input.role,
      path,
      removedFieldPaths: input.removedFieldPaths,
      issues: input.issues,
    });
  }
}

export function isArtifactAssessmentRole(
  value: unknown
): value is ArtifactAssessmentRole {
  return (
    typeof value === "string" &&
    (ARTIFACT_ASSESSMENT_ROLES as readonly string[]).includes(value)
  );
}

function questionArtifactIds(question: ArtifactPolicyQuestion) {
  return uniqueStrings([
    ...(question.referencedArtifactIds ?? []),
    ...(question.relevantArtifactIds ?? []),
  ]);
}

function questionContractText(question: ArtifactPolicyQuestion) {
  return normalizeArtifactPolicyText(
    [
      question.title,
      question.phase,
      question.prompt,
      ...(question.requiredParts ?? []),
      ...(question.expectedResponseParts ?? []),
    ]
      .filter((part): part is string => typeof part === "string")
      .join(" ")
  );
}

function questionReviewContractText(question: ArtifactPolicyQuestion) {
  const instructionText = questionContractText(question);
  const phase = normalizeArtifactPolicyText(question.phase ?? "");
  const explicitPhase = EXPLICIT_REVIEW_PHASE_ACTIONS.has(phase) ? phase : "";
  return [instructionText, explicitPhase].filter(Boolean).join(" ");
}

function uniqueStrings(values: readonly string[]) {
  return Array.from(new Set(values.filter((value) => value.trim().length > 0)));
}

function makeIssue(
  artifact: Pick<ArtifactPolicyArtifact, "id" | "type">,
  code: CandidateArtifactPolicyIssueCode,
  issueClass: CandidateArtifactPolicyIssueClass,
  assessmentRole: ArtifactAssessmentRole | null,
  options: {
    fieldPath?: string;
    questionId?: string;
    safeMessage: string;
  }
): CandidateArtifactPolicyIssue {
  return {
    code,
    artifactId: artifact.id,
    artifactType: artifact.type,
    assessmentRole,
    fieldPath: options.fieldPath,
    questionId: options.questionId,
    issueClass,
    safeMessage: options.safeMessage,
  };
}

export function validateExistingArtifactReviewContract(input: {
  artifact: Pick<ArtifactPolicyArtifact, "id" | "type">;
  taskClass: ArtifactAssessmentTaskClass;
  questions: readonly ArtifactPolicyQuestion[];
}): ExistingArtifactReviewContractResult {
  const matchedQuestionIds: string[] = [];

  if (input.taskClass === "review_critique_validate") {
    for (const question of input.questions) {
      if (question.required === false) continue;
      if (!questionArtifactIds(question).includes(input.artifact.id)) continue;
      const text = questionReviewContractText(question);
      if (!text || INDEPENDENT_DISCOVERY_PATTERNS.some((pattern) => pattern.test(text))) {
        continue;
      }
      if (REVIEW_ACTION_PATTERNS.some((pattern) => pattern.test(text))) {
        matchedQuestionIds.push(question.id);
      }
    }
  }

  if (matchedQuestionIds.length > 0) {
    return { ok: true, matchedQuestionIds, issues: [] };
  }

  return {
    ok: false,
    matchedQuestionIds: [],
    issues: [
      makeIssue(
        input.artifact,
        "EXISTING_ARTIFACT_REVIEW_CONTRACT_UNSATISFIED",
        "review_contract",
        "existing_artifact_to_review",
        {
          safeMessage:
            "Existing artifact review requires a review task and a required, directly linked review/critique/validate/compare question.",
        }
      ),
    ],
  };
}

export function inferLegacyArtifactAssessmentRole(input: {
  artifact: Pick<ArtifactPolicyArtifact, "id" | "type">;
  taskClass: ArtifactAssessmentTaskClass;
  questions: readonly ArtifactPolicyQuestion[];
}): ArtifactAssessmentRole {
  const type = normalizeArtifactPolicyText(input.artifact.type).replace(/ /g, "_");
  const review = validateExistingArtifactReviewContract(input).ok;

  if (type === "existing_test_case") return "evaluator_only";

  if (type === "source_code" || type === "code") {
    return review ? "existing_artifact_to_review" : "current_state_evidence";
  }
  if (type === "component_audit") {
    return review ? "existing_artifact_to_review" : "current_state_evidence";
  }
  if (INTERPRETIVE_ONLY_ARTIFACT_TYPES.has(type)) {
    return review ? "existing_artifact_to_review" : "evaluator_only";
  }
  if (RAW_FAILURE_ARTIFACT_TYPES.has(type)) return "raw_failure_evidence";
  if (
    input.taskClass === "transform_edit" &&
    TRANSFORM_SOURCE_ARTIFACT_TYPES.has(type)
  ) {
    return "source_material_to_transform";
  }
  if (type === "document" || type === "product_requirement") {
    return "supporting_context";
  }
  return "current_state_evidence";
}

export function resolveEffectiveArtifactAssessmentRole(input: {
  artifact: ArtifactPolicyArtifact;
  taskClass: ArtifactAssessmentTaskClass;
  questions: readonly ArtifactPolicyQuestion[];
  allowLegacyMissingRole?: boolean;
}): EffectiveArtifactAssessmentRoleResolution {
  const declaredRole = isArtifactAssessmentRole(input.artifact.assessmentRole)
    ? input.artifact.assessmentRole
    : null;
  const issues: CandidateArtifactPolicyIssue[] = [];
  const reviewContract = validateExistingArtifactReviewContract({
    artifact: input.artifact,
    taskClass: input.taskClass,
    questions: input.questions,
  });

  if (!declaredRole) {
    if (!(input.allowLegacyMissingRole && input.artifact.assessmentRole == null)) {
      issues.push(
        makeIssue(
          input.artifact,
          "ARTIFACT_ASSESSMENT_ROLE_INVALID",
          "assessment_role",
          null,
          {
            safeMessage: "Artifact assessmentRole is missing or outside the supported enum.",
          }
        )
      );
    }
    return {
      role: inferLegacyArtifactAssessmentRole(input),
      declaredRole: null,
      source: input.artifact.assessmentRole == null
        ? "legacy_inference"
        : "safe_fallback",
      existingReviewContractSatisfied: reviewContract.ok,
      issues,
    };
  }

  if (declaredRole === "existing_artifact_to_review") {
    if (reviewContract.ok) {
      return {
        role: declaredRole,
        declaredRole,
        source: "declared_validated",
        existingReviewContractSatisfied: true,
        issues,
      };
    }
    return {
      role: inferLegacyArtifactAssessmentRole(input),
      declaredRole,
      source: "safe_fallback",
      existingReviewContractSatisfied: false,
      issues: reviewContract.issues,
    };
  }

  if (
    declaredRole === "source_material_to_transform" &&
    input.taskClass !== "transform_edit"
  ) {
    issues.push(
      makeIssue(
        input.artifact,
        "CANDIDATE_ARTIFACT_PURPOSE_INVALID",
        "purpose",
        declaredRole,
        {
          safeMessage: "Transform source material is only valid for transform/edit tasks.",
        }
      )
    );
    return {
      role: inferLegacyArtifactAssessmentRole(input),
      declaredRole,
      source: "safe_fallback",
      existingReviewContractSatisfied: reviewContract.ok,
      issues,
    };
  }

  const normalizedType = normalizeArtifactPolicyText(input.artifact.type).replace(/ /g, "_");
  const normalizedContract =
    getArtifactContract(normalizedType) ??
    resolveNormalizedArtifactContract(normalizedType);
  if (
    normalizedContract?.surfaces.candidate.availability === "forbidden" &&
    declaredRole !== "evaluator_only"
  ) {
    issues.push(
      makeIssue(
        input.artifact,
        "CANDIDATE_ARTIFACT_PURPOSE_INVALID",
        "purpose",
        declaredRole,
        {
          safeMessage:
            "This artifact contract is evaluator-only and cannot be exposed on the candidate surface.",
        }
      )
    );
    return {
      role: "evaluator_only",
      declaredRole,
      source: "safe_fallback",
      existingReviewContractSatisfied: false,
      issues,
    };
  }
  if (
    INTERPRETIVE_ONLY_ARTIFACT_TYPES.has(normalizedType) &&
    declaredRole !== "evaluator_only"
  ) {
    issues.push(
      makeIssue(
        input.artifact,
        "CANDIDATE_ARTIFACT_PURPOSE_INVALID",
        "purpose",
        declaredRole,
        {
          safeMessage:
            "Interpretive-only artifact type requires a validated existing-review contract or evaluator-only role.",
        }
      )
    );
    return {
      role: "evaluator_only",
      declaredRole,
      source: "safe_fallback",
      existingReviewContractSatisfied: false,
      issues,
    };
  }

  if (declaredRole === "evaluator_only" && input.artifact.candidateVisible === true) {
    issues.push(
      makeIssue(
        input.artifact,
        "CANDIDATE_ARTIFACT_PURPOSE_INVALID",
        "purpose",
        declaredRole,
        {
          safeMessage: "Evaluator-only artifact cannot be candidate-visible.",
        }
      )
    );
  }

  return {
    role: declaredRole,
    declaredRole,
    source: "declared_validated",
    existingReviewContractSatisfied: reviewContract.ok,
    issues,
  };
}

export function validateArtifactAssessmentRole(input: {
  artifact: ArtifactPolicyArtifact;
  taskClass: ArtifactAssessmentTaskClass;
  questions: readonly ArtifactPolicyQuestion[];
  allowLegacyMissingRole?: boolean;
}) {
  const resolution = resolveEffectiveArtifactAssessmentRole(input);
  return {
    ok: resolution.issues.length === 0,
    issues: resolution.issues,
    resolution,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isMeaningful(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number" || typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.some(isMeaningful);
  if (isPlainObject(value)) {
    return Object.entries(value).some(
      ([key, entry]) => key !== "kind" && isMeaningful(entry)
    );
  }
  return false;
}

function lookupFieldClass(type: string, path: readonly (string | number)[]) {
  const fieldPath = normalizePath(path);
  if (!fieldPath) return undefined;
  const canonicalContract = getArtifactContract(type);
  const fieldClass = canonicalContract
    ? resolveDeclaredArtifactContractFieldClass({
        contract: canonicalContract,
        fieldPath,
      })
    : resolveProviderCompatibleArtifactFieldClass({
        artifactType: type,
        fieldPath,
      });
  return fieldClass ?? undefined;
}

export function classifyArtifactCandidateField(input: {
  artifactType: string;
  fieldPath: string | readonly (string | number)[];
}): ArtifactCandidateFieldClass | null {
  const path = Array.isArray(input.fieldPath)
    ? input.fieldPath
    : String(input.fieldPath).split(".").map((part) =>
        part === "*" || /^\d+$/.test(part) ? Number(part === "*" ? 0 : part) : part
      );
  return lookupFieldClass(input.artifactType, path) ?? null;
}

export function classifyDataTableColumn(input: {
  id?: string | null;
  label?: string | null;
}): ArtifactCandidateFieldClass | null {
  const dataContract = getArtifactContract("data");
  if (!dataContract) return null;
  const candidates = [input.id, input.label]
    .filter((value): value is string => typeof value === "string")
    .map(normalizeArtifactPolicyText)
    .filter(Boolean);
  for (const candidate of candidates) {
    const classification =
      dataContract.fields.knownLeafFieldClasses[candidate];
    if (classification) return classification;
  }
  return null;
}

function inferredTextClass(value: string): ArtifactCandidateFieldClass | null {
  const normalized = normalizeArtifactPolicyText(value);
  if (!normalized) return null;
  const patterns: ReadonlyArray<{
    fieldClass: ArtifactCandidateFieldClass;
    values: readonly RegExp[];
  }> = [
    {
      fieldClass: "recommendation_solution",
      values: [
        /\b(?:should|must|recommended|proposed fix|needs to be|solution)\b/u,
        /\b(?:onerilir|onerilen|cozum|yapilmali|edilmeli|gereklidir|gerekir)\b/u,
      ],
    },
    {
      fieldClass: "severity_priority",
      values: [
        /\b(?:severity|priority)\s*[:=]?\s*(?:critical|high|medium|low|[1-5])\b/u,
        /\bforbidden (?:severity|priority)\b/u,
        /\b(?:kritik|yuksek|orta|dusuk)\s+(?:risk|oncelik|seviye)\b/u,
        /\b(?:oncelik|kritiklik|risk seviyesi)\s*[:=]?\s*(?:kritik|yuksek|orta|dusuk|[1-5])\b/u,
      ],
    },
    {
      fieldClass: "interpreted_issue",
      values: [
        /\b(?:root cause|this is (?:an )?issue|problematic|inconsistent)\b/u,
        /\bforbidden (?:issue|problem)\b/u,
        /\b(?:kok neden|bu bir sorundur|problemli|tutarsizdir)\b/u,
      ],
    },
    {
      fieldClass: "inferred_impact",
      values: [
        /\b(?:user|business|operational) impact\b/u,
        /\b(?:kullanici|is|operasyon) etkisi\b/u,
      ],
    },
    {
      fieldClass: "design_decision",
      values: [
        /\b(?:design decision|design system decision|reuse rule|trade[ -]?off)\b/u,
        /\b(?:tasarim karari|yeniden kullanim kurali|teknik karar)\b/u,
      ],
    },
    {
      fieldClass: "evaluator_only",
      values: [
        /\b(?:expected finding|answer key|scoring guidance|strong signal|weak signal)\b/u,
        /\b(?:beklenen bulgu|cevap anahtari|puanlama rehberi)\b/u,
      ],
    },
  ];
  return patterns.find(({ values }) => values.some((pattern) => pattern.test(normalized)))
    ?.fieldClass ?? null;
}

const PURPOSE_AWARE_IMPACT_CONCLUSION_PATTERNS = [
  /\b(?:bu durum|bu sorun|bu hata|bu tutarsizlik|bu davranis|sonuc olarak|dolayisiyla).{0,160}\b(?:engeller|geciktirir|artirir|azaltir|zorlastirir|aksatir|kayba neden olur|yol acar)\b/u,
  /\b(?:kullanici|musteri|operasyon|vardiya amiri|operasyon ekibi).{0,160}\b(?:gec karar verir|karari gec verir|islemi tamamlayamaz|gorevi tamamlayamaz)\b/u,
  /\b(?:this|the) (?:issue|problem|error|inconsistency|behavior).{0,160}\b(?:prevents?|delays?|increases?|reduces?|blocks?|causes?|leads to|results in)\b/u,
] as const;

/**
 * A raw/observed field name is not sufficient to make answer-like prose safe.
 * The broader conclusion patterns are activated only for output classes a
 * directly linked required question asks the candidate to produce. This keeps
 * terse raw facts such as status values, timestamps and log messages intact.
 */
function inferredPurposeAwareTextClass(
  value: string,
  requestedClasses: ReadonlySet<ArtifactCandidateFieldClass>
): ArtifactCandidateFieldClass | null {
  const explicitClass = inferredTextClass(value);
  if (explicitClass) return explicitClass;
  const normalized = normalizeArtifactPolicyText(value);
  if (
    requestedClasses.has("inferred_impact") &&
    PURPOSE_AWARE_IMPACT_CONCLUSION_PATTERNS.some((pattern) =>
      pattern.test(normalized)
    )
  ) {
    return "inferred_impact";
  }
  return null;
}

function isOpaqueRawTransportLeaf(input: {
  artifactType: string;
  path: readonly (string | number)[];
}) {
  const type = normalizeArtifactPolicyText(input.artifactType).replace(/ /g, "_");
  const path = normalizePath(input.path);
  if ((type === "source_code" || type === "code") && path === "code") {
    return true;
  }
  if (
    ["logs", "observability", "incident_timeline"].includes(type) &&
    /^logLines\.\*\.(?:message|timestamp|level|correlationId)$/u.test(path)
  ) {
    return true;
  }
  if (
    (type === "api_contract" || type === "api") &&
    /^(?:query|request|requestSchema|successResponse|successResponseSchema|errorResponse|errorResponseSchema)(?:\.|$)/u.test(
      path
    )
  ) {
    return true;
  }
  if (
    type === "repro_observation" &&
    /^reproObservations\.\*\.(?:observationId|input|steps|observedBehavior|environment|expectedBehavior|sourceRef|notes)(?:\.\*)?$/u.test(
      path
    )
  ) {
    // B2.3 establishes only a mechanical factual allowlist here. Whether a
    // particular observation is semantically too revealing belongs to the
    // later semantic judge, not a regex/content heuristic in projection.
    return true;
  }
  return false;
}

function requestedOutputClassesForArtifact(input: {
  artifactId: string;
  questions: readonly ArtifactPolicyQuestion[];
}) {
  const requestedClasses = new Set<ArtifactCandidateFieldClass>();
  for (const question of input.questions) {
    if (question.required === false) continue;
    if (!questionArtifactIds(question).includes(input.artifactId)) continue;
    for (const fieldClass of questionRequestedClasses(question)) {
      requestedClasses.add(fieldClass);
    }
  }
  return requestedClasses;
}

function projectDataTable(
  artifact: ArtifactPolicyArtifact,
  content: Record<string, unknown>,
  allowInterpretation: boolean
) {
  const removedFieldIds = new Set<string>();
  const removedFieldPaths: string[] = [];
  const issues: CandidateArtifactPolicyIssue[] = [];
  const columns = Array.isArray(content.columns) ? content.columns : [];
  const keptColumns: unknown[] = [];
  const keptColumnIds = new Set<string>();

  columns.forEach((column, index) => {
    const objectColumn = isPlainObject(column) ? column : null;
    const id = objectColumn
      ? typeof objectColumn.id === "string"
        ? objectColumn.id
        : typeof objectColumn.name === "string"
          ? objectColumn.name
          : ""
      : typeof column === "string"
        ? column
        : "";
    const label = objectColumn && typeof objectColumn.label === "string"
      ? objectColumn.label
      : objectColumn && typeof objectColumn.description === "string"
        ? objectColumn.description
        : id;
    const fieldClass = classifyDataTableColumn({ id, label });
    if (!allowInterpretation && fieldClass) {
      if (id) removedFieldIds.add(id);
      const fieldPath = `columns.${index}`;
      removedFieldPaths.push(fieldPath);
      issues.push(
        makeIssue(
          artifact,
          "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
          "field_policy",
          null,
          {
            fieldPath,
            safeMessage: "Interpretive data-table column is not candidate-safe for this role.",
          }
        )
      );
      return;
    }
    if (id) keptColumnIds.add(id);
    if (typeof column === "string") {
      keptColumns.push(column);
      return;
    }
    if (objectColumn) {
      const projectedColumn: Record<string, unknown> = {};
      for (const key of ["id", "name", "label", "type", "nullable", "description"] as const) {
        if (key in objectColumn && objectColumn[key] != null) {
          projectedColumn[key] = objectColumn[key];
        }
      }
      keptColumns.push(projectedColumn);
    }
  });

  const rows = Array.isArray(content.rows) ? content.rows : [];
  const projectedRows = rows.map((row) => {
    if (!isPlainObject(row)) return null;
    if (Array.isArray(row.cells)) {
      const cells = row.cells.flatMap((cell) => {
        if (!isPlainObject(cell) || typeof cell.columnId !== "string") return [];
        if (!keptColumnIds.has(cell.columnId)) return [];
        return [{
          columnId: cell.columnId,
          cellValue: cell.cellValue ?? null,
        }];
      });
      return cells.length > 0 ? { cells } : null;
    }
    const projectedRow: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) {
      if (!keptColumnIds.has(key)) continue;
      projectedRow[key] = value;
    }
    return Object.keys(projectedRow).length > 0 ? projectedRow : null;
  }).filter((row): row is Record<string, unknown> => row !== null);

  const projected: Record<string, unknown> = {};
  if (typeof content.kind === "string") projected.kind = content.kind;
  if (typeof content.tableName === "string") projected.tableName = content.tableName;
  if (typeof content.description === "string") projected.description = content.description;
  projected.columns = keptColumns;
  projected.rows = projectedRows;

  return {
    content: keptColumns.length > 0 && projectedRows.length > 0 ? projected : null,
    removedFieldIds: Array.from(removedFieldIds),
    removedFieldPaths,
    issues,
  };
}

function projectValue(input: {
  artifact: ArtifactPolicyArtifact;
  role: ArtifactAssessmentRole;
  value: unknown;
  path: readonly (string | number)[];
  allowedNonEmptyPaths?: readonly string[] | null;
  inheritedClass?: ArtifactCandidateFieldClass;
  requestedClasses: ReadonlySet<ArtifactCandidateFieldClass>;
  removedFieldPaths: string[];
  issues: CandidateArtifactPolicyIssue[];
}): unknown {
  if (input.value == null) return undefined;
  if (input.path.length > 0 && !isMeaningful(input.value)) return undefined;
  if (input.path.length > 0 && input.allowedNonEmptyPaths) {
    const relation = candidateContractPathRelation(
      input.path,
      input.allowedNonEmptyPaths
    );
    if (relation === "none") {
      rejectDisallowedContractPath({
        artifact: input.artifact,
        role: input.role,
        path: input.path,
        removedFieldPaths: input.removedFieldPaths,
        issues: input.issues,
      });
      return undefined;
    }
  }
  const directFieldClass = lookupFieldClass(input.artifact.type, input.path);
  const fieldClass = directFieldClass ?? input.inheritedClass;
  const allowedClasses = DEFAULT_ALLOWED_CLASSES[input.role];

  if (typeof input.value === "string") {
    if (!input.value.trim()) return undefined;
    const semanticOverride = isOpaqueRawTransportLeaf({
      artifactType: input.artifact.type,
      path: input.path,
    })
      ? null
      : inferredPurposeAwareTextClass(input.value, input.requestedClasses);
    const effectiveClass = semanticOverride ?? fieldClass;
    if (!effectiveClass || !allowedClasses.has(effectiveClass)) {
      const fieldPath = normalizePath(input.path);
      input.removedFieldPaths.push(fieldPath);
      input.issues.push(
        makeIssue(
          input.artifact,
          "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
          "field_policy",
          input.role,
          {
            fieldPath,
            safeMessage: "Artifact field is not allowed by the candidate field policy.",
          }
        )
      );
      return undefined;
    }
    return input.value;
  }

  if (typeof input.value === "number" || typeof input.value === "boolean") {
    if (!fieldClass || !allowedClasses.has(fieldClass)) return undefined;
    return input.value;
  }

  if (Array.isArray(input.value)) {
    if (input.value.length === 0) return undefined;
    if (input.value.every((entry) => !isPlainObject(entry) && !Array.isArray(entry))) {
      if (!fieldClass || !allowedClasses.has(fieldClass)) {
        const fieldPath = normalizePath(input.path);
        input.removedFieldPaths.push(fieldPath);
        input.issues.push(
          makeIssue(
            input.artifact,
            "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
            "field_policy",
            input.role,
            {
              fieldPath,
              safeMessage: "Artifact field is not allowed by the candidate field policy.",
            }
          )
        );
        return undefined;
      }
      return input.value.flatMap((entry, index) => {
        if (typeof entry === "string") {
          const semanticOverride = isOpaqueRawTransportLeaf({
            artifactType: input.artifact.type,
            path: [...input.path, index],
          })
            ? null
            : inferredPurposeAwareTextClass(entry, input.requestedClasses);
          if (semanticOverride && !allowedClasses.has(semanticOverride)) {
            const fieldPath = `${normalizePath(input.path)}.${index}`;
            input.removedFieldPaths.push(fieldPath);
            input.issues.push(
              makeIssue(
                input.artifact,
                "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
                "field_policy",
                input.role,
                {
                  fieldPath,
                  safeMessage:
                    "Artifact field is not allowed by the candidate field policy.",
                }
              )
            );
            return [];
          }
        }
        return [entry];
      });
    }
    const projected = input.value.flatMap((entry, index) => {
      const value = projectValue({
        ...input,
        value: entry,
        path: [...input.path, index],
        inheritedClass: fieldClass,
      });
      return value === undefined || !isMeaningful(value) ? [] : [value];
    });
    return projected.length > 0 ? projected : undefined;
  }

  if (isPlainObject(input.value)) {
    const projected: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input.value)) {
      const child = projectValue({
        ...input,
        value,
        path: [...input.path, key],
        inheritedClass: fieldClass,
      });
      if (child !== undefined && isMeaningful(child)) projected[key] = child;
    }
    return Object.keys(projected).length > 0 ? projected : undefined;
  }

  return undefined;
}

export function projectCandidateArtifactContent(input: {
  artifact: ArtifactPolicyArtifact;
  taskClass: ArtifactAssessmentTaskClass;
  questions: readonly ArtifactPolicyQuestion[];
  allowLegacyMissingRole?: boolean;
}): CandidateArtifactContentProjection {
  const resolution = resolveEffectiveArtifactAssessmentRole(input);
  const contractResolution =
    resolveCandidateArtifactPolicyIntegration(input.artifact.type);
  const issues = [...resolution.issues];
  const removedFieldPaths: string[] = [];
  const removedFieldIds: string[] = [];

  if (
    input.artifact.candidateVisible === false ||
    contractResolution.contract?.surfaces.candidate.availability ===
      "forbidden" ||
    (contractResolution.contract
      ? contractResolution.contract.surfaces.candidate
          .excludedAssessmentRoles.some(
            (excludedRole) => excludedRole === resolution.role
          )
      : resolution.role === "evaluator_only")
  ) {
    return {
      content: null,
      empty: true,
      removedFieldPaths,
      removedFieldIds,
      issues,
    };
  }

  const contentContract = resolveCandidateArtifactContentContract(
    input.artifact.type
  );
  const allowedNonEmptyPaths =
    contractResolution.source === "canonical_registry" &&
    contractResolution.contract?.fields.source ===
      "typed_compiled_content_contract"
      ? contractResolution.contract.fields.candidateAllowedPaths
      : getCandidateArtifactAllowedNonEmptyPaths(input.artifact.type);
  const referencedLogicalFieldIds = uniqueStrings([
    ...(input.artifact.referencedFieldIds ?? []),
    ...input.questions.flatMap((question) =>
      (question.rubricCriteria ?? []).flatMap((criterion) =>
        (criterion.evidenceRefs ?? [])
          .filter((reference) => reference.artifactId === input.artifact.id)
          .map((reference) => reference.fieldId)
      )
    ),
  ]);
  const canonicalization = canonicalizeCandidateArtifactSchemaFillers({
    artifactType: input.artifact.type,
    assessmentRole: resolution.role,
    content: input.artifact.content,
    title: input.artifact.title,
    subtype: input.artifact.subtype,
    candidateDescription: input.artifact.candidateDescription,
    description: input.artifact.description,
    referencedLogicalFieldIds,
  });
  const artifactForProjection: ArtifactPolicyArtifact = {
    ...input.artifact,
    content: canonicalization.canonicalContent,
  };
  removedFieldPaths.push(...canonicalization.canonicalizedFillerPaths);
  if (contentContract) {
    for (const fieldPath of [
      ...canonicalization.relocationRequiredPaths,
      ...canonicalization.unsafeRejectedPaths,
    ]) {
      removedFieldPaths.push(fieldPath);
      issues.push(
        makeIssue(
          input.artifact,
          "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
          "field_policy",
          resolution.role,
          {
            fieldPath,
            safeMessage: canonicalization.unsafeRejectedPaths.includes(fieldPath)
              ? "Artifact schema filler contains candidate-unsafe semantic content."
              : "Artifact schema filler contains unique content that requires typed relocation.",
          }
        )
      );
    }
  }
  for (const sampleIssue of validateDeclaredCandidateArtifactSampleData({
    id: input.artifact.id,
    type: input.artifact.type,
    subtype: input.artifact.subtype,
    title: input.artifact.title,
    candidateDescription: input.artifact.candidateDescription,
    description: input.artifact.description,
    content: canonicalization.canonicalContent,
  })) {
    issues.push({
      code: sampleIssue.code,
      artifactId: sampleIssue.artifactId,
      artifactType: sampleIssue.artifactType,
      assessmentRole: resolution.role,
      issueClass: "sample_data_semantics",
      safeMessage: sampleIssue.safeMessage,
    });
  }

  const normalizedType = normalizeArtifactPolicyText(input.artifact.type).replace(/ /g, "_");
  const allowInterpretation =
    resolution.role === "existing_artifact_to_review" &&
    resolution.existingReviewContractSatisfied;
  const allowedClasses = DEFAULT_ALLOWED_CLASSES[resolution.role];
  const requestedClasses = requestedOutputClassesForArtifact({
    artifactId: input.artifact.id,
    questions: input.questions,
  });
  for (const [fieldPath, value] of [
    ["title", input.artifact.title],
    ["description", input.artifact.description],
    ["candidateDescription", input.artifact.candidateDescription],
    ["fileName", input.artifact.fileName],
    ["subtype", input.artifact.subtype],
    ["languageOrFormat", input.artifact.languageOrFormat],
    ["mimeType", input.artifact.mimeType],
  ] as const) {
    if (typeof value !== "string" || !value.trim()) continue;
    const fieldClass = inferredPurposeAwareTextClass(value, requestedClasses);
    if (!fieldClass || allowedClasses.has(fieldClass)) continue;
    removedFieldPaths.push(fieldPath);
    issues.push(
      makeIssue(
        input.artifact,
        "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
        "field_policy",
        resolution.role,
        {
          fieldPath,
          safeMessage:
            "Artifact presentation text is not allowed by the candidate field policy.",
        }
      )
    );
  }

  if (
    INTERPRETIVE_ONLY_ARTIFACT_TYPES.has(normalizedType) &&
    !allowInterpretation
  ) {
    return {
      content: null,
      empty: true,
      removedFieldPaths,
      removedFieldIds,
      issues,
    };
  }

  if (
    (normalizedType === "data_table" || normalizedType === "data") &&
    isPlainObject(artifactForProjection.content)
  ) {
    if (allowedNonEmptyPaths) {
      validateDataTableContractPaths({
        artifact: artifactForProjection,
        role: resolution.role,
        value: artifactForProjection.content,
        allowedPaths: allowedNonEmptyPaths,
        removedFieldPaths,
        issues,
      });
    }
    const table = projectDataTable(
      artifactForProjection,
      artifactForProjection.content,
      allowInterpretation
    );
    issues.push(...table.issues);
    removedFieldPaths.push(...table.removedFieldPaths);
    removedFieldIds.push(...table.removedFieldIds);
    if (!table.content) {
      issues.push(
        makeIssue(
          input.artifact,
          "CANDIDATE_ARTIFACT_EMPTY_AFTER_PROJECTION",
          "projection",
          resolution.role,
          {
            safeMessage: "Artifact has no meaningful candidate-safe content after projection.",
          }
        )
      );
    }
    return {
      content: table.content,
      empty: !table.content,
      removedFieldPaths: uniqueStrings(removedFieldPaths),
      removedFieldIds: uniqueStrings(removedFieldIds),
      issues,
    };
  }

  const projected = projectValue({
    artifact: artifactForProjection,
    role: resolution.role,
    value: artifactForProjection.content,
    path: [],
    allowedNonEmptyPaths,
    requestedClasses,
    removedFieldPaths,
    issues,
  });
  const content = isMeaningful(projected) ? projected : null;
  if (!content) {
    issues.push(
      makeIssue(
        input.artifact,
        "CANDIDATE_ARTIFACT_EMPTY_AFTER_PROJECTION",
        "projection",
        resolution.role,
        {
          safeMessage: "Artifact has no meaningful candidate-safe content after projection.",
        }
      )
    );
  }
  return {
    content,
    empty: !content,
    removedFieldPaths: uniqueStrings(removedFieldPaths),
    removedFieldIds,
    issues,
  };
}

export function buildCandidateSafeArtifact(input: {
  artifact: ArtifactPolicyArtifact;
  taskClass: ArtifactAssessmentTaskClass;
  questions: readonly ArtifactPolicyQuestion[];
  allowLegacyMissingRole?: boolean;
}): {
  artifact: CandidateSafeArtifact | null;
  projection: CandidateArtifactContentProjection;
} {
  const projection = projectCandidateArtifactContent(input);
  if (!projection.content) return { artifact: null, projection };
  const source = input.artifact;
  const safeTitle = projection.removedFieldPaths.includes("title")
    ? `Materyal ${source.id}`
    : source.title?.trim() || source.id;
  const sourceDescription =
    source.description?.trim() || source.candidateDescription?.trim() || "";
  const safeDescription = projection.removedFieldPaths.some((path) =>
    ["description", "candidateDescription"].includes(path)
  )
    ? "Görev için adayla paylaşılan çalışma materyali."
    : sourceDescription;
  const safeSubtype = projection.removedFieldPaths.includes("subtype")
    ? source.type
    : source.subtype?.trim() || source.type;
  const safeFileName = projection.removedFieldPaths.includes("fileName")
    ? null
    : source.fileName?.trim() || null;
  const safeLanguageOrFormat =
    (!projection.removedFieldPaths.includes("languageOrFormat")
      ? source.languageOrFormat?.trim()
      : null) ||
    (!projection.removedFieldPaths.includes("mimeType")
      ? source.mimeType?.trim()
      : null) ||
    "application/json";
  const evidenceTier =
    source.evidenceTier === "core" || source.evidenceTier === "supporting"
      ? source.evidenceTier
      : undefined;
  return {
    artifact: {
      id: source.id,
      type: source.type,
      subtype: safeSubtype,
      title: safeTitle,
      description: safeDescription,
      ...(safeFileName ? { fileName: safeFileName } : {}),
      languageOrFormat: safeLanguageOrFormat,
      downloadable: source.downloadable !== false,
      candidateVisible: true,
      ...(evidenceTier ? { evidenceTier } : {}),
      content: projection.content,
    },
    projection,
  };
}

function projectQuestion(
  question: ArtifactPolicyQuestion,
  visibleArtifactIds: ReadonlySet<string>
): CandidateProjectedQuestion {
  const references = questionArtifactIds(question).filter((id) =>
    visibleArtifactIds.has(id)
  );
  return {
    id: question.id,
    ...(question.title ? { title: question.title } : {}),
    ...(question.phase ? { phase: question.phase } : {}),
    ...(question.prompt ? { prompt: question.prompt } : {}),
    ...(question.responseMode ? { responseMode: question.responseMode } : {}),
    ...(question.requiredParts
      ? { requiredParts: [...question.requiredParts] }
      : {}),
    ...(question.expectedResponseParts
      ? { expectedResponseParts: [...question.expectedResponseParts] }
      : {}),
    relevantArtifactIds: references,
    referencedArtifactIds: references,
    required: question.required !== false,
    ...(typeof question.estimatedMinutes === "number"
      ? { estimatedMinutes: question.estimatedMinutes }
      : {}),
  };
}

export function projectCandidateWorkPack(input: {
  artifacts: readonly ArtifactPolicyArtifact[];
  questions: readonly ArtifactPolicyQuestion[];
  taskClass: ArtifactAssessmentTaskClass;
  allowLegacyMissingRole?: boolean;
}): CandidateWorkPackProjectionResult {
  const artifacts: CandidateSafeArtifact[] = [];
  const issues: CandidateArtifactPolicyIssue[] = [];
  const omittedArtifactIds: string[] = [];

  for (const source of input.artifacts) {
    const result = buildCandidateSafeArtifact({
      artifact: source,
      taskClass: input.taskClass,
      questions: input.questions,
      allowLegacyMissingRole: input.allowLegacyMissingRole,
    });
    issues.push(...result.projection.issues);
    if (result.artifact) artifacts.push(result.artifact);
    else omittedArtifactIds.push(source.id);
  }

  const visibleArtifactIds = new Set(artifacts.map((artifact) => artifact.id));
  const questions = input.questions.map((question) =>
    projectQuestion(question, visibleArtifactIds)
  );
  for (const question of questions) {
    if (!question.required || question.relevantArtifactIds.length > 0) continue;
    issues.push({
      code: "CANDIDATE_QUESTION_EVIDENCE_UNAVAILABLE_AFTER_PROJECTION",
      artifactId: "",
      artifactType: "",
      assessmentRole: null,
      questionId: question.id,
      issueClass: "question_evidence",
      safeMessage:
        "Required question has no candidate-visible artifact evidence after projection.",
    });
  }

  return {
    artifacts,
    questions,
    omittedArtifactIds,
    issues,
  };
}

function collectTextLeaves(
  value: unknown,
  path: readonly (string | number)[] = [],
  output: Array<{ path: string; text: string }> = []
) {
  if (typeof value === "string" && value.trim()) {
    output.push({ path: normalizePath(path), text: value });
    return output;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => collectTextLeaves(entry, [...path, index], output));
    return output;
  }
  if (isPlainObject(value)) {
    Object.entries(value).forEach(([key, entry]) =>
      collectTextLeaves(entry, [...path, key], output)
    );
  }
  return output;
}

function tokenSet(value: string) {
  return new Set(
    normalizeArtifactPolicyText(value)
      .split(" ")
      .filter((token) => token.length >= 2)
  );
}

function hasConservativeHiddenOverlap(candidate: string, hidden: string) {
  const candidateNormalized = normalizeArtifactPolicyText(candidate);
  const hiddenNormalized = normalizeArtifactPolicyText(hidden);
  if (!candidateNormalized || !hiddenNormalized) return false;
  if (candidateNormalized === hiddenNormalized) return true;
  const candidateTokens = tokenSet(candidateNormalized);
  const hiddenTokens = tokenSet(hiddenNormalized);
  const smallerTokenCount = Math.min(candidateTokens.size, hiddenTokens.size);
  if (
    Math.min(candidateNormalized.length, hiddenNormalized.length) >=
      CANDIDATE_ARTIFACT_SEMANTIC_OVERLAP_THRESHOLDS.minimumExactNormalizedCharacters &&
    (candidateNormalized.includes(hiddenNormalized) ||
      hiddenNormalized.includes(candidateNormalized))
  ) {
    return true;
  }
  if (
    smallerTokenCount <
    CANDIDATE_ARTIFACT_SEMANTIC_OVERLAP_THRESHOLDS.minimumNearDuplicateTokens
  ) {
    return false;
  }
  let intersection = 0;
  for (const token of candidateTokens) {
    if (hiddenTokens.has(token)) intersection += 1;
  }
  const containment = intersection / smallerTokenCount;
  const union = new Set([...candidateTokens, ...hiddenTokens]).size;
  const jaccard = union > 0 ? intersection / union : 0;
  return (
    containment >=
      CANDIDATE_ARTIFACT_SEMANTIC_OVERLAP_THRESHOLDS.minimumNearDuplicateTokenContainment &&
    jaccard >=
      CANDIDATE_ARTIFACT_SEMANTIC_OVERLAP_THRESHOLDS.minimumNearDuplicateTokenJaccard
  );
}

function questionRequestedClasses(question: ArtifactPolicyQuestion) {
  const text = questionContractText(question);
  return new Set(
    QUESTION_OUTPUT_CLASS_PATTERNS.filter(({ patterns }) =>
      patterns.some((pattern) => pattern.test(text))
    ).map(({ fieldClass }) => fieldClass)
  );
}

function collectClassifiedLeafPaths(input: {
  artifactType: string;
  content: unknown;
  requestedClasses: ReadonlySet<ArtifactCandidateFieldClass>;
}) {
  const classified = collectTextLeaves(input.content).flatMap((leaf) => {
    const path = leaf.path
      .split(".")
      .filter(Boolean)
      .map((part) => (part === "*" ? 0 : part));
    const fieldClass = lookupFieldClass(input.artifactType, path);
    const semanticClass = isOpaqueRawTransportLeaf({
      artifactType: input.artifactType,
      path,
    })
      ? null
      : inferredPurposeAwareTextClass(leaf.text, input.requestedClasses);
    const effectiveClass = semanticClass ?? fieldClass;
    return effectiveClass
      ? [{ path: leaf.path, fieldClass: effectiveClass }]
      : [];
  });
  const normalizedType = normalizeArtifactPolicyText(input.artifactType).replace(/ /g, "_");
  if (
    (normalizedType === "data_table" || normalizedType === "data") &&
    isPlainObject(input.content) &&
    Array.isArray(input.content.columns)
  ) {
    input.content.columns.forEach((column, index) => {
      const objectColumn = isPlainObject(column) ? column : null;
      const id = objectColumn
        ? typeof objectColumn.id === "string"
          ? objectColumn.id
          : typeof objectColumn.name === "string"
            ? objectColumn.name
            : null
        : typeof column === "string"
          ? column
          : null;
      const label = objectColumn && typeof objectColumn.label === "string"
        ? objectColumn.label
        : objectColumn && typeof objectColumn.description === "string"
          ? objectColumn.description
          : null;
      const fieldClass = classifyDataTableColumn({ id, label });
      if (fieldClass) classified.push({ path: `columns.${index}`, fieldClass });
    });
  }
  return classified;
}

export function validateCandidateArtifactSemanticLeaks(input: {
  artifacts: readonly ArtifactPolicyArtifact[];
  questions: readonly ArtifactPolicyQuestion[];
  taskClass: ArtifactAssessmentTaskClass;
  hiddenMaterial?: CandidateArtifactHiddenMaterial | null;
  candidateSurfaces?: readonly CandidateVisibleSemanticSurface[] | null;
  allowLegacyMissingRole?: boolean;
}) {
  const issues: CandidateArtifactPolicyIssue[] = [];
  const hiddenTexts = uniqueStrings([
    ...(input.hiddenMaterial?.expectedFindings ?? []),
    ...(input.hiddenMaterial?.hiddenAnomalies ?? []),
    ...(input.hiddenMaterial?.businessRuleRationales ?? []),
    ...(input.hiddenMaterial?.strongSignals ?? []),
    ...(input.hiddenMaterial?.weakSignals ?? []),
    ...(input.hiddenMaterial?.evaluatorFailureModes ?? []),
  ]);

  for (const artifact of input.artifacts) {
    const resolution = resolveEffectiveArtifactAssessmentRole({
      artifact,
      taskClass: input.taskClass,
      questions: input.questions,
      allowLegacyMissingRole: input.allowLegacyMissingRole,
    });
    issues.push(...resolution.issues);
    const fieldProjection = projectCandidateArtifactContent({
      artifact,
      taskClass: input.taskClass,
      questions: input.questions,
      allowLegacyMissingRole: input.allowLegacyMissingRole,
    });
    issues.push(
      ...fieldProjection.issues.filter(
        (issue) =>
          issue.code === "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED" ||
          issue.code === "CANDIDATE_ARTIFACT_PURPOSE_INVALID"
      )
    );
    if (artifact.candidateVisible === false || resolution.role === "evaluator_only") {
      continue;
    }
    const reviewException =
      resolution.role === "existing_artifact_to_review" &&
      resolution.existingReviewContractSatisfied;
    const leaves = [
      ...collectTextLeaves(artifact.content),
      ...(typeof artifact.title === "string" && artifact.title.trim()
        ? [{ path: "title", text: artifact.title }]
        : []),
      ...(typeof artifact.description === "string" && artifact.description.trim()
        ? [{ path: "description", text: artifact.description }]
        : []),
      ...(typeof artifact.candidateDescription === "string" &&
      artifact.candidateDescription.trim()
        ? [{ path: "candidateDescription", text: artifact.candidateDescription }]
        : []),
      ...(typeof artifact.fileName === "string" && artifact.fileName.trim()
        ? [{ path: "fileName", text: artifact.fileName }]
        : []),
      ...(typeof artifact.subtype === "string" && artifact.subtype.trim()
        ? [{ path: "subtype", text: artifact.subtype }]
        : []),
      ...(typeof artifact.languageOrFormat === "string" &&
      artifact.languageOrFormat.trim()
        ? [{ path: "languageOrFormat", text: artifact.languageOrFormat }]
        : []),
      ...(typeof artifact.mimeType === "string" && artifact.mimeType.trim()
        ? [{ path: "mimeType", text: artifact.mimeType }]
        : []),
    ];
    const hiddenOverlapPaths = new Set<string>();
    for (const leaf of leaves) {
      if (hiddenTexts.some((hidden) => hasConservativeHiddenOverlap(leaf.text, hidden))) {
        hiddenOverlapPaths.add(leaf.path);
      }
    }
    for (const path of hiddenOverlapPaths) {
      issues.push(
        makeIssue(
          artifact,
          "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP",
          "hidden_overlap",
          resolution.role,
          {
            fieldPath: path,
            safeMessage: "Candidate-visible artifact overlaps hidden evaluator material.",
          }
        )
      );
    }

    if (reviewException) continue;
    const requestedClasses = requestedOutputClassesForArtifact({
      artifactId: artifact.id,
      questions: input.questions,
    });
    const classifiedPaths = collectClassifiedLeafPaths({
      artifactType: artifact.type,
      content: artifact.content,
      requestedClasses,
    });
    for (const leaf of leaves.filter((candidate) =>
      [
        "title",
        "description",
        "candidateDescription",
        "fileName",
        "subtype",
        "languageOrFormat",
        "mimeType",
      ].includes(candidate.path)
    )) {
      const fieldClass = inferredPurposeAwareTextClass(
        leaf.text,
        requestedClasses
      );
      if (fieldClass) classifiedPaths.push({ path: leaf.path, fieldClass });
    }
    for (const question of input.questions) {
      if (question.required === false) continue;
      if (!questionArtifactIds(question).includes(artifact.id)) continue;
      const requestedClasses = questionRequestedClasses(question);
      for (const candidate of classifiedPaths) {
        if (!requestedClasses.has(candidate.fieldClass)) continue;
        issues.push(
          makeIssue(
            artifact,
            "CANDIDATE_ARTIFACT_ANSWER_LEAKAGE",
            "answer_leakage",
            resolution.role,
            {
              fieldPath: candidate.path,
              questionId: question.id,
              safeMessage:
                "Candidate artifact supplies an answer class explicitly required from the candidate.",
            }
          )
        );
      }
    }
  }

  for (const surface of input.candidateSurfaces ?? []) {
    if (!surface.text.trim()) continue;
    if (!hiddenTexts.some((hidden) => hasConservativeHiddenOverlap(surface.text, hidden))) {
      continue;
    }
    issues.push({
      code: "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP",
      artifactId: "",
      artifactType: "candidate_surface",
      assessmentRole: null,
      fieldPath: surface.fieldPath,
      questionId: surface.questionId,
      issueClass: "hidden_overlap",
      safeMessage: "Candidate-visible text overlaps hidden evaluator material.",
    });
  }

  const deduped = Array.from(
    new Map(
      issues.map((issue) => [
        [
          issue.code,
          issue.artifactId,
          issue.fieldPath ?? "",
          issue.questionId ?? "",
        ].join("|"),
        issue,
      ])
    ).values()
  );
  return { ok: deduped.length === 0, issues: deduped };
}
