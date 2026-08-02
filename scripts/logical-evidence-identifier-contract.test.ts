import assert from "node:assert/strict";
import {
  LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
  LOGICAL_EVIDENCE_IDENTIFIER_TYPE_ALIAS_REGISTRY,
  buildConcreteLogicalEvidenceChoices,
  buildConstrainedEvaluatorRepairChoices,
  canonicalizeArtifactReferencedFieldIds,
  classifyLogicalEvidenceIdentifier,
  isConcreteLogicalEvidenceIdentifier,
  resolveLogicalEvidenceIdentifierAlias,
  validateEvaluatorEvidenceIdentifier,
  validateLogicalEvidenceIdentifier,
} from "../lib/logical-evidence-identifier-contract";
import { buildCandidateArtifactLogicalEvidenceIndex } from "../lib/candidate-artifact-content-contract";

function choicesFor(input: {
  artifactId: string;
  artifactType: string;
  content: unknown;
}) {
  return buildConcreteLogicalEvidenceChoices({
    artifactId: input.artifactId,
    artifactType: input.artifactType,
    projectedFields: buildCandidateArtifactLogicalEvidenceIndex({
      artifactType: input.artifactType,
      content: input.content,
    }).fields,
  });
}

function dataTableContent() {
  const fieldIds = [
    "run_id",
    "environment",
    "api_dock",
    "ws_dock",
    "ui_dock",
    "result",
  ];
  return {
    columns: [
      ...fieldIds.map((id) => ({ id, label: id, description: id })),
      {
        id: "$visibleColumnId",
        label: "provider placeholder",
        description: "must not become evidence",
      },
    ],
    rows: [
      {
        cells: [
          ...fieldIds.map((columnId) => ({
            columnId,
            cellValue: `${columnId}-observed`,
          })),
          {
            columnId: "$visibleColumnId",
            cellValue: "syntactically populated but not concrete",
          },
        ],
      },
    ],
  };
}

function testLexicalFirewall() {
  assert.equal(
    LOGICAL_EVIDENCE_IDENTIFIER_CONTRACT_VERSION,
    "logical-evidence-identifier-contract-v1"
  );
  for (const fieldId of [
    "$visibleColumnId",
    "$columnId",
    "$fieldId",
    "$projectedFieldId",
    "${field}",
    "column_${field}",
    "{{column}}",
    "column_{{column}}",
    "PLACEHOLDER",
    "placeholder",
    "TODO",
    "tBd",
    "REPLACE_ME",
    "EXAMPLE_FIELD",
    "VISIBLE_COLUMN_ID",
  ]) {
    assert.equal(
      classifyLogicalEvidenceIdentifier(fieldId).kind,
      "non_concrete",
      `${fieldId} must be classified only as a non-concrete identifier-slot value`
    );
  }

  for (const fieldId of [
    "correlationId",
    "eventId",
    "run_id",
    "result",
    "/items/{itemId}",
  ]) {
    assert.equal(
      classifyLogicalEvidenceIdentifier(fieldId).kind,
      "concrete_candidate",
      `${fieldId} must not match the narrow placeholder grammar`
    );
  }
}

