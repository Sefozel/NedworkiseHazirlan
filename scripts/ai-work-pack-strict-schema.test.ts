import assert from "node:assert/strict";
import {
  AI_ARTIFACT_CONTENT_JSON_SCHEMA,
  AI_WORK_PACK_OUTPUT_JSON_SCHEMA,
} from "../lib/scenario-work-pack-ai";
import { ARTIFACT_ASSESSMENT_ROLES } from "../lib/candidate-artifact-policy";

type JsonSchemaNode = Record<string, unknown>;

function main() {
  assert.equal(AI_WORK_PACK_OUTPUT_JSON_SCHEMA.type, "object");
  const issues: string[] = [];
  inspectSchemaNode(AI_WORK_PACK_OUTPUT_JSON_SCHEMA, "$", issues);
  assert.deepEqual(issues, []);

  const content = AI_ARTIFACT_CONTENT_JSON_SCHEMA as JsonSchemaNode;
  assert.equal(content.type, "object");
  assert.equal(content.additionalProperties, false);
  const contentProperties = content.properties as Record<string, unknown>;
  for (const requiredContentKey of [
    "columns",
    "rows",
    "code",
    "method",
    "path",
    "requestSchema",
    "successResponseSchema",
    "errorResponseSchema",
    "tables",
    "states",
    "stateCards",
    "testCases",
    "aiMlExamples",
  ]) {
    assert.ok(
      requiredContentKey in contentProperties,
      `artifact content lost typed field ${requiredContentKey}`
    );
  }
  assert.ok(
    Object.keys(contentProperties).length >= 20,
    "artifact content must stay meaningful; do not collapse it to an empty object"
  );

  const serializedSchema = JSON.stringify(AI_WORK_PACK_OUTPUT_JSON_SCHEMA);
  for (const legacyDomainField of [
    "asset_id",
    "month",
    "km_total",
    "distance_km",
    "fuel_liters",
    "liters",
    "liters_per_100_km",
  ]) {
    assert.doesNotMatch(
      serializedSchema,
      new RegExp(`\\"${legacyDomainField}\\"`),
      `strict schema must not impose legacy domain field ${legacyDomainField}`
    );
  }

  const columns = contentProperties.columns as JsonSchemaNode;
  const columnItems = columns.items as JsonSchemaNode;
  assert.deepEqual(Object.keys(columnItems.properties as JsonSchemaNode), [
    "id",
    "label",
    "description",
  ]);

  const rows = contentProperties.rows as JsonSchemaNode;
  const rowItems = rows.items as JsonSchemaNode;
  assert.deepEqual(Object.keys(rowItems.properties as JsonSchemaNode), ["cells"]);
  const cells = (rowItems.properties as JsonSchemaNode).cells as JsonSchemaNode;
  const cellItems = cells.items as JsonSchemaNode;
  assert.deepEqual(Object.keys(cellItems.properties as JsonSchemaNode), [
    "columnId",
    "cellValue",
  ]);

  const stateCards = contentProperties.stateCards as JsonSchemaNode;
  const stateCardItems = stateCards.items as JsonSchemaNode;
  assert.deepEqual(stateCardItems.required, [
    "stateName",
    "platform",
    "currentBehavior",
    "issue",
    "userImpact",
    "designDecisionNeeded",
  ]);
  assertNullableStringFields(stateCardItems, [
    "issue",
    "userImpact",
    "designDecisionNeeded",
  ]);

  const componentAuditItems = (
    contentProperties.componentAudits as JsonSchemaNode
  ).items as JsonSchemaNode;
  assertNullableStringFields(componentAuditItems, [
    "inconsistency",
    "designSystemDecision",
    "accessibilityImpact",
    "reuseRule",
  ]);

  const accessibilityIssueItems = (
    contentProperties.accessibilityIssues as JsonSchemaNode
  ).items as JsonSchemaNode;
  assertNullableStringFields(accessibilityIssueItems, [
    "issue",
    "userImpact",
    "proposedFix",
    "severity",
  ]);

  const decisionBoardItems = (
    contentProperties.decisionBoards as JsonSchemaNode
  ).items as JsonSchemaNode;
  assertNullableStringFields(decisionBoardItems, [
    "decision",
    "recommendedDirection",
    "rationale",
  ]);
  for (const emptyAllowedField of ["options", "tradeOffs"]) {
    const field = (
      decisionBoardItems.properties as Record<string, JsonSchemaNode>
    )[emptyAllowedField];
    assert.equal(field?.type, "array");
    assert.equal(
      "minItems" in (field ?? {}),
      false,
      `${emptyAllowedField} must permit an empty list outside a valid review contract`
    );
  }

  const outputProperties = AI_WORK_PACK_OUTPUT_JSON_SCHEMA.properties;
  const artifactItems = outputProperties.artifacts.items as JsonSchemaNode;
  assert.ok(
    (artifactItems.required as readonly string[]).includes("assessmentRole"),
    "every raw artifact must require assessmentRole"
  );
  const artifactProperties = artifactItems.properties as Record<
    string,
    JsonSchemaNode
  >;
  assert.deepEqual(
    artifactProperties.assessmentRole?.enum,
    [...ARTIFACT_ASSESSMENT_ROLES],
    "assessmentRole must use the complete closed enum"
  );
  const businessRuleItems = outputProperties.businessRules.items;
  assert.deepEqual(
    businessRuleItems.properties.candidateVisible.enum,
    [false],
    "AI-generated business rules must be structurally evaluator-only"
  );
  const expectedFindingItems = outputProperties.expectedFindings.items;
  assert.deepEqual(
    expectedFindingItems.properties.candidateVisible.enum,
    [false],
    "AI-generated expected findings must be structurally evaluator-only"
  );

  console.log("ai-work-pack-strict-schema tests passed");
}

