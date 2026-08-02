import assert from "node:assert/strict";
import {
  GENERATION_CONTRACT_SNAPSHOT_VERSION,
  GENERATION_CONTRACT_EXCLUDED_DATA,
  GenerationContractIdentityError,
  assertGenerationContractBoundaryBinding,
  assertNoGenerationContractMutationPayload,
  buildGenerationContractExecutionBinding,
  buildGenerationContractSnapshot,
  buildGenerationExecutionIdentity,
  canonicalGenerationContractStringify,
  hashApprovedPlanRawJsonCompatibility,
  parseGenerationContractExecutionBinding,
  parseGenerationContractSnapshot,
  parseSelectedScenarioGenerationMetadata,
  verifyGenerationContractSnapshot,
  type GenerationContractSnapshotBuildInput,
  type GenerationExecutionConfiguration,
} from "../lib/generation-contract-snapshot";

function main() {
  canonicalSerializationTests();
  approvedPlanIdentityTests();
  sourceSeparationAndConflictTests();
  selectedMetadataIntegrityTests();
  semanticAndExecutionIdentityTests();
  immutableBoundaryTests();
  console.log("generation-contract-snapshot.test.ts PASS");
}

function canonicalSerializationTests() {
  assert.equal(
    canonicalGenerationContractStringify({
      z: 1,
      nested: { z: 3, a: 2 },
      a: 0,
    }),
    canonicalGenerationContractStringify({
      a: 0,
      nested: { a: 2, z: 3 },
      z: 1,
    }),
    "object insertion order must not affect canonical JSON"
  );
  assert.notEqual(
    canonicalGenerationContractStringify({ priorities: ["a", "b"] }),
    canonicalGenerationContractStringify({ priorities: ["b", "a"] }),
    "ordered source arrays must preserve order"
  );
  assert.notEqual(
    canonicalGenerationContractStringify({ value: null }),
    canonicalGenerationContractStringify({}),
    "canonical JSON must preserve explicit null and omit absent values"
  );
  assert.equal(
    canonicalGenerationContractStringify({
      at: new Date("2026-07-23T08:00:00+03:00"),
    }),
    '{"at":"2026-07-23T05:00:00.000Z"}'
  );
  assert.throws(
    () => canonicalGenerationContractStringify([undefined]),
    /Undefined array element/
  );

  const orderedLedger = buildGenerationContractSnapshot(inputFixture());
  const reversedLedgerInput = inputFixture();
  reversedLedgerInput.trustedEvaluatorSourceLedger = [
    ...reversedLedgerInput.trustedEvaluatorSourceLedger,
  ].reverse();
  const reversedLedger =
    buildGenerationContractSnapshot(reversedLedgerInput);
  assert.equal(
    orderedLedger.contractIdentity.semanticHash,
    reversedLedger.contractIdentity.semanticHash,
    "trusted ledger is the only source collection normalized as an unordered set"
  );
  assert.equal(
    orderedLedger.contractIdentity.snapshotHash,
    reversedLedger.contractIdentity.snapshotHash
  );

  const omittedNulls = inputFixture();
  delete omittedNulls.currentJobFacts.sector;
  delete omittedNulls.currentJobFacts.companyContext;
  const explicitNulls = inputFixture();
  explicitNulls.currentJobFacts.sector = null;
  explicitNulls.currentJobFacts.companyContext = null;
  assert.equal(
    buildGenerationContractSnapshot(omittedNulls).contractIdentity.snapshotHash,
    buildGenerationContractSnapshot(explicitNulls).contractIdentity.snapshotHash,
    "optional source fields must normalize to explicit null before hashing"
  );
}

