import assert from "node:assert/strict";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  type CandidateEvidenceBudgetProfile,
} from "../lib/candidate-evidence-budget";
import {
  CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
  buildAndValidateCandidateEvidencePlan,
  buildCandidateEvidencePlan,
  classifyCandidateEvidenceModality,
  validateCandidateEvidencePlan,
  type CandidateEvidenceEvaluatorSurface,
  type CandidateEvidencePlan,
  type CandidateEvidencePlanIssue,
  type CandidateEvidenceSurface,
  type CandidateEvidenceSurfaceArtifact,
} from "../lib/candidate-evidence-plan";

function budget(
  overrides: Partial<CandidateEvidenceBudgetProfile> = {}
): CandidateEvidenceBudgetProfile {
  return {
    version: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    profileId: "balanced",
    minimumCoreArtifacts: 3,
    targetCoreArtifacts: 4,
    maximumCoreArtifacts: 4,
    maximumSupportingArtifacts: 1,
    maximumCandidateVisibleArtifacts: 4,
    requiredEvidenceModalities: [],
    rationaleCodes: ["test_fixture"],
    ...overrides,
  };
}

function artifact(
  id: string,
  type: string,
  subtype: string,
  content: unknown,
  overrides: Partial<CandidateEvidenceSurfaceArtifact> = {}
): CandidateEvidenceSurfaceArtifact {
  return {
    id,
    type,
    subtype,
    title: `Evidence ${id}`,
    description: `Candidate evidence ${id}`,
    languageOrFormat: "application/json",
    candidateVisible: true,
    content,
    ...overrides,
  };
}

function surface(
  artifacts: CandidateEvidenceSurfaceArtifact[],
  questionRefs: Record<string, string[]>
): CandidateEvidenceSurface {
  return {
    artifacts,
    questions: Object.entries(questionRefs).map(([id, artifactIds]) => ({
      id,
      required: true,
      relevantArtifactIds: artifactIds,
      referencedArtifactIds: artifactIds,
    })),
  };
}

function issueCodes(value: { issues: readonly CandidateEvidencePlanIssue[] }) {
  return value.issues.map((issue) => issue.code);
}

function noRedundancyIssues(value: {
  issues: readonly CandidateEvidencePlanIssue[];
}) {
  assert.equal(
    value.issues.some(
      (issue) =>
        issue.code === "ARTIFACT_EXACT_DUPLICATE" ||
        issue.code === "ARTIFACT_SEMANTIC_REDUNDANCY"
    ),
    false,
    JSON.stringify(value.issues, null, 2)
  );
}

function testVersionAndModalityClassification() {
  assert.equal(
    CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    "candidate-evidence-redundancy-v1"
  );
  assert.equal(
    classifyCandidateEvidenceModality(
      artifact("A_CODE", "code", "source_code", {
        kind: "source_code",
        code: "export const value = 1;",
      })
    ),
    "source_code"
  );
  assert.equal(
    classifyCandidateEvidenceModality(
      artifact("A_TEST", "testing", "failing_test", {
        kind: "test_cases",
        assertion: "expected false",
      })
    ),
    "failing_test"
  );
  const aliasCases = [
    ["source_code", "current_source", "source_code"],
    ["testing", "test_cases", "failing_test"],
    ["data", "data_table", "data_table"],
    ["api", "api_contract", "api_trace"],
    ["observability", "logs", "event_log"],
  ] as const;
  for (const [type, subtype, expected] of aliasCases) {
    assert.equal(
      classifyCandidateEvidenceModality(
        artifact(`A_${type}`, type, subtype, { kind: subtype, rawValue: "X-1" })
      ),
      expected,
      `${type}/${subtype}`
    );
  }
  const validationSubtypeCases = [
    ["source_code", "form_validation", "source_code"],
    ["api", "validation_contract", "api_trace"],
    ["data", "validation_table", "data_table"],
  ] as const;
  for (const [type, subtype, expected] of validationSubtypeCases) {
    assert.equal(
      classifyCandidateEvidenceModality(
        artifact(`A_${type}_${subtype}`, type, subtype, {
          kind: type,
          rawValue: "VALIDATION-1",
        })
      ),
      expected,
      `generic validation text must not override ${type}`
    );
  }
}

