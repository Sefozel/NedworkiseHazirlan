import {
  EVALUATION_APPROACH_CATALOG,
  EVALUATION_INTENT_LABELS,
  EVALUATION_PRIORITY_CATALOG,
  MEASUREMENT_AREA_CATALOG,
  approachById,
  measurementAreaById,
  priorityById,
} from "@/lib/evaluation-framework/catalog";
import { buildEvaluationPlanInputHash } from "@/lib/evaluation-framework/input";
import {
  AI_EVALUATION_PLAN_SCHEMA_VERSION,
  APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_FRAMEWORK_VERSION,
  EVALUATION_PLAN_PROMPT_VERSION,
  type AiEvaluationPlanDraft,
  type ApprovedEvaluationPlan,
  type EvaluationIntent,
  type EvaluationPlanInput,
} from "@/lib/evaluation-framework/types";
import { assertAiEvaluationPlanDraft } from "@/lib/evaluation-framework/schema";

type Blueprint = {
  measurementAreas: string[];
  priorities: string[];
  approaches: string[];
};

const ROLE_BLUEPRINTS: Record<string, Blueprint> = {
  backend_api: {
    measurementAreas: [
      "code_reading_debugging",
      "api_service_behavior",
      "data_modeling_persistence",
      "validation_quality",
      "test_design",
      "technical_business_communication",
      "architecture_maintainability",
    ],
    priorities: [
      "correctness_quality",
      "validation_testing",
      "product_business_logic",
      "technical_communication",
      "maintainability",
    ],
    approaches: ["debugging_root_cause", "code_review", "feature_design"],
  },
  full_stack_web: {
    measurementAreas: [
      "ui_component_behavior",
      "api_service_behavior",
      "data_flow_integration",
      "data_modeling_persistence",
      "test_design",
      "state_management",
      "technical_business_communication",
    ],
    priorities: [
      "correctness_quality",
      "validation_testing",
      "product_business_logic",
      "technical_communication",
      "maintainability",
    ],
    approaches: ["end_to_end_implementation", "code_review", "debugging_root_cause"],
  },
  frontend: {
    measurementAreas: [
      "ui_component_behavior",
      "state_management",
      "responsive_accessibility",
      "data_flow_integration",
      "test_design",
      "frontend_performance",
    ],
    priorities: [
      "correctness_quality",
      "ux_accessibility",
      "validation_testing",
      "technical_communication",
      "performance_efficiency",
    ],
    approaches: ["feature_design", "debugging_root_cause", "code_review"],
  },
  data_analyst_bi: {
    measurementAreas: [
      "sql_metric_analysis",
      "data_validation_quality",
      "product_business_context",
      "evidence_based_reasoning",
      "technical_business_communication",
      "data_modeling_analytics",
    ],
    priorities: [
      "data_quality",
      "product_business_logic",
      "technical_communication",
      "correctness_quality",
      "validation_testing",
    ],
    approaches: ["sql_data_analysis", "product_technical_case", "live_followup_validation"],
  },
  data_engineering: {
    measurementAreas: [
      "data_pipeline_transformation",
      "data_modeling_analytics",
      "data_validation_quality",
      "operational_reliability",
      "cloud_infrastructure_automation",
      "performance_scalability",
    ],
    priorities: [
      "data_quality",
      "operational_reliability",
      "performance_efficiency",
      "maintainability",
      "validation_testing",
    ],
    approaches: ["data_quality_pipeline_case", "debugging_root_cause", "system_design_tradeoff"],
  },
  applied_ai_ml_llm: {
    measurementAreas: [
      "training_data_quality",
      "llm_output_evaluation",
      "model_ml_evaluation",
      "agent_workflow_design",
      "ai_failure_mode_reasoning",
      "validation_quality",
      "security_privacy_reasoning",
    ],
    priorities: [
      "correctness_quality",
      "validation_testing",
      "data_quality",
      "technical_communication",
      "security_privacy",
    ],
    approaches: ["ai_llm_workflow_evaluation", "data_quality_pipeline_case", "code_review"],
  },
  qa_test: {
    measurementAreas: [
      "test_design",
      "defect_risk_analysis",
      "code_reading_debugging",
      "technical_business_communication",
      "validation_quality",
      "test_automation",
    ],
    priorities: [
      "validation_testing",
      "correctness_quality",
      "technical_communication",
      "maintainability",
    ],
    approaches: ["test_design_automation", "debugging_root_cause", "code_review"],
  },
  cloud_devops_sre: {
    measurementAreas: [
      "observability_incident_analysis",
      "operational_reliability",
      "cloud_infrastructure_automation",
      "security_privacy_reasoning",
      "performance_scalability",
      "technical_business_communication",
    ],
    priorities: [
      "operational_reliability",
      "security_privacy",
      "performance_efficiency",
      "technical_communication",
      "validation_testing",
    ],
    approaches: ["incident_reliability_analysis", "system_design_tradeoff", "debugging_root_cause"],
  },
  cybersecurity: {
    measurementAreas: [
      "security_privacy_reasoning",
      "evidence_based_reasoning",
      "defect_risk_analysis",
      "technical_business_communication",
      "validation_quality",
    ],
    priorities: [
      "security_privacy",
      "correctness_quality",
      "technical_communication",
      "validation_testing",
    ],
    approaches: ["security_threat_assessment", "code_review", "live_followup_validation"],
  },
  support_implementation: {
    measurementAreas: [
      "customer_implementation_troubleshooting",
      "configuration_integration_reasoning",
      "evidence_based_reasoning",
      "technical_business_communication",
      "product_business_context",
    ],
    priorities: [
      "technical_communication",
      "product_business_logic",
      "correctness_quality",
      "speed_pragmatism",
    ],
    approaches: [
      "integration_implementation_troubleshooting",
      "product_technical_case",
      "live_followup_validation",
    ],
  },
  mobile_engineering: {
    measurementAreas: [
      "mobile_lifecycle_offline",
      "device_platform_constraints",
      "ui_component_behavior",
      "data_flow_integration",
      "test_design",
      "performance_scalability",
    ],
    priorities: [
      "correctness_quality",
      "ux_accessibility",
      "validation_testing",
      "performance_efficiency",
    ],
    approaches: ["feature_design", "debugging_root_cause", "code_review"],
  },
  software_generalist: {
    measurementAreas: [
      "problem_framing",
      "code_reading_debugging",
      "validation_quality",
      "technical_business_communication",
      "product_business_context",
    ],
    priorities: [
      "correctness_quality",
      "validation_testing",
      "technical_communication",
      "product_business_logic",
    ],
    approaches: ["debugging_root_cause", "code_review", "product_technical_case"],
  },
  other_technical: {
    measurementAreas: [
      "problem_framing",
      "evidence_based_reasoning",
      "validation_quality",
      "technical_business_communication",
      "product_business_context",
    ],
    priorities: [
      "correctness_quality",
      "technical_communication",
      "validation_testing",
      "product_business_logic",
    ],
    approaches: ["product_technical_case", "live_followup_validation", "debugging_root_cause"],
  },
};

