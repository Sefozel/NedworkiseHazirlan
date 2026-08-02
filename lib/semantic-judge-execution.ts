import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  SEMANTIC_JUDGE_EXECUTION_VERSION,
  SEMANTIC_JUDGE_OPERATIONAL_STATUSES,
  SEMANTIC_JUDGE_PROVIDER_ADAPTER_VERSION,
  SemanticJudgeReportValidationError,
  SemanticJudgeStructuredOutputError,
  deepFreezeSemanticJudgeValue,
  hashSemanticJudgeValue,
  validateAssessmentDesignJudgeReport,
  validateCandidateIntegrityJudgeReport,
  type AssessmentDesignJudgeInput,
  type CandidateIntegrityJudgeInput,
  type SemanticJudgeEvaluationEnvelope,
  type SemanticJudgeLane,
  type SemanticJudgeOperationalStatus,
  type SemanticJudgeReport,
} from "@/lib/semantic-judge-contracts";
import {
  buildSemanticJudgeRequestPayload,
  semanticJudgeOutputVersion,
  semanticJudgePromptVersion,
  type SemanticJudgeRequestPayload,
} from "@/lib/semantic-judge-prompts";
import {
  getNedaOpenAiLanePolicy,
  resolveManualJudgeCalibrationModel,
  semanticJudgePolicyLane,
} from "@/lib/openai-model-policy";

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";

export type SemanticJudgeProviderAttemptResult = Readonly<{
  status: Exclude<
    SemanticJudgeOperationalStatus,
    | "INVALID_EVIDENCE_REFERENCE"
    | "INPUT_TOO_LARGE"
    | "UNSUPPORTED_MODEL_CAPABILITY"
    | "CONFIGURATION_ERROR"
  >;
  output?: unknown;
  rawResponse?: unknown;
  providerRequestId?: string;
  usage?: Readonly<Record<string, unknown>>;
  retryable: boolean;
}>;

export type SemanticJudgeProviderAdapter = Readonly<{
  version: typeof SEMANTIC_JUDGE_PROVIDER_ADAPTER_VERSION;
  execute(input: {
    lane: SemanticJudgeLane;
    request: SemanticJudgeRequestPayload;
    apiKey: string;
    timeoutMs: number;
    attemptOrdinal: number;
  }): Promise<SemanticJudgeProviderAttemptResult>;
}>;

export type SemanticJudgeExecutionConfig = Readonly<{
  provider: "openai";
  model: string;
  modelSelection?: "production" | "manual_calibration";
  apiKey?: string;
  timeoutMs: number;
  maxInputBytes: number;
  maxAttempts: 1 | 2;
  supportsStrictStructuredOutput: boolean;
  providerAdapter?: SemanticJudgeProviderAdapter;
  now?: () => number;
  createId?: () => string;
}>;

const jsonSafeValueSchema = z.custom(
  (value) => isJsonSafeValue(value),
  "Expected a JSON-safe value."
);
const usageSchema = z.record(z.string(), jsonSafeValueSchema);
const generatorIdentitySchema = z
  .object({
    provider: z.string().trim().min(1),
    model: z.string().trim().min(1),
  })
  .strict();

