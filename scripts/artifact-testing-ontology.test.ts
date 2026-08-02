import assert from "node:assert/strict";
import {
  candidateArtifactDownloadDescriptor,
  candidateArtifactInlineText,
  isCandidateArtifactDownloadFirst,
  resolveCandidateArtifactPresentationContract,
} from "../lib/candidate-artifact-download";
import {
  buildCandidateSafeArtifact,
  projectCandidateArtifactContent,
  type ArtifactPolicyArtifact,
} from "../lib/candidate-artifact-policy";
import type { CandidateArtifactDto } from "../lib/candidate-scenario-package.types";
import {
  buildCandidateEvidenceIndex,
  buildEvaluatorArtifactEvidenceIndex,
} from "../lib/evaluator-integrity";
import {
  canonicalizeWorkPackLogicalEvidence,
} from "../lib/work-pack-logical-evidence-canonicalizer";
import {
  resolveAiWorkPackArtifactRepairCapability,
} from "../lib/artifact-contract-repair-policy";
import {
  ARTIFACT_CONTRACT_REGISTRY_VERSION,
  getArtifactContract,
  listArtifactContracts,
  resolveExactArtifactContractAlias,
} from "../lib/artifact-contract-registry";
import { ARTIFACT_TYPES } from "../lib/artifact-contract-types";
import {
  AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS,
  CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
  buildCandidateArtifactLogicalEvidenceIndex,
} from "../lib/candidate-artifact-content-contract";
import {
  AI_ARTIFACT_CONTENT_JSON_SCHEMA,
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  AI_WORK_PACK_OUTPUT_JSON_SCHEMA,
  AI_WORK_PACK_VALIDATOR_VERSION,
  aiArtifactSchema,
  artifactTypeSchema,
  buildAiWorkPackPrompt,
  compileAiWorkPackOutput,
  resolveScenarioWorkPackContractVersions,
  resolveWorkPackGenerationExecutionIdentity,
} from "../lib/scenario-work-pack-ai";
import {
  ARTIFACT_PLANNER_VERSION,
  SCENARIO_WORK_PACK_CONTEXT_VERSION,
  existingTestCaseContentSchema,
  reproObservationContentSchema,
  scenarioArtifactSchema,
  type ScenarioDataPackBuildInput,
} from "../lib/scenario-work-pack";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

type LegacyFixture = Readonly<{
  id: string;
  fileName: string;
  content: Record<string, unknown>;
}>;

const LEGACY_FIXTURES: readonly LegacyFixture[] = [
  {
    id: "legacy_reproduction_like",
    fileName: "../legacy repro fixture.json",
    content: {
      kind: "test_case",
      requirements: ["Checkout failure can be reproduced in the staging environment."],
      testCases: [
        {
          id: "REPRO-1",
          input: "POST /checkout with duplicate item identifiers",
          expected: "The request should complete without a duplicate charge.",
          actual: "The second line item produces HTTP 500.",
          environment: "staging / node 20",
          notes: "Observed twice with the same synthetic basket.",
        },
      ],
    },
  },
  {
    id: "legacy_existing_test_like",
    fileName: "existing test fixture.json",
    content: {
      kind: "test_case",
      testCases: [
        {
          id: "PAYMENTS-42",
          name: "rejects a replayed payment request",
          input: "idempotency-key=duplicate-key",
          expected: "409 DUPLICATE_REQUEST",
          actual: "500 INTERNAL_ERROR",
          assertion: "expect(response.status).toBe(409)",
          status: "failed",
        },
      ],
    },
  },
  {
    id: "legacy_minimal",
    fileName: "minimal.json",
    content: {
      kind: "test_case",
      testCases: [{ id: "T-MIN", expected: "Request is rejected." }],
    },
  },
  {
    id: "legacy_unknown_child",
    fileName: "unknown child.json",
    content: {
      kind: "test_case",
      testCases: [
        {
          id: "T-UNKNOWN",
          expected: "Stable result",
          customProbe: "preserved-under-legacy-parent",
        },
      ],
      unknownTopLevel: "removed-at-legacy-root",
    },
  },
] as const;

function artifactFor(fixture: LegacyFixture): ArtifactPolicyArtifact {
  return {
    id: fixture.id,
    type: "testing",
    subtype: "legacy_testing_fixture",
    title: `Legacy fixture ${fixture.id}`,
    description: "Historical testing compatibility fixture.",
    candidateDescription: "Historical testing compatibility fixture.",
    fileName: fixture.fileName,
    languageOrFormat: "application/json",
    mimeType: "application/json",
    assessmentRole: "raw_failure_evidence",
    candidateVisible: true,
    downloadable: true,
    content: fixture.content,
  };
}

function sortedEvidenceFieldIds(id: string, content: unknown) {
  const index = buildCandidateEvidenceIndex({
    artifacts: [{ id, type: "testing", content, candidateVisible: true }],
  });
  return Array.from(
    index.artifactsById.get(id)?.projectedFieldIds ?? []
  ).sort();
}

