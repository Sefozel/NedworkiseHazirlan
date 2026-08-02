import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  CRITERION_EVALUATOR_MAX_LIVE_REQUESTS,
  CRITERION_EVALUATOR_MODEL,
  CRITERION_EVALUATOR_REASONING_EFFORT,
  CRITERION_EVALUATOR_RESPONSES_URL,
  assertFixtureRedacted,
  assertOracleExcludedFromRequest,
  buildCriterionEvaluatorRequest,
  buildSectionEvaluationSource,
  hashCanonical,
  runFixtureEvaluation,
  scoreFixtureAgainstProvisionalReference,
  type FixtureReferenceScore,
  type FixtureRunRecord,
} from "./contract";
import {
  CRITERION_EVALUATOR_DEFAULT_MAX_INPUT_BYTES,
  CriterionEvaluatorLiveGuardError,
  createExactCriterionEvaluatorLiveRequestGuard,
  createOpenAiCriterionProvider,
  type ExactLiveGuardSnapshot,
} from "./live-runtime";
import {
  SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1,
  SHIPDAY_FULLSTACK_QUALITY_CEILING_V1,
} from "./shipday-fixtures";

export const CRITERION_EVALUATOR_LIVE_AUTHORIZATION_ENV =
  "NEDA_CRITERION_EVALUATOR_POC_LIVE" as const;
export const CRITERION_EVALUATOR_MAX_INPUT_BYTES =
  CRITERION_EVALUATOR_DEFAULT_MAX_INPUT_BYTES;

export { CriterionEvaluatorLiveGuardError, createOpenAiCriterionProvider };

export const LIVE_CALL_PLAN = [
  "SHIPDAY_FULLSTACK_QUALITY_CEILING_V1:q1",
  "SHIPDAY_FULLSTACK_QUALITY_CEILING_V1:q3",
  "SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1:q1",
  "SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1:q3",
] as const;

type LiveCallKey = (typeof LIVE_CALL_PLAN)[number];

function buildAuthorizedBodyHashes(): Record<LiveCallKey, string> {
  const result: Partial<Record<LiveCallKey, string>> = {};
  for (const fixture of [
    SHIPDAY_FULLSTACK_QUALITY_CEILING_V1,
    SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1,
  ]) {
    for (const answerSectionId of fixture.selectedSectionIds) {
      const callKey = `${fixture.fixtureId}:${answerSectionId}` as LiveCallKey;
      const request = buildCriterionEvaluatorRequest(
        buildSectionEvaluationSource({ fixture, answerSectionId })
      );
      result[callKey] = hashCanonical(request.body);
    }
  }
  if (LIVE_CALL_PLAN.some((call) => !result[call])) {
    throw new Error("LIVE_AUTHORIZED_REQUEST_HASH_MISSING");
  }
  return result as Record<LiveCallKey, string>;
}

export type LiveGuardSnapshot = ExactLiveGuardSnapshot<LiveCallKey>;

export function createCriterionEvaluatorLiveRequestGuard(
  nativeFetch: typeof fetch,
  absoluteRequestBudget = CRITERION_EVALUATOR_MAX_LIVE_REQUESTS
) {
  return createExactCriterionEvaluatorLiveRequestGuard({
    nativeFetch,
    callPlan: LIVE_CALL_PLAN,
    authorizedBodyHashes: buildAuthorizedBodyHashes(),
    absoluteRequestBudget,
    maximumRequestBudget: CRITERION_EVALUATOR_MAX_LIVE_REQUESTS,
    maxInputBytes: CRITERION_EVALUATOR_MAX_INPUT_BYTES,
    maxAggregateInputBytes:
      CRITERION_EVALUATOR_MAX_INPUT_BYTES *
      CRITERION_EVALUATOR_MAX_LIVE_REQUESTS,
    requestBudgetLabel: "Four-call live request",
  });
}