export const semanticJudgeExecutionRecordSchema = z
  .object({
    executionVersion: z.literal(SEMANTIC_JUDGE_EXECUTION_VERSION),
    runId: z.string().trim().min(1),
    attemptId: z.string().trim().min(1),
    attemptOrdinal: z.number().int().positive(),
    attemptIdentityHash: z.string().regex(/^[a-f0-9]{64}$/),
    lane: z.enum(["assessment_design", "candidate_integrity"]),
    candidateExposureBundleVersion: z.string().trim().min(1),
    candidateExposureContentHash: z.string().regex(/^[a-f0-9]{64}$/),
    trustedContextHash: z.string().regex(/^[a-f0-9]{64}$/),
    judgeInputHash: z.string().regex(/^[a-f0-9]{64}$/),
    inputSchemaVersion: z.string().trim().min(1),
    promptVersion: z.string().trim().min(1),
    outputSchemaVersion: z.string().trim().min(1),
    providerAdapterVersion: z.literal(
      SEMANTIC_JUDGE_PROVIDER_ADAPTER_VERSION
    ),
    provider: z.literal("openai"),
    model: z.string().trim().min(1),
    configuredReasoning: z.literal("high"),
    configuredTemperature: z.null(),
    inputByteLength: z.number().int().nonnegative(),
    maxInputBytes: z.number().int().positive(),
    startedAt: z.string().datetime(),
    finishedAt: z.string().datetime(),
    durationMs: z.number().int().nonnegative(),
    operationalStatus: z.enum(SEMANTIC_JUDGE_OPERATIONAL_STATUSES),
    providerRequestId: z.string().trim().min(1).nullable(),
    usage: usageSchema.nullable(),
    rawResponseHash: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
    parsedReportHash: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
    judgeExecutionIdentityHash: z.string().regex(/^[a-f0-9]{64}$/),
    generatorIdentity: generatorIdentitySchema.nullable(),
    sameExactModelAsGenerator: z.boolean().nullable(),
  })
  .strict()
  .superRefine((record, context) => {
    const expectedExecutionIdentityHash = hashSemanticJudgeValue({
      executionVersion: record.executionVersion,
      lane: record.lane,
      candidateExposureBundleVersion:
        record.candidateExposureBundleVersion,
      candidateExposureContentHash:
        record.candidateExposureContentHash,
      trustedContextHash: record.trustedContextHash,
      judgeInputHash: record.judgeInputHash,
      inputSchemaVersion: record.inputSchemaVersion,
      promptVersion: record.promptVersion,
      outputSchemaVersion: record.outputSchemaVersion,
      providerAdapterVersion: record.providerAdapterVersion,
      provider: record.provider,
      model: record.model,
      configuredReasoning: record.configuredReasoning,
      configuredTemperature: record.configuredTemperature,
      maxInputBytes: record.maxInputBytes,
    });
    if (
      record.judgeExecutionIdentityHash !== expectedExecutionIdentityHash
    ) {
      context.addIssue({
        code: "custom",
        path: ["judgeExecutionIdentityHash"],
        message: "Judge execution identity hash is inconsistent.",
      });
    }
    const expectedAttemptIdentityHash = hashSemanticJudgeValue({
      judgeExecutionIdentityHash: record.judgeExecutionIdentityHash,
      attemptOrdinal: record.attemptOrdinal,
    });
    if (record.attemptIdentityHash !== expectedAttemptIdentityHash) {
      context.addIssue({
        code: "custom",
        path: ["attemptIdentityHash"],
        message: "Judge attempt identity hash is inconsistent.",
      });
    }
  });

export type SemanticJudgeExecutionRecord = z.infer<
  typeof semanticJudgeExecutionRecordSchema
>;

export type SemanticJudgeExecutionResult = Readonly<{
  lane: SemanticJudgeLane;
  operationalStatus: SemanticJudgeOperationalStatus;
  report?: SemanticJudgeReport;
  judgeExecutionIdentityHash: string;
  attempts: readonly SemanticJudgeExecutionRecord[];
}>;

export type IndependentSemanticJudgeRunSummary = Readonly<{
  design: SemanticJudgeExecutionResult;
  integrity: SemanticJudgeExecutionResult;
  designModel: string;
  integrityModel: string;
  generatorIdentity: Readonly<{ provider: string; model: string }> | null;
  designSameExactModelAsGenerator: boolean | null;
  integritySameExactModelAsGenerator: boolean | null;
  sameExactModelAsOtherJudge: boolean;
  consensus: null;
}>;

