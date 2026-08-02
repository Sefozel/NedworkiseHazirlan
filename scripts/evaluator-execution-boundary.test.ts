import assert from "node:assert/strict";
import {
  EVALUATOR_REQUIRED_ACTION,
  EvaluatorExecutionBoundaryError,
  adaptLegacyEvaluatorV2ForRead,
  evaluatorContractUnavailableResponse,
  executeSectionScopedEvaluation,
  stableDedupeEvaluatorStrings,
} from "../lib/evaluator-execution-boundary";
import { runFreshDraftEvaluation } from "../lib/evaluation/run-draft-evaluation";
import type { CandidateApplication } from "../types";

const candidatePack = {
  version: "scenario-work-pack-v2",
  caseId: "case-1",
  caseHash: "case-hash-12345678",
  packHash: "candidate-pack-hash-12345678",
  artifacts: [
    {
      id: "A1",
      type: "state_cards",
      candidateVisible: true,
      content: {
        stateCards: [{ currentBehavior: "Panel remains closed." }],
      },
    },
    {
      id: "A2",
      type: "source_code",
      candidateVisible: true,
      content: { language: "typescript", code: "export const state = 1;" },
    },
    {
      id: "A3",
      type: "data_table",
      candidateVisible: true,
      content: {
        tableName: "operations",
        columns: [{ id: "status", label: "Status" }],
        rows: [{ cells: [{ columnId: "status", cellValue: "DELAYED" }] }],
      },
    },
  ],
  answerSections: [
    { id: "Q1", relevantArtifactIds: ["A1"] },
    { id: "Q2", relevantArtifactIds: ["A2"] },
    { id: "Q3", relevantArtifactIds: ["A3"] },
  ],
};

const evaluatorPackV3 = {
  version: "scenario-work-pack-evaluation-v3",
  evaluatorContractVersion: "evaluator-integrity-v1",
  caseId: candidatePack.caseId,
  caseHash: candidatePack.caseHash,
  candidatePackHash: candidatePack.packHash,
  acceptableAlternatives: ["Alternative A"],
  packageLevelGuidance: {
    strongSignals: ["__GLOBAL_STRONG_MUST_NOT_REACH_PROVIDER__"],
  },
  answerSectionRubric: [
    {
      answerSectionId: "Q1",
      measuredCapabilityIds: ["diagnosis"],
      criteria: [
        {
          id: "Q1-C1",
          capabilityId: "diagnosis",
          evidenceRefs: [{ artifactId: "A1", fieldId: "currentBehavior" }],
          strongSignal: "__Q1_STRONG__",
          weakSignal: "__Q1_WEAK__",
          disqualifyingError: "__Q1_FAILURE__",
        },
      ],
    },
    {
      answerSectionId: "Q2",
      measuredCapabilityIds: ["accessibility"],
      criteria: [
        {
          id: "Q2-C1",
          capabilityId: "accessibility",
          evidenceRefs: [{ artifactId: "A2", fieldId: "code" }],
          strongSignal: "__Q2_STRONG__",
          weakSignal: "__Q2_WEAK__",
          disqualifyingError: "__Q2_FAILURE__",
        },
      ],
    },
    {
      answerSectionId: "Q3",
      measuredCapabilityIds: ["prioritization"],
      criteria: [
        {
          id: "Q3-C1",
          capabilityId: "prioritization",
          evidenceRefs: [{ artifactId: "A3", fieldId: "status" }],
          strongSignal: "__Q3_STRONG__",
          weakSignal: "__Q3_WEAK__",
          disqualifyingError: "__Q3_FAILURE__",
        },
      ],
    },
  ],
  artifactEvidenceMap: [
    {
      artifactId: "A1",
      expectedUse: "Q1 evidence",
      visibleFieldIds: ["currentBehavior"],
      answerSectionIds: ["Q1"],
    },
    {
      artifactId: "A2",
      expectedUse: "Q2 evidence",
      visibleFieldIds: ["code"],
      answerSectionIds: ["Q2"],
    },
    {
      artifactId: "A3",
      expectedUse: "Q3 evidence",
      visibleFieldIds: ["status"],
      answerSectionIds: ["Q3"],
    },
  ],
  hiddenAnomalies: ["__HIDDEN_MUST_NOT_REACH_PROVIDER__"],
};

