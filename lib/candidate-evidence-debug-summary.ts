import {
  CANDIDATE_EVIDENCE_BUDGET_PROFILE_IDS,
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  type CandidateEvidenceBudgetProfileId,
} from "@/lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "@/lib/candidate-evidence-plan";
import {
  QUESTION_EVIDENCE_CLOSURE_ISSUE_CODES,
  QUESTION_EVIDENCE_CLOSURE_VERSION,
  type QuestionEvidenceClosureIssueCode,
} from "@/lib/question-evidence-closure";
import { LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION } from "@/lib/logical-evidence-identifier-contract";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "@/lib/work-pack-repair-patch";

export type CandidateEvidenceContributionRatioSummary = {
  minimumRatio: number;
  averageRatio: number;
  maximumRatio: number;
};

/**
 * Safe, aggregate-only evidence diagnostics for telemetry and admin views.
 *
 * This shape intentionally has no generic metadata bag. Raw artifact content,
 * rubric text, hidden findings, candidate responses and planner rationale cannot
 * be copied into it by callers.
 */
export type CandidateEvidenceDebugSummary = {
  evidenceBudgetVersion?: typeof CANDIDATE_EVIDENCE_BUDGET_VERSION;
  evidenceRedundancyVersion?: typeof CANDIDATE_EVIDENCE_REDUNDANCY_VERSION;
  evidenceBudgetProfile?: CandidateEvidenceBudgetProfileId;
  targetCoreArtifactCount?: number;
  maximumCandidateArtifactCount?: number;
  actualCoreArtifactCount: number;
  actualSupportingArtifactCount: number;
  initialCandidateArtifactCount?: number;
  finalCandidateArtifactCount: number;
  actualCandidateArtifactCount: number;
  recommendedBudgetMax?: number;
  exactDuplicateCount?: number;
  semanticRedundancyCount?: number;
  redundantArtifactCount?: number;
  redundancyIssueCount?: number;
  simplificationRepairApplied?: boolean;
  uniqueEvidenceContributionSummary?: CandidateEvidenceContributionRatioSummary;
  requiredEvidenceModalities: string[];
  productionValidationPassed?: boolean;
  legacyEvidenceBudgetMode: boolean;
  questionEvidenceClosureVersion?: typeof QUESTION_EVIDENCE_CLOSURE_VERSION;
  questionEvidenceClosureApplied?: boolean;
  canonicalizedQuestionCount?: number;
  canonicalizedArtifactMembershipCount?: number;
  unresolvedQuestionEvidenceMembershipCount?: number;
  repairAvoidedByQuestionEvidenceClosure?: boolean;
  questionEvidenceClosureIssueCodes?: QuestionEvidenceClosureIssueCode[];
  logicalEvidenceIdentifierContractVersion?: typeof LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION;
  workPackRepairPatchVersion?: typeof WORK_PACK_REPAIR_PATCH_VERSION;
  placeholderIdentifierCount?: number;
  placeholderIdentifierPaths?: string[];
  deterministicIdentifierReplacementCount?: number;
  constrainedRepairChoiceCount?: number;
  unresolvedConcreteIdentifierIssueCount?: number;
  repairPatchApplied?: boolean;
  repairPatchNoProgress?: boolean;
};

