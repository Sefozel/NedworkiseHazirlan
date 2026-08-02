import { createHash, randomUUID } from "node:crypto";
import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  CRITERION_EVALUATOR_MODEL,
  CRITERION_EVALUATOR_REASONING_EFFORT,
  hashCanonical,
  runPreparedSectionEvaluation,
  type CriterionReportValidation,
  type SectionRunRecord,
} from "./contract";
import {
  CriterionEvaluatorLiveGuardError,
  createExactCriterionEvaluatorLiveRequestGuard,
  createOpenAiCriterionProvider,
} from "./live-runtime";
import {
  MIDZONE_BLIND_ANSWER_SHA256,
  MIDZONE_BLIND_ANSWER_VERSIONS,
  MIDZONE_BLIND_EXPECTED_CALL_COUNT,
  MIDZONE_BLIND_FIXTURE_SET_ID,
  MIDZONE_BLIND_MAX_AGGREGATE_INPUT_BYTES,
  MIDZONE_BLIND_MAX_INPUT_BYTES_PER_CALL,
  MIDZONE_BLIND_RESULT_VERSION,
  buildMidzoneEvidenceDiagnostics,
  parseMidzoneBlindResult,
  type MidzoneBlindResult,
  type MidzoneBlindSectionValidation,
} from "./midzone-blind-result";
import {
  SHIPDAY_MIDZONE_AUTHORIZED_REQUEST_BODY_SHA256,
  SHIPDAY_MIDZONE_LIVE_CALL_PLAN,
  SHIPDAY_MIDZONE_PREPARED_CALLS,
  assertShipdayMidzoneRequestBlind,
  type PreparedShipdayMidzoneProviderCall,
} from "./midzone-provider";

export const MIDZONE_LIVE_AUTHORIZATION_ENV =
  "NEDA_CRITERION_EVALUATOR_POC_LIVE" as const;
export const MIDZONE_LIVE_CLI_FLAG = "--live" as const;
export const MIDZONE_LIVE_FIXTURE_SELECTOR =
  "--fixture-set=midzone-blinded-v2" as const;
export const MIDZONE_LIVE_PROVIDER_TIMEOUT_MS = 300_000 as const;

export type MidzoneLiveCliResult =
  | {
      status: "LIVE_RUN_NOT_AUTHORIZED";
      requiredEnv: "NEDA_CRITERION_EVALUATOR_POC_LIVE=1";
      requiredCliFlag: "--live";
      requiredFixtureSelector: "--fixture-set=midzone-blinded-v2";
      requestCount: 0;
      exitCode: 2;
    }
  | {
      status: "BLIND_RESULT_CAPTURED";
      outputPath: string;
      sha256: string;
      sizeBytes: number;
      requestCount: 8;
      blockedBeforeFetch: 0;
      exitCode: 0;
    };

type Environment = Readonly<Record<string, string | undefined>>;

export function isMidzoneLiveAuthorized(
  args: readonly string[],
  envValue: string | undefined
): boolean {
  return (
    envValue === "1" &&
    args.length === 2 &&
    args.filter((arg) => arg === MIDZONE_LIVE_CLI_FLAG).length === 1 &&
    args.filter((arg) => arg === MIDZONE_LIVE_FIXTURE_SELECTOR).length === 1
  );
}

