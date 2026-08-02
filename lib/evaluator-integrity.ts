import {
  normalizeArtifactPolicyText,
  type CandidateProjectedQuestion,
  type CandidateSafeArtifact,
} from "./candidate-artifact-policy";
import {
  buildCandidateArtifactLogicalEvidenceIndex,
  type CandidateArtifactEvidenceSemanticType,
} from "./candidate-artifact-content-contract";
import {
  getArtifactContract,
  resolveNormalizedArtifactContract,
  type ArtifactEvaluatorIndexingMode,
} from "./artifact-contract-registry";
import { classifyLogicalEvidenceIdentifier } from "./logical-evidence-identifier-contract";

export const EVALUATOR_INTEGRITY_VERSION = "evaluator-integrity-v1" as const;

export const EVALUATOR_INTEGRITY_ISSUE_CODES = [
  "EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE",
  "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND",
  "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH",
  "EVALUATOR_EVIDENCE_PLACEHOLDER_ID",
  "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID",
  "EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION",
  "EVALUATOR_EXPECTED_FINDING_UNSUPPORTED",
  "EVALUATOR_RUBRIC_CAPABILITY_MISMATCH",
  "EVALUATOR_RUBRIC_NOT_QUESTION_SPECIFIC",
  "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL",
  "EVALUATOR_RUBRIC_CONTRADICTION",
  "EVALUATOR_DISQUALIFIER_POLARITY_INVALID",
  "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE",
  "EVALUATOR_RUBRIC_CRITERION_COUNT_INVALID",
  "EVALUATOR_RUBRIC_CRITERION_ID_DUPLICATE",
] as const;

export type EvaluatorIntegrityIssueCode =
  (typeof EVALUATOR_INTEGRITY_ISSUE_CODES)[number];

export type EvaluatorEvidenceRef = {
  artifactId: string;
  fieldId: string;
};

export type EvaluatorRubricCriterion = {
  id: string;
  capabilityId: string;
  evidenceRefs: readonly EvaluatorEvidenceRef[];
  strongSignal: string;
  weakSignal: string;
  disqualifyingError: string;
};

export type EvaluatorQuestionRubric = {
  answerSectionId: string;
  measuredCapabilityIds: readonly string[];
  referencedArtifactIds: readonly string[];
  criteria: readonly EvaluatorRubricCriterion[];
};

export type EvaluatorExpectedFinding = {
  id: string;
  requiredEvidenceRefs: readonly EvaluatorEvidenceRef[];
};

export type EvaluatorIntegrityIssue = {
  code: EvaluatorIntegrityIssueCode;
  issueClass:
    | "evidence"
    | "capability"
    | "specificity"
    | "duplicate"
    | "contradiction"
    | "polarity"
    | "rubric_shape";
  answerSectionId?: string;
  criterionId?: string;
  expectedFindingId?: string;
  artifactId?: string;
  fieldId?: string;
  capabilityId?: string;
  signalPair?: "strong_weak" | "strong_disqualifying" | "weak_disqualifying";
  safeMessage: string;
};

export type CandidateEvidenceArtifactIndex = {
  artifactId: string;
  artifactType: string;
  projectedFieldIds: ReadonlySet<string>;
  projectedFieldSemantics: ReadonlyMap<
    string,
    CandidateArtifactEvidenceSemanticType
  >;
  schemaOnlyPropertyNames: ReadonlySet<string>;
};

export type CandidateEvidenceIndex = {
  artifactsById: ReadonlyMap<string, CandidateEvidenceArtifactIndex>;
  questionArtifactIds: ReadonlyMap<string, ReadonlySet<string>>;
};

export type CandidateEvidenceIndexInput = {
  artifacts: readonly (Pick<CandidateSafeArtifact, "id" | "type" | "content"> & {
    candidateVisible?: boolean;
  })[];
  questions?: readonly (Pick<CandidateProjectedQuestion, "id"> & {
    referencedArtifactIds?: readonly string[] | null;
    relevantArtifactIds?: readonly string[] | null;
  })[];
};

export type CandidateEvidenceResolution =
  | {
      ok: true;
      artifact: CandidateEvidenceArtifactIndex;
      ref: EvaluatorEvidenceRef;
    }
  | {
      ok: false;
      issue: EvaluatorIntegrityIssue;
    };

