import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CANDIDATE_EXPOSURE_BUNDLE_VERSION,
  CandidateExposureBundleError,
  buildCandidateExposureBundle,
  buildCandidateExposureBundleFromDto,
  candidateExposureBundleSchema,
  canonicalCandidateExposureJson,
  computeCandidateExposureContentHash,
  type CandidateExposureBundle,
  type JsonValue,
} from "../lib/candidate-exposure-bundle";
import {
  buildCandidateArtifactPresentationModel,
} from "../lib/candidate-artifact-presentation-model";
import { candidateArtifactDownloadDescriptor } from "../lib/candidate-artifact-download";
import {
  buildCandidateScenarioPackageDto,
  type CandidateScenarioPackageSource,
} from "../lib/candidate-scenario-package";
import type {
  CandidateArtifactDto,
  CandidateScenarioPackageDto,
} from "../lib/candidate-scenario-package.types";
import { buildScenarioDataPack } from "../lib/scenario-data-pack";

const VISIBLE_SENTINEL = "VISIBLE_CANDIDATE_SENTINEL_B24";
const SECRET_SENTINELS = [
  "SECRET_RUBRIC_SENTINEL_B24",
  "SECRET_EXPECTED_FINDING_SENTINEL_B24",
  "SECRET_EXISTING_TEST_ASSERTION_B24",
  "SECRET_EVALUATOR_NOTE_B24",
  "SECRET_ANSWER_KEY_B24",
  "SECRET_SOURCE_FACT_B24",
  "SECRET_PROVIDER_RESPONSE_B24",
  "SECRET_AI_PROMPT_B24",
  "SECRET_REPAIR_DIRECTIVE_B24",
  "SECRET_GENERATION_DIAGNOSTIC_B24",
  "SECRET_SESSION_TOKEN_B24",
  "SECRET_SIGNED_URL_TOKEN_B24",
  "candidate-secret@example.test",
  "Secret Candidate Name",
] as const;

const scenarios: string[] = [];

function scenario(name: string, assertion: () => void) {
  assertion();
  scenarios.push(name);
  console.log(`ok ${scenarios.length} - ${name}`);
}

function artifact(
  overrides: Partial<CandidateArtifactDto> = {}
): CandidateArtifactDto {
  return {
    id: "document-artifact",
    type: "document",
    subtype: "technical_note",
    title: "Candidate technical note",
    description: "Candidate-visible artifact description.",
    fileName: "candidate-note.md",
    languageOrFormat: "text/markdown",
    downloadable: true,
    candidateVisible: true,
    evidenceTier: "core",
    content: {
      documentSections: [
        { heading: "Evidence", body: VISIBLE_SENTINEL },
      ],
    },
    ...overrides,
  };
}