function answer(answerSectionId: string) {
  return {
    answerSectionId,
    candidatePackHash: candidatePack.packHash,
    value: `${answerSectionId} candidate answer`,
    parts: { evidence: `${answerSectionId} evidence` },
  };
}

async function assertSectionIsolation(
  answerSectionId: "Q1" | "Q2" | "Q3",
  expectedArtifactId: string,
  forbiddenSectionIds: string[]
) {
  let calls = 0;
  const result = await executeSectionScopedEvaluation({
    evaluatorPack: evaluatorPackV3,
    candidatePack,
    candidateAnswer: answer(answerSectionId),
    evaluate: async (providerInput) => {
      calls += 1;
      const serialized = JSON.stringify(providerInput);
      assert.equal(providerInput.answerSectionId, answerSectionId);
      assert.equal(providerInput.sectionRubric.answerSectionId, answerSectionId);
      assert.deepEqual(
        providerInput.evidenceMap.map((entry) => entry.artifactId),
        [expectedArtifactId]
      );
      assert.equal(providerInput.candidatePackHash, candidatePack.packHash);
      assert.doesNotMatch(
        serialized,
        /__GLOBAL_STRONG_MUST_NOT_REACH_PROVIDER__|__HIDDEN_MUST_NOT_REACH_PROVIDER__/
      );
      for (const forbiddenSectionId of forbiddenSectionIds) {
        assert.doesNotMatch(serialized, new RegExp(`__${forbiddenSectionId}_`));
      }
      return { ok: true, section: answerSectionId };
    },
  });
  assert.equal(calls, 1);
  assert.deepEqual(result, { ok: true, section: answerSectionId });
}

async function assertFailClosed(
  evaluatorPack: unknown,
  expectedCode:
    | "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE"
    | "EVALUATOR_CONTRACT_UNAVAILABLE",
  candidateAnswer = answer("Q1")
) {
  let calls = 0;
  await assert.rejects(
    () =>
      executeSectionScopedEvaluation({
        evaluatorPack,
        candidatePack,
        candidateAnswer,
        evaluate: async () => {
          calls += 1;
          return { ok: true };
        },
      }),
    (error: unknown) => {
      assert.ok(error instanceof EvaluatorExecutionBoundaryError);
      assert.equal(error.code, expectedCode);
      assert.deepEqual(evaluatorContractUnavailableResponse(error), {
        code: expectedCode,
        requiredAction: EVALUATOR_REQUIRED_ACTION,
      });
      return true;
    }
  );
  assert.equal(calls, 0, "provider must not run for an invalid contract");
}

