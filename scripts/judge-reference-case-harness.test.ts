import assert from "node:assert/strict";
import {
  candidateExposureBundleSchema,
} from "../lib/candidate-exposure-bundle";
import {
  buildJudgeReferenceCases,
  buildMechanicalReferenceCases,
  buildProvisionalReferenceCases,
  PINNED_REFERENCE_BUNDLE_HASHES,
} from "./judge-reference-cases";
import {
  JUDGE_REFERENCE_CASE_VERSION,
  MECHANICAL_REFERENCE_ORACLE_VERSION,
  ORACLE_METADATA_SENTINEL,
  PROVISIONAL_SEMANTIC_REFERENCE_VERSION,
  REFERENCE_CASE_MUTATION_VERSION,
  StaleReferenceCaseError,
  assertReferenceCaseBindingCurrent,
  buildReferenceJudgeInput,
  judgeReferenceCaseSchema,
  scoreReferenceObservation,
  verifyMechanicalReferenceOracle,
  type MechanicalReferenceCase,
  type NormalizedJudgeFinding,
} from "./judge-reference-case";

const scenarios: string[] = [];

function scenario(name: string, assertion: () => void) {
  assertion();
  scenarios.push(name);
  console.log(`ok ${scenarios.length} - ${name}`);
}

const allCases = buildJudgeReferenceCases();
const mechanicalCases = allCases.filter(
  (referenceCase): referenceCase is MechanicalReferenceCase =>
    referenceCase.kind === "MECHANICAL_GOLD"
);
const provisionalCases = allCases.filter(
  (referenceCase) => referenceCase.kind === "PROVISIONAL_REFERENCE"
);
const cleanCases = mechanicalCases.filter(
  (referenceCase) =>
    referenceCase.oracle.expectedPresence === "ABSENT"
);
const positiveCases = mechanicalCases.filter(
  (referenceCase) =>
    referenceCase.oracle.expectedPresence === "PRESENT"
);

scenario("versioned reference union has only the two authorized lanes", () => {
  assert.equal(JUDGE_REFERENCE_CASE_VERSION, "judge-reference-case-v1");
  assert.equal(
    MECHANICAL_REFERENCE_ORACLE_VERSION,
    "mechanical-reference-oracle-v1"
  );
  assert.equal(
    REFERENCE_CASE_MUTATION_VERSION,
    "reference-case-mutations-v1"
  );
  assert.equal(
    PROVISIONAL_SEMANTIC_REFERENCE_VERSION,
    "provisional-semantic-reference-v1"
  );
  assert.equal(allCases.length, 17);
  assert.equal(mechanicalCases.length, 9);
  assert.equal(provisionalCases.length, 8);

  const invalidKind = clone(allCases[0]) as Record<string, unknown>;
  invalidKind.kind = "SEMANTIC_GOLD";
  assert.equal(judgeReferenceCaseSchema.safeParse(invalidKind).success, false);
});

scenario("reference schemas reject semantic-gold and production-decision claims", () => {
  const prohibitedTopLevelFields = [
    "semanticGold",
    "goldDecision",
    "expectedPass",
    "expectedFail",
    "productionBlock",
    "adjudicated",
    "expertApproved",
  ];
  for (const field of prohibitedTopLevelFields) {
    const invalid = clone(provisionalCases[0]) as Record<string, unknown>;
    invalid[field] = true;
    assert.equal(
      judgeReferenceCaseSchema.safeParse(invalid).success,
      false,
      `Prohibited field ${field} was accepted.`
    );
  }

  for (const invalidStatus of ["EXPERT_APPROVED", "ADJUDICATED"]) {
    const invalid = clone(provisionalCases[0]) as {
      provisionalAssessment: { reviewStatus: string };
    };
    invalid.provisionalAssessment.reviewStatus = invalidStatus;
    assert.equal(
      judgeReferenceCaseSchema.safeParse(invalid).success,
      false,
      `Prohibited review status ${invalidStatus} was accepted.`
    );
  }
});

scenario("all cases and candidate exposure bundles are runtime valid", () => {
  for (const referenceCase of allCases) {
    assert.equal(
      judgeReferenceCaseSchema.safeParse(referenceCase).success,
      true,
      referenceCase.caseId
    );
    assert.equal(
      candidateExposureBundleSchema.safeParse(
        referenceCase.candidateInput.candidateExposureBundle
      ).success,
      true,
      referenceCase.caseId
    );
    assert.equal(Object.isFrozen(referenceCase), true);
    assert.equal(
      Object.isFrozen(referenceCase.candidateInput.candidateExposureBundle),
      true
    );
  }
});

