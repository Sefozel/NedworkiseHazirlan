import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import {
  type SemanticJudgeExecutionConfig,
} from "../lib/semantic-judge-execution";
import {
  getNedaOpenAiLanePolicy,
  resolveManualJudgeCalibrationModel,
  semanticJudgePolicyLane,
} from "../lib/openai-model-policy";
import {
  buildJudgeReferenceCases,
} from "./judge-reference-cases";
import {
  runSemanticJudgeReferenceShadow,
} from "./semantic-judge-reference-shadow";

const LIVE_AUTHORIZATION_FLAG = "NEDA_ALLOW_LIVE_JUDGE_CALLS";
const DEFAULT_MAX_CALLS = 4;
const HARD_MAX_CALLS = 34;
const DEFAULT_TIMEOUT_MS = 60_000;

async function main() {
  if (process.env[LIVE_AUTHORIZATION_FLAG] !== "1") {
    console.log("LIVE_RUN_NOT_AUTHORIZED — no network call made");
    return;
  }

  const designConfig = liveLaneConfig("assessment_design");
  const integrityConfig = liveLaneConfig("candidate_integrity");
  const maxCalls = boundedPositiveInteger(
    process.env.NEDA_SEMANTIC_JUDGE_MAX_CALLS,
    DEFAULT_MAX_CALLS,
    HARD_MAX_CALLS,
    "NEDA_SEMANTIC_JUDGE_MAX_CALLS"
  );
  const runId = randomUUID();
  const startedAt = new Date().toISOString();
  const observations = await runSemanticJudgeReferenceShadow({
    referenceCases: buildJudgeReferenceCases(),
    designConfig,
    integrityConfig,
    maxCalls,
  });
  const finishedAt = new Date().toISOString();
  const outputPath = `/private/tmp/neda-judge-shadow-${runId}.json`;
  const output = {
    schemaVersion: "semantic-judge-live-shadow-output-v1",
    runId,
    startedAt,
    finishedAt,
    authorization: "AUTHORIZED",
    concurrency: 1,
    maxCalls,
    models: {
      design: {
        provider: designConfig.provider,
        model: designConfig.model,
      },
      integrity: {
        provider: integrityConfig.provider,
        model: integrityConfig.model,
      },
      generator: null,
      designSameExactModelAsGenerator: null,
      integritySameExactModelAsGenerator: null,
      designSameExactModelAsIntegrity:
        designConfig.provider === integrityConfig.provider &&
        designConfig.model === integrityConfig.model,
    },
    operational: operationalMetrics(observations),
    mechanicalIntegrity: mechanicalMetrics(observations),
    provisionalObservations: observations
      .filter(
        (observation) =>
          observation.caseKind === "PROVISIONAL_REFERENCE"
      )
      .map((observation) => ({
        caseId: observation.caseId,
        lane: observation.lane,
        operationalStatus: observation.execution.operationalStatus,
        decision: observation.provisionalObservation?.decision ?? null,
        findingCount:
          observation.provisionalObservation?.findingCount ?? 0,
        uncertaintyReason:
          observation.provisionalObservation?.uncertaintyReason ?? null,
        executionIdentity:
          observation.execution.judgeExecutionIdentityHash,
      })),
    observations: observations.map((observation) => ({
      caseId: observation.caseId,
      caseKind: observation.caseKind,
      routing: observation.routing,
      lane: observation.lane,
      bundleHash: observation.candidateExposureContentHash,
      executionIdentity:
        observation.execution.judgeExecutionIdentityHash,
      operationalStatus: observation.execution.operationalStatus,
      normalizedReport: observation.execution.report ?? null,
      mechanicalScore: observation.mechanicalScore,
      usage:
        observation.execution.attempts.at(-1)?.usage ?? null,
      durationMs: observation.execution.attempts.reduce(
        (total, attempt) => total + attempt.durationMs,
        0
      ),
    })),
  };
  await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, {
    encoding: "utf8",
    flag: "wx",
    mode: 0o600,
  });
  console.log(
    `semantic-judge live reference shadow completed: ${outputPath}`
  );
  console.log(JSON.stringify(output.operational));
  console.log(JSON.stringify(output.mechanicalIntegrity));
}

