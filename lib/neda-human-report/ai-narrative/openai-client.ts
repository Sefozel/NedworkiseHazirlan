import { buildAiNarrativePrompt } from "@/lib/neda-human-report/ai-narrative/prompt";
import { AI_NARRATIVE_OUTPUT_SCHEMA } from "@/lib/neda-human-report/ai-narrative/schema";
import type {
  AiNarrativeInput,
  AiNarrativeResult,
} from "@/lib/neda-human-report/ai-narrative/types";
import { validateAiNarrativeOutput } from "@/lib/neda-human-report/ai-narrative/validator";
import { getNedaOpenAiLanePolicy } from "@/lib/openai-model-policy";

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";
const DEFAULT_TIMEOUT_MS = 15000;

export async function generateAiNarrativeWithOpenAI(
  input: AiNarrativeInput,
  env: Partial<NodeJS.ProcessEnv> = process.env
): Promise<AiNarrativeResult> {
  const apiKey = env.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      status: "skipped_missing_api_key",
      provider: "openai",
      fallbackReason: "OPENAI_API_KEY is not configured.",
    };
  }

  const model = getNedaOpenAiLanePolicy("HUMAN_NARRATIVE").model;
  const timeoutMs = Number(env.NEDA_HUMAN_REPORT_AI_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: buildAiNarrativePrompt(input),
        text: {
          format: {
            type: "json_schema",
            name: "neda_human_report_ai_narrative",
            schema: AI_NARRATIVE_OUTPUT_SCHEMA,
            strict: true,
          },
        },
      }),
    });

    if (!response.ok) {
      return {
        status: "fallback_provider_error",
        provider: "openai",
        fallbackReason: `OpenAI narrative request failed with status ${response.status}.`,
        model,
      };
    }

    const payload = await response.json();
    const text = extractResponseText(payload);
    if (!text) {
      return {
        status: "fallback_parse_error",
        provider: "openai",
        fallbackReason: "OpenAI narrative response did not include parseable text.",
        model,
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return {
        status: "fallback_parse_error",
        provider: "openai",
        fallbackReason: "OpenAI narrative response was not valid JSON.",
        model,
      };
    }

    const validation = validateAiNarrativeOutput(parsed, input);
    if (!validation.valid || !validation.sanitizedOutput) {
      return {
        status: "fallback_validation_failed",
        provider: "openai",
        fallbackReason: "OpenAI narrative output failed validation.",
        validationWarnings: validation.warnings,
        model,
      };
    }

    return {
      status: "success",
      provider: "openai",
      output: validation.sanitizedOutput,
      model,
      generatedAt: new Date().toISOString(),
    };
  } catch {
    return {
      status: "fallback_provider_error",
      provider: "openai",
      fallbackReason: "OpenAI narrative provider request failed safely.",
      model,
    };
  } finally {
    clearTimeout(timeout);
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
      if (typeof contentItem.output_text === "string") return contentItem.output_text;
    }
  }

  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
