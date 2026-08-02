import type {
  EvaluationApproachId,
  EvaluationApproachMaterialContract,
  EvaluationApproachTaskClass,
} from "@/lib/evaluation-approach-material-contract";
import type { RoleCapabilityFamilyId } from "@/lib/role-capability-resolver";

export const CANDIDATE_EVIDENCE_BUDGET_VERSION =
  "candidate-evidence-budget-v1" as const;

export const CANDIDATE_EVIDENCE_ABSOLUTE_MAX = 6 as const;

export const CANDIDATE_EVIDENCE_BUDGET_PROFILE_IDS = [
  "lean",
  "balanced",
  "discriminating",
  "complex",
] as const;

export type CandidateEvidenceBudgetProfileId =
  (typeof CANDIDATE_EVIDENCE_BUDGET_PROFILE_IDS)[number];

/**
 * The caller must supply the server-resolved material contract. Keeping the
 * resolver structural here lets the canonical registry add another typed
 * contract without coupling this policy to a model-authored artifact shape.
 */
export type CandidateEvidenceMaterialContract =
  | EvaluationApproachMaterialContract
  | Readonly<{
      requiredRawArtifactTypes: readonly string[];
      approachId?: EvaluationApproachId;
      taskClass?: EvaluationApproachTaskClass;
      version?: string;
    }>;

export type CandidateEvidenceBudgetInput = {
  evaluationApproach: EvaluationApproachId | null;
  taskClass: EvaluationApproachTaskClass | null;
  /**
   * A trusted scenario difficulty/depth value. Unknown display text is ignored
   * rather than inferred. This boundary is intentionally permissive because
   * durable scenario records currently contain both canonical variants and
   * their historical labels.
   */
  scenarioDifficulty?: string | null;
  durationMinutes: number;
  requiredQuestionCount: number;
  measuredCapabilityCount: number;
  requiredMaterialContract: CandidateEvidenceMaterialContract | null;
  roleCapabilityFamily: RoleCapabilityFamilyId;
};

export type CandidateEvidenceBudgetProfile = {
  version: typeof CANDIDATE_EVIDENCE_BUDGET_VERSION;
  profileId: CandidateEvidenceBudgetProfileId;
  minimumCoreArtifacts: number;
  targetCoreArtifacts: number;
  maximumCoreArtifacts: number;
  maximumSupportingArtifacts: number;
  maximumCandidateVisibleArtifacts: number;
  requiredEvidenceModalities: string[];
  rationaleCodes: string[];
};

type NormalizedDifficulty =
  | "lean"
  | "balanced"
  | "discriminating"
  | "complex";

export type CandidateEvidenceScenarioDifficulty = Exclude<
  NormalizedDifficulty,
  "complex"
>;

type ResolutionContext = {
  difficulty: NormalizedDifficulty | null;
  durationMinutes: number;
  requiredQuestionCount: number;
  measuredCapabilityCount: number;
  requiredEvidenceModalities: string[];
  taskClass: EvaluationApproachTaskClass | null;
};

const PROFILE_LIMITS: Record<
  CandidateEvidenceBudgetProfileId,
  Omit<
    CandidateEvidenceBudgetProfile,
    | "version"
    | "profileId"
    | "targetCoreArtifacts"
    | "requiredEvidenceModalities"
    | "rationaleCodes"
  >
> = {
  lean: {
    minimumCoreArtifacts: 2,
    maximumCoreArtifacts: 3,
    maximumSupportingArtifacts: 0,
    maximumCandidateVisibleArtifacts: 3,
  },
  balanced: {
    minimumCoreArtifacts: 3,
    maximumCoreArtifacts: 4,
    maximumSupportingArtifacts: 1,
    maximumCandidateVisibleArtifacts: 4,
  },
  discriminating: {
    minimumCoreArtifacts: 4,
    maximumCoreArtifacts: 5,
    maximumSupportingArtifacts: 1,
    maximumCandidateVisibleArtifacts: 5,
  },
  complex: {
    minimumCoreArtifacts: 4,
    maximumCoreArtifacts: 5,
    maximumSupportingArtifacts: 1,
    maximumCandidateVisibleArtifacts: CANDIDATE_EVIDENCE_ABSOLUTE_MAX,
  },
};

const DIFFICULTY_ALIASES: Readonly<
  Record<NormalizedDifficulty, readonly string[]>
