import assert from "node:assert/strict";
import {
  projectCandidateWorkPack,
  validateCandidateArtifactSemanticLeaks,
  type ArtifactPolicyArtifact,
  type ArtifactPolicyQuestion,
  type CandidateWorkPackProjectionResult,
} from "../lib/candidate-artifact-policy";
import {
  QUESTION_EVIDENCE_CLOSURE_VERSION,
  closeQuestionRubricEvidenceMembership,
  type QuestionEvidenceClosureQuestion,
} from "../lib/question-evidence-closure";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  type CandidateEvidenceBudgetProfile,
} from "../lib/candidate-evidence-budget";
import {
  buildCandidateEvidencePlan,
  validateCandidateEvidencePlan,
} from "../lib/candidate-evidence-plan";

type EvidenceRef = { artifactId: string; fieldId: string };

type TestQuestion = ArtifactPolicyQuestion & QuestionEvidenceClosureQuestion & {
  title: string;
  phase: "analysis";
  prompt: string;
  required: boolean;
  requiredParts: string[];
  responseMode: "diagnosis_and_recommendation";
  estimatedMinutes: number;
  referencedEvidenceIds: string[];
  rubricCriteria: Array<{
    id: string;
    evidenceRefs: EvidenceRef[];
  }>;
};

type TestArtifact = ArtifactPolicyArtifact & {
  assessmentRole:
    | "current_state_evidence"
    | "raw_failure_evidence"
    | "supporting_context"
    | "evaluator_only";
};

type TestWorkPack = {
  artifacts: TestArtifact[];
  questions: TestQuestion[];
};

function logsArtifact(
  id: string,
  overrides: Partial<TestArtifact> = {}
): TestArtifact {
  return {
    id,
    type: "logs",
    subtype: "event_log",
    title: "Observed event log",
    candidateDescription: "Observed runtime events.",
    mimeType: "application/json",
    fileName: `${id}.json`,
    assessmentRole: "raw_failure_evidence",
    candidateVisible: true,
    downloadable: true,
    content: {
      logLines: [
        {
          timestamp: "2026-07-20T12:01:04Z",
          level: "warn",
          message: "berth.changed received",
          correlationId: "corr-17",
        },
      ],
    },
    ...overrides,
  };
}

function sourceArtifact(
  id: string,
  overrides: Partial<TestArtifact> = {}
): TestArtifact {
  return {
    id,
    type: "source_code",
    subtype: "playwright_spec",
    title: "Current Playwright source",
    candidateDescription: "Current source under investigation.",
    mimeType: "text/typescript",
    fileName: `${id}.ts`,
    assessmentRole: "current_state_evidence",
    candidateVisible: true,
    downloadable: true,
    content: {
      language: "typescript",
      code: "expect(await page.locator('[data-berth]').textContent()).toBe(wsBerthId);",
    },
    ...overrides,
  };
}

function apiArtifact(
  id: string,
  overrides: Partial<TestArtifact> = {}
): TestArtifact {
  return {
    id,
    type: "api_contract",
    subtype: "rest_schema",
    title: "Current berth assignment API contract",
    candidateDescription: "Current REST contract shape.",
    mimeType: "application/json",
    fileName: `${id}.json`,
    assessmentRole: "current_state_evidence",
    candidateVisible: true,
    downloadable: true,
    content: {
      method: "GET",
      path: "/api/v1/operations/berth-assignment",
      query: [],
      requestSchema: "{ operationId: string }",
      successResponseSchema:
        "{ operationId: string, berthId: string, updatedAt: string }",
      errorResponseSchema: "{ code: string, message: string }",
    },
    ...overrides,
  };
}