function approvedPlanIdentityTests() {
  const original = inputFixture();
  const baseline = buildGenerationContractSnapshot(original);
  const baselineApprovedIdentity =
    baseline.currentSourceIdentities.currentApprovedPlanSource;

  const semanticChange = inputFixture();
  semanticChange.approvedEvaluationPlanJson = approvedPlanJson({
    durationMinutes: 75,
  });
  const changed = buildGenerationContractSnapshot(semanticChange);
  assert.notEqual(
    baselineApprovedIdentity.canonicalSemanticHash,
    changed.currentSourceIdentities.currentApprovedPlanSource
      .canonicalSemanticHash
  );
  assert.notEqual(
    baseline.contractIdentity.semanticHash,
    changed.contractIdentity.semanticHash
  );
  assert.notEqual(
    baseline.contractIdentity.snapshotHash,
    changed.contractIdentity.snapshotHash
  );

  const auditChange = inputFixture();
  auditChange.approvedEvaluationPlanJson = approvedPlanJson({
    approvedBy: "different-reviewer",
    approvedAt: "2026-07-24T12:15:00+03:00",
  });
  const auditChanged = buildGenerationContractSnapshot(auditChange);
  assert.equal(
    baselineApprovedIdentity.canonicalSemanticHash,
    auditChanged.currentSourceIdentities.currentApprovedPlanSource
      .canonicalSemanticHash
  );
  assert.equal(
    baseline.contractIdentity.semanticHash,
    auditChanged.contractIdentity.semanticHash,
    "approval actor/time are audit provenance, not generation semantics"
  );
  assert.notEqual(
    baseline.contractIdentity.snapshotHash,
    auditChanged.contractIdentity.snapshotHash,
    "approval actor/time remain part of the exact source snapshot"
  );

  const formatted = inputFixture();
  const plan = approvedPlan();
  formatted.approvedEvaluationPlanJson = JSON.stringify(
    Object.fromEntries(Object.entries(plan).reverse()),
    null,
    2
  );
  const formattingChanged =
    buildGenerationContractSnapshot(formatted);
  assert.notEqual(
    baselineApprovedIdentity.rawCompatibilityHash,
    formattingChanged.currentSourceIdentities.currentApprovedPlanSource
      .rawCompatibilityHash
  );
  assert.equal(
    baselineApprovedIdentity.canonicalSemanticHash,
    formattingChanged.currentSourceIdentities.currentApprovedPlanSource
      .canonicalSemanticHash
  );
  assert.equal(
    baseline.contractIdentity.semanticHash,
    formattingChanged.contractIdentity.semanticHash,
    "raw JSON formatting/key order must not enter semantic identity"
  );
  assert.notEqual(
    baseline.contractIdentity.snapshotHash,
    formattingChanged.contractIdentity.snapshotHash,
    "raw compatibility identity remains exact snapshot provenance"
  );

  const reorderedPriorities = inputFixture();
  reorderedPriorities.approvedEvaluationPlanJson = approvedPlanJson({
    priorityIds: [
      "technical_communication",
      "validation_testing",
      "correctness_quality",
    ],
  });
  assert.notEqual(
    baseline.contractIdentity.semanticHash,
    buildGenerationContractSnapshot(reorderedPriorities).contractIdentity
      .semanticHash,
    "approved priority order is semantically ordered and must be preserved"
  );
}

