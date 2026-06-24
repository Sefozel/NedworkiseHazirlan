import assert from "node:assert/strict";
import type { FreshDraftEvaluationResult } from "@/lib/evaluation/run-draft-evaluation";

export type EvaluationExpectation = {
  id: string;
  technicalScenario: { min: number; max: number };
  overallFit: { min: number; max: number };
  allowedSegments?: string[];
  forbiddenSegments?: string[];
  evidenceConfidence?: string[];
  answerQualityGateInvalid?: boolean;
  answerQualityGateMissing?: boolean;
  strongSignalsEmpty?: boolean;
  expectedStrongSignalsMatchedEmpty?: boolean;
  requiredPhrases?: string[];
  requiredPhraseAtLeast?: { patterns: string[]; min: number };
  forbiddenPhrases?: Array<{ pattern: string; locations?: string[] }>;
  githubContributionWeight?: number;
  githubScore?: { min: number; max: number };
  githubContribution?: number;
  motivationScore?: { min: number; max: number };
  motivationContribution?: number;
  englishFitScore?: { min: number; max: number };
  englishFitContribution?: { min: number; max: number };
  englishFitEvidenceConfidence?: string[];
  miniVerificationRequired?: boolean;
  candidateSkillMatchMaxAbsImpact?: number;
  requiredCaps?: string[];
};

export type EvaluationSummary = {
  technicalScenario: number;
  overallFit: number;
  segment: string;
  evidenceConfidence: string;
};

const FORBIDDEN_INPUT_KEYS = new Set([
  "evaluation",
  "evaluationJson",
  "evaluationSource",
  "oldEvaluationJson",
  "rubricDebugJson",
  "debugJson",
  "scoreBreakdown",
  "overallFit",
  "segment",
  "evidenceConfidence",
  "detectedSignals",
  "expectedStrongSignalsMatched",
  "weightedCalculation",
  "candidateReport",
  "reportOutput",
]);

export function assertRawInputFixture(value: unknown, fixtureId: string) {
  const offenders: string[] = [];
  walkKeys(value, fixtureId, offenders);
  assert.equal(
    offenders.length,
    0,
    `${fixtureId} input fixture contains stored evaluation output keys: ${offenders.join(", ")}`
  );
}

export function summarizeResult(result: FreshDraftEvaluationResult): EvaluationSummary {
  const debug = result.debugJson as any;
  return {
    technicalScenario: Number(debug.scoreBreakdown?.technicalScenario?.score ?? 0),
    overallFit: result.evaluation.overallFit,
    segment: result.evaluation.segment,
    evidenceConfidence: result.evaluation.evidenceConfidence,
  };
}

