import assert from "node:assert/strict";
import {
  AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS,
  CANDIDATE_ARTIFACT_CONTENT_CONTRACT_REGISTRY,
  CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
  buildCandidateArtifactLogicalEvidenceIndex,
  buildCandidateArtifactPromptContractView,
  buildCandidateArtifactRepairContractView,
  canonicalizeCandidateArtifactSchemaFillers,
  getCandidateArtifactAllowedNonEmptyPaths,
  getCandidateArtifactFieldPolicyView,
  getCandidateArtifactMustBeEmptyDefaults,
  resolveCandidateArtifactContentContract,
  resolveCandidateArtifactLogicalEvidenceRef,
  validateDeclaredCandidateArtifactSampleData,
} from "../lib/candidate-artifact-content-contract";
import {
  buildCandidateEvidenceIndex,
  resolveCandidateEvidenceRef,
} from "../lib/evaluator-integrity";
import { projectCandidateArtifactContent } from "../lib/candidate-artifact-policy";

function testRegistryAndStrictDefaults() {
  assert.equal(
    CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    "candidate-artifact-evidence-contract-v4"
  );
  assert.deepEqual(Object.keys(CANDIDATE_ARTIFACT_CONTENT_CONTRACT_REGISTRY), [
    "api_contract",
    "logs",
    "source_code",
    "data_table",
    "repro_observation",
    "existing_test_case",
  ]);

  assert.equal(resolveCandidateArtifactContentContract("api")?.family, "api_contract");
  assert.equal(resolveCandidateArtifactContentContract("observability")?.family, "logs");
  assert.equal(resolveCandidateArtifactContentContract("code")?.family, "source_code");
  assert.equal(resolveCandidateArtifactContentContract("data")?.family, "data_table");
  assert.equal(
    resolveCandidateArtifactContentContract("repro_observation")?.family,
    "repro_observation"
  );
  assert.equal(
    resolveCandidateArtifactContentContract("existing_test_case")?.family,
    "existing_test_case"
  );

  const logDefaults = getCandidateArtifactMustBeEmptyDefaults("logs");
  assert.ok(logDefaults);
  assert.deepEqual(logDefaults.notes, []);
  assert.deepEqual(logDefaults.fields, []);
  assert.equal(logDefaults.context, null);
  assert.equal("logLines" in logDefaults, false);

  const sourceDefaults = getCandidateArtifactMustBeEmptyDefaults("source_code");
  assert.ok(sourceDefaults);
  assert.deepEqual(sourceDefaults.notes, []);
  assert.deepEqual(sourceDefaults.fields, []);
  assert.equal(sourceDefaults.context, null);
  assert.equal(sourceDefaults.component, null);
  assert.equal(sourceDefaults.screenName, null);
  assert.equal("language" in sourceDefaults, false);
  assert.equal("code" in sourceDefaults, false);

  const apiDefaults = getCandidateArtifactMustBeEmptyDefaults("api_contract");
  assert.ok(apiDefaults);
  assert.deepEqual(apiDefaults.notes, []);
  assert.deepEqual(apiDefaults.fields, []);
  assert.equal(apiDefaults.context, null);
  assert.equal("successResponseSchema" in apiDefaults, false);

  assert.equal(AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS.code, "");
  assert.deepEqual(AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS.rows, []);
}

