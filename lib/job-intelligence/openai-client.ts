import { buildJobIntelligenceInputMessages } from "@/lib/job-intelligence/prompt";
import {
  JOB_INTELLIGENCE_OUTPUT_JSON_SCHEMA,
  validateJobIntelligenceOutput,
} from "@/lib/job-intelligence/schema";
import {
  recordAiDebugPayloadEvent,
  toAiDebugError,
} from "@/lib/ai-debug-payloads";
import type {
  JobIntelligenceConfig,
  JobIntelligenceInput,
  JobIntelligenceOpenAiResult,
  JobIntelligenceOpenAiUsage,
} from "@/lib/job-intelligence/types";

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

export type JobIntelligenceRequestOptions = {
  fetchImpl?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  signal?: AbortSignal;
};

export async function requestJobIntelligence(
  input: JobIntelligenceInput,
  config: JobIntelligenceConfig,
  options: JobIntelligenceRequestOptions = {}
): Promise<JobIntelligenceOpenAiResult> {
  const startedAt = options.now?.() ?? Date.now();
  if (!config.apiKey) {
    return failure({
      status: "failed",
      errorCode: "MISSING_API_KEY",
      errorMessage:
        "OpenAI API key is not configured. Set OPENAI_API_KEY server-side.",
      startedAt,
      retryable: false,
      now: options.now,
    });
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? sleepMs;
  let last: JobIntelligenceOpenAiResult | null = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (options.signal?.aborted) {
      return failure({
        status: "failed",
        errorCode: "EVALUATION_TIMEOUT",
        errorMessage: "Job intelligence evaluation timed out before OpenAI returned.",
        startedAt,
        retryable: false,
        now: options.now,
      });
    }
    const result = await requestOnce(
      input,
      config,
      fetchImpl,
      options.now,
      options.signal
    );
    if (result.ok || !result.retryable || attempt === 3) return result;
    last = result;
    const sleepResult = await sleepWithAbort(
      backoffMs(attempt, input.jobPosting.rawText),
      options.signal,
      sleep
    );
    if (sleepResult === "aborted") {
      return failure({
        status: "failed",
        errorCode: "EVALUATION_TIMEOUT",
        errorMessage: "Job intelligence evaluation timed out during retry backoff.",
        startedAt,
        retryable: false,
        now: options.now,
      });
    }
  }
  return (
    last ??
    failure({
      status: "failed",
      errorCode: "UNKNOWN_RETRY_FAILURE",
      errorMessage: "Job intelligence request failed after retry.",
      startedAt,
      retryable: false,
      now: options.now,
    })
  );
}