function testTypeSpecificChoicesAndFalsePositiveContainment() {
  const tableChoices = choicesFor({
    artifactId: "art_4",
    artifactType: "data_table",
    content: dataTableContent(),
  });
  assert.deepEqual(
    tableChoices.map((choice) => choice.fieldId),
    ["run_id", "environment", "api_dock", "ws_dock", "ui_dock", "result"]
  );
  assert.equal(
    tableChoices.some((choice) => choice.fieldId === "$visibleColumnId"),
    false,
    "even a populated placeholder column ID must not enter the inventory"
  );

  const sourceChoices = choicesFor({
    artifactId: "art_source",
    artifactType: "source_code",
    content: {
      language: "typescript",
      code: "const $variable = `${currency}:${shipmentId}`; // TODO is ordinary source text",
    },
  });
  assert.deepEqual(sourceChoices.map((choice) => choice.fieldId), ["code"]);

  const apiChoices = choicesFor({
    artifactId: "art_api",
    artifactType: "api_contract",
    content: {
      method: "GET",
      path: "/items/{itemId}",
      requestSchema:
        '{"type":"object","properties":{"correlationId":{"type":"string"},"PLACEHOLDER":{"type":"string"}}}',
      successResponseSchema:
        '{"type":"object","properties":{"eventId":{"type":"string"}}}',
    },
  });
  assert.deepEqual(apiChoices.map((choice) => choice.fieldId), [
    "method",
    "path",
    "requestSchema",
    "successResponseSchema",
  ]);
  assert.equal(
    apiChoices.some((choice) =>
      ["correlationId", "eventId", "PLACEHOLDER"].includes(choice.fieldId)
    ),
    false,
    "API schema property names must not become runtime evidence choices"
  );

  const logChoices = choicesFor({
    artifactId: "art_logs",
    artifactType: "logs",
    content: {
      logLines: [
        {
          timestamp: "2026-07-21T10:00:00Z",
          level: "INFO",
          message:
            "TODO label, $variable, /items/{itemId}, and $19.99 are ordinary log content",
          correlationId: "corr-1",
        },
      ],
    },
  });
  assert.deepEqual(logChoices.map((choice) => choice.fieldId), [
    "timestamp",
    "level",
    "message",
    "correlationId",
  ]);

  const stateCardChoices = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_state",
    artifactType: "state_cards",
    projectedFields: [
      { fieldId: "stateName" },
      { fieldId: "platform" },
      { fieldId: "currentBehavior" },
      { fieldId: "$fieldId" },
    ],
  });
  assert.deepEqual(stateCardChoices.map((choice) => choice.fieldId), [
    "stateName",
    "platform",
    "currentBehavior",
  ]);
}

function testServerAuthoritativeInventoryIsStableAndIdempotent() {
  const choices = choicesFor({
    artifactId: "art_4",
    artifactType: "data_table",
    content: dataTableContent(),
  });
  const first = canonicalizeArtifactReferencedFieldIds({
    referencedFieldIds: ["$visibleColumnId", "result", "result"],
    concreteChoices: choices,
  });
  const second = canonicalizeArtifactReferencedFieldIds({
    referencedFieldIds: first,
    concreteChoices: choices,
  });
  const differentProviderOrder = canonicalizeArtifactReferencedFieldIds({
    referencedFieldIds: ["ui_dock", "run_id"],
    concreteChoices: choices,
  });
  const expected = [
    "run_id",
    "environment",
    "api_dock",
    "ws_dock",
    "ui_dock",
    "result",
  ];
  assert.deepEqual(first, expected);
  assert.deepEqual(second, expected);
  assert.deepEqual(differentProviderOrder, expected);
  assert.equal(JSON.stringify(first), JSON.stringify(second));
}

