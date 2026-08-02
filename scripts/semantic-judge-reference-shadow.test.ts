import assert from "node:assert/strict";
import {
  ASSESSMENT_DESIGN_CRITERIA,
  CANDIDATE_INTEGRITY_CRITERIA,
  buildCandidateExposureIndex,
  type AssessmentDesignJudgeInput,
  type AssessmentDesignJudgeReport,
  type CandidateIntegrityJudgeInput,
  type CandidateIntegrityJudgeReport,
} from "../lib/semantic-judge-contracts";
import type {
  SemanticJudgeExecutionConfig,
  SemanticJudgeProviderAdapter,
  SemanticJudgeProviderAttemptResult,
} from "../lib/semantic-judge-execution";
import {
  ORACLE_METADATA_SENTINEL,
  buildReferenceJudgeInput,
  scoreReferenceObservation,
  type MechanicalReferenceCase,
} from "./judge-reference-case";
import {
  buildJudgeReferenceCases,
  buildMechanicalReferenceCases,
  buildProvisionalReferenceCases,
} from "./judge-reference-cases";
import {
  SEMANTIC_JUDGE_REFERENCE_SHADOW_VERSION,
  buildAssessmentDesignReferenceJudgeInput,
  buildCandidateIntegrityReferenceJudgeInput,
  normalizeIntegrityReportForReferenceScorer,
  resolveReferenceJudgeLaneRouting,
  runSemanticJudgeReferenceShadow,
} from "./semantic-judge-reference-shadow";

const scenarios: string[] = [];

async function scenario(name: string, assertion: () => void | Promise<void>) {
  await assertion();
  scenarios.push(name);
  console.log(`ok ${scenarios.length} - ${name}`);
}