function fixtureDto(
  artifacts: CandidateArtifactDto[] = fixtureArtifacts()
): CandidateScenarioPackageDto {
  return {
    scenarioPackageId: "candidate-package-b24",
    scenarioMode: "STANDARD_SCENARIO",
    title: "Candidate exposure scenario",
    scenarioType: "Production diagnosis",
    difficulty: "Medium",
    assessmentDurationMinutes: 45,
    problemContext: "A production workflow produces inconsistent results.",
    reportedProblemJson: ["The API and UI states disagree."],
    candidateTask: "Inspect the materials and explain a safe decision.",
    answerFieldsJson: ["Legacy answer field"],
    followUpQuestionsJson: ["Legacy ownership question"],
    candidateCoreSkillOptionsJson: [],
    candidateSupportingSkillOptionsJson: [],
    job: {
      title: "Platform Engineer",
      roleFamily: "Software Engineering",
      seniority: "Mid",
      companyName: "Candidate-safe company",
      englishAssessmentMode: "active",
      englishModuleEnabled: true,
      englishModuleUseCases: ["Technical communication"],
      englishModuleIntensity: "SHORT",
      englishScoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    },
    assessment: {
      durationMinutes: 45,
      title: "Production incident work sample",
      description: "Use the candidate-visible evidence.",
      syntheticDataNotice: "All records are synthetic.",
      candidateBrief: {
        problem: "A production workflow produces inconsistent results.",
        task: "Diagnose the mismatch and recommend the next safe step.",
        expectedDeliverables: [
          "Evidence-backed diagnosis",
          "Risk-aware recommendation",
        ],
      },
      artifacts,
      answerSections: [
        {
          id: "answer-diagnosis",
          title: "Diagnosis",
          prompt: "Explain the most likely diagnosis.",
          responseMode: "diagnosis_and_recommendation",
          expectedResponseParts: ["finding", "evidence", "recommendation"],
          relevantArtifactIds: artifacts.map((item) => item.id),
          required: true,
          estimatedMinutes: 20,
        },
        {
          id: "answer-risk",
          title: "Risk",
          prompt: "Explain the main rollout risk.",
          responseMode: "structured_text",
          expectedResponseParts: ["risk", "mitigation"],
          relevantArtifactIds: artifacts.map((item) => item.id),
          required: true,
          estimatedMinutes: 10,
        },
      ],
      ownershipPrompts: [
        {
          id: "ownership-one",
          prompt: "Which assumption would you verify first?",
        },
      ],
      reportedObservations: ["The API and UI states disagree."],
    },
    presentation: {
      answerHeading: "Technical scenario answer",
      answerDescription: "Ground every decision in the supplied evidence.",
      scenarioRelevanceText: "This scenario reflects the target role.",
    },
  };
}

function fixtureArtifacts(): CandidateArtifactDto[] {
  return [
    artifact({
      id: "supporting-document",
      evidenceTier: "supporting",
    }),
    artifact({
      id: "api-artifact",
      type: "api",
      subtype: "rest_contract",
      title: "Incident API contract",
      fileName: "incident-api.json",
      languageOrFormat: "application/json",
      content: {
        method: "POST",
        path: "/api/incidents",
        request: { incidentId: "INC-42" },
        successResponse: { status: "accepted" },
        errorResponse: { code: "STALE_STATE" },
      },
    }),
    artifact({
      id: "data-artifact",
      type: "data",
      subtype: "incident_rows",
      title: "Incident rows",
      fileName: "incident-rows.csv",
      languageOrFormat: "text/csv",
      content: {
        columns: [
          { name: "incident_id", type: "string", nullable: false },
          { name: "status", type: "string", nullable: false },
        ],
        rows: [
          { incident_id: "INC-42", status: "accepted" },
          { incident_id: "INC-43", status: "stale" },
        ],
      },
    }),
    artifact({
      id: "state-cards-artifact",
      type: "state_cards",
      subtype: "workflow_states",
      title: "Workflow state cards",
      fileName: "workflow-states.json",
      languageOrFormat: "application/json",
      downloadable: false,
      content: {
        kind: "state_cards",
        cards: [
          {
            stateName: "Accepted",
            platform: "Web",
            currentBehavior: "The UI shows accepted.",
            issue: "The API reports stale.",
            userImpact: "The operator cannot trust the status.",
            designDecisionNeeded: "Choose a canonical status source.",
          },
        ],
      },
    }),
    artifact({
      id: "repro-artifact",
      type: "repro_observation",
      subtype: "typed_repro",
      title: "Reproduction observations",
      fileName: "repro-observations.json",
      languageOrFormat: "application/json",
      content: {
        kind: "repro_observation",
        reproObservations: [
          {
            observationId: "OBS-1",
            input: "INC-42",
            steps: ["Open incident", "Refresh status"],
            observedBehavior: "The stale API state replaces the accepted UI.",
            environment: "staging",
            expectedBehavior: "Both surfaces show the same canonical state.",
            sourceRef: "trace-42",
            notes: "Observed twice.",
          },
        ],
      },
    }),
    artifact({
      id: "legacy-testing-artifact",
      type: "testing",
      subtype: "legacy_testing_fixture",
      title: "Historical testing material",
      fileName: "historical-tests.json",
      languageOrFormat: "application/json",
      content: {
        kind: "test_case",
        testCases: [
          {
            id: "LEGACY-1",
            input: "INC-42",
            expected: "The canonical state is stable.",
            actual: "The stale state wins.",
          },
        ],
      },
    }),
  ];
}

