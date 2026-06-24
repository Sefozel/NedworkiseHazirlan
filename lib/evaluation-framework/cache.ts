import {
  logOpenAiCacheBypass,
  readOpenAiCallCache,
  sha256Json,
  writeOpenAiCallCache,
  type OpenAiCallCacheIdentity,
} from "@/lib/ai-call-cache";
import { buildEvaluationPlanInputHash } from "@/lib/evaluation-framework/input";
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
}: {
  input: EvaluationPlanInput;
  config: EvaluationPlanConfig;
  bypassCache?: boolean;
}): Promise<EvaluationPlanOpenAiResult & { cacheStatus?: "hit" | "miss" | "bypass" }> {
  const identity = buildEvaluationPlanCacheIdentity({ input, config });
  if (!bypassCache) {
    const hit = await readOpenAiCallCache<CachedEvaluationPlanOutput>({
      identity,
      validate: (value) => validateCachedEvaluationPlanDraft(value, config),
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

  const result = await requestEvaluationPlanDraft(input, config);
  if (result.ok) {
    const validation = validateCachedEvaluationPlanDraft(result.plan, config);
    if (validation.success) {
      await writeOpenAiCallCache({
        identity,
        responseJson: result.plan,
        metadataJson: {
          tokenUsage: result.tokenUsage,
          catalogVersion: EVALUATION_FRAMEWORK_VERSION,
        },
        overwrite: bypassCache,
      });
    }
  }
  return { ...result, cacheStatus: bypassCache ? "bypass" : "miss" };
}

function validateCachedEvaluationPlanDraft(
  value: unknown,
  config: EvaluationPlanConfig
): { success: true; data: CachedEvaluationPlanOutput } | { success: false; error: string } {
  const candidate = {
    ...(value && typeof value === "object" ? value : {}),
    planRunId: "cache-validation",
    model: config.model,
    promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
    generatedAt: new Date(0).toISOString(),
  };
  const parsed = aiEvaluationPlanDraftSchema.safeParse(candidate);
  if (parsed.success) return { success: true, data: value as CachedEvaluationPlanOutput };
  return {
    success: false as const,
    error: parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; "),
  };
}