function sourceSeparationAndConflictTests() {
  const input = inputFixture();
  const snapshot = buildGenerationContractSnapshot(input);
  assert.equal(snapshot.currentJobFacts.jobTitle, "Current Backend Engineer");
  assert.equal(
    snapshot.selectedScenarioFacts.title,
    "Historical API incident"
  );
  assert.equal(snapshot.selectedScenarioFacts.variant, "DIFFERENTIATING");
  assert.equal(
    snapshot.deterministicDerivations.candidateEvidenceDifficulty.value,
    "discriminating"
  );
  assert.equal(snapshot.currentJobFacts.rawRoleFamily, "Backend");
  assert.equal(
    snapshot.selectedScenarioFacts.historicalJobFacts,
    null
  );
  assert.equal(
    snapshot.unresolvedSourceStates.currentVsSelectedRoleFamily.status,
    "NOT_COMPARABLE"
  );
  assert.equal(
    snapshot.unresolvedSourceStates.currentVsSelectedSeniority.status,
    "NOT_COMPARABLE"
  );
  assert.equal(
    snapshot.unresolvedSourceStates.currentVsSelectedApprovedPlanRawIdentity
      .status,
    "MISMATCH"
  );
  assert.equal(
    snapshot.unresolvedSourceStates.approvedPlanAuthority,
    "UNRESOLVED_AUTHORITY"
  );
  assert.equal(
    snapshot.approvedPlan.status === "PRESENT"
      ? snapshot.approvedPlan.semanticFacts.durationMinutes
      : null,
    60
  );
  assert.equal(snapshot.selectedScenarioFacts.estimatedDurationMinutes, 45);
  assert.equal(
    snapshot.unresolvedSourceStates.effectiveDurationAuthority,
    "UNRESOLVED_AUTHORITY"
  );
  assert.equal(
    "effectiveDurationMinutes" in snapshot,
    false,
    "the snapshot must not introduce an effective duration fact"
  );
  assert.equal(
    snapshot.deterministicDerivations.selectedAnswerFieldCount.value,
    3
  );
  assert.equal(
    snapshot.deterministicDerivations.selectedAnswerFieldCount.source,
    "SELECTED_SCENARIO_ANSWER_FIELDS"
  );
  assert.equal(
    snapshot.unresolvedSourceStates.exactQuestionCountAuthority.status,
    "UNRESOLVED_AUTHORITY"
  );
  assert.equal(
    "authoritativeQuestionCount" in snapshot.deterministicDerivations,
    false
  );
  assert.equal(
    snapshot.currentSourceIdentities.currentApprovedPlanSource
      .rawCompatibilityHash,
    hashApprovedPlanRawJsonCompatibility(
      input.approvedEvaluationPlanJson as string
    )
  );
  assert.equal(
    snapshot.currentSourceIdentities.selectedScenarioSource
      .historicalApprovedPlanHash,
    "0".repeat(64)
  );
  assert.deepEqual(snapshot.excludedData.fields, GENERATION_CONTRACT_EXCLUDED_DATA);
  assert.equal(
    snapshot.excludedData.fields.includes("GENERATED_ARTIFACTS"),
    true
  );
  assert.equal(
    snapshot.excludedData.fields.includes("GENERATED_QUESTIONS"),
    true
  );
  assert.equal(
    snapshot.excludedData.fields.includes("EXECUTION_PROVIDER"),
    true
  );
  assert.equal(
    "provider" in snapshot,
    false,
    "provider belongs only to generation execution identity"
  );

  const changedDurableVariant = inputFixture();
  changedDurableVariant.selectedScenarioFacts.variant = "FAST";
  changedDurableVariant.deterministicDerivations.candidateEvidenceDifficulty = {
    status: "RESOLVED",
    resolverVersion: "candidate-evidence-budget-v1",
    source: "SELECTED_SCENARIO_VARIANT",
    value: "lean",
  };
  assert.notEqual(
    snapshot.contractIdentity.semanticHash,
    buildGenerationContractSnapshot(changedDurableVariant).contractIdentity
      .semanticHash,
    "the durable scenario variant and its versioned generation difficulty must enter semantic identity"
  );

  const exactHistoricalInput = inputFixture();
  exactHistoricalInput.selectedScenarioFacts.historicalJobFacts = {
    rawRoleFamily: "Backend",
    seniority: "Mid",
  };
  const exactHistorical =
    buildGenerationContractSnapshot(exactHistoricalInput);
  assert.equal(
    exactHistorical.unresolvedSourceStates.currentVsSelectedRoleFamily.status,
    "MATCH"
  );
  assert.equal(
    exactHistorical.unresolvedSourceStates.currentVsSelectedSeniority.status,
    "MISMATCH"
  );
  assert.equal(
    exactHistorical.unresolvedSourceStates.roleAndSeniorityAuthority,
    "UNRESOLVED_AUTHORITY",
    "exact comparison must not choose an authority"
  );
}