function canonicalizerFieldIds(id: string, content: unknown) {
  const result = canonicalizeWorkPackLogicalEvidence({
    workPack: {
      artifacts: [
        {
          id,
          type: "testing",
          content,
          referencedFieldIds: [],
        },
      ],
      questions: [],
      expectedFindings: [],
    },
    candidateProjection: {
      artifacts: [{ id, type: "testing", content }],
    },
  });
  assert.equal(result.ok, true);
  return result.concreteChoices
    .filter((choice) => choice.artifactId === id)
    .map((choice) => choice.fieldId);
}

function candidateDtoKeys(value: Record<string, unknown>) {
  return Object.keys(value).sort();
}

function characterizeLegacyFixture(fixture: LegacyFixture) {
  const artifact = artifactFor(fixture);
  const projection = projectCandidateArtifactContent({
    artifact,
    taskClass: "diagnose_investigate",
    questions: [],
  });
  const safe = buildCandidateSafeArtifact({
    artifact,
    taskClass: "diagnose_investigate",
    questions: [],
  }).artifact;
  assert.ok(safe);
  const candidateDto = safe as CandidateArtifactDto;
  const descriptor = candidateArtifactDownloadDescriptor(candidateDto);
  assert.ok(descriptor);
  const presentation = resolveCandidateArtifactPresentationContract("testing");
  assert.ok(presentation);
  return {
    projectedContent: projection.content,
    removedFields: projection.removedFieldPaths,
    policyIssues: projection.issues.map((issue) => ({
      code: issue.code,
      fieldPath: issue.fieldPath ?? null,
    })),
    evaluatorFieldIds: sortedEvidenceFieldIds(fixture.id, candidateDto.content),
    canonicalizerFieldIds: canonicalizerFieldIds(fixture.id, candidateDto.content),
    preview: {
      rendererCapability: presentation.preview.rendererCapability,
      downloadFirst: isCandidateArtifactDownloadFirst(candidateDto),
      inlineText: candidateArtifactInlineText(candidateDto),
    },
    download: {
      fileName: descriptor.fileName,
      mimeType: descriptor.mimeType,
      formatLabel: descriptor.formatLabel,
      payload: JSON.parse(descriptor.content),
    },
    repair: {
      patch: resolveAiWorkPackArtifactRepairCapability(
        "testing",
        "patch_issue_owned_field"
      ),
      clear: resolveAiWorkPackArtifactRepairCapability(
        "testing",
        "clear_disallowed_field"
      ),
      relocate: resolveAiWorkPackArtifactRepairCapability(
        "testing",
        "relocate_disallowed_content"
      ),
      addArtifact: resolveAiWorkPackArtifactRepairCapability(
        "testing",
        "add_referenced_repair_artifact"
      ),
    },
    dtoKeys: candidateDtoKeys(safe as unknown as Record<string, unknown>),
  };
}

const EXPECTED_FIELD_IDS = {
  legacy_reproduction_like: [
    "actual",
    "environment",
    "input",
    "notes",
    "requirements",
    "testCases",
  ],
  legacy_existing_test_like: [
    "actual",
    "assertion",
    "expected",
    "input",
    "name",
    "status",
    "testCases",
  ],
  legacy_minimal: ["expected", "testCases"],
  legacy_unknown_child: ["customProbe", "expected", "testCases"],
} as const;

for (const fixture of LEGACY_FIXTURES) {
  const behavior = characterizeLegacyFixture(fixture);
  const expectedFieldIds =
    EXPECTED_FIELD_IDS[fixture.id as keyof typeof EXPECTED_FIELD_IDS];
  assert.deepEqual(behavior.evaluatorFieldIds, expectedFieldIds);
  assert.deepEqual(behavior.canonicalizerFieldIds, expectedFieldIds);
  assert.equal(behavior.preview.rendererCapability, "content_shape_or_empty");
  assert.equal(behavior.preview.downloadFirst, true);
  assert.equal(behavior.preview.inlineText, null);
  assert.equal(behavior.download.mimeType, "application/json;charset=utf-8");
  assert.equal(behavior.download.formatLabel, "JSON");
  assert.deepEqual(behavior.download.payload, {
    ...(Array.isArray((behavior.projectedContent as Record<string, unknown>).requirements)
      ? {
          requirements:
            (behavior.projectedContent as Record<string, unknown>).requirements,
        }
      : {}),
    testCases: (behavior.projectedContent as Record<string, unknown>).testCases,
  });
  assert.deepEqual(behavior.repair, {
    patch: true,
    clear: false,
    relocate: false,
    addArtifact: true,
  });
  assert.deepEqual(behavior.dtoKeys, [
    "candidateVisible",
    "content",
    "description",
    "downloadable",
    "fileName",
    "id",
    "languageOrFormat",
    "subtype",
    "title",
    "type",
  ]);
}

const reproduction = characterizeLegacyFixture(LEGACY_FIXTURES[0]);
assert.deepEqual(reproduction.removedFields, ["testCases.*.expected"]);
assert.deepEqual(reproduction.policyIssues, [
  {
    code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
    fieldPath: "testCases.*.expected",
  },
]);
assert.deepEqual(reproduction.download.fileName, "legacy-repro-fixture.json");