function sourceFixture(): CandidateScenarioPackageSource {
  const pack = buildScenarioDataPack({
    jobAnalysisId: "candidate-exposure-job",
    selectedScenarioId: "candidate-exposure-scenario",
    generationKey: "candidate-exposure-generation",
    roleFamily: "Software Engineering",
    scenarioType: "Production diagnosis",
    jobTitle: "Platform Engineer",
    companyContext: "Synthetic platform operations",
    problemContext: "A candidate-visible workflow is inconsistent.",
    candidateTask: "Inspect the evidence and explain the safest next step.",
    reportedProblems: ["The visible states disagree."],
    seniority: "Mid",
    measuredSkillAreas: ["Diagnosis"],
    testedSkills: ["API", "Observability"],
    supportingSkills: ["Communication"],
  }).publicPack;
  const template = pack.artifacts[0];
  assert.ok(template);
  const hiddenExistingTest = {
    ...template,
    id: "hidden-existing-test",
    type: "existing_test_case" as const,
    subtype: "existing_test_case_fixture",
    title: "SECRET_EXISTING_TEST_TITLE_B24",
    description: "Evaluator-only exact test.",
    candidateDescription: "Evaluator-only exact test.",
    fileName: "SECRET_EXISTING_TEST_FILENAME_B24.json",
    assessmentRole: "evaluator_only" as const,
    candidateVisible: false,
    downloadable: true,
    content: {
      kind: "existing_test_case",
      existingTestCases: [
        {
          testId: "SECRET-TEST",
          expected: "SECRET_HIDDEN_EXACT_EXPECTED_RESULT_B24",
          assertion: "SECRET_EXISTING_TEST_ASSERTION_B24",
          evaluatorNotes: "SECRET_EVALUATOR_NOTE_B24",
        },
      ],
    },
  };
  return {
    id: "candidate-exposure-source-package",
    scenarioMode: "STANDARD_SCENARIO",
    title: "Candidate source scenario",
    scenarioType: "Production diagnosis",
    difficulty: "Medium",
    assessmentDurationMinutes: 40,
    problemContext: "A candidate-visible workflow is inconsistent.",
    reportedProblemJson: ["The visible states disagree."],
    candidateTask: "Inspect the evidence and explain the safest next step.",
    answerFieldsJson: ["Diagnosis"],
    measuredSkillAreasJson: ["Diagnosis"],
    testedSkillsJson: ["API"],
    supportingSkillsJson: ["Communication"],
    followUpQuestionsJson: ["What would you verify first?"],
    rubricProfile: "SECRET_RUBRIC_SENTINEL_B24",
    scenarioDataPack: {
      ...pack,
      artifacts: [...pack.artifacts, hiddenExistingTest],
    },
    scenarioDataPackVersion: "scenario-work-pack-v1",
    scenarioDataPackHash: "revision-a",
    scenarioDataPackGenerationMetadata: {
      generationContractSemanticHash: "semantic-ref",
      generationContractSnapshotHash: "snapshot-ref",
      generationContractExecutionHash: "execution-ref",
      generatedAt: "2026-07-25T00:00:00.000Z",
      sessionToken: "SECRET_SESSION_TOKEN_B24",
      providerRawResponse: "SECRET_PROVIDER_RESPONSE_B24",
    },
    jobAnalysis: {
      jobTitle: "Platform Engineer",
      roleFamily: "Software Engineering",
      seniority: "Mid",
      companyName: "Candidate-safe company",
      sector: "Technology",
      productType: "Platform",
      englishAssessmentMode: "disabled",
      englishModuleEnabled: false,
      englishModuleUseCases: [],
      englishModuleIntensity: "SHORT",
      englishScoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    },
    candidateName: "Secret Candidate Name",
    candidateEmail: "candidate-secret@example.test",
    signedHandoffUrl:
      "https://candidate.invalid/handoff?token=SECRET_SIGNED_URL_TOKEN_B24",
  } as CandidateScenarioPackageSource;
}