function assertNullableStringFields(
  itemSchema: JsonSchemaNode,
  fieldNames: readonly string[]
) {
  const properties = itemSchema.properties as Record<string, JsonSchemaNode>;
  for (const fieldName of fieldNames) {
    assert.deepEqual(
      properties[fieldName]?.type,
      ["string", "null"],
      `${fieldName} must be structurally nullable for purpose-aware projection`
    );
  }
}

function inspectSchemaNode(node: unknown, path: string, issues: string[]) {
  if (!node || typeof node !== "object") return;
  const schema = node as JsonSchemaNode;
  if (schema.additionalProperties === true) {
    issues.push(`${path}: additionalProperties must never be true`);
  }
  if (isObjectSchema(schema)) {
    if (schema.additionalProperties !== false) {
      issues.push(`${path}: object schema must set additionalProperties=false`);
    }
    const properties = schema.properties;
    if (!properties || typeof properties !== "object" || Array.isArray(properties)) {
      issues.push(`${path}: object schema must define properties`);
    } else {
      const propertyKeys = Object.keys(properties as Record<string, unknown>).sort();
      const required = Array.isArray(schema.required)
        ? schema.required.map(String).sort()
        : [];
      assert.deepEqual(
        required,
        propertyKeys,
        `${path}: required must include every property key`
      );
      for (const [key, child] of Object.entries(
        properties as Record<string, unknown>
      )) {
        inspectSchemaNode(child, `${path}.properties.${key}`, issues);
      }
    }
  }
  if (schema.items) {
    inspectSchemaNode(schema.items, `${path}.items`, issues);
  }
  for (const combinator of ["anyOf", "oneOf", "allOf"] as const) {
    const branches = schema[combinator];
    if (Array.isArray(branches)) {
      branches.forEach((branch, index) =>
        inspectSchemaNode(branch, `${path}.${combinator}[${index}]`, issues)
      );
    }
  }
}

function isObjectSchema(schema: JsonSchemaNode) {
  if (schema.type === "object") return true;
  return Array.isArray(schema.type) && schema.type.includes("object");
}

main();
