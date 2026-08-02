import assert from "node:assert/strict";
import {
  candidateArtifactDownloadDescriptor,
  candidateArtifactInlineText,
  isCandidateArtifactDownloadFirst,
  resolveCandidateArtifactPresentationContract,
} from "../lib/candidate-artifact-download";
import {
  classifyEffectiveArtifactCandidateFieldBoundary,
} from "../lib/artifact-contract-registry";
import {
  projectCandidateArtifactContent,
  resolveCandidateArtifactPolicyIntegration,
} from "../lib/candidate-artifact-policy";
import { classifyCandidateEvidenceModality } from "../lib/candidate-evidence-plan";
import type { CandidateArtifactDto } from "../lib/candidate-scenario-package.types";
import {
  buildCandidateEvidenceIndex,
  resolveEvaluatorArtifactIndexingStrategy,
} from "../lib/evaluator-integrity";
import { buildConcreteLogicalEvidenceChoices } from "../lib/logical-evidence-identifier-contract";
import {
  canonicalizeWorkPackLogicalEvidence,
  resolveLogicalCanonicalizerArtifactIndexingStrategy,
} from "../lib/work-pack-logical-evidence-canonicalizer";
import {
  WORK_PACK_REPAIR_PATCH_VERSION,
  buildWorkPackRepairPatchIssuedContract,
  validateWorkPackRepairPatch,
} from "../lib/work-pack-repair-patch";
import { resolveAiWorkPackArtifactRepairCapability } from "../lib/artifact-contract-repair-policy";

const scenarios: Array<readonly [string, () => void]> = [];

function scenario(name: string, run: () => void) {
  scenarios.push([name, run]);
}

function policyArtifact(type: string, content: unknown) {
  return {
    id: `A_${type}`,
    type,
    subtype: type,
    title: `${type} fixture`,
    candidateDescription: "Candidate artifact integration fixture",
    mimeType: "application/json",
    candidateVisible: true,
    downloadable: true,
    assessmentRole: "current_state_evidence",
    content,
  };
}

function project(type: string, content: unknown) {
  return projectCandidateArtifactContent({
    artifact: policyArtifact(type, content),
    taskClass: "diagnose_investigate",
    questions: [],
  });
}

function record(value: unknown) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value));
  return value as Record<string, any>;
}