const INTENT_OVERRIDES: Record<EvaluationIntent, Partial<Blueprint> & { duration: number; depth: "short" | "balanced" | "deep" }> = {
  quick_screening: {
    duration: 12,
    depth: "short",
    priorities: ["speed_pragmatism", "correctness_quality", "technical_communication"],
  },
  balanced_evidence: { duration: 20, depth: "balanced" },
  differentiate_strong_candidates: {
    duration: 30,
    depth: "deep",
    priorities: ["correctness_quality", "maintainability", "validation_testing", "technical_communication"],
  },
  junior_friendly: {
    duration: 15,
    depth: "short",
    measurementAreas: ["problem_framing", "validation_quality", "technical_business_communication"],
    priorities: ["correctness_quality", "validation_testing", "technical_communication"],
  },
  production_readiness: {
    duration: 30,
    depth: "deep",
    priorities: ["operational_reliability", "validation_testing", "security_privacy", "performance_efficiency"],
  },
  consulting_customer_fit: {
    duration: 20,
    depth: "balanced",
    measurementAreas: ["customer_implementation_troubleshooting", "technical_business_communication"],
    priorities: ["technical_communication", "product_business_logic", "maintainability"],
  },
  live_interview_preparation: {
    duration: 18,
    depth: "short",
    approaches: ["live_followup_validation", "product_technical_case", "debugging_root_cause"],
  },
};

const OVERLAY_PRIORITY_HINTS: Record<string, string[]> = {
  fintech_payments: ["correctness_quality", "security_privacy", "operational_reliability", "data_quality"],
  ecommerce_retail: ["product_business_logic", "performance_efficiency", "data_quality"],
  it_services_consulting: ["technical_communication", "product_business_logic", "maintainability"],
  software_saas: ["maintainability", "product_business_logic", "technical_communication"],
  ai_product: ["validation_testing", "data_quality", "security_privacy"],
  manufacturing_iot: ["operational_reliability", "performance_efficiency"],
  healthtech: ["security_privacy", "data_quality", "correctness_quality"],
  general_other: [],
};

