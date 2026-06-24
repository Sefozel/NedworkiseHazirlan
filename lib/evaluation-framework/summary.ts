import {
  EVALUATION_INTENT_LABELS,
  approachById,
  measurementAreaById,
  priorityById,
} from "@/lib/evaluation-framework/catalog";
import type { ApprovedEvaluationPlan } from "@/lib/evaluation-framework/types";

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