function testSourceCodeAndFailingTestAreDistinct() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_CODE", "code", "source_code", {
          kind: "source_code",
          path: "src/OperationPanel.tsx",
          language: "typescript",
          code: [
            "function OperationPanel() {",
            "  return refreshOperation('OP-17', 'DELAYED');",
            "}",
          ].join("\n"),
        }),
        artifact("A_TEST", "testing", "failing_test", {
          kind: "test_cases",
          testName: "OperationPanel refreshOperation OP-17",
          assertion: "expected DELAYED badge to announce refresh",
          observedValue: "aria-live is silent",
          expectedValue: "aria-live announces DELAYED",
          failureLocation: "OperationPanel.tsx:42",
        }),
      ],
      { Q1: ["A_CODE"], Q2: ["A_TEST"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
      requiredEvidenceModalities: ["source_code"],
    }),
  });
  noRedundancyIssues(result);
  assert.deepEqual(result.plan.coreArtifactIds, ["A_CODE", "A_TEST"]);
  assert.equal(result.ok, true, JSON.stringify(result.issues, null, 2));
}

function testApiAndStateTransitionAreDistinct() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_API", "api", "api_response", {
          kind: "api_contract",
          operationId: "OP-17",
          requestId: "REQ-921",
          responseStatus: 202,
          responseBody: "refresh accepted",
        }),
        artifact("A_STATE", "observability", "state_transition", {
          kind: "state_transition",
          operationId: "OP-17",
          transitionId: "STATE-712",
          before: "STALE",
          after: "REFRESHING",
        }),
      ],
      { Q1: ["A_API", "A_STATE"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  noRedundancyIssues(result);
  assert.equal(result.plan.redundantArtifactIds.length, 0);
}

function testDesktopAndTabletPlatformPairAreDistinct() {
  const shared = {
    kind: "screen_mock",
    screenName: "Operation OP-17",
    visibleElements: ["DELAYED", "aria-expanded=false", "updated 10:14:08"],
  };
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_DESKTOP", "screen_mock", "current_render", {
          ...shared,
          device: "desktop",
          viewport: "1440x900",
          layoutBlocks: ["details panel visible"],
        }),
        artifact("A_TABLET", "screen_mock", "current_render", {
          ...shared,
          device: "tablet",
          viewport: "768x1024",
          layoutBlocks: ["details panel clipped after 620px"],
        }),
      ],
      { Q1: ["A_DESKTOP", "A_TABLET"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  noRedundancyIssues(result);
  assert.equal(result.plan.redundantArtifactIds.length, 0);
}

function testDifferentLogsAreDistinct() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_LOG_1", "observability", "event_log", {
          kind: "logs",
          correlationId: "CORR-101",
          eventName: "REFRESH_REQUESTED",
          timestamp: "10:14:08.101",
          rawMessage: "OP-17 refresh queued by user",
        }),
        artifact("A_LOG_2", "observability", "event_log", {
          kind: "logs",
          correlationId: "CORR-202",
          eventName: "CACHE_INVALIDATION_TIMEOUT",
          timestamp: "10:14:09.994",
          rawMessage: "OP-17 cache invalidation exceeded 1800ms",
        }),
      ],
      { Q1: ["A_LOG_1", "A_LOG_2"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  noRedundancyIssues(result);
  assert.ok(
    result.plan.artifactContributions.every(
      (contribution) => contribution.uniqueEvidenceAtomCount > 0
    )
  );
}

function testScreenAndStateCardCrossShapeRedundancy() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_SCREEN", "screen_mock", "current_render", {
          kind: "screen_mock",
          device: "desktop",
          screenName: "OP-17",
          visibleElements: [
            "OP-17",
            "DELAYED",
            "aria-expanded=false",
            "updated 10:14:08",
          ],
        }),
        artifact("A_STATE_CARD", "state_cards", "state_cards", {
          kind: "state_cards",
          cards: [
            {
              stateName: "OP-17",
              platform: "desktop",
              currentBehavior:
                "OP-17 is DELAYED; aria-expanded=false; updated 10:14:08",
            },
          ],
        }),
      ],
      { Q1: ["A_SCREEN", "A_STATE_CARD"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  assert.ok(issueCodes(result).includes("ARTIFACT_SEMANTIC_REDUNDANCY"));
  assert.deepEqual(result.plan.redundantArtifactIds, ["A_STATE_CARD"]);
  assert.ok(
    issueCodes(result).includes("ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING")
  );
}

function testPairedScreensMakeCombinedStateSummaryRedundant() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_DESKTOP", "screen_mock", "current_render", {
          kind: "screen_mock",
          device: "desktop",
          visibleElements: [
            "operationId=OP-1842",
            "statusBadge=BERTH_CHANGED",
            "eventTimestamp=2026-07-18T10:14:08Z",
            "aria-expanded=false",
          ],
        }),
        artifact("A_TABLET", "screen_mock", "current_render", {
          kind: "screen_mock",
          device: "tablet",
          visibleElements: [
            "operationId=OP-1842",
            "statusBadge=ARRIVAL_PENDING",
            "eventTimestamp=2026-07-18T10:14:08Z",
            "aria-expanded=false",
          ],
        }),
        artifact("A_STATE_SUMMARY", "state_cards", "state_cards", {
          kind: "state_cards",
          cards: [
            {
              stateName: "OP-1842 desktop",
              platform: "desktop",
              currentBehavior:
                "statusBadge=BERTH_CHANGED eventTimestamp=2026-07-18T10:14:08Z aria-expanded=false",
            },
            {
              stateName: "OP-1842 tablet",
              platform: "tablet",
              currentBehavior:
                "statusBadge=ARRIVAL_PENDING eventTimestamp=2026-07-18T10:14:08Z aria-expanded=false",
            },
          ],
        }),
      ],
      { Q1: ["A_DESKTOP", "A_TABLET", "A_STATE_SUMMARY"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  assert.deepEqual(result.plan.redundantArtifactIds, ["A_STATE_SUMMARY"]);
  assert.ok(issueCodes(result).includes("ARTIFACT_SEMANTIC_REDUNDANCY"));
  assert.equal(
    result.plan.redundantArtifactIds.includes("A_DESKTOP") ||
      result.plan.redundantArtifactIds.includes("A_TABLET"),
    false,
    "distinct platform captures remain independent raw evidence"
  );
}

function testTableAndProseSummaryCrossShapeRedundancy() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_TABLE", "data", "data_table", {
          kind: "data_table",
          tableName: "operations",
          columns: ["operationId", "event", "timestamp", "responseCode"],
          rows: [
            {
              operationId: "OP-17",
              event: "RETRY_TIMEOUT",
              timestamp: "10:14:08",
              responseCode: "504",
            },
          ],
        }),
        artifact("A_SUMMARY", "component_audit", "summary", {
          kind: "component_audit",
          componentName: "OperationsTable",
          currentVariants: [
            "OP-17 RETRY_TIMEOUT at 10:14:08 returned 504",
          ],
        }),
      ],
      { Q1: ["A_TABLE", "A_SUMMARY"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  assert.ok(issueCodes(result).includes("ARTIFACT_SEMANTIC_REDUNDANCY"));
  assert.deepEqual(result.plan.redundantArtifactIds, ["A_SUMMARY"]);
}

function testExactDuplicateIgnoresTitleAndFileName() {
  const content = {
    kind: "logs",
    correlationId: "CORR-77",
    eventName: "SUBMIT_REJECTED",
    timestamp: "10:22:04.110",
    rawMessage: "OP-17 validation returned 409",
  };
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_FIRST", "observability", "event_log", content, {
          title: "Raw event evidence",
          fileName: "first.json",
        }),
        artifact("A_SECOND", "observability", "event_log", { ...content }, {
          title: "Different presentation title",
          fileName: "second.json",
        }),
      ],
      { Q1: ["A_FIRST", "A_SECOND"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  assert.ok(issueCodes(result).includes("ARTIFACT_EXACT_DUPLICATE"));
  assert.deepEqual(result.plan.redundantArtifactIds, ["A_SECOND"]);
}

function testUniqueContributionCoreSupportingAndModelTierIsIgnored() {
  const artifacts = [
    artifact("A_CODE", "code", "source_code", {
      kind: "source_code",
      path: "src/OperationPanel.tsx",
      code: "const operation = selectOperation('OP-17');",
    }),
    artifact("A_API", "api", "api_response", {
      kind: "api_contract",
      operationId: "OP-17",
      requestId: "REQ-18",
      responseStatus: 202,
    }),
    artifact("A_STATE", "observability", "state_transition", {
      kind: "state_transition",
      operationId: "OP-17",
      transitionId: "STATE-44",
      after: "REFRESHING",
    }),
    artifact("A_TEST", "testing", "failing_test", {
      kind: "test_cases",
      operationId: "OP-17",
      testName: "Operation panel refresh",
      observedValue: "DELAYED",
      expectedValue: "REFRESHED",
    }),
  ];
  // A model-authored claim is present at runtime but is not part of the
  // authoritative surface/type consumed by the planner.
  Object.assign(artifacts[0], { evidenceTier: "supporting", priority: 99 });
  Object.assign(artifacts[3], { evidenceTier: "core", priority: 1 });

  const plan = buildCandidateEvidencePlan({
    candidateSurface: surface(artifacts, {
      Q1: ["A_CODE", "A_API", "A_STATE", "A_TEST"],
    }),
    budgetProfile: budget({
      targetCoreArtifacts: 3,
      requiredEvidenceModalities: ["source_code"],
    }),
  });
  assert.equal(plan.coreArtifactIds.length, 3);
  assert.equal(plan.supportingArtifactIds.length, 1);
  assert.equal(plan.redundantArtifactIds.length, 0);
  assert.equal(
    plan.artifactContributions.find(({ artifactId }) => artifactId === "A_CODE")
      ?.evidenceTier,
    "core"
  );
  assert.equal(plan.artifactContributions[0].artifactId, "A_CODE");
  assert.ok(
    plan.artifactContributions.every(
      (contribution, index) =>
        contribution.priority === index + 1 &&
        contribution.uniqueEvidenceAtomCount >= 1
    )
  );
}

function testRequiredModalityAndAbsoluteMaximumValidation() {
  const missing = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_SCREEN", "screen_mock", "current_render", {
          kind: "screen_mock",
          screenName: "OP-1",
          visibleElements: ["queued"],
        }),
      ],
      { Q1: ["A_SCREEN"] }
    ),
    budgetProfile: budget({ requiredEvidenceModalities: ["source_code"] }),
  });
  assert.ok(issueCodes(missing).includes("REQUIRED_EVIDENCE_MODALITY_MISSING"));

  const sevenArtifacts = Array.from({ length: 7 }, (_, index) =>
    artifact(`A_${index + 1}`, "observability", "event_log", {
      kind: "logs",
      correlationId: `CORR-${100 + index}`,
      eventName: `UNIQUE_EVENT_${index + 1}`,
      timestamp: `10:14:${20 + index}.001`,
      rawMessage: `Unique raw event payload ${index + 1}`,
    })
  );
  const over = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      sevenArtifacts,
      Object.fromEntries(
        sevenArtifacts.map((entry, index) => [`Q${index + 1}`, [entry.id]])
      )
    ),
    budgetProfile: budget({
      profileId: "complex",
      minimumCoreArtifacts: 4,
      targetCoreArtifacts: 5,
      maximumCoreArtifacts: 5,
      maximumSupportingArtifacts: 1,
      maximumCandidateVisibleArtifacts: 6,
    }),
  });
  assert.ok(
    issueCodes(over).includes("CANDIDATE_EVIDENCE_ABSOLUTE_MAX_EXCEEDED")
  );
  assert.ok(issueCodes(over).includes("CANDIDATE_EVIDENCE_BUDGET_EXCEEDED"));
}

