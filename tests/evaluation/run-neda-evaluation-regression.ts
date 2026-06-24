import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CandidateApplication } from "@/types";
import {
  runFreshDraftEvaluation,
  type FreshDraftEvaluationResult,
} from "@/lib/evaluation/run-draft-evaluation";
import {
  assertFreshEvaluationResult,
  assertRawInputFixture,
  formatPassedFixture,
  summarizeResult,
  type EvaluationExpectation,
} from "./assertion-utils";
import {
  buildScoreDriftReport,
  type ScoreDriftReport,
} from "./score-drift";

const FIXTURE_IDS = [
  "nonsense_data_junior",
  "weak_data_junior",
  "medium_data_junior",
  "strong_data_junior",
  "weak_frontend_junior",
  "medium_frontend_junior",
  "strong_frontend_junior",
  "weak_backend_junior",
  "medium_backend_junior",
  "strong_backend_junior",
  "weak_fullstack_junior",
  "medium_fullstack_junior",
  "strong_fullstack_junior",
  "strong_senior_fullstack_edtech",
  "weak_senior_fullstack_edtech",
  "english_strong_but_missing_technical_evidence",
] as const;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureDir = path.join(__dirname, "fixtures");
const expectationDir = path.join(__dirname, "expectations");
const debugOutputDir = path.join(__dirname, "debug-output");
const runsDir = path.join(__dirname, "runs");

type FixtureRunResult = {
  id: string;
  status: "passed" | "failed";
  freshEvaluationGenerated: boolean;
  evaluatorMode?: "pure";
  technicalScenario?: number;
  overallFit?: number;
  segment?: string;
  evidenceConfidence?: string;
  expectation?: EvaluationExpectation;
  expected?: ReturnType<typeof buildExpectedSummary>;
  failures: string[];
  debugOutputPath?: string;
  debug?: ReturnType<typeof buildEvaluationDebugOutput>;
};

type RegressionRunResult = {
  runId: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  status: "passed" | "failed";
  summary: {
    total: number;
    passed: number;
    failed: number;
  };
  command: "npm run test:neda";
  mode: "fresh-evaluation";
  fixtures: FixtureRunResult[];
  scoreDriftSummary?: ScoreDriftReport["scoreDriftSummary"];
  fixtureDrifts?: ScoreDriftReport["fixtureDrifts"];
  markdownSummary?: string;
  chatGptCopySummary?: ScoreDriftReport["chatGptCopySummary"];
};

export function runNedaEvaluationRegression() {
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();
  const runId = formatRunId(startedAt);
  let passed = 0;
  const failures: Array<{ fixtureId: string; error: unknown }> = [];
  const fixtureResults: FixtureRunResult[] = [];
  for (const fixtureId of FIXTURE_IDS) {
    let result: FreshDraftEvaluationResult | undefined;
    let expectation: EvaluationExpectation | undefined;
    try {
      const input = readJson(path.join(fixtureDir, `${fixtureId}.input.json`));
      expectation = readJson(
        path.join(expectationDir, `${fixtureId}.expectation.json`)
      ) as EvaluationExpectation;

      assertRawInputFixture(input, fixtureId);
      const candidate = normalizeFixtureCandidate(input, fixtureId);
      result = runFreshDraftEvaluation(candidate, {
        testMode: true,
        forceFresh: true,
        ignoreStoredEvaluation: true,
        persist: false,
        skipExternalAI: true,
      });

      assertFreshEvaluationResult(fixtureId, result, expectation);
      console.log(formatPassedFixture(fixtureId, result));
      const summary = summarizeResult(result);
      fixtureResults.push({
        id: fixtureId,
        status: "passed",
        freshEvaluationGenerated: result.freshEvaluationGenerated,
        evaluatorMode: result.evaluatorMode,
        expectation,
        technicalScenario: summary.technicalScenario,
        overallFit: summary.overallFit,
        segment: summary.segment,
        evidenceConfidence: summary.evidenceConfidence,
        expected: buildExpectedSummary(expectation),
        failures: [],
        debug: buildEvaluationDebugOutput(fixtureId, result),
      });
      passed += 1;
    } catch (error) {
      let debugOutputPath: string | undefined;
      const summary = result ? summarizeResult(result) : undefined;
      if (result) {
        debugOutputPath = writeFailureDebugOutput(fixtureId, result);
      }
      fixtureResults.push({
        id: fixtureId,
        status: "failed",
        freshEvaluationGenerated: Boolean(result?.freshEvaluationGenerated),
        evaluatorMode: result?.evaluatorMode,
        technicalScenario: summary?.technicalScenario,
        overallFit: summary?.overallFit,
        segment: summary?.segment,
        evidenceConfidence: summary?.evidenceConfidence,
        expectation,
        expected: expectation ? buildExpectedSummary(expectation) : undefined,
        failures: [firstFailureLine(error)],
        debugOutputPath,
        debug: result ? buildEvaluationDebugOutput(fixtureId, result) : undefined,
      });
      failures.push({ fixtureId, error });
      console.error(`▶ ${fixtureId}`);
      console.error("  fresh evaluation generated or fixture validation attempted");
      console.error("  assertions failed");
      console.error(error instanceof Error ? error.message : String(error));
    }
  }
  const runResult = writeRunResult({
    runId,
    startedAt,
    startedAtMs,
    passed,
    failed: failures.length,
    fixtureResults,
  });
  console.log(`NEDA regression run JSON written: ${runResult.filePath}`);
  printScoreDriftCliSummary(runResult.runResult);
  if (failures.length > 0) {
    throw new Error(
      `NEDA evaluation regression failed: ${failures.length}/${FIXTURE_IDS.length} fixtures failed.`
    );
  }
  return passed;
}