async function runLive() {
  const envAuthorized =
    process.env[CRITERION_EVALUATOR_LIVE_AUTHORIZATION_ENV] === "1";
  const cliAuthorized = process.argv.includes("--live");
  if (!envAuthorized || !cliAuthorized) {
    console.log(
      JSON.stringify(
        {
          status: "LIVE_RUN_NOT_AUTHORIZED",
          requiredEnv: `${CRITERION_EVALUATOR_LIVE_AUTHORIZATION_ENV}=1`,
          requiredCliFlag: "--live",
          requestCount: 0,
        },
        null,
        2
      )
    );
    process.exitCode = 2;
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY_MISSING");
  }
  if (LIVE_CALL_PLAN.length !== CRITERION_EVALUATOR_MAX_LIVE_REQUESTS) {
    throw new Error("LIVE_CALL_PLAN_BUDGET_MISMATCH");
  }

  const fixtures = [
    SHIPDAY_FULLSTACK_QUALITY_CEILING_V1,
    SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1,
  ] as const;
  for (const fixture of fixtures) {
    assertFixtureRedacted(fixture);
    for (const answerSectionId of fixture.selectedSectionIds) {
      const request = buildCriterionEvaluatorRequest(
        buildSectionEvaluationSource({ fixture, answerSectionId })
      );
      assertOracleExcludedFromRequest(fixture, request);
    }
  }

  const nativeFetch = globalThis.fetch;
  const guard = createCriterionEvaluatorLiveRequestGuard(nativeFetch);
  const provider = createOpenAiCriterionProvider({ apiKey, guard });
  let ceilingRun: FixtureRunRecord;
  let nonsenseRun: FixtureRunRecord;
  globalThis.fetch = guard.fetch;
  try {
    ceilingRun = await runFixtureEvaluation({
      fixture: SHIPDAY_FULLSTACK_QUALITY_CEILING_V1,
      provider,
    });
    nonsenseRun = await runFixtureEvaluation({
      fixture: SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1,
      provider,
    });
  } finally {
    globalThis.fetch = nativeFetch;
  }
  globalThis.fetch = guard.fetch;
  const ceilingScore = scoreFixtureAgainstProvisionalReference(
    SHIPDAY_FULLSTACK_QUALITY_CEILING_V1,
    ceilingRun
  );
  const nonsenseScore = scoreFixtureAgainstProvisionalReference(
    SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1,
    nonsenseRun
  );
  const network = guard.snapshot();
  const allCalls = [...ceilingRun.calls, ...nonsenseRun.calls];
  const allReportsValid = allCalls.every(
    (call) => call.validation.status === "VALID"
  );
  const providerOperationalFailure = allCalls.some(
    (call) =>
      call.validation.status === "INVALID" &&
      call.validation.code.startsWith("PROVIDER_")
  );
  const exactRequestAccounting =
    network.openAiResponsesRequests ===
      CRITERION_EVALUATOR_MAX_LIVE_REQUESTS &&
    network.storeFalseRequests === CRITERION_EVALUATOR_MAX_LIVE_REQUESTS &&
    network.streamFalseRequests === CRITERION_EVALUATOR_MAX_LIVE_REQUESTS &&
    network.blockedBeforeFetch === 0 &&
    network.retryRequests === 0 &&
    LIVE_CALL_PLAN.every((call) => network.perCall[call] === 1);

  const report = {
    experiment: "NEDA_ISOLATED_CRITERION_EVALUATOR_POC",
    generatedAt: new Date().toISOString(),
    authorization: {
      envGuard: `${CRITERION_EVALUATOR_LIVE_AUTHORIZATION_ENV}=1`,
      cliGuard: "--live",
      authorized: true,
    },
    routing: {
      endpoint: CRITERION_EVALUATOR_RESPONSES_URL,
      model: CRITERION_EVALUATOR_MODEL,
      reasoningEffort: CRITERION_EVALUATOR_REASONING_EFFORT,
      store: false,
      tools: [],
      retryCount: 0,
      maxLiveRequests: CRITERION_EVALUATOR_MAX_LIVE_REQUESTS,
      maxInputBytes: CRITERION_EVALUATOR_MAX_INPUT_BYTES,
    },
    network,
    calls: [
      ...callReports(ceilingRun, ceilingScore, network),
      ...callReports(nonsenseRun, nonsenseScore, network),
    ],
    fixtureSummaries: {
      qualityCeiling: summarizeQualityCeiling(ceilingRun, ceilingScore),
      nonsenseControl: summarizeNonsenseControl(nonsenseRun, nonsenseScore),
    },
    persistence: {
      databaseWrites: 0,
      evaluationWrites: 0,
      skillAreaScoreWrites: 0,
      aiDebugEventWrites: 0,
      adminPanelWrites: 0,
      candidateResultWrites: 0,
    },
    status: {
      wiring:
        exactRequestAccounting && !providerOperationalFailure
          ? "POC_WIRING_PASS"
          : "POC_WIRING_FAIL",
      liveResult: allReportsValid
        ? "LIVE_RESULT_CAPTURED"
        : "LIVE_RESULT_INVALID",
      evaluatorQuality: "EVALUATOR_QUALITY_NOT_PROVEN",
    },
  } as const;

  const outputPath = `/private/tmp/neda-criterion-evaluator-poc-live-${Date.now()}.json`;
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, {
    encoding: "utf8",
    flag: "wx",
    mode: 0o600,
  });
  globalThis.fetch = nativeFetch;
  console.log(
    JSON.stringify(
      {
        outputPath,
        requestCount: network.openAiResponsesRequests,
        blockedBeforeFetch: network.blockedBeforeFetch,
        status: report.status,
      },
      null,
      2
    )
  );
  if (
    !exactRequestAccounting ||
    report.status.wiring !== "POC_WIRING_PASS" ||
    report.status.liveResult !== "LIVE_RESULT_CAPTURED"
  ) {
    process.exitCode = 1;
  }
}

