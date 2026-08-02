import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { getAiScenarioGenerationConfig } from "@/lib/ai-scenario-generation/env";
import {
  buildAiScenarioInputSnapshot,
  generateAiScenarioDrafts,
} from "@/lib/ai-scenario-generation/generator";
import type { AiScenarioGenerationResult } from "@/lib/ai-scenario-generation/types";
import { parseJsonArray } from "@/lib/job-analysis";
import { getJobAnalysisById, type SavedJobAnalysis } from "@/lib/job-analysis-db";
import { prisma } from "@/lib/prisma";
import {
  ensureDefaultScenarioSuggestions,
  fallbackMessageFor,
  getScenarioGenerationUsage,
  listScenarioSuggestions,
  suggestionCreateData,
} from "@/lib/scenario-suggestions-db";
import { generateScenarioSuggestions } from "@/lib/scenario-engine";

export const ACTIVE_SCENARIO_GENERATION_STATUSES = [
  "QUEUED",
  "GENERATING",
  "RETRY_WAIT",
] as const;

export const TERMINAL_SCENARIO_GENERATION_STATUSES = [
  "READY",
  "FALLBACK_READY",
  "FAILED",
  "CANCELLED",
] as const;

export type ScenarioGenerationJobView = {
  id: string;
  companyProfileId: string;
  jobAnalysisId: string;
  generationKey: string;
  status: string;
  attemptCount: number;
  maxAttempts: number;
  source: string;
  lastFailureCode?: string;
  lastFailureSummary?: string;
  nextAttemptAt?: string;
  completedAt?: string;
  failedAt?: string;
  resultScenarioIds: string[];
  userTitle: string;
  userMessage: string;
};

type EnqueueOptions = {
  jobAnalysisId: string;
  companyProfileId?: string | null;
  source?: "AUTO" | "MANUAL";
  forceNew?: boolean;
};

type ProcessOptions = {
  now?: Date;
  generateAiDrafts?: typeof generateAiScenarioDrafts;
};

type WorkerJobResult = {
  jobId: string;
  previousStatus: string;
  status: string;
  attemptCount: number;
  failureCode?: string;
  nextAttemptAt?: string;
};

export type ScenarioGenerationWorkerRunResult = {
  ok: true;
  processed: number;
  queuedDue: number;
  retryDue: number;
  generating: number;
  terminal: number;
  recoveredStale: number;
  results: WorkerJobResult[];
  message: string;
};

type FailureClassification = {
  code: string;
  retryable: boolean;
  summary: string;
  repairInstructions: string[];
};

const MAX_ATTEMPTS = 3;
const MAX_ELAPSED_MS = 90_000;
const STALE_GENERATING_MS = 120_000;

export async function enqueueScenarioGenerationJob({
  jobAnalysisId,
  companyProfileId,
  source = "AUTO",
  forceNew = false,
}: EnqueueOptions) {
  const jobAnalysis = await getJobAnalysisById(jobAnalysisId, {
    companyProfileId: companyProfileId ?? undefined,
  });
  if (!jobAnalysis) {
    throw new Error("Job analysis not found");
  }
  if (!jobAnalysis.approvedEvaluationPlan) {
    throw new Error(
      "Approved evaluation plan is required before scenario generation."
    );
  }

  await ensureDefaultScenarioSuggestions(jobAnalysisId);

  const active = await prisma.scenarioGenerationJob.findFirst({
    where: {
      jobAnalysisId,
      status: { in: [...ACTIVE_SCENARIO_GENERATION_STATUSES] },
    },
    orderBy: { createdAt: "desc" },
  });
  if (active) return mapScenarioGenerationJob(active);

  const usage = await getScenarioGenerationUsage(jobAnalysisId);
  if (usage.remaining <= 0) {
    return null;
  }

  const generationKey = await buildScenarioGenerationKey({
    jobAnalysisId,
    source,
    forceNew,
  });

  const existing = await prisma.scenarioGenerationJob.findUnique({
    where: { generationKey },
  });
  if (
    existing &&
    (!forceNew ||
      [...ACTIVE_SCENARIO_GENERATION_STATUSES, "READY"].includes(existing.status))
  ) {
    return mapScenarioGenerationJob(existing);
  }

  const now = new Date();
  const job = await prisma.scenarioGenerationJob
    .create({
      data: {
        companyProfileId: jobAnalysis.companyProfileId,
        jobAnalysisId,
        generationKey,
        status: "QUEUED",
        attemptCount: 0,
        maxAttempts: MAX_ATTEMPTS,
        source,
        nextAttemptAt: now,
      },
    })
    .catch(async () => {
      const duplicate = await prisma.scenarioGenerationJob.findUnique({
        where: { generationKey },
      });
      if (!duplicate) throw new Error("Scenario generation job could not be created");
      return duplicate;
    });

  console.info("scenario_generation_job_started", {
    jobId: job.id,
    jobAnalysisId,
    generationKey,
    source,
  });
  return mapScenarioGenerationJob(job);
}

