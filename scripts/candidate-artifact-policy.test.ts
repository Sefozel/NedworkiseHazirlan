import assert from "node:assert/strict";
import {
  ARTIFACT_ASSESSMENT_ROLES,
  CANDIDATE_ARTIFACT_POLICY_ISSUE_CODES,
  CANDIDATE_ARTIFACT_SEMANTIC_OVERLAP_THRESHOLDS,
  buildCandidateSafeArtifact,
  classifyDataTableColumn,
  inferLegacyArtifactAssessmentRole,
  projectCandidateArtifactContent,
  projectCandidateWorkPack,
  resolveEffectiveArtifactAssessmentRole,
  validateArtifactAssessmentRole,
  validateCandidateArtifactSemanticLeaks,
  validateExistingArtifactReviewContract,
  type ArtifactPolicyArtifact,
  type ArtifactPolicyQuestion,
} from "../lib/candidate-artifact-policy";

const reviewQuestion: ArtifactPolicyQuestion = {
  id: "Q_REVIEW",
  title: "Mevcut audit incelemesi",
  prompt:
    "Mevcut erişilebilirlik audit'ini inceleyin; bulguları kanıtla karşılaştırın ve doğrulayın.",
  phase: "validation",
  required: true,
  requiredParts: ["audit critique", "evidence validation"],
  referencedArtifactIds: ["A_AUDIT"],
};

const independentQuestion: ArtifactPolicyQuestion = {
  id: "Q_INDEPENDENT",
  title: "Erişilebilirlik riskleri",
  prompt: "Erişilebilirlik risklerini bağımsız olarak tespit edin ve önceliklendirin.",
  phase: "analysis",
  required: true,
  requiredParts: ["issue", "severity", "priority"],
  referencedArtifactIds: ["A_AUDIT"],
};

function artifact(
  overrides: Partial<ArtifactPolicyArtifact> & Pick<ArtifactPolicyArtifact, "id" | "type">
): ArtifactPolicyArtifact {
  return {
    subtype: `${overrides.type}_fixture`,
    title: `${overrides.type} fixture`,
    candidateDescription: "Candidate evidence fixture",
    mimeType: "application/json",
    candidateVisible: true,
    downloadable: true,
    assessmentRole: "current_state_evidence",
    content: {},
    ...overrides,
  };
}

function issueCodes(value: { issues: Array<{ code: string }> }) {
  return value.issues.map((issue) => issue.code);
}