export function assertFreshEvaluationResult(
  fixtureId: string,
  result: FreshDraftEvaluationResult,
  expectation: EvaluationExpectation
) {
  const summary = summarizeResult(result);
  const debug = result.debugJson as any;

  try {
    assert.equal(result.freshEvaluationGenerated, true);
    assert.equal(result.evaluatorMode, "pure");
    assert.equal(result.persisted, false);
    assert.equal(result.externalAiSkipped, true);
    assertRange(
      summary.technicalScenario,
      expectation.technicalScenario.min,
      expectation.technicalScenario.max,
      "technicalScenario"
    );
    assertRange(
      summary.overallFit,
      expectation.overallFit.min,
      expectation.overallFit.max,
      "overallFit"
    );
    if (expectation.allowedSegments?.length) {
      assert.ok(
        expectation.allowedSegments.includes(summary.segment),
        `segment expected one of ${JSON.stringify(expectation.allowedSegments)}, got ${summary.segment}`
      );
    }
    if (expectation.forbiddenSegments?.length) {
      assert.ok(
        !expectation.forbiddenSegments.includes(summary.segment),
        `segment must not be one of ${JSON.stringify(expectation.forbiddenSegments)}, got ${summary.segment}`
      );
    }
    if (expectation.evidenceConfidence?.length) {
      assert.ok(
        expectation.evidenceConfidence.includes(summary.evidenceConfidence),
        `evidenceConfidence expected one of ${JSON.stringify(expectation.evidenceConfidence)}, got ${summary.evidenceConfidence}`
      );
    }
    if (expectation.answerQualityGateInvalid !== undefined) {
      assert.equal(
        Boolean(debug.answerQualityGate?.invalid),
        expectation.answerQualityGateInvalid,
        "answerQualityGate.invalid mismatch"
      );
    }
    if (expectation.answerQualityGateMissing !== undefined) {
      assert.equal(
        Boolean(debug.answerQualityGate?.missing),
        expectation.answerQualityGateMissing,
        "answerQualityGate.missing mismatch"
      );
    }
    if (expectation.strongSignalsEmpty) {
      assert.deepEqual(debug.detectedSignals?.strongSignals ?? [], []);
    }
    if (expectation.expectedStrongSignalsMatchedEmpty) {
      assert.deepEqual(debug.expectedStrongSignalsMatched ?? [], []);
    }
    for (const cap of expectation.requiredCaps ?? []) {
      assert.ok(
        JSON.stringify(debug).includes(cap),
        `required cap/debug marker not found: ${cap}`
      );
    }
    if (expectation.githubContributionWeight !== undefined) {
      assert.equal(
        debug.weightedCalculation?.githubEvidence?.weight,
        expectation.githubContributionWeight,
        "GitHub contribution weight mismatch"
      );
    }
    if (expectation.githubScore) {
      assertRange(
        Number(debug.scoreBreakdown?.githubEvidence?.score ?? 0),
        expectation.githubScore.min,
        expectation.githubScore.max,
        "githubEvidence.score"
      );
    }
    if (expectation.githubContribution !== undefined) {
      assert.equal(
        Number(debug.weightedCalculation?.githubEvidence?.contribution ?? 0),
        expectation.githubContribution,
        "GitHub contribution mismatch"
      );
    }
    if (expectation.motivationScore) {
      assertRange(
        Number(debug.scoreBreakdown?.motivation?.score ?? 0),
        expectation.motivationScore.min,
        expectation.motivationScore.max,
        "motivation.score"
      );
    }
    if (expectation.motivationContribution !== undefined) {
      assert.equal(
        Number(debug.weightedCalculation?.motivation?.contribution ?? 0),
        expectation.motivationContribution,
        "Motivation contribution mismatch"
      );
    }
    if (expectation.englishFitScore) {
      assertRange(
        Number(debug.scoreBreakdown?.englishFit?.score ?? 0),
        expectation.englishFitScore.min,
        expectation.englishFitScore.max,
        "englishFit.score"
      );
    }
    if (expectation.englishFitContribution) {
      assertRange(
        Number(debug.weightedCalculation?.englishFit?.contribution ?? 0),
        expectation.englishFitContribution.min,
        expectation.englishFitContribution.max,
        "englishFit.contribution"
      );
    }
    if (expectation.englishFitEvidenceConfidence?.length) {
      assert.ok(
        expectation.englishFitEvidenceConfidence.includes(
          String(debug.scoreBreakdown?.englishFit?.evidenceConfidence ?? "")
        ),
        `englishFit.evidenceConfidence expected one of ${JSON.stringify(expectation.englishFitEvidenceConfidence)}, got ${debug.scoreBreakdown?.englishFit?.evidenceConfidence}`
      );
    }
    if (expectation.miniVerificationRequired !== undefined) {
      assert.equal(
        Boolean(result.evaluation.miniVerificationRequired),
        expectation.miniVerificationRequired,
        "miniVerificationRequired mismatch"
      );
    }
    if (expectation.candidateSkillMatchMaxAbsImpact !== undefined) {
      const impact = Number(
        debug.candidateSkillProfile?.scoreImpact ??
          debug.weightedCalculation?.candidateSkillMatchBoost ??
          0
      );
      assert.ok(
        Math.abs(impact) <= expectation.candidateSkillMatchMaxAbsImpact,
        `candidate skill match impact expected <= ${expectation.candidateSkillMatchMaxAbsImpact}, got ${impact}`
      );
    }
    const searchableText = collectSearchText(result);
    for (const phrase of expectation.requiredPhrases ?? []) {
      assert.match(searchableText, new RegExp(phrase, "i"));
    }
    if (expectation.requiredPhraseAtLeast) {
      const matches = expectation.requiredPhraseAtLeast.patterns.filter((pattern) =>
        new RegExp(pattern, "i").test(searchableText)
      );
      assert.ok(
        matches.length >= expectation.requiredPhraseAtLeast.min,
        `expected at least ${expectation.requiredPhraseAtLeast.min} required phrase matches, got ${matches.length}: ${JSON.stringify(matches)}`
      );
    }
    for (const forbidden of expectation.forbiddenPhrases ?? []) {
      const scoped = collectSearchText(result, forbidden.locations);
      assert.doesNotMatch(scoped, new RegExp(forbidden.pattern, "i"));
    }
  } catch (error) {
    const details = formatFailureDetails(fixtureId, expectation, summary, result);
    throw new Error(`${(error as Error).message}\n\n${details}`);
  }
}