export async function runMidzoneLive(
  args: readonly string[] = process.argv.slice(2),
  environment: Environment = process.env,
  nativeFetch: typeof fetch = globalThis.fetch
): Promise<MidzoneLiveCliResult> {
  if (
    !isMidzoneLiveAuthorized(
      args,
      environment[MIDZONE_LIVE_AUTHORIZATION_ENV]
    )
  ) {
    return {
      status: "LIVE_RUN_NOT_AUTHORIZED",
      requiredEnv: `${MIDZONE_LIVE_AUTHORIZATION_ENV}=1`,
      requiredCliFlag: MIDZONE_LIVE_CLI_FLAG,
      requiredFixtureSelector: MIDZONE_LIVE_FIXTURE_SELECTOR,
      requestCount: 0,
      exitCode: 2,
    };
  }

  const apiKey = environment.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error("OPENAI_API_KEY_MISSING");
  assertExactPreparedPlan();

  const guard = createMidzoneLiveRequestGuard(nativeFetch);
  const provider = createOpenAiCriterionProvider({
    apiKey,
    guard,
    timeoutMs: MIDZONE_LIVE_PROVIDER_TIMEOUT_MS,
  });
  const captured: Array<{
    prepared: PreparedShipdayMidzoneProviderCall;
    run: SectionRunRecord;
  }> = [];

  const previousGlobalFetch = globalThis.fetch;
  globalThis.fetch = guard.fetch;
  try {
    for (const prepared of SHIPDAY_MIDZONE_PREPARED_CALLS) {
      assertShipdayMidzoneRequestBlind(prepared.request);
      const run = await runPreparedSectionEvaluation({
        localFixtureId: prepared.opaqueCaseId,
        source: prepared.source,
        provider,
      });
      captured.push({ prepared, run });
    }
  } finally {
    globalThis.fetch = previousGlobalFetch;
  }

  const network = guard.snapshot();
  assertExactNetworkAccounting(network);
  if (captured.length !== MIDZONE_BLIND_EXPECTED_CALL_COUNT) {
    throw new Error("MIDZONE_CAPTURE_INCOMPLETE");
  }

  const blindResult = parseMidzoneBlindResult({
    resultVersion: MIDZONE_BLIND_RESULT_VERSION,
    fixtureSetId: MIDZONE_BLIND_FIXTURE_SET_ID,
    captureComplete: true,
    createdAt: new Date().toISOString(),
    execution: {
      requestedModel: CRITERION_EVALUATOR_MODEL,
      reasoningEffort: CRITERION_EVALUATOR_REASONING_EFFORT,
      plannedProviderInvocationCount: MIDZONE_BLIND_EXPECTED_CALL_COUNT,
      providerInvocationCount: network.openAiResponsesRequests,
      retryCount: 0,
      fallbackCount: 0,
      otherExternalRequestCount: network.otherExternalRequests,
      allProviderCallsClosed: true,
    },
    calls: captured.map(({ prepared, run }) =>
      buildBlindCallProjection({
        prepared,
        run,
        requestCount: network.perCall[prepared.callKey],
        inputBytes: network.perCallInputBytes[prepared.callKey],
      })
    ),
  });

  const written = await writeBlindResult(blindResult);
  return {
    status: "BLIND_RESULT_CAPTURED",
    outputPath: written.outputPath,
    sha256: written.sha256,
    sizeBytes: written.sizeBytes,
    requestCount: MIDZONE_BLIND_EXPECTED_CALL_COUNT,
    blockedBeforeFetch: 0,
    exitCode: 0,
  };
}

export function createMidzoneLiveRequestGuard(
  nativeFetch: typeof fetch,
  absoluteRequestBudget: number = MIDZONE_BLIND_EXPECTED_CALL_COUNT
) {
  return createExactCriterionEvaluatorLiveRequestGuard({
    nativeFetch,
    callPlan: SHIPDAY_MIDZONE_LIVE_CALL_PLAN,
    authorizedBodyHashes: SHIPDAY_MIDZONE_AUTHORIZED_REQUEST_BODY_SHA256,
    absoluteRequestBudget,
    maximumRequestBudget: MIDZONE_BLIND_EXPECTED_CALL_COUNT,
    maxInputBytes: MIDZONE_BLIND_MAX_INPUT_BYTES_PER_CALL,
    maxAggregateInputBytes: MIDZONE_BLIND_MAX_AGGREGATE_INPUT_BYTES,
    requestBudgetLabel: "Eight-call blinded mid-zone live request",
  });
}

