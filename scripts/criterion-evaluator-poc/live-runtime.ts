import {
  CRITERION_EVALUATOR_MAX_OUTPUT_TOKENS,
  CRITERION_EVALUATOR_MODEL,
  CRITERION_EVALUATOR_REASONING_EFFORT,
  CRITERION_EVALUATOR_RESPONSES_URL,
  hashCanonical,
  type CriterionProvider,
  type CriterionProviderResult,
} from "./contract";

export const CRITERION_EVALUATOR_DEFAULT_MAX_INPUT_BYTES = 100_000 as const;

export type ExactLiveGuardSnapshot<TKey extends string> = {
  openAiResponsesRequests: number;
  otherExternalRequests: 0;
  blockedBeforeFetch: number;
  storeFalseRequests: number;
  streamFalseRequests: number;
  retryRequests: 0;
  aggregateInputBytes: number;
  perCall: Record<TKey, number>;
  perCallInputBytes: Record<TKey, number>;
};

export class CriterionEvaluatorLiveGuardError extends Error {
  constructor(
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "CriterionEvaluatorLiveGuardError";
  }
}

export type ExactCriterionEvaluatorLiveGuardOptions<TKey extends string> = {
  nativeFetch: typeof fetch;
  callPlan: readonly TKey[];
  authorizedBodyHashes: Readonly<Record<TKey, string>>;
  absoluteRequestBudget: number;
  maximumRequestBudget: number;
  maxInputBytes?: number;
  maxAggregateInputBytes?: number;
  requestBudgetLabel?: string;
};

export function createExactCriterionEvaluatorLiveRequestGuard<
  TKey extends string,