export function buildManualEvaluationPlanDraft({
  input,
  model,
  planRunId = `manual-${Date.now()}`,
}: {
  input: EvaluationPlanInput;
  model: string;
  planRunId?: string;
}): AiEvaluationPlanDraft {
  const blueprint =
    ROLE_BLUEPRINTS[input.role.canonicalRoleFamily] ?? ROLE_BLUEPRINTS.other_technical;
  const intent = INTENT_OVERRIDES[input.evaluationIntent];
  const seniority = input.role.seniority.toLowerCase();
  const areaIds = unique([
    ...(intent.measurementAreas ?? []),
    ...blueprint.measurementAreas,
  ])
    .filter((id) =>
      seniority === "intern" || seniority === "junior"
        ? !["architecture_maintainability", "architecture_scalability", "performance_scalability"].includes(id)
        : true
    )
    .filter(measurementAreaById)
    .slice(0, 7);
  const selectedAreaLimit = input.evaluationIntent === "quick_screening" ? 3 : 4;
  const priorityIds = unique([
    ...(intent.priorities ?? []),
    ...(OVERLAY_PRIORITY_HINTS[input.companyContext.industryOverlay] ?? []),
    ...blueprint.priorities,
  ])
    .filter((id) =>
      seniority === "intern" || seniority === "junior"
        ? !["architecture_scalability", "operational_reliability"].includes(id)
        : true
    )
    .filter(priorityById)
    .slice(0, 6);
  const selectedPriorityLimit = input.evaluationIntent === "quick_screening" ? 3 : 4;
  const approachIds = unique([...(intent.approaches ?? []), ...blueprint.approaches])
    .filter(approachById)
    .slice(0, 3);

  const draft = {
    schemaVersion: AI_EVALUATION_PLAN_SCHEMA_VERSION,
    catalogVersion: EVALUATION_FRAMEWORK_VERSION,
    inputHash: buildEvaluationPlanInputHash(input, model),
    planRunId,
    model,
    promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
    generatedAt: new Date().toISOString(),
    roleFamilyUsed: input.role.canonicalRoleFamily,
    seniorityUsed: input.role.seniority,
    industryOverlayUsed: input.companyContext.industryOverlay,
    evaluationIntent: input.evaluationIntent,
    measurementAreaCandidates: areaIds.map((id, index) => ({
      id,
      reason: reasonForMeasurement(id, input),
      selectedByDefault: index < selectedAreaLimit,
      importance: index < selectedAreaLimit ? "primary" : "supporting",
    })),
    priorityCandidates: priorityIds.map((id, index) => ({
      id,
      reason: reasonForPriority(id, input),
      selectedByDefault: index < selectedPriorityLimit,
    })),
    approachCandidates: approachIds.map((id, index) => ({
      id,
      reason: reasonForApproach(id, input),
      recommended: index === 0,
    })),
    suggestedDurationMinutes: durationForSeniority(intent.duration, seniority),
    suggestedDepth: intent.depth,
    expectedEvidence: expectedEvidenceFor(input),
    avoidAsPrimary: avoidFor(input),
    clarificationWarnings: clarificationWarningsFor(input),
    requiresCompanyApproval: true,
  } satisfies AiEvaluationPlanDraft;

  return assertAiEvaluationPlanDraft(draft);
}

export function approveEvaluationPlanDraft({
  draft,
  approvedJobAnalysisId,
  approvedBy,
  measurementAreaIds,
  priorityIds,
  approachId,
  customMeasurementAreas = [],
  customApproach = null,
  companyNotes = null,
}: {
  draft: AiEvaluationPlanDraft;
  approvedJobAnalysisId: string;
  approvedBy: string;
  measurementAreaIds?: string[];
  priorityIds?: string[];
  approachId?: string;
  customMeasurementAreas?: ApprovedEvaluationPlan["customMeasurementAreas"];
  customApproach?: ApprovedEvaluationPlan["customApproach"];
  companyNotes?: string | null;
}): ApprovedEvaluationPlan {
  const selectedAreas =
    measurementAreaIds ??
    draft.measurementAreaCandidates
      .filter((item) => item.selectedByDefault)
      .map((item) => item.id);
  const selectedPriorities =
    priorityIds ??
    draft.priorityCandidates
      .filter((item) => item.selectedByDefault)
      .map((item) => item.id);
  const selectedApproach =
    approachId ??
    draft.approachCandidates.find((item) => item.recommended)?.id ??
    draft.approachCandidates[0]?.id;
  return {
    schemaVersion: APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
    catalogVersion: EVALUATION_FRAMEWORK_VERSION,
    approvedJobAnalysisId,
    evaluationIntent: draft.evaluationIntent,
    measurementAreaIds: selectedAreas,
    customMeasurementAreas,
    priorityIds: selectedPriorities,
    approachId: selectedApproach,
    customApproach,
    durationMinutes: draft.suggestedDurationMinutes,
    depth: draft.suggestedDepth,
    companyNotes,
    approvedBy,
    approvedAt: new Date().toISOString(),
    sourceAiPlanRunId: draft.planRunId,
    planInputHash: draft.inputHash,
  };
}