const existingTest = characterizeLegacyFixture(LEGACY_FIXTURES[1]);
assert.deepEqual(existingTest.removedFields, []);
assert.deepEqual(existingTest.policyIssues, []);
assert.deepEqual(existingTest.download.fileName, "existing-test-fixture.json");

const minimal = characterizeLegacyFixture(LEGACY_FIXTURES[2]);
assert.deepEqual(minimal.removedFields, []);
assert.deepEqual(minimal.policyIssues, []);

const unknownChild = characterizeLegacyFixture(LEGACY_FIXTURES[3]);
assert.deepEqual(unknownChild.removedFields, ["unknownTopLevel"]);
assert.deepEqual(unknownChild.policyIssues, [
  {
    code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
    fieldPath: "unknownTopLevel",
  },
]);
assert.deepEqual(
  (unknownChild.projectedContent as Record<string, unknown>).testCases,
  [
    {
      id: "T-UNKNOWN",
      expected: "Stable result",
      customProbe: "preserved-under-legacy-parent",
    },
  ]
);

const REPRO_RECORD = {
  observationId: "REPRO-TYPED-1",
  input: "POST /checkout with duplicate synthetic item identifiers",
  steps: [
    "Open the synthetic checkout session.",
    "Submit the same item identifier twice.",
  ],
  observedBehavior: "The second line item produces HTTP 500.",
  environment: "staging / node 20",
  expectedBehavior: "The request completes without a duplicate charge.",
  sourceRef: "trace:checkout-duplicate-1",
  notes: "The same result was observed twice.",
} as const;

const EXISTING_TEST_RECORD = {
  testId: "PAYMENTS-42",
  name: "rejects a replayed payment request",
  input: "idempotency-key=duplicate-key",
  expected: "409 DUPLICATE_REQUEST",
  actual: "500 INTERNAL_ERROR",
  assertion: "expect(response.status).toBe(409)",
  status: "failed",
  sourceRef: "payments.spec.ts:42",
  evaluatorNotes: "Use as evaluator verification evidence only.",
} as const;

const REPRO_CONTENT = {
  kind: "repro_observation",
  reproObservations: [REPRO_RECORD],
} as const;

const EXISTING_TEST_CONTENT = {
  kind: "existing_test_case",
  existingTestCases: [EXISTING_TEST_RECORD],
} as const;

function typedArtifact(
  type: "repro_observation" | "existing_test_case",
  content: Record<string, unknown>,
  overrides: Partial<ArtifactPolicyArtifact> = {}
): ArtifactPolicyArtifact {
  return {
    id: `${type}_artifact`,
    type,
    subtype: `${type}_fixture`,
    title:
      type === "repro_observation"
        ? "Checkout reproduction observation"
        : "Hidden exact payment test",
    description: "Typed B2.3 fixture.",
    candidateDescription: "Typed B2.3 fixture.",
    fileName:
      type === "repro_observation"
        ? "../Checkout Repro Observation.json"
        : "LEAK-409-DUPLICATE-REQUEST.json",
    languageOrFormat: "application/json",
    mimeType: "application/json",
    assessmentRole:
      type === "existing_test_case"
        ? "evaluator_only"
        : "raw_failure_evidence",
    candidateVisible: type === "repro_observation",
    downloadable: true,
    content,
    ...overrides,
  };
}

function providerContent(
  overrides: Record<string, unknown>
): Record<string, unknown> {
  return {
    ...AI_ARTIFACT_STRICT_SCHEMA_REQUIRED_CONTENT_DEFAULTS,
    ...overrides,
  };
}

function providerArtifact(input: {
  type: unknown;
  assessmentRole?: string;
  content: Record<string, unknown>;
}) {
  return {
    id: "provider_testing_ontology",
    type: input.type,
    assessmentRole: input.assessmentRole ?? "raw_failure_evidence",
    subtype: "testing_ontology_fixture",
    title: "Testing ontology fixture",
    candidateDescription: "Synthetic testing ontology material.",
    mimeType: "application/json",
    fileName: "testing-ontology.json",
    content: input.content,
    referencedEntityIds: [],
    referencedFieldIds: [],
    referencedMetricIds: [],
    referencedRuleIds: [],
  };
}

const SCENARIO_SCHEMA_BASE = {
  id: "artifact_schema_fixture",
  subtype: "testing_ontology_fixture",
  title: "Testing ontology fixture",
  description: "Synthetic typed fixture.",
  languageOrFormat: "application/json",
  downloadable: true,
  sourceCaseHash: "1234567890abcdef",
} as const;

