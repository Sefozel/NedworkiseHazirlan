import { buildEvaluationPlanInputHash } from "@/lib/evaluation-framework/input";
import type {
  AiEvaluationPlanDraft,
  EvaluationPlanInput,
} from "@/lib/evaluation-framework/types";

type EvaluationPlanIdentityFields = Pick<
  AiEvaluationPlanDraft,
  "inputHash" | "roleFamilyUsed" | "seniorityUsed" | "industryOverlayUsed"
>;

export function applyCanonicalEvaluationPlanIdentity<
  T extends object,
>(
  plan: T,
  input: EvaluationPlanInput,
  model: string
): T & EvaluationPlanIdentityFields {
  return {
    ...plan,
    inputHash: buildEvaluationPlanInputHash(input, model),
    roleFamilyUsed: input.role.canonicalRoleFamily,
    seniorityUsed: input.role.seniority,
    industryOverlayUsed: input.companyContext.industryOverlay,
  };
}
