import assert from "node:assert/strict";
import {
  compareApplicationSnapshotsForTest,
  shouldIncludeApplicationInDryRun,
} from "../lib/evaluation/application-reevaluation";

const baseStored = {
  overallFit: 13,
  segment: "D",
  evidenceConfidence: "LOW",
  technicalScenario: 6,
  evaluationSource: "RUBRIC_DRAFT",
  evaluationConfigVersion: "v1",
  updatedAt: "2026-06-09T08:00:00.000Z",
  createdAt: "2026-06-09T08:00:00.000Z",
  motivationScore: 6,
  motivationContribution: 0.6,
  githubScore: 21,
  githubContribution: 0,
  englishFitScore: 89,
  englishContribution: 4,
  skillConsistencyScore: 0,
  skillConsistencyContribution: 0,
  candidateSkillMatchContribution: 1,
  workStyleScore: 65,
  workStyleContribution: 3.25,
  ownershipScore: null,
  ownershipContribution: 0,
  weightedTotal: 13,
  weightedRawTotal: 9,
  baseTotalBeforeBoost: 8,
  caps: [],
  strongSignalsCount: 0,
  weakSignalsCount: 0,
  missingSignalsCount: 0,
};

const baseFresh = {
  ...baseStored,
  overallFit: 12,
  motivationScore: 0,
  motivationContribution: 0,
  githubScore: 0,
  weightedTotal: 12,
  weightedRawTotal: 8,
  baseTotalBeforeBoost: 7,
  evaluationSource: "fresh_dry_run",
  generatedAt: "2026-06-09T09:00:00.000Z",
};

{
  const result = compareApplicationSnapshotsForTest(baseStored, baseFresh);
  assert.equal(result.risk, "LOW");
  assert.equal(result.recommendedAction, "safe_to_update");
  assert.match(result.likelyReason, /Motivation guardrail changed/);
  assert.match(result.likelyReason, /GitHub\/project evidence display changed/);
  assert.equal(result.compatibilityWarnings.length, 0);
}

{
  const result = compareApplicationSnapshotsForTest(baseStored, {
    ...baseFresh,
    overallFit: 24,
  });
  assert.equal(result.risk, "HIGH");
}

{
  const result = compareApplicationSnapshotsForTest(baseStored, {
    ...baseFresh,
    segment: "C",
  });
  assert.equal(result.risk, "HIGH");
  assert.equal(result.recommendedAction, "do_not_update_without_review");
}

{
  const result = compareApplicationSnapshotsForTest(baseStored, {
    ...baseFresh,
    overallFit: 18,
  });
  assert.equal(result.risk, "MEDIUM");
  assert.equal(result.recommendedAction, "review_before_update");
}

{
  const result = compareApplicationSnapshotsForTest(baseStored, {
    ...baseStored,
    evaluationSource: "fresh_dry_run",
    generatedAt: "2026-06-09T09:00:00.000Z",
  });
  assert.equal(result.risk, "LOW");
  assert.equal(result.changeType, "unchanged");
}

{
  const result = compareApplicationSnapshotsForTest(
    {
      ...baseStored,
      overallFit: 82,
      segment: "A",
      evidenceConfidence: "HIGH",
      technicalScenario: 82,
    },
    {
      ...baseFresh,
      overallFit: 45,
      segment: "D",
      evidenceConfidence: "LOW",
      technicalScenario: 45,
    },
    {
      candidate: {
        scenario: {
          problemAnalysis: "Aday eski formda uzun teknik cevap yazmış görünüyor.",
          debuggingApproach: "",
          proposedSolution: "",
        },
      } as any,
      freshDebug: {
        answerQualityGate: {
          missing: true,
          reasonCode: "missing_technical_evidence",
        },
      },
    }
  );
  assert.equal(result.risk, "HIGH");
  assert.equal(result.recommendedAction, "do_not_update_without_review");
  assert.ok(
    result.compatibilityWarnings.some(
      (warning) => warning.code === "LEGACY_APPLICATION_FORMAT_MISMATCH"
    )
  );
  assert.ok(
    result.compatibilityWarnings.some(
      (warning) => warning.code === "ANSWER_QUALITY_GATE_CHANGED"
    )
  );
}

{
  const result = compareApplicationSnapshotsForTest(
    { ...baseStored, englishFitScore: null, englishContribution: null },
    { ...baseFresh, englishFitScore: null, englishContribution: null },
    {
      candidate: {
        englishAnswers: [],
        scenarioPackage: {
          englishRoleFit: {
            enabled: true,
            scoreImpact: "OVERALL_5",
            useCases: [],
            intensity: "STANDARD",
            voiceInterviewLanguageMode: "TURKISH",
          },
        },
      } as any,
    }
  );
  assert.equal(result.risk, "MEDIUM");
  assert.equal(result.recommendedAction, "review_before_update");
  assert.ok(
    result.compatibilityWarnings.some(
      (warning) => warning.code === "MODULE_ADDED_AFTER_APPLICATION"
    )
  );
  assert.ok(
    result.compatibilityWarnings.some(
      (warning) =>
        warning.code === "MODULE_REQUIRED_BUT_CANDIDATE_HAS_NO_ANSWERS"
    )
  );
}

{
  const result = compareApplicationSnapshotsForTest(
    { ...baseStored, motivationScore: null },
    { ...baseFresh, segment: "C", motivationScore: null }
  );
  assert.equal(result.risk, "HIGH");
  assert.equal(result.recommendedAction, "do_not_update_without_review");
  assert.ok(
    result.compatibilityWarnings.some(
      (warning) => warning.code === "COMPONENT_DATA_MISSING"
    )
  );
}

{
  const result = compareApplicationSnapshotsForTest(
    { ...baseStored, overallFit: 50, englishFitScore: null, englishContribution: null },
    { ...baseFresh, overallFit: 51, englishFitScore: null, englishContribution: null },
    {
      candidate: {
        englishAnswers: [],
        scenarioPackage: {
          englishRoleFit: {
            enabled: true,
            scoreImpact: "REPORT_ONLY",
            useCases: [],
            intensity: "SHORT",
            voiceInterviewLanguageMode: "TURKISH",
          },
        },
      } as any,
    }
  );
  assert.equal(result.risk, "MEDIUM");
  assert.equal(result.recommendedAction, "review_before_update");
}

{
  assert.equal(
    shouldIncludeApplicationInDryRun({
      archivedAt: new Date(),
      status: "ARCHIVED",
      excludedFromReevaluation: true,
      isTestApplication: false,
    }),
    false
  );
  assert.equal(
    shouldIncludeApplicationInDryRun({
      archivedAt: null,
      status: "evaluated",
      excludedFromReevaluation: false,
      isTestApplication: false,
    }),
    true
  );
}

console.log("neda-application-reevaluation: ok");
