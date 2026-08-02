import type { AiScenarioConfig } from "@/lib/ai-scenario-generation/types";
import { getNedaOpenAiLanePolicy } from "@/lib/openai-model-policy";

const DEFAULT_LIMIT = 3;
const DEFAULT_PROVIDER = "openai";
const DEFAULT_PROMPT_VERSION = "ai-scenario-generation-v2";
const DEFAULT_SCHEMA_VERSION = "1";
const DEFAULT_TIMEOUT_MS = 60000;

export function getAiScenarioGenerationConfig(
  env: Partial<NodeJS.ProcessEnv> = process.env
): AiScenarioConfig {
  const provider = env.AI_SCENARIO_PROVIDER ?? DEFAULT_PROVIDER;
  const maxGenerations = Number(
    env.AI_SCENARIO_MAX_GENERATIONS_PER_ANALYSIS ?? DEFAULT_LIMIT
  );
  const timeoutMs = Number(
    env.AI_SCENARIO_REQUEST_TIMEOUT_MS ??
      env.AI_SCENARIO_TIMEOUT_MS ??
      DEFAULT_TIMEOUT_MS
  );
  const apiKey = resolveAiScenarioApiKey(env);
  const lanePolicy = getNedaOpenAiLanePolicy("SCENARIO_SUGGESTIONS");
  return {
    provider: provider === "openai" ? "openai" : "disabled",
    model: lanePolicy.model,
    reasoningEffort: lanePolicy.reasoningEffort,
    maxGenerationsPerAnalysis:
      Number.isFinite(maxGenerations) && maxGenerations > 0
        ? Math.floor(maxGenerations)
        : DEFAULT_LIMIT,
    promptVersion: env.AI_SCENARIO_PROMPT_VERSION || DEFAULT_PROMPT_VERSION,
    schemaVersion: env.AI_SCENARIO_SCHEMA_VERSION || DEFAULT_SCHEMA_VERSION,
    timeoutMs:
      Number.isFinite(timeoutMs) && timeoutMs > 0
        ? Math.floor(timeoutMs)
        : DEFAULT_TIMEOUT_MS,
    apiKey,
  };
}

export function resolveAiScenarioApiKey(
  env: Partial<NodeJS.ProcessEnv> = process.env
) {
  const scenarioOverride = cleanEnv(env.AI_SCENARIO_API_KEY);
  const sharedOpenAiKey = cleanEnv(env.OPENAI_API_KEY);

  return scenarioOverride || sharedOpenAiKey;
}

export function cleanEnv(value: string | undefined) {
  if (typeof value !== "string") return undefined;
  const cleaned = value.trim();
  if (!cleaned) return undefined;

  const normalized = cleaned.toLocaleLowerCase("en-US");
  const invalidValues = new Set([
    "undefined",
    "null",
    "<hidden>",
    "${openai_api_key}",
    "openai_api_key",
    "your-key-here",
  ]);
  if (invalidValues.has(normalized)) return undefined;

  return cleaned;
}