export async function executeSemanticJudge(
  input: SemanticJudgeEvaluationEnvelope,
  requestedConfig: SemanticJudgeExecutionConfig,
  generatorIdentity: Readonly<{ provider: string; model: string }> | null = null
): Promise<SemanticJudgeExecutionResult> {
  const config = resolveSemanticJudgeExecutionConfig(
    input.lane,
    requestedConfig
  );
  const executionIdentityHash = buildJudgeExecutionIdentityHash(input, config);
  const preflight = validateConfig(input, config);
  if (preflight) {
    return resultWithLocalFailure(
      input,
      config,
      generatorIdentity,
      executionIdentityHash,
      preflight
    );
  }
  if (input.inputByteLength > config.maxInputBytes) {
    return resultWithLocalFailure(
      input,
      config,
      generatorIdentity,
      executionIdentityHash,
      "INPUT_TOO_LARGE"
    );
  }
  const request = buildSemanticJudgeRequestPayload(
    input,
    config.model,
    getNedaOpenAiLanePolicy(semanticJudgePolicyLane(input.lane))
      .reasoningEffort
  );
  const providerAdapter = config.providerAdapter ?? openAiSemanticJudgeAdapter;
  const runId = createId(config);
  const attempts: SemanticJudgeExecutionRecord[] = [];
  let finalReport: SemanticJudgeReport | undefined;
  let finalStatus: SemanticJudgeOperationalStatus = "PROVIDER_ERROR";

  for (
    let attemptOrdinal = 1;
    attemptOrdinal <= config.maxAttempts;
    attemptOrdinal += 1
  ) {
    const startedAtMs = now(config);
    let providerResult: SemanticJudgeProviderAttemptResult;
    try {
      providerResult = await providerAdapter.execute({
        lane: input.lane,
        request,
        apiKey: config.apiKey!,
        timeoutMs: config.timeoutMs,
        attemptOrdinal,
      });
    } catch {
      providerResult = {
        status: "PROVIDER_ERROR",
        retryable: true,
      };
    }
    let status: SemanticJudgeOperationalStatus = providerResult.status;
    let parsedReport: SemanticJudgeReport | undefined;
    if (providerResult.status === "SUCCEEDED") {
      try {
        parsedReport =
          input.lane === "assessment_design"
            ? validateAssessmentDesignJudgeReport(
                providerResult.output,
                input as AssessmentDesignJudgeInput
              )
            : validateCandidateIntegrityJudgeReport(
                providerResult.output,
                input as CandidateIntegrityJudgeInput
              );
        status = "SUCCEEDED";
      } catch (error) {
        status =
          error instanceof SemanticJudgeReportValidationError
            ? "INVALID_EVIDENCE_REFERENCE"
            : error instanceof SemanticJudgeStructuredOutputError
              ? "INVALID_STRUCTURED_OUTPUT"
              : "INVALID_STRUCTURED_OUTPUT";
      }
    }
    const finishedAtMs = now(config);
    attempts.push(
      buildExecutionRecord({
        input,
        config,
        generatorIdentity,
        executionIdentityHash,
        runId,
        attemptOrdinal,
        startedAtMs,
        finishedAtMs,
        status,
        providerResult,
        parsedReport,
      })
    );
    finalStatus = status;
    finalReport = parsedReport;
    const retryable =
      providerResult.retryable &&
      status !== "INVALID_EVIDENCE_REFERENCE";
    if (
      status === "SUCCEEDED" ||
      !retryable ||
      attemptOrdinal >= config.maxAttempts
    ) {
      break;
    }
  }

  return deepFreezeSemanticJudgeValue({
    lane: input.lane,
    operationalStatus: finalStatus,
    ...(finalStatus === "SUCCEEDED" && finalReport
      ? { report: finalReport }
      : {}),
    judgeExecutionIdentityHash: executionIdentityHash,
    attempts,
  });
}

