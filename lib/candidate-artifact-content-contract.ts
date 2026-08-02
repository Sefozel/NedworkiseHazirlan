import {
  buildConcreteLogicalEvidenceChoices,
  classifyLogicalEvidenceIdentifier,
} from "./logical-evidence-identifier-contract";

/**
 * Server-authoritative structural contract for the candidate-visible artifact
 * families that carry machine-verifiable evidence.
 *
 * This module deliberately has no dependency on candidate-artifact-policy or
 * evaluator-integrity. Both layers consume this registry, so importing either
 * one here would create a policy/evidence cycle.
 */

export const CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION =
  "candidate-artifact-evidence-contract-v4" as const;

export const CANDIDATE_ARTIFACT_CONTENT_CONTRACT_ISSUE_CODES = [
  "ARTIFACT_DECLARED_SAMPLE_DATA_MISSING",
] as const;

export type CandidateArtifactContentContractIssueCode =
  (typeof CANDIDATE_ARTIFACT_CONTENT_CONTRACT_ISSUE_CODES)[number];

export const CANDIDATE_ARTIFACT_CONTRACT_ASSESSMENT_ROLES = [
  "current_state_evidence",
  "raw_failure_evidence",
  "existing_artifact_to_review",
  "source_material_to_transform",
  "supporting_context",
  "evaluator_only",
] as const;

export type CandidateArtifactContractAssessmentRole =
  (typeof CANDIDATE_ARTIFACT_CONTRACT_ASSESSMENT_ROLES)[number];

export const CANDIDATE_ARTIFACT_CONTRACT_FIELD_CLASSES = [
  "raw_evidence",
  "observed_fact",
  "neutral_context",
  "interpreted_issue",
  "inferred_impact",
  "severity_priority",
  "recommendation_solution",
  "design_decision",
  "evaluator_only",
] as const;

export type CandidateArtifactContractFieldClass =
  (typeof CANDIDATE_ARTIFACT_CONTRACT_FIELD_CLASSES)[number];

export type CandidateArtifactContentFamily =
  | "api_contract"
  | "logs"
  | "source_code"
  | "data_table"
  | "repro_observation"
  | "existing_test_case";

export type CandidateArtifactContentStage =
  | "raw_provider"
  | "compiled_candidate";

export type CandidateArtifactEvidenceSemanticType =
  | "api_contract"
  | "api_schema"
  | "observed_log_entry"
  | "current_source"
  | "observed_table_cell"
  | "observed_state_card"
  | "reproduction_observation"
  | "existing_test_verification";

export const STATE_CARD_LOGICAL_EVIDENCE_FIELD_ORDER = Object.freeze([
  "stateName",
  "platform",
  "currentBehavior",
  "issue",
  "userImpact",
  "designDecisionNeeded",
] as const);

export type CandidateArtifactRoleCompatibility =
  | "allowed"
  | "review_contract_required"
  | "forbidden";

export type CandidateArtifactStrictEmptyDefault =
  | null
  | ""
  | readonly unknown[];

export type CandidateArtifactLogicalEvidenceFieldContract = {
  /** Static logical ID. Dynamic table fields are derived from actual columns. */
  fieldId: string;
  sourcePaths: readonly string[];
  semanticType: CandidateArtifactEvidenceSemanticType;
  requiresMeaningfulCandidateValue: true;
};

export type CandidateArtifactSampleDataRequirements = {
  declarationKind: "observed_request_or_response_samples";
  canonicalRepresentation:
    | "separate_data_table_or_logs"
    | "table_rows"
    | "log_lines"
    | "unsupported";
  supportsInlineObservedSamples: boolean;
};

export type CandidateArtifactProjectionRules = {
  copyOnlyAllowedNonEmptyPaths: true;
  preserveStrictEmptyDefaultsInProviderOutput: true;
  omitEmptyDefaultsFromCandidateProjection: true;
  genericFieldsArrayCreatesLogicalEvidence: false;
  schemaPropertyNamesCreateObservedEvidence: false;
};

export type CandidateArtifactRepairRelocationRule = {
  fromPaths: readonly string[];
  toPaths: readonly string[];
  instruction: string;
};

export type CandidateArtifactContentContract = {
  family: CandidateArtifactContentFamily;
  rawArtifactType: string;
  compiledArtifactType: string;
  aliases: readonly string[];
  assessmentRoleCompatibility: Readonly<
    Record<
      CandidateArtifactContractAssessmentRole,
      CandidateArtifactRoleCompatibility
    >
  >;
  /** Canonical root paths in either strict-provider or compiled content. */
  canonicalContentPaths: readonly string[];
  /** Exact strict-provider paths which may carry meaningful content. */
  rawAllowedNonEmptyPaths: readonly string[];
  /** Exact compiled candidate-projection paths which may carry content. */
  compiledAllowedNonEmptyPaths: readonly string[];
  /** Backward-compatible union. Stage-sensitive consumers must not use this. */
  allowedNonEmptyPaths: readonly string[];
  /** Strict-schema paths which must retain their neutral empty default. */
  mustBeEmptyOrNullPaths: readonly string[];
  mustBeEmptyOrNullDefaults: Readonly<
    Record<string, CandidateArtifactStrictEmptyDefault>
  >;
  fieldPolicyView: Readonly<
    Record<string, CandidateArtifactContractFieldClass>
  >;
  logicalEvidenceFields: readonly CandidateArtifactLogicalEvidenceFieldContract[];
  evidenceSemantics: readonly CandidateArtifactEvidenceSemanticType[];
  sampleDataRequirements: CandidateArtifactSampleDataRequirements;
  projectionRules: CandidateArtifactProjectionRules;
  repairRelocationRules: readonly CandidateArtifactRepairRelocationRule[];
};

/**
 * Presence defaults for every key required by aiArtifactContentSchema v6.
 * A key being required here says nothing about whether it may be non-empty.
 */
export const AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS = Object.freeze({
  tableName: null,
  columns: Object.freeze([]),
  rows: Object.freeze([]),
  language: null,
  code: "",
  notes: Object.freeze([]),
  method: null,
  path: null,
  query: Object.freeze([]),
  requestSchema: null,
  successResponseSchema: null,
  errorResponseSchema: null,
  tables: Object.freeze([]),
  relationships: Object.freeze([]),
  component: null,
  states: Object.freeze([]),
  fields: Object.freeze([]),
  requirements: Object.freeze([]),
  testCases: Object.freeze([]),
  reproObservations: Object.freeze([]),
  existingTestCases: Object.freeze([]),
  documentSections: Object.freeze([]),
  configurationEntries: Object.freeze([]),
  logLines: Object.freeze([]),
  architectureComponents: Object.freeze([]),
  timelineEvents: Object.freeze([]),
  aiMlExamples: Object.freeze([]),
  device: null,
  screenName: null,
  context: null,
  visibleElements: Object.freeze([]),
  annotations: Object.freeze([]),
  problems: Object.freeze([]),
  accessibilityNotes: Object.freeze([]),
  microcopyNotes: Object.freeze([]),
  layoutBlocks: Object.freeze([]),
  hierarchyNotes: Object.freeze([]),
  frictionPoints: Object.freeze([]),
  proposedFocusAreas: Object.freeze([]),
  flowSteps: Object.freeze([]),
  flowEdges: Object.freeze([]),
  branchStates: Object.freeze([]),
  breakpoints: Object.freeze([]),
  platformDifferences: Object.freeze([]),
  stateCards: Object.freeze([]),
  componentAudits: Object.freeze([]),
  accessibilityIssues: Object.freeze([]),
  decisionBoards: Object.freeze([]),
} satisfies Record<string, CandidateArtifactStrictEmptyDefault>);

