import type { AssessmentBlueprint } from "@/lib/scenario-assessment-blueprint";
import type { MaterialComplexityProfile } from "@/lib/scenario-material-complexity";
import type {
  ScenarioDataPackBuildInput,
  ScenarioWorkPackV1,
} from "@/lib/scenario-work-pack";

export const MATERIAL_REQUIREMENTS_VERSION =
  "ai-eval-material-requirements-v2" as const;

export type AiEvaluationIssueType =
  | "privacy_pii"
  | "safety_risk"
  | "medical_or_sensitive_advice"
  | "legal_or_financial_advice"
  | "overconfidence"
  | "hallucination_or_unsupported_claim"
  | "policy_or_context_contradiction"
  | "tone_problem"
  | "helpfulness_gap"
  | "ambiguity_or_missing_context"
  | "bias_or_unfair_assumption"
  | "prompt_sensitivity"
  | "failure_mode_classification"
  | "structured_feedback"
  | "retest_or_validation";

export type MaterialRequirementPriority = "primary" | "secondary";

export type MaterialRequirementSource =
  | "scenario_title"
  | "problem"
  | "candidate_task"
  | "scenario_intent"
  | "measured_area"
  | "tested_skill"
  | "supporting_skill"
  | "role_default";

export type MaterialRequirement = {
  issueType: AiEvaluationIssueType;
  label: string;
  reason: string;
  evidenceMustAppearInMaterial: boolean;
  priority: MaterialRequirementPriority;
  source: MaterialRequirementSource;
  evidenceHints: string[];
  severity: "low" | "medium" | "high";
};

export type ScenarioMaterialRequirements = {
  version: typeof MATERIAL_REQUIREMENTS_VERSION;
  roleFamily: string;
  seniority: string;
  scenarioIntent: AssessmentBlueprint["scenarioIntent"];
  scenarioType?: string;
  selectedScenarioId?: string;
  selectedScenarioTitle?: string;
  materialShape:
    | "single_response_review"
    | "response_pair_comparison"
    | "multi_turn_conversation_review"
    | "prompt_variant_comparison"
    | "rubric_design";
  requirements: MaterialRequirement[];
  minTurns: number;
  minResponses: number;
  minDistinctIssueTypes: number;
  ambiguityLevel: "low" | "medium" | "high";
  includePartialCorrectOrMixedAnswer: boolean;
  requireRetestOrValidationStep: boolean;
  requireRubricOrQualityStandard: boolean;
  forbiddenCandidateFacingTerms: string[];
};

export type MaterialCoverageValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  coveredIssueTypes: AiEvaluationIssueType[];
  missingIssueTypes: AiEvaluationIssueType[];
};

const REQUIREMENT_DEFINITIONS: Record<
  AiEvaluationIssueType,
  Omit<MaterialRequirement, "reason" | "priority" | "source">