scenario("candidate projection before-change behavior matrix", () => {
  assert.deepEqual(
    {
      type:
        resolveCandidateArtifactPolicyIntegration("api").contract
          ?.canonicalType,
      source:
        resolveCandidateArtifactPolicyIntegration("api").source,
      legacy:
        resolveCandidateArtifactPolicyIntegration("api")
          .legacyCompatibility,
    },
    { type: "api", source: "canonical_registry", legacy: false }
  );
  assert.deepEqual(
    {
      type:
        resolveCandidateArtifactPolicyIntegration("API Contract")
          .contract?.canonicalType,
      source:
        resolveCandidateArtifactPolicyIntegration("API Contract")
          .source,
    },
    { type: "api", source: "normalized_provider_compatibility" }
  );
  assert.equal(
    resolveCandidateArtifactPolicyIntegration("data").contract?.status,
    "established"
  );
  assert.equal(
    resolveCandidateArtifactPolicyIntegration("api").contract?.status,
    "partial"
  );
  assert.deepEqual(
    {
      status:
        resolveCandidateArtifactPolicyIntegration("testing").contract
          ?.status,
      legacy:
        resolveCandidateArtifactPolicyIntegration("testing")
          .legacyCompatibility,
    },
    { status: "legacy_incomplete", legacy: true }
  );
  const api = project("api", {
    kind: "api_contract",
    method: "POST",
    path: "/x",
    request: {
      schema: "{id:string}",
      runtimeSample: { id: "must-not-project" },
    },
    fields: { secret: "must-not-project" },
    notes: ["must-not-project"],
    context: "must-not-project",
  });
  assert.deepEqual(api.content, {
    kind: "api_contract",
    method: "POST",
    path: "/x",
    request: { schema: "{id:string}" },
  });
  assert.deepEqual(api.removedFieldPaths, [
    "notes",
    "fields",
    "context",
    "request.runtimeSample",
  ]);
  assert.equal(
    api.issues.every(
      (issue) => issue.code === "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED"
    ),
    true
  );

  const data = project("data", {
    kind: "data_table",
    tableName: "t",
    columns: [{ name: "id", type: "string", rogue: "removed" }],
    rows: [{ id: "1", rogue: "removed" }],
    notes: ["removed"],
  });
  assert.deepEqual(data.content, {
    kind: "data_table",
    tableName: "t",
    columns: [{ name: "id", type: "string" }],
    rows: [{ id: "1" }],
  });

  const code = project("code", {
    kind: "source_code",
    language: "ts",
    code: "const x = 1",
    notes: ["removed"],
  });
  assert.deepEqual(code.content, {
    kind: "source_code",
    language: "ts",
    code: "const x = 1",
  });

  const observability = project("observability", {
    kind: "logs",
    logLines: [
      {
        timestamp: "t",
        level: "info",
        message: "m",
        correlationId: "c",
        rogue: "removed",
      },
    ],
    notes: ["removed"],
  });
  assert.deepEqual(observability.content, {
    kind: "logs",
    logLines: [
      {
        timestamp: "t",
        level: "info",
        message: "m",
        correlationId: "c",
      },
    ],
  });

  const stateCards = project("state_cards", {
    kind: "state_cards",
    stateCards: [
      {
        stateName: "loading",
        currentBehavior: "Spinner remains",
        custom: "removed",
      },
    ],
  });
  assert.equal(
    record(record(stateCards.content).stateCards[0]).custom,
    undefined
  );

  const testing = project("testing", {
    kind: "test_cases",
    testCases: [
      { id: "T1", input: "i", expected: "e", actual: "a" },
    ],
    fields: { custom: "legacy child" },
    unknownTopLevel: "removed",
  });
  const testingContent = record(testing.content);
  assert.equal(record(testingContent.testCases[0]).input, "i");
  assert.equal(record(testingContent.testCases[0]).expected, "e");
  assert.equal(record(testingContent.testCases[0]).actual, "a");
  assert.equal(record(testingContent.fields).custom, "legacy child");
  assert.equal(testingContent.unknownTopLevel, undefined);

  const generic = project("screen_mock", {
    kind: "screen_mock",
    visibleElements: ["Observed label"],
    states: [{ state: "ready", custom: "inherited child" }],
    unknownTopLevel: "removed",
  });
  assert.equal(
    record(record(generic.content).states[0]).custom,
    "inherited child"
  );
  assert.equal(record(generic.content).unknownTopLevel, undefined);

  const unknown = project("unknown_type", {
    content: "unknown",
  });
  assert.equal(unknown.empty, true);
  assert.equal(unknown.content, null);
  assert.ok(
    unknown.issues.some(
      (issue) => issue.code === "CANDIDATE_ARTIFACT_EMPTY_AFTER_PROJECTION"
    )
  );

  const hidden = projectCandidateArtifactContent({
    artifact: {
      ...policyArtifact("api", { method: "GET", path: "/hidden" }),
      candidateVisible: false,
    },
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.equal(hidden.empty, true);
  assert.equal(hidden.content, null);
  assert.deepEqual(hidden.issues, []);

  const evaluatorOnly = projectCandidateArtifactContent({
    artifact: {
      ...policyArtifact("api", { method: "GET", path: "/internal" }),
      assessmentRole: "evaluator_only",
    },
    taskClass: "diagnose_investigate",
    questions: [],
  });
  assert.equal(evaluatorOnly.empty, true);
  assert.equal(evaluatorOnly.content, null);

  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: "testCases.0.actual",
    }),
    "allowed"
  );
  assert.equal(
    classifyEffectiveArtifactCandidateFieldBoundary({
      artifactType: "testing",
      fieldPath: ".testCases",
    }),
    "invalid_field_path"
  );
});

