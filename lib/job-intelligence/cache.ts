import {
  logOpenAiCacheBypass,
  normalizeTextForCache,
  readOpenAiCallCache,
  sha256Json,
  sha256Text,
  writeOpenAiCallCache,
  type OpenAiCallCacheIdentity,
} from "@/lib/ai-call-cache";
import { buildJobIntelligenceInputHash } from "@/lib/job-intelligence/input";
import { requestJobIntelligence } from "@/lib/job-intelligence/openai-client";
import { validateJobIntelligenceOutput } from "@/lib/job-intelligence/schema";
import type { JobIntelligenceSnapshotOutput } from "@/lib/job-intelligence/schema";
import type {
  JobIntelligenceConfig,
  JobIntelligenceInput,
  JobIntelligenceOpenAiResult,
} from "@/lib/job-intelligence/types";

const AI_JOB_ANALYSIS_DRAFT_VERSION = "ai-job-analysis-v2";

export function buildJobIntelligenceCacheIdentity({
  input,
  config,
}: {
  input: JobIntelligenceInput;
  config: JobIntelligenceConfig;
}): OpenAiCallCacheIdentity {
  return {
    cacheScope: "job_intelligence",
    inputHash: buildJobIntelligenceInputHash({ input, config }),
    model: config.model,
    promptVersion: config.promptVersion,
    schemaVersion: config.schemaVersion,
    frameworkVersion: input.jobPosting.evidenceCatalog?.catalogVersion ?? null,
    companyContextHash: sha256Json(input.accountCompanyContext),
    jobTextHash: sha256Text(normalizeTextForCache(input.jobPosting.rawText)),
    payloadHash: sha256Json({
      input,
      reasoningEffort: config.reasoningEffort,
      draftVersion: AI_JOB_ANALYSIS_DRAFT_VERSION,
    }),
  };
}

export async function requestJobIntelligenceWithCache({
  input,
  config,
  bypassCache = false,
  request = requestJobIntelligence,
}: {
  input: JobIntelligenceInput;
  config: JobIntelligenceConfig;
  bypassCache?: boolean;
  request?: typeof requestJobIntelligence;
}): Promise<JobIntelligenceOpenAiResult> {
  const identity = buildJobIntelligenceCacheIdentity({ input, config });
  if (!bypassCache) {
    const hit = await readOpenAiCallCache<JobIntelligenceSnapshotOutput>({
      identity,
      validate: validateCachedJobIntelligenceOutput,
    });
    if (hit) {
      return {
        ok: true,
        status: "completed",
        responseId: `cache:${hit.cacheKey.slice(-12)}`,
        modelResolved: config.model,
        output: hit.responseJson,
        latencyMs: 0,
      };
    }
  } else {
    logOpenAiCacheBypass(identity);
  }

  const result = await request(input, config);
  if (result.ok) {
    const validation = validateCachedJobIntelligenceOutput(result.output);
    if (validation.success) {
      await writeOpenAiCallCache({
        identity,
        responseJson: validation.data,
        metadataJson: {
          responseId: result.responseId,
          modelResolved: result.modelResolved,
          usage: result.usage,
          latencyMs: result.latencyMs,
          draftVersion: AI_JOB_ANALYSIS_DRAFT_VERSION,
        },
        overwrite: bypassCache,
      });
    }
  }
  return result;
}

function validateCachedJobIntelligenceOutput(
  value: unknown
): { success: true; data: JobIntelligenceSnapshotOutput } | { success: false; error: string } {
  const parsed = validateJobIntelligenceOutput(value);
  if (parsed.success) return { success: true, data: parsed.data };
  return {
    success: false,
    error: parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; "),
  };
}
