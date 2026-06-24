import {
  cleanEnv,
  resolveAiScenarioApiKey,
} from "@/lib/ai-scenario-generation/env";
import {
  JOB_INTELLIGENCE_PROMPT_VERSION,
  JOB_INTELLIGENCE_SCHEMA_VERSION,
  type JobIntelligenceConfig,
  type JobIntelligenceMode,
} from "@/lib/job-intelligence/types";

const DEFAULT_MODEL = "gpt-5.4-mini";
const DEFAULT_REASONING_EFFORT = "medium";
const DEFAULT_MAX_OUTPUT_TOKENS = 25_000;
const DEFAULT_TIMEOUT_MS = 90_000;

export function getJobIntelligenceConfig(
  env: Partial<NodeJS.ProcessEnv> = process.env
): JobIntelligenceConfig {
  const mode = normalizeMode(env.OPENAI_JOB_INTELLIGENCE_MODE, env.NODE_ENV);
  const maxOutputTokens = Number(
    env.JOB_INTELLIGENCE_MAX_OUTPUT_TOKENS ?? DEFAULT_MAX_OUTPUT_TOKENS
  );
  const timeoutMs = Number(
    env.JOB_INTELLIGENCE_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS
  );
  return {
    mode,
    model: cleanEnv(env.JOB_INTELLIGENCE_MODEL) ?? DEFAULT_MODEL,
    reasoningEffort: normalizeReasoningEffort(
      env.JOB_INTELLIGENCE_REASONING_EFFORT
    ),
    maxOutputTokens:
      Number.isFinite(maxOutputTokens) && maxOutputTokens > 0
        ? Math.floor(maxOutputTokens)
        : DEFAULT_MAX_OUTPUT_TOKENS,
    timeoutMs:
      Number.isFinite(timeoutMs) && timeoutMs > 0
        ? Math.floor(timeoutMs)
        : DEFAULT_TIMEOUT_MS,
    promptVersion: JOB_INTELLIGENCE_PROMPT_VERSION,
    schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
    apiKey: resolveAiScenarioApiKey(env),
  };
}

export function isJobIntelligenceEnabled(config = getJobIntelligenceConfig()) {
  return config.mode === "shadow";
}

function normalizeMode(
  rawMode: string | undefined,
  nodeEnv: string | undefined
): JobIntelligenceMode {
  const value = rawMode?.trim().toLowerCase();
  if (value === "shadow") return "shadow";
  if (value === "off") return "off";
  return nodeEnv === "production" ? "off" : "off";
}

function normalizeReasoningEffort(
  value: string | undefined
): JobIntelligenceConfig["reasoningEffort"] {
  const normalized = value?.trim().toLowerCase();
  if (
    normalized === "minimal" ||
    normalized === "low" ||
    normalized === "medium" ||
    normalized === "high"
  ) {
    return normalized;
  }
  return DEFAULT_REASONING_EFFORT;
}