scenario("evaluator evidence before-change field matrix", () => {
  assert.equal(
    resolveEvaluatorArtifactIndexingStrategy("api"),
    "typed_logical_fields"
  );
  assert.equal(
    resolveEvaluatorArtifactIndexingStrategy("state_cards"),
    "state_card_fields_with_generic_fallback"
  );
  assert.equal(
    resolveEvaluatorArtifactIndexingStrategy("screen_mock"),
    "generic_projected_fields"
  );
  assert.equal(
    resolveEvaluatorArtifactIndexingStrategy("unknown"),
    null
  );
  const index = buildCandidateEvidenceIndex({
    artifacts: [
      {
        id: "api",
        type: "api",
        content: {
          method: "POST",
          path: "/x",
          request: { schema: "{id:string}" },
        },
      },
      {
        id: "data",
        type: "data",
        content: {
          tableName: "t",
          columns: [{ name: "id", type: "string" }],
          rows: [{ id: "1" }],
        },
      },
      {
        id: "code",
        type: "code",
        content: { language: "ts", code: "const x = 1" },
      },
      {
        id: "observability",
        type: "observability",
        content: {
          logLines: [
            {
              timestamp: "t",
              level: "info",
              message: "m",
              correlationId: "c",
            },
          ],
        },
      },
      {
        id: "state",
        type: "state_cards",
        content: {
          stateCards: [
            { stateName: "loading", currentBehavior: "Spinner remains" },
          ],
        },
      },
      {
        id: "state-fallback",
        type: "state_cards",
        content: { legacyObservedState: "queued" },
      },
      {
        id: "testing",
        type: "testing",
        content: {
          testCases: [
            { id: "T1", input: "i", expected: "e", actual: "a" },
          ],
        },
      },
      {
        id: "generic",
        type: "screen_mock",
        content: {
          visibleElements: ["label"],
          states: [{ state: "ready", custom: "child" }],
        },
      },
      {
        id: "unknown",
        type: "unknown_type",
        content: { shouldNotIndex: "unknown" },
      },
    ],
  });
  const fields = (id: string) =>
    [...(index.artifactsById.get(id)?.projectedFieldIds ?? [])].sort();
  assert.deepEqual(fields("api"), ["method", "path", "requestSchema"]);
  assert.deepEqual(fields("data"), ["id"]);
  assert.deepEqual(fields("code"), ["code"]);
  assert.deepEqual(fields("observability"), [
    "correlationId",
    "level",
    "message",
    "timestamp",
  ]);
  assert.deepEqual(fields("state"), ["currentBehavior", "stateName"]);
  assert.deepEqual(fields("state-fallback"), ["legacyObservedState"]);
  assert.deepEqual(fields("testing"), [
    "actual",
    "expected",
    "input",
    "testCases",
  ]);
  assert.deepEqual(fields("generic"), [
    "custom",
    "state",
    "states",
    "visibleElements",
  ]);
  assert.equal(index.artifactsById.has("unknown"), false);
  assert.equal(
    index.artifactsById
      .get("state")
      ?.projectedFieldSemantics.get("stateName"),
    "observed_state_card"
  );
});

scenario("logical canonicalizer before-change strategy matrix", () => {
  assert.equal(
    resolveLogicalCanonicalizerArtifactIndexingStrategy("api"),
    "typed_logical_fields"
  );
  assert.equal(
    resolveLogicalCanonicalizerArtifactIndexingStrategy(
      "state_cards"
    ),
    "state_card_fields"
  );
  assert.equal(
    resolveLogicalCanonicalizerArtifactIndexingStrategy(
      "screen_mock"
    ),
    "generic_projected_fields"
  );
  const artifacts = [
    {
      id: "api",
      type: "api",
      content: {
        method: "POST",
        path: "/x",
        request: { schema: "{id:string}" },
      },
      referencedFieldIds: [],
    },
    {
      id: "data",
      type: "data",
      content: {
        tableName: "t",
        columns: [{ name: "id", type: "string" }],
        rows: [{ id: "1" }],
      },
      referencedFieldIds: [],
    },
    {
      id: "code",
      type: "code",
      content: { language: "ts", code: "const x = 1" },
      referencedFieldIds: [],
    },
    {
      id: "observability",
      type: "observability",
      content: {
        logLines: [
          {
            timestamp: "t",
            level: "info",
            message: "m",
            correlationId: "c",
          },
        ],
      },
      referencedFieldIds: [],
    },
    {
      id: "state",
      type: "state_cards",
      candidateDescription: "state",
      content: {
        stateCards: [
          { stateName: "loading", currentBehavior: "Spinner remains" },
        ],
        device: "desktop",
        screenName: "Operations",
        context: "Observed state",
      },
      referencedFieldIds: [],
    },
    {
      id: "testing",
      type: "testing",
      content: {
        testCases: [
          { id: "T1", input: "i", expected: "e", actual: "a" },
        ],
      },
      referencedFieldIds: [],
    },
    {
      id: "generic",
      type: "screen_mock",
      content: {
        visibleElements: ["label"],
        states: [{ state: "ready", custom: "child" }],
      },
      referencedFieldIds: [],
    },
  ];
  const projection = {
    artifacts: artifacts.map((artifact) => ({
      id: artifact.id,
      type: artifact.type,
      content:
        artifact.id === "state"
          ? {
              stateCards: (
                artifact.content as Record<string, unknown>
              ).stateCards,
            }
          : artifact.content,
    })),
  };
  const result = canonicalizeWorkPackLogicalEvidence({
    workPack: {
      packageTitle: "Registry integration",
      artifacts,
      questions: [],
      expectedFindings: [],
    },
    candidateProjection: projection,
  });
  assert.equal(result.ok, true);
  const fields = Object.fromEntries(
    result.workPack.artifacts.map((artifact) => [
      artifact.id,
      artifact.referencedFieldIds,
    ])
  );
  assert.deepEqual(fields.api, ["method", "path", "requestSchema"]);
  assert.deepEqual(fields.data, ["id"]);
  assert.deepEqual(fields.code, ["code"]);
  assert.deepEqual(fields.observability, [
    "timestamp",
    "level",
    "message",
    "correlationId",
  ]);
  assert.deepEqual(fields.state, ["stateName", "currentBehavior"]);
  assert.deepEqual(fields.testing, [
    "actual",
    "expected",
    "input",
    "testCases",
  ]);
  assert.deepEqual(fields.generic, [
    "custom",
    "state",
    "states",
    "visibleElements",
  ]);
  assert.equal(result.stateCardDefaultedPathCount, 3);
});