function selectedMetadataIntegrityTests() {
  assert.deepEqual(
    parseSelectedScenarioGenerationMetadata(null).descriptor,
    {
      status: "ABSENT_LEGACY",
      availableGenerationRelevantFields: [],
    }
  );
  assert.deepEqual(
    parseSelectedScenarioGenerationMetadata(
      JSON.stringify({ unrelatedLegacyValue: true })
    ).descriptor,
    {
      status: "LEGACY_UNVERIFIABLE",
      availableGenerationRelevantFields: [],
    }
  );
  assert.deepEqual(
    parseSelectedScenarioGenerationMetadata(
      JSON.stringify({
        taskClass: "diagnose_investigate",
        approvedEvaluationPlanHash: "a".repeat(64),
      })
    ).descriptor,
    {
      status: "VALID",
      availableGenerationRelevantFields: [
        "approvedEvaluationPlanHash",
        "taskClass",
      ],
    }
  );

  assert.throws(
    () => parseSelectedScenarioGenerationMetadata("{broken"),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "INVALID_GENERATION_SOURCE_METADATA"
  );
  assert.throws(
    () =>
      parseSelectedScenarioGenerationMetadata(
        JSON.stringify({ approvedEvaluationPlanHash: 42 })
      ),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "INVALID_GENERATION_SOURCE_METADATA"
  );

  const malformedInput = inputFixture();
  malformedInput.selectedScenarioFacts.aiMetadataJson = "{broken";
  assert.throws(
    () => buildGenerationContractSnapshot(malformedInput),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "INVALID_GENERATION_SOURCE_METADATA"
  );

  const absentLegacyInput = inputFixture();
  absentLegacyInput.selectedScenarioFacts.aiMetadataJson = null;
  const absentLegacy =
    buildGenerationContractSnapshot(absentLegacyInput);
  assert.equal(
    absentLegacy.currentSourceIdentities.selectedScenarioSource.metadata
      .status,
    "ABSENT_LEGACY"
  );
  assert.equal(
    absentLegacy.unresolvedSourceStates
      .currentVsSelectedApprovedPlanRawIdentity.status,
    "NOT_COMPARABLE"
  );
}