async function requestOnce(
  input: JobIntelligenceInput,
  config: JobIntelligenceConfig,
  fetchImpl: typeof fetch,
  now = Date.now,
  externalSignal?: AbortSignal
): Promise<JobIntelligenceOpenAiResult> {
  const startedAt = now();
  const controller = new AbortController();
  const abortFromExternalSignal = () => controller.abort();
  if (externalSignal?.aborted) controller.abort();
  externalSignal?.addEventListener("abort", abortFromExternalSignal, {
    once: true,
  });
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  const requestMessages = buildJobIntelligenceInputMessages(input);
  const requestPayload = {
    model: config.model,
    store: false,
    input: requestMessages,
    reasoning: {
      effort: config.reasoningEffort,
    },
    max_output_tokens: config.maxOutputTokens,
    tools: [],
    text: {
      format: {
        type: "json_schema",
        name: "neda_job_intelligence_snapshot",
        schema: JOB_INTELLIGENCE_OUTPUT_JSON_SCHEMA,
        strict: true,
      },
    },
  };
  const debugBase = {
    stage: "job_text_analysis" as const,
    provider: "openai" as const,
    model: config.model,
    draftAnalysisId: input.jobPosting.evidenceCatalog?.sourceHash,
    requestPayload,
    requestMessages,
    metadata: {
      source: input.jobPosting.sourceType,
      companyName: input.accountCompanyContext.name ?? undefined,
    },
  };
  try {
    const response = await fetchImpl(OPENAI_RESPONSES_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestPayload),
    });
    const { payload, error } = await safeReadJsonResponse(response);
    if (!response.ok) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: {
          message: `OpenAI request failed with status ${response.status}.`,
          code: String(response.status),
          details: payload,
        },
      });
      return failureFromPayload({
        payload,
        statusCode: response.status,
        startedAt,
        now,
        fallbackCode: "OPENAI_HTTP_ERROR",
        fallbackMessage: `OpenAI request failed with status ${response.status}.`,
        retryable: RETRYABLE_STATUS_CODES.has(response.status),
      });
    }
    if (error) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: toAiDebugError(error, payload),
      });
      return failure({
        status: "failed",
        errorCode: "OPENAI_RESPONSE_PARSE",
        errorMessage: "OpenAI response body was not valid JSON.",
        startedAt,
        now,
        retryable: true,
      });
    }

    const refusal = extractRefusal(payload);
    if (refusal) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: { message: refusal, code: "OPENAI_REFUSAL" },
      });
      return failure({
        status: "refused",
        responseId: safeString((payload as { id?: unknown })?.id),
        modelResolved: safeString((payload as { model?: unknown })?.model),
        errorCode: "OPENAI_REFUSAL",
        errorMessage: refusal,
        usage: extractUsage(payload),
        startedAt,
        now,
        retryable: false,
      });
    }

    const incompleteReason = extractIncompleteReason(payload);
    if (incompleteReason) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: { message: incompleteReason, code: "OPENAI_INCOMPLETE" },
      });
      return failure({
        status: "incomplete",
        responseId: safeString((payload as { id?: unknown })?.id),
        modelResolved: safeString((payload as { model?: unknown })?.model),
        errorCode: "OPENAI_INCOMPLETE",
        errorMessage: incompleteReason,
        usage: extractUsage(payload),
        startedAt,
        now,
        retryable: /max_output|length|token/i.test(incompleteReason),
      });
    }

    const text = extractResponseText(payload);
    if (!text) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: {
          message: "OpenAI response did not include output text.",
          code: "OPENAI_OUTPUT_MISSING",
        },
      });
      return failure({
        status: "failed",
        responseId: safeString((payload as { id?: unknown })?.id),
        modelResolved: safeString((payload as { model?: unknown })?.model),
        errorCode: "OPENAI_OUTPUT_MISSING",
        errorMessage: "OpenAI response did not include output text.",
        usage: extractUsage(payload),
        startedAt,
        now,
        retryable: true,
      });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(stripJsonMarkdownFence(text));
    } catch {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        responseParsed: text,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: {
          message: "OpenAI output text was not parseable JSON.",
          code: "INVALID_JSON",
        },
      });
      return failure({
        status: "failed",
        responseId: safeString((payload as { id?: unknown })?.id),
        modelResolved: safeString((payload as { model?: unknown })?.model),
        errorCode: "INVALID_JSON",
        errorMessage: "OpenAI output text was not parseable JSON.",
        usage: extractUsage(payload),
        startedAt,
        now,
        retryable: false,
      });
    }

    const validated = validateJobIntelligenceOutput(parsed);
    if (!validated.success) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        responseParsed: parsed,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: {
          message: validated.error.issues
            .slice(0, 5)
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; "),
          code: "INVALID_SCHEMA",
          details: validated.error.issues,
        },
      });
      return failure({
        status: "failed",
        responseId: safeString((payload as { id?: unknown })?.id),
        modelResolved: safeString((payload as { model?: unknown })?.model),
        errorCode: "INVALID_SCHEMA",
        errorMessage: validated.error.issues
          .slice(0, 5)
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
        usage: extractUsage(payload),
        startedAt,
        now,
        retryable: false,
      });
    }

    recordAiDebugPayloadEvent({
      ...debugBase,
      status: "success",
      responseRaw: payload,
      responseParsed: parsed,
      normalizedOutput: validated.data,
      completedAt: new Date().toISOString(),
      durationMs: now() - startedAt,
    });

    return {
      ok: true,
      status: "completed",
      responseId: safeString((payload as { id?: unknown })?.id),
      modelResolved: safeString((payload as { model?: unknown })?.model),
      output: validated.data,
      usage: extractUsage(payload),
      latencyMs: now() - startedAt,
    };
  } catch (error) {
    recordAiDebugPayloadEvent({
      ...debugBase,
      status: "failed",
      completedAt: new Date().toISOString(),
      durationMs: now() - startedAt,
      error: toAiDebugError(error),
    });
    return failure({
      status: "failed",
      errorCode:
        error instanceof Error && error.name === "AbortError"
          ? "TIMEOUT"
          : "NETWORK_ERROR",
      errorMessage:
        error instanceof Error
          ? sanitizeErrorText(error.message)
          : "Job intelligence OpenAI request failed.",
      startedAt,
      now,
      retryable: true,
    });
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abortFromExternalSignal);
  }
}

async function safeReadJsonResponse(response: Response) {
  try {
    return { payload: await response.json(), error: null };
  } catch (error) {
    return { payload: undefined, error };
  }
}