function testStageExactContractPaths() {
  const apiPrompt = buildCandidateArtifactPromptContractView("api_contract");
  assert.ok(apiPrompt);
  assert.deepEqual(apiPrompt.artifactTypes, ["api_contract"]);
  assert.ok(apiPrompt.canonicalNonEmptyPaths.includes("requestSchema"));
  assert.equal(apiPrompt.canonicalNonEmptyPaths.includes("kind"), false);
  assert.equal(apiPrompt.canonicalNonEmptyPaths.includes("request"), false);
  assert.equal(
    apiPrompt.canonicalNonEmptyPaths.includes("request.schema"),
    false
  );

  const sourcePrompt = buildCandidateArtifactPromptContractView("source_code");
  assert.ok(sourcePrompt);
  assert.deepEqual(sourcePrompt.canonicalNonEmptyPaths, ["language", "code"]);
  assert.equal("path" in sourcePrompt.mustBeEmptyOrNullDefaults, true);
  assert.equal(sourcePrompt.mustBeEmptyOrNullDefaults.path, null);

  const dataPrompt = buildCandidateArtifactPromptContractView("data_table");
  assert.ok(dataPrompt);
  assert.equal(dataPrompt.canonicalNonEmptyPaths.includes("columns.*.id"), true);
  assert.equal(dataPrompt.canonicalNonEmptyPaths.includes("columns.*.name"), false);
  assert.equal(dataPrompt.canonicalNonEmptyPaths.includes("rows.*.*"), false);

  const compiledApiPaths = getCandidateArtifactAllowedNonEmptyPaths("api");
  assert.ok(compiledApiPaths);
  assert.equal(compiledApiPaths.includes("request.schema"), true);
  assert.equal(compiledApiPaths.includes("requestSchema"), false);

  const compiledProjection = projectCandidateArtifactContent({
    artifact: {
      id: "compiled-api-descendant",
      type: "api",
      assessmentRole: "current_state_evidence",
      title: "Compiled API contract",
      content: {
        kind: "rest_contract",
        method: "GET",
        path: "/api/v1/berths",
        request: {
          schema: "{ operationId: string }",
          runtimeSample: { operationId: "OP-7712" },
        },
        successResponse: {
          schema: "{ berthId: string }",
          runtimeSample: { berthId: "B-17" },
        },
      },
    },
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.deepEqual(
    compiledProjection.issues
      .filter((issue) => issue.code === "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED")
      .map((issue) => issue.fieldPath)
      .sort(),
    ["request.runtimeSample", "successResponse.runtimeSample"]
  );
  assert.equal(
    JSON.stringify(compiledProjection.content).includes("runtimeSample"),
    false
  );
  assert.match(JSON.stringify(compiledProjection.content), /operationId/);
  assert.match(JSON.stringify(compiledProjection.content), /berthId/);

  const rawSourceProjection = projectCandidateArtifactContent({
    artifact: {
      id: "raw-source-path",
      type: "source_code",
      assessmentRole: "current_state_evidence",
      title: "Current source",
      fileName: "current.ts",
      content: {
        path: "src/current.ts",
        language: "typescript",
        code: "export const current = true;",
      },
    },
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.ok(
    rawSourceProjection.issues.some(
      (issue) =>
        issue.code === "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED" &&
        issue.fieldPath === "path"
    )
  );
  assert.equal(
    "path" in (rawSourceProjection.content as Record<string, unknown>),
    false
  );
}

function testApiSchemaIsNotObservedEvidence() {
  const content = {
    method: "GET",
    path: "/api/v1/operations/berth-assignment",
    requestSchema: "{ operationId: string, vesselId: string }",
    successResponseSchema:
      "{ operationId: string, vesselId: string, berthId: string, updatedAt: string }",
    errorResponseSchema: "{ code: string, message: string }",
    fields: ["berthId", "updatedAt"],
  };
  const index = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "api_contract",
    content,
  });
  assert.deepEqual(Array.from(index.fieldIds), [
    "method",
    "path",
    "requestSchema",
    "successResponseSchema",
    "errorResponseSchema",
  ]);
  assert.equal(index.fieldIds.has("berthId"), false);
  assert.equal(index.fieldIds.has("updatedAt"), false);
  assert.equal(index.schemaOnlyPropertyNames.has("berthId"), true);

  assert.deepEqual(
    resolveCandidateArtifactLogicalEvidenceRef({
      artifactType: "api_contract",
      content,
      fieldId: "successResponseSchema",
    }).ok,
    true
  );
  const observedValueRef = resolveCandidateArtifactLogicalEvidenceRef({
    artifactType: "api_contract",
    content,
    fieldId: "berthId",
  });
  assert.equal(observedValueRef.ok, false);
  if (!observedValueRef.ok) {
    assert.equal(observedValueRef.reason, "semantic_type_mismatch");
  }

  const evaluatorIndex = buildCandidateEvidenceIndex({
    artifacts: [{ id: "art-api", type: "api_contract", content }],
    questions: [
      { id: "q-api", referencedArtifactIds: ["art-api"] },
    ],
  });
  assert.equal(
    resolveCandidateEvidenceRef(evaluatorIndex, {
      artifactId: "art-api",
      fieldId: "successResponseSchema",
    }).ok,
    true,
    "contract-shape criteria may resolve the canonical schema field"
  );
  const runtimeValueResolution = resolveCandidateEvidenceRef(evaluatorIndex, {
    artifactId: "art-api",
    fieldId: "berthId",
  });
  assert.equal(runtimeValueResolution.ok, false);
  if (!runtimeValueResolution.ok) {
    assert.equal(
      runtimeValueResolution.issue.code,
      "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH"
    );
  }
}

function testTypeSpecificObservedEvidence() {
  const dataContent = {
    columns: [
      { id: "berthId", label: "Berth" },
      { id: "updatedAt", label: "Updated at" },
      { id: "emptyColumn", label: "Never observed" },
    ],
    rows: [
      {
        cells: [
          { columnId: "berthId", cellValue: "B-17" },
          { columnId: "updatedAt", cellValue: "2026-07-20T12:01:00Z" },
          { columnId: "emptyColumn", cellValue: null },
        ],
      },
    ],
    fields: ["madeUpEvidence"],
  };
  const dataIndex = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "data_table",
    content: dataContent,
  });
  assert.deepEqual(Array.from(dataIndex.fieldIds), ["berthId", "updatedAt"]);
  assert.equal(dataIndex.fieldIds.has("emptyColumn"), false);
  assert.equal(dataIndex.fieldIds.has("madeUpEvidence"), false);

  const evaluatorIndex = buildCandidateEvidenceIndex({
    artifacts: [{ id: "art-data", type: "data_table", content: dataContent }],
    questions: [
      { id: "q-observed", referencedArtifactIds: ["art-data"] },
    ],
  });
  for (const fieldId of ["berthId", "updatedAt"]) {
    assert.equal(
      resolveCandidateEvidenceRef(evaluatorIndex, {
        artifactId: "art-data",
        fieldId,
      }).ok,
      true,
      `actual candidate-visible ${fieldId} cells must resolve for evaluator evidence`
    );
  }

  const compiledDataIndex = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "data",
    content: {
      columns: [
        { name: "runId", type: "string", nullable: false },
        { name: "cacheState", type: "string", nullable: true },
      ],
      rows: [{ runId: "run-42", cacheState: "stale" }],
    },
  });
  assert.deepEqual(Array.from(compiledDataIndex.fieldIds), [
    "runId",
    "cacheState",
  ]);

  const logsIndex = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "logs",
    content: {
      logLines: [
        {
          timestamp: "12:01:04Z",
          level: null,
          message: "berth.changed received",
          correlationId: "corr-17",
        },
      ],
      fields: ["rootCause"],
    },
  });
  assert.deepEqual(Array.from(logsIndex.fieldIds), [
    "timestamp",
    "message",
    "correlationId",
  ]);
  assert.equal(logsIndex.fieldIds.has("level"), false);
  assert.equal(logsIndex.fieldIds.has("rootCause"), false);

  const sourceIndex = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "source_code",
    content: {
      language: "typescript",
      code: "expect(await page.textContent('[data-berth]')).toBe(apiBerthId);",
      fields: ["berthId", "updatedAt"],
      context: "unique prose is not source evidence",
    },
  });
  assert.deepEqual(Array.from(sourceIndex.fieldIds), ["code"]);
}

