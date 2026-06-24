import type { EvaluationPlanInput } from "@/lib/evaluation-framework/types";
import { AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA } from "@/lib/evaluation-framework/schema";

export { AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA };

export function buildEvaluationPlanPrompt(input: EvaluationPlanInput) {
  return [
    {
      role: "system",
      content:
        "NEDA icin role-aware teknik degerlendirme plani oneriyorsun. Sadece verilen katalog ID'lerinden secim yap. Firma onayi final kapidir. Cikti yalnizca JSON schema formatinda olmali.",
    },
    {
      role: "user",
      content: JSON.stringify(
        {
          task: "Create a role-aware evaluation plan draft from the approved job analysis.",
          nonNegotiableRules: [
            "Use only catalog ids from the provided catalogs.",
            "Do not change or override the approved role family.",
            "Industry overlay may influence context and priorities but never role identity.",
            "Benchmark-only or unsupported skills cannot become primary measurement areas.",
            "Support/preferred skills may be included only with a reason and company approval.",
            "Intern/junior roles should not default to architecture/scalability unless explicit responsibility exists.",
            "Return 5-8 measurement area candidates with 3-5 selectedByDefault.",
            "Return 4-6 priority candidates with 3-4 selectedByDefault.",
            "Return 2-3 approach candidates with exactly one recommended.",
            "requiresCompanyApproval must be true.",
          ],
          input,
        },
        null,
        2
      ),
    },
  ];
}
