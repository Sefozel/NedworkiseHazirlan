import {
  buildCandidateEvidenceIndex,
  resolveCandidateEvidenceRef,
  stableDedupeEvaluatorStrings as stableDedupeEvaluatorStringsShared,
} from "./evaluator-integrity";

export const EVALUATOR_EXECUTION_BOUNDARY_VERSION =
  "evaluator-execution-boundary-v1" as const;
export const EVALUATOR_INTEGRITY_CONTRACT_VERSION =
  "evaluator-integrity-v1" as const;

export const EVALUATOR_EXECUTION_ERROR_CODES = [
  "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE",
  "EVALUATOR_CONTRACT_UNAVAILABLE",
] as const;

export type EvaluatorExecutionErrorCode =
  (typeof EVALUATOR_EXECUTION_ERROR_CODES)[number];

export const EVALUATOR_REQUIRED_ACTION =
  "REGENERATE_SCENARIO_PACKAGE" as const;

export type EvaluatorEvidenceRef = {
  artifactId: string;
  fieldId: string;
};

export type EvaluatorRubricCriterion = {
  id: string;
  capabilityId: string;
  evidenceRefs: EvaluatorEvidenceRef[];
  strongSignal: string;
  weakSignal: string;
  disqualifyingError: string;
};

export type EvaluatorSectionRubric = {
  answerSectionId: string;
  measuredCapabilityIds: string[];
  criteria: EvaluatorRubricCriterion[];
};

export type SectionScopedCandidateAnswer = {
  answerSectionId: string;
  candidatePackHash: string;
  value: string;
  parts?: Readonly<Record<string, string>>;
};

export type SectionScopedEvidenceMapEntry = {
  artifactId: string;
  fieldIds: string[];
  expectedUse?: string;
};

export type SectionScopedEvaluatorInput = {
  boundaryVersion: typeof EVALUATOR_EXECUTION_BOUNDARY_VERSION;
  evaluatorContractVersion: typeof EVALUATOR_INTEGRITY_CONTRACT_VERSION;
  evaluatorPackVersion: "scenario-work-pack-evaluation-v3";
  caseId: string;
  caseHash: string;
  candidatePackHash: string;
  answerSectionId: string;
  candidateAnswer: {
    value: string;
    parts?: Record<string, string>;
  };
  sectionRubric: EvaluatorSectionRubric;
  evidenceMap: SectionScopedEvidenceMapEntry[];
};

export type EvaluatorContractUnavailableResponse = {
  code: EvaluatorExecutionErrorCode;
  requiredAction: typeof EVALUATOR_REQUIRED_ACTION;
};

export class EvaluatorExecutionBoundaryError extends Error {
  readonly code: EvaluatorExecutionErrorCode;
  readonly requiredAction = EVALUATOR_REQUIRED_ACTION;

  constructor(code: EvaluatorExecutionErrorCode) {
    super(
      code === "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE"
        ? "The requested evaluator section rubric is unavailable."
        : "The evaluator contract is unavailable."
    );
    this.name = "EvaluatorExecutionBoundaryError";
    this.code = code;
  }
}

export function isEvaluatorExecutionBoundaryError(
  value: unknown
): value is EvaluatorExecutionBoundaryError {
  return value instanceof EvaluatorExecutionBoundaryError;
}

/**
 * Safe response for an API boundary. It deliberately excludes hashes, rubric
 * text and internal validation detail.
 */
export function evaluatorContractUnavailableResponse(
  error: EvaluatorExecutionBoundaryError
): EvaluatorContractUnavailableResponse {
  return {
    code: error.code,
    requiredAction: error.requiredAction,
  };
}

/**
 * Builds the only payload an automated section evaluator may receive. The
 * full evaluator package is intentionally not returned: other sections,
 * package-level hidden guidance and unrelated evidence remain outside the
 * provider boundary.
 */