export async function executeIndependentSemanticJudges(input: {
  designInput: AssessmentDesignJudgeInput;
  integrityInput: CandidateIntegrityJudgeInput;
  designConfig: SemanticJudgeExecutionConfig;
  integrityConfig: SemanticJudgeExecutionConfig;
  generatorIdentity?: Readonly<{ provider: string; model: string }> | null;
}): Promise<IndependentSemanticJudgeRunSummary> {
  const generatorIdentity = input.generatorIdentity ?? null;
  const designConfig = resolveSemanticJudgeExecutionConfig(
    "assessment_design",
    input.designConfig
  );
  const integrityConfig = resolveSemanticJudgeExecutionConfig(
    "candidate_integrity",
    input.integrityConfig
  );
  const [design, integrity] = await Promise.all([
    executeSemanticJudge(
      input.designInput,
      designConfig,
      generatorIdentity
    ),
    executeSemanticJudge(
      input.integrityInput,
      integrityConfig,
      generatorIdentity
    ),
  ]);
  return deepFreezeSemanticJudgeValue({
    design,
    integrity,
    designModel: designConfig.model,
    integrityModel: integrityConfig.model,
    generatorIdentity,
    designSameExactModelAsGenerator: exactModelEquality(
      designConfig,
      generatorIdentity
    ),
    integritySameExactModelAsGenerator: exactModelEquality(
      integrityConfig,
      generatorIdentity
    ),
    sameExactModelAsOtherJudge:
      designConfig.provider === integrityConfig.provider &&
      designConfig.model === integrityConfig.model,
    consensus: null,
  });
}

export function buildJudgeExecutionIdentityHash(
  input: SemanticJudgeEvaluationEnvelope,
  config: SemanticJudgeExecutionConfig
) {
  return hashSemanticJudgeValue(
    buildJudgeExecutionIdentitySource(input, config)
  );
}

export function buildJudgeExecutionIdentitySource(
  input: SemanticJudgeEvaluationEnvelope,
  config: SemanticJudgeExecutionConfig
) {
  return deepFreezeSemanticJudgeValue({
    executionVersion: SEMANTIC_JUDGE_EXECUTION_VERSION,
    lane: input.lane,
    candidateExposureBundleVersion:
      input.candidateExposureBundle.version,
    candidateExposureContentHash:
      input.candidateExposureBundle.candidateExposureContentHash,
    trustedContextHash: input.trustedContextHash,
    judgeInputHash: input.judgeInputHash,
    inputSchemaVersion: input.inputSchemaVersion,
    promptVersion: semanticJudgePromptVersion(input.lane),
    outputSchemaVersion: semanticJudgeOutputVersion(input.lane),
    providerAdapterVersion: SEMANTIC_JUDGE_PROVIDER_ADAPTER_VERSION,
    provider: config.provider,
    model: config.model,
    configuredReasoning: getNedaOpenAiLanePolicy(
      semanticJudgePolicyLane(input.lane)
    ).reasoningEffort,
    configuredTemperature: null,
    maxInputBytes: config.maxInputBytes,
  });
}