function bundle(
  dto = fixtureDto(),
  revisionReference: string | null = "revision-a"
) {
  return buildCandidateExposureBundleFromDto(dto, {
    packageReference: dto.scenarioPackageId,
    revisionReference,
  });
}

function clone<Value>(value: Value): Value {
  return JSON.parse(JSON.stringify(value)) as Value;
}

function artifactExposure(
  value: CandidateExposureBundle,
  artifactId: string
) {
  const exposure = value.exposure.artifacts.find(
    (item) => item.reference.artifactId === artifactId
  );
  assert.ok(exposure, `missing artifact exposure ${artifactId}`);
  return exposure;
}

scenario("standard multi-artifact candidate package", () => {
  const result = bundle();
  assert.equal(result.exposure.artifacts.length, 6);
  assert.equal(result.version, CANDIDATE_EXPOSURE_BUNDLE_VERSION);
});

scenario("API candidate-safe fields", () => {
  const api = artifactExposure(bundle(), "api-artifact");
  assert.equal(api.preview.state, "suppressed");
  assert.match(
    JSON.stringify({ transport: api.transport, download: api.download }),
    /POST|\/api\/incidents|STALE_STATE/
  );
});

scenario("data download-first", () => {
  const data = artifactExposure(bundle(), "data-artifact");
  assert.deepEqual(data.preview, {
    state: "suppressed",
    renderer: null,
    reason: "download_first",
    semanticLabels: [],
    data: null,
  });
  assert.equal(data.download.availability, "available");
  assert.match(data.download.payload ?? "", /incident_id,status/);
});

scenario("inline document preview", () => {
  const document = artifactExposure(bundle(), "supporting-document");
  assert.equal(document.preview.state, "rendered");
  assert.match(JSON.stringify(document.preview), new RegExp(VISIBLE_SENTINEL));
});

scenario("state cards presentation", () => {
  const stateCards = artifactExposure(bundle(), "state-cards-artifact");
  assert.equal(stateCards.preview.state, "rendered");
  assert.match(JSON.stringify(stateCards.preview), /canonical status source/);
});

scenario("repro observation typed surface", () => {
  const repro = artifactExposure(bundle(), "repro-artifact");
  assert.equal(repro.preview.state, "rendered");
  assert.match(JSON.stringify(repro.preview), /OBS-1|Observed twice/);
});

scenario("evaluator-only existing test exclusion", () => {
  const result = buildCandidateExposureBundle(sourceFixture());
  const serialized = JSON.stringify(result);
  assert.doesNotMatch(serialized, /SECRET_EXISTING_TEST_TITLE_B24/);
  assert.doesNotMatch(serialized, /SECRET_EXISTING_TEST_FILENAME_B24/);
  assert.doesNotMatch(serialized, /SECRET_EXISTING_TEST_ASSERTION_B24/);
});

scenario("historical testing compatibility", () => {
  const historical = artifactExposure(bundle(), "legacy-testing-artifact");
  assert.equal(historical.reference.canonicalType, "testing");
  assert.equal(historical.download.availability, "available");
  assert.match(historical.download.payload ?? "", /LEGACY-1/);
});

scenario("hidden artifact exclusion", () => {
  const result = buildCandidateExposureBundle(sourceFixture());
  assert.equal(
    result.references.artifactReferences.some(
      (item) => item.artifactId === "hidden-existing-test"
    ),
    false
  );
});