export function buildSectionScopedEvaluatorInput(input: {
  evaluatorPack: unknown;
  candidatePack: unknown;
  candidateAnswer: SectionScopedCandidateAnswer;
}): SectionScopedEvaluatorInput {
  const evaluatorPack = asRecord(input.evaluatorPack);
  if (
    !evaluatorPack ||
    evaluatorPack.version !== "scenario-work-pack-evaluation-v3"
  ) {
    throw new EvaluatorExecutionBoundaryError(
      "EVALUATOR_CONTRACT_UNAVAILABLE"
    );
  }

  const candidatePack = asRecord(input.candidatePack);
  if (!candidatePack || candidatePack.version !== "scenario-work-pack-v2") {
    throw new EvaluatorExecutionBoundaryError(
      "EVALUATOR_CONTRACT_UNAVAILABLE"
    );
  }

  const caseId = requiredString(evaluatorPack.caseId);
  const caseHash = requiredString(evaluatorPack.caseHash);
  const candidatePackHash = requiredString(evaluatorPack.candidatePackHash);
  const evaluatorContractVersion = evaluatorPack.evaluatorContractVersion;
  const publicCaseId = requiredString(candidatePack.caseId);
  const publicCaseHash = requiredString(candidatePack.caseHash);
  const publicPackHash = requiredString(candidatePack.packHash);
  if (
    !caseId ||
    !caseHash ||
    !candidatePackHash ||
    evaluatorContractVersion !== EVALUATOR_INTEGRITY_CONTRACT_VERSION ||
    !publicCaseId ||
    !publicCaseHash ||
    !publicPackHash ||
    caseId !== publicCaseId ||
    caseHash !== publicCaseHash ||
    candidatePackHash !== publicPackHash ||
    input.candidateAnswer.candidatePackHash !== publicPackHash
  ) {
    throw new EvaluatorExecutionBoundaryError(
      "EVALUATOR_CONTRACT_UNAVAILABLE"
    );
  }

  const requestedSectionId = input.candidateAnswer.answerSectionId.trim();
  if (!requestedSectionId) {
    throw new EvaluatorExecutionBoundaryError(
      "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE"
    );
  }
  const candidateSections = records(candidatePack.answerSections).filter(
    (section) => requiredString(section.id) === requestedSectionId
  );
  const sectionRubrics = records(evaluatorPack.answerSectionRubric).filter(
    (rubric) => requiredString(rubric.answerSectionId) === requestedSectionId
  );
  if (candidateSections.length !== 1 || sectionRubrics.length !== 1) {
    throw new EvaluatorExecutionBoundaryError(
      "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE"
    );
  }

  const section = candidateSections[0];
  const sectionRubric = parseSectionRubric(sectionRubrics[0]);
  if (!sectionRubric || sectionRubric.criteria.length < 1) {
    throw new EvaluatorExecutionBoundaryError(
      "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE"
    );
  }
  if (sectionRubric.criteria.length > 4) {
    throw new EvaluatorExecutionBoundaryError(
      "EVALUATOR_CONTRACT_UNAVAILABLE"
    );
  }

  const sectionArtifactIds = new Set(
    stringArray(
      Array.isArray(section.relevantArtifactIds)
        ? section.relevantArtifactIds
        : section.referencedArtifactIds
    )
  );
  const candidateArtifactIds = new Set(
    records(candidatePack.artifacts)
      .filter((artifact) => artifact.candidateVisible !== false)
      .map((artifact) => requiredString(artifact.id))
      .filter((value): value is string => Boolean(value))
  );
  const candidateEvidenceIndex = buildCandidateEvidenceIndex({
    artifacts: records(candidatePack.artifacts).flatMap((artifact) => {
      const id = requiredString(artifact.id);
      const type = requiredString(artifact.type);
      if (!id || !type || !("content" in artifact)) return [];
      return [
        {
          id,
          type,
          content: artifact.content,
          candidateVisible: artifact.candidateVisible !== false,
        },
      ];
    }),
    questions: records(candidatePack.answerSections).flatMap((candidateSection) => {
      const id = requiredString(candidateSection.id);
      if (!id) return [];
      return [
        {
          id,
          relevantArtifactIds: stringArray(
            candidateSection.relevantArtifactIds
          ),
        },
      ];
    }),
  });

  const fieldIdsByArtifactId = new Map<string, string[]>();
  for (const criterion of sectionRubric.criteria) {
    if (criterion.evidenceRefs.length === 0) {
      throw new EvaluatorExecutionBoundaryError(
        "EVALUATOR_CONTRACT_UNAVAILABLE"
      );
    }
    for (const evidenceRef of criterion.evidenceRefs) {
      if (
        !sectionArtifactIds.has(evidenceRef.artifactId) ||
        !candidateArtifactIds.has(evidenceRef.artifactId) ||
        !resolveCandidateEvidenceRef(candidateEvidenceIndex, evidenceRef).ok
      ) {
        throw new EvaluatorExecutionBoundaryError(
          "EVALUATOR_CONTRACT_UNAVAILABLE"
        );
      }
      const fieldIds = fieldIdsByArtifactId.get(evidenceRef.artifactId) ?? [];
      fieldIdsByArtifactId.set(
        evidenceRef.artifactId,
        stableDedupeEvaluatorStrings([...fieldIds, evidenceRef.fieldId])
      );
    }
  }

  const artifactEvidenceEntries = records(evaluatorPack.artifactEvidenceMap);
  const evidenceMap: SectionScopedEvidenceMapEntry[] = [];
  for (const [artifactId, fieldIds] of fieldIdsByArtifactId) {
    const matches = artifactEvidenceEntries.filter(
      (entry) => requiredString(entry.artifactId) === artifactId
    );
    if (matches.length !== 1) {
      throw new EvaluatorExecutionBoundaryError(
        "EVALUATOR_CONTRACT_UNAVAILABLE"
      );
    }
    const visibleFieldIds = new Set(
      stringArray(matches[0].visibleFieldIds)
    );
    const answerSectionIds = new Set(
      stringArray(matches[0].answerSectionIds)
    );
    if (
      !answerSectionIds.has(requestedSectionId) ||
      fieldIds.some((fieldId) => !visibleFieldIds.has(fieldId))
    ) {
      throw new EvaluatorExecutionBoundaryError(
        "EVALUATOR_CONTRACT_UNAVAILABLE"
      );
    }
    const expectedUse = requiredString(matches[0].expectedUse);
    evidenceMap.push({
      artifactId,
      fieldIds,
      ...(expectedUse ? { expectedUse } : {}),
    });
  }

  return {
    boundaryVersion: EVALUATOR_EXECUTION_BOUNDARY_VERSION,
    evaluatorContractVersion: EVALUATOR_INTEGRITY_CONTRACT_VERSION,
    evaluatorPackVersion: "scenario-work-pack-evaluation-v3",
    caseId,
    caseHash,
    candidatePackHash,
    answerSectionId: requestedSectionId,
    candidateAnswer: {
      value: input.candidateAnswer.value,
      ...(input.candidateAnswer.parts
        ? { parts: { ...input.candidateAnswer.parts } }
        : {}),
    },
    sectionRubric,
    evidenceMap,
  };
}