export const openAiSemanticJudgeAdapter: SemanticJudgeProviderAdapter =
  Object.freeze({
    version: SEMANTIC_JUDGE_PROVIDER_ADAPTER_VERSION,
    async execute({ request, apiKey, timeoutMs }) {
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
          body: JSON.stringify(request),
        });
        const payload = await safeReadJson(response);
        const providerRequestId =
          response.headers.get("x-request-id") ??
          cleanString(asRecord(payload)?.id);
        const usage = asRecord(asRecord(payload)?.usage) ?? undefined;
        if (!response.ok) {
          return {
            status:
              response.status === 429
                ? "RATE_LIMITED"
                : "PROVIDER_ERROR",
            rawResponse: payload,
            providerRequestId,
            usage,
            retryable:
              response.status === 429 ||
              response.status >= 500,
          };
        }
        const refusal = extractRefusal(payload);
        if (refusal) {
          return {
            status: "REFUSED",
            rawResponse: payload,
            providerRequestId,
            usage,
            retryable: false,
          };
        }
        if (isTruncated(payload)) {
          return {
            status: "INVALID_STRUCTURED_OUTPUT",
            rawResponse: payload,
            providerRequestId,
            usage,
            retryable: true,
          };
        }
        const text = extractResponseText(payload);
        if (!text) {
          return {
            status: "INVALID_STRUCTURED_OUTPUT",
            rawResponse: payload,
            providerRequestId,
            usage,
            retryable: false,
          };
        }
        let output: unknown;
        try {
          output = JSON.parse(text);
        } catch {
          return {
            status: "INVALID_STRUCTURED_OUTPUT",
            rawResponse: payload,
            providerRequestId,
            usage,
            retryable: false,
          };
        }
        return {
          status: "SUCCEEDED",
          output,
          rawResponse: payload,
          providerRequestId,
          usage,
          retryable: false,
        };
      } catch (error) {
        return {
          status:
            error instanceof Error && error.name === "AbortError"
              ? "TIMEOUT"
              : "PROVIDER_ERROR",
          retryable: true,
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  });

function validateConfig(
  input: SemanticJudgeEvaluationEnvelope,
  config: SemanticJudgeExecutionConfig
): SemanticJudgeOperationalStatus | null {
  if (
    config.provider !== "openai" ||
    !config.model.trim() ||
    !config.apiKey?.trim() ||
    !Number.isInteger(config.timeoutMs) ||
    config.timeoutMs <= 0 ||
    !Number.isInteger(config.maxInputBytes) ||
    config.maxInputBytes <= 0 ||
    ![1, 2].includes(config.maxAttempts)
  ) {
    return "CONFIGURATION_ERROR";
  }
  if (
    !config.supportsStrictStructuredOutput ||
    input.candidateExposureBundle.version === ""
  ) {
    return "UNSUPPORTED_MODEL_CAPABILITY";
  }
  return null;
}

function resultWithLocalFailure(
  input: SemanticJudgeEvaluationEnvelope,
  config: SemanticJudgeExecutionConfig,
  generatorIdentity: Readonly<{ provider: string; model: string }> | null,
  executionIdentityHash: string,
  status: SemanticJudgeOperationalStatus
): SemanticJudgeExecutionResult {
  const at = now(config);
  const runId = createId(config);
  const providerResult: SemanticJudgeProviderAttemptResult = {
    status:
      status === "INPUT_TOO_LARGE" ||
      status === "UNSUPPORTED_MODEL_CAPABILITY" ||
      status === "CONFIGURATION_ERROR"
        ? "PROVIDER_ERROR"
        : status as SemanticJudgeProviderAttemptResult["status"],
    retryable: false,
  };
  const record = buildExecutionRecord({
    input,
    config,
    generatorIdentity,
    executionIdentityHash,
    runId,
    attemptOrdinal: 1,
    startedAtMs: at,
    finishedAtMs: at,
    status,
    providerResult,
  });
  return deepFreezeSemanticJudgeValue({
    lane: input.lane,
    operationalStatus: status,
    judgeExecutionIdentityHash: executionIdentityHash,
    attempts: [record],
  });
}