// Canonical inventory and generation eligibility are distinct contracts.
assert.equal(ARTIFACT_CONTRACT_REGISTRY_VERSION, "artifact-contract-registry-b2.3-v4");
assert.equal(ARTIFACT_TYPES.includes("repro_observation"), true);
assert.equal(ARTIFACT_TYPES.includes("existing_test_case"), true);
assert.equal(ARTIFACT_TYPES.includes("testing"), true);
assert.equal(listArtifactContracts().length, ARTIFACT_TYPES.length);
assert.equal(
  new Set(
    listArtifactContracts().flatMap((contract) => [
      contract.canonicalType,
      ...contract.aliases,
    ])
  ).size,
  listArtifactContracts().reduce(
    (count, contract) => count + 1 + contract.aliases.length,
    0
  )
);
assert.equal(
  getArtifactContract("repro_observation")?.generationEligibility,
  "allowed"
);
assert.equal(
  getArtifactContract("existing_test_case")?.generationEligibility,
  "allowed"
);
assert.equal(
  getArtifactContract("existing_test_case")?.surfaces.candidate.availability,
  "forbidden"
);
assert.equal(
  getArtifactContract("existing_test_case")?.surfaces.evaluator.artifactPayload,
  "evaluator_artifact_payload"
);
assert.equal(
  getArtifactContract("existing_test_case")?.evidence.evaluator.surface,
  "evaluator_artifact_index_metadata"
);
assert.equal(
  getArtifactContract("testing")?.generationEligibility,
  "legacy_read_only"
);
assert.equal(
  resolveExactArtifactContractAlias("test_cases")?.canonicalType,
  "testing"
);
assert.notEqual(
  resolveExactArtifactContractAlias("test_cases")?.canonicalType,
  "existing_test_case"
);
assert.notEqual(
  resolveExactArtifactContractAlias("test_cases")?.canonicalType,
  "repro_observation"
);

// Typed canonical content is discriminated and strict.
assert.equal(
  reproObservationContentSchema.safeParse({
    kind: "repro_observation",
    reproObservations: [
      {
        observationId: "REPRO-MIN",
        input: null,
        steps: ["Submit the synthetic request."],
        observedBehavior: "The request returns HTTP 500.",
        environment: null,
        expectedBehavior: null,
        sourceRef: null,
        notes: null,
      },
    ],
  }).success,
  true
);
assert.equal(reproObservationContentSchema.safeParse(REPRO_CONTENT).success, true);
for (const forbiddenField of ["assertion", "answerKey", "solution"] as const) {
  assert.equal(
    reproObservationContentSchema.safeParse({
      kind: "repro_observation",
      reproObservations: [{ ...REPRO_RECORD, [forbiddenField]: "hidden" }],
    }).success,
    false
  );
}
assert.equal(
  reproObservationContentSchema.safeParse({
    kind: "existing_test_case",
    reproObservations: [REPRO_RECORD],
  }).success,
  false
);
assert.equal(
  reproObservationContentSchema.safeParse({
    kind: "repro_observation",
    reproObservations: [{ ...REPRO_RECORD, steps: [] }],
  }).success,
  false
);
assert.equal(
  existingTestCaseContentSchema.safeParse({
    kind: "existing_test_case",
    existingTestCases: [
      {
        testId: "TEST-MIN",
        name: null,
        input: null,
        expected: "HTTP 409",
        actual: null,
        assertion: null,
        status: null,
        sourceRef: null,
        evaluatorNotes: null,
      },
    ],
  }).success,
  true
);
assert.equal(
  existingTestCaseContentSchema.safeParse(EXISTING_TEST_CONTENT).success,
  true
);
assert.equal(
  existingTestCaseContentSchema.safeParse({
    kind: "existing_test_case",
    existingTestCases: [{ ...EXISTING_TEST_RECORD, unknownVerdict: "hidden" }],
  }).success,
  false
);
assert.equal(
  existingTestCaseContentSchema.safeParse({
    kind: "existing_test_case",
    existingTestCases: [{ ...EXISTING_TEST_RECORD, expected: "" }],
  }).success,
  false
);
assert.equal(
  existingTestCaseContentSchema.safeParse({
    kind: "repro_observation",
    existingTestCases: [EXISTING_TEST_RECORD],
  }).success,
  false
);

assert.equal(
  scenarioArtifactSchema.safeParse({
    ...SCENARIO_SCHEMA_BASE,
    type: "repro_observation",
    candidateVisible: true,
    content: REPRO_CONTENT,
  }).success,
  true
);
assert.equal(
  scenarioArtifactSchema.safeParse({
    ...SCENARIO_SCHEMA_BASE,
    type: "existing_test_case",
    candidateVisible: false,
    content: EXISTING_TEST_CONTENT,
  }).success,
  true
);
assert.equal(
  scenarioArtifactSchema.safeParse({
    ...SCENARIO_SCHEMA_BASE,
    type: "repro_observation",
    candidateVisible: true,
    content: EXISTING_TEST_CONTENT,
  }).success,
  false
);
assert.equal(
  scenarioArtifactSchema.safeParse({
    ...SCENARIO_SCHEMA_BASE,
    type: "testing",
    candidateVisible: true,
    content: LEGACY_FIXTURES[1].content,
  }).success,
  true
);