scenario("candidate DTO parity", () => {
  const dto = fixtureDto();
  const result = bundle(dto);
  const { scenarioPackageId: _opaque, ...expectedTransport } = dto;
  assert.deepEqual(result.exposure.transport.payload, expectedTransport);
});

scenario("presentation parity", () => {
  const dto = fixtureDto();
  const result = bundle(dto);
  for (const candidateArtifact of dto.assessment?.artifacts ?? []) {
    const shared = buildCandidateArtifactPresentationModel(candidateArtifact);
    const exposed = artifactExposure(result, candidateArtifact.id);
    assert.deepEqual(exposed.display, shared.display);
    assert.deepEqual(exposed.preview, shared.preview);
  }
});

scenario("download parity", () => {
  const dto = fixtureDto();
  const result = bundle(dto);
  for (const candidateArtifact of dto.assessment?.artifacts ?? []) {
    const production = candidateArtifactDownloadDescriptor(candidateArtifact);
    const exposed = artifactExposure(result, candidateArtifact.id).download;
    if (!production) {
      assert.equal(exposed.availability, "unavailable");
      continue;
    }
    assert.equal(exposed.availability, "available");
    assert.equal(exposed.fileName, production.fileName);
    assert.equal(exposed.mediaType, production.mimeType);
    assert.equal(exposed.payload, production.content);
  }
});

scenario("scenario question and deliverable exposure", () => {
  const result = bundle();
  assert.match(JSON.stringify(result.exposure.scenario), /production workflow/i);
  assert.match(JSON.stringify(result.exposure.questions), /main rollout risk/i);
  assert.match(JSON.stringify(result.exposure.outputs), /Risk-aware recommendation/);
});

scenario("cross-artifact UI order", () => {
  assert.deepEqual(
    bundle().exposure.artifacts.map((item) => item.reference.artifactId),
    [
      "api-artifact",
      "data-artifact",
      "state-cards-artifact",
      "repro-artifact",
      "legacy-testing-artifact",
      "supporting-document",
    ]
  );
});

scenario("same input deterministic bundle", () => {
  assert.deepEqual(bundle(), bundle());
});

scenario("same input deterministic content hash", () => {
  assert.equal(
    bundle().candidateExposureContentHash,
    bundle().candidateExposureContentHash
  );
});

scenario("object key insertion order hash invariance", () => {
  const left = fixtureDto();
  const right = clone(left);
  const leftApi = left.assessment?.artifacts.find(
    (item) => item.id === "api-artifact"
  );
  const rightApi = right.assessment?.artifacts.find(
    (item) => item.id === "api-artifact"
  );
  assert.ok(leftApi && rightApi);
  leftApi.content = { alpha: "a", beta: "b", ...(leftApi.content as object) };
  rightApi.content = { ...(rightApi.content as object), beta: "b", alpha: "a" };
  assert.equal(
    bundle(left).candidateExposureContentHash,
    bundle(right).candidateExposureContentHash
  );
});

scenario("artifact order hash sensitivity", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment);
  [changed.assessment.artifacts[1], changed.assessment.artifacts[2]] = [
    changed.assessment.artifacts[2]!,
    changed.assessment.artifacts[1]!,
  ];
  assert.notEqual(
    bundle().candidateExposureContentHash,
    bundle(changed).candidateExposureContentHash
  );
});

scenario("question order hash sensitivity", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment);
  changed.assessment.answerSections.reverse();
  assert.notEqual(
    bundle().candidateExposureContentHash,
    bundle(changed).candidateExposureContentHash
  );
});

scenario("visible question text hash sensitivity", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment?.answerSections[0]);
  changed.assessment.answerSections[0].prompt += " Include rollback evidence.";
  assert.notEqual(bundle().candidateExposureContentHash, bundle(changed).candidateExposureContentHash);
});

