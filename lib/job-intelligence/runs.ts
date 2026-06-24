import type { Prisma } from "@prisma/client";
import { getJobAnalysisById } from "@/lib/job-analysis-db";
import { prisma } from "@/lib/prisma";
import { getJobIntelligenceConfig } from "@/lib/job-intelligence/config";
import {
  buildJobIntelligenceInput,
  buildJobIntelligenceInputHash,
} from "@/lib/job-intelligence/input";
import { requestJobIntelligence } from "@/lib/job-intelligence/openai-client";
import { requestJobIntelligenceWithCache } from "@/lib/job-intelligence/cache";
import {
  getLatestValidationReport,
  validateJobIntelligenceRun,
  validationSummary,
} from "@/lib/job-intelligence/validation";
import type {
  JobIntelligenceConfig,
  JobIntelligenceOpenAiResult,
  JobIntelligenceRunView,
} from "@/lib/job-intelligence/types";

export type EnqueueJobIntelligenceOptions = {
  jobAnalysisId: string;
  config?: JobIntelligenceConfig;
};

export type ProcessJobIntelligenceOptions = {
  limit?: number;
  now?: Date;
  request?: typeof requestJobIntelligence;
};

export async function enqueueJobIntelligenceRun({
  jobAnalysisId,
  config = getJobIntelligenceConfig(),
}: EnqueueJobIntelligenceOptions) {
  if (config.mode !== "shadow") return null;
  const analysis = await getJobAnalysisById(jobAnalysisId);
  if (!analysis) throw new Error("Job analysis not found");
  const input = buildJobIntelligenceInput(analysis);
  const inputHash = buildJobIntelligenceInputHash({ input, config });

  const existing = await prisma.jobIntelligenceRun.findUnique({
    where: {
      jobAnalysisId_inputHash_promptVersion_schemaVersion_modelRequested: {
        jobAnalysisId,
        inputHash,
        promptVersion: config.promptVersion,
        schemaVersion: config.schemaVersion,
        modelRequested: config.model,
      },
    },
  });
  if (existing && existing.status !== "failed") {
    return mapJobIntelligenceRun(existing);
  }

  const run = await prisma.jobIntelligenceRun
    .upsert({
      where: {
        jobAnalysisId_inputHash_promptVersion_schemaVersion_modelRequested: {
          jobAnalysisId,
          inputHash,
          promptVersion: config.promptVersion,
          schemaVersion: config.schemaVersion,
          modelRequested: config.model,
        },
      },
      create: {
        jobAnalysisId,
        mode: "shadow",
        status: "queued",
        inputHash,
        promptVersion: config.promptVersion,
        schemaVersion: config.schemaVersion,
        modelRequested: config.model,
        reasoningEffort: config.reasoningEffort,
      },
      update: {
        status: "queued",
        errorCode: null,
        errorMessage: null,
        startedAt: null,
        completedAt: null,
      },
    })
    .catch(async () => {
      const duplicate = await prisma.jobIntelligenceRun.findUnique({
        where: {
          jobAnalysisId_inputHash_promptVersion_schemaVersion_modelRequested: {
            jobAnalysisId,
            inputHash,
            promptVersion: config.promptVersion,
            schemaVersion: config.schemaVersion,
            modelRequested: config.model,
          },
        },
      });
      if (!duplicate) throw new Error("Job intelligence run could not be created");
      return duplicate;
    });
  console.info("job_intelligence_run_queued", {
    runId: run.id,
    jobAnalysisId,
    inputHashPrefix: inputHash.slice(0, 12),
    modelRequested: config.model,
    promptVersion: config.promptVersion,
    schemaVersion: config.schemaVersion,
  });
  return mapJobIntelligenceRun(run);
}

