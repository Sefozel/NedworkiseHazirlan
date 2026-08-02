import assert from "node:assert/strict";
import {
  CANDIDATE_EVIDENCE_ABSOLUTE_MAX,
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  buildCandidateEvidenceBudgetProfile,
  deriveRequiredEvidenceModalities,
  normalizeCandidateEvidenceModality,
  resolveCandidateEvidenceBudget,
  resolveCandidateEvidenceDifficultyFromScenarioVariant,
  type CandidateEvidenceBudgetInput,
  type CandidateEvidenceMaterialContract,
} from "../lib/candidate-evidence-budget";
import {
  buildEvaluationApproachSnapshot,
  materialContractForEvaluationApproach,
} from "../lib/evaluation-approach-material-contract";

const SOFTWARE_ROLE_FAMILY = "software_application_engineering" as const;

function main() {
  assertCanonicalMaterialContractModalities();
  assertLeanProfile();
  assertMaviLimanBalancedProfile();
  assertDiscriminatingProfile();
  assertComplexProfile();
  assertAbsoluteMaximumPolicy();
  assertCodeReviewAloneIsNotComplex();
  assertComplexRequiresCorroboration();
  assertPrecedenceAndSafeDefault();
  assertCanonicalScenarioVariantAuthority();
  assertOrderingAndDeterminism();

  console.log("candidate evidence budget tests passed");
}

function canonicalCodeReviewContract() {
  const approach = buildEvaluationApproachSnapshot("code_review");
  assert.ok(approach);
  const contract = materialContractForEvaluationApproach(approach);
  assert.ok(contract);
  return contract;
}

function baseInput(
  overrides: Partial<CandidateEvidenceBudgetInput> = {}
): CandidateEvidenceBudgetInput {
  return {
    evaluationApproach: "debugging_root_cause",
    taskClass: "diagnose_investigate",
    scenarioDifficulty: "fast",
    durationMinutes: 40,
    requiredQuestionCount: 2,
    measuredCapabilityCount: 2,
    requiredMaterialContract: null,
    roleCapabilityFamily: SOFTWARE_ROLE_FAMILY,
    ...overrides,
  };
}

function assertCanonicalMaterialContractModalities() {
  assert.deepEqual(
    deriveRequiredEvidenceModalities(canonicalCodeReviewContract()),
    ["source_code"],
    "required modalities must come from the canonical P1.1 contract"
  );
  assert.deepEqual(deriveRequiredEvidenceModalities(null), []);
  assert.equal(normalizeCandidateEvidenceModality(" Source-Code "), "source_code");
}

function assertLeanProfile() {
  const profile = resolveCandidateEvidenceBudget(baseInput());
  assert.deepEqual(
    {
      version: profile.version,
      profileId: profile.profileId,
      minimumCoreArtifacts: profile.minimumCoreArtifacts,
      targetCoreArtifacts: profile.targetCoreArtifacts,
      maximumCoreArtifacts: profile.maximumCoreArtifacts,
      maximumSupportingArtifacts: profile.maximumSupportingArtifacts,
      maximumCandidateVisibleArtifacts:
        profile.maximumCandidateVisibleArtifacts,
    },
    {
      version: CANDIDATE_EVIDENCE_BUDGET_VERSION,
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }
  );
}

function assertMaviLimanBalancedProfile() {
  const profile = resolveCandidateEvidenceBudget(
    baseInput({
      evaluationApproach: "code_review",
      taskClass: "review_critique_validate",
      scenarioDifficulty: "Orta",
      durationMinutes: 75,
      requiredQuestionCount: 3,
      measuredCapabilityCount: 4,
      requiredMaterialContract: canonicalCodeReviewContract(),
    })
  );

  assert.equal(profile.profileId, "balanced");
  assert.equal(profile.minimumCoreArtifacts, 3);
  assert.equal(profile.targetCoreArtifacts, 4);
  assert.equal(profile.maximumCoreArtifacts, 4);
  assert.equal(profile.maximumSupportingArtifacts, 1);
  assert.equal(profile.maximumCandidateVisibleArtifacts, 4);
  assert.deepEqual(profile.requiredEvidenceModalities, ["source_code"]);
}

function assertDiscriminatingProfile() {
  const profile = resolveCandidateEvidenceBudget(
    baseInput({
      evaluationApproach: "incident_reliability_analysis",
      taskClass: "diagnose_investigate",
      scenarioDifficulty: "balanced",
      durationMinutes: 110,
      requiredQuestionCount: 4,
      measuredCapabilityCount: 5,
      requiredMaterialContract: forwardCompatibleMaterialContract([
        "event_state_trace",
        "failing_test",
      ]),
      roleCapabilityFamily: "platform_cloud_devops_sre",
    })
  );

  assert.equal(profile.profileId, "discriminating");
  assert.equal(profile.minimumCoreArtifacts, 4);
  assert.equal(profile.targetCoreArtifacts, 5);
  assert.equal(profile.maximumCoreArtifacts, 5);
  assert.equal(profile.maximumSupportingArtifacts, 1);
  assert.equal(profile.maximumCandidateVisibleArtifacts, 5);
}