export function buildCandidateEvidenceDebugSummary({
  candidatePackage,
  scenarioDataPackEvaluation,
}: {
  candidatePackage?: unknown;
  scenarioDataPackEvaluation?: unknown;
}): CandidateEvidenceDebugSummary {
  const generationMetadata = asRecord(
    asRecord(scenarioDataPackEvaluation)?.generationMetadata
  );
  const artifacts = readCandidateArtifacts(candidatePackage);
  const computedCounts = artifacts
    ? artifacts.reduce<{ core: number; supporting: number }>(
        (counts, artifact) => {
          if (artifact.evidenceTier === "supporting") {
            counts.supporting += 1;
          } else {
            // Missing tier is intentionally core-compatible for legacy packs.
            counts.core += 1;
          }
          return counts;
        },
        { core: 0, supporting: 0 }
      )
    : undefined;

  const evidenceBudgetVersion =
    generationMetadata?.evidenceBudgetVersion ===
    CANDIDATE_EVIDENCE_BUDGET_VERSION
      ? CANDIDATE_EVIDENCE_BUDGET_VERSION
      : undefined;
  const evidenceRedundancyVersion =
    generationMetadata?.evidenceRedundancyVersion ===
    CANDIDATE_EVIDENCE_REDUNDANCY_VERSION
      ? CANDIDATE_EVIDENCE_REDUNDANCY_VERSION
      : undefined;
  const evidenceBudgetProfile = readBudgetProfile(
    generationMetadata?.evidenceBudgetProfile
  );
  const legacyEvidenceBudgetMode =
    generationMetadata?.legacyEvidenceBudgetMode === true ||
    !(
      evidenceBudgetVersion &&
      evidenceRedundancyVersion &&
      evidenceBudgetProfile
    );

  const metadataCoreCount = readCount(
    generationMetadata?.actualCoreArtifactCount
  );
  const metadataSupportingCount = readCount(
    generationMetadata?.actualSupportingArtifactCount
  );
  const metadataFinalCount = readCount(
    generationMetadata?.finalCandidateArtifactCount
  );
  const actualCoreArtifactCount =
    computedCounts?.core ?? metadataCoreCount ?? metadataFinalCount ?? 0;
  const actualSupportingArtifactCount =
    computedCounts?.supporting ?? metadataSupportingCount ?? 0;
  const finalCandidateArtifactCount =
    computedCounts !== undefined
      ? computedCounts.core + computedCounts.supporting
      : metadataFinalCount ??
        actualCoreArtifactCount + actualSupportingArtifactCount;
  const maximumCandidateArtifactCount = readCount(
    generationMetadata?.maximumCandidateArtifactCount
  );
  const exactDuplicateCount = readCount(
    generationMetadata?.exactDuplicateCount
  );
  const semanticRedundancyCount = readCount(
    generationMetadata?.semanticRedundancyCount
  );

  return compactUndefined({
    evidenceBudgetVersion,
    evidenceRedundancyVersion,
    evidenceBudgetProfile,
    targetCoreArtifactCount: readCount(
      generationMetadata?.targetCoreArtifactCount
    ),
    maximumCandidateArtifactCount,
    actualCoreArtifactCount,
    actualSupportingArtifactCount,
    initialCandidateArtifactCount: readCount(
      generationMetadata?.initialCandidateArtifactCount
    ),
    finalCandidateArtifactCount,
    actualCandidateArtifactCount: finalCandidateArtifactCount,
    recommendedBudgetMax: maximumCandidateArtifactCount,
    exactDuplicateCount,
    semanticRedundancyCount,
    redundantArtifactCount: readCount(
      generationMetadata?.redundantArtifactCount
    ),
    redundancyIssueCount:
      exactDuplicateCount === undefined &&
      semanticRedundancyCount === undefined
        ? undefined
        : (exactDuplicateCount ?? 0) + (semanticRedundancyCount ?? 0),
    simplificationRepairApplied: readBoolean(
      generationMetadata?.simplificationRepairApplied
    ),
    uniqueEvidenceContributionSummary: readContributionRatioSummary(
      generationMetadata?.uniqueEvidenceContributionSummary
    ),
    requiredEvidenceModalities: readModalities(
      generationMetadata?.requiredEvidenceModalities
    ),
    productionValidationPassed: readBoolean(
      asRecord(generationMetadata?.validationReport)?.ok
    ),
    questionEvidenceClosureVersion:
      generationMetadata?.questionEvidenceClosureVersion ===
      QUESTION_EVIDENCE_CLOSURE_VERSION
        ? QUESTION_EVIDENCE_CLOSURE_VERSION
        : undefined,
    questionEvidenceClosureApplied: readBoolean(
      generationMetadata?.questionEvidenceClosureApplied
    ),
    canonicalizedQuestionCount: readCount(
      generationMetadata?.canonicalizedQuestionCount
    ),
    canonicalizedArtifactMembershipCount: readCount(
      generationMetadata?.canonicalizedArtifactMembershipCount
    ),
    unresolvedQuestionEvidenceMembershipCount: readCount(
      generationMetadata?.unresolvedQuestionEvidenceMembershipCount
    ),
    repairAvoidedByQuestionEvidenceClosure: readBoolean(
      generationMetadata?.repairAvoidedByQuestionEvidenceClosure
    ),
    questionEvidenceClosureIssueCodes: readQuestionEvidenceClosureIssueCodes(
      generationMetadata?.questionEvidenceClosureIssueCodes
    ),
    logicalEvidenceIdentifierContractVersion:
      generationMetadata?.logicalEvidenceIdentifierContractVersion ===
      LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
        ? LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION
        : undefined,
    workPackRepairPatchVersion:
      generationMetadata?.workPackRepairPatchVersion ===
      WORK_PACK_REPAIR_PATCH_VERSION
        ? WORK_PACK_REPAIR_PATCH_VERSION
        : undefined,
    placeholderIdentifierCount: readTelemetryCount(
      generationMetadata?.placeholderIdentifierCount
    ),
    placeholderIdentifierPaths: readIdentifierPaths(
      generationMetadata?.placeholderIdentifierPaths
    ),
    deterministicIdentifierReplacementCount: readTelemetryCount(
      generationMetadata?.deterministicIdentifierReplacementCount
    ),
    constrainedRepairChoiceCount: readTelemetryCount(
      generationMetadata?.constrainedRepairChoiceCount
    ),
    unresolvedConcreteIdentifierIssueCount: readTelemetryCount(
      generationMetadata?.unresolvedConcreteIdentifierIssueCount
    ),
    repairPatchApplied: readBoolean(
      generationMetadata?.repairPatchApplied
    ),
    repairPatchNoProgress: readBoolean(
      generationMetadata?.repairPatchNoProgress
    ),
    legacyEvidenceBudgetMode,
  });
}