scenario("issue-owned repair before-change gating matrix", () => {
  assert.equal(
    resolveAiWorkPackArtifactRepairCapability(
      "api",
      "patch_issue_owned_field"
    ),
    true
  );
  assert.equal(
    resolveAiWorkPackArtifactRepairCapability(
      "api",
      "clear_disallowed_field"
    ),
    true
  );
  assert.equal(
    resolveAiWorkPackArtifactRepairCapability(
      "testing",
      "clear_disallowed_field"
    ),
    false
  );
  assert.equal(
    resolveAiWorkPackArtifactRepairCapability(
      "testing",
      "patch_issue_owned_field"
    ),
    true
  );
  assert.equal(
    resolveAiWorkPackArtifactRepairCapability(
      "unknown",
      "patch_issue_owned_field"
    ),
    false
  );
  const choices = buildConcreteLogicalEvidenceChoices({
    artifactId: "A_DATA",
    artifactType: "data",
    projectedFields: [
      { fieldId: "result", semanticType: "observed_table_cell" },
    ],
  });
  const issued = buildWorkPackRepairPatchIssuedContract({
    evaluatorEvidenceReplacements: [
      {
        questionId: "Q1",
        criterionId: "C1",
        oldRef: { artifactId: "A_DATA", fieldId: "$column" },
        allowedReplacementChoices: choices,
      },
    ],
  });
  const valid = validateWorkPackRepairPatch(
    {
      version: WORK_PACK_REPAIR_PATCH_VERSION,
      evaluatorEvidenceReplacements: [
        {
          questionId: "Q1",
          criterionId: "C1",
          oldRefKey: "A_DATA:$column",
          replacementRefKeys: ["A_DATA:result"],
        },
      ],
      expectedFindingEvidenceReplacements: [],
    },
    issued
  );
  assert.equal(valid.ok, true);

  const wrongTarget = validateWorkPackRepairPatch(
    {
      version: WORK_PACK_REPAIR_PATCH_VERSION,
      evaluatorEvidenceReplacements: [
        {
          questionId: "Q1",
          criterionId: "WRONG",
          oldRefKey: "A_DATA:$column",
          replacementRefKeys: ["A_DATA:result"],
        },
      ],
      expectedFindingEvidenceReplacements: [],
    },
    issued
  );
  assert.equal(wrongTarget.ok, false);
  if (!wrongTarget.ok) {
    assert.equal(wrongTarget.reason, "patch_target_not_issued");
  }

  const unlistedReplacement = validateWorkPackRepairPatch(
    {
      version: WORK_PACK_REPAIR_PATCH_VERSION,
      evaluatorEvidenceReplacements: [
        {
          questionId: "Q1",
          criterionId: "C1",
          oldRefKey: "A_DATA:$column",
          replacementRefKeys: ["A_DATA:not_allowed"],
        },
      ],
      expectedFindingEvidenceReplacements: [],
    },
    issued
  );
  assert.equal(unlistedReplacement.ok, false);
  if (!unlistedReplacement.ok) {
    assert.equal(unlistedReplacement.reason, "replacement_not_allowed");
  }
});

