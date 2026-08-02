import {
  logOpenAiCacheBypass,
  readOpenAiCallCache,
  sha256Json,
  writeOpenAiCallCache,
  type CacheValidation,
  type OpenAiCallCacheHit,
  type OpenAiCallCacheIdentity,
} from "@/lib/ai-call-cache";
import { buildEvaluationPlanInputHash } from "@/lib/evaluation-framework/input";
import { applyCanonicalEvaluationPlanIdentity } from "@/lib/evaluation-framework/identity";
import { requestEvaluationPlanDraft } from "@/lib/evaluation-framework/openai-client";
import { aiEvaluationPlanDraftSchema } from "@/lib/evaluation-framework/schema";
import {
  EVALUATION_FRAMEWORK_VERSION,
  EVALUATION_PLAN_PROMPT_VERSION,
  type EvaluationPlanConfig,
  type EvaluationPlanInput,
  type EvaluationPlanOpenAiResult,
} from "@/lib/evaluation-framework/types";

type CachedEvaluationPlanOutput = Extract<
  EvaluationPlanOpenAiResult,
  { ok: true }
>["plan"];

type EvaluationPlanCacheValidation = (
  value: unknown
) => CacheValidation<CachedEvaluationPlanOutput>;

export type EvaluationPlanCacheDependencies = {
  readCache: (args: {
    identity: OpenAiCallCacheIdentity;
    validate: EvaluationPlanCacheValidation;
  }) => Promise<OpenAiCallCacheHit<CachedEvaluationPlanOutput> | null>;
  writeCache: typeof writeOpenAiCallCache;
  requestProvider: typeof requestEvaluationPlanDraft;
};

export function buildEvaluationPlanCacheIdentity({
  input,
  config,
}: {
  input: EvaluationPlanInput;
  config: EvaluationPlanConfig;
}): OpenAiCallCacheIdentity {
  return {
    cacheScope: "evaluation_plan",
    inputHash: buildEvaluationPlanInputHash(input, config.model),
    model: config.model,
    promptVersion: config.promptVersion,
    schemaVersion: config.schemaVersion,
    frameworkVersion: EVALUATION_FRAMEWORK_VERSION,
    companyContextHash: sha256Json(input.companyContext),
    payloadHash: sha256Json(input),
  };
}

export async function requestEvaluationPlanDraftWithCache({
  input,
  config,
  bypassCache = false,
  dependencies,
}: {
  input: EvaluationPlanInput;
  config: EvaluationPlanConfig;
  bypassCache?: boolean;
  dependencies?: Partial<EvaluationPlanCacheDependencies>;
}): Promise<EvaluationPlanOpenAiResult & { cacheStatus?: "hit" | "miss" | "bypass" }> {
  const identity = buildEvaluationPlanCacheIdentity({ input, config });
  const readCache =
    dependencies?.readCache ??
    ((args) => readOpenAiCallCache<CachedEvaluationPlanOutput>(args));
  const writeCache = dependencies?.writeCache ?? writeOpenAiCallCache;
  const requestProvider =
    dependencies?.requestProvider ?? requestEvaluationPlanDraft;
  if (!bypassCache) {
    const hit = await readCache({
      identity,
      validate: (value) =>
        validateCachedEvaluationPlanDraft(value, input, config),
    });
    if (hit) {
      return {
        ok: true,
        plan: hit.responseJson,
        rawOutput: hit.responseJson,
        cacheStatus: "hit",
      };
    }
  } else {
    logOpenAiCacheBypass(identity);
  }

  const result = await requestProvider(input, config);
  if (result.ok) {
    const canonicalPlan = applyCanonicalEvaluationPlanIdentity(
      result.plan,
      input,
      config.model
    );
    const validation = validateCachedEvaluationPlanDraft(
      canonicalPlan,
      input,
      config
    );
    if (validation.success) {
      await writeCache({
        identity,
        responseJson: validation.data,
        metadataJson: {
          tokenUsage: result.tokenUsage,
          catalogVersion: EVALUATION_FRAMEWORK_VERSION,
          canonicalInputHashSource: "server",
          providerInputHashIgnored: true,
        },
        overwrite: bypassCache,
      });
    }
    return {
      ...result,
      plan: canonicalPlan,
      cacheStatus: bypassCache ? "bypass" : "miss",
    };
  }
  return { ...result, cacheStatus: bypassCache ? "bypass" : "miss" };
}

function validateCachedEvaluationPlanDraft(
  value: unknown,
  input: EvaluationPlanInput,
  config: EvaluationPlanConfig
): { success: true; data: CachedEvaluationPlanOutput } | { success: false; error: string } {
  const canonicalValue = isRecord(value)
    ? applyCanonicalEvaluationPlanIdentity(value, input, config.model)
    : value;
  const candidate = {
    ...(isRecord(canonicalValue) ? canonicalValue : {}),
    planRunId: "cache-validation",
    model: config.model,
    promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
    generatedAt: new Date(0).toISOString(),
  };
  const parsed = aiEvaluationPlanDraftSchema.safeParse(candidate);
  if (parsed.success) {
    return {
      success: true,
      data: canonicalValue as CachedEvaluationPlanOutput,
    };
  }
  return {
    success: false as const,
    error: parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; "),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