function semanticAndExecutionIdentityTests() {
  const snapshot = buildGenerationContractSnapshot(inputFixture());
  const sameSnapshot = buildGenerationContractSnapshot(inputFixture());
  const execution = buildGenerationExecutionIdentity(executionFixture());
  const sameExecution =
    buildGenerationExecutionIdentity(executionFixture());
  const binding = buildGenerationContractExecutionBinding({
    snapshotHash: snapshot.contractIdentity.snapshotHash,
    executionIdentityHash: execution.hash,
  });
  const sameBinding = buildGenerationContractExecutionBinding({
    snapshotHash: sameSnapshot.contractIdentity.snapshotHash,
    executionIdentityHash: sameExecution.hash,
  });
  assert.equal(
    snapshot.contractIdentity.semanticHash,
    sameSnapshot.contractIdentity.semanticHash
  );
  assert.equal(
    snapshot.contractIdentity.snapshotHash,
    sameSnapshot.contractIdentity.snapshotHash
  );
  assert.equal(execution.hash, sameExecution.hash);
  assert.deepEqual(binding, sameBinding);

  const differentModel = buildGenerationExecutionIdentity({
    ...executionFixture(),
    model: "gpt-test-model-2",
  });
  const differentModelBinding =
    buildGenerationContractExecutionBinding({
      snapshotHash: snapshot.contractIdentity.snapshotHash,
      executionIdentityHash: differentModel.hash,
    });
  assert.equal(
    snapshot.contractIdentity.semanticHash,
    sameSnapshot.contractIdentity.semanticHash
  );
  assert.equal(
    snapshot.contractIdentity.snapshotHash,
    sameSnapshot.contractIdentity.snapshotHash
  );
  assert.notEqual(execution.hash, differentModel.hash);
  assert.notEqual(
    binding.stagingIdentityKey,
    differentModelBinding.stagingIdentityKey
  );
  assert.notEqual(
    binding.flightIdentityKey,
    differentModelBinding.flightIdentityKey
  );

  const differentRuntimePolicy = buildGenerationExecutionIdentity({
    ...executionFixture(),
    workSampleSoftCriticVersion: "work-sample-soft-critic-v2",
  });
  const differentRuntimePolicyBinding =
    buildGenerationContractExecutionBinding({
      snapshotHash: snapshot.contractIdentity.snapshotHash,
      executionIdentityHash: differentRuntimePolicy.hash,
    });
  assert.notEqual(execution.hash, differentRuntimePolicy.hash);
  assert.notEqual(
    binding.stagingIdentityKey,
    differentRuntimePolicyBinding.stagingIdentityKey
  );
  assert.notEqual(
    binding.flightIdentityKey,
    differentRuntimePolicyBinding.flightIdentityKey
  );

  const differentStoryFirstVersion = buildGenerationExecutionIdentity({
    ...executionFixture(),
    storyFirstScenarioContractVersion: "story-first-scenario-contract-v-next",
  });
  const differentStoryFirstBinding =
    buildGenerationContractExecutionBinding({
      snapshotHash: snapshot.contractIdentity.snapshotHash,
      executionIdentityHash: differentStoryFirstVersion.hash,
    });
  assert.equal(
    snapshot.contractIdentity.semanticHash,
    sameSnapshot.contractIdentity.semanticHash,
    "story-first execution behavior must not enter semantic source identity"
  );
  assert.equal(
    snapshot.contractIdentity.snapshotHash,
    sameSnapshot.contractIdentity.snapshotHash,
    "story-first execution behavior must not enter exact source identity"
  );
  assert.notEqual(execution.hash, differentStoryFirstVersion.hash);
  assert.notEqual(
    binding.stagingIdentityKey,
    differentStoryFirstBinding.stagingIdentityKey
  );
  assert.notEqual(
    binding.flightIdentityKey,
    differentStoryFirstBinding.flightIdentityKey
  );

  const auditInput = inputFixture();
  auditInput.approvedEvaluationPlanJson = approvedPlanJson({
    approvedBy: "audit-only-change",
  });
  const auditSnapshot = buildGenerationContractSnapshot(auditInput);
  const auditBinding = buildGenerationContractExecutionBinding({
    snapshotHash: auditSnapshot.contractIdentity.snapshotHash,
    executionIdentityHash: execution.hash,
  });
  assert.equal(
    snapshot.contractIdentity.semanticHash,
    auditSnapshot.contractIdentity.semanticHash
  );
  assert.notEqual(
    snapshot.contractIdentity.snapshotHash,
    auditSnapshot.contractIdentity.snapshotHash
  );
  assert.equal(execution.hash, sameExecution.hash);
  assert.notEqual(binding.stagingIdentityKey, auditBinding.stagingIdentityKey);

  const runtimeAttemptIds = ["attempt-1", "attempt-2"];
  assert.equal(runtimeAttemptIds.length, 2);
  assert.equal(
    buildGenerationExecutionIdentity(executionFixture()).hash,
    execution.hash,
    "outer attempt IDs are not accepted by any content/execution hash API"
  );
}