// Candidate projection and all presentation adapters share the same boundary.
const reproCandidateResult = buildCandidateSafeArtifact({
  artifact: typedArtifact(
    "repro_observation",
    {
      ...REPRO_CONTENT,
      assertion: "must not survive projection",
      answerKey: "must not survive projection",
    },
    { candidateVisible: true }
  ),
  taskClass: "diagnose_investigate",
  questions: [],
});
assert.ok(reproCandidateResult.artifact);
assert.equal(
  Object.prototype.hasOwnProperty.call(
    reproCandidateResult.artifact.content as Record<string, unknown>,
    "assertion"
  ),
  false
);
assert.equal(
  Object.prototype.hasOwnProperty.call(
    reproCandidateResult.artifact.content as Record<string, unknown>,
    "answerKey"
  ),
  false
);
assert.deepEqual(
  (reproCandidateResult.artifact.content as Record<string, unknown>)
    .reproObservations,
  REPRO_CONTENT.reproObservations
);
const reproDto = reproCandidateResult.artifact as CandidateArtifactDto;
const reproDownload = candidateArtifactDownloadDescriptor(reproDto);
assert.ok(reproDownload);
assert.equal(reproDownload.fileName, "checkout-repro-observation.json");
assert.equal(reproDownload.formatLabel, "JSON");
assert.equal(reproDownload.recordSummary, "1 gözlem");
assert.deepEqual(JSON.parse(reproDownload.content), {
  reproObservations: REPRO_CONTENT.reproObservations,
});
assert.equal(isCandidateArtifactDownloadFirst(reproDto), false);
assert.equal(candidateArtifactInlineText(reproDto), null);
assert.equal(
  resolveCandidateArtifactPresentationContract("repro_observation")
    ?.preview.rendererCapability,
  "typed_repro_observation"
);
assert.equal(
  getArtifactContract("repro_observation")?.presentation.download.payloadPolicy,
  "typed_contract_only"
);

const hiddenExistingArtifact = typedArtifact(
  "existing_test_case",
  EXISTING_TEST_CONTENT as unknown as Record<string, unknown>,
  {
    assessmentRole: "current_state_evidence",
    candidateVisible: true,
    title: "LEAK: exact 409 assertion",
    fileName: "LEAK-expect-409.json",
  }
);
const hiddenExistingResult = buildCandidateSafeArtifact({
  artifact: hiddenExistingArtifact,
  taskClass: "diagnose_investigate",
  questions: [],
});
assert.equal(hiddenExistingResult.artifact, null);
assert.equal(hiddenExistingResult.projection.content, null);
assert.equal(
  hiddenExistingResult.projection.issues.some(
    (issue) => issue.code === "CANDIDATE_ARTIFACT_PURPOSE_INVALID"
  ),
  true
);
const manuallyInjectedExistingDto = {
  id: "manual_existing_test",
  type: "existing_test_case",
  subtype: "manual_injection",
  title: "LEAK: exact expected",
  description: "LEAK: assertion and verdict",
  fileName: "LEAK-exact-expected.json",
  languageOrFormat: "application/json",
  downloadable: true,
  candidateVisible: true,
  content: EXISTING_TEST_CONTENT,
} as CandidateArtifactDto;
assert.equal(
  candidateArtifactDownloadDescriptor(manuallyInjectedExistingDto),
  null
);
assert.equal(isCandidateArtifactDownloadFirst(manuallyInjectedExistingDto), false);
assert.equal(candidateArtifactInlineText(manuallyInjectedExistingDto), null);
assert.equal(
  getArtifactContract("existing_test_case")?.presentation.download.availability,
  "forbidden"
);

// Typed evaluator/canonicalizer inventories are deterministic and surface-aware.
const expectedReproFieldOrder = [
  "observationId",
  "input",
  "steps",
  "observedBehavior",
  "environment",
  "expectedBehavior",
  "sourceRef",
  "notes",
] as const;
const expectedExistingFieldOrder = [
  "testId",
  "name",
  "input",
  "expected",
  "actual",
  "assertion",
  "status",
  "sourceRef",
  "evaluatorNotes",
] as const;
assert.deepEqual(
  buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "repro_observation",
    content: REPRO_CONTENT,
  }).fields.map((field) => field.fieldId),
  expectedReproFieldOrder
);
assert.deepEqual(
  buildCandidateArtifactLogicalEvidenceIndex({
    artifactType: "existing_test_case",
    content: EXISTING_TEST_CONTENT,
  }).fields.map((field) => field.fieldId),
  expectedExistingFieldOrder
);
const typedEvidenceInput = {
  artifacts: [
    {
      id: "repro_evidence",
      type: "repro_observation",
      candidateVisible: true,
      content: REPRO_CONTENT,
    },
    {
      id: "existing_evidence",
      type: "existing_test_case",
      candidateVisible: false,
      content: EXISTING_TEST_CONTENT,
    },
  ],
};
const candidateTypedIndex = buildCandidateEvidenceIndex(typedEvidenceInput);
assert.deepEqual(
  Array.from(
    candidateTypedIndex.artifactsById.get("repro_evidence")
      ?.projectedFieldIds ?? []
  ),
  expectedReproFieldOrder
);
assert.equal(candidateTypedIndex.artifactsById.has("existing_evidence"), false);
const evaluatorTypedIndex =
  buildEvaluatorArtifactEvidenceIndex(typedEvidenceInput);
