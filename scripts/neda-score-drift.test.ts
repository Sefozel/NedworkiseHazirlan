import assert from "node:assert/strict";
import { buildScoreDriftReport } from "../tests/evaluation/score-drift";

const baseFixtureDebug = {
  scoreBreakdown: {
    technicalScenario: { score: 70 },
    motivation: { score: 50, caps: [] },
    githubEvidence: { score: 0, caps: [] },
    workStyle: { score: 80 },
  },
  weightedCalculation: {
    motivation: { contribution: 5 },
    githubEvidence: { contribution: 0 },
    candidateSkillMatch: { contribution: 0 },
  },
  detectedSignals: { strongSignals: ["one"] },
  weakSignalsDetected: [],
};

function runWith(overrides: {
  previous?: Record<string, any>;
  current?: Record<string, any>;
  baselineFixtures?: any[];
  currentFixtures?: any[];
}) {
  return buildScoreDriftReport({
    baselineRun: {
      runId: "baseline",
      startedAt: "2026-06-08T00:00:00.000Z",
      status: "passed",
      summary: { total: 1, passed: 1, failed: 0 },
      fixtures:
        overrides.baselineFixtures ?? [
          {
            id: "fixture",
            status: "passed",
            overallFit: 60,
            segment: "C",
            evidenceConfidence: "MEDIUM",
            debug: baseFixtureDebug,
            ...overrides.previous,
          },
        ],
    },
    currentRun: {
      runId: "current",
      startedAt: "2026-06-09T00:00:00.000Z",
      status: "passed",
      summary: { total: 1, passed: 1, failed: 0 },
      fixtures:
        overrides.currentFixtures ?? [
          {
            id: "fixture",
            status: "passed",
            overallFit: 60,
            segment: "C",
            evidenceConfidence: "MEDIUM",
            debug: baseFixtureDebug,
            ...overrides.current,
          },
        ],
    },
  });
}

{
  const report = buildScoreDriftReport({
    baselineRun: null,
    currentRun: {
      runId: "current",
      startedAt: "2026-06-09T00:00:00.000Z",
      status: "passed",
      summary: { total: 1, passed: 1, failed: 0 },
      fixtures: [{ id: "fixture", status: "passed", overallFit: 60 }],
    },
  });
  assert.equal(report.scoreDriftSummary.baselineAvailable, false);
  assert.equal(report.scoreDriftSummary.riskLevel, "UNKNOWN");
}

{
  const report = runWith({});
  assert.equal(report.scoreDriftSummary.riskLevel, "LOW");
  assert.equal(report.fixtureDrifts[0].driftRisk, "LOW");
  assert.equal(report.scoreDriftSummary.changedFixtures, 0);
}

{
  const report = runWith({ current: { overallFit: 65 } });
  assert.equal(report.fixtureDrifts[0].driftRisk, "MEDIUM");
}

{
  const report = runWith({ current: { segment: "B" } });
  assert.equal(report.fixtureDrifts[0].driftRisk, "HIGH");
}

{
  const report = runWith({
    baselineFixtures: [],
    currentFixtures: [{ id: "new_fixture", status: "passed", overallFit: 70 }],
  });
  assert.equal(report.fixtureDrifts[0].status, "new_fixture");
  assert.equal(report.fixtureDrifts[0].driftRisk, "INFO");
}

{
  const report = runWith({
    baselineFixtures: [
      { id: "removed_fixture", status: "passed", overallFit: 70 },
    ],
    currentFixtures: [],
  });
  assert.equal(report.fixtureDrifts[0].status, "removed_fixture");
  assert.equal(report.fixtureDrifts[0].driftRisk, "MEDIUM");
}

{
  const report = runWith({
    previous: {
      debug: {
        ...baseFixtureDebug,
        scoreBreakdown: {
          ...baseFixtureDebug.scoreBreakdown,
          githubEvidence: { score: 21 },
        },
        weightedCalculation: {
          ...baseFixtureDebug.weightedCalculation,
          githubEvidence: { contribution: 0 },
        },
      },
    },
    current: {
      debug: {
        ...baseFixtureDebug,
        scoreBreakdown: {
          ...baseFixtureDebug.scoreBreakdown,
          githubEvidence: { score: 0 },
        },
        weightedCalculation: {
          ...baseFixtureDebug.weightedCalculation,
          githubEvidence: { contribution: 0 },
        },
      },
    },
  });
  assert.match(report.fixtureDrifts[0].likelyReason, /GitHub\/project evidence/);
}

{
  const report = runWith({
    previous: {
      debug: {
        ...baseFixtureDebug,
        scoreBreakdown: {
          ...baseFixtureDebug.scoreBreakdown,
          motivation: { score: 6 },
        },
        weightedCalculation: {
          ...baseFixtureDebug.weightedCalculation,
          motivation: { contribution: 0.6 },
        },
      },
    },
    current: {
      debug: {
        ...baseFixtureDebug,
        scoreBreakdown: {
          ...baseFixtureDebug.scoreBreakdown,
          motivation: { score: 0 },
        },
        weightedCalculation: {
          ...baseFixtureDebug.weightedCalculation,
          motivation: { contribution: 0 },
        },
      },
    },
  });
  assert.match(report.fixtureDrifts[0].likelyReason, /Motivation contribution/);
}

console.log("neda-score-drift: ok");