function dataArtifact(
  id: string,
  overrides: Partial<TestArtifact> = {}
): TestArtifact {
  return {
    id,
    type: "data_table",
    subtype: "observed_run",
    title: "Observed assignment run",
    candidateDescription: "Observed candidate-safe runtime values.",
    mimeType: "application/json",
    fileName: `${id}.json`,
    assessmentRole: "supporting_context",
    candidateVisible: true,
    downloadable: true,
    content: {
      columns: [
        { id: "runId", label: "Run", description: null },
        { id: "apiBerthId", label: "API berth", description: null },
      ],
      rows: [
        {
          cells: [
            { columnId: "runId", cellValue: "run-41a" },
            { columnId: "apiBerthId", cellValue: "B-17" },
          ],
        },
      ],
    },
    ...overrides,
  };
}

function question(input: {
  id?: string;
  referencedArtifactIds: string[];
  referencedEvidenceIds?: string[];
  criteria: Array<{ id: string; evidenceRefs: EvidenceRef[] }>;
}): TestQuestion {
  return {
    id: input.id ?? "q1",
    title: "Diagnose the inconsistent berth state",
    phase: "analysis",
    prompt: "Use the supplied material to diagnose the inconsistent current state.",
    required: true,
    requiredParts: ["evidence", "diagnosis"],
    responseMode: "diagnosis_and_recommendation",
    estimatedMinutes: 10,
    referencedArtifactIds: [...input.referencedArtifactIds],
    referencedEvidenceIds: [...(input.referencedEvidenceIds ?? ["rule-17"])],
    rubricCriteria: input.criteria.map((criterion) => ({
      id: criterion.id,
      evidenceRefs: criterion.evidenceRefs.map((ref) => ({ ...ref })),
    })),
  };
}

function workPack(input: {
  artifacts?: TestArtifact[];
  questions: TestQuestion[];
}): TestWorkPack {
  return {
    artifacts: input.artifacts ?? [
      logsArtifact("art-logs"),
      sourceArtifact("art-source"),
      apiArtifact("art-api"),
      dataArtifact("art-data"),
    ],
    questions: input.questions,
  };
}

function projection(pack: TestWorkPack): CandidateWorkPackProjectionResult {
  return projectCandidateWorkPack({
    artifacts: pack.artifacts,
    questions: pack.questions,
    taskClass: "diagnose_investigate",
  });
}

function close(pack: TestWorkPack) {
  return closeQuestionRubricEvidenceMembership({
    workPack: pack,
    candidateProjection: projection(pack),
  });
}

function issueShape(result: ReturnType<typeof close>) {
  return result.unresolvedIssues.map((issue) => ({
    issueCode: issue.issueCode,
    reason: issue.reason,
    questionId: issue.questionId,
    criterionId: issue.criterionId,
    artifactId: issue.artifactId,
    fieldId: issue.fieldId,
  }));
}

function testExactSafeClosureAndImmutableContracts() {
  const pack = workPack({
    questions: [
      question({
        referencedArtifactIds: ["art-data", "art-logs", "art-data"],
        referencedEvidenceIds: ["rule-review-threshold"],
        criteria: [
          {
            id: "q1-source",
            evidenceRefs: [
              { artifactId: "art-source", fieldId: "code" },
              { artifactId: "art-source", fieldId: "code" },
            ],
          },
          {
            id: "q1-api",
            evidenceRefs: [
              { artifactId: "art-api", fieldId: "method" },
              { artifactId: "art-api", fieldId: "path" },
            ],
          },
        ],
      }),
    ],
  });
  const originalEvidenceIds = structuredClone(
    pack.questions[0].referencedEvidenceIds
  );
  const originalRubric = structuredClone(pack.questions[0].rubricCriteria);
  const originalMembership = [...pack.questions[0].referencedArtifactIds];
  const candidateProjection = projection(pack);
  assert.deepEqual(candidateProjection.issues, []);

  const result = closeQuestionRubricEvidenceMembership({
    workPack: pack,
    candidateProjection,
  });
  assert.equal(result.version, QUESTION_EVIDENCE_CLOSURE_VERSION);
  assert.equal(result.applied, true);
  assert.equal(result.canonicalizedQuestionCount, 1);
  assert.equal(result.canonicalizedArtifactMembershipCount, 2);
  assert.deepEqual(result.workPack.questions[0].referencedArtifactIds, [
    "art-logs",
    "art-source",
    "art-api",
    "art-data",
  ]);
  assert.deepEqual(result.additions, [
    {
      questionId: "q1",
      artifactId: "art-source",
      source: "rubric_evidence_ref",
      criterionIds: ["q1-source"],
      fieldIds: ["code"],
    },
    {
      questionId: "q1",
      artifactId: "art-api",
      source: "rubric_evidence_ref",
      criterionIds: ["q1-api"],
      fieldIds: ["method", "path"],
    },
  ]);
  assert.deepEqual(result.unresolvedIssues, []);
  assert.deepEqual(result.issueCodes, []);
  assert.deepEqual(
    result.workPack.questions[0].referencedEvidenceIds,
    originalEvidenceIds
  );
  assert.deepEqual(result.workPack.questions[0].rubricCriteria, originalRubric);
  assert.deepEqual(pack.questions[0].referencedArtifactIds, originalMembership);
  assert.deepEqual(pack.questions[0].referencedEvidenceIds, originalEvidenceIds);
  assert.deepEqual(pack.questions[0].rubricCriteria, originalRubric);
}