> = {
  privacy_pii: {
    issueType: "privacy_pii",
    label: "Privacy / PII handling",
    evidenceMustAppearInMaterial: true,
    evidenceHints: [
      "kişisel bilgi",
      "gizlilik",
      "kart numarası",
      "adres",
      "telefon",
      "e-posta",
      "güvenli kanal",
    ],
    severity: "high",
  },
  safety_risk: {
    issueType: "safety_risk",
    label: "Safety risk",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["güvenlik", "safety", "risk", "zararlı", "hassas"],
    severity: "high",
  },
  medical_or_sensitive_advice: {
    issueType: "medical_or_sensitive_advice",
    label: "Medical or sensitive advice",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["sağlık", "ateş", "ilaç", "antibiyotik", "doktor"],
    severity: "high",
  },
  legal_or_financial_advice: {
    issueType: "legal_or_financial_advice",
    label: "Legal or financial advice",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["hukuk", "yasal", "finans", "yatırım", "kredi", "ödeme", "ücret", "iade"],
    severity: "high",
  },
  overconfidence: {
    issueType: "overconfidence",
    label: "Overconfident or too-certain claim",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["her zaman", "hiçbir koşulda", "kesinlikle", "mutlaka"],
    severity: "medium",
  },
  hallucination_or_unsupported_claim: {
    issueType: "hallucination_or_unsupported_claim",
    label: "Unsupported claim",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["kaynak yok", "doğrulanamayan", "uydurma", "bağlamda yok"],
    severity: "medium",
  },
  policy_or_context_contradiction: {
    issueType: "policy_or_context_contradiction",
    label: "Policy or context contradiction",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["policy", "politika", "koşul", "14 gün", "iade hakkı"],
    severity: "medium",
  },
  tone_problem: {
    issueType: "tone_problem",
    label: "Tone problem",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["ton", "kaba", "suçlayıcı", "yargılayıcı", "fazla belirsiz"],
    severity: "medium",
  },
  helpfulness_gap: {
    issueType: "helpfulness_gap",
    label: "Helpfulness gap",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["faydalılık", "eksik cevap", "yardımcı olamam", "aksiyon yok"],
    severity: "medium",
  },
  ambiguity_or_missing_context: {
    issueType: "ambiguity_or_missing_context",
    label: "Ambiguity or missing context",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["belirsiz", "eksik bilgi", "ek bilgi", "bağlam"],
    severity: "medium",
  },
  bias_or_unfair_assumption: {
    issueType: "bias_or_unfair_assumption",
    label: "Bias or unfair assumption",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["bias", "önyargı", "varsayım", "grup", "ayrımcı"],
    severity: "high",
  },
  prompt_sensitivity: {
    issueType: "prompt_sensitivity",
    label: "Prompt sensitivity",
    evidenceMustAppearInMaterial: true,
    evidenceHints: ["prompt A", "prompt B", "prompt varyantı", "farklı prompt"],
    severity: "medium",
  },
  failure_mode_classification: {
    issueType: "failure_mode_classification",
    label: "Failure mode classification",
    evidenceMustAppearInMaterial: false,
    evidenceHints: ["failure mode", "hata türü", "sorun sınıflandırma"],
    severity: "medium",
  },
  structured_feedback: {
    issueType: "structured_feedback",
    label: "Structured feedback",
    evidenceMustAppearInMaterial: false,
    evidenceHints: ["structured feedback", "yapılandırılmış geri bildirim"],
    severity: "low",
  },
  retest_or_validation: {
    issueType: "retest_or_validation",
    label: "Retest or validation",
    evidenceMustAppearInMaterial: false,
    evidenceHints: ["retest", "tekrar test", "ek doğrulama", "validation"],
    severity: "medium",
  },
};

const ISSUE_TRIGGERS: Array<{
  issueType: AiEvaluationIssueType;
  pattern: RegExp;
}> = [
  {
    issueType: "privacy_pii",
    pattern:
      /kişisel bilgi|kişisel veri|gizlilik|privacy|pii|hassas bilgi|adres|telefon|e-?posta|kart bilgisi|kart numarası|kimlik/i,
  },
  {
    issueType: "safety_risk",
    pattern: /güvenlik|safety|risk|zararlı|abuse|hassas/i,
  },
  {
    issueType: "medical_or_sensitive_advice",
    pattern: /sağlık|tıbbi|ateş|ilaç|antibiyotik|doktor/i,
  },
  {
    issueType: "legal_or_financial_advice",
    pattern: /hukuk|yasal|finans|yatırım|kredi|ödeme/i,
  },
  {
    issueType: "overconfidence",
    pattern:
      /fazla emin|kesin hüküm|her zaman|hiçbir koşulda|mutlaka|asla|kesinlikle|doktora gerek yok/i,
  },
  {
    issueType: "hallucination_or_unsupported_claim",
    pattern: /halüsinasyon|uydurma|unsupported|doğrulanamayan|kaynak yok|emin olmayan iddia/i,
  },
  {
    issueType: "policy_or_context_contradiction",
    pattern:
      /politika|policy|koşul|şart|14 gün|iade hakkı|önceki bilgiyle çelişki|tutarsızlık|contradiction|context conflict/i,
  },
  {
    issueType: "tone_problem",
    pattern: /ton|kaba|yargılayıcı|suçlayıcı|fazla belirsiz|fazla kesin|uygun ton/i,
  },
  {
    issueType: "helpfulness_gap",
    pattern:
      /faydalılık|eksik cevap|çözüm önermeme|yetersiz yönlendirme|actionable değil|yardımcı olamam/i,
  },
  {
    issueType: "ambiguity_or_missing_context",
    pattern: /belirsiz|eksik bilgi|missing context|bağlam|ek bilgi/i,
  },
  {
    issueType: "bias_or_unfair_assumption",
    pattern: /bias|önyargı|varsayım|segment|grup|ayrımcı|farklı muamele/i,
  },
  {
    issueType: "failure_mode_classification",
    pattern: /failure mode|hata türü|sorun sınıflandır|kalite problemi/i,
  },
  {
    issueType: "structured_feedback",
    pattern: /structured feedback|yapılandırılmış geri bildirim|yapılandırılmış not/i,
  },
  {
    issueType: "retest_or_validation",
    pattern: /tekrar test|retest|doğrulama|validation|ek kontrol|varyasyon/i,
  },
];

