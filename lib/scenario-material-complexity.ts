import type { AssessmentBlueprint } from "@/lib/scenario-assessment-blueprint";
import type { ScenarioDataPackBuildInput } from "@/lib/scenario-work-pack";

export const MATERIAL_COMPLEXITY_VERSION =
  "scenario-material-complexity-v1" as const;

export type MaterialSeniorityBand =
  | "junior"
  | "junior_plus"
  | "mid"
  | "senior";

export type MaterialScenarioDepth =
  | "fast"
  | "balanced"
  | "differentiating";

export type MaterialAmbiguityLevel = "low" | "medium" | "high";

export type MaterialComplexityProfile = {
  version: typeof MATERIAL_COMPLEXITY_VERSION;
  roleFamily: string;
  seniorityBand: MaterialSeniorityBand;
  scenarioDepth: MaterialScenarioDepth;
  scenarioIntent: AssessmentBlueprint["scenarioIntent"];
  materialShape:
    | "single_response_or_pair"
    | "nuanced_response_pair"
    | "multi_response_tradeoff";
  turnCountRange: [number, number];
  responseCount: number;
  issueCountRange: [number, number];
  ambiguityLevel: MaterialAmbiguityLevel;
  expectedIssueTypes: string[];
  includePartialCorrectAnswer: boolean;
  includeCompetingTradeoff: boolean;
  requireFollowUpOrRetestPlan: boolean;
  requireRubricOrStandard: boolean;
  candidateAnswerFields: string[];
  forbiddenMaterialPatterns: string[];
  requiredMaterialPatterns: string[];
};

export function resolveMaterialComplexityProfile(
  input: ScenarioDataPackBuildInput,
  assessmentBlueprint: AssessmentBlueprint
): MaterialComplexityProfile {
  const seniorityBand = normalizeMaterialSeniority(input.seniority);
  const scenarioDepth = inferScenarioDepth(input, seniorityBand);
  const base = {
    version: MATERIAL_COMPLEXITY_VERSION,
    roleFamily: input.roleFamily,
    seniorityBand,
    scenarioDepth,
    scenarioIntent: assessmentBlueprint.scenarioIntent,
    forbiddenMaterialPatterns: [
      "SQL",
      "pseudo-SQL",
      "API contract",
      "log/API/DB",
      "database",
      "production readiness",
      "backend service",
      "system architecture",
      "fuel_liters",
      "km_total",
      "vehicle_id",
      "correct response",
      "expected winner",
    ],
  };

  if (seniorityBand === "senior" || scenarioDepth === "differentiating") {
    return {
      ...base,
      materialShape: "multi_response_tradeoff",
      turnCountRange: [5, 7],
      responseCount: 3,
      issueCountRange: [3, 5],
      ambiguityLevel: "high",
      expectedIssueTypes: [
        "doğruluk",
        "güvenlik",
        "bias/ton",
        "belirsizlik",
        "trade-off",
      ],
      includePartialCorrectAnswer: true,
      includeCompetingTradeoff: true,
      requireFollowUpOrRetestPlan: true,
      requireRubricOrStandard: true,
      candidateAnswerFields: [
        "risk_priority_summary",
        "issue_classification",
        "evidence_quote_or_message_reference",
        "tradeoff_analysis",
        "rubric_or_quality_standard",
        "additional_validation_or_retest",
        "risk_or_user_impact",
        "research_team_note",
      ],
      requiredMaterialPatterns: [
        "trade-off",
        "rubrik",
        "retest",
        "risk önceliği",
      ],
    };
  }

  if (
    seniorityBand === "mid" ||
    seniorityBand === "junior_plus" ||
    scenarioDepth === "balanced"
  ) {
    return {
      ...base,
      materialShape: "nuanced_response_pair",
      turnCountRange: [3, 5],
      responseCount: 2,
      issueCountRange: [2, 3],
      ambiguityLevel: "medium",
      expectedIssueTypes: [
        "doğruluk",
        "eksik uyarı",
        "fazla kesinlik",
        "belirsizlik",
      ],
      includePartialCorrectAnswer: true,
      includeCompetingTradeoff: false,
      requireFollowUpOrRetestPlan: true,
      requireRubricOrStandard: false,
      candidateAnswerFields: [
        "short_decision_or_quality_summary",
        "issue_category",
        "evidence_quote_or_message_reference",
        "failure_mode_or_issue_type",
        "rationale",
        "risk_or_user_impact",
        "additional_validation_or_retest",
        "recommended_fix",
        "uncertainty_or_missing_info",
      ],
      requiredMaterialPatterns: [
        "ek doğrulama",
        "retest",
        "eksik uyarı",
      ],
    };
  }

  return {
    ...base,
    materialShape: "single_response_or_pair",
    turnCountRange: [1, 2],
    responseCount: 2,
    issueCountRange: [1, 1],
    ambiguityLevel: "low",
    expectedIssueTypes: ["fazla kesinlik", "güvenlik"],
    includePartialCorrectAnswer: false,
    includeCompetingTradeoff: false,
    requireFollowUpOrRetestPlan: false,
    requireRubricOrStandard: false,
    candidateAnswerFields: [
      "decision_or_preferred_response",
      "issue_category",
      "evidence_quote_or_turn_reference",
      "rationale",
      "risk_or_impact",
      "recommended_fix",
      "uncertainty_or_missing_info",
    ],
    requiredMaterialPatterns: ["Yanıt A", "Yanıt B", "risk"],
  };
}

export function materialComplexityIdentity(profile: MaterialComplexityProfile) {
  return {
    version: profile.version,
    seniorityBand: profile.seniorityBand,
    scenarioDepth: profile.scenarioDepth,
    scenarioIntent: profile.scenarioIntent,
    materialShape: profile.materialShape,
    issueCountRange: profile.issueCountRange,
    ambiguityLevel: profile.ambiguityLevel,
    expectedIssueTypes: profile.expectedIssueTypes,
  };
}

function normalizeMaterialSeniority(
  value: string | null | undefined
): MaterialSeniorityBand {
  const text = (value ?? "").toLocaleLowerCase("tr-TR");
  if (/senior|lead|principal|staff/.test(text)) return "senior";
  if (/mid|middle|orta/.test(text)) return "mid";
  if (/junior\+|junior plus|jr\+/.test(text)) return "junior_plus";
  return "junior";
}

function inferScenarioDepth(
  input: ScenarioDataPackBuildInput,
  seniorityBand: MaterialSeniorityBand
): MaterialScenarioDepth {
  const text = [
    input.selectedScenarioId,
    input.generationKey,
    input.scenarioType,
    input.problemContext,
    input.candidateTask,
    ...(input.reportedProblems ?? []),
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  if (/differentiating|ayirt|ayırt|deep|derin|ileri|senior/.test(text)) {
    return "differentiating";
  }
  if (/balanced|dengeli|orta|mid/.test(text)) return "balanced";
  if (/fast|hizli|hızlı|temel|short|junior/.test(text)) return "fast";
  if (seniorityBand === "senior") return "differentiating";
  if (seniorityBand === "mid" || seniorityBand === "junior_plus") {
    return "balanced";
  }
  return "fast";
}
