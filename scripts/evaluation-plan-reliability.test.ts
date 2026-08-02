import assert from "node:assert/strict";
import {
  buildEvaluationPlanInput,
  buildEvaluationPlanInputHash,
} from "../lib/evaluation-framework/input";
import { requestReliableEvaluationPlanDraft } from "../lib/evaluation-framework/reliable-plan";
import { aiEvaluationPlanDraftSchema } from "../lib/evaluation-framework/schema";
import {
  AI_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_PLAN_PROMPT_VERSION,
} from "../lib/evaluation-framework/types";

async function main() {
  const input = buildEvaluationPlanInput({
    approvedJobAnalysisId: "approved_job_reliability",
    jobTitle: "Full Stack Developer",
    roleFamily: "Full Stack Development",
    specialization: "JavaScript Full Stack",
    seniority: "Mid",
    sector: "Software",
    productType: "Fleet operations web app",
    targetUsers: ["Operations users"],
    realJobProblem: "Fuel consumption reporting needs API/UI/data validation.",
    responsibilities: ["Build React/Node full-stack features"],
    coreSkills: ["React", "Node.js", "REST API", "Relational database"],
    supportingSkills: ["Testing"],
    preferredSkills: ["AI integration awareness"],
    evaluationIntent: "balanced_evidence",
    model: "test-model",
  });

  const result = await requestReliableEvaluationPlanDraft({
    input,
    config: {
      provider: "openai",
      model: "test-model",
      promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
      schemaVersion: AI_EVALUATION_PLAN_SCHEMA_VERSION,
      timeoutMs: 1,
      apiKey: undefined,
      // EvaluationPlanConfig'de zorunlu (lib/evaluation-framework/types.ts:198).
      reasoningEffort: "medium",
    },
    bypassCache: true,
  });

  assert.equal(result.ok, true);
  assert.equal(result.source, "deterministic_catalog_fallback");
  assert.equal(
    result.draft.inputHash,
    buildEvaluationPlanInputHash(input, "test-model")
  );
  assert.ok(result.warnings.some((warning) => /provider/i.test(warning)));
  assert.equal(aiEvaluationPlanDraftSchema.safeParse(result.draft).success, true);
  assert.ok(result.draft.measurementAreaCandidates.every((item) => item.id && !item.id.includes(" ")));
  assert.ok(result.draft.priorityCandidates.every((item) => item.id && !item.id.includes(" ")));
  assert.ok(result.draft.approachCandidates.every((item) => item.id && !item.id.includes(" ")));

  console.log("evaluation-plan-reliability tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
