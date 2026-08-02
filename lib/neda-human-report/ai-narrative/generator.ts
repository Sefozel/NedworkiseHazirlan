import {
  buildNedaHumanReportInput,
  generateNedaHumanReport,
} from "@/lib/neda-human-report/generator";
import type {
  NedaHumanReportInput,
  NedaHumanReportLayerOutput,
} from "@/lib/neda-human-report/types";
import { generateAiNarrativeWithOpenAI } from "@/lib/neda-human-report/ai-narrative/openai-client";
import type {
  AiNarrativeGenerationOptions,
  AiNarrativeInput,
  AiNarrativeOutput,
  AiNarrativeProvider,
  AiNarrativeResult,
} from "@/lib/neda-human-report/ai-narrative/types";
import { validateAiNarrativeOutput } from "@/lib/neda-human-report/ai-narrative/validator";
import {
  cachedRecordToResult,
  createDefaultHumanReportAiCacheAdapter,
  resultToCachedRecord,
} from "@/lib/neda-human-report/ai-narrative/cache";
import { buildHumanReportAiCacheKey } from "@/lib/neda-human-report/ai-narrative/cache-key";
import type { CandidateApplication } from "@/types";
import { getNedaOpenAiLanePolicy } from "@/lib/openai-model-policy";

const DEFAULT_FAILURE_TTL_MS = 300000;
const inFlightAiNarratives = new Map<string, Promise<AiNarrativeResult>>();

export async function generateNedaHumanReportWithAi(
  input: NedaHumanReportInput,
  options: AiNarrativeGenerationOptions = {}
): Promise<{
  report: NedaHumanReportLayerOutput;
  aiNarrative: AiNarrativeResult;
}> {
  const deterministicHumanReport = generateNedaHumanReport(input);
  if (input.insufficientTechnicalEvidence) {
    return {
      report: deterministicHumanReport,
      aiNarrative: {
        status: "disabled",
        provider: selectedProvider(options.env ?? process.env, options.provider),
        fallbackReason:
          "Skipped AI narrative because technical answers contain insufficient evaluable evidence.",
        cacheStatus: "disabled",
        cacheProvider: "none",
      },
    };
  }
  const aiInput = buildAiNarrativeInput(input, deterministicHumanReport);
  const aiNarrative = await generateAiNarrative(aiInput, options);

  if (aiNarrative.status !== "success" || !aiNarrative.output) {
    return {
      report: deterministicHumanReport,
      aiNarrative,
    };
  }

  return {
    report: mergeAiNarrative(deterministicHumanReport, aiNarrative.output),
    aiNarrative,
  };
}

export async function generateHumanReportFromCandidateWithAi(
  candidate: CandidateApplication,
  rubricDebugJson?: unknown,
  options: AiNarrativeGenerationOptions = {}
) {
  return generateNedaHumanReportWithAi(
    buildNedaHumanReportInput(candidate, rubricDebugJson),
    options
  );
}

export async function generateAiNarrative(
  input: AiNarrativeInput,
  options: AiNarrativeGenerationOptions = {}
): Promise<AiNarrativeResult> {
  const env = options.env ?? process.env;
  const enabled = env.NEDA_HUMAN_REPORT_AI_ENABLED === "true";
  const provider = selectedProvider(env, options.provider);
  if (!enabled) {
    return {
      status: "disabled",
      provider,
      fallbackReason: "NEDA_HUMAN_REPORT_AI_ENABLED is not true.",
      cacheStatus: "disabled",
      cacheProvider: "none",
    };
  }

  if (provider === "openai" && !env.OPENAI_API_KEY) {
    return {
      status: "skipped_missing_api_key",
      provider: "openai",
      fallbackReason: "OPENAI_API_KEY is not configured.",
      model: modelForProvider(provider, env),
      cacheStatus: "not_configured",
      cacheProvider: "none",
    };
  }

  const model = modelForProvider(provider, env);
  const cacheKeyParts = buildHumanReportAiCacheKey({ aiInput: input, provider, model });
  const cacheEnabled = env.NEDA_HUMAN_REPORT_AI_CACHE_ENABLED !== "false";
  const forceRegenerate = options.forceRegenerate === true;

  if (!cacheEnabled) {
    const result = await generateFreshAiNarrative(input, options, provider, env);
    return {
      ...result,
      cacheStatus: "disabled",
      cacheKeyPreview: cacheKeyParts.cacheKeyPreview,
      cacheProvider: "none",
      forceRegenerated: forceRegenerate,
    };
  }

  const cacheAdapter =
    options.cacheAdapter ?? createDefaultHumanReportAiCacheAdapter(env);

  if (!forceRegenerate) {
    const cached = await cacheAdapter.get(cacheKeyParts.cacheKey).catch(() => null);
    if (cached && !isExpiredFailure(cached.expiresAt)) {
      return cachedRecordToResult(
        cached,
        cached.status === "success"
          ? activeCacheProvider(cacheAdapter) === "memory"
            ? "memory_hit"
            : "hit"
          : "failure_cached",
        cacheKeyParts.cacheKeyPreview,
        activeCacheProvider(cacheAdapter)
      );
    }
    if (cached?.expiresAt) {
      await cacheAdapter.delete(cacheKeyParts.cacheKey).catch(() => undefined);
    }
  }

  const inFlightKey = cacheKeyParts.cacheKey;
  if (!forceRegenerate && inFlightAiNarratives.has(inFlightKey)) {
    return inFlightAiNarratives.get(inFlightKey)!;
  }

  const generation = generateAndCacheAiNarrative({
    input,
    options,
    env,
    provider,
    model,
    cacheAdapter,
    cacheKeyParts,
    forceRegenerate,
  });
  inFlightAiNarratives.set(inFlightKey, generation);
  try {
    return await generation;
  } finally {
    inFlightAiNarratives.delete(inFlightKey);
  }
}