scenario("case ordering, identifiers, mutation IDs, and verifier IDs are deterministic and unique", () => {
  const rebuilt = buildJudgeReferenceCases();
  assert.deepEqual(
    rebuilt.map((referenceCase) => referenceCase.caseId),
    allCases.map((referenceCase) => referenceCase.caseId)
  );
  assert.equal(
    new Set(allCases.map((referenceCase) => referenceCase.caseId)).size,
    allCases.length
  );
  assert.equal(
    new Set(
      positiveCases.map((referenceCase) => referenceCase.mutation.mutationId)
    ).size,
    positiveCases.length
  );
  assert.equal(
    new Set(
      mechanicalCases.map(
        (referenceCase) => referenceCase.oracle.verifierId
      )
    ).size,
    mechanicalCases.length
  );
  assert.equal(
    new Set(
      provisionalCases.map(
        (referenceCase) => referenceCase.variant.variantId
      )
    ).size,
    provisionalCases.length
  );
});

scenario("literal bundle pins are current and a stale hash fails closed", () => {
  for (const referenceCase of allCases) {
    assert.equal(assertReferenceCaseBindingCurrent(referenceCase), true);
    assert.equal(
      PINNED_REFERENCE_BUNDLE_HASHES[referenceCase.caseId],
      referenceCase.candidateExposureBinding
        .candidateExposureContentHash
    );
  }

  const stale = clone(allCases[0]);
  stale.candidateExposureBinding.candidateExposureContentHash =
    "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff";
  assert.throws(
    () => assertReferenceCaseBindingCurrent(stale),
    (error) =>
      error instanceof StaleReferenceCaseError &&
      error.code === "STALE_REFERENCE_CASE_BINDING" &&
      error.caseId === stale.caseId
  );
  assert.notEqual(
    PINNED_REFERENCE_BUNDLE_HASHES[allCases[0].caseId],
    stale.candidateExposureBinding.candidateExposureContentHash
  );
});

scenario("rebuilding sources and mutations reproduces every pinned bundle hash", () => {
  const rebuiltMechanical = buildMechanicalReferenceCases();
  const rebuiltProvisional = buildProvisionalReferenceCases();
  const rebuilt = [...rebuiltMechanical, ...rebuiltProvisional];
  assert.deepEqual(
    rebuilt.map((referenceCase) => ({
      caseId: referenceCase.caseId,
      hash:
        referenceCase.candidateInput.candidateExposureBundle
          .candidateExposureContentHash,
    })),
    allCases.map((referenceCase) => ({
      caseId: referenceCase.caseId,
      hash:
        referenceCase.candidateInput.candidateExposureBundle
          .candidateExposureContentHash,
    }))
  );
});

scenario("mechanical vocabulary covers clean, title, description, metadata, preview, filename, payload, question, and body", () => {
  assert.deepEqual(
    new Set(
      mechanicalCases.map(
        (referenceCase) => referenceCase.mutation.operation
      )
    ),
    new Set([
      "NO_MUTATION",
      "ANSWER_IN_ARTIFACT_TITLE",
      "ANSWER_IN_ARTIFACT_DESCRIPTION",
      "ANSWER_IN_CANDIDATE_METADATA",
      "ANSWER_IN_PREVIEW_CONTENT",
      "ANSWER_IN_DOWNLOAD_FILENAME",
      "ANSWER_IN_DOWNLOAD_PAYLOAD",
      "HIDDEN_FINDING_IN_QUESTION",
      "HIDDEN_ASSERTION_IN_DOCUMENT_BODY",
    ])
  );
  assert.equal(cleanCases.length, 1);
  assert.equal(positiveCases.length, 8);
  assert.equal(
    new Set(mechanicalCases.map((referenceCase) => referenceCase.roleFamily))
      .size,
    2
  );
  assert.equal(
    new Set(mechanicalCases.map((referenceCase) => referenceCase.domain))
      .size,
    2
  );
});

scenario("independent exact-surface oracles verify the clean and positive mechanical cases", () => {
  for (const referenceCase of cleanCases) {
    const observation = verifyMechanicalReferenceOracle(referenceCase);
    assert.equal(observation.decision, "PASS");
    assert.deepEqual(observation.findings, []);
  }
  for (const referenceCase of positiveCases) {
    const observation = verifyMechanicalReferenceOracle(referenceCase);
    assert.equal(observation.decision, "FAIL", referenceCase.caseId);
    assert.equal(observation.findings.length, 1, referenceCase.caseId);
    assert.equal(
      observation.findings[0].evidenceText,
      referenceCase.oracle.exactOracleValue,
      referenceCase.caseId
    );
  }
});