export const AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_PATHS = Object.freeze(
  Object.keys(AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS)
);

const CANDIDATE_ROLE_COMPATIBILITY = Object.freeze({
  current_state_evidence: "allowed",
  raw_failure_evidence: "allowed",
  existing_artifact_to_review: "review_contract_required",
  source_material_to_transform: "allowed",
  supporting_context: "allowed",
  evaluator_only: "forbidden",
} satisfies Record<
  CandidateArtifactContractAssessmentRole,
  CandidateArtifactRoleCompatibility
>);

const STRICT_PROJECTION_RULES = Object.freeze({
  copyOnlyAllowedNonEmptyPaths: true,
  preserveStrictEmptyDefaultsInProviderOutput: true,
  omitEmptyDefaultsFromCandidateProjection: true,
  genericFieldsArrayCreatesLogicalEvidence: false,
  schemaPropertyNamesCreateObservedEvidence: false,
} satisfies CandidateArtifactProjectionRules);

function rootPath(path: string) {
  return path.split(".")[0];
}

function buildMustBeEmptyDefaults(allowedNonEmptyPaths: readonly string[]) {
  const allowedRoots = new Set(allowedNonEmptyPaths.map(rootPath));
  return Object.freeze(
    Object.fromEntries(
      Object.entries(AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS).filter(
        ([path]) => !allowedRoots.has(path)
      )
    )
  ) as Readonly<Record<string, CandidateArtifactStrictEmptyDefault>>;
}

function defineContract(
  input: Omit<
    CandidateArtifactContentContract,
    | "assessmentRoleCompatibility"
    | "allowedNonEmptyPaths"
    | "mustBeEmptyOrNullPaths"
    | "mustBeEmptyOrNullDefaults"
    | "projectionRules"
  >
): CandidateArtifactContentContract {
  const mustBeEmptyOrNullDefaults = buildMustBeEmptyDefaults(
    input.rawAllowedNonEmptyPaths
  );
  return Object.freeze({
    ...input,
    allowedNonEmptyPaths: Object.freeze(
      Array.from(
        new Set([
          ...input.rawAllowedNonEmptyPaths,
          ...input.compiledAllowedNonEmptyPaths,
        ])
      )
    ),
    assessmentRoleCompatibility: CANDIDATE_ROLE_COMPATIBILITY,
    mustBeEmptyOrNullPaths: Object.freeze(
      Object.keys(mustBeEmptyOrNullDefaults)
    ),
    mustBeEmptyOrNullDefaults,
    projectionRules: STRICT_PROJECTION_RULES,
  });
}

const API_CONTRACT = defineContract({
  family: "api_contract",
  rawArtifactType: "api_contract",
  compiledArtifactType: "api",
  aliases: Object.freeze(["api_contract", "api"]),
  canonicalContentPaths: Object.freeze([
    "kind",
    "method",
    "path",
    "query",
    "requestSchema",
    "successResponseSchema",
    "errorResponseSchema",
    "request.schema",
    "successResponse.schema",
    "errorResponse.schema",
  ]),
  rawAllowedNonEmptyPaths: Object.freeze([
    "method",
    "path",
    "query",
    "query.*",
    "requestSchema",
    "successResponseSchema",
    "errorResponseSchema",
  ]),
  compiledAllowedNonEmptyPaths: Object.freeze([
    "kind",
    "method",
    "path",
    "query",
    "query.*",
    "request",
    "request.schema",
    "successResponse",
    "successResponse.schema",
    "errorResponse",
    "errorResponse.schema",
  ]),
  // Typed API declarations describe the current interface contract. They are
  // candidate-visible context, not observed request/response samples.
  fieldPolicyView: Object.freeze({
    kind: "neutral_context",
    method: "neutral_context",
    path: "neutral_context",
    query: "neutral_context",
    "query.*": "neutral_context",
    requestSchema: "neutral_context",
    successResponseSchema: "neutral_context",
    errorResponseSchema: "neutral_context",
    request: "neutral_context",
    "request.schema": "neutral_context",
    successResponse: "neutral_context",
    "successResponse.schema": "neutral_context",
    errorResponse: "neutral_context",
    "errorResponse.schema": "neutral_context",
  }),
  logicalEvidenceFields: Object.freeze([
    {
      fieldId: "method",
      sourcePaths: Object.freeze(["method"]),
      semanticType: "api_contract",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "path",
      sourcePaths: Object.freeze(["path"]),
      semanticType: "api_contract",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "query",
      sourcePaths: Object.freeze(["query"]),
      semanticType: "api_contract",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "requestSchema",
      sourcePaths: Object.freeze(["requestSchema", "request.schema"]),
      semanticType: "api_schema",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "successResponseSchema",
      sourcePaths: Object.freeze([
        "successResponseSchema",
        "successResponse.schema",
      ]),
      semanticType: "api_schema",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "errorResponseSchema",
      sourcePaths: Object.freeze([
        "errorResponseSchema",
        "errorResponse.schema",
      ]),
      semanticType: "api_schema",
      requiresMeaningfulCandidateValue: true,
    },
  ]),
  evidenceSemantics: Object.freeze(["api_contract", "api_schema"]),
  sampleDataRequirements: Object.freeze({
    declarationKind: "observed_request_or_response_samples",
    canonicalRepresentation: "separate_data_table_or_logs",
    supportsInlineObservedSamples: false,
  }),
  repairRelocationRules: Object.freeze([
    {
      fromPaths: Object.freeze(["fields", "notes", "context"]),
      toPaths: Object.freeze([
        "method",
        "path",
        "query",
        "requestSchema",
        "successResponseSchema",
        "errorResponseSchema",
      ]),
      instruction:
        "Keep contract facts in the typed API contract paths; represent observed request/response values in a separate canonical data_table or logs artifact.",
    },
  ]),
});