scenario("visible title hash sensitivity", () => {
  const changed = fixtureDto();
  changed.title = "Changed candidate title";
  assert.notEqual(bundle().candidateExposureContentHash, bundle(changed).candidateExposureContentHash);
});

scenario("visible description hash sensitivity", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment?.artifacts[0]);
  changed.assessment.artifacts[0].description = "Changed visible description.";
  assert.notEqual(bundle().candidateExposureContentHash, bundle(changed).candidateExposureContentHash);
});

scenario("visible metadata hash sensitivity", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment?.artifacts[0]);
  changed.assessment.artifacts[0].languageOrFormat = "text/plain";
  assert.notEqual(bundle().candidateExposureContentHash, bundle(changed).candidateExposureContentHash);
});

scenario("download filename hash sensitivity", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment?.artifacts[0]);
  changed.assessment.artifacts[0].fileName = "changed-note.md";
  assert.notEqual(bundle().candidateExposureContentHash, bundle(changed).candidateExposureContentHash);
});

scenario("download payload hash sensitivity", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment?.artifacts[0]);
  changed.assessment.artifacts[0].content = {
    documentSections: [{ heading: "Evidence", body: "Changed visible payload." }],
  };
  assert.notEqual(bundle().candidateExposureContentHash, bundle(changed).candidateExposureContentHash);
});

scenario("preview suppression reason hash sensitivity", () => {
  const original = bundle();
  const changed = clone(original.exposure) as unknown as {
    artifacts: Array<{
      reference: { artifactId: string };
      preview: { reason: string | null };
    }>;
  };
  const data = changed.artifacts.find(
    (item) => item.reference.artifactId === "data-artifact"
  );
  assert.ok(data);
  assert.equal(data.preview.reason, "download_first");
  data.preview.reason = "download_only";
  assert.notEqual(
    original.candidateExposureContentHash,
    computeCandidateExposureContentHash(
      original.version,
      changed as unknown as JsonValue
    )
  );
});

scenario("hidden expected finding hash invariance", () => {
  const left = sourceFixture() as CandidateScenarioPackageSource & {
    evaluatorPack?: unknown;
  };
  const right = clone(left);
  left.evaluatorPack = { expectedFindings: ["SECRET_EXPECTED_FINDING_SENTINEL_B24"] };
  right.evaluatorPack = { expectedFindings: ["CHANGED_HIDDEN_EXPECTED_FINDING_B24"] };
  assert.equal(
    buildCandidateExposureBundle(left).candidateExposureContentHash,
    buildCandidateExposureBundle(right).candidateExposureContentHash
  );
});

scenario("hidden rubric hash invariance", () => {
  const left = sourceFixture();
  const right = clone(left);
  right.rubricProfile = "CHANGED_SECRET_RUBRIC_B24";
  assert.equal(
    buildCandidateExposureBundle(left).candidateExposureContentHash,
    buildCandidateExposureBundle(right).candidateExposureContentHash
  );
});

scenario("evaluator-only existing test content hash invariance", () => {
  const left = sourceFixture();
  const right = clone(left);
  const rightPack = right.scenarioDataPack as {
    artifacts: Array<{ id: string; content: unknown }>;
  };
  const hidden = rightPack.artifacts.find(
    (item) => item.id === "hidden-existing-test"
  );
  assert.ok(hidden);
  hidden.content = {
    kind: "existing_test_case",
    existingTestCases: [
      {
        testId: "SECRET-TEST",
        expected: "CHANGED_HIDDEN_EXPECTED_RESULT_B24",
        assertion: "CHANGED_SECRET_EXISTING_TEST_ASSERTION_B24",
      },
    ],
  };
  assert.equal(
    buildCandidateExposureBundle(left).candidateExposureContentHash,
    buildCandidateExposureBundle(right).candidateExposureContentHash
  );
});