function immutableBoundaryTests() {
  const source = inputFixture();
  const snapshot = buildGenerationContractSnapshot(source);
  const originalHash = snapshot.contractIdentity.snapshotHash;
  source.currentJobFacts.jobTitle = "Mutated after build";
  source.selectedScenarioFacts.title = "Mutated after build";
  assert.equal(snapshot.currentJobFacts.jobTitle, "Current Backend Engineer");
  assert.equal(
    snapshot.selectedScenarioFacts.title,
    "Historical API incident"
  );
  assert.equal(snapshot.contractIdentity.snapshotHash, originalHash);
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.currentJobFacts), true);
  assert.equal(Object.isFrozen(snapshot.selectedScenarioFacts.answerFields), true);
  assert.throws(() => {
    (snapshot.currentJobFacts as { jobTitle: string }).jobTitle = "forbidden";
  }, TypeError);

  const recovered = parseGenerationContractSnapshot(
    JSON.parse(JSON.stringify(snapshot))
  );
  assert.equal(recovered.contractIdentity.snapshotHash, originalHash);
  const mutableRecovered = JSON.parse(JSON.stringify(snapshot));
  verifyGenerationContractSnapshot(mutableRecovered);
  assert.equal(
    Object.isFrozen(mutableRecovered),
    true,
    "verification must freeze recovered/staged snapshots as a mutation barrier"
  );
  const tampered = structuredClone(snapshot);
  (tampered.currentJobFacts as { jobTitle: string }).jobTitle = "Tampered";
  assert.throws(
    () => parseGenerationContractSnapshot(tampered),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH"
  );

  const execution = buildGenerationExecutionIdentity(executionFixture());
  const boundary = assertGenerationContractBoundaryBinding({
    snapshot,
    expectedSnapshotHash: originalHash,
    executionIdentity: execution,
    expectedExecutionIdentityHash: execution.hash,
  });
  assert.equal(boundary.snapshot.contractIdentity.snapshotHash, originalHash);
  const storyFirstMismatchedExecution =
    JSON.parse(JSON.stringify(execution));
  storyFirstMismatchedExecution.configuration.storyFirstScenarioContractVersion =
    "story-first-scenario-contract-v-mismatched";
  assert.throws(
    () =>
      assertGenerationContractBoundaryBinding({
        snapshot,
        expectedSnapshotHash: originalHash,
        executionIdentity: storyFirstMismatchedExecution,
        expectedExecutionIdentityHash: execution.hash,
      }),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "GENERATION_EXECUTION_IDENTITY_MISMATCH"
  );
  const exactBinding = buildGenerationContractExecutionBinding({
    snapshotHash: originalHash,
    executionIdentityHash: execution.hash,
  });
  assert.deepEqual(
    parseGenerationContractExecutionBinding(
      JSON.parse(JSON.stringify(exactBinding))
    ),
    exactBinding
  );
  assert.throws(
    () => parseGenerationContractExecutionBinding(null),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED"
  );
  const tamperedBinding = {
    ...exactBinding,
    flightIdentityKey: "tampered-flight-key",
  };
  assert.throws(
    () => parseGenerationContractExecutionBinding(tamperedBinding),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "GENERATION_EXECUTION_IDENTITY_MISMATCH"
  );
  assert.throws(
    () =>
      assertGenerationContractBoundaryBinding({
        snapshot,
        expectedSnapshotHash: "f".repeat(64),
        executionIdentity: execution,
        expectedExecutionIdentityHash: execution.hash,
      }),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH"
  );
  assert.throws(
    () =>
      assertGenerationContractBoundaryBinding({
        snapshot,
        expectedSnapshotHash: originalHash,
        executionIdentity: execution,
        expectedExecutionIdentityHash: "f".repeat(64),
      }),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "GENERATION_EXECUTION_IDENTITY_MISMATCH"
  );

  assert.doesNotThrow(() =>
    assertNoGenerationContractMutationPayload({
      questions: [{ id: "q1", rubricCriteria: [] }],
      artifacts: [
        {
          id: "art-1",
          content: {
            generationContractVersion: "domain-field",
            contractIdentity: { example: true },
            configuration: {
              sourceIdentities: ["sample-source"],
              conflicts: ["sample-conflict"],
            },
            document:
              '{"generationContractVersion":"example","conflicts":[]}',
            sourceCode:
              "const contractIdentity = { sourceIdentities, conflicts };",
          },
        },
      ],
    })
  );
  assert.doesNotThrow(
    () =>
      assertNoGenerationContractMutationPayload({
        questions: [
          {
            id: "q1",
            generationContractSnapshotHash: originalHash,
          },
        ],
      })
  );
  assert.throws(
    () =>
      assertNoGenerationContractMutationPayload({
        generationContractSnapshotHash: originalHash,
      }),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED"
  );
  assert.throws(
    () =>
      assertNoGenerationContractMutationPayload({
        issueOwnedFragments: {
          currentSourceIdentities: { jobAnalysisId: "other-job" },
        },
      }),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code === "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED"
  );

  const unsupported = structuredClone(snapshot) as unknown as {
    contractIdentity: { version: string };
  };
  unsupported.contractIdentity.version = "future-version";
  assert.throws(
    () => parseGenerationContractSnapshot(unsupported),
    (error) =>
      error instanceof GenerationContractIdentityError &&
      error.code ===
        "GENERATION_CONTRACT_SNAPSHOT_VERSION_UNSUPPORTED"
  );
  assert.equal(
    snapshot.contractIdentity.version,
    GENERATION_CONTRACT_SNAPSHOT_VERSION
  );
}