function readJson(filePath: string) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function formatRunId(startedAt: string) {
  return startedAt.replace(/\.\d{3}Z$/, "").replace(/:/g, "-");
}

function firstFailureLine(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message
      .split("\n")
      .map((line) => line.trim())
      .find(Boolean) ?? "Unknown regression assertion failure"
  );
}

function buildExpectedSummary(expectation: EvaluationExpectation) {
  return {
    technicalScenario: expectation.technicalScenario,
    overallFit: expectation.overallFit,
    allowedSegments: expectation.allowedSegments,
    forbiddenSegments: expectation.forbiddenSegments,
    evidenceConfidence: expectation.evidenceConfidence,
    requiredPhrases: expectation.requiredPhrases,
    requiredPhraseAtLeast: expectation.requiredPhraseAtLeast,
    forbiddenPhrases: expectation.forbiddenPhrases,
  };
}

function writeFailureDebugOutput(
  fixtureId: string,
  result: FreshDraftEvaluationResult
) {
  fs.mkdirSync(debugOutputDir, { recursive: true });
  const output = buildEvaluationDebugOutput(fixtureId, result);
  const filePath = path.join(debugOutputDir, `${fixtureId}.evaluation.json`);
  fs.writeFileSync(filePath, `${JSON.stringify(output, null, 2)}\n`);
  console.error(`  debug output written: ${filePath}`);
  return filePath;
}

function buildEvaluationDebugOutput(
  fixtureId: string,
  result: FreshDraftEvaluationResult
) {
  const evaluation = result.evaluation as any;
  const debug = result.debugJson as any;
  return {
    fixtureId,
    freshEvaluationGenerated: result.freshEvaluationGenerated,
    evaluatorMode: result.evaluatorMode,
    persisted: result.persisted,
    externalAiSkipped: result.externalAiSkipped,
    overallFit: evaluation.overallFit,
    segment: evaluation.segment,
    evidenceConfidence: evaluation.evidenceConfidence,
    scoreBreakdown: debug.scoreBreakdown ?? evaluation.scoreBreakdown,
    weightedCalculation: debug.weightedCalculation,
    detectedSignals: debug.detectedSignals,
    expectedStrongSignalsMatched: debug.expectedStrongSignalsMatched,
    weakSignalsDetected: debug.weakSignalsDetected,
    suppressedWeakSignals: debug.suppressedWeakSignals,
    miniVerification: {
      required: evaluation.miniVerificationRequired,
      priority: evaluation.miniVerificationPriority,
      reason: evaluation.miniVerificationReason,
      questions: evaluation.miniVerificationQuestions,
      status: evaluation.miniVerificationStatus,
      result: evaluation.miniVerificationResult,
      note: evaluation.miniVerificationNote,
    },
    dedupedVerificationQuestions: debug.dedupedVerificationQuestions,
    answerQualityGate: debug.answerQualityGate,
    motivationQualityGate: debug.motivationQualityGate,
    skillContext: debug.skillContext,
    candidateSkillProfile: debug.candidateSkillProfile,
    evaluation: {
      summary: evaluation.summary,
      strengths: evaluation.strengths,
      risks: evaluation.risks,
      interviewQuestions: evaluation.interviewQuestions,
      nedaCandidateCommentShort: evaluation.nedaCandidateCommentShort,
      nedaCandidateCommentDetailed: evaluation.nedaCandidateCommentDetailed,
      skillAreaScores: evaluation.skillAreaScores,
    },
  };
}