scenario("candidate-visible repro hash sensitivity", () => {
  const changed = fixtureDto();
  const repro = changed.assessment?.artifacts.find(
    (item) => item.id === "repro-artifact"
  );
  assert.ok(repro);
  (
    repro.content as {
      reproObservations: Array<{ observedBehavior: string }>;
    }
  ).reproObservations[0]!.observedBehavior = "Changed observed behavior.";
  assert.notEqual(bundle().candidateExposureContentHash, bundle(changed).candidateExposureContentHash);
});

scenario("opaque internal reference hash invariance", () => {
  assert.equal(
    bundle(fixtureDto(), "revision-a").candidateExposureContentHash,
    bundle(fixtureDto(), "revision-b").candidateExposureContentHash
  );
});

scenario("timestamp and session token hash invariance", () => {
  const left = sourceFixture();
  const right = clone(left);
  right.scenarioDataPackGenerationMetadata = {
    ...(right.scenarioDataPackGenerationMetadata as object),
    generatedAt: "2030-01-01T00:00:00.000Z",
    sessionToken: "CHANGED_SECRET_SESSION_TOKEN_B24",
  };
  assert.equal(
    buildCandidateExposureBundle(left).candidateExposureContentHash,
    buildCandidateExposureBundle(right).candidateExposureContentHash
  );
});

scenario("bundle version hash sensitivity", () => {
  const result = bundle();
  assert.notEqual(
    result.candidateExposureContentHash,
    computeCandidateExposureContentHash(
      "candidate-exposure-bundle-v2",
      result.exposure as unknown as JsonValue
    )
  );
});

scenario("sentinel leakage absence", () => {
  const serialized = JSON.stringify(buildCandidateExposureBundle(sourceFixture()));
  assert.match(serialized, /Candidate source scenario/);
  for (const sentinel of SECRET_SENTINELS) {
    assert.equal(serialized.includes(sentinel), false, `leaked ${sentinel}`);
  }
  for (const sentinel of [
    "SECRET_EXISTING_TEST_TITLE_B24",
    "SECRET_EXISTING_TEST_FILENAME_B24",
    "SECRET_HIDDEN_EXACT_EXPECTED_RESULT_B24",
  ]) {
    assert.equal(serialized.includes(sentinel), false, `leaked ${sentinel}`);
  }
});

scenario("duplicate reference rejection", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment?.artifacts[1]);
  changed.assessment.artifacts[1].id = "supporting-document";
  assert.throws(
    () => bundle(changed),
    (error: unknown) =>
      error instanceof CandidateExposureBundleError &&
      error.code === "DUPLICATE_REFERENCE"
  );
});

scenario("unknown artifact fail-closed", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment?.artifacts[0]);
  changed.assessment.artifacts[0].type = "unknown_artifact" as CandidateArtifactDto["type"];
  assert.throws(
    () => bundle(changed),
    (error: unknown) =>
      error instanceof CandidateExposureBundleError &&
      error.code === "UNKNOWN_ARTIFACT"
  );
});

scenario("candidate-visible existing test fail-closed", () => {
  const changed = fixtureDto();
  assert.ok(changed.assessment?.artifacts[0]);
  changed.assessment.artifacts[0] = artifact({
    id: "forbidden-existing-test",
    type: "existing_test_case",
    subtype: "existing_test_case",
    content: {
      kind: "existing_test_case",
      existingTestCases: [{ testId: "T-1", expected: "hidden" }],
    },
  });
  assert.throws(
    () => bundle(changed),
    (error: unknown) =>
      error instanceof CandidateExposureBundleError &&
      error.code === "FORBIDDEN_ARTIFACT"
  );
});