function assertComplexProfile() {
  const profile = resolveCandidateEvidenceBudget(
    baseInput({
      evaluationApproach: "integration_implementation_troubleshooting",
      taskClass: "design_implement",
      scenarioDifficulty: "complex",
      durationMinutes: 150,
      requiredQuestionCount: 5,
      measuredCapabilityCount: 6,
      requiredMaterialContract: forwardCompatibleMaterialContract([
        "source_code",
        "api_trace",
        "failing_test",
      ]),
      roleCapabilityFamily: "architecture_systems_design",
    })
  );

  assert.equal(profile.profileId, "complex");
  assert.equal(profile.minimumCoreArtifacts, 4);
  assert.equal(profile.targetCoreArtifacts, 5);
  assert.equal(profile.maximumCoreArtifacts, 5);
  assert.equal(profile.maximumSupportingArtifacts, 1);
  assert.equal(
    profile.maximumCandidateVisibleArtifacts,
    CANDIDATE_EVIDENCE_ABSOLUTE_MAX
  );
}

function assertAbsoluteMaximumPolicy() {
  for (const profile of [
    resolveCandidateEvidenceBudget(baseInput()),
    resolveCandidateEvidenceBudget(
      baseInput({
        scenarioDifficulty: "balanced",
        durationMinutes: 75,
        requiredQuestionCount: 3,
      })
    ),
    resolveCandidateEvidenceBudget(
      baseInput({
        scenarioDifficulty: "deep",
        durationMinutes: 110,
        requiredQuestionCount: 4,
      })
    ),
    resolveCandidateEvidenceBudget(
      baseInput({
        scenarioDifficulty: "complex",
        durationMinutes: 150,
        requiredQuestionCount: 5,
        measuredCapabilityCount: 6,
        requiredMaterialContract: forwardCompatibleMaterialContract([
          "source_code",
          "api_trace",
        ]),
      })
    ),
  ]) {
    assert.ok(
      profile.maximumCandidateVisibleArtifacts <=
        CANDIDATE_EVIDENCE_ABSOLUTE_MAX
    );
  }

  const uniqueCandidateArtifactCount = 7;
  assert.ok(
    uniqueCandidateArtifactCount > CANDIDATE_EVIDENCE_ABSOLUTE_MAX,
    "seven candidate-visible artifacts exceed policy even when all are unique"
  );
}

function assertCodeReviewAloneIsNotComplex() {
  const profile = resolveCandidateEvidenceBudget(
    baseInput({
      evaluationApproach: "code_review",
      taskClass: "review_critique_validate",
      scenarioDifficulty: null,
      durationMinutes: 40,
      requiredQuestionCount: 2,
      measuredCapabilityCount: 2,
      requiredMaterialContract: canonicalCodeReviewContract(),
    })
  );

  assert.notEqual(profile.profileId, "complex");
  assert.ok(profile.maximumCandidateVisibleArtifacts <= 4);
  assert.deepEqual(profile.requiredEvidenceModalities, ["source_code"]);
}

function assertComplexRequiresCorroboration() {
  const explicitComplexOnly = resolveCandidateEvidenceBudget(
    baseInput({
      scenarioDifficulty: "complex",
      durationMinutes: 40,
      requiredQuestionCount: 2,
      measuredCapabilityCount: 2,
      requiredMaterialContract: null,
    })
  );
  assert.equal(
    explicitComplexOnly.profileId,
    "discriminating",
    "one high signal must not mechanically allocate the complex/global-max profile"
  );

  const fiveQuestionsOnly = resolveCandidateEvidenceBudget(
    baseInput({
      scenarioDifficulty: null,
      requiredQuestionCount: 5,
    })
  );
  assert.notEqual(fiveQuestionsOnly.profileId, "complex");
}