> = {
  lean: [
    "fast",
    "hizli",
    "lean",
    "quick",
    "short",
    "temel",
    "temel_sinyal",
  ],
  balanced: ["balanced", "dengeli", "medium", "orta"],
  discriminating: [
    "ayirt_edici",
    "deep",
    "derinlestirici",
    "differentiating",
    "discriminating",
    "high",
    "teknik_liderlik_simulasyonu",
  ],
  complex: [
    "complex",
    "high_complexity",
    "highly_complex",
    "ozel_teknik_karmasiklik",
  ],
};

const DIFFICULTY_BY_ALIAS = new Map<string, NormalizedDifficulty>(
  Object.entries(DIFFICULTY_ALIASES).flatMap(([difficulty, aliases]) =>
    aliases.map((alias) => [alias, difficulty as NormalizedDifficulty] as const)
  )
);

/**
 * Required modalities come only from the canonical material contract supplied
 * by the server. Evaluation approach labels and model prose are deliberately
 * not used as fallback sources.
 */
export function deriveRequiredEvidenceModalities(
  materialContract: CandidateEvidenceMaterialContract | null | undefined
): string[] {
  if (!materialContract) return [];

  return [...new Set(
    materialContract.requiredRawArtifactTypes
      .map(normalizeCandidateEvidenceModality)
      .filter((value): value is string => Boolean(value))
  )].sort(stableTextOrder);
}

/** Shared canonicalization for planner/redundancy modality comparisons. */
export function normalizeCandidateEvidenceModality(value: unknown): string {
  return normalizeCanonicalToken(value);
}

export function resolveCandidateEvidenceBudget(
  input: CandidateEvidenceBudgetInput
): CandidateEvidenceBudgetProfile {
  const requiredEvidenceModalities = deriveRequiredEvidenceModalities(
    input.requiredMaterialContract
  );
  const context: ResolutionContext = {
    difficulty: normalizeDifficulty(input.scenarioDifficulty),
    durationMinutes: normalizeNonNegativeInteger(input.durationMinutes),
    requiredQuestionCount: normalizeNonNegativeInteger(
      input.requiredQuestionCount
    ),
    measuredCapabilityCount: normalizeNonNegativeInteger(
      input.measuredCapabilityCount
    ),
    requiredEvidenceModalities,
    taskClass: input.taskClass,
  };
  const profileId = resolveProfileId(context);
  const limits = PROFILE_LIMITS[profileId];

  return {
    version: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    profileId,
    ...limits,
    targetCoreArtifacts: resolveTargetCoreArtifacts(profileId, context),
    requiredEvidenceModalities: [...requiredEvidenceModalities],
    rationaleCodes: buildRationaleCodes(input, context, profileId),
  };
}

export const buildCandidateEvidenceBudgetProfile =
  resolveCandidateEvidenceBudget;

/**
 * ScenarioSuggestion.variant is the durable server-owned difficulty authority.
 * Human-facing difficulty labels are deliberately not accepted at this boundary.
 */
export function resolveCandidateEvidenceDifficultyFromScenarioVariant(
  value: unknown
): CandidateEvidenceScenarioDifficulty | null {
  const normalized = normalizeCanonicalToken(value);
  if (normalized === "fast") return "lean";
  if (normalized === "balanced") return "balanced";
  if (normalized === "differentiating") return "discriminating";
  return null;
}

function resolveProfileId(
  context: ResolutionContext
): CandidateEvidenceBudgetProfileId {
  const modalityCount = context.requiredEvidenceModalities.length;
  const hasMultipleRequiredModalities = modalityCount >= 2;
  const hasLargeQuestionSet = context.requiredQuestionCount >= 5;
  const complexCorroborationCount = countTrue([
    context.difficulty === "complex",
    context.durationMinutes > 90,
    context.measuredCapabilityCount >= 5,
    context.taskClass === "design_implement" ||
      context.taskClass === "diagnose_investigate",
  ]);

  // Complex is deliberately conjunctive: no approach, duration, difficulty,
  // task class, or question count can independently consume the global cap.
  if (
    hasMultipleRequiredModalities &&
    hasLargeQuestionSet &&
    complexCorroborationCount >= 2
  ) {
    return "complex";
  }

  // Precedence is explicit: trusted difficulty, then material contract,
  // duration, question count, task class, capability coverage, safe default.
  if (
    context.difficulty === "discriminating" ||
    context.difficulty === "complex"
  ) {
    return "discriminating";
  }
  if (
    hasMultipleRequiredModalities &&
    (context.durationMinutes > 90 ||
      context.requiredQuestionCount >= 4 ||
      context.measuredCapabilityCount >= 5)
  ) {
    return "discriminating";
  }
  if (
    context.durationMinutes > 90 &&
    (context.requiredQuestionCount >= 4 ||
      context.measuredCapabilityCount >= 5)
  ) {
    return "discriminating";
  }
  if (
    context.requiredQuestionCount >= 4 &&
    context.measuredCapabilityCount >= 5
  ) {
    return "discriminating";
  }

  if (context.difficulty === "balanced") return "balanced";

  const balancedScopeSignals = countTrue([
    modalityCount > 0,
    context.durationMinutes > 45,
    context.requiredQuestionCount >= 3,
    context.measuredCapabilityCount >= 3,
  ]);
  if (context.difficulty === "lean") {
    return balancedScopeSignals >= 2 ? "balanced" : "lean";
  }
  if (hasMultipleRequiredModalities) return "balanced";
  if (context.durationMinutes > 45) return "balanced";
  if (context.requiredQuestionCount >= 3) return "balanced";
  if (
    context.measuredCapabilityCount >= 3 &&
    (context.taskClass === "review_critique_validate" ||
      context.taskClass === "design_implement")
  ) {
    return "balanced";
  }

  return "lean";
}

