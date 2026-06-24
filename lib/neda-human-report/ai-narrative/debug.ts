import type {
  AiNarrativeProvider,
  AiNarrativeResult,
  AiNarrativeStatus,
} from "@/lib/neda-human-report/ai-narrative/types";

export type SafeAiNarrativeDebugInfo = {
  status: AiNarrativeStatus;
  provider?: AiNarrativeProvider;
  model?: string;
  fallbackReason?: string;
  validationWarningCount?: number;
  validationWarnings?: string[];
  generatedAt?: string;
  cacheStatus?: AiNarrativeResult["cacheStatus"];
  cacheKeyPreview?: string;
  cachedAt?: string;
  cacheProvider?: AiNarrativeResult["cacheProvider"];
  forceRegenerated?: boolean;
};

export function shouldShowHumanReportAiDebug(
  env: Partial<NodeJS.ProcessEnv> = process.env
) {
  return (
    env.NODE_ENV !== "production" &&
    env.NEXT_PUBLIC_NEDA_HUMAN_REPORT_DEBUG === "true"
  );
}

export function buildSafeAiNarrativeDebugInfo(
  result:
    | (Partial<AiNarrativeResult> & Record<string, unknown>)
    | null
    | undefined,
  env: Partial<NodeJS.ProcessEnv> = process.env
): SafeAiNarrativeDebugInfo | null {
  if (!shouldShowHumanReportAiDebug(env) || !isAiNarrativeStatus(result?.status)) {
    return null;
  }

  const validationWarnings = Array.isArray(result.validationWarnings)
    ? result.validationWarnings
        .filter((warning): warning is string => typeof warning === "string")
        .map(redactSensitiveText)
        .slice(0, 5)
    : undefined;

  return {
    status: result.status,
    provider: isAiNarrativeProvider(result.provider) ? result.provider : undefined,
    model: typeof result.model === "string" ? redactSensitiveText(result.model) : undefined,
    fallbackReason:
      typeof result.fallbackReason === "string"
        ? redactSensitiveText(result.fallbackReason)
        : undefined,
    validationWarningCount: validationWarnings?.length ?? 0,
    validationWarnings,
    generatedAt:
      typeof result.generatedAt === "string" ? result.generatedAt : undefined,
    cacheStatus: isCacheStatus(result.cacheStatus) ? result.cacheStatus : undefined,
    cacheKeyPreview:
      typeof result.cacheKeyPreview === "string"
        ? redactSensitiveText(result.cacheKeyPreview).slice(0, 16)
        : undefined,
    cachedAt: typeof result.cachedAt === "string" ? result.cachedAt : undefined,
    cacheProvider: isCacheProvider(result.cacheProvider)
      ? result.cacheProvider
      : undefined,
    forceRegenerated:
      typeof result.forceRegenerated === "boolean"
        ? result.forceRegenerated
        : undefined,
  };
}

function isAiNarrativeStatus(value: unknown): value is AiNarrativeStatus {
  return (
    value === "disabled" ||
    value === "skipped_missing_api_key" ||
    value === "success" ||
    value === "fallback_validation_failed" ||
    value === "fallback_provider_error" ||
    value === "fallback_parse_error"
  );
}

function isAiNarrativeProvider(value: unknown): value is AiNarrativeProvider {
  return value === "openai" || value === "mock";
}

function isCacheStatus(value: unknown): value is AiNarrativeResult["cacheStatus"] {
  return (
    value === "hit" ||
    value === "miss_generated" ||
    value === "disabled" ||
    value === "bypassed" ||
    value === "failure_cached" ||
    value === "memory_hit" ||
    value === "not_configured"
  );
}

function isCacheProvider(value: unknown): value is AiNarrativeResult["cacheProvider"] {
  return value === "prisma" || value === "memory" || value === "none";
}

function redactSensitiveText(value: string) {
  return value
    .replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted]")
    .replace(/api[_-]?key\s*[:=]\s*[^,\s]+/gi, "api_key=[redacted]")
    .slice(0, 240);
}