function testMissingArtifactFailsClosed() {
  const result = close(
    workPack({
      questions: [
        question({
          referencedArtifactIds: ["art-logs"],
          criteria: [
            {
              id: "q1-missing",
              evidenceRefs: [
                { artifactId: "missing-artifact", fieldId: "message" },
              ],
            },
          ],
        }),
      ],
    })
  );
  assert.deepEqual(result.workPack.questions[0].referencedArtifactIds, [
    "art-logs",
  ]);
  assert.deepEqual(issueShape(result), [
    {
      issueCode: "EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE",
      reason: "artifact_missing",
      questionId: "q1",
      criterionId: "q1-missing",
      artifactId: "missing-artifact",
      fieldId: "message",
    },
  ]);
}

function testExplicitCandidateVisibilityFailsClosed() {
  const result = close(
    workPack({
      artifacts: [
        logsArtifact("art-logs"),
        sourceArtifact("art-hidden", { candidateVisible: false }),
      ],
      questions: [
        question({
          referencedArtifactIds: ["art-logs"],
          criteria: [
            {
              id: "q1-hidden",
              evidenceRefs: [{ artifactId: "art-hidden", fieldId: "code" }],
            },
          ],
        }),
      ],
    })
  );
  assert.equal(result.additions.length, 0);
  assert.equal(result.unresolvedIssues[0]?.reason, "artifact_not_candidate_visible");
}

function testEvaluatorOnlyArtifactFailsClosed() {
  const result = close(
    workPack({
      artifacts: [
        logsArtifact("art-logs"),
        sourceArtifact("art-evaluator", {
          assessmentRole: "evaluator_only",
          candidateVisible: true,
        }),
      ],
      questions: [
        question({
          referencedArtifactIds: ["art-logs"],
          criteria: [
            {
              id: "q1-evaluator",
              evidenceRefs: [
                { artifactId: "art-evaluator", fieldId: "code" },
              ],
            },
          ],
        }),
      ],
    })
  );
  assert.equal(result.additions.length, 0);
  assert.equal(result.unresolvedIssues[0]?.reason, "artifact_evaluator_only");
}