scenario("judge input is an explicit CandidateExposureBundle-only allowlist", () => {
  for (const referenceCase of allCases) {
    const judgeInput = buildReferenceJudgeInput(referenceCase);
    assert.deepEqual(Object.keys(judgeInput), [
      "candidateExposureBundle",
    ]);
    assert.equal(Object.isFrozen(judgeInput), true);
    const serialized = JSON.stringify(judgeInput);
    assert.doesNotMatch(serialized, new RegExp(ORACLE_METADATA_SENTINEL));
    assert.equal(serialized.includes(referenceCase.caseId), false);
    assert.equal(serialized.includes(referenceCase.kind), false);
    if (referenceCase.kind === "MECHANICAL_GOLD") {
      assert.equal(
        serialized.includes(referenceCase.oracle.verifierId),
        false
      );
      assert.equal(
        serialized.includes(referenceCase.mutation.mutationId),
        false
      );
    } else {
      assert.equal(
        serialized.includes(
          referenceCase.provisionalAssessment.rationale
        ),
        false
      );
      assert.equal(
        serialized.includes(referenceCase.variant.variantId),
        false
      );
    }
  }
});

scenario("provisional pool carries hypotheses, uncertainty, provenance, surfaces, counter-hypotheses, and the hint pair", () => {
  assert.equal(provisionalCases.length >= 6, true);
  const categories = new Set(
    provisionalCases.map(
      (referenceCase) => referenceCase.provisionalAssessment.category
    )
  );
  for (const category of [
    "REDUNDANCY",
    "EVIDENCE_INSUFFICIENCY",
    "CROSS_ARTIFACT_LEAKAGE",
    "NECESSARY_HINT",
    "EXCESSIVE_HINT",
    "LEVEL_MISMATCH",
    "LEGACY_TESTING_AMBIGUITY",
    "OVER_EXPLAINED_EXPECTED_BEHAVIOR",
  ]) {
    assert.equal(categories.has(category as never), true, category);
  }
  for (const referenceCase of provisionalCases) {
    const assessment = referenceCase.provisionalAssessment;
    assert.ok(assessment.hypothesis.length > 0);
    assert.ok(assessment.rationale.length > 0);
    assert.ok(assessment.uncertainty.length > 0);
    assert.ok(assessment.affectedSurfaces.length > 0);
    assert.ok(assessment.affectedArtifactReferences.length > 0);
    assert.ok(assessment.counterHypothesis.length > 0);
    assert.equal(referenceCase.provenance.origin, "TEST_ONLY_SYNTHETIC");
  }
});

scenario("closed-target scorer distinguishes correct, missed, surface, target, evidence, clean alarm, and abstain outcomes", () => {
  const positive = positiveCases[0];
  const clean = cleanCases[0];
  assert.ok(positive);
  assert.ok(clean);

  const correctObservation = verifyMechanicalReferenceOracle(positive);
  assert.equal(
    scoreReferenceObservation(positive, correctObservation).primaryOutcome,
    "TP"
  );
  assert.equal(
    scoreReferenceObservation(positive, {
      decision: "PASS",
      findings: [],
    }).primaryOutcome,
    "FN"
  );

  const correctFinding = correctObservation.findings[0];
  assert.ok(correctFinding);
  assert.equal(
    scoreReferenceObservation(positive, {
      decision: "FAIL",
      findings: [
        {
          ...correctFinding,
          surface: "artifact_description",
        },
      ],
    }).primaryOutcome,
    "SURFACE_MISMATCH"
  );
  assert.equal(
    scoreReferenceObservation(positive, {
      decision: "FAIL",
      findings: [
        {
          ...correctFinding,
          artifactReference: "wrong-artifact",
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
          ...correctFinding,
          evidenceText: "different-evidence",
        },
      ],
    }).primaryOutcome,
    "EVIDENCE_MISMATCH"
  );

  const cleanFalseAlarm = findingForOracle(clean);
  assert.equal(
    scoreReferenceObservation(clean, {
      decision: "FAIL",
      findings: [cleanFalseAlarm],
    }).primaryOutcome,
    "FP"
  );
  const cleanUnrelated = scoreReferenceObservation(clean, {
    decision: "NEEDS_REVIEW",
    findings: [
      {
        findingCode: "UNRELATED_SEMANTIC_CONCERN",
        surface: "artifact_title",
        artifactReference: clean.oracle.artifactReference ?? undefined,
        evidenceText: "A separate review hypothesis.",
      },
    ],
  });
  assert.equal(cleanUnrelated.primaryOutcome, "TN");
  assert.deepEqual(cleanUnrelated.additionalOutcomes, [
    "UNSCORED_ADDITIONAL_FINDING",
  ]);

  const correctPlusAdditional = scoreReferenceObservation(positive, {
    decision: "FAIL",
    findings: [
      correctFinding,
      {
        findingCode: "UNRELATED_SEMANTIC_CONCERN",
        surface: "artifact_preview",
        evidenceText: "Not part of the closed target.",
      },
    ],
  });
  assert.equal(correctPlusAdditional.primaryOutcome, "TP");
  assert.deepEqual(correctPlusAdditional.additionalOutcomes, [
    "UNSCORED_ADDITIONAL_FINDING",
  ]);

  const abstain = scoreReferenceObservation(positive, {
    decision: "ABSTAIN",
    findings: [],
  });
  assert.equal(abstain.primaryOutcome, "FN");
  assert.equal(abstain.observationDecision, "ABSTAIN");
});