export const EVALUATOR_NEGATION_MARKERS = [
  "değil",
  "olmamak",
  "görmemek",
  "kullanmamak",
  "yapmamak",
  "yok",
  "without",
  "does not",
  "fails to",
  "not",
] as const;

export const EVALUATOR_RUBRIC_OVERLAP_THRESHOLDS = {
  minimumTokens: 6,
  minimumContainment: 0.82,
  minimumJaccard: 0.7,
} as const;

const TRANSPORT_ONLY_FIELD_IDS = new Set([
  "kind",
  "id",
  "fields",
  "columnId",
  "cellValue",
  "cells",
]);

const BEHAVIOR_STOP_WORDS = new Set([
  "a",
  "aday",
  "candidate",
  "the",
  "bir",
  "bu",
  "ve",
  "ile",
  "icin",
  "yalniz",
  "yalnizca",
  "only",
  "does",
  "fails",
  "to",
  "not",
  "without",
  "degil",
  "yok",
]);

const BEHAVIOR_CONCEPTS: ReadonlyArray<{
  id: string;
  pattern: RegExp;
}> = [
  { id: "accessibility", pattern: /\b(?:accessibility|accessible|erisilebilirlik)\b/u },
  { id: "color", pattern: /\b(?:color|colour|contrast|renk|kontrast)\b/u },
  { id: "risk", pattern: /\b(?:risk|riskini|riski)\b/u },
  { id: "evidence", pattern: /\b(?:evidence|artifact|kanit|kaniti|kanitini)\b/u },
  { id: "root_cause", pattern: /\b(?:root cause|kok neden)\b/u },
  { id: "impact", pattern: /\b(?:impact|etki|etkisi|etkisini)\b/u },
  { id: "priority", pattern: /\b(?:priority|severity|oncelik|kritiklik)\b/u },
  { id: "state", pattern: /\b(?:state|durum|transition|gecis)\b/u },
  { id: "api", pattern: /\b(?:api|endpoint|response|yanit)\b/u },
  { id: "test", pattern: /\b(?:test|validation|validasyon|dogrulama)\b/u },
] as const;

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
  if (isPlainObject(value)) return Object.values(value).some(isMeaningful);
  return false;
}

export function normalizeEvaluatorIntegrityText(value: string) {
  return normalizeArtifactPolicyText(value.normalize("NFKC"));
}

export function stableDedupeEvaluatorStrings(values: readonly string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const displayValue = value.trim();
    const identity = normalizeEvaluatorIntegrityText(displayValue);
    if (!identity || seen.has(identity)) continue;
    seen.add(identity);
    result.push(displayValue);
  }
  return result;
}

function uniqueStrings(values: readonly string[]) {
  return Array.from(new Set(values.filter((value) => value.trim().length > 0)));
}