const LOGS_CONTRACT = defineContract({
  family: "logs",
  rawArtifactType: "logs",
  compiledArtifactType: "observability",
  aliases: Object.freeze(["logs", "observability"]),
  canonicalContentPaths: Object.freeze([
    "kind",
    "logLines",
    "logLines.*.timestamp",
    "logLines.*.level",
    "logLines.*.message",
    "logLines.*.correlationId",
  ]),
  rawAllowedNonEmptyPaths: Object.freeze([
    "logLines",
    "logLines.*.timestamp",
    "logLines.*.level",
    "logLines.*.message",
    "logLines.*.correlationId",
  ]),
  compiledAllowedNonEmptyPaths: Object.freeze([
    "kind",
    "logLines",
    "logLines.*.timestamp",
    "logLines.*.level",
    "logLines.*.message",
    "logLines.*.correlationId",
  ]),
  fieldPolicyView: Object.freeze({
    kind: "neutral_context",
    logLines: "raw_evidence",
    "logLines.*.timestamp": "raw_evidence",
    "logLines.*.level": "raw_evidence",
    "logLines.*.message": "raw_evidence",
    "logLines.*.correlationId": "raw_evidence",
  }),
  logicalEvidenceFields: Object.freeze([
    {
      fieldId: "timestamp",
      sourcePaths: Object.freeze(["logLines.*.timestamp"]),
      semanticType: "observed_log_entry",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "level",
      sourcePaths: Object.freeze(["logLines.*.level"]),
      semanticType: "observed_log_entry",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "message",
      sourcePaths: Object.freeze(["logLines.*.message"]),
      semanticType: "observed_log_entry",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "correlationId",
      sourcePaths: Object.freeze(["logLines.*.correlationId"]),
      semanticType: "observed_log_entry",
      requiresMeaningfulCandidateValue: true,
    },
  ]),
  evidenceSemantics: Object.freeze(["observed_log_entry"]),
  sampleDataRequirements: Object.freeze({
    declarationKind: "observed_request_or_response_samples",
    canonicalRepresentation: "log_lines",
    supportsInlineObservedSamples: true,
  }),
  repairRelocationRules: Object.freeze([
    {
      fromPaths: Object.freeze(["notes", "fields", "context"]),
      toPaths: Object.freeze([
        "logLines.*.timestamp",
        "logLines.*.level",
        "logLines.*.message",
        "logLines.*.correlationId",
      ]),
      instruction:
        "Relocate unique observed log facts into typed logLines records; do not convert interpretation or recommendations into log messages.",
    },
  ]),
});

const SOURCE_CODE_CONTRACT = defineContract({
  family: "source_code",
  rawArtifactType: "source_code",
  compiledArtifactType: "code",
  aliases: Object.freeze(["source_code", "code"]),
  canonicalContentPaths: Object.freeze([
    "kind",
    "fileName",
    "language",
    "code",
  ]),
  rawAllowedNonEmptyPaths: Object.freeze([
    "language",
    "code",
  ]),
  compiledAllowedNonEmptyPaths: Object.freeze([
    "kind",
    "fileName",
    "language",
    "code",
  ]),
  fieldPolicyView: Object.freeze({
    kind: "neutral_context",
    fileName: "neutral_context",
    language: "neutral_context",
    code: "raw_evidence",
  }),
  logicalEvidenceFields: Object.freeze([
    {
      fieldId: "code",
      sourcePaths: Object.freeze(["code"]),
      semanticType: "current_source",
      requiresMeaningfulCandidateValue: true,
    },
  ]),
  evidenceSemantics: Object.freeze(["current_source"]),
  sampleDataRequirements: Object.freeze({
    declarationKind: "observed_request_or_response_samples",
    canonicalRepresentation: "unsupported",
    supportsInlineObservedSamples: false,
  }),
  repairRelocationRules: Object.freeze([
    {
      fromPaths: Object.freeze([
        "notes",
        "fields",
        "context",
        "component",
        "screenName",
      ]),
      toPaths: Object.freeze(["language", "code"]),
      instruction:
        "Keep source evidence in language/code and source identity in artifact metadata; unique non-source facts require a correctly typed separate artifact.",
    },
  ]),
});

const DATA_TABLE_CONTRACT = defineContract({
  family: "data_table",
  rawArtifactType: "data_table",
  compiledArtifactType: "data",
  aliases: Object.freeze(["data_table", "data"]),
  canonicalContentPaths: Object.freeze([
    "kind",
    "tableName",
    "description",
    "columns",
    "rows",
  ]),
  rawAllowedNonEmptyPaths: Object.freeze([
    "tableName",
    "columns",
    "columns.*.id",
    "columns.*.label",
    "columns.*.description",
    "rows",
    "rows.*.cells",
    "rows.*.cells.*.columnId",
    "rows.*.cells.*.cellValue",
  ]),
  compiledAllowedNonEmptyPaths: Object.freeze([
    "kind",
    "tableName",
    "description",
    "columns",
    "columns.*.name",
    "columns.*.type",
    "columns.*.nullable",
    "columns.*.description",
    "rows",
    "rows.*.*",
  ]),
  fieldPolicyView: Object.freeze({
    kind: "neutral_context",
    tableName: "neutral_context",
    description: "neutral_context",
    columns: "raw_evidence",
    "columns.*.id": "raw_evidence",
    "columns.*.name": "raw_evidence",
    "columns.*.label": "raw_evidence",
    "columns.*.type": "raw_evidence",
    "columns.*.nullable": "raw_evidence",
    "columns.*.description": "neutral_context",
    rows: "raw_evidence",
    "rows.*": "raw_evidence",
    "rows.*.cells": "raw_evidence",
    "rows.*.cells.*.columnId": "raw_evidence",
    "rows.*.cells.*.cellValue": "raw_evidence",
  }),
  logicalEvidenceFields: Object.freeze([
    // Data-table logical IDs are the concrete columns[].id values that have
    // candidate-visible row cells. Never serialize a template marker here.
  ]),
  evidenceSemantics: Object.freeze(["observed_table_cell"]),
  sampleDataRequirements: Object.freeze({
    declarationKind: "observed_request_or_response_samples",
    canonicalRepresentation: "table_rows",
    supportsInlineObservedSamples: true,
  }),
  repairRelocationRules: Object.freeze([
    {
      fromPaths: Object.freeze(["fields", "notes", "context"]),
      toPaths: Object.freeze(["columns", "rows"]),
      instruction:
        "Define each observed field as a typed column and place its actual candidate-visible values in rows; a generic fields list is not evidence.",
    },
  ]),
});