function assertExactPreparedPlan(): void {
  if (
    SHIPDAY_MIDZONE_LIVE_CALL_PLAN.length !==
      MIDZONE_BLIND_EXPECTED_CALL_COUNT ||
    SHIPDAY_MIDZONE_PREPARED_CALLS.length !==
      MIDZONE_BLIND_EXPECTED_CALL_COUNT
  ) {
    throw new Error("MIDZONE_LIVE_CALL_PLAN_BUDGET_MISMATCH");
  }

  const requestHashes = new Set<string>();
  SHIPDAY_MIDZONE_PREPARED_CALLS.forEach((prepared, index) => {
    const expectedAnswerHash =
      MIDZONE_BLIND_ANSWER_SHA256[prepared.opaqueCaseId][
        prepared.answerSectionId
      ];
    if (
      prepared.callKey !== SHIPDAY_MIDZONE_LIVE_CALL_PLAN[index] ||
      prepared.answerVersion !==
        MIDZONE_BLIND_ANSWER_VERSIONS[prepared.opaqueCaseId] ||
      prepared.candidateAnswerSha256 !== expectedAnswerHash ||
      prepared.requestBodySha256 !==
        SHIPDAY_MIDZONE_AUTHORIZED_REQUEST_BODY_SHA256[prepared.callKey] ||
      hashCanonical(prepared.request.body) !== prepared.requestBodySha256 ||
      prepared.requestBodyBytes > MIDZONE_BLIND_MAX_INPUT_BYTES_PER_CALL
    ) {
      throw new Error("MIDZONE_PREPARED_CALL_NOT_EXACT");
    }
    if (requestHashes.has(prepared.requestBodySha256)) {
      throw new Error("MIDZONE_REQUEST_BODY_HASH_NOT_UNIQUE");
    }
    requestHashes.add(prepared.requestBodySha256);
    assertShipdayMidzoneRequestBlind(prepared.request);
  });
}

function assertExactNetworkAccounting(
  network: ReturnType<
    ReturnType<typeof createMidzoneLiveRequestGuard>["snapshot"]
  >
): void {
  const exact =
    network.openAiResponsesRequests === MIDZONE_BLIND_EXPECTED_CALL_COUNT &&
    network.otherExternalRequests === 0 &&
    network.blockedBeforeFetch === 0 &&
    network.storeFalseRequests === MIDZONE_BLIND_EXPECTED_CALL_COUNT &&
    network.streamFalseRequests === MIDZONE_BLIND_EXPECTED_CALL_COUNT &&
    network.retryRequests === 0 &&
    network.aggregateInputBytes <= MIDZONE_BLIND_MAX_AGGREGATE_INPUT_BYTES &&
    SHIPDAY_MIDZONE_LIVE_CALL_PLAN.every(
      (callKey) =>
        network.perCall[callKey] === 1 &&
        network.perCallInputBytes[callKey] > 0 &&
        network.perCallInputBytes[callKey] <=
          MIDZONE_BLIND_MAX_INPUT_BYTES_PER_CALL
    );
  if (!exact) throw new Error("MIDZONE_NETWORK_ACCOUNTING_INVALID");

  for (const prepared of SHIPDAY_MIDZONE_PREPARED_CALLS) {
    if (
      network.perCallInputBytes[prepared.callKey] !== prepared.requestBodyBytes
    ) {
      throw new Error("MIDZONE_NETWORK_INPUT_BYTES_MISMATCH");
    }
  }
}