export function formatPassedFixture(
  fixtureId: string,
  result: FreshDraftEvaluationResult
) {
  const summary = summarizeResult(result);
  return [
    `▶ ${fixtureId}`,
    "  pure evaluator mode",
    "  fresh evaluation generated",
    `  technicalScenario: ${summary.technicalScenario}`,
    `  overallFit: ${summary.overallFit}`,
    `  segment: ${summary.segment}`,
    `  evidenceConfidence: ${summary.evidenceConfidence}`,
    "  assertions passed",
  ].join("\n");
}

function assertRange(value: number, min: number, max: number, label: string) {
  assert.ok(value >= min && value <= max, `${label} expected ${min}-${max}, got ${value}`);
}

function walkKeys(value: unknown, path: string, offenders: string[]) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkKeys(item, `${path}[${index}]`, offenders));
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_INPUT_KEYS.has(key)) offenders.push(`${path}.${key}`);
    walkKeys(child, `${path}.${key}`, offenders);
  }
}

function collectSearchText(
  result: FreshDraftEvaluationResult,
  locations?: string[]
) {
  const evaluation = result.evaluation as any;
  const debug = result.debugJson as any;
  if (!locations?.length) {
    return [
      evaluation.summary,
      ...(evaluation.strengths ?? []),
      ...(evaluation.risks ?? []),
      ...(evaluation.interviewQuestions ?? []),
      ...(evaluation.miniVerificationQuestions ?? []),
      debug.weakSignalsDetected,
      debug.expectedStrongSignalsMatched,
      debug.detectedSignals,
    ]
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item ?? "")))
      .join("\n");
  }
  return locations
    .map((location) => readPath({ evaluation, debug }, location))
    .map((item) => (typeof item === "string" ? item : JSON.stringify(item ?? "")))
    .join("\n");
}

function readPath(root: Record<string, unknown>, path: string) {
  return path.split(".").reduce<unknown>((current, segment) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[segment];
  }, root);
}

function formatFailureDetails(
  fixtureId: string,
  expectation: EvaluationExpectation,
  summary: EvaluationSummary,
  result: FreshDraftEvaluationResult
) {
  const debug = result.debugJson as any;
  return [
    `❌ ${fixtureId}`,
    "",
    "Fresh evaluation generated: yes",
    `Evaluator mode: ${result.evaluatorMode}`,
    "",
    "Expected:",
    `  technicalScenario: ${expectation.technicalScenario.min}-${expectation.technicalScenario.max}`,
    `  overallFit: ${expectation.overallFit.min}-${expectation.overallFit.max}`,
    `  segment: ${JSON.stringify(expectation.allowedSegments ?? "not constrained")}`,
    "",
    "Received:",
    `  technicalScenario: ${summary.technicalScenario}`,
    `  overallFit: ${summary.overallFit}`,
    `  segment: ${summary.segment}`,
    `  evidenceConfidence: ${summary.evidenceConfidence}`,
    "",
    "Debug:",
    `  GitHub contribution weight: ${debug.weightedCalculation?.githubEvidence?.weight ?? "n/a"}`,
    `  answerQualityGate.invalid: ${Boolean(debug.answerQualityGate?.invalid)}`,
  ].join("\n");
}