function testExactAndNormalizedAliasResolution() {
  const choices = choicesFor({
    artifactId: "art_4",
    artifactType: "data_table",
    content: dataTableContent(),
  });
  assert.equal(
    resolveLogicalEvidenceIdentifierAlias({
      fieldId: "run_id",
      concreteChoices: choices,
    }).kind,
    "exact"
  );
  const normalizedAlias = resolveLogicalEvidenceIdentifierAlias({
    fieldId: " Run ID ",
    concreteChoices: choices,
  });
  assert.equal(normalizedAlias.kind, "deterministic_alias");
  if (normalizedAlias.kind === "deterministic_alias") {
    assert.equal(normalizedAlias.choice.fieldId, "run_id");
  }

  const ambiguousPlaceholder = resolveLogicalEvidenceIdentifierAlias({
    fieldId: "$visibleColumnId",
    concreteChoices: choices,
  });
  assert.equal(ambiguousPlaceholder.kind, "non_concrete");
  assert.equal(
    isConcreteLogicalEvidenceIdentifier({
      fieldId: "$visibleColumnId",
      concreteChoices: choices,
    }),
    false,
    "an ambiguous placeholder must never select the first table column"
  );

  const collisionChoices = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_collision",
    artifactType: "state_cards",
    projectedFields: [{ fieldId: "foo-bar" }, { fieldId: "foo_bar" }],
  });
  const collision = resolveLogicalEvidenceIdentifierAlias({
    fieldId: "foo bar",
    concreteChoices: collisionChoices,
  });
  assert.equal(collision.kind, "ambiguous_alias");
  if (collision.kind === "ambiguous_alias") {
    assert.deepEqual(
      collision.choices.map((choice) => choice.fieldId),
      ["foo-bar", "foo_bar"]
    );
  }

  const unicodeChoice = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_unicode",
    artifactType: "data_table",
    projectedFields: [{ fieldId: "müşteri_id" }],
  });
  assert.equal(
    resolveLogicalEvidenceIdentifierAlias({
      fieldId: "mteri_id",
      concreteChoices: unicodeChoice,
    }).kind,
    "not_found",
    "Unicode letters must not be erased to fabricate a deterministic alias"
  );
}

function testTypeSpecificProviderToCompiledAliasesFailClosed() {
  assert.deepEqual(LOGICAL_EVIDENCE_IDENTIFIER_TYPE_ALIAS_REGISTRY.flow_map, [
    { providerFieldId: "flowSteps", compiledFieldId: "steps" },
    { providerFieldId: "flowEdges", compiledFieldId: "edges" },
  ]);

  const flowChoices = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_flow",
    artifactType: "flow_map",
    projectedFields: [{ fieldId: "steps" }, { fieldId: "edges" }],
  });
  for (const [providerFieldId, compiledFieldId] of [
    ["flowSteps", "steps"],
    ["flowEdges", "edges"],
  ] as const) {
    const resolution = resolveLogicalEvidenceIdentifierAlias({
      fieldId: providerFieldId,
      concreteChoices: flowChoices,
    });
    assert.equal(resolution.kind, "deterministic_alias");
    if (resolution.kind === "deterministic_alias") {
      assert.equal(resolution.choice.fieldId, compiledFieldId);
    }
  }

  const accessibilityChoices = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_a11y",
    artifactType: "accessibility_issue_cards",
    projectedFields: [{ fieldId: "issues" }, { fieldId: "evidence" }],
  });
  const accessibilityResolution = resolveLogicalEvidenceIdentifierAlias({
    fieldId: "accessibilityIssues",
    concreteChoices: accessibilityChoices,
  });
  assert.equal(accessibilityResolution.kind, "deterministic_alias");
  if (accessibilityResolution.kind === "deterministic_alias") {
    assert.equal(accessibilityResolution.choice.fieldId, "issues");
  }

  const aiMlChoices = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_ai",
    artifactType: "ai_ml",
    projectedFields: [{ fieldId: "turns" }, { fieldId: "message" }],
  });
  for (const [providerFieldId, compiledFieldId] of [
    ["aiMlExamples", "turns"],
    ["input", "message"],
  ] as const) {
    const resolution = resolveLogicalEvidenceIdentifierAlias({
      fieldId: providerFieldId,
      concreteChoices: aiMlChoices,
    });
    assert.equal(resolution.kind, "deterministic_alias");
    if (resolution.kind === "deterministic_alias") {
      assert.equal(resolution.choice.fieldId, compiledFieldId);
    }
  }

  const wrongTypeChoices = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_document",
    artifactType: "document",
    projectedFields: [{ fieldId: "steps" }],
  });
  assert.equal(
    resolveLogicalEvidenceIdentifierAlias({
      fieldId: "flowSteps",
      concreteChoices: wrongTypeChoices,
    }).kind,
    "not_found",
    "compiler aliases must never cross artifact-type boundaries"
  );

  const ambiguousFlowChoices = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_flow",
    artifactType: "flow_map",
    projectedFields: [
      { fieldId: "flow_steps" },
      { fieldId: "steps" },
      { fieldId: "edges" },
    ],
  });
  const ambiguous = validateEvaluatorEvidenceIdentifier({
    fieldId: "flowSteps",
    concreteChoices: ambiguousFlowChoices,
  });
  assert.equal(ambiguous.ok, false);
  if (!ambiguous.ok) {
    assert.equal(ambiguous.resolution.kind, "ambiguous_alias");
    assert.equal("deterministicReplacement" in ambiguous, false);
  }

  const componentChoices = buildConcreteLogicalEvidenceChoices({
    artifactId: "art_component",
    artifactType: "component_audit",
    projectedFields: [
      { fieldId: "componentName" },
      { fieldId: "currentVariants" },
    ],
  });
  assert.equal(
    resolveLogicalEvidenceIdentifierAlias({
      fieldId: "componentAudits",
      concreteChoices: componentChoices,
    }).kind,
    "not_found",
    "collection-to-many compiler rewrites must remain fail-closed"
  );
}