function buildBlindCallProjection(input: {
  prepared: PreparedShipdayMidzoneProviderCall;
  run: SectionRunRecord;
  requestCount: number;
  inputBytes: number;
}) {
  const { prepared, run } = input;
  if (
    run.fixtureId !== prepared.opaqueCaseId ||
    run.answerSectionId !== prepared.answerSectionId ||
    run.executionIdentityHash !== prepared.executionIdentityHash
  ) {
    throw new Error("MIDZONE_RUN_IDENTITY_MISMATCH");
  }

  const validation = projectBlindValidation(run.validation);
  const answer = prepared.source.untrustedCandidateData.candidateAnswer.value;
  return {
    opaqueCaseId: prepared.opaqueCaseId,
    answerVersion: prepared.answerVersion,
    candidateAnswerSha256: prepared.candidateAnswerSha256,
    sectionId: prepared.answerSectionId,
    requestedModel: run.model,
    providerReportedModel: run.reportedModel,
    reasoningEffort: run.reasoningEffort,
    requestCount: input.requestCount,
    providerInvocationCount: run.providerInvocationCount,
    retryCount: run.retryCount,
    attemptOrdinal: run.attemptOrdinal,
    inputBytes: input.inputBytes,
    durationMs: run.durationMs,
    executionIdentityHash: run.executionIdentityHash,
    attemptIdentityHash: run.attemptIdentityHash,
    requestBodyHash: prepared.requestBodySha256,
    ...(run.providerRequestId
      ? { providerRequestId: run.providerRequestId }
      : {}),
    validatedReportHash:
      validation.status === "VALID"
        ? hashCanonical(validation.report)
        : null,
    validation,
    evidenceDiagnostics: buildMidzoneEvidenceDiagnostics({
      answer,
      validation,
    }),
  };
}

function projectBlindValidation(
  validation: CriterionReportValidation
): MidzoneBlindSectionValidation {
  if (validation.status === "INVALID") {
    return {
      status: "INVALID",
      code: validation.code,
      detail: validation.detail,
      structuredOutputStatus: validation.structuredOutputStatus,
      evidenceValidationStatus: validation.evidenceValidationStatus,
    };
  }
  if (
    validation.report.answerSectionId !== "q1" &&
    validation.report.answerSectionId !== "q3"
  ) {
    throw new Error("MIDZONE_VALIDATED_SECTION_ID_INVALID");
  }
  return {
    status: "VALID",
    structuredOutputStatus: "VALID",
    evidenceValidationStatus: "VALID",
    report: {
      caseId: validation.report.caseId,
      candidatePackHash: validation.report.candidatePackHash,
      answerSectionId: validation.report.answerSectionId,
      criteria: validation.report.criteria.map((criterion) => ({
        criterionId: criterion.criterionId,
        outcome: criterion.outcome,
        disqualifyingErrorDetected: criterion.disqualifyingErrorDetected,
        answerEvidence: criterion.answerEvidence,
        briefReason: criterion.briefReason,
      })),
    },
  };
}

async function writeBlindResult(result: MidzoneBlindResult): Promise<{
  outputPath: string;
  sha256: string;
  sizeBytes: number;
}> {
  const outputPath = `/private/tmp/neda-criterion-evaluator-midzone-blind-${randomUUID()}.json`;
  const bytes = Buffer.from(`${JSON.stringify(result, null, 2)}\n`, "utf8");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const handle = await open(outputPath, "wx", 0o600);
  let fileSize = -1;
  let fileMode = -1;
  let regularFile = false;
  try {
    await handle.writeFile(bytes);
    await handle.sync();
    const fileStat = await handle.stat();
    fileSize = fileStat.size;
    fileMode = fileStat.mode & 0o777;
    regularFile = fileStat.isFile();
  } finally {
    await handle.close();
  }
  if (!regularFile || fileMode !== 0o600 || fileSize !== bytes.byteLength) {
    throw new Error("MIDZONE_BLIND_RESULT_FILE_VERIFICATION_FAILED");
  }
  return { outputPath, sha256, sizeBytes: bytes.byteLength };
}

const isDirectExecution = Boolean(
  process.argv[1] &&
    import.meta.url === pathToFileURL(resolve(process.argv[1])).href
);

if (isDirectExecution) {
  runMidzoneLive()
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
      process.exitCode = result.exitCode;
    })
    .catch((error) => {
      console.error(
        JSON.stringify({
          status: "LIVE_RESULT_INVALID",
          safeErrorCode:
            error instanceof CriterionEvaluatorLiveGuardError
              ? error.code
              : error instanceof Error
                ? error.message
                : "UNEXPECTED_MIDZONE_LIVE_ERROR",
          requestCount: 0,
        })
      );
      process.exitCode = 1;
    });
}