function assertPrecedenceAndSafeDefault() {
  const trustedDifficultyWinsFirst = resolveCandidateEvidenceBudget(
    baseInput({
      scenarioDifficulty: "balanced",
      durationMinutes: 40,
      requiredQuestionCount: 2,
      measuredCapabilityCount: 1,
      requiredMaterialContract: null,
    })
  );
  assert.equal(trustedDifficultyWinsFirst.profileId, "balanced");
  assert.equal(
    trustedDifficultyWinsFirst.rationaleCodes[0],
    "TRUSTED_DIFFICULTY_BALANCED"
  );
  assert.equal(
    trustedDifficultyWinsFirst.rationaleCodes[1],
    "REQUIRED_MATERIAL_MODALITIES_NONE"
  );
  assert.equal(
    trustedDifficultyWinsFirst.rationaleCodes[2],
    "DURATION_SHORT"
  );
  assert.equal(
    trustedDifficultyWinsFirst.rationaleCodes[3],
    "REQUIRED_QUESTION_SET_SMALL"
  );
  assert.match(trustedDifficultyWinsFirst.rationaleCodes[4], /^TASK_CLASS_/);
  assert.match(
    trustedDifficultyWinsFirst.rationaleCodes[5],
    /^CAPABILITY_COVERAGE_/
  );

  const unknownDisplayText = resolveCandidateEvidenceBudget(
    baseInput({
      evaluationApproach: null,
      taskClass: null,
      scenarioDifficulty: "pretty difficult card label",
      durationMinutes: Number.NaN,
      requiredQuestionCount: -10,
      measuredCapabilityCount: -1,
    })
  );
  assert.equal(unknownDisplayText.profileId, "lean");
  assert.equal(
    unknownDisplayText.rationaleCodes[0],
    "TRUSTED_DIFFICULTY_UNAVAILABLE"
  );
}

function assertCanonicalScenarioVariantAuthority() {
  assert.equal(
    resolveCandidateEvidenceDifficultyFromScenarioVariant("FAST"),
    "lean"
  );
  assert.equal(
    resolveCandidateEvidenceDifficultyFromScenarioVariant("BALANCED"),
    "balanced"
  );
  assert.equal(
    resolveCandidateEvidenceDifficultyFromScenarioVariant("DIFFERENTIATING"),
    "discriminating"
  );

  for (const displayLabel of [
    "Orta",
    "Derinleştirici",
    "Senior dengeli review",
    "Teknik liderlik simülasyonu",
  ]) {
    assert.equal(
      resolveCandidateEvidenceDifficultyFromScenarioVariant(displayLabel),
      null,
      `${displayLabel} must not become a trusted difficulty authority`
    );
  }

  const sparseInput = baseInput({
    evaluationApproach: null,
    taskClass: null,
    durationMinutes: 40,
    requiredQuestionCount: 2,
    measuredCapabilityCount: 2,
    requiredMaterialContract: null,
  });
  const fromCanonicalVariant = resolveCandidateEvidenceBudget({
    ...sparseInput,
    scenarioDifficulty:
      resolveCandidateEvidenceDifficultyFromScenarioVariant("BALANCED"),
  });
  const fromDisplayLabel = resolveCandidateEvidenceBudget({
    ...sparseInput,
    scenarioDifficulty:
      resolveCandidateEvidenceDifficultyFromScenarioVariant(
        "Senior dengeli review"
      ),
  });
  assert.equal(fromCanonicalVariant.profileId, "balanced");
  assert.equal(fromDisplayLabel.profileId, "lean");
  assert.equal(
    fromDisplayLabel.rationaleCodes[0],
    "TRUSTED_DIFFICULTY_UNAVAILABLE"
  );
}

function assertOrderingAndDeterminism() {
  const modalityOrder = [
    " state-trace ",
    "SOURCE_CODE",
    "source-code",
    "api_trace",
  ];
  const contract = forwardCompatibleMaterialContract(modalityOrder);
  const input = baseInput({
    scenarioDifficulty: "balanced",
    durationMinutes: 75.9,
    requiredQuestionCount: 3.8,
    measuredCapabilityCount: 4.2,
    requiredMaterialContract: contract,
  });
  const first = resolveCandidateEvidenceBudget(input);
  const second = buildCandidateEvidenceBudgetProfile(input);
  const reversed = resolveCandidateEvidenceBudget({
    ...input,
    requiredMaterialContract: forwardCompatibleMaterialContract(
      [...modalityOrder].reverse()
    ),
  });

  assert.deepEqual(first, second, "the compatibility alias must be exact");
  assert.deepEqual(
    first,
    reversed,
    "material modality ordering and duplicates must not alter the profile"
  );
  assert.deepEqual(first.requiredEvidenceModalities, [
    "api_trace",
    "source_code",
    "state_trace",
  ]);
  assert.deepEqual(modalityOrder, [
    " state-trace ",
    "SOURCE_CODE",
    "source-code",
    "api_trace",
  ]);
}

function forwardCompatibleMaterialContract(
  requiredRawArtifactTypes: readonly string[]
): CandidateEvidenceMaterialContract {
  return {
    version: "forward-compatible-test-contract-v1",
    requiredRawArtifactTypes,
  };
}

main();