function failureFromPayload({
  payload,
  statusCode,
  startedAt,
  now,
  fallbackCode,
  fallbackMessage,
  retryable,
}: {
  payload: unknown;
  statusCode: number;
  startedAt: number;
  now: () => number;
  fallbackCode: string;
  fallbackMessage: string;
  retryable: boolean;
}): JobIntelligenceOpenAiResult {
  const error = isRecord(payload) && isRecord(payload.error) ? payload.error : {};
  return failure({
    status: "failed",
    responseId: isRecord(payload) ? safeString(payload.id) : undefined,
    modelResolved: isRecord(payload) ? safeString(payload.model) : undefined,
    errorCode:
      safeString(error.code) ??
      safeString(error.type) ??
      (statusCode === 401 ? "AUTHENTICATION_ERROR" : fallbackCode),
    errorMessage:
      sanitizeErrorText(safeString(error.message) ?? fallbackMessage),
    usage: extractUsage(payload),
    startedAt,
    now,
    retryable:
      statusCode === 401 || statusCode === 400 ? false : retryable,
  });
}

function failure({
  status,
  responseId,
  modelResolved,
  errorCode,
  errorMessage,
  usage,
  startedAt,
  now = Date.now,
  retryable,
}: {
  status: "failed" | "refused" | "incomplete";
  responseId?: string;
  modelResolved?: string;
  errorCode: string;
  errorMessage: string;
  usage?: JobIntelligenceOpenAiUsage;
  startedAt: number;
  now?: () => number;
  retryable: boolean;
}): JobIntelligenceOpenAiResult {
  return {
    ok: false,
    status,
    responseId,
    modelResolved,
    errorCode,
    errorMessage: sanitizeErrorText(errorMessage),
    usage,
    latencyMs: now() - startedAt,
    retryable,
  };
}

function extractResponseText(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  if (typeof payload.output_text === "string") return payload.output_text;
  const output = Array.isArray(payload.output) ? payload.output : [];
  for (const item of output) {
    if (!isRecord(item)) continue;
    const content = Array.isArray(item.content) ? item.content : [];
    for (const contentItem of content) {
      if (!isRecord(contentItem)) continue;
      if (typeof contentItem.text === "string") return contentItem.text;
      if (typeof contentItem.output_text === "string") return contentItem.output_text;
    }
  }
  return undefined;
}

function extractRefusal(payload: unknown) {
  if (!isRecord(payload)) return undefined;
  const output = Array.isArray(payload.output) ? payload.output : [];
  for (const item of output) {
    if (!isRecord(item)) continue;
    const content = Array.isArray(item.content) ? item.content : [];
    for (const contentItem of content) {
      if (!isRecord(contentItem)) continue;
      if (typeof contentItem.refusal === "string") return contentItem.refusal;
      if (contentItem.type === "refusal" && typeof contentItem.text === "string") {
        return contentItem.text;
      }
    }
  }
  return undefined;
}

function extractIncompleteReason(payload: unknown) {
  if (!isRecord(payload)) return undefined;
  const status = safeString(payload.status);
  if (status !== "incomplete") return undefined;
  const details = isRecord(payload.incomplete_details)
    ? payload.incomplete_details
    : {};
  return (
    safeString(details.reason) ??
    "OpenAI response was incomplete."
  );
}

function extractUsage(payload: unknown): JobIntelligenceOpenAiUsage | undefined {
  if (!isRecord(payload) || !isRecord(payload.usage)) return undefined;
  const usage = payload.usage as JobIntelligenceOpenAiUsage;
  const details = isRecord(payload.usage.input_tokens_details)
    ? payload.usage.input_tokens_details
    : {};
  const outputDetails = isRecord(payload.usage.output_tokens_details)
    ? payload.usage.output_tokens_details
    : {};
  return {
    ...usage,
    cached_input_tokens:
      typeof details.cached_tokens === "number" ? details.cached_tokens : undefined,
    reasoning_tokens:
      typeof outputDetails.reasoning_tokens === "number"
        ? outputDetails.reasoning_tokens
        : undefined,
  };
}

function stripJsonMarkdownFence(value: string) {
  const trimmed = value.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function safeString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function sanitizeErrorText(value: string) {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]")
    .replace(/sk-[A-Za-z0-9_-]+/g, "sk-[redacted]")
    .slice(0, 500);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function backoffMs(attempt: number, seed: string) {
  const hash = Array.from(seed.slice(0, 16)).reduce(
    (sum, char) => sum + char.charCodeAt(0),
    0
  );
  return Math.min(4_000, 500 * 2 ** (attempt - 1) + (hash % 250));
}

function sleepMs(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function sleepWithAbort(
  ms: number,
  signal: AbortSignal | undefined,
  sleep: (ms: number) => Promise<void>
) {
  if (!signal) return sleep(ms).then(() => "slept" as const);
  if (signal.aborted) return Promise.resolve("aborted" as const);
  return new Promise<"slept" | "aborted">((resolve) => {
    let settled = false;
    const abort = () => {
      if (settled) return;
      settled = true;
      resolve("aborted");
    };
    signal.addEventListener("abort", abort, { once: true });
    sleep(ms).then(() => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", abort);
      resolve("slept");
    });
  });
}