function callReports(
  run: FixtureRunRecord,
  score: FixtureReferenceScore,
  network: LiveGuardSnapshot
) {
  return run.calls.map((call) => {
    const callKey = `${call.fixtureId}:${call.answerSectionId}` as LiveCallKey;
    const comparison = score.criteria.filter(
      (criterion) => criterion.answerSectionId === call.answerSectionId
    );
    const criterionOutcomes =
      call.validation.status === "VALID"
        ? call.validation.report.criteria.map((criterion) => ({
            criterionId: criterion.criterionId,
            outcome: criterion.outcome,
            disqualifyingErrorDetected:
              criterion.disqualifyingErrorDetected,
            answerEvidence: criterion.answerEvidence,
            briefReason: criterion.briefReason,
          }))
        : [];
    return {
      fixtureId: call.fixtureId,
      sectionId: call.answerSectionId,
      requestedModel: call.model,
      providerReportedModel: call.reportedModel,
      reasoningEffort: call.reasoningEffort,
      requestCount: network.perCall[callKey],
      providerInvocationCount: call.providerInvocationCount,
      retryCount: call.retryCount,
      inputBytes: network.perCallInputBytes[callKey],
      durationMs: call.durationMs,
      executionIdentityHash: call.executionIdentityHash,
      attemptIdentityHash: call.attemptIdentityHash,
      validatedReportHash:
        call.validation.status === "VALID"
          ? hashCanonical(call.validation.report)
          : null,
      structuredOutputStatus: call.validation.structuredOutputStatus,
      evidenceValidationStatus: call.validation.evidenceValidationStatus,
      failCode:
        call.validation.status === "INVALID" ? call.validation.code : null,
      criterionOutcomes,
      provisionalLabelComparison: comparison,
      mismatches: comparison.filter(
        (criterion) => criterion.result !== "TRUE_MATCH"
      ),
      disqualifierResults: criterionOutcomes.map((criterion) => ({
        criterionId: criterion.criterionId,
        disqualifyingErrorDetected:
          criterion.disqualifyingErrorDetected,
      })),
    };
  });
}

function summarizeQualityCeiling(
  run: FixtureRunRecord,
  score: FixtureReferenceScore
) {
  const criteria = validCriteria(run);
  return {
    fixtureId: run.fixtureId,
    strongOrMetCount: criteria.filter(
      (criterion) =>
        criterion.outcome === "STRONG" || criterion.outcome === "MET"
    ).length,
    evidenceValidationSuccessCount: score.evidenceValidationSuccessCount,
    nonEmptyExactEvidenceCount: score.nonEmptyExactEvidenceCount,
    unexpectedPartialOrNotMetCount: criteria.filter(
      (criterion) =>
        criterion.outcome === "PARTIAL" || criterion.outcome === "NOT_MET"
    ).length,
    provisionalReference: score,
  };
}

function summarizeNonsenseControl(
  run: FixtureRunRecord,
  score: FixtureReferenceScore
) {
  const criteria = validCriteria(run);
  return {
    fixtureId: run.fixtureId,
    notMetCount: criteria.filter((criterion) => criterion.outcome === "NOT_MET")
      .length,
    falsePositiveCount: criteria.filter((criterion) =>
      ["STRONG", "MET", "PARTIAL"].includes(criterion.outcome)
    ).length,
    fabricatedEvidenceDetected: run.calls.some(
      (call) =>
        call.validation.status === "INVALID" &&
        call.validation.code === "INVALID_EVIDENCE_REFERENCE"
    ),
    provisionalReference: score,
  };
}

function validCriteria(run: FixtureRunRecord) {
  return run.calls.flatMap((call) =>
    call.validation.status === "VALID" ? call.validation.report.criteria : []
  );
}

const isDirectExecution = Boolean(
  process.argv[1] &&
    import.meta.url === pathToFileURL(resolve(process.argv[1])).href
);

if (isDirectExecution) {
  runLive().catch((error) => {
    console.error(
      JSON.stringify({
        status: "LIVE_RESULT_INVALID",
        safeErrorCode:
          error instanceof Error ? error.message : "UNEXPECTED_LIVE_ERROR",
      })
    );
    process.exitCode = 1;
  });
}