export async function processDueJobIntelligenceRuns({
  limit = 2,
  now = new Date(),
  request = requestJobIntelligence,
}: ProcessJobIntelligenceOptions = {}) {
  const queued = await prisma.jobIntelligenceRun.findMany({
    where: { status: "queued" },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  const results = [];
  for (const run of queued) {
    const claimed = await prisma.jobIntelligenceRun.updateMany({
      where: { id: run.id, status: "queued" },
      data: { status: "processing", startedAt: now },
    });
    if (claimed.count !== 1) continue;
    const processed = await processJobIntelligenceRun(run.id, {
      now,
      request,
    });
    results.push(processed);
  }
  return {
    ok: true,
    processed: results.length,
    queued: await prisma.jobIntelligenceRun.count({ where: { status: "queued" } }),
    processing: await prisma.jobIntelligenceRun.count({
      where: { status: "processing" },
    }),
    completed: await prisma.jobIntelligenceRun.count({
      where: { status: "completed" },
    }),
    failed: await prisma.jobIntelligenceRun.count({ where: { status: "failed" } }),
    results,
  };
}

export async function processJobIntelligenceRun(
  runId: string,
  {
    now = new Date(),
    request = requestJobIntelligence,
  }: {
    now?: Date;
    request?: typeof requestJobIntelligence;
  } = {}
) {
  let run = await prisma.jobIntelligenceRun.findUnique({ where: { id: runId } });
  if (!run) throw new Error("Job intelligence run not found");
  if (run.status === "completed") return mapJobIntelligenceRun(run);
  if (run.status === "queued") {
    await prisma.jobIntelligenceRun.updateMany({
      where: { id: run.id, status: "queued" },
      data: { status: "processing", startedAt: now },
    });
    run = await prisma.jobIntelligenceRun.findUniqueOrThrow({
      where: { id: run.id },
    });
  }
  if (run.status !== "processing") return mapJobIntelligenceRun(run);

  const config = getJobIntelligenceConfig();
  if (config.mode !== "shadow") {
    const updated = await prisma.jobIntelligenceRun.update({
      where: { id: run.id },
      data: {
        status: "failed",
        errorCode: "MODE_DISABLED",
        errorMessage: "OPENAI_JOB_INTELLIGENCE_MODE is not shadow.",
        completedAt: now,
      },
    });
    return mapJobIntelligenceRun(updated);
  }

  const analysis = await getJobAnalysisById(run.jobAnalysisId);
  if (!analysis) {
    const updated = await prisma.jobIntelligenceRun.update({
      where: { id: run.id },
      data: {
        status: "failed",
        errorCode: "JOB_ANALYSIS_NOT_FOUND",
        errorMessage: "Job analysis not found.",
        completedAt: now,
      },
    });
    return mapJobIntelligenceRun(updated);
  }

  const input = buildJobIntelligenceInput(analysis);
  const requestConfig: JobIntelligenceConfig = {
    ...config,
    model: run.modelRequested,
    reasoningEffort: toReasoningEffort(run.reasoningEffort, config.reasoningEffort),
    promptVersion: run.promptVersion,
    schemaVersion: run.schemaVersion,
  };
  const result = await requestJobIntelligenceWithCache({
    input,
    config: requestConfig,
    request,
  });
  const updated = await prisma.jobIntelligenceRun.update({
    where: { id: run.id },
    data: resultUpdateData(result, now),
  });
  if (updated.status === "completed") {
    await validateJobIntelligenceRun({ runId: updated.id }).catch((error) => {
      console.error("job_intelligence_validation_failed", {
        runId: updated.id,
        jobAnalysisId: run.jobAnalysisId,
        error: error instanceof Error ? error.message : "unknown",
      });
    });
  }
  console.info("job_intelligence_run_processed", {
    runId: run.id,
    jobAnalysisId: run.jobAnalysisId,
    status: updated.status,
    modelRequested: run.modelRequested,
    modelResolved: updated.modelResolved,
    latencyMs: updated.latencyMs,
    inputHashPrefix: run.inputHash.slice(0, 12),
    errorCode: updated.errorCode,
  });
  return mapJobIntelligenceRun(updated);
}

export async function getJobIntelligenceStatusSummary() {
  const [queued, processing, completed, failed, refused, incomplete, recent] =
    await Promise.all([
      prisma.jobIntelligenceRun.count({ where: { status: "queued" } }),
      prisma.jobIntelligenceRun.count({ where: { status: "processing" } }),
      prisma.jobIntelligenceRun.count({ where: { status: "completed" } }),
      prisma.jobIntelligenceRun.count({ where: { status: "failed" } }),
      prisma.jobIntelligenceRun.count({ where: { status: "refused" } }),
      prisma.jobIntelligenceRun.count({ where: { status: "incomplete" } }),
      prisma.jobIntelligenceRun.findMany({
        where: { status: "completed", latencyMs: { not: null } },
        orderBy: { completedAt: "desc" },
        take: 100,
        select: { latencyMs: true, usageJson: true },
      }),
    ]);
  const latencies = recent
    .map((item) => item.latencyMs)
    .filter((value): value is number => typeof value === "number");
  const tokenUsage = recent.map((item) => safeJson(item.usageJson));
  return {
    mode: getJobIntelligenceConfig().mode,
    model: getJobIntelligenceConfig().model,
    queued,
    processing,
    completed,
    failed,
    refused,
    incomplete,
    averageLatencyMs: average(latencies),
    averageInputTokens: average(tokenUsage.map((item) => numberField(item, "input_tokens"))),
    averageOutputTokens: average(tokenUsage.map((item) => numberField(item, "output_tokens"))),
  };
}

export async function inspectJobIntelligenceRun(jobAnalysisId: string) {
  const analysis = await getJobAnalysisById(jobAnalysisId);
  const run = await prisma.jobIntelligenceRun.findFirst({
    where: { jobAnalysisId },
    orderBy: { createdAt: "desc" },
  });
  const validation = run ? await getLatestValidationReport(run.id) : null;
  return {
    jobAnalysis: analysis
      ? {
          id: analysis.id,
          legacyRole: analysis.roleFamily,
          legacySeniority: analysis.seniority,
          roleIntelligenceRole:
            analysis.roleIntelligenceSnapshot?.selectedRole?.displayTitle ?? null,
          roleIntelligenceSeniority:
            analysis.roleIntelligenceSnapshot?.seniority.suggestedBand ?? null,
        }
      : null,
    run: run ? mapJobIntelligenceRun(run) : null,
    openAiSnapshotSummary: summarizeOutput(run?.outputJson),
    validation: validationSummary(validation),
  };
}

function resultUpdateData(
  result: JobIntelligenceOpenAiResult,
  now: Date
): Prisma.JobIntelligenceRunUpdateInput {
  if (result.ok) {
    return {
      status: "completed",
      modelResolved: result.modelResolved,
      openaiResponseId: result.responseId,
      outputJson: JSON.stringify(result.output),
      usageJson: result.usage ? JSON.stringify(result.usage) : undefined,
      latencyMs: result.latencyMs,
      errorCode: null,
      errorMessage: null,
      completedAt: now,
    };
  }
  return {
    status: result.status,
    modelResolved: result.modelResolved,
    openaiResponseId: result.responseId,
    usageJson: result.usage ? JSON.stringify(result.usage) : undefined,
    latencyMs: result.latencyMs,
    errorCode: result.errorCode,
    errorMessage: result.errorMessage,
    completedAt: now,
  };
}

function summarizeOutput(outputJson?: string | null) {
  const output = safeJson(outputJson);
  const roleFrame = isRecord(output?.roleFrame) ? output.roleFrame : undefined;
  const primaryRole = isRecord(roleFrame?.primaryRole)
    ? roleFrame.primaryRole
    : undefined;
  const seniority = isRecord(roleFrame?.seniority)
    ? roleFrame.seniority
    : undefined;
  const scenarioGuidance = isRecord(output?.scenarioGuidance)
    ? output.scenarioGuidance
    : undefined;
  return {
    primaryRole: safeString(primaryRole?.displayLabel),
    roleFamily: safeString(primaryRole?.roleFamily),
    seniority: safeString(seniority?.suggestedBand),
    focusAreas: Array.isArray(scenarioGuidance?.focusAreas)
      ? scenarioGuidance?.focusAreas.slice(0, 8)
      : [],
    avoidAreas: Array.isArray(scenarioGuidance?.avoidAreas)
      ? scenarioGuidance?.avoidAreas.slice(0, 8)
      : [],
  };
}

function mapJobIntelligenceRun(run: {
  id: string;
  jobAnalysisId: string;
  mode: string;
  status: string;
  inputHash: string;
  promptVersion: string;
  schemaVersion: string;
  modelRequested: string;
  modelResolved: string | null;
  reasoningEffort: string;
  openaiResponseId: string | null;
  latencyMs: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
}): JobIntelligenceRunView {
  return {
    id: run.id,
    jobAnalysisId: run.jobAnalysisId,
    mode: run.mode,
    status: run.status,
    inputHash: run.inputHash,
    promptVersion: run.promptVersion,
    schemaVersion: run.schemaVersion,
    modelRequested: run.modelRequested,
    modelResolved: run.modelResolved ?? undefined,
    reasoningEffort: run.reasoningEffort,
    openaiResponseId: run.openaiResponseId ?? undefined,
    latencyMs: run.latencyMs ?? undefined,
    errorCode: run.errorCode ?? undefined,
    errorMessage: run.errorMessage ?? undefined,
    createdAt: run.createdAt.toISOString(),
    startedAt: run.startedAt?.toISOString(),
    completedAt: run.completedAt?.toISOString(),
  };
}

function safeJson(value?: string | null): Record<string, unknown> | undefined {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value);
    return isRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function average(values: Array<number | undefined>) {
  const numeric = values.filter((value): value is number => typeof value === "number");
  return numeric.length
    ? Math.round(numeric.reduce((sum, value) => sum + value, 0) / numeric.length)
    : null;
}

function numberField(value: Record<string, unknown> | undefined, field: string) {
  return typeof value?.[field] === "number" ? value[field] : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function safeString(value: unknown) {
  return typeof value === "string" ? value : null;
}

function toReasoningEffort(
  value: string,
  fallback: JobIntelligenceConfig["reasoningEffort"]
): JobIntelligenceConfig["reasoningEffort"] {
  return value === "minimal" ||
    value === "low" ||
    value === "medium" ||
    value === "high"
    ? value
    : fallback;
}