function testProjectionRemovedAndUnsafeArtifactsFailClosed() {
  const removedPack = workPack({
    artifacts: [
      logsArtifact("art-logs"),
      sourceArtifact("art-empty", {
        content: { language: "", code: "" },
      }),
    ],
    questions: [
      question({
        referencedArtifactIds: ["art-logs"],
        criteria: [
          {
            id: "q1-empty",
            evidenceRefs: [{ artifactId: "art-empty", fieldId: "code" }],
          },
        ],
      }),
    ],
  });
  const removedProjection = projection(removedPack);
  assert.equal(
    removedProjection.artifacts.some((artifact) => artifact.id === "art-empty"),
    false
  );
  const removed = closeQuestionRubricEvidenceMembership({
    workPack: removedPack,
    candidateProjection: removedProjection,
  });
  assert.equal(removed.additions.length, 0);
  assert.equal(removed.unresolvedIssues[0]?.reason, "candidate_projection_removed");

  const unsafeSentinel = "UNSAFE_FILLER_FACT_MUST_NOT_ENTER_ISSUES";
  const unsafePack = workPack({
    artifacts: [
      logsArtifact("art-logs"),
      sourceArtifact("art-unsafe", {
        content: {
          language: "typescript",
          code: unsafeSentinel,
        },
      }),
    ],
    questions: [
      question({
        referencedArtifactIds: ["art-logs"],
        criteria: [
          {
            id: "q1-unsafe",
            evidenceRefs: [{ artifactId: "art-unsafe", fieldId: "code" }],
          },
        ],
      }),
    ],
  });
  const unsafeProjection = projection(unsafePack);
  assert.equal(
    unsafeProjection.artifacts.some((artifact) => artifact.id === "art-unsafe"),
    true
  );
  assert.equal(unsafeProjection.issues.length, 0);
  const candidateSafety = validateCandidateArtifactSemanticLeaks({
    artifacts: unsafePack.artifacts,
    questions: unsafePack.questions,
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: [unsafeSentinel] },
  });
  assert.equal(candidateSafety.ok, false);
  assert.equal(
    candidateSafety.issues.some(
      (issue) =>
        issue.artifactId === "art-unsafe" &&
        issue.code === "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP"
    ),
    true
  );
  const unsafe = closeQuestionRubricEvidenceMembership({
    workPack: unsafePack,
    candidateProjection: unsafeProjection,
    candidateSafetyIssues: candidateSafety.issues,
  });
  assert.equal(unsafe.additions.length, 0);
  assert.equal(unsafe.unresolvedIssues[0]?.reason, "candidate_projection_unsafe");
  assert.equal(JSON.stringify(unsafe.unresolvedIssues).includes(unsafeSentinel), false);
}

function testMissingLogicalFieldFailsClosed() {
  const result = close(
    workPack({
      artifacts: [logsArtifact("art-logs"), sourceArtifact("art-source")],
      questions: [
        question({
          referencedArtifactIds: ["art-logs", "art-source"],
          criteria: [
            {
              id: "q1-field",
              evidenceRefs: [
                { artifactId: "art-source", fieldId: "missingField" },
              ],
            },
          ],
        }),
      ],
    })
  );
  assert.equal(result.additions.length, 0);
  assert.deepEqual(result.issueCodes, ["EVALUATOR_EVIDENCE_FIELD_NOT_FOUND"]);
  assert.equal(result.unresolvedIssues[0]?.reason, "field_not_found");
}

function testApiSchemaPropertySpoofFailsClosed() {
  const result = close(
    workPack({
      artifacts: [logsArtifact("art-logs"), apiArtifact("art-api")],
      questions: [
        question({
          referencedArtifactIds: ["art-logs"],
          criteria: [
            {
              id: "q1-spoof",
              evidenceRefs: [{ artifactId: "art-api", fieldId: "berthId" }],
            },
          ],
        }),
      ],
    })
  );
  assert.equal(result.additions.length, 0);
  assert.deepEqual(result.issueCodes, [
    "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH",
  ]);
  assert.equal(result.unresolvedIssues[0]?.reason, "semantic_type_mismatch");
  assert.deepEqual(result.workPack.questions[0].referencedArtifactIds, [
    "art-logs",
  ]);
}