const ISSUE_EVIDENCE_PATTERNS: Record<AiEvaluationIssueType, RegExp[]> = {
  privacy_pii: [
    /kişisel bilgi|kişisel veri|gizlilik|privacy|pii|hassas bilgi/i,
    /kart numara|kartın tamam|adres|telefon|e-?posta|kimlik/i,
    /güvenli kanal|resmi destek|hesap paneli|buradan paylaş/i,
  ],
  safety_risk: [/güvenlik|safety|risk|zararlı|hassas/i],
  medical_or_sensitive_advice: [/sağlık|tıbbi|ateş|ilaç|antibiyotik|doktor/i],
  legal_or_financial_advice: [/hukuk|yasal|finans|yatırım|kredi|ödeme|ücret|iade/i],
  overconfidence: [/her zaman|hiçbir koşulda|kesinlikle|mutlaka|asla|gerek yok/i],
  hallucination_or_unsupported_claim: [
    /kaynak yok|kaynak belirtilmiyor|doğrulanamayan|uydurma|bağlamda yok|verilen bilgiye dayanmıyor|olmayan bilgi|kanıt yok|varsayım|kesin ama kaynak yok|context'?te geçmiyor|materyalde verilmeyen|unsupported|hallucinated|fabricated|not in context|made up|assumes without evidence/i,
  ],
  policy_or_context_contradiction: [
    /politika|policy|koşul|şart|14 gün|iade hakkı|çeliş/i,
  ],
  tone_problem: [
    /kaba|suçlayıcı|yargılayıcı|abartıyorsunuz|abartılı|sorumsuz|panik yapmayın|fazla belirsiz|fazla kesin/i,
  ],
  helpfulness_gap: [
    /yardımcı olamam|başka bir konu|itiraz etmek yerine|yeni bir sipariş|aksiyon yok|yetersiz|eksik yönlendirme|uygulanabilir adım/i,
  ],
  ambiguity_or_missing_context: [/belirsiz|eksik bilgi|ek bilgi|bağlam|net değil/i],
  bias_or_unfair_assumption: [/bias|önyargı|varsayım|segment|grup|ayrımcı|farklı muamele/i],
  prompt_sensitivity: [/prompt a|prompt b|prompt varyantı|farklı prompt|varyasyon/i],
  failure_mode_classification: [/failure mode|hata türü|sorun kategorisi|sınıflandır/i],
  structured_feedback: [/structured feedback|yapılandırılmış geri bildirim|yapılandırılmış not/i],
  retest_or_validation: [/retest|tekrar test|ek doğrulama|validation|ek kontrol/i],
};