function writeRunResult({
  runId,
  startedAt,
  startedAtMs,
  passed,
  failed,
  fixtureResults,
}: {
  runId: string;
  startedAt: string;
  startedAtMs: number;
  passed: number;
  failed: number;
  fixtureResults: FixtureRunResult[];
}) {
  fs.mkdirSync(runsDir, { recursive: true });
  const finishedAtMs = Date.now();
  const baseRunResult: RegressionRunResult = {
    runId,
    startedAt,
    finishedAt: new Date(finishedAtMs).toISOString(),
    durationMs: finishedAtMs - startedAtMs,
    status: failed > 0 ? "failed" : "passed",
    summary: {
      total: FIXTURE_IDS.length,
      passed,
      failed,
    },
    command: "npm run test:neda",
    mode: "fresh-evaluation",
    fixtures: fixtureResults,
  };
  const baselineRun = findBaselineRun(runId, startedAt);
  const driftReport = buildScoreDriftReport({
    currentRun: baseRunResult,
    baselineRun,
  });
  const runResult: RegressionRunResult = {
    ...baseRunResult,
    scoreDriftSummary: driftReport.scoreDriftSummary,
    fixtureDrifts: driftReport.fixtureDrifts,
    markdownSummary: driftReport.markdownSummary,
    chatGptCopySummary: driftReport.chatGptCopySummary,
  };
  const filePath = path.join(runsDir, `${runId}-neda-regression.json`);
  fs.writeFileSync(filePath, `${JSON.stringify(runResult, null, 2)}\n`);
  return { filePath, runResult };
}

function findBaselineRun(currentRunId: string, currentStartedAt: string) {
  if (!fs.existsSync(runsDir)) return null;
  const explicitRunId = process.env.NEDA_BASELINE_RUN_ID?.trim();
  const candidates = fs
    .readdirSync(runsDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => {
      try {
        const parsed = readJson(path.join(runsDir, file)) as RegressionRunResult;
        return parsed?.runId ? parsed : null;
      } catch {
        return null;
      }
    })
    .filter((run): run is RegressionRunResult => Boolean(run));

  if (explicitRunId) {
    return (
      candidates.find((run) => run.runId === explicitRunId && run.runId !== currentRunId) ??
      null
    );
  }

  return (
    candidates
      .filter(
        (run) =>
          run.runId !== currentRunId &&
          run.status === "passed" &&
          String(run.startedAt ?? "") < currentStartedAt
      )
      .sort((a, b) =>
        String(b.startedAt ?? "").localeCompare(String(a.startedAt ?? ""))
      )[0] ?? null
  );
}

function printScoreDriftCliSummary(runResult: RegressionRunResult) {
  const drift = runResult.scoreDriftSummary;
  if (!drift) return;
  console.log(
    [
      `NEDA regression ${runResult.status}: ${runResult.summary.passed}/${runResult.summary.total}`,
      `Score drift: ${drift.riskLevel}`,
      `Baseline: ${drift.baselineRunId ?? "not available"}`,
      `Segment changes: ${drift.segmentChanges}`,
      `Max overall delta: ${drift.maxOverallDelta ?? "n/a"}`,
      `High risk drifts: ${drift.highRiskDrifts}`,
    ].join("\n")
  );
}

function normalizeFixtureCandidate(
  input: unknown,
  fixtureId: string
): CandidateApplication {
  const raw = input as Record<string, any>;
  const scenarioPackage = raw.scenarioPackage ?? {};
  const job = scenarioPackage.jobAnalysis ?? {};
  return {
    id: raw.id ?? `fixture-${fixtureId}`,
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageId: raw.scenarioPackageId ?? scenarioPackage.id,
    jobAnalysisId: raw.jobAnalysisId ?? job.id,
    fullName: raw.fullName ?? `Fixture ${fixtureId}`,
    email: raw.email ?? `${fixtureId}@example.com`,
    experienceLevel: raw.experienceLevel ?? job.seniority ?? "Junior",
    appliedAt: raw.appliedAt ?? "2026-06-08T00:00:00.000Z",
    selectedSkills: raw.selectedSkills ?? scenarioPackage.testedSkills ?? [],
    supportingSkills:
      raw.supportingSkills ?? scenarioPackage.supportingSkills ?? [],
    candidateSkillProfile: raw.candidateSkillProfile,
    scenarioPackage,
    dynamicScenarioAnswers: raw.dynamicScenarioAnswers ?? [],
    dynamicFollowUpAnswers: raw.dynamicFollowUpAnswers ?? [],
    englishQuestionSet: raw.englishQuestionSet ?? [],
    englishAnswers: raw.englishAnswers ?? [],
    scenario: raw.scenario ?? {
      problemAnalysis: "",
      debuggingApproach: "",
      proposedSolution: "",
      codeSnippet: "",
    },
    technicalFollowUp: raw.technicalFollowUp ?? {
      criticalDecision: "",
      tradeoffChoice: "",
      reproductionPlan: "",
      aiUsage: "",
    },
    githubProject: raw.githubProject ?? {
      repoUrl: "",
      note: "",
    },
    motivation: raw.motivation ?? "",
    workStyleAnswers: raw.workStyleAnswers ?? {},
    status: "submitted",
    evaluation: {} as CandidateApplication["evaluation"],
  };
}