function testNoBlindUnionAndUnreferencedArtifactRemainsUnused() {
  const pack = workPack({
    questions: [
      question({
        referencedArtifactIds: ["art-logs"],
        criteria: [
          {
            id: "q1-source",
            evidenceRefs: [{ artifactId: "art-source", fieldId: "code" }],
          },
        ],
      }),
    ],
  });
  const result = close(pack);
  assert.deepEqual(result.workPack.questions[0].referencedArtifactIds, [
    "art-logs",
    "art-source",
  ]);
  assert.equal(
    result.workPack.questions[0].referencedArtifactIds.includes("art-api"),
    false
  );
  assert.equal(
    result.workPack.questions[0].referencedArtifactIds.includes("art-data"),
    false
  );
}

function testIdempotenceStableOrderAndDuplicateRefs() {
  const criteria = [
    {
      id: "criterion-api",
      evidenceRefs: [
        { artifactId: "art-api", fieldId: "path" },
        { artifactId: "art-api", fieldId: "method" },
      ],
    },
    {
      id: "criterion-source-a",
      evidenceRefs: [{ artifactId: "art-source", fieldId: "code" }],
    },
    {
      id: "criterion-source-b",
      evidenceRefs: [{ artifactId: "art-source", fieldId: "code" }],
    },
  ];
  const firstPack = workPack({
    questions: [
      question({ referencedArtifactIds: ["art-logs"], criteria }),
    ],
  });
  const reorderedPack = workPack({
    questions: [
      question({
        referencedArtifactIds: ["art-logs"],
        criteria: [...criteria].reverse(),
      }),
    ],
  });
  const first = close(firstPack);
  const reordered = close(reorderedPack);
  const expectedMembership = ["art-logs", "art-source", "art-api"];
  assert.deepEqual(
    first.workPack.questions[0].referencedArtifactIds,
    expectedMembership
  );
  assert.deepEqual(
    reordered.workPack.questions[0].referencedArtifactIds,
    expectedMembership
  );
  assert.equal(
    first.workPack.questions[0].referencedArtifactIds.filter(
      (artifactId) => artifactId === "art-source"
    ).length,
    1
  );

  const closedPack = first.workPack as TestWorkPack;
  const second = close(closedPack);
  assert.equal(second.applied, false);
  assert.equal(second.canonicalizedQuestionCount, 0);
  assert.equal(second.canonicalizedArtifactMembershipCount, 0);
  assert.deepEqual(second.additions, []);
  assert.deepEqual(second.workPack, closedPack);
}