/**
 * Provider-agnostic execution boundary. Validation and narrowing finish before
 * the provider callback can run, so invalid or legacy contracts make zero
 * evaluation calls.
 */
export async function executeSectionScopedEvaluation<Result>(input: {
  evaluatorPack: unknown;
  candidatePack: unknown;
  candidateAnswer: SectionScopedCandidateAnswer;
  evaluate: (input: SectionScopedEvaluatorInput) => Promise<Result> | Result;
}): Promise<Result> {
  const providerInput = buildSectionScopedEvaluatorInput(input);
  return input.evaluate(providerInput);
}

export const LEGACY_EVALUATOR_INTEGRITY_MODE =
  "legacy_global_rubric" as const;
export const LEGACY_EVALUATOR_UNSAFE_REASON =
  "EVALUATOR_LEGACY_CONTRACT_UNSAFE" as const;

export type LegacyEvaluatorIntegrityIssueCode =
  | "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL"
  | "EVALUATOR_RUBRIC_CONTRADICTION";

export type LegacyEvaluatorReadiness = {
  evaluatorIntegrityMode: typeof LEGACY_EVALUATOR_INTEGRITY_MODE;
  evaluatorReady: false;
  reason: typeof LEGACY_EVALUATOR_UNSAFE_REASON;
  duplicateAlternativesRemoved: number;
  contradictionCount: number;
  integrityIssueCodes: LegacyEvaluatorIntegrityIssueCode[];
  questionSpecificRubrics: null;
  readOnlyEvaluatorPack: Record<string, unknown>;
  scoringBlock: {
    code: "EVALUATOR_CONTRACT_UNAVAILABLE";
    requiredAction: typeof EVALUATOR_REQUIRED_ACTION;
  };
};