>(
  options: ExactCriterionEvaluatorLiveGuardOptions<TKey>
) {
  const callPlan = [...options.callPlan];
  const absoluteRequestBudget = options.absoluteRequestBudget;
  const maximumRequestBudget = options.maximumRequestBudget;
  const maxInputBytes =
    options.maxInputBytes ?? CRITERION_EVALUATOR_DEFAULT_MAX_INPUT_BYTES;
  const maxAggregateInputBytes =
    options.maxAggregateInputBytes ?? maxInputBytes * absoluteRequestBudget;
  const requestBudgetLabel =
    options.requestBudgetLabel ?? `${maximumRequestBudget}-call live request`;

  if (
    !Number.isInteger(maximumRequestBudget) ||
    maximumRequestBudget < 1 ||
    maximumRequestBudget > callPlan.length
  ) {
    throw new CriterionEvaluatorLiveGuardError(
      "INVALID_MAXIMUM_REQUEST_BUDGET",
      "Maximum request budget must be a positive integer within the call plan."
    );
  }
  if (
    !Number.isInteger(absoluteRequestBudget) ||
    absoluteRequestBudget < 1 ||
    absoluteRequestBudget > maximumRequestBudget
  ) {
    throw new CriterionEvaluatorLiveGuardError(
      "INVALID_REQUEST_BUDGET",
      `Live request budget must be between one and ${maximumRequestBudget}.`
    );
  }
  if (!Number.isInteger(maxInputBytes) || maxInputBytes < 1) {
    throw new CriterionEvaluatorLiveGuardError(
      "INVALID_INPUT_BUDGET",
      "Per-request input byte budget must be a positive integer."
    );
  }
  if (
    !Number.isInteger(maxAggregateInputBytes) ||
    maxAggregateInputBytes < maxInputBytes ||
    maxAggregateInputBytes > maxInputBytes * maximumRequestBudget
  ) {
    throw new CriterionEvaluatorLiveGuardError(
      "INVALID_AGGREGATE_INPUT_BUDGET",
      "Aggregate input byte budget must cover one request without exceeding the hard plan ceiling."
    );
  }
  if (new Set(callPlan).size !== callPlan.length) {
    throw new CriterionEvaluatorLiveGuardError(
      "DUPLICATE_CALL_PLAN_KEY",
      "Every live call-plan key must be unique."
    );
  }

  const hashToCallKey = new Map<string, TKey>();
  for (const callKey of callPlan) {
    const bodyHash = options.authorizedBodyHashes[callKey];
    if (!/^[a-f0-9]{64}$/.test(bodyHash ?? "")) {
      throw new CriterionEvaluatorLiveGuardError(
        "AUTHORIZED_REQUEST_HASH_INVALID",
        "Every live call must have an exact SHA-256 request-body hash."
      );
    }
    if (hashToCallKey.has(bodyHash)) {
      throw new CriterionEvaluatorLiveGuardError(
        "DUPLICATE_AUTHORIZED_REQUEST_BODY",
        "Every authorized live request body must be unique."
      );
    }
    hashToCallKey.set(bodyHash, callKey);
  }

  let activeCall: TKey | null = null;
  let total = 0;
  let aggregateInputBytes = 0;
  let blockedBeforeFetch = 0;
  let storeFalseRequests = 0;
  let streamFalseRequests = 0;
  const perCall = Object.fromEntries(
    callPlan.map((call) => [call, 0])
  ) as Record<TKey, number>;
  const perCallInputBytes = Object.fromEntries(
    callPlan.map((call) => [call, 0])
  ) as Record<TKey, number>;

  const block = (code: string, message: string): never => {
    blockedBeforeFetch += 1;
    throw new CriterionEvaluatorLiveGuardError(code, message);
  };

  const guardedFetch: typeof fetch = async (input, init) => {
    if (!activeCall) {
      return block(
        "NO_ACTIVE_AUTHORIZED_CALL",
        "Fetch was attempted outside an exact authorized call."
      );
    }
    if (total >= absoluteRequestBudget) {
      return block(
        "GLOBAL_REQUEST_BUDGET_EXCEEDED",
        `${requestBudgetLabel} budget was exhausted before fetch.`
      );
    }
    if (perCall[activeCall] >= 1) {
      return block(
        "CALL_RETRY_FORBIDDEN",
        "Each exact fixture/section call may make one request only."
      );
    }

    const rawUrl =
      typeof input === "string" || input instanceof URL
        ? input.toString()
        : input.url;
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      return block("INVALID_URL", "Provider request URL was invalid.");
    }
    if (url.href !== CRITERION_EVALUATOR_RESPONSES_URL) {
      return block(
        "ENDPOINT_NOT_ALLOWED",
        "Only the exact OpenAI Responses endpoint is allowed."
      );
    }
    if ((init?.method ?? "GET").toUpperCase() !== "POST") {
      return block("METHOD_NOT_ALLOWED", "Only POST is allowed.");
    }
    if (typeof init?.body !== "string") {
      return block(
        "INVALID_REQUEST_BODY",
        "Provider request body must be serialized JSON."
      );
    }
    const inputBytes = Buffer.byteLength(init.body, "utf8");
    if (inputBytes > maxInputBytes) {
      return block(
        "INPUT_BUDGET_EXCEEDED",
        "Serialized request exceeded the fixed POC input byte budget."
      );
    }
    if (aggregateInputBytes + inputBytes > maxAggregateInputBytes) {
      return block(
        "AGGREGATE_INPUT_BUDGET_EXCEEDED",
        "Serialized requests exceeded the fixed aggregate input byte budget."
      );
    }

    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(init.body);
      if (!isRecord(parsed)) throw new Error("not_object");
      body = parsed;
    } catch {
      return block(
        "INVALID_REQUEST_BODY",
        "Provider request body was not a JSON object."
      );
    }
    const reasoning = asRecord(body.reasoning);
    const outputText = asRecord(body.text);
    const outputFormat = asRecord(outputText?.format);
    if (body.model !== CRITERION_EVALUATOR_MODEL) {
      return block("MODEL_MISMATCH", "Exact Terra routing is mandatory.");
    }
    if (reasoning?.effort !== CRITERION_EVALUATOR_REASONING_EFFORT) {
      return block("REASONING_MISMATCH", "Exact high reasoning is mandatory.");
    }
    if (body.store !== false) {
      return block("STORE_NOT_FALSE", "store:false is mandatory.");
    }
    if (body.stream !== false) {
      return block("STREAM_NOT_FALSE", "stream:false is mandatory.");
    }
    if (!Array.isArray(body.tools) || body.tools.length !== 0) {
      return block("TOOLS_NOT_EMPTY", "The tool list must be empty.");
    }
    if (body.max_output_tokens !== CRITERION_EVALUATOR_MAX_OUTPUT_TOKENS) {
      return block(
        "OUTPUT_BUDGET_MISMATCH",
        "Output token budget did not match the POC contract."
      );
    }
    if (outputFormat?.type !== "json_schema" || outputFormat.strict !== true) {
      return block(
        "STRICT_OUTPUT_REQUIRED",
        "Strict JSON-schema output is mandatory."
      );
    }
    if (
      "previous_response_id" in body ||
      "temperature" in body ||
      "top_p" in body
    ) {
      return block(
        "FORBIDDEN_REQUEST_OPTION",
        "State continuation and sampling overrides are forbidden."
      );
    }
    if (hashCanonical(body) !== options.authorizedBodyHashes[activeCall]) {
      return block(
        "REQUEST_BODY_NOT_AUTHORIZED",
        "Request body did not match the exact fixture/section projection."
      );
    }

    total += 1;
    aggregateInputBytes += inputBytes;
    perCall[activeCall] += 1;
    perCallInputBytes[activeCall] = inputBytes;
    storeFalseRequests += 1;
    streamFalseRequests += 1;
    return options.nativeFetch(input, { ...init, redirect: "error" });
  };

  return {
    fetch: guardedFetch,
    async runAuthorizedRequest<T>(
      requestBody: unknown,
      operation: () => Promise<T>
    ) {
      const callKey = hashToCallKey.get(hashCanonical(requestBody));
      if (!callKey) {
        throw new CriterionEvaluatorLiveGuardError(
          "REQUEST_BODY_NOT_AUTHORIZED",
          "Request body is outside the exact live call plan."
        );
      }
      if (activeCall) {
        throw new CriterionEvaluatorLiveGuardError(
          "CONCURRENT_CALL_FORBIDDEN",
          "Live criterion calls must run sequentially."
        );
      }
      activeCall = callKey;
      try {
        return await operation();
      } finally {
        activeCall = null;
      }
    },
    snapshot(): ExactLiveGuardSnapshot<TKey> {
      return {
        openAiResponsesRequests: total,
        otherExternalRequests: 0,
        blockedBeforeFetch,
        storeFalseRequests,
        streamFalseRequests,
        retryRequests: 0,
        aggregateInputBytes,
        perCall: { ...perCall },
        perCallInputBytes: { ...perCallInputBytes },
      };
    },
  };
}