export function buildAiNarrativeInput(
  humanReportInput: NedaHumanReportInput,
  deterministicHumanReport: NedaHumanReportLayerOutput
): AiNarrativeInput {
  return {
    deterministicHumanReport,
    humanReportInput,
    safeEvaluationSnapshot: {
      overallFit: humanReportInput.overallFit,
      segment: humanReportInput.segment,
      evidenceConfidence: humanReportInput.evidenceConfidence,
      roleFamily: humanReportInput.roleFamily,
      sector: humanReportInput.sector,
      seniority: humanReportInput.seniority,
      scenarioMode: humanReportInput.scenarioMode,
    },
    narrativeConstraints: [
      "AI karar vermez; skor, segment, liste önceliği veya görüşme aksiyonu değiştirme.",
      "Sadece narrative text alanlarını daha doğal ve profesyonel hale getir.",
      "Verilmeyen kanıt, proje veya aday deneyimi uydurma.",
      "Zayıf/generic ya da capped adaylarda güçlü aday dili kullanma.",
      "Sektör bağlamını koru ve yanlış sektör terimi sızdırma.",
      "Rol, senaryo veya aday cevabında yoksa payment, SQL, DB, webhook, reconciliation gibi başka domain kavramları ekleme.",
    ],
    locale: "tr",
    generationMode: "full",
  };
}

export function mergeAiNarrative(
  deterministicHumanReport: NedaHumanReportLayerOutput,
  aiOutput: AiNarrativeOutput
): NedaHumanReportLayerOutput {
  return {
    ...deterministicHumanReport,
    humanSummary: aiOutput.humanSummary,
    thinkingStyle: aiOutput.thinkingStyle,
    positiveSignals: aiOutput.positiveSignals,
    mainRisks: aiOutput.mainRisks,
    firstVerificationPoint: aiOutput.firstVerificationPoint,
    recommendedInterviewQuestions:
      deterministicHumanReport.recommendedInterviewQuestions,
    interviewQuestionSet: deterministicHumanReport.interviewQuestionSet,
    voiceInterviewContext: aiOutput.voiceInterviewContext,
    doNotOverclaim: aiOutput.doNotOverclaim,
    segmentReasoning: {
      ...deterministicHumanReport.segmentReasoning,
      summary: aiOutput.segmentReasoning.summary,
      interpretation: aiOutput.segmentReasoning.interpretation,
    },
    selectionReasoning: {
      ...deterministicHumanReport.selectionReasoning,
      reason: aiOutput.selectionReasoning.reason,
      whyWorthReviewing: aiOutput.selectionReasoning.whyWorthReviewing,
    },
    finalRecommendationReasoning: aiOutput.finalRecommendationReasoning,
  };
}

function selectedProvider(
  env: Partial<NodeJS.ProcessEnv>,
  override?: AiNarrativeProvider
): AiNarrativeProvider {
  if (override) return override;
  return env.NEDA_HUMAN_REPORT_AI_PROVIDER === "mock" ? "mock" : "openai";
}