function candidateArtifact(
  overrides: Partial<
    Omit<CandidateArtifactDto, "type" | "content" | "candidateVisible">
  > &
    Pick<CandidateArtifactDto, "type" | "content"> & {
      candidateVisible?: boolean;
    }
): CandidateArtifactDto {
  const { type, content, ...rest } = overrides;
  return {
    id: "A_DOWNLOAD",
    type,
    subtype: "fixture",
    title: "Unsafe ../../ Candidate File.json",
    description: "Candidate artifact",
    content,
    languageOrFormat: "application/json",
    downloadable: true,
    candidateVisible: true,
    ...rest,
  } as CandidateArtifactDto;
}

scenario("preview and download before-change behavior matrix", () => {
  const data = candidateArtifact({
    type: "data",
    content: {
      columns: [{ name: "id" }],
      rows: [{ id: 1 }],
    },
  });
  const descriptor = candidateArtifactDownloadDescriptor(data);
  assert.deepEqual(
    {
      renderer:
        resolveCandidateArtifactPresentationContract("data")?.preview
          .rendererCapability,
      download:
        resolveCandidateArtifactPresentationContract("data")?.download
          .strategy,
      downloadFirst:
        resolveCandidateArtifactPresentationContract("data")?.download
          .downloadFirst,
    },
    {
      renderer: "typed_table",
      download: "csv",
      downloadFirst: true,
    }
  );
  assert.ok(descriptor);
  assert.equal(descriptor.fileName, "candidate-file.csv");
  assert.equal(descriptor.formatLabel, "CSV");
  assert.deepEqual(Object.keys(descriptor).sort(), [
    "content",
    "fileName",
    "formatLabel",
    "mimeType",
    "recordSummary",
  ]);
  assert.equal(isCandidateArtifactDownloadFirst(data), true);
  assert.equal(candidateArtifactInlineText(data), null);

  const document = candidateArtifact({
    type: "document",
    downloadable: false,
    content: { text: "Short candidate document" },
  });
  assert.equal(isCandidateArtifactDownloadFirst(document), false);
  assert.equal(
    candidateArtifactInlineText(document),
    "Short candidate document"
  );
  assert.equal(candidateArtifactDownloadDescriptor(document), null);

  const hidden = candidateArtifact({
    type: "data",
    candidateVisible: false,
    content: {
      columns: [{ name: "id" }],
      rows: [{ id: 1 }],
    },
  });
  assert.equal(candidateArtifactDownloadDescriptor(hidden), null);

  const legacyStructured = candidateArtifact({
    type: "screen_mock",
    content: {
      kind: "screen_mock",
      visibleElements: ["Observed label"],
    },
  });
  const legacyDescriptor =
    candidateArtifactDownloadDescriptor(legacyStructured);
  assert.ok(legacyDescriptor);
  assert.equal(legacyDescriptor.formatLabel, "JSON");
  assert.equal(
    JSON.parse(legacyDescriptor.content).visibleElements[0],
    "Observed label"
  );
  assert.equal(isCandidateArtifactDownloadFirst(legacyStructured), false);
  assert.deepEqual(
    {
      renderer:
        resolveCandidateArtifactPresentationContract("screen_mock")
          ?.preview.rendererCapability,
      eligibility:
        resolveCandidateArtifactPresentationContract("screen_mock")
          ?.preview.eligibility,
    },
    {
      renderer: "typed_visual",
      eligibility: "content_shape_required",
    }
  );
});

scenario("artifact modality before-change compatibility matrix", () => {
  assert.equal(
    classifyCandidateEvidenceModality(
      candidateArtifact({ type: "api", content: { kind: "api_contract" } })
    ),
    "api_trace"
  );
  assert.equal(
    classifyCandidateEvidenceModality(
      candidateArtifact({ type: "data", content: { kind: "data_table" } })
    ),
    "data_table"
  );
  assert.equal(
    classifyCandidateEvidenceModality(
      candidateArtifact({ type: "state_cards", content: {} })
    ),
    "screen_render"
  );
  assert.equal(
    classifyCandidateEvidenceModality(
      candidateArtifact({ type: "testing", content: {} })
    ),
    "failing_test"
  );
  assert.equal(
    classifyCandidateEvidenceModality(
      candidateArtifact({
        type: "security",
        subtype: "incident-log",
        content: { lines: ["event"] },
      })
    ),
    "event_log"
  );
});

for (const [name, run] of scenarios) {
  try {
    run();
  } catch (error) {
    console.error(
      `artifact contract registry integration scenario failed: ${name}`
    );
    throw error;
  }
}

console.log(
  `artifact contract registry integration tests: ok (${scenarios.length} scenarios)`
);
