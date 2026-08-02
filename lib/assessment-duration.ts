export const ASSESSMENT_DURATION_HIGH_GAP_MINUTES = 25;

export const ASSESSMENT_DURATION_WARNING_CODES = [
  "WORK_PACK_DURATION_BELOW_REQUIRED_QUESTION_TOTAL",
  "WORK_PACK_DURATION_UNUSUALLY_ABOVE_REQUIRED_QUESTION_TOTAL",
] as const;

export type AssessmentDurationWarning =
  (typeof ASSESSMENT_DURATION_WARNING_CODES)[number];

export type AssessmentDurationSource =
  | "work_pack"
  | "question_total_floor"
  | "approved_evaluation_plan"
  | "candidate_time_limit"
  | "none";

export type AssessmentDurationWorkPack = {
  durationMinutes?: unknown;
  answerSections?:
    | ReadonlyArray<{
        required?: unknown;
        estimatedMinutes?: unknown;
      }>
    | null;
};

export type EffectiveAssessmentDuration = {
  durationMinutes: number | null;
  source: AssessmentDurationSource;
  aiWorkPackDurationMinutes: number | null;
  requiredQuestionTotalMinutes: number | null;
  differenceMinutes: number | null;
  warnings: AssessmentDurationWarning[];
};

export function resolveEffectiveAssessmentDuration({
  workPack,
  approvedEvaluationPlanDurationMinutes,
  candidateTimeLimitMinutes,
}: {
  workPack?: AssessmentDurationWorkPack | null;
  approvedEvaluationPlanDurationMinutes?: unknown;
  candidateTimeLimitMinutes?: unknown;
}): EffectiveAssessmentDuration {
  if (workPack) {
    const aiWorkPackDurationMinutes = positiveFiniteNumber(
      workPack.durationMinutes
    );
    const requiredQuestionTotalMinutes =
      requiredAnswerSectionTotalMinutes(workPack.answerSections);
    const differenceMinutes =
      aiWorkPackDurationMinutes !== null &&
      requiredQuestionTotalMinutes !== null
        ? aiWorkPackDurationMinutes - requiredQuestionTotalMinutes
        : null;
    const warnings: AssessmentDurationWarning[] = [];

    if (
      aiWorkPackDurationMinutes !== null &&
      requiredQuestionTotalMinutes !== null
    ) {
      if (aiWorkPackDurationMinutes < requiredQuestionTotalMinutes) {
        warnings.push(
          "WORK_PACK_DURATION_BELOW_REQUIRED_QUESTION_TOTAL"
        );
      } else if (
        differenceMinutes !== null &&
        differenceMinutes > ASSESSMENT_DURATION_HIGH_GAP_MINUTES
      ) {
        warnings.push(
          "WORK_PACK_DURATION_UNUSUALLY_ABOVE_REQUIRED_QUESTION_TOTAL"
        );
      }
    }

    if (
      requiredQuestionTotalMinutes !== null &&
      (aiWorkPackDurationMinutes === null ||
        aiWorkPackDurationMinutes < requiredQuestionTotalMinutes)
    ) {
      return {
        durationMinutes: requiredQuestionTotalMinutes,
        source: "question_total_floor",
        aiWorkPackDurationMinutes,
        requiredQuestionTotalMinutes,
        differenceMinutes,
        warnings,
      };
    }

    if (aiWorkPackDurationMinutes !== null) {
      return {
        durationMinutes: aiWorkPackDurationMinutes,
        source: "work_pack",
        aiWorkPackDurationMinutes,
        requiredQuestionTotalMinutes,
        differenceMinutes,
        warnings,
      };
    }

    return {
      durationMinutes: null,
      source: "none",
      aiWorkPackDurationMinutes,
      requiredQuestionTotalMinutes,
      differenceMinutes,
      warnings,
    };
  }

  const approvedPlanDuration = positiveFiniteNumber(
    approvedEvaluationPlanDurationMinutes
  );
  if (approvedPlanDuration !== null) {
    return fallbackDuration(approvedPlanDuration, "approved_evaluation_plan");
  }

  const candidateTimeLimit = positiveFiniteNumber(candidateTimeLimitMinutes);
  if (candidateTimeLimit !== null) {
    return fallbackDuration(candidateTimeLimit, "candidate_time_limit");
  }

  return fallbackDuration(null, "none");
}

export function requiredAnswerSectionTotalMinutes(
  answerSections?: AssessmentDurationWorkPack["answerSections"]
): number | null {
  if (!Array.isArray(answerSections) || answerSections.length === 0) {
    return null;
  }

  const explicitlyRequired = answerSections.filter(
    (section) => section.required === true
  );
  const sectionsToCount = explicitlyRequired.length
    ? explicitlyRequired
    : answerSections;
  const total = sectionsToCount.reduce((sum, section) => {
    const minutes = positiveFiniteNumber(section.estimatedMinutes);
    return minutes === null ? sum : sum + minutes;
  }, 0);

  return total > 0 ? total : null;
}

export function parseAssessmentDurationMinutes(
  value?: string | number | null
): number | null {
  const numeric = positiveFiniteNumber(value);
  if (numeric !== null) return numeric;
  if (typeof value !== "string") return null;
  const match = value.match(/\d+(?:[.,]\d+)?/);
  if (!match) return null;
  return positiveFiniteNumber(Number(match[0].replace(",", ".")));
}

export function assessmentDurationWarningMessage(
  warning: AssessmentDurationWarning
) {
  if (warning === "WORK_PACK_DURATION_BELOW_REQUIRED_QUESTION_TOTAL") {
    return "Work-pack duration is below the required answer-section total; the effective duration was raised to the question total.";
  }
  return "Work-pack duration exceeds the required answer-section total by more than 25 minutes; verify material-reading and preparation time.";
}

function positiveFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function fallbackDuration(
  durationMinutes: number | null,
  source: AssessmentDurationSource
): EffectiveAssessmentDuration {
  return {
    durationMinutes,
    source,
    aiWorkPackDurationMinutes: null,
    requiredQuestionTotalMinutes: null,
    differenceMinutes: null,
    warnings: [],
  };
}