export type CriterionEvaluatorLiveRequestGuard = Pick<
  ReturnType<typeof createExactCriterionEvaluatorLiveRequestGuard<string>>,
  "fetch" | "runAuthorizedRequest"
>;

export function createOpenAiCriterionProvider(input: {
  apiKey: string;
  guard: CriterionEvaluatorLiveRequestGuard;
  timeoutMs?: number;
}): CriterionProvider {
  const apiKey = input.apiKey.trim();
  const timeoutMs = input.timeoutMs ?? 120_000;
  if (!apiKey) throw new Error("OPENAI_API_KEY_MISSING");
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) {
    throw new Error("INVALID_PROVIDER_TIMEOUT");
  }

  return {
    async execute(execution): Promise<CriterionProviderResult> {
      const startedAt = Date.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await input.guard.runAuthorizedRequest(
          execution.request.body,
          () =>
            input.guard.fetch(execution.request.endpoint, {
              method: execution.request.method,
              signal: controller.signal,
              headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(execution.request.body),
            })
        );
        const payload = await safeReadJson(response);
        const payloadRecord = asRecord(payload);
        const reportedModel = cleanString(payloadRecord?.model) ?? null;
        const providerRequestId =
          response.headers.get("x-request-id") ?? cleanString(payloadRecord?.id);
        const durationMs = Date.now() - startedAt;
        const usage = asRecord(payloadRecord?.usage) ?? undefined;

        if (!response.ok) {
          return {
            status: "ERROR",
            reportedModel,
            durationMs,
            safeErrorCode: `HTTP_${response.status}`,
            ...(providerRequestId ? { providerRequestId } : {}),
          };
        }
        if (extractRefusal(payload)) {
          return {
            status: "REFUSAL",
            reportedModel,
            durationMs,
            ...(providerRequestId ? { providerRequestId } : {}),
          };
        }
        if (isIncomplete(payload)) {
          return {
            status: "ERROR",
            reportedModel,
            durationMs,
            safeErrorCode: "PROVIDER_INCOMPLETE",
            ...(providerRequestId ? { providerRequestId } : {}),
          };
        }
        if (payloadRecord?.status !== "completed") {
          return {
            status: "ERROR",
            reportedModel,
            durationMs,
            safeErrorCode: "PROVIDER_STATUS_NOT_COMPLETED",
            ...(providerRequestId ? { providerRequestId } : {}),
          };
        }
        const text = extractResponseText(payload);
        let output: unknown = text;
        if (text) {
          try {
            output = JSON.parse(text);
          } catch {
            output = text;
          }
        }
        return {
          status: "OUTPUT",
          output,
          reportedModel,
          durationMs,
          ...(providerRequestId ? { providerRequestId } : {}),
          ...(usage ? { usage } : {}),
        };
      } catch (error) {
        const durationMs = Date.now() - startedAt;
        if (error instanceof Error && error.name === "AbortError") {
          return {
            status: "TIMEOUT",
            reportedModel: null,
            durationMs,
          };
        }
        return {
          status: "ERROR",
          reportedModel: null,
          durationMs,
          safeErrorCode:
            error instanceof CriterionEvaluatorLiveGuardError
              ? error.code
              : "NETWORK_OR_PROVIDER_ERROR",
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

async function safeReadJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function extractResponseText(payload: unknown): string | undefined {
  const record = asRecord(payload);
  if (!record) return undefined;
  if (typeof record.output_text === "string") return record.output_text;
  for (const item of Array.isArray(record.output) ? record.output : []) {
    const itemRecord = asRecord(item);
    for (const content of Array.isArray(itemRecord?.content)
      ? itemRecord.content
      : []) {
      const contentRecord = asRecord(content);
      if (typeof contentRecord?.text === "string") return contentRecord.text;
      if (typeof contentRecord?.output_text === "string") {
        return contentRecord.output_text;
      }
    }
  }
  return undefined;
}

function extractRefusal(payload: unknown): string | undefined {
  const record = asRecord(payload);
  for (const item of Array.isArray(record?.output) ? record.output : []) {
    const itemRecord = asRecord(item);
    for (const content of Array.isArray(itemRecord?.content)
      ? itemRecord.content
      : []) {
      const contentRecord = asRecord(content);
      const refusal = cleanString(contentRecord?.refusal);
      if (refusal || contentRecord?.type === "refusal") {
        return refusal ?? "provider_refusal";
      }
    }
  }
  return undefined;
}

function isIncomplete(payload: unknown): boolean {
  const record = asRecord(payload);
  const details = asRecord(record?.incomplete_details);
  return record?.status === "incomplete" || typeof details?.reason === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

function cleanString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