function testDeclaredRawModalityCannotBeSpoofedByTypeOrKind() {
  const repeatedObservedText =
    "OP-17 desktop status is DELAYED and aria-expanded=false at 10:14:08";
  const spoofed = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_SCREEN", "screen_mock", "current_render", {
          kind: "screen_mock",
          device: "desktop",
          visibleElements: [repeatedObservedText],
        }),
        artifact("A_FAKE_LOG", "logs", "event_log", {
          kind: "logs",
          logLines: [],
          notes: [repeatedObservedText],
        }),
      ],
      { Q1: ["A_SCREEN", "A_FAKE_LOG"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
      requiredEvidenceModalities: ["event_log"],
    }),
  });
  assert.ok(
    issueCodes(spoofed).includes("REQUIRED_EVIDENCE_MODALITY_MISSING"),
    JSON.stringify(spoofed.issues, null, 2)
  );
  assert.ok(
    spoofed.issues.some(
      (issue) =>
        issue.code === "ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING" &&
        issue.artifactId === "A_FAKE_LOG"
    ),
    JSON.stringify(spoofed.issues, null, 2)
  );
  assert.equal(
    spoofed.plan.artifactContributions.find(
      (entry) => entry.artifactId === "A_FAKE_LOG"
    )?.requiredByMaterialContract,
    false
  );

  const rawLog = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_LOG", "logs", "event_log", {
          kind: "logs",
          logLines: [
            {
              timestamp: "2026-07-18T10:14:08Z",
              correlationId: "CORR-17",
              message: "OP-17 refresh rejected",
            },
          ],
        }),
      ],
      { Q1: ["A_LOG"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 1,
      targetCoreArtifacts: 1,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
      requiredEvidenceModalities: ["event_log"],
    }),
  });
  assert.equal(rawLog.ok, true, JSON.stringify(rawLog.issues, null, 2));
}