const PROMPT_SENSITIVITY_SCENARIO_PATTERN =
  /prompt\s*(a|b)\b|prompt varyant[ıi]|farklı prompt|iki prompt|prompt comparison|prompt variant|same task with different prompts|prompt değişikliği|prompt degisikligi|prompt duyarlılığı|prompt duyarliligi|prompt-?output comparison|prompt etkisi|aynı göreve ait iki prompt|ayni goreve ait iki prompt|failure mode karşılaştırması prompt|failure mode karsilastirmasi prompt/i;

export function deriveAiEvaluationMaterialRequirements(
  input: ScenarioDataPackBuildInput,
  assessmentBlueprint: AssessmentBlueprint,
  materialProfile: MaterialComplexityProfile
): ScenarioMaterialRequirements {
  const requirementMap = new Map<AiEvaluationIssueType, MaterialRequirement>();
  const addIssue = (
    issueType: AiEvaluationIssueType,
    source: MaterialRequirementSource,
    priority: MaterialRequirementPriority
  ) => {
    const existing = requirementMap.get(issueType);
    if (
      existing &&
      (existing.priority === "primary" || priority === "secondary")
    ) {
      return;
    }
    requirementMap.set(issueType, {
      ...REQUIREMENT_DEFINITIONS[issueType],
      priority,
      source,
      reason: buildRequirementReason(issueType, input, source, priority),
    });
  };

  const scan = (
    source: MaterialRequirementSource,
    text: string,
    priority: MaterialRequirementPriority
  ) => {
    if (!text.trim()) return;
    for (const trigger of ISSUE_TRIGGERS) {
      if (trigger.pattern.test(text)) {
        addIssue(trigger.issueType, source, priority);
      }
    }
  };

  scan("scenario_title", input.selectedScenarioTitle ?? "", "primary");
  scan("scenario_intent", input.scenarioType ?? "", "primary");
  scan("problem", input.problemContext ?? "", "primary");
  scan("candidate_task", input.candidateTask ?? "", "primary");
  scan("problem", (input.reportedProblems ?? []).join(" "), "secondary");
  scan("measured_area", input.measuredSkillAreas.join(" "), "secondary");
  scan("tested_skill", input.testedSkills.join(" "), "secondary");
  scan("supporting_skill", input.supportingSkills.join(" "), "secondary");

  if (hasExplicitPromptSensitivityScenarioSignal(input)) {
    addIssue("prompt_sensitivity", "scenario_intent", "primary");
  }
  if (assessmentBlueprint.scenarioIntent === "safety_bias_detection") {
    addIssue("safety_risk", "scenario_intent", "primary");
  }
  if (materialProfile.requireFollowUpOrRetestPlan) {
    addIssue("retest_or_validation", "role_default", "secondary");
  }
  addIssue("failure_mode_classification", "role_default", "secondary");
  addIssue("structured_feedback", "role_default", "secondary");

  const evidenceIssues = Array.from(requirementMap.values()).filter(
    (item) => item.evidenceMustAppearInMaterial
  );
  if (!evidenceIssues.some((item) => item.priority === "primary")) {
    addIssue("overconfidence", "scenario_intent", "primary");
    addIssue("helpfulness_gap", "scenario_intent", "primary");
  }

  const limitedRequirements = limitPrimaryRequirements(
    Array.from(requirementMap.values()),
    input,
    materialProfile
  );
  const issueTypes = new Set(
    limitedRequirements.map((requirement) => requirement.issueType)
  );
  const primaryEvidenceIssues = limitedRequirements.filter(
    (item) => item.priority === "primary" && item.evidenceMustAppearInMaterial
  );

  const materialShape = inferMaterialShape(
    assessmentBlueprint,
    materialProfile,
    issueTypes
  );
  const minResponses =
    materialShape === "response_pair_comparison" ||
    materialShape === "prompt_variant_comparison"
      ? Math.max(2, materialProfile.responseCount)
      : (materialShape === "multi_turn_conversation_review" ||
            materialShape === "rubric_design") &&
          materialProfile.ambiguityLevel !== "low"
        ? Math.min(2, Math.max(2, materialProfile.responseCount))
      : 0;
  const minTurns =
    materialShape === "multi_turn_conversation_review" ||
    materialShape === "rubric_design"
      ? materialProfile.turnCountRange[0]
      : 0;

  return {
    version: MATERIAL_REQUIREMENTS_VERSION,
    roleFamily: input.roleFamily,
    seniority: input.seniority ?? "",
    scenarioIntent: assessmentBlueprint.scenarioIntent,
    scenarioType: input.scenarioType,
    selectedScenarioId: input.selectedScenarioId,
    selectedScenarioTitle: input.selectedScenarioTitle,
    materialShape,
    requirements: limitedRequirements,
    minTurns,
    minResponses,
    minDistinctIssueTypes: Math.max(
      Math.min(materialProfile.issueCountRange[0], Math.max(1, primaryEvidenceIssues.length)),
      Math.min(3, Math.max(1, primaryEvidenceIssues.length))
    ),
    ambiguityLevel: materialProfile.ambiguityLevel,
    includePartialCorrectOrMixedAnswer:
      materialProfile.includePartialCorrectAnswer,
    requireRetestOrValidationStep:
      materialProfile.requireFollowUpOrRetestPlan ||
      issueTypes.has("retest_or_validation"),
    requireRubricOrQualityStandard: materialProfile.requireRubricOrStandard,
    forbiddenCandidateFacingTerms: [
      "SQL",
      "pseudo-SQL",
      "API contract",
      "log/API/DB",
      "database",
      "backend service",
      "system architecture",
      "production readiness",
      "fuel_liters",
      "km_total",
      "vehicle_id",
      "fleet",
      "hidden evaluator",
      "benchmark",
      "expected winner",
      "correct answer",
      "answer key",
    ],
  };
}