export async function getScenarioGenerationJobStatus({
  jobAnalysisId,
  companyProfileId,
}: {
  jobAnalysisId: string;
  companyProfileId?: string | null;
}) {
  const jobs = await prisma.scenarioGenerationJob.findMany({
    where: {
      jobAnalysisId,
      ...(companyProfileId ? { companyProfileId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const readyWithResults = jobs.find(
    (job) =>
      job.status === "READY" && parseJsonArray(job.resultScenarioIdsJson).length > 0
  );
  const active = jobs.find((job) =>
    ACTIVE_SCENARIO_GENERATION_STATUSES.includes(
      job.status as (typeof ACTIVE_SCENARIO_GENERATION_STATUSES)[number]
    )
  );
  if (
    active &&
    (!readyWithResults || active.createdAt.getTime() > readyWithResults.createdAt.getTime())
  ) {
    return mapScenarioGenerationJob(active);
  }

  if (readyWithResults) return mapScenarioGenerationJob(readyWithResults);

  if (active) return mapScenarioGenerationJob(active);

  const terminal = jobs.find((job) =>
    TERMINAL_SCENARIO_GENERATION_STATUSES.includes(
      job.status as (typeof TERMINAL_SCENARIO_GENERATION_STATUSES)[number]
    )
  );
  return terminal ? mapScenarioGenerationJob(terminal) : null;
}

export async function processDueScenarioGenerationJobs({
  limit = 2,
  now = new Date(),
  generateAiDrafts = generateAiScenarioDrafts,
}: {
  limit?: number;
  now?: Date;
  generateAiDrafts?: typeof generateAiScenarioDrafts;
} = {}): Promise<ScenarioGenerationWorkerRunResult> {
  const recoveredStale = await recoverStaleGeneratingJobs(now);
  const [queuedDue, retryDue, generating, terminal] = await Promise.all([
    prisma.scenarioGenerationJob.count({
      where: {
        status: "QUEUED",
        OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
      },
    }),
    prisma.scenarioGenerationJob.count({
      where: {
        status: "RETRY_WAIT",
        OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
      },
    }),
    prisma.scenarioGenerationJob.count({ where: { status: "GENERATING" } }),
    prisma.scenarioGenerationJob.count({
      where: { status: { in: [...TERMINAL_SCENARIO_GENERATION_STATUSES] } },
    }),
  ]);
  const jobs = await prisma.scenarioGenerationJob.findMany({
    where: {
      status: { in: ["QUEUED", "RETRY_WAIT"] },
      OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
    },
    orderBy: [{ nextAttemptAt: "asc" }, { createdAt: "asc" }],
    take: limit,
  });

  const results: WorkerJobResult[] = [];
  for (const job of jobs) {
    const claimed = await prisma.scenarioGenerationJob.updateMany({
      where: {
        id: job.id,
        status: job.status,
      },
      data: {
        status: "GENERATING",
        startedAt: job.startedAt ?? now,
        nextAttemptAt: null,
      },
    });
    if (claimed.count !== 1) continue;
    const processed = await processScenarioGenerationJob(job.id, {
      now,
      generateAiDrafts,
    });
    results.push(summarizeWorkerJobResult(job.status, processed));
  }
  return {
    ok: true,
    processed: results.length,
    queuedDue,
    retryDue,
    generating,
    terminal,
    recoveredStale,
    results,
    message:
      results.length > 0
        ? `Processed ${results.length} scenario generation job(s)`
        : "No due scenario generation jobs",
  };
}

async function recoverStaleGeneratingJobs(now: Date) {
  const staleBefore = new Date(now.getTime() - STALE_GENERATING_MS);
  const staleJobs = await prisma.scenarioGenerationJob.findMany({
    where: {
      status: "GENERATING",
      updatedAt: { lt: staleBefore },
    },
    orderBy: { updatedAt: "asc" },
    take: 10,
  });

  let recovered = 0;
  for (const job of staleJobs) {
    const canRetry = job.attemptCount > 0 && job.attemptCount < job.maxAttempts;
    const updated = await prisma.scenarioGenerationJob.updateMany({
      where: {
        id: job.id,
        status: "GENERATING",
        updatedAt: { lt: staleBefore },
      },
      data: canRetry
        ? {
            status: "RETRY_WAIT",
            lastFailureCode: "PROVIDER_TIMEOUT",
            lastFailureSummary:
              "Scenario generation attempt became stale before completion.",
            nextAttemptAt: new Date(now.getTime() + 1_000),
          }
        : {
            status: "FALLBACK_READY",
            lastFailureCode:
              job.attemptCount >= job.maxAttempts
                ? "ATTEMPT_LIMIT_REACHED"
                : "PROVIDER_TIMEOUT",
            lastFailureSummary:
              job.attemptCount >= job.maxAttempts
                ? "Scenario generation job consumed all provider attempts."
                : "Scenario generation attempt became stale before completion.",
            failedAt: now,
            nextAttemptAt: null,
          },
    });
    recovered += updated.count;
  }
  return recovered;
}

function summarizeWorkerJobResult(
  previousStatus: string,
  job: ScenarioGenerationJobView
): WorkerJobResult {
  return {
    jobId: job.id,
    previousStatus,
    status: job.status,
    attemptCount: job.attemptCount,
    failureCode: job.lastFailureCode,
    nextAttemptAt: job.nextAttemptAt,
  };
}

export async function processScenarioGenerationJob(
  jobId: string,
  { now = new Date(), generateAiDrafts = generateAiScenarioDrafts }: ProcessOptions = {}
) {
  let job = await prisma.scenarioGenerationJob.findUnique({
    where: { id: jobId },
  });
  if (!job) throw new Error("Scenario generation job not found");
  if (TERMINAL_SCENARIO_GENERATION_STATUSES.includes(job.status as never)) {
    return mapScenarioGenerationJob(job);
  }
  if (job.status === "QUEUED" || job.status === "RETRY_WAIT") {
    const claimed = await prisma.scenarioGenerationJob.updateMany({
      where: { id: job.id, status: job.status },
      data: {
        status: "GENERATING",
        startedAt: job.startedAt ?? now,
        nextAttemptAt: null,
      },
    });
    if (claimed.count !== 1) {
      const latest = await prisma.scenarioGenerationJob.findUniqueOrThrow({
        where: { id: job.id },
      });
      return mapScenarioGenerationJob(latest);
    }
    job = await prisma.scenarioGenerationJob.findUniqueOrThrow({
      where: { id: job.id },
    });
  }

  const jobAnalysis = await getJobAnalysisById(job.jobAnalysisId, {
    companyProfileId: job.companyProfileId,
  });
  if (!jobAnalysis) {
    return markTerminalFallback({
      jobId,
      code: "JOB_ANALYSIS_NOT_FOUND",
      summary: "Job analysis not found.",
      now,
      status: "FAILED",
    });
  }

  await ensureDefaultScenarioSuggestions(job.jobAnalysisId);

  if (job.attemptCount >= job.maxAttempts) {
    return markTerminalFallback({
      jobId,
      code: "ATTEMPT_LIMIT_REACHED",
      summary: "Scenario generation job consumed all provider attempts.",
      now,
      attemptCount: job.attemptCount,
    });
  }

  const usage = await getScenarioGenerationUsage(job.jobAnalysisId);
  if (usage.remaining <= 0 && !job.quotaChargedAt) {
    return markTerminalFallback({
      jobId,
      code: "QUOTA_NOT_AVAILABLE",
      summary: "No AI scenario generation quota is available.",
      now,
      status: "FAILED",
    });
  }

  if (generateAiDrafts === generateAiScenarioDrafts) {
    const config = getAiScenarioGenerationConfig();
    if (config.provider !== "openai") {
      return markTerminalFallback({
        jobId,
        code: "CONFIG_ERROR",
        summary: "AI scenario provider is disabled.",
        now,
        status: "FAILED",
      });
    }
    if (!config.apiKey) {
      return markTerminalFallback({
        jobId,
        code: "MISSING_API_KEY",
        summary:
          "AI scenario provider API key is not configured. Set AI_SCENARIO_API_KEY or OPENAI_API_KEY.",
        now,
        status: "FAILED",
      });
    }
  }

  const deterministicDrafts = generateScenarioSuggestions(jobAnalysis);
  const repairInstructions = repairInstructionsFromJob(job);
  const startedAttempt = await startScenarioGenerationAttempt({
    job,
    jobAnalysis,
    repairInstructions,
    now,
  });
  if (!startedAttempt) {
    const latest = await prisma.scenarioGenerationJob.findUniqueOrThrow({
      where: { id: job.id },
    });
    return mapScenarioGenerationJob(latest);
  }

  const ai = await generateAiDrafts({
    analysis: jobAnalysis,
    deterministicDrafts,
    repairInstructions,
    bypassCache: job.source === "MANUAL",
  });
  const attemptNumber = startedAttempt.attemptNumber;
  const classification = classifyAiScenarioFailure(ai);
  await prisma.aiScenarioGenerationAttempt.update({
    where: { id: startedAttempt.attemptId },
    data: attemptResultUpdateData({
      ai,
      status: ai.status,
      fallbackUsed: false,
      errorMessage: ai.errorMessage ?? classification.summary,
    }),
  });

  if (ai.status === "success" && ai.drafts?.length) {
    return persistSuccessfulJob({
      jobId,
      attemptId: startedAttempt.attemptId,
      attemptNumber,
      ai,
      now,
    });
  }

  const elapsedSinceFirstAttempt =
    now.getTime() - (startedAttempt.job.startedAt ?? now).getTime();
  const shouldRetry =
    classification.retryable &&
    attemptNumber < startedAttempt.job.maxAttempts &&
    elapsedSinceFirstAttempt < MAX_ELAPSED_MS;

  if (shouldRetry) {
    const nextAttemptAt = new Date(
      now.getTime() + retryDelayMsForAttempt(attemptNumber, job.generationKey)
    );
    const updated = await prisma.scenarioGenerationJob.update({
      where: { id: jobId },
      data: {
        status: "RETRY_WAIT",
        attemptCount: attemptNumber,
        lastFailureCode: classification.code,
        lastFailureSummary: classification.summary,
        provider: ai.provider,
        model: ai.model,
        promptVersion: ai.promptVersion,
        schemaVersion: ai.schemaVersion,
        nextAttemptAt,
        normalizationOutcome: ai.status,
        generatedScenarioCount: ai.normalizedOutput?.scenarioOptions.length,
        acceptedScenarioCount: ai.drafts?.length ?? 0,
      },
    });
    console.info("scenario_generation_retry_scheduled", {
      jobId,
      attemptId: startedAttempt.attemptId,
      code: classification.code,
      nextAttemptAt: nextAttemptAt.toISOString(),
    });
    return mapScenarioGenerationJob(updated);
  }

  console.info("scenario_generation_fallback_used", {
    jobId,
    attemptId: startedAttempt.attemptId,
    code: classification.code,
  });
  return markTerminalFallback({
    jobId,
    code: classification.code,
    summary: classification.summary,
    now,
    attemptCount: attemptNumber,
    ai,
  });
}

function classifyAiScenarioFailure(
  ai: AiScenarioGenerationResult
): FailureClassification {
  if (ai.status === "skipped_missing_api_key") {
    return {
      code: "MISSING_API_KEY",
      retryable: false,
      summary:
        "AI scenario provider API key is not configured. Set AI_SCENARIO_API_KEY or OPENAI_API_KEY.",
      repairInstructions: [],
    };
  }
  if (ai.status === "skipped_disabled") {
    return {
      code: "CONFIG_ERROR",
      retryable: false,
      summary: "AI scenario provider is disabled.",
      repairInstructions: [],
    };
  }
  if (ai.status === "validation_failed") {
    const normalized = ai.validationErrors.join(" ").toLocaleLowerCase("tr-TR");
    const code = /exactly 3|missing scenario|duplicate/.test(normalized)
      ? "INSUFFICIENT_SCENARIO_COUNT"
      : ai.debugError?.stage === "normalization_failed"
        ? "NORMALIZER_REJECTED"
        : "SCHEMA_INVALID";
    return {
      code,
      retryable: true,
      summary: "AI scenario output did not pass schema or normalizer checks.",
      repairInstructions: repairInstructionsForCode(code),
    };
  }

  const debug = ai.debugError;
  if (debug?.stage === "invalid_json") {
    return {
      code: "JSON_PARSE_FAILED",
      retryable: true,
      summary: "AI scenario output was not parseable JSON.",
      repairInstructions: repairInstructionsForCode("JSON_PARSE_FAILED"),
    };
  }
  if (debug?.status === 429) {
    return {
      code: "PROVIDER_RATE_LIMIT",
      retryable: true,
      summary: "AI scenario provider rate limited the request.",
      repairInstructions: [],
    };
  }
  if (debug?.status && debug.status >= 500) {
    return {
      code: "PROVIDER_5XX",
      retryable: true,
      summary: "AI scenario provider returned a temporary server error.",
      repairInstructions: [],
    };
  }
  if (debug?.status === 401 || debug?.status === 403) {
    return {
      code: "AUTH_ERROR",
      retryable: false,
      summary: "AI scenario provider authorization failed.",
      repairInstructions: [],
    };
  }
  if (debug?.name === "AbortError" || /timeout/i.test(debug?.message ?? "")) {
    return {
      code: "PROVIDER_TIMEOUT",
      retryable: true,
      summary: "AI scenario provider request timed out.",
      repairInstructions: [],
    };
  }
  if (debug?.stage === "openai_response_parse") {
    return {
      code: "EMPTY_RESPONSE",
      retryable: true,
      summary: "AI scenario provider response could not be read.",
      repairInstructions: repairInstructionsForCode("EMPTY_RESPONSE"),
    };
  }
  return {
    code: "NETWORK_ERROR",
    retryable: true,
    summary: "AI scenario generation failed with a retryable provider error.",
    repairInstructions: [],
  };
}

function repairInstructionsFromJob(job: {
  lastFailureCode: string | null;
  lastFailureSummary: string | null;
}) {
  return repairInstructionsForCode(job.lastFailureCode ?? "");
}

function repairInstructionsForCode(code: string) {
  const map: Record<string, string[]> = {
    INSUFFICIENT_SCENARIO_COUNT: [
      "Önceki çıktı üç benzersiz senaryo üretmedi; fast, balanced ve differentiating seviyelerini ayrı üret.",
      "Öneriler birbirini tekrar etmemeli; her birinin problemi ve aday görevi ayrışmalı.",
    ],
    DUPLICATE_SCENARIOS: [
      "Önceki öneriler birbirine çok benziyordu; üç farklı problem bağlamı üret.",
    ],
    SCHEMA_INVALID: [
      "Önceki çıktı schema’ya uymadı; tüm zorunlu JSON alanlarını eksiksiz doldur.",
    ],
    JSON_PARSE_FAILED: [
      "Önceki çıktı parse edilemedi; yalnızca geçerli JSON schema çıktısı döndür.",
    ],
    NORMALIZER_REJECTED: [
      "Önceki çıktı normalizer kontrolünden geçmedi; her senaryoda role uygun, somut ve gözlemlenebilir kanıt alanları kullan.",
    ],
    ROLE_FIT_REJECTED: [
      "Önceki çıktı rol bağlamından saptı; senaryoları role, kıdeme ve iş ilanındaki teknoloji alanlarına bağlı tut.",
    ],
    EMPTY_RESPONSE: [
      "Önceki çıktı boş veya okunamazdı; yalnızca istenen JSON schema formatını üret.",
    ],
  };
  return map[code] ?? [];
}

async function startScenarioGenerationAttempt({
  job,
  jobAnalysis,
  repairInstructions,
  now,
}: {
  job: {
    id: string;
    jobAnalysisId: string;
    attemptCount: number;
    maxAttempts: number;
    startedAt: Date | null;
  };
  jobAnalysis: NonNullable<Awaited<ReturnType<typeof getJobAnalysisById>>>;
  repairInstructions: string[];
  now: Date;
}) {
  const config = getAiScenarioGenerationConfig();
  const inputSnapshot = buildAiScenarioInputSnapshot(
    jobAnalysis,
    repairInstructions
  );
  const inputHash = hashJson(inputSnapshot);

  return prisma.$transaction(async (tx) => {
    const fresh = await tx.scenarioGenerationJob.findUnique({
      where: { id: job.id },
    });
    if (!fresh || TERMINAL_SCENARIO_GENERATION_STATUSES.includes(fresh.status as never)) {
      return null;
    }
    if (fresh.attemptCount >= fresh.maxAttempts) {
      return null;
    }

    const attemptNumber = fresh.attemptCount + 1;
    const attempt = await tx.aiScenarioGenerationAttempt.create({
      data: {
        jobAnalysisId: fresh.jobAnalysisId,
        scenarioGenerationJobId: fresh.id,
        attemptNumber,
        provider: config.provider,
        model: config.model,
        promptVersion: config.promptVersion,
        schemaVersion: config.schemaVersion,
        status: "STARTED",
        inputHash,
        inputSnapshotJson: JSON.stringify(inputSnapshot),
        validationWarningsJson: "[]",
        validationErrorsJson: "[]",
        fallbackUsed: false,
      },
      select: { id: true },
    });
    const updated = await tx.scenarioGenerationJob.update({
      where: { id: fresh.id },
      data: {
        status: "GENERATING",
        attemptCount: { increment: 1 },
        startedAt: fresh.startedAt ?? now,
        nextAttemptAt: null,
      },
    });

    return {
      attemptId: attempt.id,
      attemptNumber,
      job: updated,
    };
  });
}

function attemptResultUpdateData({
  ai,
  status,
  fallbackUsed,
  errorMessage,
}: {
  ai: AiScenarioGenerationResult;
  status: string;
  fallbackUsed: boolean;
  errorMessage?: string;
}) {
  return {
    provider: ai.provider,
    model: ai.model,
    promptVersion: ai.promptVersion,
    schemaVersion: ai.schemaVersion,
    status,
    inputHash: ai.inputHash,
    inputSnapshotJson: JSON.stringify(ai.inputSnapshot),
    rawOutputJson: ai.rawOutput ? JSON.stringify(ai.rawOutput) : undefined,
    normalizedOutputJson: ai.normalizedOutput
      ? JSON.stringify(ai.normalizedOutput)
      : undefined,
    validationWarningsJson: JSON.stringify(attemptValidationWarnings(ai)),
    validationErrorsJson: JSON.stringify(ai.validationErrors),
    fallbackUsed,
    errorMessage: errorMessage ?? ai.errorMessage,
    tokenUsageJson: ai.tokenUsage ? JSON.stringify(ai.tokenUsage) : undefined,
  };
}

function attemptValidationWarnings(ai: AiScenarioGenerationResult) {
  if (!ai.debugError) return ai.validationWarnings;
  return [
    ...ai.validationWarnings,
    {
      __debug: true,
      ...ai.debugError,
    },
  ];
}

async function persistSuccessfulJob({
  jobId,
  attemptId,
  attemptNumber,
  ai,
  now,
}: {
  jobId: string;
  attemptId: string;
  attemptNumber: number;
  ai: AiScenarioGenerationResult;
  now: Date;
}) {
  const job = await prisma.scenarioGenerationJob.findUniqueOrThrow({
    where: { id: jobId },
  });
  const [scenarioPackage, selectedAi] = await Promise.all([
    prisma.scenarioPackage.findUnique({
      where: { jobAnalysisId: job.jobAnalysisId },
      select: { id: true },
    }),
    prisma.scenarioSuggestion.findFirst({
      where: { jobAnalysisId: job.jobAnalysisId, source: "AI", isSelected: true },
      select: { id: true },
    }),
  ]);
  const shouldPersistScenarioSuggestions = !scenarioPackage && !selectedAi;

  const result = await prisma.$transaction(async (tx) => {
    await tx.aiScenarioGenerationAttempt.update({
      where: { id: attemptId },
      data: attemptResultUpdateData({
        ai,
        status: "success",
        fallbackUsed: false,
      }),
    });

    if (shouldPersistScenarioSuggestions) {
      const updatedAnalysis = job.quotaChargedAt
        ? { count: 1 }
        : await tx.jobAnalysis.updateMany({
            where: {
              id: job.jobAnalysisId,
              aiScenarioGenerationCount: {
                lt: getAiScenarioGenerationConfig().maxGenerationsPerAnalysis,
              },
            },
            data: {
              aiScenarioGenerationCount: { increment: 1 },
              aiScenarioLastStatus: "success",
              aiScenarioLastProvider: ai.provider,
              aiScenarioLastModel: ai.model,
              aiScenarioLastGeneratedAt: now,
              aiScenarioFallbackMessage: null,
            },
          });
      if (updatedAnalysis.count !== 1) {
        throw new Error("AI scenario generation limit reached");
      }
    } else {
      await tx.jobAnalysis.update({
        where: { id: job.jobAnalysisId },
        data: {
          aiScenarioLastStatus: "success",
          aiScenarioLastProvider: ai.provider,
          aiScenarioLastModel: ai.model,
          aiScenarioLastGeneratedAt: now,
          aiScenarioFallbackMessage: null,
        },
      });
    }

    const resultScenarioIds: string[] = [];
    if (shouldPersistScenarioSuggestions) {
      await tx.scenarioSuggestion.deleteMany({
        where: { jobAnalysisId: job.jobAnalysisId, source: "AI" },
      });
      for (const draft of ai.drafts ?? []) {
        const row = await tx.scenarioSuggestion.create({
          data: suggestionCreateData({
            jobAnalysisId: job.jobAnalysisId,
            draft,
            source: "AI",
            generationKey: job.generationKey,
            aiMetadata: {
              isAiGenerated: true,
              provider: ai.provider,
              model: ai.model,
              promptVersion: ai.promptVersion,
              schemaVersion: ai.schemaVersion,
              attemptId,
              metadata: {
                evidenceExpectations:
                  ai.normalizedOutput?.scenarioOptions.find(
                    (option) => variantForLevel(option.level) === draft.variant
                  )?.evidenceExpectations ?? [],
                scenarioEngineBrief:
                  ai.normalizedOutput?.scenarioOptions.find(
                    (option) => variantForLevel(option.level) === draft.variant
                  )?.scenarioEngineBrief,
              },
            },
          }),
          select: { id: true },
        });
        resultScenarioIds.push(row.id);
      }
    }

    const notification = notificationForJob({
      job,
      status: "READY",
      packageLocked: Boolean(scenarioPackage),
    });
    await createJobNotificationOnce(tx, notification, job.id);

    return tx.scenarioGenerationJob.update({
      where: { id: jobId },
      data: {
        status: "READY",
        attemptCount: attemptNumber,
        provider: ai.provider,
        model: ai.model,
        promptVersion: ai.promptVersion,
        schemaVersion: ai.schemaVersion,
        completedAt: now,
        notifiedAt: now,
        quotaChargedAt: shouldPersistScenarioSuggestions
          ? job.quotaChargedAt ?? now
          : job.quotaChargedAt,
        resultScenarioIdsJson: JSON.stringify(resultScenarioIds),
        durationMs: now.getTime() - job.createdAt.getTime(),
        normalizationOutcome: "success",
        generatedScenarioCount: ai.normalizedOutput?.scenarioOptions.length,
        acceptedScenarioCount: ai.drafts?.length ?? 0,
      },
    });
  });

  console.info("scenario_generation_ready", {
    jobId,
    attemptCount: attemptNumber,
    resultScenarioCount: JSON.parse(result.resultScenarioIdsJson).length,
  });
  return mapScenarioGenerationJob(result);
}

async function markTerminalFallback({
  jobId,
  code,
  summary,
  now,
  status = "FALLBACK_READY",
  attemptCount,
  ai,
}: {
  jobId: string;
  code: string;
  summary: string;
  now: Date;
  status?: "FALLBACK_READY" | "FAILED";
  attemptCount?: number;
  ai?: AiScenarioGenerationResult;
}) {
  const job = await prisma.scenarioGenerationJob.findUniqueOrThrow({
    where: { id: jobId },
  });
  const notification = notificationForJob({ job, status });
  const fallbackMessage = fallbackMessageFor(ai?.status ?? "failed");
  const updated = await prisma.$transaction(async (tx) => {
    await tx.jobAnalysis.update({
      where: { id: job.jobAnalysisId },
      data: {
        aiScenarioLastStatus: code,
        aiScenarioLastProvider: ai?.provider,
        aiScenarioLastModel: ai?.model,
        aiScenarioFallbackMessage: fallbackMessage,
      },
    });
    await createJobNotificationOnce(tx, notification, job.id);
    return tx.scenarioGenerationJob.update({
      where: { id: jobId },
      data: {
        status,
        attemptCount: attemptCount ?? job.attemptCount,
        lastFailureCode: code,
        lastFailureSummary: summary,
        provider: ai?.provider ?? job.provider,
        model: ai?.model ?? job.model,
        promptVersion: ai?.promptVersion ?? job.promptVersion,
        schemaVersion: ai?.schemaVersion ?? job.schemaVersion,
        failedAt: now,
        notifiedAt: now,
        durationMs: now.getTime() - job.createdAt.getTime(),
        normalizationOutcome: ai?.status ?? status,
        generatedScenarioCount: ai?.normalizedOutput?.scenarioOptions.length,
        acceptedScenarioCount: ai?.drafts?.length ?? 0,
      },
    });
  });
  return mapScenarioGenerationJob(updated);
}

function notificationForJob({
  job,
  status,
  packageLocked = false,
}: {
  job: {
    companyProfileId: string;
    jobAnalysisId: string;
    id: string;
  };
  status: string;
  packageLocked?: boolean;
}) {
  const ready = status === "READY";
  return {
    companyProfileId: job.companyProfileId,
    type: ready
      ? "SCENARIO_SUGGESTIONS_READY"
      : "SCENARIO_SUGGESTIONS_FALLBACK_READY",
    title: ready
      ? "NEDA senaryo önerilerini hazırladı"
      : "Varsayılan öneriler hazır",
    message: ready
      ? packageLocked
        ? "Role özel AI önerileri hazır; mevcut yayın paketiniz değişmedi."
        : "Bu ilan için 3 role özel senaryo önerisi hazır."
      : "NEDA role özel önerileri bu kez tamamlayamadı. Mevcut önerilerle devam edebilirsin.",
    targetUrl: `/company/job-analysis/${job.jobAnalysisId}?section=scenario-selection&source=notification`,
    metadataJson: JSON.stringify({
      scenarioGenerationJobId: job.id,
      jobAnalysisId: job.jobAnalysisId,
      status,
    }),
  };
}

async function createJobNotificationOnce(
  tx: Prisma.TransactionClient,
  notification: ReturnType<typeof notificationForJob>,
  jobId: string
) {
  const existing = await tx.companyNotification.findFirst({
    where: {
      companyProfileId: notification.companyProfileId,
      metadataJson: { contains: jobId },
    },
    select: { id: true },
  });
  if (existing) return existing;
  return tx.companyNotification.create({ data: notification, select: { id: true } });
}

function retryDelayMsForAttempt(attemptNumber: number, key: string) {
  const jitter = stableJitter(key, attemptNumber);
  if (attemptNumber <= 1) return 5_000 + Math.round(jitter * 7_000);
  return 18_000 + Math.round(jitter * 17_000);
}

function stableJitter(key: string, attemptNumber: number) {
  const hex = createHash("sha256")
    .update(`${key}:${attemptNumber}`)
    .digest("hex")
    .slice(0, 8);
  return Number.parseInt(hex, 16) / 0xffffffff;
}

async function buildScenarioGenerationKey({
  jobAnalysisId,
  source,
  forceNew,
}: {
  jobAnalysisId: string;
  source: string;
  forceNew: boolean;
}) {
  const jobAnalysis = await getJobAnalysisById(jobAnalysisId);
  if (!jobAnalysis) throw new Error("Job analysis not found");
  const config = getAiScenarioGenerationConfig();
  const base = hashJson(
    buildScenarioGenerationFingerprintInput({
      jobAnalysis,
      config,
    })
  );
  if (!forceNew) return `scenario-ai:${jobAnalysisId}:${base}:v2`;

  const sequence =
    (await prisma.scenarioGenerationJob.count({ where: { jobAnalysisId } })) + 1;
  return `scenario-ai:${jobAnalysisId}:${base}:${source.toLowerCase()}-${sequence}:v2`;
}

function hashJson(value: unknown) {
  return createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex")
    .slice(0, 16);
}

export function buildScenarioGenerationFingerprintInput({
  jobAnalysis,
  config,
}: {
  jobAnalysis: Pick<
    SavedJobAnalysis,
    | "sector"
    | "sectorCatalogId"
    | "productType"
    | "jobTitle"
    | "roleFamily"
    | "seniority"
    | "realBusinessProblems"
    | "targetUsers"
    | "techStack"
    | "firstMonthResponsibilities"
    | "successDefinition"
    | "scenarioPreference"
    | "criticalSkillAreas"
    | "evaluationPriorities"
    | "approvedEvaluationPlan"
  >;
  config: Pick<
    ReturnType<typeof getAiScenarioGenerationConfig>,
    "promptVersion" | "schemaVersion" | "model"
  >;
}) {
  return {
    sector: jobAnalysis.sector,
    sectorCatalogId: jobAnalysis.sectorCatalogId ?? null,
    productType: jobAnalysis.productType,
    roleTitle: jobAnalysis.jobTitle,
    roleFamily: jobAnalysis.roleFamily,
    seniority: jobAnalysis.seniority,
    jobProblem: jobAnalysis.realBusinessProblems,
    targetUsers: jobAnalysis.targetUsers,
    techStack: jobAnalysis.techStack,
    firstMonthResponsibilities: jobAnalysis.firstMonthResponsibilities,
    successDefinition: jobAnalysis.successDefinition,
    evaluationPlanHash: jobAnalysis.approvedEvaluationPlan?.planInputHash ?? null,
    evaluationIntent: jobAnalysis.approvedEvaluationPlan?.evaluationIntent ?? null,
    measurementAreaIds: jobAnalysis.approvedEvaluationPlan?.measurementAreaIds ?? [],
    priorityIds: jobAnalysis.approvedEvaluationPlan?.priorityIds ?? [],
    approachId: jobAnalysis.approvedEvaluationPlan?.approachId ?? null,
    promptVersion: config.promptVersion,
    schemaVersion: config.schemaVersion,
    model: config.model,
    version: "async-scenario-generation-v2",
  };
}

function mapScenarioGenerationJob(job: {
  id: string;
  companyProfileId: string;
  jobAnalysisId: string;
  generationKey: string;
  status: string;
  attemptCount: number;
  maxAttempts: number;
  source: string;
  lastFailureCode: string | null;
  lastFailureSummary: string | null;
  nextAttemptAt: Date | null;
  completedAt: Date | null;
  failedAt: Date | null;
  resultScenarioIdsJson: string;
}): ScenarioGenerationJobView {
  return {
    id: job.id,
    companyProfileId: job.companyProfileId,
    jobAnalysisId: job.jobAnalysisId,
    generationKey: job.generationKey,
    status: job.status,
    attemptCount: job.attemptCount,
    maxAttempts: job.maxAttempts,
    source: job.source,
    lastFailureCode: job.lastFailureCode ?? undefined,
    lastFailureSummary: job.lastFailureSummary ?? undefined,
    nextAttemptAt: job.nextAttemptAt?.toISOString(),
    completedAt: job.completedAt?.toISOString(),
    failedAt: job.failedAt?.toISOString(),
    resultScenarioIds: parseJsonArray(job.resultScenarioIdsJson),
    ...userFacingJobCopy(job.status),
  };
}

function userFacingJobCopy(status: string) {
  if (status === "READY") {
    return {
      userTitle: "NEDA senaryo önerilerini hazırladı",
      userMessage: "3 role özel öneri hazır.",
    };
  }
  if (status === "RETRY_WAIT") {
    return {
      userTitle: "NEDA önerileri iyileştiriyor",
      userMessage:
        "Panelde çalışmaya devam edebilirsin. Öneriler hazır olduğunda sana bildirim göndereceğiz.",
    };
  }
  if (status === "FALLBACK_READY" || status === "FAILED") {
    return {
      userTitle: "Varsayılan öneriler hazır",
      userMessage:
        "NEDA role özel önerileri bu kez tamamlayamadı. Mevcut önerilerle devam edebilirsin.",
    };
  }
  return {
    userTitle: "NEDA role özel senaryo önerilerini hazırlıyor",
    userMessage:
      "Mevcut güvenli önerilerle devam edebilir veya panelde çalışmayı sürdürebilirsin. Role özel öneriler hazır olduğunda sana bildirim göndereceğiz.",
  };
}

function variantForLevel(level: string) {
  if (level === "fast") return "FAST";
  if (level === "balanced") return "BALANCED";
  return "DIFFERENTIATING";
}
