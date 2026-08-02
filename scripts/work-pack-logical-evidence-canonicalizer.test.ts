import assert from "node:assert/strict";
import {
  WORK_PACK_LOGICAL_EVIDENCE_CANONICALIZER_VERSION,
  canonicalizeWorkPackLogicalEvidence,
} from "../lib/work-pack-logical-evidence-canonicalizer";

function tableContent(fieldIds = [
  "run_id",
  "environment",
  "api_dock",
  "ws_dock",
  "ui_dock",
  "result",
]) {
  return {
    tableName: "observed_runs",
    columns: fieldIds.map((id) => ({ id, label: id, description: id })),
    rows: [
      {
        cells: fieldIds.map((columnId) => ({
          columnId,
          cellValue: `${columnId}-observed`,
        })),
      },
    ],
  };
}

const stateCardContent = {
  stateCards: [
    {
      stateName: "dock_changed",
      platform: "web",
      currentBehavior: "UI can briefly show the prior dock",
      issue: null,
      userImpact: null,
      designDecisionNeeded: null,
    },
  ],
  device: "desktop",
  screenName: "Operations board",
  context: "Current-state observation",
};

function successfulWorkPack() {
  return {
    packageTitle: "Concrete logical evidence",
    artifacts: [
      {
        id: "art_api",
        type: "api_contract",
        content: {
          method: "PATCH",
          path: "/docks/{dockId}/assignment",
          successResponseSchema:
            '{"type":"object","properties":{"eventId":{"type":"string"},"PLACEHOLDER":{"type":"string"}}}',
        },
        referencedFieldIds: ["eventId", "path"],
      },
      {
        id: "art_source",
        type: "source_code",
        content: {
          language: "typescript",
          code: "const $variable = `/items/${itemId}`; // TODO is ordinary content",
        },
        referencedFieldIds: [],
      },
      {
        id: "art_4",
        type: "data_table",
        content: tableContent(),
        referencedFieldIds: ["$visibleColumnId"],
      },
      {
        id: "art_5",
        type: "state_cards",
        content: stateCardContent,
        referencedFieldIds: [],
      },
      {
        id: "art_component",
        type: "component_audit",
        content: {
          componentName: "DockCard",
          currentVariants: ["$compact", "{{ordinary visible text}}"],
        },
        referencedFieldIds: ["currentVariants"],
      },
    ],
    questions: [
      {
        id: "q_1",
        prompt: "Compare the current evidence.",
        rubricCriteria: [
          {
            id: "q1_c1",
            evidenceRefs: [
              { artifactId: "art_4", fieldId: "RESULT" },
              { artifactId: "art_source", fieldId: "code" },
              { artifactId: "art_4", fieldId: "UI Dock" },
              { artifactId: "art_4", fieldId: "result" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [
      {
        id: "finding_1",
        description: "Evaluator-only text",
        requiredEvidenceRefs: [
          { artifactId: "art_4", fieldId: "Result" },
          { artifactId: "art_api", fieldId: "path" },
        ],
      },
    ],
  };
}

function successfulProjection() {
  const workPack = successfulWorkPack();
  return {
    artifacts: workPack.artifacts.map((artifact) => ({
      id: artifact.id,
      type: artifact.type,
      content:
        artifact.id === "art_5"
          ? {
              stateCards: stateCardContent.stateCards,
            }
          : artifact.content,
    })),
  };
}

function testCompleteInventoryAliasesStateDefaultsAndFalsePositiveSafety() {
  assert.equal(
    WORK_PACK_LOGICAL_EVIDENCE_CANONICALIZER_VERSION,
    "work-pack-logical-evidence-canonicalizer-v1"
  );
  const source = successfulWorkPack();
  const result = canonicalizeWorkPackLogicalEvidence({
    workPack: source,
    candidateProjection: successfulProjection(),
  });
  assert.equal(result.ok, true);
  assert.equal(result.unresolvedConcreteIdentifierIssueCount, 0);
  assert.equal(result.placeholderIdentifierCount, 1);
  assert.equal(result.deterministicIdentifierReplacementCount, 3);
  assert.equal(result.stateCardDefaultedPathCount, 3);

  assert.deepEqual(result.workPack.artifacts[0].referencedFieldIds, [
    "method",
    "path",
    "successResponseSchema",
  ]);
  const apiReferencedFieldIds = result.workPack.artifacts[0]
    .referencedFieldIds as readonly string[] | undefined;
  assert.equal(
    apiReferencedFieldIds?.includes("eventId"),
    false,
    "API schema property names must not become logical evidence inventory"
  );
  assert.deepEqual(result.workPack.artifacts[1].referencedFieldIds, ["code"]);
  assert.deepEqual(result.workPack.artifacts[2].referencedFieldIds, [
    "run_id",
    "environment",
    "api_dock",
    "ws_dock",
    "ui_dock",
    "result",
  ]);
  assert.deepEqual(result.workPack.artifacts[3].referencedFieldIds, [
    "stateName",
    "platform",
    "currentBehavior",
  ]);
  assert.deepEqual(result.workPack.artifacts[4].referencedFieldIds, [
    "componentName",
    "currentVariants",
  ]);
  assert.deepEqual(result.workPack.artifacts[3].content, {
    ...stateCardContent,
    device: null,
    screenName: null,
    context: null,
  });
  const canonicalStateArtifact = result.workPack.artifacts[3] as (typeof result.workPack.artifacts)[number] & {
    candidateDescription?: string | null;
  };
  assert.match(
    canonicalStateArtifact.candidateDescription ?? "",
    /device: desktop/
  );
  assert.match(
    canonicalStateArtifact.candidateDescription ?? "",
    /screenName: Operations board/
  );
  assert.match(
    canonicalStateArtifact.candidateDescription ?? "",
    /context: Current-state observation/
  );

  assert.deepEqual(
    result.workPack.questions[0].rubricCriteria[0].evidenceRefs,
    [
      { artifactId: "art_source", fieldId: "code" },
      { artifactId: "art_4", fieldId: "ui_dock" },
      { artifactId: "art_4", fieldId: "result" },
    ],
    "refs must be alias-replaced, deduped and ordered by artifact/field inventory"
  );
  assert.deepEqual(
    result.workPack.expectedFindings[0].requiredEvidenceRefs,
    [
      { artifactId: "art_api", fieldId: "path" },
      { artifactId: "art_4", fieldId: "result" },
    ]
  );
  assert.equal(
    JSON.stringify(result.workPack).includes("$visibleColumnId"),
    false
  );
  assert.equal(
    result.issues.some(
      (issue) =>
        issue.code === "ARTIFACT_REFERENCED_FIELD_PLACEHOLDER" &&
        issue.severity === "canonicalized"
    ),
    true
  );
}

function testStableProviderOrderAndIdempotence() {
  const source = successfulWorkPack();
  const reordered = successfulWorkPack();
  reordered.questions[0].rubricCriteria[0].evidenceRefs.reverse();
  reordered.expectedFindings[0].requiredEvidenceRefs.reverse();
  const first = canonicalizeWorkPackLogicalEvidence({
    workPack: source,
    candidateProjection: successfulProjection(),
  });
  const reorderedResult = canonicalizeWorkPackLogicalEvidence({
    workPack: reordered,
    candidateProjection: successfulProjection(),
  });
  assert.equal(
    JSON.stringify(first.workPack),
    JSON.stringify(reorderedResult.workPack),
    "provider ref order must not affect canonical output"
  );

  const second = canonicalizeWorkPackLogicalEvidence({
    workPack: first.workPack,
    candidateProjection: successfulProjection(),
  });
  assert.equal(JSON.stringify(first.workPack), JSON.stringify(second.workPack));
  assert.equal(second.placeholderIdentifierCount, 0);
  assert.equal(second.deterministicIdentifierReplacementCount, 0);
  assert.equal(second.stateCardDefaultedPathCount, 0);
}

function testAmbiguousPlaceholderRemainsUnresolved() {
  const workPack = successfulWorkPack();
  workPack.artifacts[2].referencedFieldIds = [];
  workPack.questions[0].rubricCriteria[0].evidenceRefs = [
    { artifactId: "art_4", fieldId: "$visibleColumnId" },
  ];
  workPack.expectedFindings[0].requiredEvidenceRefs = [
    { artifactId: "art_4", fieldId: "{{column}}" },
  ];
  const result = canonicalizeWorkPackLogicalEvidence({
    workPack,
    candidateProjection: successfulProjection(),
  });
  assert.equal(result.ok, false);
  assert.equal(result.deterministicIdentifierReplacementCount, 0);
  assert.equal(result.unresolvedConcreteIdentifierIssueCount, 2);
  assert.equal(result.placeholderIdentifierCount, 2);
  assert.deepEqual(
    result.workPack.questions[0].rubricCriteria[0].evidenceRefs,
    [{ artifactId: "art_4", fieldId: "$visibleColumnId" }]
  );
  assert.deepEqual(
    result.workPack.expectedFindings[0].requiredEvidenceRefs,
    [{ artifactId: "art_4", fieldId: "{{column}}" }]
  );
  assert.deepEqual(
    result.issues.map((issue) => issue.code).sort(),
    [
      "EVALUATOR_EVIDENCE_PLACEHOLDER_ID",
      "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID",
    ]
  );
}

function testContentIdentifierSlotsAreFatalButOrdinaryContentIsNotScanned() {
  const placeholderTable = tableContent(["$visibleColumnId"]);
  const workPack = {
    artifacts: [
      {
        id: "art_bad",
        type: "data_table",
        content: placeholderTable,
        referencedFieldIds: [],
      },
      {
        id: "art_source",
        type: "source_code",
        content: {
          code: "const $visibleColumnId = '{{column}}'; // PLACEHOLDER TODO",
        },
        referencedFieldIds: [],
      },
    ],
    questions: [],
    expectedFindings: [],
  };
  const result = canonicalizeWorkPackLogicalEvidence({
    workPack,
    candidateProjection: {
      artifacts: workPack.artifacts,
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.placeholderIdentifierCount, 2);
  assert.equal(result.unresolvedConcreteIdentifierIssueCount, 2);
  assert.deepEqual(
    result.issues.map((issue) => issue.identifierSlot).sort(),
    ["artifact_cell_column_id", "artifact_column_id"]
  );
  assert.equal(result.issues.every((issue) => issue.severity === "fatal"), true);
  assert.deepEqual(result.workPack.artifacts[0].referencedFieldIds, []);
  assert.deepEqual(result.workPack.artifacts[1].referencedFieldIds, ["code"]);
}

function testModelInventoryCannotBlockStateCardDefaults() {
  const workPack = {
    artifacts: [
      {
        id: "art_state",
        type: "state_cards",
        content: stateCardContent,
        referencedFieldIds: ["device"],
      },
    ],
    questions: [],
    expectedFindings: [],
  };
  const result = canonicalizeWorkPackLogicalEvidence({
    workPack,
    candidateProjection: {
      artifacts: [
        {
          id: "art_state",
          type: "state_cards",
          content: { stateCards: stateCardContent.stateCards },
        },
      ],
    },
  });
  assert.equal(result.stateCardDefaultedPathCount, 3);
  assert.equal(
    (result.workPack.artifacts[0].content as typeof stateCardContent).device,
    null
  );
  assert.deepEqual(result.workPack.artifacts[0].referencedFieldIds, [
    "stateName",
    "platform",
    "currentBehavior",
  ]);
  const canonicalStateArtifact = result.workPack.artifacts[0] as (typeof result.workPack.artifacts)[number] & {
    candidateDescription?: string | null;
  };
  assert.match(canonicalStateArtifact.candidateDescription ?? "", /Operations board/);
}

function testEvaluatorDependencyStillBlocksStateCardDefaults() {
  const workPack = {
    artifacts: [
      {
        id: "art_state",
        type: "state_cards",
        content: stateCardContent,
        referencedFieldIds: [],
      },
    ],
    questions: [
      {
        id: "q_state",
        rubricCriteria: [
          {
            id: "q_state_c1",
            evidenceRefs: [{ artifactId: "art_state", fieldId: "device" }],
          },
        ],
      },
    ],
    expectedFindings: [],
  };
  const result = canonicalizeWorkPackLogicalEvidence({
    workPack,
    candidateProjection: {
      artifacts: [
        {
          id: "art_state",
          type: "state_cards",
          content: { stateCards: stateCardContent.stateCards },
        },
      ],
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.stateCardDefaultedPathCount, 0);
  assert.equal(
    (result.workPack.artifacts[0].content as typeof stateCardContent).device,
    "desktop"
  );
  const preservedStateArtifact = result.workPack.artifacts[0] as (typeof result.workPack.artifacts)[number] & {
    candidateDescription?: string | null;
  };
  assert.match(
    preservedStateArtifact.candidateDescription ?? "",
    /device: desktop/
  );
}

function testCompiledProjectionOwnsGenericInventoryAndFieldsStayNonEvidence() {
  const workPack = {
    artifacts: [
      {
        id: "art_flow",
        type: "flow_map",
        content: {
          flowSteps: [{ id: "step_1", label: "Observed step" }],
          flowEdges: [{ from: "step_1", to: "step_2" }],
          fields: ["must_not_become_evidence"],
        },
        referencedFieldIds: ["flowSteps", "fields"],
      },
    ],
    questions: [
      {
        id: "q_flow",
        rubricCriteria: [
          {
            id: "q_flow_c1",
            evidenceRefs: [
              { artifactId: "art_flow", fieldId: "flowSteps" },
              { artifactId: "art_flow", fieldId: "flowEdges" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [
      {
        id: "finding_flow",
        requiredEvidenceRefs: [
          { artifactId: "art_flow", fieldId: "flowSteps" },
        ],
      },
    ],
  };
  const result = canonicalizeWorkPackLogicalEvidence({
    workPack,
    candidateProjection: {
      artifacts: [
        {
          id: "art_flow",
          type: "flow_map",
          content: {
            kind: "flow_map",
            steps: [{ id: "step_1", label: "Observed step" }],
            edges: [{ from: "step_1", to: "step_2" }],
            fields: ["must_not_become_evidence"],
          },
        },
      ],
    },
  });
  assert.deepEqual(result.workPack.artifacts[0].referencedFieldIds, [
    "edges",
    "from",
    "label",
    "steps",
    "to",
  ]);
  assert.equal(
    result.workPack.artifacts[0].referencedFieldIds?.includes("flowSteps"),
    false
  );
  assert.equal(
    result.workPack.artifacts[0].referencedFieldIds?.includes("fields"),
    false,
    "content.fields must never create logical evidence"
  );
  assert.equal(result.ok, true);
  assert.equal(result.deterministicIdentifierReplacementCount, 3);
  assert.deepEqual(
    result.workPack.questions[0].rubricCriteria[0].evidenceRefs,
    [
      { artifactId: "art_flow", fieldId: "edges" },
      { artifactId: "art_flow", fieldId: "steps" },
    ]
  );
  assert.deepEqual(result.workPack.expectedFindings[0].requiredEvidenceRefs, [
    { artifactId: "art_flow", fieldId: "steps" },
  ]);
}

testCompleteInventoryAliasesStateDefaultsAndFalsePositiveSafety();
testStableProviderOrderAndIdempotence();
testAmbiguousPlaceholderRemainsUnresolved();
testContentIdentifierSlotsAreFatalButOrdinaryContentIsNotScanned();
testModelInventoryCannotBlockStateCardDefaults();
testEvaluatorDependencyStillBlocksStateCardDefaults();
testCompiledProjectionOwnsGenericInventoryAndFieldsStayNonEvidence();

console.log("work-pack logical evidence canonicalizer tests passed");
