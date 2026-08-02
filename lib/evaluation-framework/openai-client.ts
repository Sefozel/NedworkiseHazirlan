import { buildEvaluationPlanPrompt } from "@/lib/evaluation-framework/prompt";
import { AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA } from "@/lib/evaluation-framework/schema";
import { applyCanonicalEvaluationPlanIdentity } from "@/lib/evaluation-framework/identity";
import {
  recordAiDebugPayloadEvent,
  toAiDebugError,
} from "@/lib/ai-debug-payloads";
import type {
  EvaluationPlanConfig,
  EvaluationPlanInput,
  EvaluationPlanOpenAiResult,
} from "@/lib/evaluation-framework/types";

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";

export async function requestEvaluationPlanDraft(
  input: EvaluationPlanInput,
  config: EvaluationPlanConfig
): Promise<EvaluationPlanOpenAiResult> {
  if (!config.apiKey) {
    return {
      ok: false,
      errorMessage:
        "OpenAI API key is not configured. Set OPENAI_API_KEY server-side.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  const requestMessages = buildEvaluationPlanPrompt(input);
  const requestPayload = {
    model: config.model,
    store: false,
    input: requestMessages,
    reasoning: {
      effort: config.reasoningEffort,
    },
    tools: [],
    text: {
      format: {
        type: "json_schema",
        name: "neda_ai_evaluation_plan",
        schema: AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA,
        strict: true,
      },
    },
  };
  const debugBase = {
    stage: "evaluation_plan" as const,
    provider: "openai" as const,
    model: config.model,
    jobAnalysisId: input.approvedJobAnalysisId,
    requestPayload,
    requestMessages,
    metadata: {
      roleTitle: input.role.title,
      roleFamily: input.role.roleFamily,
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
    if (!response.ok) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payloadResult.payload,
        completedAt: new Date().toISOString(),
        error: {
          message: `OpenAI evaluation plan request failed with status ${response.status}.`,
          code: String(response.status),
          details: payloadResult.payload,
        },
      });
      return {
        ok: false,
        errorMessage: `OpenAI evaluation plan request failed with status ${response.status}.`,
        rawOutput: payloadResult.payload,
        tokenUsage: extractTokenUsage(payloadResult.payload),
      };
    }
    if (payloadResult.error) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payloadResult.payload,
        completedAt: new Date().toISOString(),
        error: toAiDebugError(payloadResult.error, payloadResult.payload),
      });
      return {
        ok: false,
        errorMessage: "OpenAI evaluation plan response was not valid JSON.",
        rawOutput: payloadResult.payload,
      };
    }
    const text = extractResponseText(payloadResult.payload);
    if (!text) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payloadResult.payload,
        completedAt: new Date().toISOString(),
        error: {
          message: "OpenAI evaluation plan response did not include output text.",
          code: "OPENAI_OUTPUT_MISSING",
        },
      });
      return {
        ok: false,
        errorMessage: "OpenAI evaluation plan response did not include output text.",
        rawOutput: payloadResult.payload,
        tokenUsage: extractTokenUsage(payloadResult.payload),
      };
    }
    const parsed = JSON.parse(stripJsonMarkdownFence(text));
    const canonicalPlan = applyCanonicalEvaluationPlanIdentity(
      parsed,
      input,
      config.model
    );
    recordAiDebugPayloadEvent({
      ...debugBase,
      status: "success",
      responseRaw: payloadResult.payload,
      responseParsed: parsed,
      normalizedOutput: canonicalPlan,
      completedAt: new Date().toISOString(),
    });
    return {
      ok: true,
      plan: canonicalPlan,
      rawOutput: parsed,
      tokenUsage: extractTokenUsage(payloadResult.payload),
    };
  } catch (error) {
    recordAiDebugPayloadEvent({
      ...debugBase,
      status: "failed",
      completedAt: new Date().toISOString(),
      error: toAiDebugError(error),
    });
    return {
      ok: false,
      errorMessage:
        error instanceof Error
          ? `OpenAI evaluation plan request failed: ${error.message}`
          : "OpenAI evaluation plan request failed.",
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

function stripJsonMarkdownFence(value: string) {
  const trimmed = value.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function extractTokenUsage(payload: unknown): Record<string, unknown> | undefined {
  if (!isRecord(payload) || !isRecord(payload.usage)) return undefined;
  return payload.usage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
