import { buildEvaluationPlanPrompt } from "@/lib/evaluation-framework/prompt";
import { AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA } from "@/lib/evaluation-framework/schema";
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

  try {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        store: false,
        input: buildEvaluationPlanPrompt(input),
        tools: [],
        text: {
          format: {
            type: "json_schema",
            name: "neda_ai_evaluation_plan",
            schema: AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA,
            strict: true,
          },
        },
      }),
    });

    const payloadResult = await safeReadJsonResponse(response);
    if (!response.ok) {
      return {
        ok: false,
        errorMessage: `OpenAI evaluation plan request failed with status ${response.status}.`,
        rawOutput: payloadResult.payload,
        tokenUsage: extractTokenUsage(payloadResult.payload),
      };
    }
    if (payloadResult.error) {
      return {
        ok: false,
        errorMessage: "OpenAI evaluation plan response was not valid JSON.",
        rawOutput: payloadResult.payload,
      };
    }
    const text = extractResponseText(payloadResult.payload);
    if (!text) {
      return {
        ok: false,
        errorMessage: "OpenAI evaluation plan response did not include output text.",
        rawOutput: payloadResult.payload,
        tokenUsage: extractTokenUsage(payloadResult.payload),
      };
    }
    const parsed = JSON.parse(stripJsonMarkdownFence(text));
    return {
      ok: true,
      plan: parsed,
      rawOutput: parsed,
      tokenUsage: extractTokenUsage(payloadResult.payload),
    };
  } catch (error) {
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