export function evaluationPlanSummary(plan: ApprovedEvaluationPlan) {
  const measurementAreaLabels = plan.measurementAreaIds.map(
    (id) => measurementAreaById(id)?.labels.tr ?? id
  );
  const priorityLabels = plan.priorityIds.map((id) => priorityById(id)?.labels.tr ?? id);
  const approach = approachById(plan.approachId);
  return {
    intentLabel: EVALUATION_INTENT_LABELS[plan.evaluationIntent],
    measurementAreaLabels,
    priorityLabels,
    approachLabel: plan.customApproach?.label ?? approach?.labels.tr ?? plan.approachId,
    approachDescription:
      plan.customApproach?.description ?? approach?.description.tr ?? "",
  };
}

export function isEvaluationPlanStale({
  plan,
  input,
  model,
}: {
  plan: ApprovedEvaluationPlan | null | undefined;
  input: EvaluationPlanInput;
  model: string;
}) {
  if (!plan) return true;
  return plan.planInputHash !== buildEvaluationPlanInputHash(input, model);
}

function reasonForMeasurement(id: string, input: EvaluationPlanInput) {
  const item = measurementAreaById(id);
  return `${item?.labels.tr ?? id}, ${input.role.title || input.role.roleFamily} rolünün ${input.role.seniority} seviyesi ve ${EVALUATION_INTENT_LABELS[input.evaluationIntent]} amacıyla uyumlu.`;
}

function reasonForPriority(id: string, input: EvaluationPlanInput) {
  const item = priorityById(id);
  return `${item?.labels.tr ?? id}, ${input.companyContext.industryOverlay} sektör bağlamında ve firma amacıyla dengeli bir sinyal verir.`;
}

function reasonForApproach(id: string, input: EvaluationPlanInput) {
  const item = approachById(id);
  return `${item?.labels.tr ?? id}, ${input.role.canonicalRoleFamily} rolünde adaydan gözlenebilir teknik kanıt üretir.`;
}

function durationForSeniority(base: number, seniority: string) {
  if (/intern|junior/.test(seniority)) return Math.min(base, 18);
  if (/mid_plus|senior|lead/.test(seniority)) return Math.max(base, 30);
  return base;
}

function expectedEvidenceFor(input: EvaluationPlanInput) {
  return unique([
    "Aday kararını açık kanıt, edge-case veya doğrulama adımıyla destekler.",
    "Aday teknik trade-off'u rol ve ürün bağlamıyla ilişkilendirir.",
    input.skills.core.length
      ? `Aday core becerilerden en az birini doğrudan kullanır: ${input.skills.core.slice(0, 4).join(", ")}.`
      : "Aday firma tarafından onaylanan core beceriyi görünür biçimde kullanır.",
    input.realJobProblem
      ? "Aday gerçek iş problemine uygulanabilir bir çözüm kapsamı çizer."
      : "Aday eksik bağlam için netleştirici soru sorar.",
  ]);
}

function avoidFor(input: EvaluationPlanInput) {
  const common = [
    "İlanda veya onaylı planda olmayan benchmark beceriyi primary konu yapma.",
    "Firma onayı olmayan Role Intelligence, ESCO veya eski scenarioBrief önerilerini primary scope yapma.",
  ];
  if (input.role.canonicalRoleFamily !== "cloud_devops_sre") {
    common.push("Onaylanmamış incident/on-call/DevOps ownership senaryosu kurma.");
  }
  if (input.role.canonicalRoleFamily !== "data_engineering") {
    common.push("Onaylanmamış data pipeline ownership senaryosu kurma.");
  }
  return common;
}

function clarificationWarningsFor(input: EvaluationPlanInput) {
  const warnings: string[] = [];
  if (!input.realJobProblem) {
    warnings.push("Gerçek iş problemi belirsiz; senaryo üretiminden önce firma odağı netleştirilmeli.");
  }
  if (!input.skills.core.length) {
    warnings.push("Onaylı core skill listesi boş; ölçüm planı firma onayıyla tamamlanmalı.");
  }
  if (input.role.canonicalRoleFamily === "other_technical") {
    warnings.push("Rol ailesi güvenli biçimde normalize edilemedi; firma rolü onaylamalı.");
  }
  return warnings;
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items.filter(Boolean)));
}
