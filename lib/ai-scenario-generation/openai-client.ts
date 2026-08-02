import {
  AI_SCENARIO_OUTPUT_JSON_SCHEMA,
  buildAiScenarioGenerationPrompt,
} from "@/lib/ai-scenario-generation/prompt";
import {
  recordAiDebugPayloadEvent,
  toAiDebugError,
} from "@/lib/ai-debug-payloads";
import type {
  AiScenarioConfig,
  AiScenarioInputSnapshot,
  AiScenarioOpenAiResult,
  AiScenarioSafeDebugError,
} from "@/lib/ai-scenario-generation/types";

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";

export async function requestAiScenarioGeneration(
  input: AiScenarioInputSnapshot,
  config: AiScenarioConfig
): Promise<AiScenarioOpenAiResult> {
  if (!config.apiKey) {
    return {
      ok: false,
      status: "failed",
      errorMessage:
        "AI scenario provider API key is not configured. Set AI_SCENARIO_API_KEY or OPENAI_API_KEY.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  const requestMessages = buildAiScenarioGenerationPrompt(input);
  const requestPayload = {
    model: config.model,
    input: requestMessages,
    reasoning: {
      effort: config.reasoningEffort,
    },
    text: {
      format: {
        type: "json_schema",
        name: "neda_ai_scenario_generation",
        schema: AI_SCENARIO_OUTPUT_JSON_SCHEMA,
        strict: true,
      },
    },
  };
  const startedAt = Date.now();
  const debugBase = {
    stage: "scenario_suggestions" as const,
    provider: "openai" as const,
    model: config.model,
    jobAnalysisId: input.jobAnalysisId,
    requestPayload,
    requestMessages,
    metadata: {
      companyName: input.companyName,
      roleTitle: input.jobTitle,
      roleFamily: input.roleFamily,
    },
  };

  try {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestPayload),
    });

    const payloadResult = await safeReadJsonResponse(response);
    const payload = payloadResult.payload;
    if (!response.ok) {
      const debugError =
        buildOpenAiResponseError(response.status, payload, config) ??
        buildSafeError(payloadResult.error, "openai_response_parse", config, {
          status: response.status,
        });
      console.error("[ai-scenario-generation] OpenAI request failed", debugError);
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        error: {
          message: formatDebugErrorMessage(debugError),
          code: String(response.status),
          details: debugError,
        },
      });
      return {
        ok: false,
        status: "failed",
        errorMessage: formatDebugErrorMessage(debugError),
        rawOutput: safeDebugPayload(payload, debugError),
        debugError,
        tokenUsage: extractTokenUsage(payload),
      };
    }

    if (payloadResult.error) {
      const debugError = buildSafeError(
        payloadResult.error,
        "openai_response_parse",
        config,
        { status: response.status }
      );
      console.error(
        "[ai-scenario-generation] OpenAI response parse failed",
        debugError
      );
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        error: {
          message: formatDebugErrorMessage(debugError),
          details: debugError,
        },
      });
      return {
        ok: false,
        status: "failed",
        errorMessage: formatDebugErrorMessage(debugError),
        rawOutput: safeDebugPayload(payload, debugError),
        debugError,
        tokenUsage: extractTokenUsage(payload),
      };
    }

    const text = extractResponseText(payload);
    if (!text) {
      const debugError: AiScenarioSafeDebugError = {
        stage: "openai_response_parse",
        message: "OpenAI scenario response did not include parseable text.",
        status: response.status,
        model: config.model,
        promptVersion: config.promptVersion,
        schemaVersion: config.schemaVersion,
      };
      console.error(
        "[ai-scenario-generation] OpenAI response text missing",
        debugError
      );
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        error: {
          message: formatDebugErrorMessage(debugError),
          code: "OPENAI_OUTPUT_MISSING",
          details: debugError,
        },
      });
      return {
        ok: false,
        status: "failed",
        errorMessage: formatDebugErrorMessage(debugError),
        rawOutput: safeDebugPayload(payload, debugError),
        debugError,
        tokenUsage: extractTokenUsage(payload),
      };
    }

    let parsed: unknown;
    try {
      parsed = parseJsonText(text);
    } catch (error) {
      const debugError = buildSafeError(error, "invalid_json", config, {
        status: response.status,
      });
      console.error("[ai-scenario-generation] OpenAI JSON parse failed", debugError);
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        error: {
          message: formatDebugErrorMessage(debugError),
          details: debugError,
        },
      });
      return {
        ok: false,
        status: "failed",
        errorMessage: formatDebugErrorMessage(debugError),
        rawOutput: safeDebugPayload(payload, debugError),
        debugError,
        tokenUsage: extractTokenUsage(payload),
      };
    }

    recordAiDebugPayloadEvent({
      ...debugBase,
      status: "success",
      responseRaw: payload,
      responseParsed: parsed,
      normalizedOutput: parsed,
      completedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    });

    return {
      ok: true,
      rawOutput: parsed,
      output: parsed,
      tokenUsage: extractTokenUsage(payload),
    };
  } catch (error) {
    const debugError = buildSafeError(error, "openai_request", config);
    console.error("[ai-scenario-generation] OpenAI request failed", debugError);
    recordAiDebugPayloadEvent({
      ...debugBase,
      status: "failed",
      completedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      error: toAiDebugError(error, debugError),
    });
    return {
      ok: false,
      status: "failed",
      errorMessage: formatDebugErrorMessage(debugError),
      debugError,
      rawOutput: safeDebugPayload(undefined, debugError),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function safeReadJsonResponse(response: Response): Promise<{
  payload?: unknown;
  error?: unknown;
}> {
  try {
    return { payload: await response.json() };
  } catch (error) {
    return { error };
  }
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
      if (typeof contentItem.output_text === "string") {
        return contentItem.output_text;
      }
    }
  }

  return undefined;
}