function testDeclaredSampleSemantics() {
  const schemaOnlyIssues = validateDeclaredCandidateArtifactSampleData({
    id: "art-1",
    type: "api_contract",
    subtype: "rest_response_sample",
    title: "Rıhtım ataması için mevcut REST yanıt örnekleri",
    candidateDescription: "Üç gözlemlenmiş yanıt örneği.",
    content: {
      method: "GET",
      path: "/api/v1/operations/berth-assignment",
      successResponseSchema: "{ berthId: string, updatedAt: string }",
    },
  });
  assert.deepEqual(schemaOnlyIssues.map((issue) => issue.code), [
    "ARTIFACT_DECLARED_SAMPLE_DATA_MISSING",
  ]);

  const observedRowsIssues = validateDeclaredCandidateArtifactSampleData({
    id: "art-rest-observed",
    type: "data_table",
    subtype: "rest_response_samples",
    title: "Observed REST response samples",
    content: {
      columns: [{ id: "berthId", label: "Berth" }],
      rows: [
        { cells: [{ columnId: "berthId", cellValue: "B-17" }] },
      ],
    },
  });
  assert.deepEqual(observedRowsIssues, []);
}

function testNarrowFillerCanonicalization() {
  const baseContent = {
    method: "GET",
    path: "/api/v1/operations/berth-assignment",
    successResponseSchema: "{ berthId: string, updatedAt: string }",
    fields: ["berthId", "updatedAt"],
    context: "Observed berth B-17 was returned at 12:01:00Z.",
    notes: ["Root cause is a stale cache; invalidate it after the event."],
  };
  const result = canonicalizeCandidateArtifactSchemaFillers({
    artifactType: "api_contract",
    assessmentRole: "current_state_evidence",
    content: baseContent,
  });
  assert.deepEqual(result.canonicalizedFillerPaths, ["fields"]);
  assert.deepEqual(result.relocationRequiredPaths, ["context"]);
  assert.deepEqual(result.unsafeRejectedPaths, ["notes"]);
  assert.deepEqual(
    (result.canonicalContent as Record<string, unknown>).fields,
    []
  );
  assert.equal(
    (result.canonicalContent as Record<string, unknown>).context,
    baseContent.context
  );
  assert.deepEqual(
    (result.canonicalContent as Record<string, unknown>).notes,
    baseContent.notes
  );

  const referencedFiller = canonicalizeCandidateArtifactSchemaFillers({
    artifactType: "api_contract",
    assessmentRole: "current_state_evidence",
    content: {
      method: "GET",
      successResponseSchema: "{ berthId: string }",
      fields: ["berthId"],
    },
    referencedLogicalFieldIds: ["berthId"],
  });
  assert.deepEqual(referencedFiller.canonicalizedFillerPaths, []);
  assert.deepEqual(referencedFiller.relocationRequiredPaths, ["fields"]);
  assert.deepEqual(
    (referencedFiller.canonicalContent as Record<string, unknown>).fields,
    ["berthId"]
  );
}

