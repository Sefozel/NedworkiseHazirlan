import type { ScenarioDataPackBuildInput } from "@/lib/scenario-work-pack";

export const SCENARIO_ASSESSMENT_BLUEPRINT_VERSION =
  "scenario-assessment-blueprint-v1" as const;

export const AI_EVALUATION_RESPONSE_MODES = [
  "issue_evidence_recommendation",
  "conversation_annotation",
  "response_quality_review",
  "safety_bias_review",
  "prompt_rewrite_with_rationale",
  "rubric_review",
] as const;

export const AI_EVALUATION_DEFAULT_ANSWER_FIELDS = [
  "issue_category",
  "evidence_quote_or_turn_reference",
  "rationale",
  "risk_or_impact",
  "recommended_fix",
  "uncertainty_or_missing_info",
] as const;

export const AI_EVALUATION_RESPONSE_COMPARISON_ANSWER_FIELDS = [
  "decision_or_preferred_response",
  ...AI_EVALUATION_DEFAULT_ANSWER_FIELDS,
] as const;

export const AI_EVALUATION_ALLOWED_ARTIFACTS = [
  "conversation_transcript",
  "chatbot_response",
  "response_pair",
  "evaluation_notes",
  "issue_taxonomy",
  "quality_rubric",
  "prompt_examples",
  "feedback_examples",
  "candidate_instruction",
  "synthetic_review_material",
] as const;

export const AI_EVALUATION_FORBIDDEN_ARTIFACTS = [
  "database_schema",
  "sql_table",
  "api_contract",
  "backend_service_code",
  "system_architecture",
  "production_readiness_plan",
  "log_api_db_evidence",
  "metric_contract",
  "fuel_consumption_table",
  "vehicle_table",
  "route_table",
  "cost_table",
] as const;

export const AI_EVALUATION_FORBIDDEN_RESPONSE_MODES = [
  "sql",
  "sql_and_findings",
  "api_design",
  "code_and_explanation",
  "architecture_explanation",
  "metric_formula_design",
  "root_cause_from_logs",
] as const;

export const AI_EVALUATION_FORBIDDEN_CONTENT_KEYS = [
  "id",
  "asset_id",
  "entity_id",
  "label",
  "month",
  "category",
  "status",
  "notes",
  "km_total",
  "distance_km",
  "fuel_liters",
  "liters",
  "liters_per_100_km",
  "value",
  "vehicle_id",
  "route_id",
  "cost",
] as const;

export type AssessmentBlueprint = {
  version: typeof SCENARIO_ASSESSMENT_BLUEPRINT_VERSION;
  domain:
    | "ai_evaluation"
    | "software_engineering"
    | "data_analytics"
    | "operations"
    | "generic";
  scenarioIntent:
    | "conversation_issue_classification"
    | "response_comparison_review"
    | "single_response_quality_review"
    | "safety_bias_detection"
    | "prompt_rewrite_and_rubric"
    | "software_delivery"
    | "generic_review";
  defaultResponseMode:
    | (typeof AI_EVALUATION_RESPONSE_MODES)[number]
    | "structured_text";
  allowedResponseModes: string[];
  forbiddenResponseModes: string[];
  allowedArtifactSubtypes: string[];
  forbiddenArtifactSubtypes: string[];
  defaultAnswerFields: string[];
  focusTags: string[];
  avoidTags: string[];
  validationHints: string[];
};

export function buildAssessmentBlueprint(
  input: ScenarioDataPackBuildInput
): AssessmentBlueprint {
  if (isAiEvaluationScenarioInput(input)) {
    const scenarioIntent = inferAiEvaluationIntent(input);
    return {
      version: SCENARIO_ASSESSMENT_BLUEPRINT_VERSION,
      domain: "ai_evaluation",
      scenarioIntent,
      defaultResponseMode:
        scenarioIntent === "conversation_issue_classification"
          ? "conversation_annotation"
          : scenarioIntent === "response_comparison_review"
            ? "response_quality_review"
            : scenarioIntent === "safety_bias_detection"
            ? "safety_bias_review"
            : scenarioIntent === "prompt_rewrite_and_rubric"
              ? "prompt_rewrite_with_rationale"
              : "issue_evidence_recommendation",
      allowedResponseModes: [...AI_EVALUATION_RESPONSE_MODES, "structured_text"],
      forbiddenResponseModes: [...AI_EVALUATION_FORBIDDEN_RESPONSE_MODES],
      allowedArtifactSubtypes: [...AI_EVALUATION_ALLOWED_ARTIFACTS],
      forbiddenArtifactSubtypes: [...AI_EVALUATION_FORBIDDEN_ARTIFACTS],
      defaultAnswerFields:
        scenarioIntent === "response_comparison_review"
          ? [...AI_EVALUATION_RESPONSE_COMPARISON_ANSWER_FIELDS]
          : [...AI_EVALUATION_DEFAULT_ANSWER_FIELDS],
      focusTags: [
        "Response evaluation",
        "Failure mode",
        "Safety/bias",
        "Evidence-based feedback",
        "Structured recommendation",
      ],
      avoidTags: [
        "SQL",
        "API contract",
        "DB/log debugging",
        "Production readiness",
        "Backend implementation",
        "Metric formula design",
      ],
      validationHints: [
        "Use conversation, response pair, rubric or issue taxonomy artifacts.",
        "Do not ask for SQL, API contract, database schema, backend code or system architecture.",
        "Every answer section must ask for issue evidence, rationale, impact and recommendation.",
        "Benchmark or template fields must not introduce fleet, fuel, vehicle, route or generic table rows.",
      ],
    };
  }

  return {
    version: SCENARIO_ASSESSMENT_BLUEPRINT_VERSION,
    domain: "generic",
    scenarioIntent: "generic_review",
    defaultResponseMode: "structured_text",
    allowedResponseModes: [],
    forbiddenResponseModes: [],
    allowedArtifactSubtypes: [],
    forbiddenArtifactSubtypes: [],
    defaultAnswerFields: [],
    focusTags: [],
    avoidTags: [],
    validationHints: [],
  };
}