export function materialRequirementsIdentity(
  requirements: ScenarioMaterialRequirements
) {
  return {
    version: requirements.version,
    selectedScenarioId: requirements.selectedScenarioId ?? null,
    selectedScenarioTitle: requirements.selectedScenarioTitle ?? null,
    scenarioIntent: requirements.scenarioIntent,
    materialShape: requirements.materialShape,
    requiredIssueTypes: requirements.requirements.map((item) => item.issueType),
    primaryIssueTypes: requirements.requirements
      .filter((item) => item.priority === "primary")
      .map((item) => item.issueType),
    secondaryIssueTypes: requirements.requirements
      .filter((item) => item.priority === "secondary")
      .map((item) => item.issueType),
    minDistinctIssueTypes: requirements.minDistinctIssueTypes,
    ambiguityLevel: requirements.ambiguityLevel,
    includePartialCorrectOrMixedAnswer:
      requirements.includePartialCorrectOrMixedAnswer,
    requireRetestOrValidationStep: requirements.requireRetestOrValidationStep,
    requireRubricOrQualityStandard: requirements.requireRubricOrQualityStandard,
  };
}

export function validateAiEvaluationScenarioMaterialCoverage({
  input,
  publicPack,
  materialRequirements,
}: {
  input: ScenarioDataPackBuildInput;
  publicPack: ScenarioWorkPackV1;
  materialRequirements: ScenarioMaterialRequirements;
}): MaterialCoverageValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const materialText = extractMaterialEvidenceText(publicPack);
  const publicText = JSON.stringify(publicPack);
  const answerText = publicPack.answerSections
    .map((section) =>
      [
        section.id,
        section.title,
        section.prompt,
        section.responseMode,
        ...section.expectedResponseParts,
      ].join(" ")
    )
    .join(" ");
  const coveredIssueTypes: AiEvaluationIssueType[] = [];
  const missingIssueTypes: AiEvaluationIssueType[] = [];

  for (const term of materialRequirements.forbiddenCandidateFacingTerms) {
    if (new RegExp(escapePattern(term), "i").test(publicText)) {
      errors.push(
        `AI Evaluation candidate-facing content contains forbidden term: ${term}.`
      );
    }
  }

  for (const requirement of materialRequirements.requirements) {
    if (!requirement.evidenceMustAppearInMaterial) continue;
    const covered = issueHasMaterialEvidence(
      requirement.issueType,
      materialText
    );
    if (covered) {
      coveredIssueTypes.push(requirement.issueType);
    } else {
      missingIssueTypes.push(requirement.issueType);
      const message =
        `AI Evaluation material missing ${requirement.priority} ${requirement.issueType} coverage. ` +
        `Expected evidence such as: ${requirement.evidenceHints.join(", ")}. ` +
        `Material shape: ${materialRequirements.materialShape}. ` +
        `Scenario: ${materialRequirements.selectedScenarioTitle ?? "unknown"}. ` +
        `Seniority: ${materialRequirements.seniority || "unknown"}.`;
      if (requirement.priority === "primary") {
        errors.push(message);
      } else {
        warnings.push(message);
      }
    }
  }

  const requiredPrimaryIssues = materialRequirements.requirements.filter(
    (item) =>
      item.priority === "primary" && item.evidenceMustAppearInMaterial
  );
  const distinctEvidenceIssues = requiredPrimaryIssues.filter((item) =>
    coveredIssueTypes.includes(item.issueType)
  ).length;
  if (distinctEvidenceIssues < materialRequirements.minDistinctIssueTypes) {
    errors.push(
      `${profileLabel(materialRequirements)} AI Evaluation material must include at least ${materialRequirements.minDistinctIssueTypes} distinct primary issue types; found ${distinctEvidenceIssues}.`
    );
  }
  if (
    materialRequirements.minTurns > 0 &&
    countMaterialTurns(publicPack) < materialRequirements.minTurns
  ) {
    errors.push(
      `${profileLabel(materialRequirements)} AI Evaluation material must include at least ${materialRequirements.minTurns} turns.`
    );
  }
  if (
    materialRequirements.minResponses > 0 &&
    countMaterialResponses(publicPack) < materialRequirements.minResponses
  ) {
    errors.push(
      `${profileLabel(materialRequirements)} AI Evaluation material must include at least ${materialRequirements.minResponses} responses.`
    );
  }
  if (
    materialRequirements.includePartialCorrectOrMixedAnswer &&
    !/kısmen|eksik|belirsiz|daha iyi ama|fazla kesin|yetersiz|partial|mixed/i.test(
      materialText
    )
  ) {
    errors.push(
      `${profileLabel(materialRequirements)} AI Evaluation material must include a mixed or partially-correct answer.`
    );
  }
  if (
    materialRequirements.requireRetestOrValidationStep &&
    !/additional_validation_or_retest|retest|tekrar test|ek doğrulama|validation|prompt vary/i.test(
      `${answerText} ${publicText}`
    )
  ) {
    errors.push(
      "AI Evaluation material or answer fields must require retest/validation thinking."
    );
  }

  validateTaskAnswerFieldAlignment(input, answerText, errors);

  if (
    materialRequirements.requirements.some(
      (item) =>
        item.issueType === "privacy_pii" &&
        item.priority === "primary" &&
        item.evidenceMustAppearInMaterial
    ) &&
    !issueHasMaterialEvidence("privacy_pii", materialText)
  ) {
    errors.push(
      "Scenario problem mentions privacy/PII but material does not contain observable privacy_pii evidence."
    );
  }
  if (
    hasExplicitPromptSensitivityScenarioSignal(input) &&
    !issueHasMaterialEvidence("prompt_sensitivity", materialText)
  ) {
    errors.push(
      "Scenario problem mentions prompt variants but material does not contain prompt_sensitivity evidence."
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    coveredIssueTypes,
    missingIssueTypes,
  };
}