function addProjectedFieldIds(
  value: unknown,
  output: Set<string>,
  parentKey?: string
) {
  if (!isMeaningful(value)) return;
  if (Array.isArray(value)) {
    if (
      parentKey &&
      !TRANSPORT_ONLY_FIELD_IDS.has(parentKey) &&
      classifyLogicalEvidenceIdentifier(parentKey).kind === "concrete_candidate"
    ) {
      output.add(parentKey);
    }
    value.forEach((entry) => addProjectedFieldIds(entry, output));
    return;
  }
  if (!isPlainObject(value)) {
    if (
      parentKey &&
      !TRANSPORT_ONLY_FIELD_IDS.has(parentKey) &&
      classifyLogicalEvidenceIdentifier(parentKey).kind === "concrete_candidate"
    ) {
      output.add(parentKey);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (!isMeaningful(entry)) continue;
    if (
      !TRANSPORT_ONLY_FIELD_IDS.has(key) &&
      classifyLogicalEvidenceIdentifier(key).kind === "concrete_candidate"
    ) {
      output.add(key);
    }
    addProjectedFieldIds(entry, output, key);
  }
}

export function resolveEvaluatorArtifactIndexingStrategy(
  artifactType: unknown
): ArtifactEvaluatorIndexingMode | null {
  const contract =
    getArtifactContract(artifactType) ??
    resolveNormalizedArtifactContract(artifactType);
  return contract?.evidence.evaluator.indexing ?? null;
}

function buildArtifactEvidenceIndex(
  input: CandidateEvidenceIndexInput,
  includeCandidateHidden: boolean
): CandidateEvidenceIndex {
  const artifactsById = new Map<string, CandidateEvidenceArtifactIndex>();
  for (const artifact of input.artifacts) {
    if (!includeCandidateHidden && artifact.candidateVisible === false) continue;
    const projectedFieldIds = new Set<string>();
    const projectedFieldSemantics = new Map<
      string,
      CandidateArtifactEvidenceSemanticType
    >();
    const schemaOnlyPropertyNames = new Set<string>();
    const strategy =
      resolveEvaluatorArtifactIndexingStrategy(artifact.type);
    if (!strategy) continue;
    const logicalIndex = buildCandidateArtifactLogicalEvidenceIndex({
      artifactType: artifact.type,
      content: artifact.content,
    });
    const useLogicalFields =
      strategy === "typed_logical_fields" ||
      (strategy === "state_card_fields_with_generic_fallback" &&
        logicalIndex.fields.length > 0);
    if (useLogicalFields) {
      for (const field of logicalIndex.fields) {
        projectedFieldIds.add(field.fieldId);
        projectedFieldSemantics.set(field.fieldId, field.semanticType);
      }
      for (const propertyName of logicalIndex.schemaOnlyPropertyNames) {
        schemaOnlyPropertyNames.add(propertyName);
      }
    } else if (
      strategy === "generic_projected_fields" ||
      strategy === "state_card_fields_with_generic_fallback"
    ) {
      addProjectedFieldIds(artifact.content, projectedFieldIds);
    }
    artifactsById.set(artifact.id, {
      artifactId: artifact.id,
      artifactType: artifact.type,
      projectedFieldIds,
      projectedFieldSemantics,
      schemaOnlyPropertyNames,
    });
  }

  const questionArtifactIds = new Map<string, ReadonlySet<string>>();
  for (const question of input.questions ?? []) {
    questionArtifactIds.set(
      question.id,
      new Set(
        uniqueStrings([
          ...(question.referencedArtifactIds ?? []),
          ...(question.relevantArtifactIds ?? []),
        ])
      )
    );
  }
  return { artifactsById, questionArtifactIds };
}

export function buildCandidateEvidenceIndex(
  input: CandidateEvidenceIndexInput
): CandidateEvidenceIndex {
  return buildArtifactEvidenceIndex(input, false);
}

/**
 * Evaluator-only adapter. It indexes the same registry-backed typed contracts
 * without treating candidate visibility as evaluator visibility. Callers must
 * never reuse this index for candidate questions, DTOs or presentation.
 */
export function buildEvaluatorArtifactEvidenceIndex(
  input: CandidateEvidenceIndexInput
): CandidateEvidenceIndex {
  return buildArtifactEvidenceIndex(input, true);
}

function evidenceIssue(
  code:
    | "EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE"
    | "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND"
    | "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH",
  ref: EvaluatorEvidenceRef
): EvaluatorIntegrityIssue {
  return {
    code,
    issueClass: "evidence",
    artifactId: ref.artifactId,
    fieldId: ref.fieldId,
    safeMessage:
      code === "EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE"
        ? "Evaluator evidence artifact is not candidate-visible."
        : code === "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH"
          ? "Evaluator evidence points to an API schema property name, not an observed candidate-visible runtime value."
          : "Evaluator evidence field does not exist in the candidate projection.",
  };
}

function placeholderEvidenceIssue(
  code:
    | "EVALUATOR_EVIDENCE_PLACEHOLDER_ID"
    | "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID",
  ref: EvaluatorEvidenceRef
): EvaluatorIntegrityIssue {
  return {
    code,
    issueClass: "evidence",
    artifactId: ref.artifactId,
    fieldId: ref.fieldId,
    safeMessage:
      code === "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID"
        ? "Expected-finding evidence uses a non-concrete logical field identifier."
        : "Evaluator evidence uses a non-concrete logical field identifier.",
  };
}

export function resolveCandidateEvidenceRef(
  index: CandidateEvidenceIndex,
  ref: EvaluatorEvidenceRef
): CandidateEvidenceResolution {
  const artifact = index.artifactsById.get(ref.artifactId);
  if (!artifact) {
    return {
      ok: false,
      issue: evidenceIssue("EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE", ref),
    };
  }
  if (!artifact.projectedFieldIds.has(ref.fieldId)) {
    const normalizedFieldId = normalizeEvaluatorIntegrityText(ref.fieldId);
    if (
      Array.from(artifact.schemaOnlyPropertyNames).some(
        (candidate) =>
          normalizeEvaluatorIntegrityText(candidate) === normalizedFieldId
      )
    ) {
      return {
        ok: false,
        issue: evidenceIssue(
          "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH",
          ref
        ),
      };
    }
    return {
      ok: false,
      issue: evidenceIssue("EVALUATOR_EVIDENCE_FIELD_NOT_FOUND", ref),
    };
  }
  return { ok: true, artifact, ref };
}

function canonicalBehaviorToken(token: string) {
  const withoutTurkishNegation = token
    .replace(/(?:ma|me)(?:mak|mek|masi|mesi|z|di|mis)?$/u, "")
    .replace(/(?:maz|mez)$/u, "");
  if (withoutTurkishNegation.length >= 3) return withoutTurkishNegation;
  if (token.length > 4 && token.endsWith("s")) return token.slice(0, -1);
  return token;
}

function behaviorTokenSet(value: string) {
  return new Set(
    normalizeEvaluatorIntegrityText(value)
      .split(" ")
      .map(canonicalBehaviorToken)
      .filter((token) => token.length >= 2 && !BEHAVIOR_STOP_WORDS.has(token))
  );
}

function overlapMetrics(left: ReadonlySet<string>, right: ReadonlySet<string>) {
  let intersection = 0;
  for (const token of left) if (right.has(token)) intersection += 1;
  const smaller = Math.min(left.size, right.size);
  const union = new Set([...left, ...right]).size;
  return {
    intersection,
    containment: smaller > 0 ? intersection / smaller : 0,
    jaccard: union > 0 ? intersection / union : 0,
    smaller,
  };
}

function hasHighConfidenceBehaviorOverlap(left: string, right: string) {
  const metrics = overlapMetrics(behaviorTokenSet(left), behaviorTokenSet(right));
  return (
    metrics.smaller >= EVALUATOR_RUBRIC_OVERLAP_THRESHOLDS.minimumTokens &&
    metrics.containment >=
      EVALUATOR_RUBRIC_OVERLAP_THRESHOLDS.minimumContainment &&
    metrics.jaccard >= EVALUATOR_RUBRIC_OVERLAP_THRESHOLDS.minimumJaccard
  );
}

function behaviorConceptSet(value: string) {
  const normalized = normalizeEvaluatorIntegrityText(value);
  return new Set(
    BEHAVIOR_CONCEPTS.filter(({ pattern }) => pattern.test(normalized)).map(
      ({ id }) => id
    )
  );
}

function hasSameControlledBehavior(left: string, right: string) {
  const concepts = overlapMetrics(
    behaviorConceptSet(left),
    behaviorConceptSet(right)
  );
  return (
    concepts.intersection >= 2 &&
    concepts.containment >= 0.8 &&
    concepts.jaccard >= 0.66
  );
}

export function evaluatorNegationMarkers(value: string) {
  const normalized = normalizeEvaluatorIntegrityText(value);
  const markers = new Set<string>();
  for (const marker of EVALUATOR_NEGATION_MARKERS) {
    const normalizedMarker = normalizeEvaluatorIntegrityText(marker);
    if (
      normalizedMarker &&
      new RegExp(`(?:^| )${normalizedMarker.replace(/ /g, "\\s+")}(?: |$)`, "u").test(
        normalized
      )
    ) {
      markers.add(marker);
    }
  }
  for (const token of normalized.split(" ")) {
    if (/(?:ma|me)(?:mak|mek|masi|mesi|z)$/u.test(token)) {
      markers.add("turkish_morphological_negation");
    }
  }
  return Array.from(markers);
}

function signalIssue(input: {
  code:
    | "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL"
    | "EVALUATOR_RUBRIC_CONTRADICTION"
    | "EVALUATOR_DISQUALIFIER_POLARITY_INVALID";
  criterionId: string;
  answerSectionId?: string;
  signalPair: EvaluatorIntegrityIssue["signalPair"];
}): EvaluatorIntegrityIssue {
  const issueClass =
    input.code === "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL"
      ? "duplicate"
      : input.code === "EVALUATOR_RUBRIC_CONTRADICTION"
        ? "contradiction"
        : "polarity";
  return {
    code: input.code,
    issueClass,
    criterionId: input.criterionId,
    answerSectionId: input.answerSectionId,
    signalPair: input.signalPair,
    safeMessage:
      input.code === "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL"
        ? "Rubric signal roles contain the same normalized behavior."
        : input.code === "EVALUATOR_RUBRIC_CONTRADICTION"
          ? "Strong and disqualifying signals describe a contradictory behavior contract."
          : "Disqualifying signal uses unsafe polarity for the same rewarded behavior.",
  };
}

export function validateRubricCriterionSignals(
  criterion: EvaluatorRubricCriterion,
  options: { answerSectionId?: string } = {}
) {
  const issues: EvaluatorIntegrityIssue[] = [];
  const pairs = [
    ["strong_weak", criterion.strongSignal, criterion.weakSignal],
    [
      "strong_disqualifying",
      criterion.strongSignal,
      criterion.disqualifyingError,
    ],
    [
      "weak_disqualifying",
      criterion.weakSignal,
      criterion.disqualifyingError,
    ],
  ] as const;
  for (const [signalPair, left, right] of pairs) {
    if (
      normalizeEvaluatorIntegrityText(left) ===
      normalizeEvaluatorIntegrityText(right)
    ) {
      issues.push(
        signalIssue({
          code: "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL",
          criterionId: criterion.id,
          answerSectionId: options.answerSectionId,
          signalPair,
        })
      );
    }
  }

  const strong = criterion.strongSignal;
  const disqualifying = criterion.disqualifyingError;
  const exactSame =
    normalizeEvaluatorIntegrityText(strong) ===
    normalizeEvaluatorIntegrityText(disqualifying);
  const highOverlap = hasHighConfidenceBehaviorOverlap(strong, disqualifying);
  const sameControlledBehavior = hasSameControlledBehavior(strong, disqualifying);
  const lexicalBehaviorOverlap = overlapMetrics(
    behaviorTokenSet(strong),
    behaviorTokenSet(disqualifying)
  );
  const sameBehaviorForPolarity =
    sameControlledBehavior ||
    (lexicalBehaviorOverlap.intersection >= 2 &&
      lexicalBehaviorOverlap.containment >= 0.66);
  const disqualifyingNegations = evaluatorNegationMarkers(disqualifying);
  const unsafePolarity =
    disqualifyingNegations.length > 0 &&
    (exactSame || highOverlap || sameBehaviorForPolarity);

  if (exactSame || highOverlap || unsafePolarity) {
    issues.push(
      signalIssue({
        code: "EVALUATOR_RUBRIC_CONTRADICTION",
        criterionId: criterion.id,
        answerSectionId: options.answerSectionId,
        signalPair: "strong_disqualifying",
      })
    );
  }
  if (unsafePolarity) {
    issues.push(
      signalIssue({
        code: "EVALUATOR_DISQUALIFIER_POLARITY_INVALID",
        criterionId: criterion.id,
        answerSectionId: options.answerSectionId,
        signalPair: "strong_disqualifying",
      })
    );
  }
  return { ok: issues.length === 0, issues: dedupeEvaluatorIntegrityIssues(issues) };
}

export function validateEvaluatorSignalCollections(input: {
  strongSignals: readonly string[];
  weakSignals: readonly string[];
  disqualifyingErrors: readonly string[];
  criterionId?: string;
}) {
  const issues: EvaluatorIntegrityIssue[] = [];
  const criterionId = input.criterionId ?? "package_evaluator_guidance";
  const collections = [
    ["strong_weak", input.strongSignals, input.weakSignals],
    [
      "strong_disqualifying",
      input.strongSignals,
      input.disqualifyingErrors,
    ],
    [
      "weak_disqualifying",
      input.weakSignals,
      input.disqualifyingErrors,
    ],
  ] as const;
  for (const [signalPair, leftSignals, rightSignals] of collections) {
    for (const left of leftSignals) {
      for (const right of rightSignals) {
        if (
          normalizeEvaluatorIntegrityText(left) ===
          normalizeEvaluatorIntegrityText(right)
        ) {
          issues.push(
            signalIssue({
              code: "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL",
              criterionId,
              signalPair,
            })
          );
        }
      }
    }
  }
  for (const [strongIndex, strongSignal] of input.strongSignals.entries()) {
    for (const [errorIndex, disqualifyingError] of
      input.disqualifyingErrors.entries()) {
      issues.push(
        ...validateRubricCriterionSignals({
          id: `${criterionId}_${strongIndex + 1}_${errorIndex + 1}`,
          capabilityId: "package_guidance",
          evidenceRefs: [],
          strongSignal,
          weakSignal: `Weak package guidance behavior ${strongIndex + 1}-${errorIndex + 1} is incomplete.`,
          disqualifyingError,
        }).issues
      );
    }
  }
  const deduped = dedupeEvaluatorIntegrityIssues(issues);
  return { ok: deduped.length === 0, issues: deduped };
}

function criterionBehaviorIdentity(criterion: EvaluatorRubricCriterion) {
  return [
    criterion.strongSignal,
    criterion.weakSignal,
    criterion.disqualifyingError,
  ]
    .map(normalizeEvaluatorIntegrityText)
    .join("|");
}

function criterionIdentity(criterion: EvaluatorRubricCriterion) {
  const evidence = criterion.evidenceRefs
    .map((ref) => `${ref.artifactId}:${ref.fieldId}`)
    .sort()
    .join(",");
  return [
    criterion.capabilityId,
    evidence,
    criterionBehaviorIdentity(criterion),
  ].join("::");
}

function sectionDimensionIdentities(section: EvaluatorQuestionRubric) {
  const identities = new Set<string>();
  for (const criterion of section.criteria) {
    identities.add(`capability:${criterion.capabilityId}`);
    identities.add(`behavior:${criterionBehaviorIdentity(criterion)}`);
    for (const ref of criterion.evidenceRefs) {
      identities.add(`evidence:${ref.artifactId}:${ref.fieldId}`);
    }
  }
  return identities;
}

export function validateQuestionRubricSpecificity(
  sections: readonly EvaluatorQuestionRubric[]
) {
  const issues: EvaluatorIntegrityIssue[] = [];
  if (sections.length <= 1) return { ok: true, issues };

  const completeSignatures = sections.map((section) =>
    section.criteria.map(criterionIdentity).sort().join("||")
  );
  if (
    completeSignatures[0] &&
    completeSignatures.every((signature) => signature === completeSignatures[0])
  ) {
    for (const section of sections) {
      issues.push({
        code: "EVALUATOR_RUBRIC_NOT_QUESTION_SPECIFIC",
        issueClass: "specificity",
        answerSectionId: section.answerSectionId,
        safeMessage:
          "The same complete rubric criteria set is reused across answer sections.",
      });
    }
    return { ok: false, issues };
  }

  const dimensions = sections.map(sectionDimensionIdentities);
  sections.forEach((section, sectionIndex) => {
    const hasSectionSpecificDimension = Array.from(dimensions[sectionIndex]).some(
      (identity) =>
        dimensions.every(
          (other, otherIndex) =>
            otherIndex === sectionIndex || !other.has(identity)
        )
    );
    if (!hasSectionSpecificDimension) {
      issues.push({
        code: "EVALUATOR_RUBRIC_NOT_QUESTION_SPECIFIC",
        issueClass: "specificity",
        answerSectionId: section.answerSectionId,
        safeMessage:
          "Answer section has no section-specific capability, evidence, or behavior criterion.",
      });
    }
  });
  return { ok: issues.length === 0, issues };
}

function validateCrossCriterionSignalConsistency(
  sections: readonly EvaluatorQuestionRubric[]
) {
  const entries = sections.flatMap((section) =>
    section.criteria.map((criterion) => ({
      answerSectionId: section.answerSectionId,
      criterion,
    }))
  );
  const issues: EvaluatorIntegrityIssue[] = [];
  for (const [strongIndex, strongEntry] of entries.entries()) {
    for (const [otherIndex, otherEntry] of entries.entries()) {
      if (strongIndex === otherIndex) continue;
      const criterionId = `${strongEntry.criterion.id}/${otherEntry.criterion.id}`;
      if (
        normalizeEvaluatorIntegrityText(strongEntry.criterion.strongSignal) ===
        normalizeEvaluatorIntegrityText(otherEntry.criterion.weakSignal)
      ) {
        issues.push(
          signalIssue({
            code: "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL",
            criterionId,
            answerSectionId: otherEntry.answerSectionId,
            signalPair: "strong_weak",
          })
        );
      }
      const strongVsDisqualifying = validateRubricCriterionSignals(
        {
          id: criterionId,
          capabilityId: strongEntry.criterion.capabilityId,
          evidenceRefs: [],
          strongSignal: strongEntry.criterion.strongSignal,
          weakSignal: `Distinct incomplete response placeholder ${strongIndex}-${otherIndex}.`,
          disqualifyingError: otherEntry.criterion.disqualifyingError,
        },
        { answerSectionId: otherEntry.answerSectionId }
      ).issues.filter(
        (issue) =>
          issue.signalPair === "strong_disqualifying" &&
          (issue.code === "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL" ||
            issue.code === "EVALUATOR_RUBRIC_CONTRADICTION" ||
            issue.code === "EVALUATOR_DISQUALIFIER_POLARITY_INVALID")
      );
      issues.push(...strongVsDisqualifying);
      if (
        normalizeEvaluatorIntegrityText(strongEntry.criterion.weakSignal) ===
        normalizeEvaluatorIntegrityText(otherEntry.criterion.disqualifyingError)
      ) {
        issues.push(
          signalIssue({
            code: "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL",
            criterionId,
            answerSectionId: otherEntry.answerSectionId,
            signalPair: "weak_disqualifying",
          })
        );
      }
    }
  }
  return dedupeEvaluatorIntegrityIssues(issues);
}

export function validateQuestionRubricEvidence(input: {
  index: CandidateEvidenceIndex;
  question: EvaluatorQuestionRubric;
}) {
  const issues: EvaluatorIntegrityIssue[] = [];
  const questionArtifactIds =
    input.index.questionArtifactIds.get(input.question.answerSectionId) ??
    new Set(input.question.referencedArtifactIds);
  const measuredCapabilityIds = new Set(input.question.measuredCapabilityIds);
  if (input.question.criteria.length === 0) {
    issues.push({
      code: "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE",
      issueClass: "rubric_shape",
      answerSectionId: input.question.answerSectionId,
      safeMessage: "Answer section has no authoritative question-specific rubric.",
    });
  }
  if (input.question.criteria.length < 1 || input.question.criteria.length > 4) {
    issues.push({
      code: "EVALUATOR_RUBRIC_CRITERION_COUNT_INVALID",
      issueClass: "rubric_shape",
      answerSectionId: input.question.answerSectionId,
      safeMessage: "Answer section rubric must contain between one and four criteria.",
    });
  }
  const criterionIds = new Set<string>();
  for (const criterion of input.question.criteria) {
    if (criterionIds.has(criterion.id)) {
      issues.push({
        code: "EVALUATOR_RUBRIC_CRITERION_ID_DUPLICATE",
        issueClass: "rubric_shape",
        answerSectionId: input.question.answerSectionId,
        criterionId: criterion.id,
        safeMessage: "Rubric criterion ID is not unique within the answer section.",
      });
    }
    criterionIds.add(criterion.id);
    if (!measuredCapabilityIds.has(criterion.capabilityId)) {
      issues.push({
        code: "EVALUATOR_RUBRIC_CAPABILITY_MISMATCH",
        issueClass: "capability",
        answerSectionId: input.question.answerSectionId,
        criterionId: criterion.id,
        capabilityId: criterion.capabilityId,
        safeMessage:
          "Rubric criterion capability is outside the question measurement contract.",
      });
    }
    for (const ref of criterion.evidenceRefs) {
      if (classifyLogicalEvidenceIdentifier(ref.fieldId).kind !== "concrete_candidate") {
        issues.push({
          ...placeholderEvidenceIssue(
            "EVALUATOR_EVIDENCE_PLACEHOLDER_ID",
            ref
          ),
          answerSectionId: input.question.answerSectionId,
          criterionId: criterion.id,
        });
        continue;
      }
      const resolution = resolveCandidateEvidenceRef(input.index, ref);
      if (!resolution.ok) {
        issues.push({
          ...resolution.issue,
          answerSectionId: input.question.answerSectionId,
          criterionId: criterion.id,
        });
        continue;
      }
      if (!questionArtifactIds.has(ref.artifactId)) {
        issues.push({
          code: "EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION",
          issueClass: "evidence",
          answerSectionId: input.question.answerSectionId,
          criterionId: criterion.id,
          artifactId: ref.artifactId,
          fieldId: ref.fieldId,
          safeMessage:
            "Rubric evidence artifact is not referenced by its answer section.",
        });
      }
    }
    issues.push(
      ...validateRubricCriterionSignals(criterion, {
        answerSectionId: input.question.answerSectionId,
      }).issues
    );
  }
  return { ok: issues.length === 0, issues: dedupeEvaluatorIntegrityIssues(issues) };
}

export function validateExpectedFindingEvidence(input: {
  index: CandidateEvidenceIndex;
  expectedFinding: EvaluatorExpectedFinding;
}) {
  const issues: EvaluatorIntegrityIssue[] = [];
  for (const ref of input.expectedFinding.requiredEvidenceRefs) {
    if (classifyLogicalEvidenceIdentifier(ref.fieldId).kind !== "concrete_candidate") {
      issues.push({
        ...placeholderEvidenceIssue(
          "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID",
          ref
        ),
        expectedFindingId: input.expectedFinding.id,
      });
      continue;
    }
    const resolution = resolveCandidateEvidenceRef(input.index, ref);
    if (!resolution.ok) {
      issues.push({
        ...resolution.issue,
        expectedFindingId: input.expectedFinding.id,
      });
    }
  }
  if (
    input.expectedFinding.requiredEvidenceRefs.length === 0 ||
    issues.length > 0
  ) {
    issues.push({
      code: "EVALUATOR_EXPECTED_FINDING_UNSUPPORTED",
      issueClass: "evidence",
      expectedFindingId: input.expectedFinding.id,
      safeMessage:
        "Expected finding is not fully supported by candidate-projected evidence.",
    });
  }
  return { ok: issues.length === 0, issues: dedupeEvaluatorIntegrityIssues(issues) };
}

export function validateEvaluatorEvidenceContract(input: {
  index: CandidateEvidenceIndex;
  expectedFindingIndex?: CandidateEvidenceIndex;
  questions: readonly EvaluatorQuestionRubric[];
  expectedFindings: readonly EvaluatorExpectedFinding[];
}) {
  const issues: EvaluatorIntegrityIssue[] = [
    ...input.questions.flatMap((question) =>
      validateQuestionRubricEvidence({ index: input.index, question }).issues
    ),
    ...validateQuestionRubricSpecificity(input.questions).issues,
    ...validateCrossCriterionSignalConsistency(input.questions),
    ...input.expectedFindings.flatMap((expectedFinding) =>
      validateExpectedFindingEvidence({
        index: input.expectedFindingIndex ?? input.index,
        expectedFinding,
      }).issues
    ),
  ];
  const criterionOwners = new Map<string, string>();
  for (const question of input.questions) {
    for (const criterion of question.criteria) {
      const existingOwner = criterionOwners.get(criterion.id);
      if (existingOwner && existingOwner !== question.answerSectionId) {
        issues.push({
          code: "EVALUATOR_RUBRIC_CRITERION_ID_DUPLICATE",
          issueClass: "rubric_shape",
          answerSectionId: question.answerSectionId,
          criterionId: criterion.id,
          safeMessage:
            "Rubric criterion ID is not unique across the evaluator package.",
        });
      } else {
        criterionOwners.set(criterion.id, question.answerSectionId);
      }
    }
  }
  const deduped = dedupeEvaluatorIntegrityIssues(issues);
  return { ok: deduped.length === 0, issues: deduped };
}

export function dedupeEvaluatorIntegrityIssues(
  issues: readonly EvaluatorIntegrityIssue[]
) {
  return Array.from(
    new Map(
      issues.map((issue) => [
        [
          issue.code,
          issue.answerSectionId ?? "",
          issue.criterionId ?? "",
          issue.expectedFindingId ?? "",
          issue.artifactId ?? "",
          issue.fieldId ?? "",
          issue.capabilityId ?? "",
          issue.signalPair ?? "",
        ].join("|"),
        issue,
      ])
    ).values()
  );
}