function testUnsafeGenericPathsAreIndependentlyBlocked() {
  const unsafeCases: Array<["notes" | "context" | "fields", unknown]> = [
    ["notes", ["Expected finding: root cause is stale cache."]],
    ["context", "Answer key: invalidate the cache after every event."],
    ["fields", ["Scoring guidance: reward the proposed fix."]],
  ];
  for (const [path, value] of unsafeCases) {
    const content = {
      method: "GET",
      path: "/api/v1/operations/berth-assignment",
      successResponseSchema: "{ berthId: string }",
      notes: [],
      fields: [],
      context: null,
      [path]: value,
    };
    const result = canonicalizeCandidateArtifactSchemaFillers({
      artifactType: "api_contract",
      assessmentRole: "current_state_evidence",
      content,
    });
    assert.deepEqual(result.canonicalizedFillerPaths, []);
    assert.deepEqual(result.relocationRequiredPaths, []);
    assert.deepEqual(result.unsafeRejectedPaths, [path]);
    assert.deepEqual(
      (result.canonicalContent as Record<string, unknown>)[path],
      value,
      `${path} answer/evaluator content must remain visible to fatal validation`
    );
    const projection = projectCandidateArtifactContent({
      artifact: {
        id: `unsafe-${path}`,
        type: "api_contract",
        assessmentRole: "current_state_evidence",
        title: "Current API contract",
        content,
      },
      taskClass: "diagnose_investigate",
      questions: [],
    });
    assert.ok(
      projection.issues.some(
        (issue) =>
          issue.code === "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED" &&
          issue.fieldPath === path
      ),
      `full candidate boundary must reject unsafe ${path}`
    );
  }
}