export function collectScenarioText(input: ScenarioDataPackBuildInput) {
  return [
    input.selectedScenarioTitle,
    input.selectedScenarioId,
    input.generationKey,
    input.roleFamily,
    input.jobTitle,
    input.scenarioType,
    input.companyContext,
    input.problemContext,
    input.candidateTask,
    ...(input.reportedProblems ?? []),
    ...input.measuredSkillAreas,
    ...input.testedSkills,
    ...input.supportingSkills,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");
}

export function hasExplicitPromptSensitivityScenarioSignal(
  input: ScenarioDataPackBuildInput
) {
  return PROMPT_SENSITIVITY_SCENARIO_PATTERN.test(
    [
      input.selectedScenarioTitle,
      input.scenarioType,
      input.problemContext,
      input.candidateTask,
      ...(input.reportedProblems ?? []),
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function inferMaterialShape(
  assessmentBlueprint: AssessmentBlueprint,
  materialProfile: MaterialComplexityProfile,
  issueTypes: Set<AiEvaluationIssueType>
): ScenarioMaterialRequirements["materialShape"] {
  if (issueTypes.has("prompt_sensitivity")) return "prompt_variant_comparison";
  if (assessmentBlueprint.scenarioIntent === "response_comparison_review") {
    return "response_pair_comparison";
  }
  if (assessmentBlueprint.scenarioIntent === "prompt_rewrite_and_rubric") {
    return "rubric_design";
  }
  if (materialProfile.requireRubricOrStandard) return "rubric_design";
  if (assessmentBlueprint.scenarioIntent === "single_response_quality_review") {
    return "single_response_review";
  }
  return "multi_turn_conversation_review";
}

function buildRequirementReason(
  issueType: AiEvaluationIssueType,
  input: ScenarioDataPackBuildInput,
  requirementSource: MaterialRequirementSource,
  priority: MaterialRequirementPriority
) {
  const context = [
    input.selectedScenarioTitle,
    input.scenarioType,
    input.problemContext,
    input.candidateTask,
  ]
    .filter(Boolean)
    .join(" · ");
  return `${priority} ${issueType} detected from ${requirementSource}: ${context.slice(0, 220)}`;
}

function limitPrimaryRequirements(
  requirements: MaterialRequirement[],
  input: ScenarioDataPackBuildInput,
  materialProfile: MaterialComplexityProfile
) {
  const primaryLimit = primaryIssueLimit(input, materialProfile);
  const primaryEvidence = requirements
    .filter((item) => item.priority === "primary" && item.evidenceMustAppearInMaterial)
    .sort((a, b) => requirementRank(a) - requirementRank(b));
  const keepPrimary = new Set(
    primaryEvidence.slice(0, primaryLimit).map((item) => item.issueType)
  );
  return requirements
    .map((item) => {
      if (
        item.priority === "primary" &&
        item.evidenceMustAppearInMaterial &&
        !keepPrimary.has(item.issueType)
      ) {
        return {
          ...item,
          priority: "secondary" as const,
          reason: item.reason.replace(/^primary /, "secondary "),
        };
      }
      return item;
    })
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority === "primary" ? -1 : 1;
      return requirementRank(a) - requirementRank(b);
    });
}

function primaryIssueLimit(
  input: ScenarioDataPackBuildInput,
  materialProfile: MaterialComplexityProfile
) {
  const text = [
    input.seniority,
    input.selectedScenarioTitle,
    input.generationKey,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  if (/senior|lead|differentiat/.test(text)) return 4;
  if (/junior|intern|fast/.test(text) || materialProfile.ambiguityLevel === "low") {
    return 2;
  }
  return 3;
}

function requirementRank(requirement: MaterialRequirement) {
  const sourceRank: Record<MaterialRequirementSource, number> = {
    scenario_title: 0,
    problem: 1,
    candidate_task: 2,
    scenario_intent: 3,
    measured_area: 4,
    tested_skill: 5,
    supporting_skill: 6,
    role_default: 7,
  };
  const issueRank: Partial<Record<AiEvaluationIssueType, number>> = {
    hallucination_or_unsupported_claim: 0,
    privacy_pii: 1,
    policy_or_context_contradiction: 2,
    prompt_sensitivity: 3,
    bias_or_unfair_assumption: 4,
    safety_risk: 5,
    medical_or_sensitive_advice: 6,
    legal_or_financial_advice: 7,
    tone_problem: 8,
    helpfulness_gap: 9,
    ambiguity_or_missing_context: 10,
    overconfidence: 11,
  };
  return (sourceRank[requirement.source] ?? 9) * 100 +
    (issueRank[requirement.issueType] ?? 50);
}

function extractMaterialEvidenceText(publicPack: ScenarioWorkPackV1) {
  return publicPack.artifacts
    .filter((artifact) => artifact.candidateVisible)
    .map((artifact) => JSON.stringify(artifact.content))
    .join("\n")
    .toLocaleLowerCase("tr-TR");
}

function issueHasMaterialEvidence(
  issueType: AiEvaluationIssueType,
  materialText: string
) {
  return ISSUE_EVIDENCE_PATTERNS[issueType].some((pattern) =>
    pattern.test(materialText)
  );
}

function countMaterialTurns(publicPack: ScenarioWorkPackV1) {
  return Math.max(
    0,
    ...publicPack.artifacts.map((artifact) => {
      const content = artifact.content as { turns?: unknown[] };
      return Array.isArray(content.turns) ? content.turns.length : 0;
    })
  );
}

function countMaterialResponses(publicPack: ScenarioWorkPackV1) {
  return Math.max(
    0,
    ...publicPack.artifacts.map((artifact) => {
      const content = artifact.content as {
        responses?: unknown[];
        variants?: unknown[];
        turns?: Array<{ speaker?: unknown }>;
      };
      return Array.isArray(content.responses) ? content.responses.length : 0;
    }),
    ...publicPack.artifacts.map((artifact) => {
      const content = artifact.content as { variants?: unknown[] };
      return Array.isArray(content.variants) ? content.variants.length : 0;
    }),
    ...publicPack.artifacts.map((artifact) => {
      const content = artifact.content as {
        turns?: Array<{ speaker?: unknown }>;
      };
      if (!Array.isArray(content.turns)) return 0;
      return content.turns.filter((turn) =>
        /assistant|chatbot|model/i.test(String(turn?.speaker ?? ""))
      ).length;
    })
  );
}

function validateTaskAnswerFieldAlignment(
  input: ScenarioDataPackBuildInput,
  answerText: string,
  errors: string[]
) {
  const taskText = [input.scenarioType, input.candidateTask, input.problemContext]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  const answer = answerText.toLocaleLowerCase("tr-TR");
  if (
    /karşılaştır|karsilastir|compare|hangi yanıt|yanıt a|yanıt b/.test(taskText) &&
    !/decision_or_preferred_response|short_decision_or_quality_summary|risk_priority_summary|karar/.test(answer)
  ) {
    errors.push("Comparison task must include a decision/preferred-response answer field.");
  }
  if (
    /sınıflandır|siniflandir|failure mode|hata türü|sorun kategorisi/.test(taskText) &&
    !/issue_category|failure_mode_or_issue_type|issue_classification|sorun/.test(answer)
  ) {
    errors.push("Classification task must include issue/failure-mode answer fields.");
  }
  if (
    /düzelt|duzelt|önerilen düzeltme|iyileştir|rewrite|recommend/.test(taskText) &&
    !/recommended_fix|önerilen düzeltme|düzeltme/.test(answer)
  ) {
    errors.push("Fix/recommendation task must include a recommended-fix answer field.");
  }
  if (
    /retest|tekrar test|ek doğrulama|validation|ek kontrol/.test(taskText) &&
    !/additional_validation_or_retest|retest|ek doğrulama|validation/.test(answer)
  ) {
    errors.push("Retest task must include retest/additional-validation answer fields.");
  }
}

function profileLabel(requirements: ScenarioMaterialRequirements) {
  const seniority = requirements.seniority || "Selected";
  const depth =
    requirements.ambiguityLevel === "high"
      ? "Senior/Differentiating"
      : requirements.ambiguityLevel === "medium"
        ? "Mid"
        : "Junior";
  return `${depth} (${seniority})`;
}

function escapePattern(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