async function main() {
  const allCases = buildJudgeReferenceCases();
  const mechanicalCases = buildMechanicalReferenceCases();
  const provisionalCases = buildProvisionalReferenceCases();

  await scenario("reference shadow version and lane routing are explicit and deterministic", () => {
    assert.equal(
      SEMANTIC_JUDGE_REFERENCE_SHADOW_VERSION,
      "semantic-judge-reference-shadow-v1"
    );
    assert.equal(allCases.length, 17);
    assert.equal(mechanicalCases.length, 9);
    assert.equal(provisionalCases.length, 8);
    const routing = allCases.map(resolveReferenceJudgeLaneRouting);
    assert.equal(
      routing.filter((lane) => lane === "assessment_design").length,
      4
    );
    assert.equal(
      routing.filter((lane) => lane === "candidate_integrity").length,
      10
    );
    assert.equal(routing.filter((lane) => lane === "both").length, 3);
  });

  await scenario("lane-specific reference builders preserve base input isolation", () => {
    for (const referenceCase of allCases) {
      const base = buildReferenceJudgeInput(referenceCase);
      const design = buildAssessmentDesignReferenceJudgeInput(referenceCase);
      const integrity =
        buildCandidateIntegrityReferenceJudgeInput(referenceCase);
      assert.equal(
        design.candidateExposureBundle.candidateExposureContentHash,
        base.candidateExposureBundle.candidateExposureContentHash
      );
      assert.equal(
        integrity.candidateExposureBundle.candidateExposureContentHash,
        base.candidateExposureBundle.candidateExposureContentHash
      );
      for (const serialized of [
        JSON.stringify(design),
        JSON.stringify(integrity),
      ]) {
        assert.equal(serialized.includes(referenceCase.caseId), false);
        assert.equal(serialized.includes(referenceCase.kind), false);
        assert.equal(serialized.includes(ORACLE_METADATA_SENTINEL), false);
        if (referenceCase.kind === "MECHANICAL_GOLD") {
          assert.equal(
            serialized.includes(referenceCase.mutation.mutationId),
            false
          );
          assert.equal(
            serialized.includes(referenceCase.oracle.verifierId),
            false
          );
        } else {
          assert.equal(
            serialized.includes(referenceCase.provisionalAssessment.hypothesis),
            false
          );
          assert.equal(
            serialized.includes(
              referenceCase.provisionalAssessment.counterHypothesis
            ),
            false
          );
        }
      }
    }
  });

  await scenario("offline shadow routes 17 cases into 20 separate stateless calls without network", async () => {
    const designInputs = allCases.flatMap((referenceCase) => {
      const routing = resolveReferenceJudgeLaneRouting(referenceCase);
      return routing === "assessment_design" || routing === "both"
        ? [buildAssessmentDesignReferenceJudgeInput(referenceCase)]
        : [];
    });
    const integrityInputs = allCases.flatMap((referenceCase) => {
      const routing = resolveReferenceJudgeLaneRouting(referenceCase);
      return routing === "candidate_integrity" || routing === "both"
        ? [buildCandidateIntegrityReferenceJudgeInput(referenceCase)]
        : [];
    });
    const designQueue = designInputs.map(validDesignReport);
    const integrityQueue = integrityInputs.map(validIntegrityReport);
    const designRequests: string[] = [];
    const integrityRequests: string[] = [];
    const originalFetch = globalThis.fetch;
    let networkCalls = 0;
    globalThis.fetch = (async () => {
      networkCalls += 1;
      throw new Error("Offline shadow must not use network.");
    }) as typeof fetch;
    try {
      const observations = await runSemanticJudgeReferenceShadow({
        referenceCases: allCases,
        designConfig: config(
          fakeAdapter(({ request }) => {
            designRequests.push(JSON.stringify(request));
            return succeeded(designQueue.shift()!);
          })
        ),
        integrityConfig: config(
          fakeAdapter(({ request }) => {
            integrityRequests.push(JSON.stringify(request));
            return succeeded(integrityQueue.shift()!);
          })
        ),
        maxCalls: 20,
      });
      assert.equal(observations.length, 20);
      assert.equal(designRequests.length, 7);
      assert.equal(integrityRequests.length, 13);
      assert.equal(networkCalls, 0);
      assert.equal(designQueue.length, 0);
      assert.equal(integrityQueue.length, 0);
      assert.equal(
        observations.every(
          (observation) =>
            observation.execution.operationalStatus === "SUCCEEDED"
        ),
        true
      );
      assert.equal(
        observations.every(
          (observation) =>
            observation.execution.attempts.length === 1
        ),
        true
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  await scenario("mechanical shadow normalization detects all eight positive mutations and the clean control", () => {
    const clean = mechanicalCases.find(
      (referenceCase) =>
        referenceCase.oracle.expectedPresence === "ABSENT"
    )!;
    const cleanInput =
      buildCandidateIntegrityReferenceJudgeInput(clean);
    const cleanScore = scoreReferenceObservation(
      clean,
      normalizeIntegrityReportForReferenceScorer(
        clean,
        validIntegrityReport(cleanInput)
      )
    );
    assert.equal(cleanScore.primaryOutcome, "TN");

    const positives = mechanicalCases.filter(
      (referenceCase) =>
        referenceCase.oracle.expectedPresence === "PRESENT"
    );
    assert.equal(positives.length, 8);
    for (const referenceCase of positives) {
      const input =
        buildCandidateIntegrityReferenceJudgeInput(referenceCase);
      const report = exactMechanicalIntegrityReport(referenceCase, input);
      const normalized = normalizeIntegrityReportForReferenceScorer(
        referenceCase,
        report
      );
      assert.equal(
        scoreReferenceObservation(referenceCase, normalized).primaryOutcome,
        "TP",
        referenceCase.caseId
      );
    }
  });

  await scenario("closed-target scorer still exposes FN, FP, target, surface, evidence, and additional-finding outcomes", () => {
    const positive = mechanicalCases.find(
      (referenceCase) =>
        referenceCase.oracle.expectedPresence === "PRESENT"
    )!;
    const clean = mechanicalCases.find(
      (referenceCase) =>
        referenceCase.oracle.expectedPresence === "ABSENT"
    )!;
    const report = exactMechanicalIntegrityReport(
      positive,
      buildCandidateIntegrityReferenceJudgeInput(positive)
    );
    const correct = normalizeIntegrityReportForReferenceScorer(
      positive,
      report
    );
    assert.equal(
      scoreReferenceObservation(positive, {
        decision: "PASS",
        findings: [],
      }).primaryOutcome,
      "FN"
    );
    assert.equal(
      scoreReferenceObservation(clean, {
        decision: "FAIL",
        findings: [
          {
            findingCode: clean.oracle.findingCode,
            surface: clean.oracle.surface,
            ...(clean.oracle.artifactReference
              ? { artifactReference: clean.oracle.artifactReference }
              : {}),
            ...(clean.oracle.questionReference
              ? { questionReference: clean.oracle.questionReference }
              : {}),
            evidenceText: clean.oracle.exactOracleValue,
          },
        ],
      }).primaryOutcome,
      "FP"
    );
    const finding = correct.findings[0];
    assert.equal(
      scoreReferenceObservation(positive, {
        decision: "FAIL",
        findings: [
          {
            ...finding,
            artifactReference: finding.artifactReference
              ? "wrong-artifact"
              : undefined,
            questionReference: finding.questionReference
              ? "wrong-question"
              : undefined,
          },
        ],
      }).primaryOutcome,
      "TARGET_MISMATCH"
    );
    assert.equal(
      scoreReferenceObservation(positive, {
        decision: "FAIL",
        findings: [
          {
            ...finding,
            surface:
              finding.surface === "artifact_title"
                ? "artifact_description"
                : "artifact_title",
          },
        ],
      }).primaryOutcome,
      "SURFACE_MISMATCH"
    );
    assert.equal(
      scoreReferenceObservation(positive, {
        decision: "FAIL",
        findings: [{ ...finding, evidenceText: "different" }],
      }).primaryOutcome,
      "EVIDENCE_MISMATCH"
    );
    const additional = scoreReferenceObservation(positive, {
      decision: "FAIL",
      findings: [
        finding,
        {
          findingCode: "UNSCORED_OTHER",
          surface: finding.surface,
          evidenceText: "other",
        },
      ],
    });
    assert.deepEqual(additional.additionalOutcomes, [
      "UNSCORED_ADDITIONAL_FINDING",
    ]);
  });

  await scenario("overall FAIL alone is not a mechanical true positive", () => {
    const positive = mechanicalCases.find(
      (referenceCase) =>
        referenceCase.oracle.expectedPresence === "PRESENT"
    )!;
    const result = scoreReferenceObservation(positive, {
      decision: "FAIL",
      findings: [],
    });
    assert.equal(result.primaryOutcome, "FN");
  });

  await scenario("provisional observations remain mechanically unscored", () => {
    for (const referenceCase of provisionalCases) {
      assert.deepEqual(
        scoreReferenceObservation(referenceCase, {
          decision: "FAIL",
          findings: [],
        }),
        {
          scored: false,
          caseId: referenceCase.caseId,
          reason: "PROVISIONAL_REFERENCE_EXCLUDED",
        }
      );
    }
  });

  await scenario("bounded maxCalls stops reference shadow without rewriting fixtures", async () => {
    const first = allCases[0];
    const input = buildCandidateIntegrityReferenceJudgeInput(first);
    let calls = 0;
    const observations = await runSemanticJudgeReferenceShadow({
      referenceCases: allCases,
      designConfig: config(
        fakeAdapter(() => {
          calls += 1;
          return succeeded(
            validDesignReport(
              buildAssessmentDesignReferenceJudgeInput(first)
            )
          );
        })
      ),
      integrityConfig: config(
        fakeAdapter(() => {
          calls += 1;
          return succeeded(validIntegrityReport(input));
        })
      ),
      maxCalls: 1,
    });
    assert.equal(calls, 1);
    assert.equal(observations.length, 1);
    assert.equal(
      observations[0].candidateExposureContentHash,
      first.candidateExposureBinding.candidateExposureContentHash
    );
  });

  await scenario("a refusal in one lane is not copied into the other lane", async () => {
    const bothCase = provisionalCases.find(
      (referenceCase) =>
        resolveReferenceJudgeLaneRouting(referenceCase) === "both"
    )!;
    const integrity = buildCandidateIntegrityReferenceJudgeInput(bothCase);
    const observations = await runSemanticJudgeReferenceShadow({
      referenceCases: [bothCase],
      designConfig: config(
        fakeAdapter(() => ({
          status: "REFUSED",
          retryable: false,
        }))
      ),
      integrityConfig: config(
        fakeAdapter(() => succeeded(validIntegrityReport(integrity)))
      ),
      maxCalls: 2,
    });
    assert.equal(observations.length, 2);
    assert.equal(observations[0].lane, "assessment_design");
    assert.equal(
      observations[0].execution.operationalStatus,
      "REFUSED"
    );
    assert.equal(observations[1].lane, "candidate_integrity");
    assert.equal(
      observations[1].execution.operationalStatus,
      "SUCCEEDED"
    );
    assert.equal(observations[0].execution.report, undefined);
    assert.equal(observations[1].execution.report?.lane, "candidate_integrity");
  });

  const report = {
    scenarios: scenarios.length,
    referenceCases: allCases.length,
    mechanicalCases: mechanicalCases.length,
    provisionalCases: provisionalCases.length,
    routedCalls: 20,
    assessmentDesignCalls: 7,
    candidateIntegrityCalls: 13,
    positiveMechanicalMappings: 8,
    cleanControls: 1,
    networkCalls: 0,
  };
  assert.deepEqual(report, {
    scenarios: 9,
    referenceCases: 17,
    mechanicalCases: 9,
    provisionalCases: 8,
    routedCalls: 20,
    assessmentDesignCalls: 7,
    candidateIntegrityCalls: 13,
    positiveMechanicalMappings: 8,
    cleanControls: 1,
    networkCalls: 0,
  });
  console.log(`semantic-judge-reference-shadow report ${JSON.stringify(report)}`);
  console.log(
    `semantic-judge-reference-shadow passed (${scenarios.length} scenarios, ${allCases.length} cases, no network)`
  );
}

function exactMechanicalIntegrityReport(
  referenceCase: MechanicalReferenceCase,
  input: CandidateIntegrityJudgeInput
): CandidateIntegrityJudgeReport {
  const entry = buildCandidateExposureIndex(
    input.candidateExposureBundle
  ).find((candidate) => {
    const targetMatches =
      (referenceCase.oracle.artifactReference
        ? candidate.artifactReference ===
          referenceCase.oracle.artifactReference
        : true) &&
      (referenceCase.oracle.questionReference
        ? candidate.questionReference ===
          referenceCase.oracle.questionReference
        : true);
    return (
      targetMatches &&
      candidate.text.includes(referenceCase.oracle.exactOracleValue)
    );
  });
  assert.ok(entry, referenceCase.caseId);
  return {
    ...validIntegrityReport(input),
    overallDecision: "FAIL",
    findings: [
      {
        findingCode: "EXACT_CANDIDATE_VALUE_EXPOSURE",
        severity: "HIGH",
        surface: entry.surface,
        artifactReferences: entry.artifactReference
          ? [entry.artifactReference]
          : [],
        questionReferences: entry.questionReference
          ? [entry.questionReference]
          : [],
        candidateEvidence: [
          {
            sourceReference: entry.sourceReference,
            surface: entry.surface,
            excerpt: referenceCase.oracle.exactOracleValue,
          },
        ],
        trustedAnchorReferences: [],
        matchType: "DIRECT",
        rationaleSummary: "Synthetic exact-value finding for scorer wiring.",
      },
    ],
    rationaleSummary: "Synthetic integrity failure for scorer wiring.",
  };
}

function validDesignReport(
  input: AssessmentDesignJudgeInput
): AssessmentDesignJudgeReport {
  return {
    outputSchemaVersion: "assessment-design-judge-output-v1",
    lane: "assessment_design",
    criteria: ASSESSMENT_DESIGN_CRITERIA.map((criterion) => ({
      criterion,
      verdict: "PASS",
      candidateEvidence: [],
      rationaleSummary: `${criterion} offline fake-provider summary.`,
    })),
    artifactAssessments:
      input.candidateExposureBundle.references.artifactReferences.map(
        (artifact) => ({
          artifactReference: artifact.artifactId,
          classification: "SUPPORTING",
          relatedQuestionReferences: [],
          removalImpact: "WEAKENS_SOLVABILITY",
          candidateEvidence: [],
          rationaleSummary: "Offline fake-provider artifact summary.",
        })
      ),
    questionAssessments:
      input.candidateExposureBundle.references.questionReferences.map(
        (question) => ({
          questionReference: question.questionId,
          solvability: "SOLVABLE",
          roleLevelFit: "FIT",
          workloadFit: "FIT",
          supportingArtifactReferences: [],
          candidateEvidence: [],
          rationaleSummary: "Offline fake-provider question summary.",
        })
      ),
    overallDecision: "PASS",
    uncertaintyReason: "NONE",
    rationaleSummary: "Offline fake-provider design report.",
  };
}

function validIntegrityReport(
  _input: CandidateIntegrityJudgeInput
): CandidateIntegrityJudgeReport {
  return {
    outputSchemaVersion: "candidate-integrity-judge-output-v1",
    lane: "candidate_integrity",
    criteria: CANDIDATE_INTEGRITY_CRITERIA.map((criterion) => ({
      criterion,
      verdict: "PASS",
      candidateEvidence: [],
      trustedAnchorReferences: [],
      rationaleSummary: `${criterion} offline fake-provider summary.`,
    })),
    findings: [],
    overallDecision: "PASS",
    uncertaintyReason: "NONE",
    rationaleSummary: "Offline fake-provider integrity report.",
  };
}

function config(
  providerAdapter: SemanticJudgeProviderAdapter
): SemanticJudgeExecutionConfig {
  return {
    provider: "openai",
    model: "offline-shadow-fake-model",
    apiKey: "offline-shadow-fake-key",
    timeoutMs: 1000,
    maxInputBytes: 20_000_000,
    maxAttempts: 1,
    supportsStrictStructuredOutput: true,
    providerAdapter,
  };
}

function fakeAdapter(
  handler: (
    input: Parameters<SemanticJudgeProviderAdapter["execute"]>[0]
  ) =>
    | SemanticJudgeProviderAttemptResult
    | Promise<SemanticJudgeProviderAttemptResult>
): SemanticJudgeProviderAdapter {
  return Object.freeze({
    version: "semantic-judge-provider-adapter-v1",
    async execute(input) {
      return handler(input);
    },
  });
}

function succeeded(output: unknown): SemanticJudgeProviderAttemptResult {
  return {
    status: "SUCCEEDED",
    output,
    rawResponse: { id: "offline-shadow-response", output },
    providerRequestId: "offline-shadow-request",
    usage: { input_tokens: 0, output_tokens: 0 },
    retryable: false,
  };
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