function evaluatorFixture(): CandidateEvidenceEvaluatorSurface {
  return {
    answerSectionRubric: [
      {
        answerSectionId: "Q1",
        measuredCapabilityIds: ["frontend_diagnosis"],
        criteria: [
          {
            id: "Q1_C1",
            capabilityId: "frontend_diagnosis",
            evidenceRefs: [
              { artifactId: "A_CODE", fieldId: "code" },
              { artifactId: "A_TEST", fieldId: "observedValue" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [
      {
        id: "F1",
        requiredEvidenceRefs: [
          { artifactId: "A_CODE", fieldId: "code" },
          { artifactId: "A_TEST", fieldId: "observedValue" },
        ],
      },
    ],
  };
}

function mutateToSupportingOnly(
  plan: CandidateEvidencePlan,
  artifactId: string
): CandidateEvidencePlan {
  return {
    ...plan,
    coreArtifactIds: plan.coreArtifactIds.filter((id) => id !== artifactId),
    supportingArtifactIds: [...plan.supportingArtifactIds, artifactId],
    artifactContributions: plan.artifactContributions.map((contribution) =>
      contribution.artifactId === artifactId
        ? { ...contribution, evidenceTier: "supporting" }
        : contribution
    ),
    questionCoverage: plan.questionCoverage.map((coverage) => ({
      ...coverage,
      coreArtifactIds: coverage.coreArtifactIds.filter((id) => id !== artifactId),
      supportingArtifactIds: [...coverage.supportingArtifactIds, artifactId],
    })),
  };
}

function testCoreOnlySolvabilityAndEvaluatorSupportingOnly() {
  const candidateSurface = surface(
    [
      artifact("A_CODE", "code", "source_code", {
        kind: "source_code",
        path: "src/OperationPanel.tsx",
        code: "const operation = selectOperation('OP-17');",
      }),
      artifact("A_TEST", "testing", "failing_test", {
        kind: "test_cases",
        testName: "OperationPanel OP-17 refresh",
        observedValue: "DELAYED",
        expectedValue: "REFRESHED",
      }),
    ],
    { Q1: ["A_CODE", "A_TEST"] }
  );
  const evidenceBudget = budget({
    profileId: "lean",
    minimumCoreArtifacts: 2,
    targetCoreArtifacts: 2,
    maximumCoreArtifacts: 3,
    maximumSupportingArtifacts: 0,
    maximumCandidateVisibleArtifacts: 3,
    requiredEvidenceModalities: ["source_code"],
  });
  const evaluatorPack = evaluatorFixture();
  const plan = buildCandidateEvidencePlan({
    candidateSurface,
    budgetProfile: evidenceBudget,
    evaluatorPack,
  });
  const valid = validateCandidateEvidencePlan({
    candidateSurface,
    budgetProfile: evidenceBudget,
    evaluatorPack,
    plan,
  });
  assert.equal(valid.ok, true, JSON.stringify(valid.issues, null, 2));
  assert.equal(plan.questionCoverage[0].coreArtifactIds.length, 2);

  const bothSupporting = mutateToSupportingOnly(
    mutateToSupportingOnly(plan, "A_CODE"),
    "A_TEST"
  );
  const invalid = validateCandidateEvidencePlan({
    candidateSurface,
    budgetProfile: evidenceBudget,
    evaluatorPack,
    plan: bothSupporting,
  });
  assert.ok(
    issueCodes(invalid).includes("QUESTION_CORE_EVIDENCE_UNAVAILABLE")
  );
  assert.ok(issueCodes(invalid).includes("EVALUATOR_SUPPORTING_EVIDENCE_ONLY"));
  assert.ok(
    issueCodes(invalid).includes("ARTIFACT_SUPPORTING_EVIDENCE_NOT_JUSTIFIED")
  );
}

function testQuestionSoleEvidenceIsAlwaysCore() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_Q1", "observability", "event_log", {
          kind: "logs",
          correlationId: "CORR-Q1",
          eventName: "Q1_EVENT",
          timestamp: "10:00:01.001",
        }),
        artifact("A_Q2", "data", "data_table", {
          kind: "data_table",
          tableName: "q2_rows",
          columns: ["rowId", "rawValue"],
          rows: [{ rowId: "ROW-Q2", rawValue: "VALUE-Q2" }],
        }),
      ],
      { Q1: ["A_Q1"], Q2: ["A_Q2"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  assert.equal(result.ok, true, JSON.stringify(result.issues, null, 2));
  assert.deepEqual(result.plan.coreArtifactIds.sort(), ["A_Q1", "A_Q2"]);
  assert.deepEqual(
    result.plan.artifactContributions.map((entry) => [
      entry.artifactId,
      entry.soleEvidenceForQuestionIds,
    ]),
    [
      ["A_Q1", ["Q1"]],
      ["A_Q2", ["Q2"]],
    ]
  );
}

function testCompiledCandidatePackSurfaceAdapter() {
  const artifacts = [
    artifact("A_COMPILED_1", "code", "source_code", {
      kind: "source_code",
      path: "src/CompiledPanel.tsx",
      code: "export const compiledPanel = select('COMPILED-1');",
    }),
    artifact("A_COMPILED_2", "testing", "test_cases", {
      kind: "test_cases",
      testName: "compiled panel test",
      observedValue: "OBSERVED-COMPILED",
      expectedValue: "EXPECTED-COMPILED",
    }),
  ];
  const plan = buildCandidateEvidencePlan({
    candidatePack: {
      artifacts,
      answerSections: [
        {
          id: "Q_COMPILED",
          required: true,
          relevantArtifactIds: artifacts.map((entry) => entry.id),
        },
      ],
    },
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
      requiredEvidenceModalities: ["source_code"],
    }),
  });
  assert.deepEqual(plan.coreArtifactIds, ["A_COMPILED_1", "A_COMPILED_2"]);
  assert.deepEqual(plan.questionCoverage, [
    {
      questionId: "Q_COMPILED",
      coreArtifactIds: ["A_COMPILED_1", "A_COMPILED_2"],
      supportingArtifactIds: [],
    },
  ]);
}

function testUnusedUniqueArtifactIsNotPromotedToCore() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_REQUIRED", "observability", "event_log", {
          kind: "logs",
          correlationId: "CORR-REQUIRED",
          eventName: "REQUIRED_EVENT",
          timestamp: "10:15:01.001",
        }),
        artifact("A_UNUSED", "data", "data_table", {
          kind: "data_table",
          tableName: "unreferenced_unique_rows",
          columns: ["rowId", "rawValue"],
          rows: [{ rowId: "UNUSED-1", rawValue: "UNIQUE-991" }],
        }),
      ],
      { Q1: ["A_REQUIRED"] }
    ),
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 3,
      maximumSupportingArtifacts: 0,
      maximumCandidateVisibleArtifacts: 3,
    }),
  });
  assert.deepEqual(result.plan.coreArtifactIds, ["A_REQUIRED"]);
  assert.deepEqual(result.plan.supportingArtifactIds, ["A_UNUSED"]);
  assert.ok(
    issueCodes(result).includes("ARTIFACT_SUPPORTING_EVIDENCE_NOT_JUSTIFIED")
  );
}