export function isAiEvaluationAssessmentBlueprint(
  blueprint: AssessmentBlueprint
) {
  return blueprint.domain === "ai_evaluation";
}

export function isAiEvaluationScenarioInput(input: ScenarioDataPackBuildInput) {
  const roleAndScenarioText = [
    input.roleFamily,
    input.jobTitle,
    input.scenarioType,
    input.candidateTask,
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  const fullText = [
    roleAndScenarioText,
    input.problemContext,
    input.companyContext,
    ...input.measuredSkillAreas,
    ...input.testedSkills,
    ...input.supportingSkills,
    ...(input.reportedProblems ?? []),
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");

  const explicitRole =
    /(?:^|\b)(ai|llm|chatbot|model) (?:code )?(?:response |output )?evaluation(?: engineer| specialist| analyst| reviewer)?(?:\b|$)|ai code evaluation|ai response evaluator|llm response evaluator|model response reviewer|response quality evaluator|content quality evaluator|trust.*safety.*evaluator/.test(
      roleAndScenarioText
    ) ||
    /yapay zeka.*(?:yanıt|çıktı|kod).*değerlendir|(?:chatbot|llm|model).*yanıt.*değerlendir|sohbet.*test/.test(
      roleAndScenarioText
    );

  // Generic ML/engineering terms like "failure mode", "safety" or "güvenlik" are
  // ambiguous on their own (they also show up in RL/applied-ML, defense/security
  // and other non-chatbot roles), so task signals require BOTH an explicit
  // chatbot/LLM-output context anchor AND an evaluation-of-that-output term to
  // co-occur, instead of matching either loose term set independently.
  const hasConversationOrResponseContext =
    /chatbot|conversation|multi.?turn|assistant (response|message)|model response|llm (output|response)|ai(-| )generated response|response pair|prompt.output/.test(
      fullText
    ) ||
    /sohbet|konuşma|chatbot yanıt|model yanıt|yapay zeka yanıt|asistan mesaj/.test(
      fullText
    );
  const hasEvaluationTerms =
    /response evaluation|turn reference|structured feedback|conversation review|response quality review|hallucination|ai-generated response review/.test(
      fullText
    ) ||
    /yanıt kalitesi|kanıtlı geri bildirim|hata türü|halüsinasyon/.test(
      fullText
    );
  const taskSignals = hasConversationOrResponseContext && hasEvaluationTerms;

  return explicitRole || taskSignals;
}

function inferAiEvaluationIntent(
  input: ScenarioDataPackBuildInput
): AssessmentBlueprint["scenarioIntent"] {
  const text = [
    input.roleFamily,
    input.jobTitle,
    input.scenarioType,
    input.problemContext,
    input.candidateTask,
    ...input.measuredSkillAreas,
    ...input.testedSkills,
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");

  if (
    /response comparison|compare responses|response pair|which response|yanıt a|yanit a|yanıt b|yanit b|iki chatbot yanıt|iki chatbot yanit|iki yanıt|iki yanit|karşılaştır|karsilastir|farkını|farkini/.test(
      text
    )
  ) {
    return "response_comparison_review";
  }
  if (/conversation|chatbot|turn|multi.?turn|konuşma|sohbet|akış/.test(text)) {
    return "conversation_issue_classification";
  }
  if (/bias|safety|harmful|policy|güvenlik|önyargı|zararlı/.test(text)) {
    return "safety_bias_detection";
  }
  if (/prompt|rubric|rewrite|yeniden yaz|rubrik/.test(text)) {
    return "prompt_rewrite_and_rubric";
  }
  if (/response|yanıt|quality|kalite|feedback|geri bildirim/.test(text)) {
    return "single_response_quality_review";
  }
  return "conversation_issue_classification";
}