function readIdentifierPaths(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const paths = Array.from(
    new Set(
      value.filter(
        (item): item is string =>
          typeof item === "string" &&
          item.length <= 256 &&
          /^(?:artifacts|questions|expectedFindings)(?:\.[A-Za-z0-9_-]+)+$/u.test(
            item
          )
      )
    )
  ).sort();
  return paths.length ? paths.slice(0, 64) : [];
}

function readQuestionEvidenceClosureIssueCodes(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const allowed = new Set<string>(QUESTION_EVIDENCE_CLOSURE_ISSUE_CODES);
  return Array.from(
    new Set(
      value.filter(
        (item): item is QuestionEvidenceClosureIssueCode =>
          typeof item === "string" && allowed.has(item)
      )
    )
  ).sort();
}

function readCandidateArtifacts(value: unknown) {
  const candidatePackage = asRecord(value);
  if (!candidatePackage || !Array.isArray(candidatePackage.artifacts)) {
    return undefined;
  }
  return candidatePackage.artifacts
    .map(asRecord)
    .filter((artifact): artifact is Record<string, unknown> =>
      Boolean(artifact && artifact.candidateVisible !== false)
    );
}

function readBudgetProfile(value: unknown) {
  return typeof value === "string" &&
    (CANDIDATE_EVIDENCE_BUDGET_PROFILE_IDS as readonly string[]).includes(value)
    ? (value as CandidateEvidenceBudgetProfileId)
    : undefined;
}

function readCount(value: unknown) {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 100
    ? value
    : undefined;
}

function readTelemetryCount(value: unknown) {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 10_000
    ? value
    : undefined;
}

function readBoolean(value: unknown) {
  return typeof value === "boolean" ? value : undefined;
}

function readModalities(value: unknown) {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value.filter(
        (item): item is string =>
          typeof item === "string" &&
          item.length > 0 &&
          item.length <= 80 &&
          /^[a-z0-9][a-z0-9_.:-]*$/i.test(item)
      )
    )
  )
    .sort()
    .slice(0, 12);
}

function readContributionRatioSummary(
  value: unknown
): CandidateEvidenceContributionRatioSummary | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const minimumRatio = readRatio(record.minimumRatio);
  const averageRatio = readRatio(record.averageRatio);
  const maximumRatio = readRatio(record.maximumRatio);
  if (
    minimumRatio === undefined ||
    averageRatio === undefined ||
    maximumRatio === undefined ||
    minimumRatio > averageRatio ||
    averageRatio > maximumRatio
  ) {
    return undefined;
  }
  return { minimumRatio, averageRatio, maximumRatio };
}

function readRatio(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1
    ? value
    : undefined;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function compactUndefined<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined)
  ) as T;
}