async function generateAndCacheAiNarrative(input: {
  input: AiNarrativeInput;
  options: AiNarrativeGenerationOptions;
  env: Partial<NodeJS.ProcessEnv>;
  provider: AiNarrativeProvider;
  model: string;
  cacheAdapter: ReturnType<typeof createDefaultHumanReportAiCacheAdapter>;
  cacheKeyParts: ReturnType<typeof buildHumanReportAiCacheKey>;
  forceRegenerate: boolean;
}): Promise<AiNarrativeResult> {
  const now = input.options.now?.() ?? new Date().toISOString();
  const result = await generateFreshAiNarrative(
    input.input,
    input.options,
    input.provider,
    input.env
  );
  const cacheable =
    result.status === "success" ||
    result.status === "fallback_validation_failed" ||
    result.status === "fallback_provider_error";
  const cacheStatus =
    result.status === "success" ? "miss_generated" : "failure_cached";
  const expiresAt =
    result.status === "fallback_provider_error"
      ? new Date(
          Date.parse(now) + failureTtlMs(input.env)
        ).toISOString()
      : undefined;

  const resultWithCache: AiNarrativeResult = {
    ...result,
    model: input.model,
    generatedAt: result.generatedAt ?? now,
    cacheStatus: input.forceRegenerate ? "bypassed" : cacheStatus,
    cacheKeyPreview: input.cacheKeyParts.cacheKeyPreview,
    cacheProvider: activeCacheProvider(input.cacheAdapter),
    forceRegenerated: input.forceRegenerate,
  };

  if (cacheable) {
    await input.cacheAdapter
      .set(
        resultToCachedRecord({
          cacheKey: input.cacheKeyParts.cacheKey,
          applicationId: input.input.humanReportInput.applicationId,
          candidateId: input.input.humanReportInput.candidateId,
          provider: input.provider,
          model: input.model,
          promptVersion: input.cacheKeyParts.promptVersion,
          schemaVersion: input.cacheKeyParts.schemaVersion,
          cacheVersion: input.cacheKeyParts.cacheVersion,
          inputHash: input.cacheKeyParts.inputHash,
          result: resultWithCache,
          now,
          expiresAt,
        })
      )
      .catch(() => undefined);
    resultWithCache.cacheProvider = activeCacheProvider(input.cacheAdapter);
  }

  return resultWithCache;
}

function activeCacheProvider(input: {
  provider: ReturnType<typeof createDefaultHumanReportAiCacheAdapter>["provider"];
  activeProvider?: () => ReturnType<typeof createDefaultHumanReportAiCacheAdapter>["provider"];
}) {
  return input.activeProvider?.() ?? input.provider;
}

async function generateFreshAiNarrative(
  input: AiNarrativeInput,
  options: AiNarrativeGenerationOptions,
  provider: AiNarrativeProvider,
  env: Partial<NodeJS.ProcessEnv>
) {
  if (provider === "mock") {
    return generateMockAiNarrative(input, options);
  }
  return generateAiNarrativeWithOpenAI(input, env);
}

function modelForProvider(
  provider: AiNarrativeProvider,
  env: Partial<NodeJS.ProcessEnv>
) {
  return provider === "mock"
    ? env.NEDA_HUMAN_REPORT_AI_MODEL || "mock"
    : getNedaOpenAiLanePolicy("HUMAN_NARRATIVE").model;
}

function failureTtlMs(env: Partial<NodeJS.ProcessEnv>) {
  const configured = Number(env.NEDA_HUMAN_REPORT_AI_CACHE_FAILURE_TTL_MS);
  return Number.isFinite(configured) && configured >= 0
    ? configured
    : DEFAULT_FAILURE_TTL_MS;
}

function isExpiredFailure(expiresAt?: string) {
  return Boolean(expiresAt && Date.parse(expiresAt) <= Date.now());
}

function generateMockAiNarrative(
  input: AiNarrativeInput,
  options: AiNarrativeGenerationOptions
): AiNarrativeResult {
  options.onMockGenerate?.();

  if (options.mockProviderError) {
    return {
      status: "fallback_provider_error",
      provider: "mock",
      fallbackReason: "Mock AI narrative provider error.",
    };
  }

  if (!options.mockOutput) {
    return {
      status: "fallback_provider_error",
      provider: "mock",
      fallbackReason: "Mock AI narrative output was not provided.",
    };
  }

  const validation = validateAiNarrativeOutput(options.mockOutput, input);
  if (!validation.valid || !validation.sanitizedOutput) {
    return {
      status: "fallback_validation_failed",
      provider: "mock",
      fallbackReason: "Mock AI narrative output failed validation.",
      validationWarnings: validation.warnings,
    };
  }

  return {
    status: "success",
    provider: "mock",
    output: validation.sanitizedOutput,
    model: "mock",
    generatedAt: options.now?.() ?? new Date().toISOString(),
  };
}