function resolveTargetCoreArtifacts(
  profileId: CandidateEvidenceBudgetProfileId,
  context: ResolutionContext
): number {
  if (profileId === "lean") return 2;
  if (profileId === "complex") return 5;

  if (profileId === "balanced") {
    const upperTargetSignals = countTrue([
      context.difficulty === "balanced",
      context.requiredEvidenceModalities.length > 0,
      context.durationMinutes >= 75,
      context.requiredQuestionCount >= 3,
      context.measuredCapabilityCount >= 4,
    ]);
    return upperTargetSignals >= 3 ? 4 : 3;
  }

  return context.requiredEvidenceModalities.length >= 2 ||
    context.requiredQuestionCount >= 5 ||
    context.measuredCapabilityCount >= 5
    ? 5
    : 4;
}

function buildRationaleCodes(
  input: CandidateEvidenceBudgetInput,
  context: ResolutionContext,
  profileId: CandidateEvidenceBudgetProfileId
): string[] {
  const modalityCount = context.requiredEvidenceModalities.length;
  return [
    context.difficulty
      ? `TRUSTED_DIFFICULTY_${context.difficulty.toUpperCase()}`
      : "TRUSTED_DIFFICULTY_UNAVAILABLE",
    modalityCount === 0
      ? "REQUIRED_MATERIAL_MODALITIES_NONE"
      : modalityCount === 1
        ? "REQUIRED_MATERIAL_MODALITIES_SINGLE"
        : "REQUIRED_MATERIAL_MODALITIES_MULTIPLE",
    context.durationMinutes <= 45
      ? "DURATION_SHORT"
      : context.durationMinutes <= 90
        ? "DURATION_BALANCED"
        : "DURATION_EXTENDED",
    context.requiredQuestionCount <= 2
      ? "REQUIRED_QUESTION_SET_SMALL"
      : context.requiredQuestionCount === 3
        ? "REQUIRED_QUESTION_SET_BALANCED"
        : context.requiredQuestionCount === 4
          ? "REQUIRED_QUESTION_SET_DISCRIMINATING"
          : "REQUIRED_QUESTION_SET_COMPLEX",
    input.taskClass
      ? `TASK_CLASS_${input.taskClass.toUpperCase()}`
      : "TASK_CLASS_UNAVAILABLE",
    context.measuredCapabilityCount <= 2
      ? "CAPABILITY_COVERAGE_NARROW"
      : context.measuredCapabilityCount <= 4
        ? "CAPABILITY_COVERAGE_BALANCED"
        : "CAPABILITY_COVERAGE_BROAD",
    `ROLE_CAPABILITY_FAMILY_${input.roleCapabilityFamily.toUpperCase()}`,
    input.evaluationApproach
      ? `EVALUATION_APPROACH_${input.evaluationApproach.toUpperCase()}`
      : "EVALUATION_APPROACH_UNAVAILABLE",
    `RESOLVED_PROFILE_${profileId.toUpperCase()}`,
  ];
}

function normalizeDifficulty(
  value: string | null | undefined
): NormalizedDifficulty | null {
  const normalized = normalizeCanonicalToken(value);
  return normalized ? DIFFICULTY_BY_ALIAS.get(normalized) ?? null : null;
}

function normalizeCanonicalToken(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeNonNegativeInteger(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

function countTrue(values: readonly boolean[]): number {
  return values.reduce((count, value) => count + (value ? 1 : 0), 0);
}

function stableTextOrder(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