function testMinimumCoreBudgetIsFatal() {
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface: surface(
      [
        artifact("A_Q1", "observability", "event_log", {
          kind: "logs",
          correlationId: "CORR-MIN-1",
          eventName: "MINIMUM_EVENT_ONE",
          timestamp: "10:25:01.001",
        }),
        artifact("A_Q2", "testing", "test_cases", {
          kind: "test_cases",
          testName: "Minimum evidence test",
          observedValue: "OBSERVED-MIN-2",
          expectedValue: "EXPECTED-MIN-2",
        }),
      ],
      { Q1: ["A_Q1"], Q2: ["A_Q2"] }
    ),
    budgetProfile: budget({
      minimumCoreArtifacts: 3,
      targetCoreArtifacts: 3,
    }),
  });
  assert.equal(result.plan.coreArtifactIds.length, 2);
  assert.ok(
    issueCodes(result).includes("CANDIDATE_EVIDENCE_MINIMUM_CORE_UNSATISFIED")
  );
}

function testPlannerPriorityIsInvariantToModelOrder() {
  const artifacts = [
    artifact("A_CODE", "code", "source_code", {
      kind: "source_code",
      path: "src/OperationPanel.tsx",
      language: "typescript",
      code: "export const operationId = 'OP-ORDER-17';",
    }),
    artifact("B_API", "api", "api_response", {
      kind: "api_contract",
      operationId: "OP-ORDER-17",
      requestId: "REQ-ORDER-17",
      responseStatus: 202,
    }),
    artifact("C_TRACE", "observability", "event_log", {
      kind: "logs",
      operationId: "OP-ORDER-17",
      correlationId: "CORR-ORDER-17",
      eventName: "REFRESH_QUEUED",
      timestamp: "10:40:01.001",
    }),
    artifact("D_TEST", "testing", "failing_test", {
      kind: "test_cases",
      operationId: "OP-ORDER-17",
      testName: "Operation refresh order",
      observedValue: "QUEUED",
      expectedValue: "REFRESHED",
    }),
  ];
  const questionRefs = { Q1: artifacts.map((entry) => entry.id) };
  const evidenceBudget = budget({
    minimumCoreArtifacts: 3,
    targetCoreArtifacts: 3,
    maximumCoreArtifacts: 3,
    maximumSupportingArtifacts: 1,
    maximumCandidateVisibleArtifacts: 4,
    requiredEvidenceModalities: ["source_code"],
  });
  const forward = buildCandidateEvidencePlan({
    candidateSurface: surface(artifacts, questionRefs),
    budgetProfile: evidenceBudget,
  });
  const reversed = buildCandidateEvidencePlan({
    candidateSurface: surface([...artifacts].reverse(), questionRefs),
    budgetProfile: evidenceBudget,
  });

  assert.deepEqual(
    reversed,
    forward,
    "Planner tier and priority must not inherit model artifact order."
  );
  assert.notDeepEqual(
    reversed.artifactContributions.map((entry) => entry.artifactId),
    [...artifacts].reverse().map((entry) => entry.id)
  );
}