function testUniqueRawEvidenceRequiresAndSurvivesTypedRelocation() {
  const uniqueContext =
    "Observed response: berthId=B-17 updatedAt=2026-07-20T12:01:00Z";
  const before = canonicalizeCandidateArtifactSchemaFillers({
    artifactType: "api_contract",
    assessmentRole: "current_state_evidence",
    content: {
      method: "GET",
      path: "/api/v1/operations/berth-assignment",
      successResponseSchema: "{ berthId: string, updatedAt: string }",
      notes: [],
      fields: [],
      context: uniqueContext,
    },
  });
  assert.deepEqual(before.canonicalizedFillerPaths, []);
  assert.deepEqual(before.relocationRequiredPaths, ["context"]);
  assert.equal(
    (before.canonicalContent as Record<string, unknown>).context,
    uniqueContext,
    "the only copy of raw evidence must not be cleared"
  );

  const repairedContent = {
    columns: [
      { id: "berthId", label: "berthId" },
      { id: "updatedAt", label: "updatedAt" },
    ],
    rows: [
      {
        cells: [
          { columnId: "berthId", cellValue: "B-17" },
          {
            columnId: "updatedAt",
            cellValue: "2026-07-20T12:01:00Z",
          },
        ],
      },
    ],
    notes: [],
    fields: [],
    context: null,
  };
  const after = canonicalizeCandidateArtifactSchemaFillers({
    artifactType: "data_table",
    assessmentRole: "raw_failure_evidence",
    content: repairedContent,
  });
  assert.deepEqual(after.canonicalizedFillerPaths, []);
  assert.deepEqual(after.relocationRequiredPaths, []);
  assert.deepEqual(after.unsafeRejectedPaths, []);
  const repairedIndex = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "data_table",
    content: after.canonicalContent,
  });
  assert.deepEqual(Array.from(repairedIndex.fieldIds), ["berthId", "updatedAt"]);
  assert.match(JSON.stringify(after.canonicalContent), /B-17/);
  assert.match(JSON.stringify(after.canonicalContent), /2026-07-20T12:01:00Z/);
}

function testRepairContractView() {
  const view = buildCandidateArtifactRepairContractView({
    artifactId: "art-1",
    artifactType: "api_contract",
    assessmentRole: "current_state_evidence",
    subtype: "rest_response_sample",
    content: {
      method: "GET",
      path: "/api/v1/operations/berth-assignment",
      successResponseSchema: "{ berthId: string, updatedAt: string }",
      fields: ["berthId", "updatedAt"],
      context: "Observed response values exist only here.",
    },
    evidenceReferences: [
      { questionId: "q1", criterionId: "q1r2", fieldId: "berthId" },
      { questionId: "q2", criterionId: "q2r2", fieldId: "path" },
    ],
  });
  assert.ok(view);
  assert.equal(view.contractVersion, "candidate-artifact-evidence-contract-v4");
  assert.deepEqual(view.currentlyRejectedPaths, ["fields", "context"]);
  assert.deepEqual(view.invalidEvidenceReferences, [
    {
      questionId: "q1",
      criterionId: "q1r2",
      fieldId: "berthId",
      reason: "semantic_type_mismatch",
    },
  ]);
  assert.ok(
    view.invariants.some((instruction) => instruction.includes("content.fields"))
  );
}