function inputFixture(): GenerationContractSnapshotBuildInput {
  return {
    currentSourceIdentities: {
      jobAnalysisId: "job-current-1",
      companyProfileId: "company-1",
    },
    currentJobFacts: {
      jobTitle: "Current Backend Engineer",
      rawRoleFamily: "Backend",
      seniority: "Senior",
      sector: "Fintech",
      companyContext: "Current company context",
    },
    approvedEvaluationPlanJson: approvedPlanJson(),
    selectedScenarioFacts: {
      selectedScenarioId: "scenario-historical-1",
      generationKey: "scenario-ai:historical:v2",
      selectedScenarioInputHash: "b".repeat(64),
      aiMetadataJson: JSON.stringify({
        taskClass: "diagnose_investigate",
        approvedEvaluationPlanHash: "0".repeat(64),
      }),
      title: "Historical API incident",
      variant: "DIFFERENTIATING",
      scenarioType: "API incident analysis",
      problemContext: "A historical payment API intermittently fails.",
      candidateTask: "Diagnose the incident using the supplied evidence.",
      companyContext: "Historical selected company context",
      reportedProblems: ["Intermittent 500 responses"],
      measuredSkillAreas: ["problem_framing", "evidence_based_reasoning"],
      testedSkills: ["REST API", "Debugging"],
      supportingSkills: ["SQL"],
      difficulty: "challenging",
      estimatedDurationMinutes: 45,
      answerFields: ["Diagnosis", "Evidence", "Recommendation"],
      historicalJobFacts: null,
    },
    trustedEvaluatorSourceLedger: [
      {
        id: "rule-2",
        sourceType: "manual_override",
        sourcePath: "approvedPlan.companyNotes",
        statement: "Do not expose evaluator-only evidence.",
      },
      {
        id: "rule-1",
        sourceType: "company_provided",
        sourcePath: "jobAnalysis.scenarioBriefJson",
        statement: "The payment API must remain idempotent.",
      },
    ],
    policyBindings: {
      scenarioWorkPackVersion: "scenario-work-pack-v2",
      scenarioWorkPackEvaluationVersion:
        "scenario-work-pack-evaluation-v3",
      scenarioCaseSpecVersion: "scenario-case-spec-v2",
      evaluatorContractVersion: "scenario-work-pack-evaluation-v3",
      evaluationFrameworkVersion: "evaluation-framework-v1",
      approvedEvaluationPlanSchemaVersion: "approved-evaluation-plan-v1",
      evaluationApproachMaterialContractVersion:
        "evaluation-approach-material-contract-v1",
      candidateEvidenceBudgetVersion: "candidate-evidence-budget-v1",
      candidateEvidenceRedundancyVersion:
        "candidate-evidence-redundancy-v1",
      trustedEvaluatorSourceLedgerVersion:
        "trusted-evaluator-source-ledger-v1",
      roleCapabilityTaxonomyVersion: "role-capability-taxonomy-v2",
      assessmentWorkModeResolverVersion:
        "assessment-work-mode-resolver-v1",
      responseModeContractVersion: "response-mode-contract-v1",
      metricContractVersion: "metric-contract-v1",
      stagingPayloadVersion: "scenario-package-prepared-output-v1",
    },
    securityAndVisibilityBindings: {
      candidateArtifactPolicyVersion: "candidate-artifact-policy-v2",
      candidateArtifactEvidenceContractVersion:
        "candidate-artifact-evidence-contract-v3",
      candidateArtifactSemanticGateVersion:
        "candidate-artifact-semantic-gate-v1",
      logicalEvidenceIdentifierContractVersion:
        "logical-evidence-identifier-contract-v1",
      logicalEvidenceCanonicalizerVersion:
        "work-pack-logical-evidence-canonicalizer-v1",
      questionEvidenceClosureVersion: "question-evidence-closure-v1",
      evaluatorIntegrityVersion: "evaluator-integrity-v1",
      repairPatchVersion: "work-pack-repair-patch-v1",
      downloadEligibilityPolicyVersion:
        "candidate-artifact-download-policy-v1",
    },
    deterministicDerivations: {
      evaluationApproach: {
        status: "RESOLVED",
        resolverVersion: "evaluation-approach-resolution-v1",
        source: "DURABLE_SELECTED_SNAPSHOT",
        id: "debugging_root_cause",
        label: "Debugging and root-cause analysis",
        taskClass: "diagnose_investigate",
        expectedMaterialKinds: [],
        materialContractVersion:
          "evaluation-approach-material-contract-v1",
      },
      materialContract: {
        status: "NOT_APPLICABLE",
        version: "evaluation-approach-material-contract-v1",
        approachId: "debugging_root_cause",
      },
      canonicalRole: {
        status: "RESOLVED",
        resolverVersion: "role-capability-taxonomy-v2",
        canonicalRoleFamilyId: "software_application_engineering",
        source: "explicit_role_family",
      },
      taskClass: {
        status: "RESOLVED",
        resolverVersion: "assessment-work-mode-resolver-v1",
        taskClass: "diagnose_investigate",
        source: "approved_evaluation_approach",
      },
      candidateEvidenceDifficulty: {
        status: "RESOLVED",
        resolverVersion: "candidate-evidence-budget-v1",
        source: "SELECTED_SCENARIO_VARIANT",
        value: "discriminating",
      },
    },
  };
}