function testSoleCapabilityEvidenceIsCore() {
  const candidateSurface = surface(
    [
      artifact("A_CONTEXT", "data", "data_table", {
        kind: "data_table",
        tableName: "operation_context",
        columns: ["operationId", "currentStatus"],
        rows: [{ operationId: "OP-CAP-1", currentStatus: "PENDING" }],
      }),
      artifact("Z_CAPABILITY", "observability", "event_log", {
        kind: "logs",
        correlationId: "CORR-CAP-1",
        eventName: "CAPABILITY_SPECIFIC_EVENT",
        timestamp: "10:45:01.001",
        rawMessage: "OP-CAP-1 transition remained pending after refresh",
      }),
    ],
    { Q_CAP: ["A_CONTEXT", "Z_CAPABILITY"] }
  );
  const evaluatorPack: CandidateEvidenceEvaluatorSurface = {
    answerSectionRubric: [
      {
        answerSectionId: "Q_CAP",
        measuredCapabilityIds: ["incident_correlation"],
        criteria: [
          {
            id: "Q_CAP_C1",
            capabilityId: "incident_correlation",
            evidenceRefs: [
              { artifactId: "Z_CAPABILITY", fieldId: "rawMessage" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [],
  };
  const plan = buildCandidateEvidencePlan({
    candidateSurface,
    evaluatorPack,
    budgetProfile: budget({
      profileId: "lean",
      minimumCoreArtifacts: 1,
      targetCoreArtifacts: 1,
      maximumCoreArtifacts: 2,
      maximumSupportingArtifacts: 1,
      maximumCandidateVisibleArtifacts: 2,
    }),
  });

  assert.deepEqual(plan.coreArtifactIds, ["Z_CAPABILITY"]);
  const capabilityEvidence = plan.artifactContributions.find(
    (entry) => entry.artifactId === "Z_CAPABILITY"
  );
  assert.ok(capabilityEvidence);
  assert.deepEqual(capabilityEvidence.supportedCapabilityIds, [
    "incident_correlation",
  ]);
  assert.deepEqual(
    capabilityEvidence.soleEvidenceForQuestionIds,
    [],
    "Capability-only evidence must be core even when it is not the sole question provider."
  );
}

function testJustifiedSupportingEvidenceKeepsCoreSolvability() {
  const artifacts = [
    artifact("A_CODE", "code", "source_code", {
      kind: "source_code",
      path: "src/OperationPanel.tsx",
      language: "typescript",
      code: "const operationId = 'OP-SUPPORT-17'; return refresh(operationId);",
    }),
    artifact("B_TRACE", "observability", "event_log", {
      kind: "logs",
      operationId: "OP-SUPPORT-17",
      correlationId: "CORR-SUPPORT-17",
      eventName: "REFRESH_TIMEOUT",
      timestamp: "10:50:01.001",
      rawMessage: "OP-SUPPORT-17 refresh timed out after 1800ms",
    }),
    artifact("Z_TEST", "testing", "failing_test", {
      kind: "test_cases",
      operationId: "OP-SUPPORT-17",
      testName: "OperationPanel refresh timeout",
      assertion: "refresh completes within 1800ms",
      observedValue: "timeout",
      expectedValue: "completed",
      failureLocation: "OperationPanel.test.tsx:42",
    }),
  ];
  const candidateSurface = surface(artifacts, {
    Q1: artifacts.map((entry) => entry.id),
  });
  const evaluatorPack: CandidateEvidenceEvaluatorSurface = {
    answerSectionRubric: [
      {
        answerSectionId: "Q1",
        measuredCapabilityIds: ["frontend_diagnosis"],
        criteria: [
          {
            id: "Q1_C1",
            capabilityId: "frontend_diagnosis",
            evidenceRefs: [
              { artifactId: "A_CODE", fieldId: "code" },
              { artifactId: "B_TRACE", fieldId: "rawMessage" },
              { artifactId: "Z_TEST", fieldId: "observedValue" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [
      {
        id: "F_SUPPORT",
        requiredEvidenceRefs: [
          { artifactId: "A_CODE", fieldId: "code" },
          { artifactId: "Z_TEST", fieldId: "observedValue" },
        ],
      },
    ],
  };
  const result = buildAndValidateCandidateEvidencePlan({
    candidateSurface,
    evaluatorPack,
    budgetProfile: budget({
      minimumCoreArtifacts: 2,
      targetCoreArtifacts: 2,
      maximumCoreArtifacts: 2,
      maximumSupportingArtifacts: 1,
      maximumCandidateVisibleArtifacts: 3,
      requiredEvidenceModalities: ["source_code"],
    }),
  });

  assert.equal(result.ok, true, JSON.stringify(result.issues, null, 2));
  assert.equal(result.plan.coreArtifactIds.length, 2);
  assert.equal(result.plan.supportingArtifactIds.length, 1);
  assert.ok(result.plan.questionCoverage[0]?.coreArtifactIds.length);
  const criterionRefs = evaluatorPack.answerSectionRubric[0].criteria[0].evidenceRefs;
  assert.ok(
    criterionRefs.some((ref) => result.plan.coreArtifactIds.includes(ref.artifactId))
  );
  assert.ok(
    criterionRefs.some((ref) =>
      result.plan.supportingArtifactIds.includes(ref.artifactId)
    )
  );
  const expectedFinding = evaluatorPack.expectedFindings?.[0];
  assert.ok(expectedFinding);
  assert.ok(
    expectedFinding.requiredEvidenceRefs.some((ref) =>
      result.plan.coreArtifactIds.includes(ref.artifactId)
    )
  );
}

function run() {
  testVersionAndModalityClassification();
  testSourceCodeAndFailingTestAreDistinct();
  testApiAndStateTransitionAreDistinct();
  testDesktopAndTabletPlatformPairAreDistinct();
  testDifferentLogsAreDistinct();
  testScreenAndStateCardCrossShapeRedundancy();
  testPairedScreensMakeCombinedStateSummaryRedundant();
  testTableAndProseSummaryCrossShapeRedundancy();
  testExactDuplicateIgnoresTitleAndFileName();
  testUniqueContributionCoreSupportingAndModelTierIsIgnored();
  testRequiredModalityAndAbsoluteMaximumValidation();
  testDeclaredRawModalityCannotBeSpoofedByTypeOrKind();
  testCoreOnlySolvabilityAndEvaluatorSupportingOnly();
  testQuestionSoleEvidenceIsAlwaysCore();
  testCompiledCandidatePackSurfaceAdapter();
  testUnusedUniqueArtifactIsNotPromotedToCore();
  testMinimumCoreBudgetIsFatal();
  testPlannerPriorityIsInvariantToModelOrder();
  testSoleCapabilityEvidenceIsCore();
  testJustifiedSupportingEvidenceKeepsCoreSolvability();
  console.log("candidate evidence plan tests passed");
}

run();