function buildExecutionRecord(input: {
  input: SemanticJudgeEvaluationEnvelope;
  config: SemanticJudgeExecutionConfig;
  generatorIdentity: Readonly<{ provider: string; model: string }> | null;
  executionIdentityHash: string;
  runId: string;
  attemptOrdinal: number;
  startedAtMs: number;
  finishedAtMs: number;
  status: SemanticJudgeOperationalStatus;
  providerResult: SemanticJudgeProviderAttemptResult;
  parsedReport?: SemanticJudgeReport;
}) {
  const attemptIdentityHash = hashSemanticJudgeValue({
    judgeExecutionIdentityHash: input.executionIdentityHash,
    attemptOrdinal: input.attemptOrdinal,
  });
  const record = {
    executionVersion: SEMANTIC_JUDGE_EXECUTION_VERSION,
    runId: input.runId,
    attemptId: createId(input.config),
    attemptOrdinal: input.attemptOrdinal,
    attemptIdentityHash,
    lane: input.input.lane,
    candidateExposureBundleVersion:
      input.input.candidateExposureBundle.version,
    candidateExposureContentHash:
      input.input.candidateExposureBundle.candidateExposureContentHash,
    trustedContextHash: input.input.trustedContextHash,
    judgeInputHash: input.input.judgeInputHash,
    inputSchemaVersion: input.input.inputSchemaVersion,
    promptVersion: semanticJudgePromptVersion(input.input.lane),
    outputSchemaVersion: semanticJudgeOutputVersion(input.input.lane),
    providerAdapterVersion: SEMANTIC_JUDGE_PROVIDER_ADAPTER_VERSION,
    provider: input.config.provider,
    model: input.config.model,
    configuredReasoning: getNedaOpenAiLanePolicy(
      semanticJudgePolicyLane(input.input.lane)
    ).reasoningEffort,
    configuredTemperature: null,
    inputByteLength: input.input.inputByteLength,
    maxInputBytes: input.config.maxInputBytes,
    startedAt: new Date(input.startedAtMs).toISOString(),
    finishedAt: new Date(input.finishedAtMs).toISOString(),
    durationMs: Math.max(0, input.finishedAtMs - input.startedAtMs),
    operationalStatus: input.status,
    providerRequestId: input.providerResult.providerRequestId ?? null,
    usage: input.providerResult.usage ?? null,
    rawResponseHash:
      input.providerResult.rawResponse === undefined
        ? null
        : hashSemanticJudgeValue(input.providerResult.rawResponse),
    parsedReportHash: input.parsedReport
      ? hashSemanticJudgeValue(input.parsedReport)
      : null,
    judgeExecutionIdentityHash: input.executionIdentityHash,
    generatorIdentity: input.generatorIdentity,
    sameExactModelAsGenerator: exactModelEquality(
      input.config,
      input.generatorIdentity
    ),
  };
  return deepFreezeSemanticJudgeValue(
    semanticJudgeExecutionRecordSchema.parse(record)
  );
}

function exactModelEquality(
  config: Pick<SemanticJudgeExecutionConfig, "provider" | "model">,
  generatorIdentity: Readonly<{ provider: string; model: string }> | null
) {
  return generatorIdentity
    ? config.provider === generatorIdentity.provider &&
        config.model === generatorIdentity.model
    : null;
}

export function resolveSemanticJudgeExecutionConfig(
  lane: SemanticJudgeLane,
  config: SemanticJudgeExecutionConfig
): SemanticJudgeExecutionConfig {
  if (config.modelSelection === "manual_calibration") {
    return deepFreezeSemanticJudgeValue({
      ...config,
      model: resolveManualJudgeCalibrationModel(config.model),
    });
  }
  if (config.providerAdapter) {
    return config;
  }
  return deepFreezeSemanticJudgeValue({
    ...config,
    model: getNedaOpenAiLanePolicy(semanticJudgePolicyLane(lane)).model,
    modelSelection: "production" as const,
  });
}

function createId(config: SemanticJudgeExecutionConfig) {
  return config.createId?.() ?? randomUUID();
}

function now(config: SemanticJudgeExecutionConfig) {
  return config.now?.() ?? Date.now();
}

async function safeReadJson(response: Response) {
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

function isTruncated(payload: unknown) {
  const record = asRecord(payload);
  const details = asRecord(record?.incomplete_details);
  return (
    record?.status === "incomplete" ||
    details?.reason === "max_output_tokens"
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function cleanString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function isJsonSafeValue(value: unknown): boolean {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJsonSafeValue);
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return Object.values(value as Record<string, unknown>).every(
    isJsonSafeValue
  );
}