function approvedPlan(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: "approved-evaluation-plan-v1",
    catalogVersion: "evaluation-framework-v1",
    approvedJobAnalysisId: "job-current-1",
    evaluationIntent: "balanced_evidence",
    measurementAreaIds: [
      "problem_framing",
      "evidence_based_reasoning",
      "validation_quality",
    ],
    customMeasurementAreas: [],
    priorityIds: [
      "correctness_quality",
      "validation_testing",
      "technical_communication",
    ],
    approachId: "debugging_root_cause",
    customApproach: null,
    durationMinutes: 60,
    depth: "balanced",
    companyNotes: null,
    approvedBy: "company-user-1",
    approvedAt: "2026-07-23T09:15:00+03:00",
    sourceAiPlanRunId: "plan-run-1",
    planInputHash: "plan-input-hash-0001",
    ...overrides,
  };
}

function approvedPlanJson(overrides: Record<string, unknown> = {}) {
  return JSON.stringify(approvedPlan(overrides));
}

function executionFixture(): GenerationExecutionConfiguration {
  return {
    provider: "openai",
    model: "gpt-test-model-1",
    promptVersion: "ai-scenario-work-pack-v11",
    providerJsonSchemaVersion: "ai-scenario-work-pack-schema-v6",
    rawWorkPackSchemaVersion: "raw-ai-work-pack-v1",
    compilerVersion: "ai-artifact-generator-v12",
    validatorVersion: "ai-work-pack-validator-v1",
    validationMode: "structural_only",
    artifactPlannerVersion: "artifact-planner-v5",
    workPackContextVersion: "scenario-work-pack-context-v2",
    assessmentBlueprintVersion: "scenario-assessment-blueprint-v1",
    materialComplexityVersion: "scenario-material-complexity-v1",
    materialRequirementsVersion: "ai-eval-material-requirements-v2",
    scenarioWorkPackEvaluationVersion:
      "scenario-work-pack-evaluation-v3",
    candidatePresentationRepairVersion:
      "candidate-presentation-text-repair-v1",
    creativeWorkSamplePlannerVersion:
      "creative-work-sample-planner-v1",
    workActivityExtractorVersion: "work-activity-extractor-v1",
    workSampleFormatMatrixVersion: "work-sample-format-matrix-v1",
    workSampleSoftCriticVersion: "work-sample-soft-critic-v1",
    domainLeakageGuardVersion: "domain-leakage-guard-v1",
    storyFirstScenarioContractVersion:
      "story-first-scenario-contract-v1",
  };
}

main();