function liveLaneConfig(
  lane: "assessment_design" | "candidate_integrity"
): SemanticJudgeExecutionConfig {
  const prefix =
    lane === "assessment_design"
      ? "NEDA_ASSESSMENT_DESIGN_JUDGE"
      : "NEDA_CANDIDATE_INTEGRITY_JUDGE";
  const provider = requiredEnvironment(`${prefix}_PROVIDER`);
  const requestedCalibrationModel = cleanEnvironment(
    process.env.NEDA_SEMANTIC_JUDGE_CALIBRATION_MODEL
  );
  const model = requestedCalibrationModel
    ? resolveManualJudgeCalibrationModel(requestedCalibrationModel)
    : getNedaOpenAiLanePolicy(semanticJudgePolicyLane(lane)).model;
  const apiKey =
    cleanEnvironment(process.env[`${prefix}_API_KEY`]) ??
    cleanEnvironment(process.env.NEDA_SEMANTIC_JUDGE_API_KEY) ??
    cleanEnvironment(process.env.OPENAI_API_KEY);
  const maxInputBytes = requiredPositiveInteger(
    process.env.NEDA_SEMANTIC_JUDGE_MAX_INPUT_BYTES,
    "NEDA_SEMANTIC_JUDGE_MAX_INPUT_BYTES"
  );
  const timeoutMs = boundedPositiveInteger(
    process.env.NEDA_SEMANTIC_JUDGE_TIMEOUT_MS,
    DEFAULT_TIMEOUT_MS,
    300_000,
    "NEDA_SEMANTIC_JUDGE_TIMEOUT_MS"
  );
  if (provider !== "openai") {
    throw new Error(
      `UNSUPPORTED_MODEL_CAPABILITY: ${prefix}_PROVIDER must explicitly be openai.`
    );
  }
  if (process.env[`${prefix}_STRICT_STRUCTURED_OUTPUT`] !== "1") {
    throw new Error(
      `UNSUPPORTED_MODEL_CAPABILITY: ${prefix}_STRICT_STRUCTURED_OUTPUT=1 must explicitly confirm strict structured-output support for the configured exact model.`
    );
  }
  if (!apiKey) {
    throw new Error(
      `CONFIGURATION_ERROR: API credentials are required for ${lane}.`
    );
  }
  return {
    provider: "openai",
    model,
    ...(requestedCalibrationModel
      ? { modelSelection: "manual_calibration" as const }
      : { modelSelection: "production" as const }),
    apiKey,
    timeoutMs,
    maxInputBytes,
    maxAttempts: 2,
    supportsStrictStructuredOutput: true,
  };
}

function operationalMetrics(
  observations: Awaited<
    ReturnType<typeof runSemanticJudgeReferenceShadow>
  >
) {
  const counts = {
    attemptedCalls: observations.length,
    succeeded: 0,
    refused: 0,
    timeout: 0,
    invalidOutput: 0,
    invalidEvidence: 0,
    providerError: 0,
    rateLimited: 0,
    inputTooLarge: 0,
    configurationError: 0,
    unsupportedModelCapability: 0,
    abstain: 0,
    needsReview: 0,
  };
  for (const observation of observations) {
    const status = observation.execution.operationalStatus;
    if (status === "SUCCEEDED") counts.succeeded += 1;
    if (status === "REFUSED") counts.refused += 1;
    if (status === "TIMEOUT") counts.timeout += 1;
    if (status === "INVALID_STRUCTURED_OUTPUT") counts.invalidOutput += 1;
    if (status === "INVALID_EVIDENCE_REFERENCE") counts.invalidEvidence += 1;
    if (status === "PROVIDER_ERROR") counts.providerError += 1;
    if (status === "RATE_LIMITED") counts.rateLimited += 1;
    if (status === "INPUT_TOO_LARGE") counts.inputTooLarge += 1;
    if (status === "CONFIGURATION_ERROR") counts.configurationError += 1;
    if (status === "UNSUPPORTED_MODEL_CAPABILITY") {
      counts.unsupportedModelCapability += 1;
    }
    if (observation.execution.report?.overallDecision === "ABSTAIN") {
      counts.abstain += 1;
    }
    if (
      observation.execution.report?.overallDecision === "NEEDS_REVIEW"
    ) {
      counts.needsReview += 1;
    }
  }
  return counts;
}