/**
 * Read-time-only compatibility for evaluator v2. It never manufactures v3
 * criteria and never marks a global legacy rubric ready for automated scoring.
 */
export function adaptLegacyEvaluatorV2ForRead(
  value: unknown
): LegacyEvaluatorReadiness {
  const evaluatorPack = asRecord(value);
  if (
    !evaluatorPack ||
    evaluatorPack.version !== "scenario-work-pack-evaluation-v2"
  ) {
    throw new EvaluatorExecutionBoundaryError(
      "EVALUATOR_CONTRACT_UNAVAILABLE"
    );
  }

  const originalAlternatives = stringArray(evaluatorPack.acceptableAlternatives);
  const acceptableAlternatives = stableDedupeEvaluatorStrings(
    originalAlternatives
  );
  const integrityIssueCodes = inspectLegacyRubricIntegrity(evaluatorPack);
  const contradictionCount = integrityIssueCodes.filter(
    (code) => code === "EVALUATOR_RUBRIC_CONTRADICTION"
  ).length;

  return {
    evaluatorIntegrityMode: LEGACY_EVALUATOR_INTEGRITY_MODE,
    evaluatorReady: false,
    reason: LEGACY_EVALUATOR_UNSAFE_REASON,
    duplicateAlternativesRemoved:
      originalAlternatives.length - acceptableAlternatives.length,
    contradictionCount,
    integrityIssueCodes,
    questionSpecificRubrics: null,
    readOnlyEvaluatorPack: {
      ...evaluatorPack,
      acceptableAlternatives,
    },
    scoringBlock: {
      code: "EVALUATOR_CONTRACT_UNAVAILABLE",
      requiredAction: EVALUATOR_REQUIRED_ACTION,
    },
  };
}

/** Stable, punctuation-insensitive exact dedupe retaining first wording. */
export function stableDedupeEvaluatorStrings(
  values: readonly string[]
): string[] {
  return stableDedupeEvaluatorStringsShared(values);
}

function parseSectionRubric(value: Record<string, unknown>) {
  const answerSectionId = requiredString(value.answerSectionId);
  const measuredCapabilityIds = stringArray(value.measuredCapabilityIds);
  if (
    !answerSectionId ||
    measuredCapabilityIds.length === 0 ||
    !Array.isArray(value.criteria)
  ) {
    return null;
  }
  const measuredCapabilities = new Set(measuredCapabilityIds);
  const criteria: EvaluatorRubricCriterion[] = [];
  const criterionIds = new Set<string>();
  for (const rawCriterion of value.criteria) {
    const criterion = asRecord(rawCriterion);
    if (!criterion) return null;
    const id = requiredString(criterion.id);
    const capabilityId = requiredString(criterion.capabilityId);
    const strongSignal = requiredString(criterion.strongSignal);
    const weakSignal = requiredString(criterion.weakSignal);
    const disqualifyingError = requiredString(criterion.disqualifyingError);
    if (
      !id ||
      !capabilityId ||
      !strongSignal ||
      !weakSignal ||
      !disqualifyingError ||
      criterionIds.has(id) ||
      !measuredCapabilities.has(capabilityId) ||
      !Array.isArray(criterion.evidenceRefs)
    ) {
      return null;
    }
    criterionIds.add(id);
    const evidenceRefs: EvaluatorEvidenceRef[] = [];
    const seenRefs = new Set<string>();
    for (const rawRef of criterion.evidenceRefs) {
      const ref = asRecord(rawRef);
      const artifactId = requiredString(ref?.artifactId);
      const fieldId = requiredString(ref?.fieldId);
      if (!artifactId || !fieldId) return null;
      const refKey = `${artifactId}\u0000${fieldId}`;
      if (seenRefs.has(refKey)) continue;
      seenRefs.add(refKey);
      evidenceRefs.push({ artifactId, fieldId });
    }
    criteria.push({
      id,
      capabilityId,
      evidenceRefs,
      strongSignal,
      weakSignal,
      disqualifyingError,
    });
  }
  return { answerSectionId, measuredCapabilityIds, criteria };
}