function parseJsonText(value: string): unknown {
  return JSON.parse(stripJsonMarkdownFence(value));
}

function stripJsonMarkdownFence(value: string) {
  const trimmed = value.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function extractTokenUsage(payload: unknown): Record<string, unknown> | undefined {
  if (!isRecord(payload) || !isRecord(payload.usage)) return undefined;
  return payload.usage;
}

function safeDebugPayload(
  payload: unknown,
  debugError?: AiScenarioSafeDebugError
) {
  if (!isRecord(payload)) {
    return debugError ? { debugError } : undefined;
  }
  return {
    stage: debugError?.stage,
    id: payload.id,
    status: payload.status,
    error: safeOpenAiError(payload.error),
    debugError,
    usage: payload.usage,
  };
}

function buildOpenAiResponseError(
  status: number,
  payload: unknown,
  config: AiScenarioConfig
): AiScenarioSafeDebugError | undefined {
  if (!isRecord(payload)) {
    return {
      stage: "openai_request",
        status,
        message: `OpenAI request failed with status ${status}.`,
        model: config.model,
        promptVersion: config.promptVersion,
        schemaVersion: config.schemaVersion,
        timeoutMs: config.timeoutMs,
      };
  }
  const error = safeOpenAiError(payload.error);
  return {
    stage: "openai_request",
    status,
    message:
      error?.message ?? `OpenAI request failed with status ${status}.`,
    type: error?.type,
    code: error?.code,
    param: error?.param,
    model: config.model,
    promptVersion: config.promptVersion,
    schemaVersion: config.schemaVersion,
    timeoutMs: config.timeoutMs,
  };
}

function buildSafeError(
  error: unknown,
  stage: AiScenarioSafeDebugError["stage"],
  config: AiScenarioConfig,
  extra: Partial<AiScenarioSafeDebugError> = {}
): AiScenarioSafeDebugError {
  const record = isRecord(error) ? error : undefined;
  const name =
    error instanceof Error
      ? error.name
      : typeof record?.name === "string"
        ? record.name
        : undefined;
  const message =
    error instanceof Error
      ? error.message
      : typeof record?.message === "string"
        ? record.message
        : typeof error === "string"
          ? error
          : "Unknown OpenAI scenario generation error.";
  const status =
    typeof record?.status === "number"
      ? record.status
      : typeof record?.statusCode === "number"
        ? record.statusCode
        : extra.status;
  return {
    stage,
    name: sanitizeText(name),
    message: sanitizeText(message),
    status,
    code: sanitizeText(typeof record?.code === "string" ? record.code : undefined),
    type: sanitizeText(typeof record?.type === "string" ? record.type : undefined),
    param: sanitizeText(typeof record?.param === "string" ? record.param : undefined),
    model: config.model,
    promptVersion: config.promptVersion,
    schemaVersion: config.schemaVersion,
    timeoutMs: config.timeoutMs,
    ...extra,
  };
}

function formatDebugErrorMessage(debugError: AiScenarioSafeDebugError) {
  const status = debugError.status ? `${debugError.status} ` : "";
  const type = debugError.type ? `${debugError.type} - ` : "";
  const code = debugError.code && !debugError.type ? `${debugError.code} - ` : "";
  const message = debugError.message || "OpenAI scenario provider request failed.";
  return (
    sanitizeText(`OpenAI request failed: ${status}${type}${code}${message}`) ??
    "OpenAI request failed: unknown safe error."
  );
}

function safeOpenAiError(value: unknown) {
  if (!isRecord(value)) return undefined;
  return {
    message: sanitizeText(
      typeof value.message === "string" ? value.message : undefined
    ),
    type: sanitizeText(typeof value.type === "string" ? value.type : undefined),
    param: sanitizeText(typeof value.param === "string" ? value.param : undefined),
    code: sanitizeText(typeof value.code === "string" ? value.code : undefined),
  };
}

function sanitizeText(value: string | undefined) {
  if (!value) return undefined;
  return value
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]")
    .replace(/sk-[A-Za-z0-9_-]+/g, "sk-[redacted]")
    .slice(0, 500);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