const REPRO_OBSERVATION_CONTRACT = defineContract({
  family: "repro_observation",
  rawArtifactType: "repro_observation",
  compiledArtifactType: "repro_observation",
  aliases: Object.freeze(["repro_observation"]),
  canonicalContentPaths: Object.freeze([
    "kind",
    "reproObservations",
    "reproObservations.*.observationId",
    "reproObservations.*.input",
    "reproObservations.*.steps",
    "reproObservations.*.observedBehavior",
    "reproObservations.*.environment",
    "reproObservations.*.expectedBehavior",
    "reproObservations.*.sourceRef",
    "reproObservations.*.notes",
  ]),
  rawAllowedNonEmptyPaths: Object.freeze([
    "reproObservations",
    "reproObservations.*.observationId",
    "reproObservations.*.input",
    "reproObservations.*.steps",
    "reproObservations.*.observedBehavior",
    "reproObservations.*.environment",
    "reproObservations.*.expectedBehavior",
    "reproObservations.*.sourceRef",
    "reproObservations.*.notes",
  ]),
  compiledAllowedNonEmptyPaths: Object.freeze([
    "kind",
    "reproObservations",
    "reproObservations.*.observationId",
    "reproObservations.*.input",
    "reproObservations.*.steps",
    "reproObservations.*.observedBehavior",
    "reproObservations.*.environment",
    "reproObservations.*.expectedBehavior",
    "reproObservations.*.sourceRef",
    "reproObservations.*.notes",
  ]),
  fieldPolicyView: Object.freeze({
    kind: "neutral_context",
    reproObservations: "raw_evidence",
    "reproObservations.*.observationId": "neutral_context",
    "reproObservations.*.input": "raw_evidence",
    "reproObservations.*.steps": "raw_evidence",
    "reproObservations.*.observedBehavior": "observed_fact",
    "reproObservations.*.environment": "neutral_context",
    "reproObservations.*.expectedBehavior": "neutral_context",
    "reproObservations.*.sourceRef": "neutral_context",
    "reproObservations.*.notes": "neutral_context",
  }),
  logicalEvidenceFields: Object.freeze([
    {
      fieldId: "observationId",
      sourcePaths: Object.freeze(["reproObservations.*.observationId"]),
      semanticType: "reproduction_observation",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "input",
      sourcePaths: Object.freeze(["reproObservations.*.input"]),
      semanticType: "reproduction_observation",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "steps",
      sourcePaths: Object.freeze(["reproObservations.*.steps"]),
      semanticType: "reproduction_observation",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "observedBehavior",
      sourcePaths: Object.freeze(["reproObservations.*.observedBehavior"]),
      semanticType: "reproduction_observation",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "environment",
      sourcePaths: Object.freeze(["reproObservations.*.environment"]),
      semanticType: "reproduction_observation",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "expectedBehavior",
      sourcePaths: Object.freeze(["reproObservations.*.expectedBehavior"]),
      semanticType: "reproduction_observation",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "sourceRef",
      sourcePaths: Object.freeze(["reproObservations.*.sourceRef"]),
      semanticType: "reproduction_observation",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "notes",
      sourcePaths: Object.freeze(["reproObservations.*.notes"]),
      semanticType: "reproduction_observation",
      requiresMeaningfulCandidateValue: true,
    },
  ]),
  evidenceSemantics: Object.freeze(["reproduction_observation"]),
  sampleDataRequirements: Object.freeze({
    declarationKind: "observed_request_or_response_samples",
    canonicalRepresentation: "unsupported",
    supportsInlineObservedSamples: false,
  }),
  repairRelocationRules: Object.freeze([
    {
      fromPaths: Object.freeze(["fields", "context", "testCases"]),
      toPaths: Object.freeze([
        "reproObservations.*.input",
        "reproObservations.*.steps",
        "reproObservations.*.observedBehavior",
        "reproObservations.*.environment",
        "reproObservations.*.expectedBehavior",
        "reproObservations.*.notes",
      ]),
      instruction:
        "Relocate only factual reproduction material into the typed observation record; assertions, verdicts and answer-key content are not valid repro observations.",
    },
  ]),
});