async function main() {
  assert.throws(
    () =>
      runFreshDraftEvaluation({
        applicationSource: "READY_SCENARIO_PACKAGE",
        scenarioPackageId: "package-requiring-v3",
      } as CandidateApplication),
    (error: unknown) => {
      assert.ok(error instanceof EvaluatorExecutionBoundaryError);
      assert.equal(error.code, "EVALUATOR_CONTRACT_UNAVAILABLE");
      return true;
    },
    "the legacy generic draft engine must not score a package application"
  );
  await assertSectionIsolation("Q1", "A1", ["Q2", "Q3"]);
  await assertSectionIsolation("Q2", "A2", ["Q1", "Q3"]);
  await assertSectionIsolation("Q3", "A3", ["Q1", "Q2"]);

  await assertFailClosed(
    {
      ...evaluatorPackV3,
      answerSectionRubric: evaluatorPackV3.answerSectionRubric.filter(
        (rubric) => rubric.answerSectionId !== "Q1"
      ),
    },
    "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE"
  );
  await assertFailClosed(
    {
      ...evaluatorPackV3,
      answerSectionRubric: [
        ...evaluatorPackV3.answerSectionRubric,
        evaluatorPackV3.answerSectionRubric[0],
      ],
    },
    "EVALUATOR_SECTION_RUBRIC_UNAVAILABLE"
  );
  await assertFailClosed(
    evaluatorPackV3,
    "EVALUATOR_CONTRACT_UNAVAILABLE",
    { ...answer("Q1"), candidatePackHash: "stale-pack-hash" }
  );
  await assertFailClosed(
    {
      ...evaluatorPackV3,
      answerSectionRubric: evaluatorPackV3.answerSectionRubric.map((rubric) =>
        rubric.answerSectionId === "Q1"
          ? {
              ...rubric,
              criteria: rubric.criteria.map((criterion) => ({
                ...criterion,
                evidenceRefs: [
                  { artifactId: "A2", fieldId: "unrelatedField" },
                ],
              })),
            }
          : rubric
      ),
    },
    "EVALUATOR_CONTRACT_UNAVAILABLE"
  );
  await assertFailClosed(
    {
      ...evaluatorPackV3,
      answerSectionRubric: evaluatorPackV3.answerSectionRubric.map((rubric) =>
        rubric.answerSectionId === "Q1"
          ? {
              ...rubric,
              criteria: rubric.criteria.map((criterion) => ({
                ...criterion,
                evidenceRefs: [{ artifactId: "A1", fieldId: "trigger" }],
              })),
            }
          : rubric
      ),
    },
    "EVALUATOR_CONTRACT_UNAVAILABLE"
  );

  assert.deepEqual(
    stableDedupeEvaluatorStrings([
      "  First alternative. ",
      "first alternative",
      "FIRST—ALTERNATIVE!",
      "Second alternative",
    ]),
    ["First alternative.", "Second alternative"]
  );

  const legacy = {
    version: "scenario-work-pack-evaluation-v2",
    caseId: "legacy-case",
    caseHash: "legacy-case-hash",
    candidatePackHash: "legacy-pack-hash",
    acceptableAlternatives: [
      "Aynı kanıtla farklı sonuca ulaşabilir.",
      " aynı kanıtla farklı sonuca ulaşabilir ",
      "Başka bir güvenli yaklaşım.",
    ],
    answerSectionRubric: [
      {
        answerSectionId: "Q1",
        strongSignals: [
          "Erişilebilirlik riskini yalnız renk üzerinden okumaması",
        ],
        weakSignals: ["Genel yorum yapar fakat kanıt göstermez"],
      },
      {
        answerSectionId: "Q2",
        strongSignals: [
          "Erişilebilirlik riskini yalnız renk üzerinden okumaması",
        ],
        weakSignals: ["Genel yorum yapar fakat kanıt göstermez"],
      },
    ],
    failureModes: [
      "Erişilebilirlik riskini yalnızca renk ile sınırlı görmemek",
    ],
  };
  const before = JSON.stringify(legacy);
  const readiness = adaptLegacyEvaluatorV2ForRead(legacy);
  assert.equal(readiness.evaluatorIntegrityMode, "legacy_global_rubric");
  assert.equal(readiness.evaluatorReady, false);
  assert.equal(readiness.reason, "EVALUATOR_LEGACY_CONTRACT_UNSAFE");
  assert.equal(readiness.duplicateAlternativesRemoved, 1);
  assert.ok(readiness.contradictionCount >= 1);
  assert.ok(
    readiness.integrityIssueCodes.includes("EVALUATOR_RUBRIC_CONTRADICTION")
  );
  assert.equal(readiness.questionSpecificRubrics, null);
  assert.deepEqual(readiness.scoringBlock, {
    code: "EVALUATOR_CONTRACT_UNAVAILABLE",
    requiredAction: "REGENERATE_SCENARIO_PACKAGE",
  });
  assert.equal(
    (readiness.readOnlyEvaluatorPack.acceptableAlternatives as string[]).length,
    2
  );
  assert.equal(
    (readiness.readOnlyEvaluatorPack.answerSectionRubric as unknown[]).length,
    2,
    "read-time adapter must not synthesize or expand section rubrics"
  );
  assert.equal(JSON.stringify(legacy), before, "legacy input must not be mutated");

  await assertFailClosed(legacy, "EVALUATOR_CONTRACT_UNAVAILABLE");

  const nonContradictoryLegacy = adaptLegacyEvaluatorV2ForRead({
    ...legacy,
    failureModes: ["Aday candidate-visible olmayan completed result uydurur"],
  });
  assert.equal(nonContradictoryLegacy.contradictionCount, 0);
  assert.equal(
    nonContradictoryLegacy.evaluatorReady,
    false,
    "v2 global rubric must never silently become automated-scoring ready"
  );

  console.log("evaluator execution boundary tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
