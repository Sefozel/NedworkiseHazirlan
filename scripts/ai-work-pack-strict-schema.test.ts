import assert from "node:assert/strict";
import {
  AI_ARTIFACT_CONTENT_JSON_SCHEMA,
  AI_WORK_PACK_OUTPUT_JSON_SCHEMA,
} from "../lib/scenario-work-pack-ai";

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

  console.log("ai-work-pack-strict-schema tests passed");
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