function testSupportingApiContractCoherence() {
  const content = {
    method: "POST",
    path: "/v1/deliveries/{deliveryId}/events",
    requestSchema:
      "{ eventId: string, type: 'STATUS_CHANGED' | 'LOCATION_UPDATED', occurredAt: string, payload: object }",
    successResponseSchema: "{ accepted: boolean }",
    errorResponseSchema: "{ code: string, message: string }",
    notes: [],
    fields: [],
    context: null,
  };
  const evidenceReferences = [
    { questionId: "q3", criterionId: "q3-r1", fieldId: "requestSchema" },
    {
      questionId: "q3",
      criterionId: "q3-r1",
      fieldId: "successResponseSchema",
    },
    { questionId: "q4", criterionId: "q4-r1", fieldId: "requestSchema" },
  ];
  const repair = buildCandidateArtifactRepairContractView({
    artifactId: "artifact-api",
    artifactType: "api_contract",
    assessmentRole: "supporting_context",
    subtype: "rest_contract",
    content,
    evidenceReferences,
  });
  assert.ok(repair);
  assert.deepEqual(repair.invalidEvidenceReferences, []);
  assert.deepEqual(repair.currentlyRejectedPaths, []);
  assert.deepEqual(repair.candidateProjectedLogicalFieldIds, [
    "method",
    "path",
    "requestSchema",
    "successResponseSchema",
    "errorResponseSchema",
  ]);
  for (const path of [
    "method",
    "path",
    "requestSchema",
    "successResponseSchema",
    "errorResponseSchema",
  ]) {
    assert.ok(repair.canonicalNonEmptyPaths.includes(path));
    assert.equal(
      getCandidateArtifactFieldPolicyView("api_contract")?.[path],
      "neutral_context"
    );
  }

  const projection = projectCandidateArtifactContent({
    artifact: {
      id: "artifact-api",
      type: "api_contract",
      assessmentRole: "supporting_context",
      title: "Current delivery event API contract",
      content,
    },
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.deepEqual(projection.issues, []);
  assert.deepEqual(
    Object.keys(projection.content as Record<string, unknown>),
    [
      "method",
      "path",
      "requestSchema",
      "successResponseSchema",
      "errorResponseSchema",
    ]
  );

  for (const [path, value] of Object.entries({
    notes: ["Recommended fix"],
    fields: ["rootCause"],
    context: "Target implementation",
    code: "return fixedState;",
  })) {
    const rejected = buildCandidateArtifactRepairContractView({
      artifactId: `artifact-api-${path}`,
      artifactType: "api_contract",
      assessmentRole: "supporting_context",
      content: { ...content, [path]: value },
    });
    assert.ok(rejected);
    assert.ok(rejected.currentlyRejectedPaths.includes(path));
    assert.equal(rejected.canonicalNonEmptyPaths.includes(path), false);
    assert.equal(
      rejected.candidateProjectedLogicalFieldIds.includes(path),
      false
    );
  }
}

testRegistryAndStrictDefaults();
testStageExactContractPaths();
testApiSchemaIsNotObservedEvidence();
testTypeSpecificObservedEvidence();
testDeclaredSampleSemantics();
testNarrowFillerCanonicalization();
testUnsafeGenericPathsAreIndependentlyBlocked();
testUniqueRawEvidenceRequiresAndSurvivesTypedRelocation();
testRepairContractView();
testSupportingApiContractCoherence();

console.log("candidate artifact content contract tests passed");