function testTypedValidationAndConstrainedChoices() {
  const tableChoices = choicesFor({
    artifactId: "art_4",
    artifactType: "data_table",
    content: dataTableContent(),
  });
  const placeholder = validateEvaluatorEvidenceIdentifier({
    fieldId: "$visibleColumnId",
    concreteChoices: tableChoices,
  });
  assert.equal(placeholder.ok, false);
  if (!placeholder.ok) {
    assert.equal(placeholder.code, "EVALUATOR_EVIDENCE_PLACEHOLDER_ID");
    assert.equal("deterministicReplacement" in placeholder, false);
  }

  const expectedFindingPlaceholder = validateLogicalEvidenceIdentifier({
    slot: "expected_finding_evidence",
    fieldId: "{{column}}",
    concreteChoices: tableChoices,
  });
  assert.equal(expectedFindingPlaceholder.ok, false);
  if (!expectedFindingPlaceholder.ok) {
    assert.equal(
      expectedFindingPlaceholder.code,
      "EXPECTED_FINDING_EVIDENCE_PLACEHOLDER_ID"
    );
  }

  const alias = validateEvaluatorEvidenceIdentifier({
    fieldId: "RUN ID",
    concreteChoices: tableChoices,
  });
  assert.equal(alias.ok, false);
  if (!alias.ok) {
    assert.equal(alias.code, "LOGICAL_EVIDENCE_IDENTIFIER_NOT_CONCRETE");
    assert.equal(alias.deterministicReplacement?.fieldId, "run_id");
  }

  const missing = validateEvaluatorEvidenceIdentifier({
    fieldId: "not_a_column",
    concreteChoices: tableChoices,
  });
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.code, "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND");
  }

  const logChoices = choicesFor({
    artifactId: "art_2",
    artifactType: "logs",
    content: {
      logLines: [{ message: "observed", correlationId: "corr-1" }],
    },
  });
  const repairChoices = buildConstrainedEvaluatorRepairChoices({
    concreteChoices: [...logChoices, ...tableChoices, ...tableChoices],
    allowedArtifactIds: ["art_4"],
  });
  assert.deepEqual(repairChoices, [
    "art_4:run_id",
    "art_4:environment",
    "art_4:api_dock",
    "art_4:ws_dock",
    "art_4:ui_dock",
    "art_4:result",
  ]);
  assert.equal(repairChoices.includes("art_4:not_a_column"), false);
  assert.equal(repairChoices.includes("art_4:$visibleColumnId"), false);
}

testLexicalFirewall();
testTypeSpecificChoicesAndFalsePositiveContainment();
testServerAuthoritativeInventoryIsStableAndIdempotent();
testExactAndNormalizedAliasResolution();
testTypeSpecificProviderToCompiledAliasesFailClosed();
testTypedValidationAndConstrainedChoices();

console.log("logical evidence identifier contract tests passed");