assert.deepEqual(
  Array.from(
    evaluatorTypedIndex.artifactsById.get("existing_evidence")
      ?.projectedFieldIds ?? []
  ),
  expectedExistingFieldOrder
);

const typedCanonicalization = canonicalizeWorkPackLogicalEvidence({
  workPack: {
    artifacts: [
      {
        id: "repro_evidence",
        type: "repro_observation",
        content: REPRO_CONTENT,
        referencedFieldIds: ["field"],
      },
      {
        id: "existing_evidence",
        type: "existing_test_case",
        content: EXISTING_TEST_CONTENT,
        referencedFieldIds: ["field"],
      },
    ],
    questions: [
      {
        id: "question_repro",
        rubricCriteria: [
          {
            id: "criterion_repro",
            evidenceRefs: [
              { artifactId: "repro_evidence", fieldId: "notes" },
              { artifactId: "repro_evidence", fieldId: "observationId" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [
      {
        id: "finding_existing_test",
        requiredEvidenceRefs: [
          { artifactId: "existing_evidence", fieldId: "evaluatorNotes" },
          { artifactId: "existing_evidence", fieldId: "testId" },
          { artifactId: "existing_evidence", fieldId: "assertion" },
        ],
      },
    ],
  },
  candidateProjection: {
    artifacts: [
      {
        id: "repro_evidence",
        type: "repro_observation",
        content: REPRO_CONTENT,
      },
    ],
  },
  evaluatorProjection: {
    artifacts: [
      {
        id: "existing_evidence",
        type: "existing_test_case",
        content: EXISTING_TEST_CONTENT,
      },
    ],
  },
});
assert.equal(typedCanonicalization.ok, true);
assert.deepEqual(
  typedCanonicalization.workPack.questions[0].rubricCriteria[0].evidenceRefs,
  [
    { artifactId: "repro_evidence", fieldId: "observationId" },
    { artifactId: "repro_evidence", fieldId: "notes" },
  ]
);
assert.deepEqual(
  typedCanonicalization.workPack.expectedFindings[0].requiredEvidenceRefs,
  [
    { artifactId: "existing_evidence", fieldId: "testId" },
    { artifactId: "existing_evidence", fieldId: "assertion" },
    { artifactId: "existing_evidence", fieldId: "evaluatorNotes" },
  ]
);
const hiddenQuestionCanonicalization = canonicalizeWorkPackLogicalEvidence({
  workPack: {
    artifacts: [
      {
        id: "existing_evidence",
        type: "existing_test_case",
        content: EXISTING_TEST_CONTENT,
        referencedFieldIds: [],
      },
    ],
    questions: [
      {
        id: "invalid_candidate_question",
        rubricCriteria: [
          {
            id: "invalid_hidden_criterion",
            evidenceRefs: [
              { artifactId: "existing_evidence", fieldId: "assertion" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [],
  },
  candidateProjection: { artifacts: [] },
  evaluatorProjection: {
    artifacts: [
      {
        id: "existing_evidence",
        type: "existing_test_case",
        content: EXISTING_TEST_CONTENT,
      },
    ],
  },
});
assert.equal(hiddenQuestionCanonicalization.ok, false);
assert.equal(
  hiddenQuestionCanonicalization.issues.some(
    (issue) =>
      issue.code === "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND" &&
      issue.questionId === "invalid_candidate_question"
  ),
  true
);

// New provider output is explicit; historical aliases are rejected, not inferred.
assert.equal(artifactTypeSchema.options.includes("repro_observation"), true);
assert.equal(artifactTypeSchema.options.includes("existing_test_case"), true);
assert.equal(
  artifactTypeSchema.options.includes("testing" as never),
  false
);
assert.equal(
  artifactTypeSchema.options.includes("test_cases" as never),
  false
);
const providerRepro = providerArtifact({
  type: "repro_observation",
  content: providerContent({ reproObservations: [REPRO_RECORD] }),
});
const providerExistingTest = providerArtifact({
  type: "existing_test_case",
  assessmentRole: "evaluator_only",
  content: providerContent({ existingTestCases: [EXISTING_TEST_RECORD] }),
});
assert.equal(aiArtifactSchema.safeParse(providerRepro).success, true);
assert.equal(aiArtifactSchema.safeParse(providerExistingTest).success, true);
assert.equal(
  aiArtifactSchema.safeParse({
    ...providerRepro,
    content: providerContent({
      reproObservations: [{ ...REPRO_RECORD, assertion: "not allowed" }],
    }),
  }).success,
  false
);
assert.equal(
  aiArtifactSchema.safeParse({
    ...providerRepro,
    content: providerContent({
      reproObservations: [REPRO_RECORD],
      existingTestCases: [EXISTING_TEST_RECORD],
    }),
  }).success,
  false
);
assert.equal(
  aiArtifactSchema.safeParse({
    ...providerExistingTest,
    assessmentRole: "current_state_evidence",
  }).success,
  false
);
assert.equal(
  aiArtifactSchema.safeParse({
    ...providerExistingTest,
    content: {
      ...providerExistingTest.content,
      unknownRoot: "not allowed",
    },
  }).success,
  false
);
for (const ambiguousType of ["testing", "test_cases", " Test_Cases "]) {
  assert.equal(
    aiArtifactSchema.safeParse({
      ...providerRepro,
      type: ambiguousType,
    }).success,
    false
  );
}

const compileOutput = buildValidAiWorkPackOutput();
compileOutput.artifacts.push({
  id: "art_existing_test_hidden",
  type: "existing_test_case",
  assessmentRole: "evaluator_only",
  subtype: "exact_regression_verification",
  title: "HIDDEN_EXISTING_TEST_TITLE",
  candidateDescription: "Evaluator-only exact regression evidence.",
  mimeType: "application/json",
  fileName: "HIDDEN-EXPECTED-409.json",
  content: artifactContent({
    existingTestCases: [
      {
        testId: "REG-HIDDEN-1",
        name: "reject invalid month",
        input: "month=invalid",
        expected: "HIDDEN_EXPECTED_INVALID_FILTER",
        actual: "INVALID_FILTER",
        assertion: "ONTOLOGY_HIDDEN_ASSERTION",
        status: "passed",
        sourceRef: "usage.spec.ts:10",
        evaluatorNotes: "HIDDEN_EVALUATOR_NOTE",
      },
    ],
  }),
  referencedEntityIds: [],
  referencedFieldIds: ["testId", "assertion", "status"],
  referencedMetricIds: [],
  referencedRuleIds: [],
});
compileOutput.expectedFindings[0].requiredEvidenceRefs.push({
  artifactId: "art_existing_test_hidden",
  fieldId: "assertion",
});
const compiledOntologyPack = compileAiWorkPackOutput(
  buildAiWorkPackTestInput(),
  compileOutput
);
assert.equal(
  compiledOntologyPack.validation.ok,
  true,
  compiledOntologyPack.validation.errors.join("; ")
);
const compiledCandidateJson = JSON.stringify(
  compiledOntologyPack.publicPack
);
for (const hiddenValue of [
  "art_existing_test_hidden",
  "HIDDEN_EXISTING_TEST_TITLE",
  "HIDDEN-EXPECTED-409.json",
  "HIDDEN_EXPECTED_INVALID_FILTER",
  "ONTOLOGY_HIDDEN_ASSERTION",
  "HIDDEN_EVALUATOR_NOTE",
]) {
  assert.doesNotMatch(compiledCandidateJson, new RegExp(hiddenValue));
}
const compiledEvaluatorArtifact =
  compiledOntologyPack.evaluatorPack.evaluatorArtifacts?.find(
    (artifact) => artifact.id === "art_existing_test_hidden"
  );
assert.ok(compiledEvaluatorArtifact);
assert.equal(compiledEvaluatorArtifact.type, "existing_test_case");
assert.equal(compiledEvaluatorArtifact.candidateVisible, false);
assert.equal(compiledEvaluatorArtifact.downloadable, false);
assert.match(
  JSON.stringify(compiledEvaluatorArtifact.content),
  /ONTOLOGY_HIDDEN_ASSERTION/
);

const providerTypeEnum =
  AI_WORK_PACK_OUTPUT_JSON_SCHEMA.properties.artifacts.items.properties.type
    .enum;
assert.deepEqual(providerTypeEnum, artifactTypeSchema.options);
assert.equal(providerTypeEnum.includes("testing" as never), false);
assert.equal(providerTypeEnum.includes("test_cases" as never), false);
assert.equal(AI_ARTIFACT_CONTENT_JSON_SCHEMA.additionalProperties, false);
assert.equal(
  AI_ARTIFACT_CONTENT_JSON_SCHEMA.properties.reproObservations.items
    .additionalProperties,
  false
);
assert.equal(
  AI_ARTIFACT_CONTENT_JSON_SCHEMA.properties.existingTestCases.items
    .additionalProperties,
  false
);

const PROMPT_INPUT: ScenarioDataPackBuildInput = {
  jobAnalysisId: "job-testing-ontology",
  selectedScenarioId: "scenario-testing-ontology",
  selectedScenarioTitle: "Checkout failure investigation",
  generationKey: "testing-ontology",
  roleFamily: "Software Engineering",
  scenarioType: "production_debugging",
  jobTitle: "Backend Engineer",
  problemContext: "A synthetic checkout request fails for duplicate items.",
  candidateTask: "Use the factual observations to diagnose the failure.",
  companyContext: "Synthetic commerce platform",
  reportedProblems: ["Duplicate checkout request returns HTTP 500."],
  seniority: "Mid",
  measuredSkillAreas: ["debugging"],
  testedSkills: ["Node.js", "API debugging"],
  supportingSkills: ["test interpretation"],
  approvedEvaluationPlanHash: "plan-testing-ontology",
  approvedJobContextHash: "job-testing-ontology",
};
const promptText = String(buildAiWorkPackPrompt(PROMPT_INPUT)[1]?.content);
assert.match(
  promptText,
  /Use artifact\.type=repro_observation only for factual material/
);
assert.match(
  promptText,
  /Use artifact\.type=existing_test_case only for a pre-existing exact test/
);
assert.match(
  promptText,
  /Never emit the ambiguous legacy types testing or test_cases/
);
assert.match(promptText, /candidate-artifact-evidence-contract-v4/);

// Active identities changed with the ontology; historical parse paths stay separate.
assert.equal(
  CANDIDATE_ARTIFACT_EVIDENCE_CONTRACT_VERSION,
  "candidate-artifact-evidence-contract-v4"
);
assert.equal(AI_SCENARIO_WORK_PACK_PROMPT_VERSION, "ai-scenario-work-pack-v12");
assert.equal(
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  "ai-scenario-work-pack-schema-v7"
);
assert.equal(AI_ARTIFACT_GENERATOR_VERSION, "ai-artifact-generator-v13");
assert.equal(AI_WORK_PACK_VALIDATOR_VERSION, "ai-work-pack-validator-v2");
assert.equal(ARTIFACT_PLANNER_VERSION, "artifact-planner-v7");
assert.equal(
  SCENARIO_WORK_PACK_CONTEXT_VERSION,
  "scenario-work-pack-context-v3"
);
assert.deepEqual(resolveScenarioWorkPackContractVersions({}), {
  promptVersion: "ai-scenario-work-pack-v12",
  schemaVersion: "ai-scenario-work-pack-schema-v7",
  compilerVersion: "ai-artifact-generator-v13",
  plannerVersion: "artifact-planner-v7",
  candidateArtifactPolicyVersion: "candidate-artifact-policy-v2",
  candidateArtifactEvidenceContractVersion:
    "candidate-artifact-evidence-contract-v4",
  logicalEvidenceIdentifierContractVersion:
    "logical-evidence-identifier-contract-v1",
  workPackRepairPatchVersion: "work-pack-repair-patch-v1",
  candidateEvidenceBudgetVersion: "candidate-evidence-budget-v1",
  candidateEvidenceRedundancyVersion:
    "candidate-evidence-redundancy-v1",
  questionEvidenceClosureVersion: "question-evidence-closure-v1",
});
const activeExecutionIdentity = resolveWorkPackGenerationExecutionIdentity({
  AI_SCENARIO_PROVIDER: "openai",
  AI_SCENARIO_API_KEY: "testing-ontology-key",
  AI_SCENARIO_MODEL: "testing-ontology-model",
});
assert.equal(
  activeExecutionIdentity.configuration.promptVersion,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION
);
assert.equal(
  activeExecutionIdentity.configuration.providerJsonSchemaVersion,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION
);
assert.equal(
  activeExecutionIdentity.configuration.compilerVersion,
  AI_ARTIFACT_GENERATOR_VERSION
);
assert.equal(
  activeExecutionIdentity.configuration.validatorVersion,
  AI_WORK_PACK_VALIDATOR_VERSION
);
assert.equal(
  activeExecutionIdentity.configuration.artifactPlannerVersion,
  ARTIFACT_PLANNER_VERSION
);
assert.equal(
  activeExecutionIdentity.configuration.workPackContextVersion,
  SCENARIO_WORK_PACK_CONTEXT_VERSION
);

// Repair remains issue-owned/exact-target and legacy behavior is frozen above.
for (const type of ["repro_observation", "existing_test_case"] as const) {
  assert.deepEqual(
    {
      patch: resolveAiWorkPackArtifactRepairCapability(
        type,
        "patch_issue_owned_field"
      ),
      clear: resolveAiWorkPackArtifactRepairCapability(
        type,
        "clear_disallowed_field"
      ),
      relocate: resolveAiWorkPackArtifactRepairCapability(
        type,
        "relocate_disallowed_content"
      ),
      addArtifact: resolveAiWorkPackArtifactRepairCapability(
        type,
        "add_referenced_repair_artifact"
      ),
    },
    {
      patch: true,
      clear: true,
      relocate: true,
      addArtifact: true,
    }
  );
  const repair = getArtifactContract(type)?.repair;
  assert.equal(repair?.ownership, "issue_owned_only");
  assert.equal(repair?.requiresIssuedDirective, true);
  assert.equal(repair?.requiresExactTargetPath, true);
  assert.equal(repair?.requiresPostRepairMechanicalValidation, true);
  assert.equal(repair?.requiresFreshCandidateBoundaryValidation, true);
}

console.log(
  `artifact testing ontology tests: ok (${LEGACY_FIXTURES.length} legacy fixtures + 10 B2.3 matrices)`
);