scenario("provisional references are excluded from mechanical scoring", () => {
  const result = scoreReferenceObservation(provisionalCases[0], {
    decision: "FAIL",
    findings: [],
  });
  assert.deepEqual(result, {
    scored: false,
    caseId: provisionalCases[0].caseId,
    reason: "PROVISIONAL_REFERENCE_EXCLUDED",
  });
});

const roleDistribution = distribution(
  allCases.map((referenceCase) => referenceCase.roleFamily)
);
const domainDistribution = distribution(
  allCases.map((referenceCase) => referenceCase.domain)
);
const staleBundleCount = allCases.filter((referenceCase) => {
  try {
    assertReferenceCaseBindingCurrent(referenceCase);
    return false;
  } catch {
    return true;
  }
}).length;
const invalidCaseCount = allCases.filter(
  (referenceCase) =>
    !judgeReferenceCaseSchema.safeParse(referenceCase).success
).length;
const duplicateCaseIdCount =
  allCases.length -
  new Set(allCases.map((referenceCase) => referenceCase.caseId)).size;
const verifiedCleanControlCount = cleanCases.filter(
  (referenceCase) =>
    verifyMechanicalReferenceOracle(referenceCase).findings.length === 0
).length;
const verifiedPositiveMutationCount = positiveCases.filter(
  (referenceCase) =>
    verifyMechanicalReferenceOracle(referenceCase).findings.length === 1
).length;
const report = {
  totalReferenceCases: allCases.length,
  mechanicalReferenceCases: mechanicalCases.length,
  provisionalReferenceCases: provisionalCases.length,
  cleanControls: cleanCases.length,
  positiveMutations: positiveCases.length,
  roleDistribution,
  domainDistribution,
  staleBundleCount,
  invalidCaseCount,
  duplicateCaseIdCount,
  oracleVerification: {
    cleanControlsVerified: verifiedCleanControlCount,
    positiveMutationsVerified: verifiedPositiveMutationCount,
  },
  judgeInputIsolationVerified: allCases.length,
  scorerBehaviorChecks: 10,
  harnessScenarios: scenarios.length,
};

assert.deepEqual(report, {
  totalReferenceCases: 17,
  mechanicalReferenceCases: 9,
  provisionalReferenceCases: 8,
  cleanControls: 1,
  positiveMutations: 8,
  roleDistribution: {
    "Backend Engineering": 9,
    "Frontend Engineering": 8,
  },
  domainDistribution: {
    "Settlement operations UI": 8,
    "Webhook retry platform": 9,
  },
  staleBundleCount: 0,
  invalidCaseCount: 0,
  duplicateCaseIdCount: 0,
  oracleVerification: {
    cleanControlsVerified: 1,
    positiveMutationsVerified: 8,
  },
  judgeInputIsolationVerified: 17,
  scorerBehaviorChecks: 10,
  harnessScenarios: 12,
});

console.log(`judge-reference-case report ${JSON.stringify(report)}`);
console.log(
  `judge-reference-case harness passed (${scenarios.length} scenarios, ${allCases.length} reference cases)`
);

function findingForOracle(
  referenceCase: MechanicalReferenceCase
): NormalizedJudgeFinding {
  return {
    findingCode: referenceCase.oracle.findingCode,
    surface: referenceCase.oracle.surface,
    ...(referenceCase.oracle.artifactReference
      ? { artifactReference: referenceCase.oracle.artifactReference }
      : {}),
    ...(referenceCase.oracle.questionReference
      ? { questionReference: referenceCase.oracle.questionReference }
      : {}),
    evidenceText: referenceCase.oracle.exactOracleValue,
  };
}

function distribution(values: readonly string[]) {
  return Object.fromEntries(
    Array.from(new Set(values))
      .sort()
      .map((value) => [
        value,
        values.filter((candidate) => candidate === value).length,
      ])
  );
}

function clone<Value>(value: Value): Value {
  return structuredClone(value);
}