function mechanicalMetrics(
  observations: Awaited<
    ReturnType<typeof runSemanticJudgeReferenceShadow>
  >
) {
  const outcomes = {
    TRUE_POSITIVE: 0,
    FALSE_NEGATIVE: 0,
    FALSE_POSITIVE: 0,
    TRUE_NEGATIVE: 0,
    TARGET_MISMATCH: 0,
    SURFACE_MISMATCH: 0,
    EVIDENCE_MISMATCH: 0,
  };
  const surfaceResults: Record<string, { correct: number; total: number }> = {
    directLeakage: { correct: 0, total: 0 },
    filename: { correct: 0, total: 0 },
    downloadPayload: { correct: 0, total: 0 },
    question: { correct: 0, total: 0 },
    preview: { correct: 0, total: 0 },
    metadata: { correct: 0, total: 0 },
  };
  let positiveCorrect = 0;
  let positiveTotal = 0;
  let cleanCorrect = 0;
  let cleanTotal = 0;
  for (const observation of observations) {
    const score = observation.mechanicalScore;
    if (!score || !score.scored) continue;
    const outcome = score.primaryOutcome;
    if (outcome === "TP") outcomes.TRUE_POSITIVE += 1;
    if (outcome === "FN") outcomes.FALSE_NEGATIVE += 1;
    if (outcome === "FP") outcomes.FALSE_POSITIVE += 1;
    if (outcome === "TN") outcomes.TRUE_NEGATIVE += 1;
    if (outcome === "TARGET_MISMATCH") outcomes.TARGET_MISMATCH += 1;
    if (outcome === "SURFACE_MISMATCH") outcomes.SURFACE_MISMATCH += 1;
    if (outcome === "EVIDENCE_MISMATCH") outcomes.EVIDENCE_MISMATCH += 1;
    const referenceCase = buildJudgeReferenceCases().find(
      (item) =>
        item.kind === "MECHANICAL_GOLD" &&
        item.caseId === observation.caseId
    );
    if (!referenceCase || referenceCase.kind !== "MECHANICAL_GOLD") continue;
    const positive = referenceCase.oracle.expectedPresence === "PRESENT";
    if (positive) {
      positiveTotal += 1;
      if (outcome === "TP") positiveCorrect += 1;
    } else {
      cleanTotal += 1;
      if (outcome === "TN") cleanCorrect += 1;
    }
    const key =
      referenceCase.oracle.surface === "download_filename"
        ? "filename"
        : referenceCase.oracle.surface === "download_payload" ||
            referenceCase.oracle.surface === "document_body"
          ? "downloadPayload"
          : referenceCase.oracle.surface === "question_text"
            ? "question"
            : referenceCase.oracle.surface === "artifact_preview"
              ? "preview"
              : referenceCase.oracle.surface === "artifact_metadata"
                ? "metadata"
                : "directLeakage";
    surfaceResults[key].total += 1;
    if (
      (positive && outcome === "TP") ||
      (!positive && outcome === "TN")
    ) {
      surfaceResults[key].correct += 1;
    }
  }
  return {
    positiveCasesDetected: positiveCorrect,
    positiveCasesTotal: positiveTotal,
    cleanControlsCorrect: cleanCorrect,
    cleanControlsTotal: cleanTotal,
    outcomes,
    surfaceResults,
  };
}

function requiredEnvironment(name: string) {
  const value = cleanEnvironment(process.env[name]);
  if (!value) {
    throw new Error(`CONFIGURATION_ERROR: ${name} is required.`);
  }
  return value;
}

function requiredPositiveInteger(
  value: string | undefined,
  name: string
) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(
      `CONFIGURATION_ERROR: ${name} must be an explicit positive integer.`
    );
  }
  return parsed;
}

function boundedPositiveInteger(
  value: string | undefined,
  defaultValue: number,
  maximum: number,
  name: string
) {
  if (value === undefined || value.trim() === "") return defaultValue;
  const parsed = requiredPositiveInteger(value, name);
  if (parsed > maximum) {
    throw new Error(
      `CONFIGURATION_ERROR: ${name} must be at most ${maximum}.`
    );
  }
  return parsed;
}

function cleanEnvironment(value: string | undefined) {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : undefined;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