function inspectLegacyRubricIntegrity(
  evaluatorPack: Record<string, unknown>
): LegacyEvaluatorIntegrityIssueCode[] {
  const strongSignals = stableDedupeEvaluatorStrings([
    ...records(evaluatorPack.answerSectionRubric).flatMap((rubric) =>
      stringArray(rubric.strongSignals)
    ),
    ...stringArray(evaluatorPack.keyEvidenceBehaviors),
  ]);
  const weakSignals = stableDedupeEvaluatorStrings(
    records(evaluatorPack.answerSectionRubric).flatMap((rubric) =>
      stringArray(rubric.weakSignals)
    )
  );
  const failureModes = stableDedupeEvaluatorStrings(
    stringArray(evaluatorPack.failureModes)
  );
  const issues: LegacyEvaluatorIntegrityIssueCode[] = [];

  for (const strong of strongSignals) {
    if (
      weakSignals.some(
        (weak) => normalizeEvaluatorText(strong) === normalizeEvaluatorText(weak)
      )
    ) {
      issues.push("EVALUATOR_RUBRIC_DUPLICATE_SIGNAL");
    }
    if (
      failureModes.some((failure) =>
        legacyStrongFailureContradiction(strong, failure)
      )
    ) {
      issues.push("EVALUATOR_RUBRIC_CONTRADICTION");
    }
  }
  return issues;
}

function legacyStrongFailureContradiction(strong: string, failure: string) {
  const normalizedStrong = normalizeEvaluatorText(strong);
  const normalizedFailure = normalizeEvaluatorText(failure);
  if (!normalizedStrong || !normalizedFailure) return false;
  if (normalizedStrong === normalizedFailure) return true;

  const strongTokens = behaviorTokens(normalizedStrong);
  const failureTokens = behaviorTokens(normalizedFailure);
  const smallerCount = Math.min(strongTokens.size, failureTokens.size);
  if (smallerCount < 4) return false;
  let intersection = 0;
  for (const token of strongTokens) {
    if (failureTokens.has(token)) intersection += 1;
  }
  const union = new Set([...strongTokens, ...failureTokens]).size;
  const containment = intersection / smallerCount;
  const jaccard = union > 0 ? intersection / union : 0;
  return (
    intersection >= 4 &&
    containment >= 0.75 &&
    jaccard >= 0.5 &&
    hasNegationMarker(normalizedStrong) ===
      hasNegationMarker(normalizedFailure)
  );
}

function behaviorTokens(value: string) {
  const stopWords = new Set([
    "aday",
    "candidate",
    "the",
    "a",
    "an",
    "ve",
    "and",
    "ile",
    "bir",
    "bu",
    "olarak",
    "uzerinden",
  ]);
  return new Set(
    value
      .split(" ")
      .map(canonicalBehaviorToken)
      .filter((token) => token.length >= 3 && !stopWords.has(token))
  );
}

function canonicalBehaviorToken(value: string) {
  if (value === "yalnizca") return "yalniz";
  return value
    .replace(/(?:mamasi|memesi|mamak|memek)$/u, "")
    .replace(/(?:larini|lerini|larin|lerin|lari|leri)$/u, "")
    .replace(/(?:sini|sini|ini|unu|unu)$/u, "")
    .replace(/(?:dir|tir)$/u, "");
}

function hasNegationMarker(value: string) {
  return /\b(?:degil|olmamak|gormemek|kullanmamak|yapmamak|yok|without|does not|fails to|not)\b|\b\w+(?:mamak|memek|mamasi|memesi)\b/u.test(
    value
  );
}

function normalizeEvaluatorText(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/ı/gu, "i")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function records(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const record = asRecord(entry);
    return record ? [record] : [];
  });
}

function requiredString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function stringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const text = requiredString(entry);
    return text ? [text] : [];
  });
}
