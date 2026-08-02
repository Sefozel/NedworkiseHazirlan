import {
  AI_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_PLAN_PROMPT_VERSION,
  type EvaluationPlanConfig,
} from "@/lib/evaluation-framework/types";
import { cleanEnv, resolveAiScenarioApiKey } from "@/lib/ai-scenario-generation/env";
import { getNedaOpenAiLanePolicy } from "@/lib/openai-model-policy";

const DEFAULT_TIMEOUT_MS = 90_000;

export function getEvaluationPlanConfig(
  env: Partial<NodeJS.ProcessEnv> = process.env
): EvaluationPlanConfig {
  const provider = cleanEnv(env.EVALUATION_PLAN_PROVIDER) ?? "openai";
  const timeoutMs = Number(
    env.EVALUATION_PLAN_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS
  );
  const lanePolicy = getNedaOpenAiLanePolicy("EVALUATION_PLAN");
  return {
    provider: provider === "openai" ? "openai" : "disabled",
    model: lanePolicy.model,
    reasoningEffort: lanePolicy.reasoningEffort,
    promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
    schemaVersion: AI_EVALUATION_PLAN_SCHEMA_VERSION,
    timeoutMs:
      Number.isFinite(timeoutMs) && timeoutMs > 0
        ? Math.floor(timeoutMs)
        : DEFAULT_TIMEOUT_MS,
    apiKey: resolveAiScenarioApiKey(env),
  };
}