function asRecord(value: unknown) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function testTypedContract() {
  assert.deepEqual(ARTIFACT_ASSESSMENT_ROLES, [
    "current_state_evidence",
    "raw_failure_evidence",
    "existing_artifact_to_review",
    "source_material_to_transform",
    "supporting_context",
    "evaluator_only",
  ]);
  for (const code of [
    "ARTIFACT_ASSESSMENT_ROLE_INVALID",
    "EXISTING_ARTIFACT_REVIEW_CONTRACT_UNSATISFIED",
    "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
    "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP",
    "CANDIDATE_ARTIFACT_ANSWER_LEAKAGE",
    "CANDIDATE_ARTIFACT_EMPTY_AFTER_PROJECTION",
    "CANDIDATE_QUESTION_EVIDENCE_UNAVAILABLE_AFTER_PROJECTION",
  ]) {
    assert.ok(CANDIDATE_ARTIFACT_POLICY_ISSUE_CODES.includes(code as never));
  }

  const invalid = validateArtifactAssessmentRole({
    artifact: artifact({
      id: "A_INVALID",
      type: "screen_mock",
      assessmentRole: "candidate_answer_key",
      content: { kind: "screen_mock", screenName: "Operations" },
    }),
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.equal(invalid.ok, false);
  assert.ok(issueCodes(invalid).includes("ARTIFACT_ASSESSMENT_ROLE_INVALID"));

  const legacy = validateArtifactAssessmentRole({
    artifact: artifact({
      id: "A_LEGACY",
      type: "screen_mock",
      assessmentRole: undefined,
      content: { kind: "screen_mock", screenName: "Operations" },
    }),
    taskClass: "diagnose_investigate",
    questions: [],
    allowLegacyMissingRole: true,
  });
  assert.equal(legacy.ok, true);
  assert.equal(legacy.resolution.source, "legacy_inference");
}

function testExistingReviewContract() {
  const audit = artifact({
    id: "A_AUDIT",
    type: "accessibility_issue_cards",
    assessmentRole: "existing_artifact_to_review",
    content: {
      kind: "accessibility_issue_cards",
      issues: [
        {
          issue: "Focus order skips the action button.",
          affectedScreen: "Detail panel",
          evidence: "Tab sequence moves from heading to footer.",
          userImpact: "Keyboard users cannot reach the action.",
          proposedFix: "Move the action after the heading in DOM order.",
          severity: "high",
        },
      ],
    },
  });

  const valid = validateExistingArtifactReviewContract({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [reviewQuestion],
  });
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.matchedQuestionIds, ["Q_REVIEW"]);

  const validResolution = resolveEffectiveArtifactAssessmentRole({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [reviewQuestion],
  });
  assert.equal(validResolution.role, "existing_artifact_to_review");
  assert.equal(validResolution.source, "declared_validated");
  assert.equal(validResolution.issues.length, 0);

  const projected = projectCandidateArtifactContent({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [reviewQuestion],
  });
  assert.equal(projected.empty, false);
  const issue = (asRecord(projected.content).issues as Array<Record<string, unknown>>)[0];
  assert.equal(issue.proposedFix, "Move the action after the heading in DOM order.");
  assert.equal(issue.severity, "high");

  const wrongTask = validateExistingArtifactReviewContract({
    artifact: audit,
    taskClass: "diagnose_investigate",
    questions: [reviewQuestion],
  });
  assert.equal(wrongTask.ok, false);

  const nounLabelOnly = validateExistingArtifactReviewContract({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [
      {
        id: "Q_AUDIT_NOUN_ONLY",
        title: "Existing accessibility audit",
        phase: "analysis",
        prompt: "List every defect and propose a fix.",
        required: true,
        referencedArtifactIds: ["A_AUDIT"],
      },
    ],
  });
  assert.equal(nounLabelOnly.ok, false);
  assert.deepEqual(nounLabelOnly.matchedQuestionIds, []);

  const genericValidationPhaseOnly = validateExistingArtifactReviewContract({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [
      {
        id: "Q_GENERIC_VALIDATION_PHASE_ONLY",
        title: "Accessibility evidence",
        phase: "validation",
        prompt: "List every defect and propose a fix.",
        required: true,
        referencedArtifactIds: ["A_AUDIT"],
      },
    ],
  });
  assert.equal(genericValidationPhaseOnly.ok, false);
  assert.deepEqual(genericValidationPhaseOnly.matchedQuestionIds, []);

  const explicitReviewPhase = validateExistingArtifactReviewContract({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [
      {
        id: "Q_EXPLICIT_REVIEW_PHASE",
        title: "Accessibility evidence",
        phase: "review",
        prompt: "Assess the supplied material against its evidence.",
        required: true,
        referencedArtifactIds: ["A_AUDIT"],
      },
    ],
  });
  assert.equal(explicitReviewPhase.ok, true);
  assert.deepEqual(explicitReviewPhase.matchedQuestionIds, [
    "Q_EXPLICIT_REVIEW_PHASE",
  ]);

  const explicitEnglishReview = validateExistingArtifactReviewContract({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [
      {
        id: "Q_EXPLICIT_REVIEW",
        title: "Accessibility evidence",
        phase: "validation",
        prompt: "Review this audit and compare every finding with the evidence.",
        required: true,
        referencedArtifactIds: ["A_AUDIT"],
      },
    ],
  });
  assert.equal(explicitEnglishReview.ok, true);
  assert.deepEqual(explicitEnglishReview.matchedQuestionIds, [
    "Q_EXPLICIT_REVIEW",
  ]);

  const relabelBypass = resolveEffectiveArtifactAssessmentRole({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [independentQuestion],
  });
  assert.equal(relabelBypass.role, "evaluator_only");
  assert.ok(
    issueCodes(relabelBypass).includes(
      "EXISTING_ARTIFACT_REVIEW_CONTRACT_UNSATISFIED"
    )
  );
}

function testLegacyRoleInference() {
  assert.equal(
    inferLegacyArtifactAssessmentRole({
      artifact: { id: "A_CODE", type: "source_code" },
      taskClass: "review_critique_validate",
      questions: [
        {
          id: "Q_CODE",
          prompt: "Mevcut source code'u review edin.",
          required: true,
          referencedArtifactIds: ["A_CODE"],
        },
      ],
    }),
    "existing_artifact_to_review"
  );
  assert.equal(
    inferLegacyArtifactAssessmentRole({
      artifact: { id: "A_STATE", type: "state_cards" },
      taskClass: "review_critique_validate",
      questions: [],
    }),
    "current_state_evidence"
  );
  assert.equal(
    inferLegacyArtifactAssessmentRole({
      artifact: { id: "A_AUDIT", type: "accessibility_issue_cards" },
      taskClass: "review_critique_validate",
      questions: [independentQuestion],
    }),
    "evaluator_only"
  );
  assert.equal(
    inferLegacyArtifactAssessmentRole({
      artifact: { id: "A_LOG", type: "logs" },
      taskClass: "diagnose_investigate",
      questions: [],
    }),
    "raw_failure_evidence"
  );
}

function testStateCardProjection() {
  const stateCards = artifact({
    id: "A_STATE",
    type: "state_cards",
    content: {
      kind: "state_cards",
      cards: [
        {
          stateName: "Tablet refresh",
          platform: "tablet",
          currentBehavior: "Detail panel remains closed after refresh.",
          issue: "__FORBIDDEN_ISSUE__",
          userImpact: "__FORBIDDEN_USER_IMPACT__",
          designDecisionNeeded: "__FORBIDDEN_DESIGN_DECISION__",
        },
      ],
    },
  });
  const result = projectCandidateArtifactContent({
    artifact: stateCards,
    taskClass: "review_critique_validate",
    questions: [],
  });
  assert.deepEqual(result.content, {
    kind: "state_cards",
    cards: [
      {
        stateName: "Tablet refresh",
        platform: "tablet",
        currentBehavior: "Detail panel remains closed after refresh.",
      },
    ],
  });
  assert.ok(result.removedFieldPaths.includes("cards.*.issue"));
  assert.ok(result.removedFieldPaths.includes("cards.*.userImpact"));
  assert.ok(result.removedFieldPaths.includes("cards.*.designDecisionNeeded"));
  assert.doesNotMatch(JSON.stringify(result.content), /__FORBIDDEN_/);
}

function testComponentAndInterpretiveArtifactProjection() {
  const component = artifact({
    id: "A_COMPONENT",
    type: "component_audit",
    content: {
      kind: "component_audit",
      componentName: "StatusBadge",
      currentVariants: ["dot", "pill"],
      inconsistency: "__FORBIDDEN_ISSUE__",
      designSystemDecision: "__FORBIDDEN_DESIGN_DECISION__",
      accessibilityImpact: "__FORBIDDEN_USER_IMPACT__",
      reuseRule: "__FORBIDDEN_REUSE_RULE__",
    },
  });
  const componentResult = projectCandidateArtifactContent({
    artifact: component,
    taskClass: "review_critique_validate",
    questions: [],
  });
  assert.deepEqual(componentResult.content, {
    kind: "component_audit",
    componentName: "StatusBadge",
    currentVariants: ["dot", "pill"],
  });

  const audit = artifact({
    id: "A_AUDIT",
    type: "accessibility_issue_cards",
    content: {
      kind: "accessibility_issue_cards",
      issues: [{ issue: "Leak", proposedFix: "Leak", severity: "high" }],
    },
  });
  const auditResult = projectCandidateArtifactContent({
    artifact: audit,
    taskClass: "review_critique_validate",
    questions: [independentQuestion],
  });
  assert.equal(auditResult.content, null);
  assert.ok(issueCodes(auditResult).includes("CANDIDATE_ARTIFACT_PURPOSE_INVALID"));

  const board = artifact({
    id: "A_BOARD",
    type: "decision_board",
    content: {
      kind: "decision_board",
      decision: "Panel strategy",
      options: ["Drawer", "Route"],
      tradeOffs: ["__FORBIDDEN_TRADEOFF__"],
      recommendedDirection: "Drawer",
      rationale: "Preserves list context.",
    },
  });
  const boardResult = projectCandidateArtifactContent({
    artifact: board,
    taskClass: "review_critique_validate",
    questions: [
      {
        id: "Q_BOARD",
        prompt: "Teknik alanları bağımsız olarak önceliklendirin.",
        required: true,
        referencedArtifactIds: ["A_BOARD"],
      },
    ],
  });
  assert.equal(boardResult.content, null);
}

function testDataTableProjection() {
  assert.equal(classifyDataTableColumn({ id: "visibilityGap" }), "severity_priority");
  assert.equal(classifyDataTableColumn({ id: "root_cause" }), "interpreted_issue");
  assert.equal(classifyDataTableColumn({ id: "proposedFix" }), "recommendation_solution");
  assert.equal(classifyDataTableColumn({ id: "impactFactor" }), null);

  const table = artifact({
    id: "A_TABLE",
    type: "data_table",
    content: {
      kind: "table",
      tableName: "render-observations",
      columns: [
        { id: "timestamp", label: "Timestamp", description: null },
        { id: "status", label: "API status", description: null },
        { id: "impactFactor", label: "Impact factor", description: null },
        { id: "visibilityGap", label: "Visibility Gap", description: null },
        { id: "severity", label: "Severity", description: null },
        { id: "proposedFix", label: "Proposed Fix", description: null },
      ],
      rows: [
        {
          cells: [
            { columnId: "timestamp", cellValue: "10:14:08" },
            { columnId: "status", cellValue: "DELAYED" },
            { columnId: "impactFactor", cellValue: 2.4 },
            { columnId: "visibilityGap", cellValue: "Yüksek" },
            { columnId: "severity", cellValue: "high" },
            { columnId: "proposedFix", cellValue: "Add a badge" },
          ],
        },
      ],
      fields: [
        "timestamp",
        "status",
        "impactFactor",
        "visibilityGap",
        "severity",
        "proposedFix",
      ],
      referencedFieldIds: ["status", "visibilityGap", "severity"],
    },
  });
  const result = projectCandidateArtifactContent({
    artifact: table,
    taskClass: "review_critique_validate",
    questions: [],
  });
  const content = asRecord(result.content);
  const columnIds = (content.columns as Array<Record<string, unknown>>).map(
    (column) => column.id
  );
  assert.deepEqual(columnIds, ["timestamp", "status", "impactFactor"]);
  const cellIds = (
    (content.rows as Array<{ cells: Array<{ columnId: string }> }>)[0].cells
  ).map((cell) => cell.columnId);
  assert.deepEqual(cellIds, ["timestamp", "status", "impactFactor"]);
  assert.equal(
    content.fields,
    undefined,
    "generic content.fields is not part of the typed data-table projection"
  );
  assert.equal(
    content.referencedFieldIds,
    undefined,
    "artifact reference metadata must not be copied from content"
  );
  assert.deepEqual(result.removedFieldIds.sort(), [
    "proposedFix",
    "severity",
    "visibilityGap",
  ]);
  assert.doesNotMatch(JSON.stringify(result.content), /Yüksek|Add a badge|high/);
}

function testLogsProjection() {
  const logs = artifact({
    id: "A_LOG",
    type: "logs",
    assessmentRole: "raw_failure_evidence",
    content: {
      kind: "logs",
      logLines: [
        {
          timestamp: "10:14:08",
          level: "INFO",
          message: "API status=DELAYED",
          correlationId: "corr-17",
        },
      ],
      problems: ["__FORBIDDEN_ISSUE__"],
      proposedFocusAreas: ["__FORBIDDEN_PROPOSED_FIX__"],
      rootCause: "__FORBIDDEN_EXPECTED_FINDING__",
    },
  });
  const result = projectCandidateArtifactContent({
    artifact: logs,
    taskClass: "diagnose_investigate",
    questions: [],
  });
  const serialized = JSON.stringify(result.content);
  assert.match(serialized, /10:14:08/);
  assert.match(serialized, /API status=DELAYED/);
  assert.doesNotMatch(serialized, /__FORBIDDEN_/);
}

function testSupportingContextApiContractProjection() {
  const typedContent = {
    method: "POST",
    path: "/v1/deliveries/{deliveryId}/events",
    query: { replay: "boolean" },
    requestSchema:
      "{ eventId: string, type: 'STATUS_CHANGED' | 'LOCATION_UPDATED', occurredAt: string, payload: object }",
    successResponseSchema: "{ accepted: boolean }",
    errorResponseSchema: "{ code: string, message: string }",
  };
  const raw = projectCandidateArtifactContent({
    artifact: artifact({
      id: "A_API_SUPPORTING",
      type: "api_contract",
      assessmentRole: "supporting_context",
      content: typedContent,
    }),
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.deepEqual(raw.issues, []);
  assert.deepEqual(raw.content, typedContent);

  const compiled = projectCandidateArtifactContent({
    artifact: artifact({
      id: "A_API_SUPPORTING_COMPILED",
      type: "api",
      assessmentRole: "supporting_context",
      content: {
        kind: "api_contract",
        method: typedContent.method,
        path: typedContent.path,
        query: typedContent.query,
        request: { schema: typedContent.requestSchema },
        successResponse: { schema: typedContent.successResponseSchema },
        errorResponse: { schema: typedContent.errorResponseSchema },
      },
    }),
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.deepEqual(compiled.issues, []);
  assert.deepEqual(compiled.content, {
    kind: "api_contract",
    method: typedContent.method,
    path: typedContent.path,
    query: typedContent.query,
    request: { schema: typedContent.requestSchema },
    successResponse: { schema: typedContent.successResponseSchema },
    errorResponse: { schema: typedContent.errorResponseSchema },
  });

  const forbiddenValues: Record<string, unknown> = {
    notes: ["Recommended fix: accept only the newest event."],
    fields: [{ name: "rootCause", value: "stale event ordering" }],
    context: "Root cause and target implementation are already known.",
    code: "return applyRecommendedFix(event);",
    rows: [{ scoringGuidance: "Award full credit." }],
    logLines: [{ message: "Target implementation answer." }],
    requirements: ["Implement the recommended solution."],
    testCases: [{ expected: "The target fix passes." }],
    problems: ["The root cause is event ordering."],
    proposedFocusAreas: ["Use the recommended fix."],
  };
  for (const [fieldPath, value] of Object.entries(forbiddenValues)) {
    const result = projectCandidateArtifactContent({
      artifact: artifact({
        id: `A_API_FORBIDDEN_${fieldPath}`,
        type: "api_contract",
        assessmentRole: "supporting_context",
        content: {
          method: typedContent.method,
          path: typedContent.path,
          requestSchema: typedContent.requestSchema,
          [fieldPath]: value,
        },
      }),
      taskClass: "diagnose_investigate",
      questions: [],
    });
    assert.ok(
      result.issues.some(
        (issue) =>
          issue.code === "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED" &&
          issue.fieldPath === fieldPath
      ),
      `${fieldPath} must remain forbidden for supporting api_contract`
    );
    assert.equal(fieldPath in asRecord(result.content), false);
    assert.doesNotMatch(
      JSON.stringify(result.content),
      /root cause|recommended fix|target implementation|scoring guidance/i
    );
  }
}

function semanticArtifact(text: string) {
  return artifact({
    id: "A_SCREEN",
    type: "screen_mock",
    content: {
      kind: "screen_mock",
      screenName: "Detail panel",
      context: text,
      visibleElements: ["Status: DELAYED", "aria-expanded=false"],
    },
  });
}

function testHiddenFindingOverlap() {
  const exactFinding =
    "Tablet yenilemesinden sonra detay panel kapalı kalır ve API durumu gecikmiş görünür.";
  const shortExactFinding = "Button name missing";
  const shortExact = validateCandidateArtifactSemanticLeaks({
    artifacts: [semanticArtifact(shortExactFinding)],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: [shortExactFinding] },
  });
  assert.equal(shortExact.ok, false);
  assert.ok(
    issueCodes(shortExact).includes("CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP")
  );

  const exact = validateCandidateArtifactSemanticLeaks({
    artifacts: [semanticArtifact(exactFinding)],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: [exactFinding] },
  });
  assert.equal(exact.ok, false);
  assert.ok(
    issueCodes(exact).includes("CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP")
  );

  const punctuation = validateCandidateArtifactSemanticLeaks({
    artifacts: [
      semanticArtifact(
        "Tablet yenilemesinden sonra—detay panel kapalı kalır; API durumu gecikmiş görünür!"
      ),
    ],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: [exactFinding] },
  });
  assert.ok(
    issueCodes(punctuation).includes("CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP")
  );

  const near = validateCandidateArtifactSemanticLeaks({
    artifacts: [
      semanticArtifact(
        "Tablet yenilemesinden sonra detay panel kapalı kalır ve API durumu gecikmeli görünür kullanıcıya."
      ),
    ],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: [exactFinding] },
  });
  assert.ok(
    issueCodes(near).includes("CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP")
  );

  const domainOnly = validateCandidateArtifactSemanticLeaks({
    artifacts: [
      semanticArtifact(
        "Tablet event timestamp 10:14:08, detail panel aria-expanded=false, API status=DELAYED."
      ),
    ],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: {
      expectedFindings: [
        "Tablet yenilemesi stale store state nedeniyle operasyon kullanıcısının kararını geciktirir.",
      ],
    },
  });
  assert.equal(
    issueCodes(domainOnly).includes("CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP"),
    false
  );

  const fileNameLeak = validateCandidateArtifactSemanticLeaks({
    artifacts: [
      artifact({
        ...semanticArtifact("Current tablet render evidence."),
        fileName:
          "tablet-yenilemesinden-sonra-detay-panel-kapali-kalir-ve-api-durumu-gecikmeli-gorunur.json",
      }),
    ],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: [exactFinding] },
  });
  assert.equal(fileNameLeak.ok, false);
  assert.ok(
    fileNameLeak.issues.some(
      (issue) =>
        issue.code === "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP" &&
        issue.fieldPath === "fileName"
    )
  );
  assert.doesNotMatch(JSON.stringify(fileNameLeak.issues), /detay panel kapali/i);

  const subtypeLeak = validateCandidateArtifactSemanticLeaks({
    artifacts: [
      artifact({
        ...semanticArtifact("Current tablet render evidence."),
        subtype:
          "tablet_yenilemesinden_sonra_detay_panel_kapali_kalir_ve_api_durumu_gecikmis_gorunur",
      }),
    ],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: [exactFinding] },
  });
  assert.ok(
    subtypeLeak.issues.some(
      (issue) =>
        issue.code === "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP" &&
        issue.fieldPath === "subtype"
    )
  );

  const formatLeak = validateCandidateArtifactSemanticLeaks({
    artifacts: [
      artifact({
        ...semanticArtifact("Current tablet render evidence."),
        languageOrFormat: exactFinding,
      }),
    ],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: [exactFinding] },
  });
  assert.ok(
    formatLeak.issues.some(
      (issue) =>
        issue.code === "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP" &&
        issue.fieldPath === "languageOrFormat"
    )
  );
  assert.equal(
    CANDIDATE_ARTIFACT_SEMANTIC_OVERLAP_THRESHOLDS.minimumNearDuplicateTokens,
    8
  );
  assert.doesNotMatch(JSON.stringify(exact.issues), /Tablet yenilemesinden/);

  const fourTokenExact = validateCandidateArtifactSemanticLeaks({
    artifacts: [semanticArtifact("Button accessible name missing")],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: ["Button accessible name missing"] },
  });
  assert.ok(
    issueCodes(fourTokenExact).includes(
      "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP"
    ),
    "a normalized exact copy must not require five tokens"
  );

  const veryShortExact = validateCandidateArtifactSemanticLeaks({
    artifacts: [semanticArtifact("Button name missing")],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: { expectedFindings: ["Button name missing"] },
  });
  assert.ok(
    issueCodes(veryShortExact).includes(
      "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP"
    ),
    "an exact copy below the near-copy character threshold remains fatal"
  );

  const shortDomainPhrase = validateCandidateArtifactSemanticLeaks({
    artifacts: [semanticArtifact("Button accessible name: empty")],
    questions: [],
    taskClass: "diagnose_investigate",
    hiddenMaterial: {
      expectedFindings: ["Missing accessible name blocks checkout action"],
    },
  });
  assert.equal(
    issueCodes(shortDomainPhrase).includes(
      "CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP"
    ),
    false,
    "a short shared domain phrase must not become an exact-copy false positive"
  );

  const unsafeMetadataProjection = buildCandidateSafeArtifact({
    artifact: artifact({
      ...semanticArtifact("Current tablet render evidence."),
      fileName: "__FORBIDDEN_PROPOSED_FIX__.txt",
    }),
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.ok(unsafeMetadataProjection.artifact);
  assert.equal(unsafeMetadataProjection.artifact?.fileName, undefined);
  assert.ok(
    unsafeMetadataProjection.projection.removedFieldPaths.includes("fileName")
  );
  assert.doesNotMatch(
    JSON.stringify(unsafeMetadataProjection.artifact),
    /FORBIDDEN_PROPOSED_FIX/
  );
}

function testQuestionOutputLeakage() {
  const state = artifact({
    id: "A_STATE",
    type: "state_cards",
    content: {
      kind: "state_cards",
      cards: [
        {
          stateName: "Refresh",
          platform: "tablet",
          currentBehavior: "Panel remains closed.",
          issue: "Refresh state is inconsistent.",
          userImpact: "The shift lead may notice the delay late.",
          designDecisionNeeded: "Select a synchronization rule.",
        },
      ],
    },
  });
  const impactQuestion: ArtifactPolicyQuestion = {
    id: "Q_IMPACT",
    prompt: "Sorunu, kanıtı ve kullanıcı etkisini analiz edin.",
    requiredParts: ["issue", "evidence", "impact"],
    required: true,
    referencedArtifactIds: ["A_STATE"],
  };
  const impactLeak = validateCandidateArtifactSemanticLeaks({
    artifacts: [state],
    questions: [impactQuestion],
    taskClass: "diagnose_investigate",
  });
  assert.ok(issueCodes(impactLeak).includes("CANDIDATE_ARTIFACT_ANSWER_LEAKAGE"));
  assert.ok(issueCodes(impactLeak).includes("CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED"));

  const embeddedImpactSentence =
    "Bu tutarsızlık operasyon ekibinin doğru kararı zamanında vermesini geciktirir.";
  const secondEmbeddedImpactSentence =
    "Vardiya amiri senkron olmayan kayıt yüzünden kritik kararı geç verir.";
  const observedFieldArtifact = artifact({
    id: "A_VISIBLE_IMPACT",
    type: "screen_mock",
    content: {
      kind: "screen_mock",
      screenName: "Operations",
      visibleElements: [
        "Status: DELAYED",
        embeddedImpactSentence,
        secondEmbeddedImpactSentence,
      ],
    },
  });
  const observedFieldQuestion: ArtifactPolicyQuestion = {
    id: "Q_VISIBLE_IMPACT",
    prompt: "Operasyon etkisini analiz edin.",
    required: true,
    referencedArtifactIds: ["A_VISIBLE_IMPACT"],
  };
  const observedFieldProjection = projectCandidateArtifactContent({
    artifact: observedFieldArtifact,
    questions: [observedFieldQuestion],
    taskClass: "diagnose_investigate",
  });
  assert.match(JSON.stringify(observedFieldProjection.content), /Status: DELAYED/);
  assert.doesNotMatch(
    JSON.stringify(observedFieldProjection.content),
    /doğru kararı zamanında/
  );
  assert.doesNotMatch(
    JSON.stringify(observedFieldProjection.content),
    /kritik kararı geç verir/
  );
  const observedFieldLeak = validateCandidateArtifactSemanticLeaks({
    artifacts: [observedFieldArtifact],
    questions: [observedFieldQuestion],
    taskClass: "diagnose_investigate",
  });
  assert.equal(observedFieldLeak.ok, false);
  assert.ok(
    issueCodes(observedFieldLeak).includes("CANDIDATE_ARTIFACT_ANSWER_LEAKAGE")
  );
  assert.ok(
    issueCodes(observedFieldLeak).includes(
      "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED"
    )
  );

  const table = artifact({
    id: "A_PRIORITY",
    type: "data_table",
    content: {
      kind: "table",
      columns: [
        { id: "status", label: "Status" },
        { id: "severity", label: "Severity" },
      ],
      rows: [{ status: "DELAYED", severity: "high" }],
    },
  });
  const priorityLeak = validateCandidateArtifactSemanticLeaks({
    artifacts: [table],
    questions: [
      {
        id: "Q_PRIORITY",
        prompt: "Teknik riskleri önceliklendirin.",
        required: true,
        referencedArtifactIds: ["A_PRIORITY"],
      },
    ],
    taskClass: "review_critique_validate",
  });
  assert.ok(issueCodes(priorityLeak).includes("CANDIDATE_ARTIFACT_ANSWER_LEAKAGE"));

  const priorityTextArtifact = artifact({
    id: "A_PRIORITY_TEXT",
    type: "screen_mock",
    content: {
      kind: "screen_mock",
      screenName: "Operations",
      visibleElements: ["Status: DELAYED", "Öncelik: yüksek"],
    },
  });
  const priorityTextQuestion: ArtifactPolicyQuestion = {
    id: "Q_PRIORITY_TEXT",
    prompt: "Teknik riskleri önceliklendirin.",
    required: true,
    referencedArtifactIds: ["A_PRIORITY_TEXT"],
  };
  const priorityTextProjection = projectCandidateArtifactContent({
    artifact: priorityTextArtifact,
    questions: [priorityTextQuestion],
    taskClass: "diagnose_investigate",
  });
  assert.doesNotMatch(
    JSON.stringify(priorityTextProjection.content),
    /Öncelik: yüksek/
  );
  assert.ok(
    issueCodes(priorityTextProjection).includes(
      "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED"
    )
  );
  const priorityTextLeak = validateCandidateArtifactSemanticLeaks({
    artifacts: [priorityTextArtifact],
    questions: [priorityTextQuestion],
    taskClass: "diagnose_investigate",
  });
  assert.ok(
    issueCodes(priorityTextLeak).includes("CANDIDATE_ARTIFACT_ANSWER_LEAKAGE")
  );
  assert.ok(
    issueCodes(priorityTextLeak).includes(
      "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED"
    )
  );

  const validReview = validateCandidateArtifactSemanticLeaks({
    artifacts: [
      artifact({
        id: "A_AUDIT",
        type: "accessibility_issue_cards",
        assessmentRole: "existing_artifact_to_review",
        content: {
          kind: "accessibility_issue_cards",
          issues: [
            {
              issue: "Button has no accessible name.",
              affectedScreen: "Checkout",
              evidence: "Computed name is empty.",
              userImpact: "Screen reader users cannot identify the action.",
              proposedFix: "Add an accessible name.",
              severity: "high",
            },
          ],
        },
      }),
    ],
    questions: [reviewQuestion],
    taskClass: "review_critique_validate",
  });
  assert.equal(validReview.ok, true);
}

function testOpaqueRawTransportPreservation() {
  const question: ArtifactPolicyQuestion = {
    id: "Q_RAW_TRANSPORT",
    prompt: "Öneriyi ve operasyon etkisini analiz edin.",
    required: true,
    referencedArtifactIds: ["A_SOURCE_RAW", "A_LOG_RAW"],
  };
  const source = artifact({
    id: "A_SOURCE_RAW",
    type: "source_code",
    fileName: "worker.ts",
    content: {
      language: "typescript",
      code: [
        "export function emit(payload: Payload) {",
        "  // Existing protocol: caller must preserve impact payload bytes.",
        "  return transport.send(payload);",
        "}",
      ].join("\n"),
    },
  });
  const logs = artifact({
    id: "A_LOG_RAW",
    type: "logs",
    assessmentRole: "raw_failure_evidence",
    content: {
      logLines: [
        {
          timestamp: "10:14:08",
          level: "WARN",
          message:
            "Worker must preserve impact payload bytes; priority: high; öncelik: yüksek; status=RETRYING",
          correlationId: "corr-raw-17",
        },
      ],
    },
  });

  for (const candidate of [source, logs]) {
    const projection = projectCandidateArtifactContent({
      artifact: candidate,
      questions: [question],
      taskClass: "diagnose_investigate",
    });
    assert.match(JSON.stringify(projection.content), /must preserve impact payload/);
    if (candidate.id === "A_LOG_RAW") {
      assert.match(JSON.stringify(projection.content), /priority: high/);
      assert.match(JSON.stringify(projection.content), /öncelik: yüksek/);
    }
  }
  const semantic = validateCandidateArtifactSemanticLeaks({
    artifacts: [source, logs],
    questions: [question],
    taskClass: "diagnose_investigate",
  });
  assert.equal(
    issueCodes(semantic).includes("CANDIDATE_ARTIFACT_ANSWER_LEAKAGE"),
    false
  );
  assert.equal(
    issueCodes(semantic).includes("CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED"),
    false
  );
}

function testWorkPackProjectionAndSolvability() {
  const screen = artifact({
    id: "A_SCREEN",
    type: "screen_mock",
    assessmentRole: undefined,
    content: {
      kind: "screen_mock",
      device: "tablet",
      screenName: "Detail",
      context: "Current tablet render",
      visibleElements: ["Status: DELAYED", "aria-expanded=false"],
      problems: ["__FORBIDDEN_ISSUE__"],
      accessibilityNotes: ["__FORBIDDEN_USER_IMPACT__"],
      proposedFocusAreas: ["__FORBIDDEN_PROPOSED_FIX__"],
    },
  });
  const state = artifact({
    id: "A_STATE",
    type: "state_cards",
    assessmentRole: undefined,
    content: {
      kind: "state_cards",
      cards: [
        {
          stateName: "Tablet refreshed",
          platform: "tablet",
          currentBehavior: "Detail panel remains closed.",
          issue: "__FORBIDDEN_ISSUE__",
          userImpact: "__FORBIDDEN_USER_IMPACT__",
          designDecisionNeeded: "__FORBIDDEN_DESIGN_DECISION__",
        },
      ],
    },
  });
  const audit = artifact({
    id: "A_AUDIT",
    type: "accessibility_issue_cards",
    assessmentRole: undefined,
    content: {
      kind: "accessibility_issue_cards",
      issues: [
        {
          issue: "__FORBIDDEN_ISSUE__",
          evidence: "aria-expanded=false",
          userImpact: "__FORBIDDEN_USER_IMPACT__",
          proposedFix: "__FORBIDDEN_PROPOSED_FIX__",
          severity: "__FORBIDDEN_SEVERITY__",
        },
      ],
    },
  });
  const board = artifact({
    id: "A_BOARD",
    type: "decision_board",
    assessmentRole: undefined,
    content: {
      kind: "decision_board",
      options: ["Drawer", "Route"],
      tradeOffs: ["__FORBIDDEN_TRADEOFF__"],
      rationale: "__FORBIDDEN_EXPECTED_FINDING__",
    },
  });
  const questions: ArtifactPolicyQuestion[] = [
    {
      id: "Q1",
      prompt: "Tutarsızlıkları, kanıtı ve operasyon etkisini analiz edin.",
      required: true,
      relevantArtifactIds: ["A_SCREEN", "A_STATE", "A_AUDIT"],
    },
    {
      id: "Q2",
      prompt: "Erişilebilirlik risklerini ve önceliğini değerlendirin.",
      required: true,
      relevantArtifactIds: ["A_SCREEN", "A_AUDIT"],
    },
    {
      id: "Q3",
      prompt: "Teknik alanları önceliklendirin.",
      required: true,
      relevantArtifactIds: ["A_STATE", "A_BOARD"],
    },
  ];
  const result = projectCandidateWorkPack({
    artifacts: [screen, state, audit, board],
    questions,
    taskClass: "review_critique_validate",
    allowLegacyMissingRole: true,
  });
  assert.deepEqual(
    result.artifacts.map((candidate) => candidate.id),
    ["A_SCREEN", "A_STATE"]
  );
  assert.deepEqual(result.omittedArtifactIds, ["A_AUDIT", "A_BOARD"]);
  assert.deepEqual(
    result.questions.map((question) => question.relevantArtifactIds),
    [["A_SCREEN", "A_STATE"], ["A_SCREEN"], ["A_STATE"]]
  );
  assert.equal(
    issueCodes(result).includes(
      "CANDIDATE_QUESTION_EVIDENCE_UNAVAILABLE_AFTER_PROJECTION"
    ),
    false
  );
  const serialized = JSON.stringify({
    artifacts: result.artifacts,
    questions: result.questions,
  });
  assert.doesNotMatch(serialized, /__FORBIDDEN_/);
  assert.doesNotMatch(serialized, /assessmentRole/);

  const unavailable = projectCandidateWorkPack({
    artifacts: [audit],
    questions: [
      {
        id: "Q_UNAVAILABLE",
        prompt: "Erişilebilirlik risklerini bağımsız tespit edin.",
        required: true,
        referencedArtifactIds: ["A_AUDIT"],
      },
    ],
    taskClass: "diagnose_investigate",
    allowLegacyMissingRole: true,
  });
  assert.ok(
    issueCodes(unavailable).includes(
      "CANDIDATE_QUESTION_EVIDENCE_UNAVAILABLE_AFTER_PROJECTION"
    )
  );

  const candidate = buildCandidateSafeArtifact({
    artifact: screen,
    taskClass: "review_critique_validate",
    questions,
    allowLegacyMissingRole: true,
  });
  assert.ok(candidate.artifact);
  assert.equal(candidate.artifact?.candidateVisible, true);
  assert.equal(candidate.artifact?.downloadable, true);
}

testTypedContract();
testExistingReviewContract();
testLegacyRoleInference();
testStateCardProjection();
testComponentAndInterpretiveArtifactProjection();
testDataTableProjection();
testLogsProjection();
testSupportingContextApiContractProjection();
testHiddenFindingOverlap();
testQuestionOutputLeakage();
testOpaqueRawTransportPreservation();
testWorkPackProjectionAndSolvability();

console.log("candidate artifact policy tests passed");