scenario("malformed download representation fail-closed", () => {
  const changed = fixtureDto();
  const data = changed.assessment?.artifacts.find(
    (item) => item.id === "data-artifact"
  );
  assert.ok(data);
  data.content = { columns: [], rows: [] };
  assert.throws(
    () => bundle(changed),
    (error: unknown) =>
      error instanceof CandidateExposureBundleError &&
      error.code === "MALFORMED_DOWNLOAD"
  );
});

scenario("non-JSON value fail-closed", () => {
  const changed = fixtureDto();
  const stateCards = changed.assessment?.artifacts.find(
    (item) => item.id === "state-cards-artifact"
  );
  assert.ok(stateCards);
  stateCards.content = new Date() as unknown;
  assert.throws(
    () => bundle(changed),
    (error: unknown) =>
      error instanceof CandidateExposureBundleError &&
      error.code === "NON_JSON_VALUE"
  );
});

scenario("bundle immutability and detached input", () => {
  const dto = fixtureDto();
  const before = clone(dto);
  const result = bundle(dto);
  assert.deepEqual(dto, before);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.exposure), true);
  assert.equal(Object.isFrozen(result.exposure.artifacts), true);
  assert.equal(Object.isFrozen(result.exposure.artifacts[0]), true);
  assert.notEqual(result.exposure.transport.payload, dto);
});

scenario("runtime schema validation", () => {
  const changed = clone(bundle()) as unknown as {
    candidateExposureContentHash: string;
  };
  changed.candidateExposureContentHash = "0".repeat(64);
  assert.equal(candidateExposureBundleSchema.safeParse(changed).success, false);
});

scenario("download integrity runtime validation", () => {
  const changed = clone(bundle()) as unknown as {
    exposure: {
      downloads: Array<{
        representation: { availability: string; byteLength: number };
      }>;
    };
    candidateExposureContentHash: string;
  };
  const available = changed.exposure.downloads.find(
    (item) => item.representation.availability === "available"
  );
  assert.ok(available);
  available.representation.byteLength += 1;
  assert.equal(candidateExposureBundleSchema.safeParse(changed).success, false);
});

scenario("no candidate PII or session token", () => {
  const serialized = JSON.stringify(buildCandidateExposureBundle(sourceFixture()));
  assert.doesNotMatch(serialized, /candidate-secret@example\.test/);
  assert.doesNotMatch(serialized, /Secret Candidate Name/);
  assert.doesNotMatch(serialized, /SECRET_SESSION_TOKEN_B24/);
  assert.doesNotMatch(serialized, /SECRET_SIGNED_URL_TOKEN_B24/);
});

scenario("no candidate API shape change", () => {
  const source = sourceFixture();
  const dtoBefore = buildCandidateScenarioPackageDto(source);
  buildCandidateExposureBundle(source);
  const dtoAfter = buildCandidateScenarioPackageDto(source);
  assert.deepEqual(dtoAfter, dtoBefore);
  assert.deepEqual(Object.keys(dtoAfter).sort(), Object.keys(dtoBefore).sort());
});

scenario("canonical JSON object keys and array order", () => {
  assert.equal(
    canonicalCandidateExposureJson({ z: 1, a: [2, 1] }),
    '{"a":[2,1],"z":1}'
  );
});

scenario("known stable fixture hash", () => {
  assert.equal(
    bundle().candidateExposureContentHash,
    "46d3ff995e8c8a2e6156b5afe3e85b26a75e3a13e7ea527726f50817c9967bd2"
  );
});

scenario("server-only explicit production boundary", () => {
  const source = readFileSync("lib/candidate-exposure-bundle.ts", "utf8");
  assert.match(source, /^import "server-only";/);
  assert.match(source, /buildCandidateScenarioPackageDto\(source\)/);
  assert.doesNotMatch(source, /@prisma|PrismaClient|fetch\(|openai|anthropic/i);
});

assert.ok(scenarios.length >= 25, `expected at least 25 scenarios, got ${scenarios.length}`);
console.log(`candidate exposure bundle: ${scenarios.length} scenarios passed`);