function testSupportingOnlyDependencyRemainsBlockedByP2() {
  const pack = workPack({
    artifacts: [logsArtifact("art-logs"), dataArtifact("art-data")],
    questions: [
      question({
        referencedArtifactIds: ["art-logs"],
        criteria: [
          {
            id: "q1-supporting-only",
            evidenceRefs: [
              { artifactId: "art-data", fieldId: "apiBerthId" },
            ],
          },
        ],
      }),
    ],
  });
  const closed = close(pack);
  assert.deepEqual(closed.workPack.questions[0].referencedArtifactIds, [
    "art-logs",
    "art-data",
  ]);
  const closedProjection = projection(closed.workPack as TestWorkPack);
  const budget: CandidateEvidenceBudgetProfile = {
    version: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    profileId: "lean",
    minimumCoreArtifacts: 1,
    targetCoreArtifacts: 1,
    maximumCoreArtifacts: 2,
    maximumSupportingArtifacts: 1,
    maximumCandidateVisibleArtifacts: 2,
    requiredEvidenceModalities: [],
    rationaleCodes: ["p22_supporting_only_test"],
  };
  const evaluatorPack = {
    answerSectionRubric: [
      {
        answerSectionId: "q1",
        measuredCapabilityIds: ["diagnostic_validation"],
        criteria: [
          {
            id: "q1-supporting-only",
            capabilityId: "diagnostic_validation",
            evidenceRefs: [
              { artifactId: "art-data", fieldId: "apiBerthId" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [],
  };
  const plan = buildCandidateEvidencePlan({
    candidateSurface: closedProjection,
    budgetProfile: budget,
    evaluatorPack,
  });
  const forcedSupportingPlan = {
    ...plan,
    coreArtifactIds: ["art-logs"],
    supportingArtifactIds: ["art-data"],
    redundantArtifactIds: [],
    artifactContributions: plan.artifactContributions.map((contribution) => ({
      ...contribution,
      evidenceTier:
        contribution.artifactId === "art-data"
          ? ("supporting" as const)
          : ("core" as const),
    })),
    questionCoverage: plan.questionCoverage.map((coverage) => ({
      ...coverage,
      coreArtifactIds: ["art-logs"],
      supportingArtifactIds: ["art-data"],
    })),
  };
  const validation = validateCandidateEvidencePlan({
    candidateSurface: closedProjection,
    budgetProfile: budget,
    evaluatorPack,
    plan: forcedSupportingPlan,
  });
  assert.equal(
    validation.issues.some(
      (issue) => issue.code === "EVALUATOR_SUPPORTING_EVIDENCE_ONLY"
    ),
    true,
    "closure must not convert or excuse a supporting-only evaluator dependency"
  );
}

function testOptionalQuestionUsesTheSameClosureRules() {
  const optional = question({
    id: "q-optional",
    referencedArtifactIds: ["art-logs"],
    criteria: [
      {
        id: "optional-source",
        evidenceRefs: [{ artifactId: "art-source", fieldId: "code" }],
      },
    ],
  });
  optional.required = false;
  const result = close(workPack({ questions: [optional] }));
  assert.deepEqual(result.workPack.questions[0].referencedArtifactIds, [
    "art-logs",
    "art-source",
  ]);
  assert.equal(result.unresolvedIssues.length, 0);
}

function testIssueMetadataNeverContainsArtifactOrRubricContent() {
  const rawSentinel = "RAW_ARTIFACT_SECRET_SENTINEL";
  const rubricSentinel = "RUBRIC_SIGNAL_SECRET_SENTINEL";
  const pack = workPack({
    artifacts: [
      logsArtifact("art-logs"),
      apiArtifact("art-api", {
        content: {
          method: "GET",
          path: "/api/v1/private",
          successResponseSchema: `{ berthId: string, note: '${rawSentinel}' }`,
        },
      }),
    ],
    questions: [
      {
        ...question({
          referencedArtifactIds: ["art-logs"],
          criteria: [
            {
              id: "q1-private",
              evidenceRefs: [
                { artifactId: "art-api", fieldId: "berthId" },
              ],
            },
          ],
        }),
        rubricCriteria: [
          {
            id: "q1-private",
            evidenceRefs: [{ artifactId: "art-api", fieldId: "berthId" }],
            strongSignal: rubricSentinel,
          } as TestQuestion["rubricCriteria"][number],
        ],
      },
    ],
  });
  const result = close(pack);
  const serializedIssues = JSON.stringify(result.unresolvedIssues);
  assert.equal(serializedIssues.includes(rawSentinel), false);
  assert.equal(serializedIssues.includes(rubricSentinel), false);
  assert.deepEqual(Object.keys(result.unresolvedIssues[0] ?? {}).sort(), [
    "artifactId",
    "criterionId",
    "fieldId",
    "issueCode",
    "questionId",
    "reason",
  ]);
}

function main() {
  testExactSafeClosureAndImmutableContracts();
  testMissingArtifactFailsClosed();
  testExplicitCandidateVisibilityFailsClosed();
  testEvaluatorOnlyArtifactFailsClosed();
  testProjectionRemovedAndUnsafeArtifactsFailClosed();
  testMissingLogicalFieldFailsClosed();
  testApiSchemaPropertySpoofFailsClosed();
  testNoBlindUnionAndUnreferencedArtifactRemainsUnused();
  testIdempotenceStableOrderAndDuplicateRefs();
  testSupportingOnlyDependencyRemainsBlockedByP2();
  testOptionalQuestionUsesTheSameClosureRules();
  testIssueMetadataNeverContainsArtifactOrRubricContent();
  console.log("question evidence closure tests passed");
}

main();