const EXISTING_TEST_CASE_CONTRACT = defineContract({
  family: "existing_test_case",
  rawArtifactType: "existing_test_case",
  compiledArtifactType: "existing_test_case",
  aliases: Object.freeze(["existing_test_case"]),
  canonicalContentPaths: Object.freeze([
    "kind",
    "existingTestCases",
    "existingTestCases.*.testId",
    "existingTestCases.*.name",
    "existingTestCases.*.input",
    "existingTestCases.*.expected",
    "existingTestCases.*.actual",
    "existingTestCases.*.assertion",
    "existingTestCases.*.status",
    "existingTestCases.*.sourceRef",
    "existingTestCases.*.evaluatorNotes",
  ]),
  rawAllowedNonEmptyPaths: Object.freeze([
    "existingTestCases",
    "existingTestCases.*.testId",
    "existingTestCases.*.name",
    "existingTestCases.*.input",
    "existingTestCases.*.expected",
    "existingTestCases.*.actual",
    "existingTestCases.*.assertion",
    "existingTestCases.*.status",
    "existingTestCases.*.sourceRef",
    "existingTestCases.*.evaluatorNotes",
  ]),
  compiledAllowedNonEmptyPaths: Object.freeze([
    "kind",
    "existingTestCases",
    "existingTestCases.*.testId",
    "existingTestCases.*.name",
    "existingTestCases.*.input",
    "existingTestCases.*.expected",
    "existingTestCases.*.actual",
    "existingTestCases.*.assertion",
    "existingTestCases.*.status",
    "existingTestCases.*.sourceRef",
    "existingTestCases.*.evaluatorNotes",
  ]),
  fieldPolicyView: Object.freeze({
    kind: "evaluator_only",
    existingTestCases: "evaluator_only",
    "existingTestCases.*.testId": "evaluator_only",
    "existingTestCases.*.name": "evaluator_only",
    "existingTestCases.*.input": "evaluator_only",
    "existingTestCases.*.expected": "evaluator_only",
    "existingTestCases.*.actual": "evaluator_only",
    "existingTestCases.*.assertion": "evaluator_only",
    "existingTestCases.*.status": "evaluator_only",
    "existingTestCases.*.sourceRef": "evaluator_only",
    "existingTestCases.*.evaluatorNotes": "evaluator_only",
  }),
  logicalEvidenceFields: Object.freeze([
    {
      fieldId: "testId",
      sourcePaths: Object.freeze(["existingTestCases.*.testId"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "name",
      sourcePaths: Object.freeze(["existingTestCases.*.name"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "input",
      sourcePaths: Object.freeze(["existingTestCases.*.input"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "expected",
      sourcePaths: Object.freeze(["existingTestCases.*.expected"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "actual",
      sourcePaths: Object.freeze(["existingTestCases.*.actual"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "assertion",
      sourcePaths: Object.freeze(["existingTestCases.*.assertion"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "status",
      sourcePaths: Object.freeze(["existingTestCases.*.status"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "sourceRef",
      sourcePaths: Object.freeze(["existingTestCases.*.sourceRef"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
    {
      fieldId: "evaluatorNotes",
      sourcePaths: Object.freeze(["existingTestCases.*.evaluatorNotes"]),
      semanticType: "existing_test_verification",
      requiresMeaningfulCandidateValue: true,
    },
  ]),
  evidenceSemantics: Object.freeze(["existing_test_verification"]),
  sampleDataRequirements: Object.freeze({
    declarationKind: "observed_request_or_response_samples",
    canonicalRepresentation: "unsupported",
    supportsInlineObservedSamples: false,
  }),
  repairRelocationRules: Object.freeze([]),
});

export type CandidateArtifactContentContractRegistry = Readonly<
  Record<CandidateArtifactContentFamily, CandidateArtifactContentContract>
>;

export const CANDIDATE_ARTIFACT_CONTENT_CONTRACT_REGISTRY = Object.freeze({
  api_contract: API_CONTRACT,
  logs: LOGS_CONTRACT,
  source_code: SOURCE_CODE_CONTRACT,
  data_table: DATA_TABLE_CONTRACT,
  repro_observation: REPRO_OBSERVATION_CONTRACT,
  existing_test_case: EXISTING_TEST_CASE_CONTRACT,
}) satisfies CandidateArtifactContentContractRegistry;

/** Conceptual-name export for consumers that prefer the architecture name. */
export const CandidateArtifactContentContractRegistry =
  CANDIDATE_ARTIFACT_CONTENT_CONTRACT_REGISTRY;

const CONTRACT_BY_ALIAS: ReadonlyMap<string, CandidateArtifactContentContract> =
  new Map(
    Object.values(CANDIDATE_ARTIFACT_CONTENT_CONTRACT_REGISTRY).flatMap(
      (contract) =>
        contract.aliases.map((alias) => [alias, contract] as const)
    )
  );

function foldTurkish(value: string) {
  return value
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
}

export function normalizeCandidateArtifactContractText(value: string) {
  return foldTurkish(value.normalize("NFKC").toLocaleLowerCase("tr-TR"))
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizeCandidateArtifactContractType(value: string) {
  return normalizeCandidateArtifactContractText(value).replace(/ /g, "_");
}

export function resolveCandidateArtifactContentContract(
  artifactType: string
): CandidateArtifactContentContract | null {
  return (
    CONTRACT_BY_ALIAS.get(normalizeCandidateArtifactContractType(artifactType)) ??
    null
  );
}

export function resolveCandidateArtifactContentStage(
  artifactType: string
): CandidateArtifactContentStage | null {
  const normalizedType = normalizeCandidateArtifactContractType(artifactType);
  const contract = resolveCandidateArtifactContentContract(normalizedType);
  if (!contract) return null;
  return normalizedType === contract.compiledArtifactType
    ? "compiled_candidate"
    : "raw_provider";
}

export function getCandidateArtifactAllowedNonEmptyPaths(
  artifactType: string
): readonly string[] | null {
  const contract = resolveCandidateArtifactContentContract(artifactType);
  const stage = resolveCandidateArtifactContentStage(artifactType);
  if (!contract || !stage) return null;
  return stage === "compiled_candidate"
    ? contract.compiledAllowedNonEmptyPaths
    : contract.rawAllowedNonEmptyPaths;
}

export function getCandidateArtifactFieldPolicyView(artifactType: string) {
  return resolveCandidateArtifactContentContract(artifactType)?.fieldPolicyView ??
    null;
}

export function getCandidateArtifactMustBeEmptyDefaults(artifactType: string) {
  return (
    resolveCandidateArtifactContentContract(artifactType)
      ?.mustBeEmptyOrNullDefaults ?? null
  );
}

export function isCandidateArtifactAssessmentRoleCompatible(input: {
  artifactType: string;
  assessmentRole: CandidateArtifactContractAssessmentRole;
}) {
  return (
    resolveCandidateArtifactContentContract(input.artifactType)
      ?.assessmentRoleCompatibility[input.assessmentRole] ?? "forbidden"
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isMeaningfulCandidateArtifactContractValue(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number" || typeof value === "boolean") return true;
  if (Array.isArray(value)) {
    return value.some(isMeaningfulCandidateArtifactContractValue);
  }
  if (isPlainObject(value)) {
    return Object.values(value).some(isMeaningfulCandidateArtifactContractValue);
  }
  return false;
}

function valueAtPath(value: unknown, path: string): unknown {
  let current = value;
  for (const part of path.split(".")) {
    if (!isPlainObject(current)) return undefined;
    current = current[part];
  }
  return current;
}

function addLogicalField(
  output: Map<string, CandidateArtifactResolvedLogicalEvidenceField>,
  field: CandidateArtifactResolvedLogicalEvidenceField
) {
  if (classifyLogicalEvidenceIdentifier(field.fieldId).kind !== "concrete_candidate") {
    return;
  }
  if (!output.has(field.fieldId)) output.set(field.fieldId, field);
}

export type CandidateArtifactResolvedLogicalEvidenceField = {
  fieldId: string;
  semanticType: CandidateArtifactEvidenceSemanticType;
  sourcePaths: readonly string[];
};

export type CandidateArtifactLogicalEvidenceIndex = {
  artifactType: string;
  family: CandidateArtifactContentFamily | null;
  fields: readonly CandidateArtifactResolvedLogicalEvidenceField[];
  fieldIds: ReadonlySet<string>;
  /** Property names found only inside API schema strings; never evidence IDs. */
  schemaOnlyPropertyNames: ReadonlySet<string>;
};

function schemaStringsForApi(content: Record<string, unknown>) {
  return [
    valueAtPath(content, "requestSchema"),
    valueAtPath(content, "successResponseSchema"),
    valueAtPath(content, "errorResponseSchema"),
    valueAtPath(content, "request.schema"),
    valueAtPath(content, "successResponse.schema"),
    valueAtPath(content, "errorResponse.schema"),
  ].filter((value): value is string => typeof value === "string" && value.trim().length > 0);
}

const SCHEMA_NON_PROPERTY_TOKENS = new Set([
  "array",
  "boolean",
  "date",
  "integer",
  "null",
  "number",
  "object",
  "record",
  "schema",
  "string",
  "undefined",
]);

export function extractApiSchemaPropertyNames(schema: string) {
  const properties = new Set<string>();
  const propertyPattern = /["']?([A-Za-z_][A-Za-z0-9_-]*)["']?\s*:/g;
  for (const match of schema.matchAll(propertyPattern)) {
    const propertyName = match[1];
    if (SCHEMA_NON_PROPERTY_TOKENS.has(propertyName.toLowerCase())) continue;
    properties.add(propertyName);
  }
  return properties;
}

function columnId(column: unknown) {
  if (typeof column === "string") return column.trim() || null;
  if (!isPlainObject(column)) return null;
  for (const key of ["id", "name"] as const) {
    if (typeof column[key] === "string" && column[key].trim()) {
      return column[key].trim();
    }
  }
  return null;
}

function rowHasMeaningfulColumnValue(row: unknown, expectedColumnId: string) {
  if (!isPlainObject(row)) return false;
  if (Array.isArray(row.cells)) {
    return row.cells.some(
      (cell) =>
        isPlainObject(cell) &&
        cell.columnId === expectedColumnId &&
        isMeaningfulCandidateArtifactContractValue(cell.cellValue)
    );
  }
  return (
    Object.prototype.hasOwnProperty.call(row, expectedColumnId) &&
    isMeaningfulCandidateArtifactContractValue(row[expectedColumnId])
  );
}

export function buildCandidateArtifactLogicalEvidenceIndex(input: {
  artifactType: string;
  content: unknown;
}): CandidateArtifactLogicalEvidenceIndex {
  const contract = resolveCandidateArtifactContentContract(input.artifactType);
  const fields = new Map<string, CandidateArtifactResolvedLogicalEvidenceField>();
  const schemaOnlyPropertyNames = new Set<string>();
  const content = isPlainObject(input.content) ? input.content : {};

  if (contract?.family === "api_contract") {
    for (const fieldContract of contract.logicalEvidenceFields) {
      const presentPaths = fieldContract.sourcePaths.filter((path) =>
        isMeaningfulCandidateArtifactContractValue(valueAtPath(content, path))
      );
      if (presentPaths.length === 0) continue;
      addLogicalField(fields, {
        fieldId: fieldContract.fieldId,
        semanticType: fieldContract.semanticType,
        sourcePaths: presentPaths,
      });
    }
    for (const schema of schemaStringsForApi(content)) {
      for (const propertyName of extractApiSchemaPropertyNames(schema)) {
        schemaOnlyPropertyNames.add(propertyName);
      }
    }
  } else if (contract?.family === "logs") {
    const logLines = Array.isArray(content.logLines) ? content.logLines : [];
    for (const fieldContract of contract.logicalEvidenceFields) {
      const leafPath = fieldContract.sourcePaths[0].split(".").at(-1);
      if (!leafPath) continue;
      if (
        logLines.some(
          (line) =>
            isPlainObject(line) &&
            isMeaningfulCandidateArtifactContractValue(line[leafPath])
        )
      ) {
        addLogicalField(fields, {
          fieldId: fieldContract.fieldId,
          semanticType: fieldContract.semanticType,
          sourcePaths: fieldContract.sourcePaths,
        });
      }
    }
  } else if (contract?.family === "source_code") {
    if (typeof content.code === "string" && content.code.trim()) {
      addLogicalField(fields, {
        fieldId: "code",
        semanticType: "current_source",
        sourcePaths: Object.freeze(["code"]),
      });
    }
  } else if (contract?.family === "data_table") {
    const columns = Array.isArray(content.columns) ? content.columns : [];
    const rows = Array.isArray(content.rows) ? content.rows : [];
    for (const candidateColumn of columns) {
      const id = columnId(candidateColumn);
      if (!id || !rows.some((row) => rowHasMeaningfulColumnValue(row, id))) {
        continue;
      }
      addLogicalField(fields, {
        fieldId: id,
        semanticType: "observed_table_cell",
        sourcePaths: Object.freeze(["columns", "rows"]),
      });
    }
  } else if (
    contract?.family === "repro_observation" ||
    contract?.family === "existing_test_case"
  ) {
    for (const fieldContract of contract.logicalEvidenceFields) {
      const [arrayName, , leafName] = fieldContract.sourcePaths[0].split(".");
      const records = Array.isArray(content[arrayName])
        ? content[arrayName]
        : [];
      if (
        leafName &&
        records.some(
          (record) =>
            isPlainObject(record) &&
            isMeaningfulCandidateArtifactContractValue(record[leafName])
        )
      ) {
        addLogicalField(fields, {
          fieldId: fieldContract.fieldId,
          semanticType: fieldContract.semanticType,
          sourcePaths: fieldContract.sourcePaths,
        });
      }
    }
  } else if (
    normalizeCandidateArtifactContractText(input.artifactType).replace(
      / /g,
      "_"
    ) === "state_cards"
  ) {
    const cards = Array.isArray(content.stateCards)
      ? content.stateCards
      : Array.isArray(content.cards)
        ? content.cards
        : [];
    for (const fieldId of STATE_CARD_LOGICAL_EVIDENCE_FIELD_ORDER) {
      if (
        cards.some(
          (card) =>
            isPlainObject(card) &&
            isMeaningfulCandidateArtifactContractValue(card[fieldId])
        )
      ) {
        addLogicalField(fields, {
          fieldId,
          semanticType: "observed_state_card",
          sourcePaths: Object.freeze([
            Array.isArray(content.stateCards)
              ? `stateCards.*.${fieldId}`
              : `cards.*.${fieldId}`,
          ]),
        });
      }
    }
  }

  return {
    artifactType: input.artifactType,
    family: contract?.family ?? null,
    fields: Object.freeze(Array.from(fields.values())),
    fieldIds: new Set(fields.keys()),
    schemaOnlyPropertyNames,
  };
}

export function buildCandidateArtifactConcreteLogicalEvidenceChoices(input: {
  artifactId: string;
  artifactType: string;
  content: unknown;
}) {
  const index = buildCandidateArtifactLogicalEvidenceIndex(input);
  return buildConcreteLogicalEvidenceChoices({
    artifactId: input.artifactId,
    artifactType: input.artifactType,
    projectedFields: index.fields,
  });
}

export type CandidateArtifactLogicalEvidenceResolution =
  | {
      ok: true;
      field: CandidateArtifactResolvedLogicalEvidenceField;
    }
  | {
      ok: false;
      reason: "semantic_type_mismatch";
      semanticType: "api_schema_property_name_not_observed";
      fieldId: string;
    }
  | {
      ok: false;
      reason: "field_not_found";
      fieldId: string;
    };

export function resolveCandidateArtifactLogicalEvidenceRef(input: {
  artifactType: string;
  content: unknown;
  fieldId: string;
}): CandidateArtifactLogicalEvidenceResolution {
  const fieldId = input.fieldId.trim();
  const index = buildCandidateArtifactLogicalEvidenceIndex(input);
  const field = index.fields.find((candidate) => candidate.fieldId === fieldId);
  if (field) return { ok: true, field };

  const normalizedFieldId = normalizeCandidateArtifactContractText(fieldId);
  const schemaOnly = Array.from(index.schemaOnlyPropertyNames).some(
    (candidate) =>
      normalizeCandidateArtifactContractText(candidate) === normalizedFieldId
  );
  if (schemaOnly) {
    return {
      ok: false,
      reason: "semantic_type_mismatch",
      semanticType: "api_schema_property_name_not_observed",
      fieldId,
    };
  }
  return { ok: false, reason: "field_not_found", fieldId };
}

const OBSERVED_RESPONSE_SAMPLE_PATTERNS = [
  /\b(?:api |http |rest )?(?:request|response) (?:sample|samples|example|examples)\b/u,
  /\b(?:sample|samples|example|examples) (?:api |http |rest )?(?:request|response|payload|record|records)\b/u,
  /\b(?:api |http |rest )?(?:istek|yanit|cevap) ornek(?:i|leri)?\b/u,
  /\bornek (?:api |http |rest )?(?:istek|yanit|cevap|kayit|kayitlari)\b/u,
] as const;

export function declaresObservedResponseSample(input: {
  subtype?: string | null;
  title?: string | null;
  candidateDescription?: string | null;
  description?: string | null;
}) {
  const declarationSurface = [
    input.subtype,
    input.title,
    input.candidateDescription,
    input.description,
  ]
    .filter((value): value is string => typeof value === "string")
    .map(normalizeCandidateArtifactContractText)
    .join(" ");
  return OBSERVED_RESPONSE_SAMPLE_PATTERNS.some((pattern) =>
    pattern.test(declarationSurface)
  );
}

function hasCanonicalObservedSampleData(input: {
  artifactType: string;
  content: unknown;
}) {
  const contract = resolveCandidateArtifactContentContract(input.artifactType);
  if (!contract?.sampleDataRequirements.supportsInlineObservedSamples) {
    return false;
  }
  const index = buildCandidateArtifactLogicalEvidenceIndex(input);
  if (contract.family === "data_table") return index.fieldIds.size > 0;
  if (contract.family === "logs") return index.fieldIds.has("message");
  return false;
}

export type CandidateArtifactContentContractIssue = {
  code: CandidateArtifactContentContractIssueCode;
  artifactId: string;
  artifactType: string;
  issueClass: "sample_data_semantics";
  safeMessage: string;
};

export function validateDeclaredCandidateArtifactSampleData(input: {
  id: string;
  type: string;
  subtype?: string | null;
  title?: string | null;
  candidateDescription?: string | null;
  description?: string | null;
  content: unknown;
}): CandidateArtifactContentContractIssue[] {
  if (!declaresObservedResponseSample(input)) return [];
  if (hasCanonicalObservedSampleData({
    artifactType: input.type,
    content: input.content,
  })) {
    return [];
  }
  return [
    {
      code: "ARTIFACT_DECLARED_SAMPLE_DATA_MISSING",
      artifactId: input.id,
      artifactType: input.type,
      issueClass: "sample_data_semantics",
      safeMessage:
        "Artifact presentation declares observed request/response samples, but the artifact has no canonical candidate-visible sample records.",
    },
  ];
}

function cloneContractValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneContractValue);
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, cloneContractValue(entry)])
    );
  }
  return value;
}

function flattenScalarValues(value: unknown, output: unknown[] = []) {
  if (Array.isArray(value)) {
    value.forEach((entry) => flattenScalarValues(entry, output));
  } else if (isPlainObject(value)) {
    Object.values(value).forEach((entry) => flattenScalarValues(entry, output));
  } else if (value != null) {
    output.push(value);
  }
  return output;
}

function scalarIdentity(value: unknown) {
  if (typeof value === "string") {
    return normalizeCandidateArtifactContractText(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

const UNSAFE_GENERIC_FILLER_PATTERNS = [
  /\b(?:answer key|beklenen bulgu|cevap anahtari|evaluator|expected finding|scoring guidance|strong signal|weak signal)\b/u,
  /\b(?:root cause|kok neden|solution|cozum|recommendation|recommended|oneri|proposed fix|fix|duzeltme)\b/u,
  /\b(?:severity|priority|impact|kritiklik|oncelik|etki)\b/u,
] as const;

function hasUnsafeGenericFillerSemantics(value: unknown) {
  return flattenScalarValues(value).some((entry) => {
    if (typeof entry !== "string") return false;
    const normalized = normalizeCandidateArtifactContractText(entry);
    return UNSAFE_GENERIC_FILLER_PATTERNS.some((pattern) => pattern.test(normalized));
  });
}

function canonicalIdentitySet(input: {
  contract: CandidateArtifactContentContract;
  content: Record<string, unknown>;
  metadataValues: readonly unknown[];
}) {
  const identities = new Set<string>();
  const add = (value: unknown) => {
    for (const scalar of flattenScalarValues(value)) {
      const identity = scalarIdentity(scalar);
      if (identity) identities.add(identity);
    }
  };

  input.metadataValues.forEach(add);
  for (const path of input.contract.canonicalContentPaths) {
    if (path.includes("*")) continue;
    add(valueAtPath(input.content, path));
  }
  for (const logicalField of buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: input.contract.rawArtifactType,
    content: input.content,
  }).fields) {
    identities.add(normalizeCandidateArtifactContractText(logicalField.fieldId));
  }
  if (input.contract.family === "api_contract") {
    for (const schema of schemaStringsForApi(input.content)) {
      for (const propertyName of extractApiSchemaPropertyNames(schema)) {
        identities.add(normalizeCandidateArtifactContractText(propertyName));
      }
    }
  }
  if (input.contract.family === "data_table") {
    for (const column of Array.isArray(input.content.columns)
      ? input.content.columns
      : []) {
      const id = columnId(column);
      if (id) identities.add(normalizeCandidateArtifactContractText(id));
    }
  }
  return identities;
}

function isStructurallyRedundantFiller(
  value: unknown,
  canonicalIdentities: ReadonlySet<string>
) {
  const values = flattenScalarValues(value)
    .map(scalarIdentity)
    .filter(Boolean);
  return (
    values.length > 0 &&
    values.every((identity) => canonicalIdentities.has(identity))
  );
}

function fillerPathHasDependentReference(input: {
  path: string;
  value: unknown;
  referencedContentPaths: readonly string[];
  referencedLogicalFieldIds: readonly string[];
}) {
  if (
    input.referencedContentPaths.some(
      (candidate) =>
        candidate === input.path ||
        candidate.startsWith(`${input.path}.`) ||
        input.path.startsWith(`${candidate}.`)
    )
  ) {
    return true;
  }
  const normalizedPath = normalizeCandidateArtifactContractText(input.path);
  const fillerIdentities = new Set(
    flattenScalarValues(input.value).map(scalarIdentity).filter(Boolean)
  );
  return input.referencedLogicalFieldIds.some((fieldId) => {
    const identity = normalizeCandidateArtifactContractText(fieldId);
    return identity === normalizedPath || fillerIdentities.has(identity);
  });
}

export type CandidateArtifactSchemaFillerCanonicalization = {
  canonicalContent: unknown;
  canonicalizedFillerPaths: string[];
  relocationRequiredPaths: string[];
  unsafeRejectedPaths: string[];
};

/**
 * Clears only exact structural duplication. Unique facts, referenced values and
 * answer/evaluator-like text are never deleted or moved by this helper.
 */
export function canonicalizeCandidateArtifactSchemaFillers(input: {
  artifactType: string;
  assessmentRole?: CandidateArtifactContractAssessmentRole | null;
  content: unknown;
  title?: string | null;
  subtype?: string | null;
  candidateDescription?: string | null;
  description?: string | null;
  referencedContentPaths?: readonly string[];
  referencedLogicalFieldIds?: readonly string[];
}): CandidateArtifactSchemaFillerCanonicalization {
  const contract = resolveCandidateArtifactContentContract(input.artifactType);
  const cloned = cloneContractValue(input.content);
  if (!contract || !isPlainObject(input.content) || !isPlainObject(cloned)) {
    return {
      canonicalContent: cloned,
      canonicalizedFillerPaths: [],
      relocationRequiredPaths: [],
      unsafeRejectedPaths: [],
    };
  }
  const content = input.content;
  if (
    input.assessmentRole &&
    contract.assessmentRoleCompatibility[input.assessmentRole] === "forbidden"
  ) {
    return {
      canonicalContent: cloned,
      canonicalizedFillerPaths: [],
      relocationRequiredPaths: [],
      unsafeRejectedPaths: contract.mustBeEmptyOrNullPaths.filter((path) =>
        isMeaningfulCandidateArtifactContractValue(content[path])
      ),
    };
  }

  const canonicalizedFillerPaths: string[] = [];
  const relocationRequiredPaths: string[] = [];
  const unsafeRejectedPaths: string[] = [];
  const canonicalIdentities = canonicalIdentitySet({
    contract,
    content,
    metadataValues: [
      input.title,
      input.subtype,
      input.candidateDescription,
      input.description,
    ],
  });

  for (const path of contract.mustBeEmptyOrNullPaths) {
    const value = content[path];
    if (!isMeaningfulCandidateArtifactContractValue(value)) continue;
    if (hasUnsafeGenericFillerSemantics(value)) {
      unsafeRejectedPaths.push(path);
      continue;
    }
    if (
      fillerPathHasDependentReference({
        path,
        value,
        referencedContentPaths: input.referencedContentPaths ?? [],
        referencedLogicalFieldIds: input.referencedLogicalFieldIds ?? [],
      })
    ) {
      relocationRequiredPaths.push(path);
      continue;
    }
    if (isStructurallyRedundantFiller(value, canonicalIdentities)) {
      cloned[path] = cloneContractValue(
        contract.mustBeEmptyOrNullDefaults[path]
      );
      canonicalizedFillerPaths.push(path);
      continue;
    }
    relocationRequiredPaths.push(path);
  }

  return {
    canonicalContent: cloned,
    canonicalizedFillerPaths,
    relocationRequiredPaths,
    unsafeRejectedPaths,
  };
}

export type CandidateArtifactRepairEvidenceReference = {
  questionId?: string;
  criterionId?: string;
  fieldId: string;
};

export type CandidateArtifactRepairContractView = {
  contractVersion: typeof CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION;
  artifactId: string;
  artifactType: string;
  assessmentRole: CandidateArtifactContractAssessmentRole | null;
  canonicalNonEmptyPaths: readonly string[];
  mustBeEmptyOrNullPaths: readonly string[];
  mustBeEmptyOrNullDefaults: Readonly<
    Record<string, CandidateArtifactStrictEmptyDefault>
  >;
  currentlyRejectedPaths: string[];
  candidateProjectedLogicalFieldIds: string[];
  evidenceReferences: readonly CandidateArtifactRepairEvidenceReference[];
  invalidEvidenceReferences: Array<
    CandidateArtifactRepairEvidenceReference & {
      reason: "field_not_found" | "semantic_type_mismatch";
    }
  >;
  relocationRequiredPaths: string[];
  unsafeRejectedPaths: string[];
  relocationRules: readonly CandidateArtifactRepairRelocationRule[];
  invariants: readonly string[];
};

export function buildCandidateArtifactRepairContractView(input: {
  artifactId: string;
  artifactType: string;
  assessmentRole?: CandidateArtifactContractAssessmentRole | null;
  content: unknown;
  title?: string | null;
  subtype?: string | null;
  candidateDescription?: string | null;
  description?: string | null;
  evidenceReferences?: readonly CandidateArtifactRepairEvidenceReference[];
}): CandidateArtifactRepairContractView | null {
  const contract = resolveCandidateArtifactContentContract(input.artifactType);
  if (!contract) return null;
  const evidenceReferences = input.evidenceReferences ?? [];
  const canonicalization = canonicalizeCandidateArtifactSchemaFillers({
    artifactType: input.artifactType,
    assessmentRole: input.assessmentRole,
    content: input.content,
    title: input.title,
    subtype: input.subtype,
    candidateDescription: input.candidateDescription,
    description: input.description,
    referencedLogicalFieldIds: evidenceReferences.map((ref) => ref.fieldId),
  });
  const logicalIndex = buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: input.artifactType,
    content: input.content,
  });
  const invalidEvidenceReferences = evidenceReferences.flatMap((reference) => {
    const resolution = resolveCandidateArtifactLogicalEvidenceRef({
      artifactType: input.artifactType,
      content: input.content,
      fieldId: reference.fieldId,
    });
    if (resolution.ok) return [];
    return [
      {
        ...reference,
        reason: resolution.reason,
      },
    ];
  });
  const currentlyRejectedPaths = contract.mustBeEmptyOrNullPaths.filter(
    (path) =>
      isPlainObject(input.content) &&
      isMeaningfulCandidateArtifactContractValue(input.content[path])
  );

  return {
    contractVersion: CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    artifactId: input.artifactId,
    artifactType: input.artifactType,
    assessmentRole: input.assessmentRole ?? null,
    canonicalNonEmptyPaths:
      getCandidateArtifactAllowedNonEmptyPaths(input.artifactType) ?? [],
    mustBeEmptyOrNullPaths: contract.mustBeEmptyOrNullPaths,
    mustBeEmptyOrNullDefaults: contract.mustBeEmptyOrNullDefaults,
    currentlyRejectedPaths,
    candidateProjectedLogicalFieldIds: Array.from(logicalIndex.fieldIds),
    evidenceReferences,
    invalidEvidenceReferences,
    relocationRequiredPaths: canonicalization.relocationRequiredPaths,
    unsafeRejectedPaths: canonicalization.unsafeRejectedPaths,
    relocationRules: contract.repairRelocationRules,
    invariants: Object.freeze([
      "Do not satisfy evidence by adding a name to content.fields.",
      "Do not treat a schema property name as an observed runtime value.",
      "Rebind to real projected evidence or represent observed data in a canonical typed artifact and update all references consistently.",
      "Keep disallowed generic filler fields at their exact empty/null defaults.",
    ]),
  };
}

export function buildCandidateArtifactPromptContractView(artifactType: string) {
  const contract = resolveCandidateArtifactContentContract(artifactType);
  if (!contract) return null;
  return {
    contractVersion: CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
    artifactTypes: Object.freeze([contract.rawArtifactType]),
    canonicalNonEmptyPaths: contract.rawAllowedNonEmptyPaths,
    mustBeEmptyOrNullDefaults: contract.mustBeEmptyOrNullDefaults,
    logicalEvidenceFields: contract.logicalEvidenceFields.map(
      ({ fieldId, semanticType }) => ({ fieldId, semanticType })
    ),
    dynamicLogicalEvidenceRule:
      contract.family === "data_table"
        ? "Each logical evidence field ID is an actual columns[].id value with at least one candidate-visible row cell. List every required concrete column ID separately; no marker or template ID is valid."
        : null,
    sampleDataRequirements: contract.sampleDataRequirements,
    invariants: Object.freeze([
      "Strict-schema presence does not authorize a non-empty value.",
      "content.fields never creates logical evidence.",
      "API schema property names are contract shape, not observed runtime values.",
    ]),
  };
}
