import assert from "node:assert/strict";
import {
  access,
  mkdtemp,
  readFile,
  rm,
  stat,
  symlink,
} from "node:fs/promises";
import { join } from "node:path";
import { getJobIntelligenceConfig } from "../lib/job-intelligence/config";
import {
  LIVE_LANE_PLANS,
  MAX_LIVE_REQUESTS,
  N1_SINGLE_LANE_LIVE_REQUEST_BUDGET,
  N1_REQUIRED_ACCEPTANCE_STAGES,
  N1_PRODUCTION_MAX_OUTPUT_TOKENS,
  N5_REQUIRED_ACCEPTANCE_STAGES,
  assertDiagnosticClassificationConsistencyForTest,
  assertReportDoesNotContainSecret,
  buildLaneRequestBodyForTest,
  classifyLaneAcceptanceForTest,
  createLiveNetworkGuard,
  runSmoke,
  validateN1FixtureOutputForTest,
  validateN5FixtureOutputForTest,
  type SmokeLaneId,
} from "./openai-live-model-smoke";
import {
  safeDiagnosticPreview,
  toSafeDeterministicDiagnosticIssue,
  validateLiveSmokeDiagnosticDir,
  writeLiveSmokeDiagnosticCapsule,
  type SafeDeterministicDiagnosticIssue,
  type SafeDiagnosticStage,
} from "./openai-live-model-smoke-diagnostics";
import { buildValidAiWorkPackOutput } from "./scenario-work-pack-ai-fixtures";

async function main() {
  await assertDryRunRequiresBothLocks();
  await assertSingleLaneDryRunAndProductionCompatibleN1Cap();
  await assertScenarioRouteTestModeBlocksLive();
  await assertEndpointMethodAndLaneBudgets();
  assertN1ProductionAcceptanceAndFalsePassGuards();
  assertN1DeterministicDiagnosticAdapter();
  assertN5DiagnosticStageSeparation();
  assertN5FalsePassGuards();
  await assertN1DiagnosticCapsuleSecurity();
  await assertDiagnosticCapsuleSecurity();
  await assertN1LiveDiagnosticIntegration();
  assertSecretRedaction();
  assertN1RealCompanyConflictGuard();
  console.log(
    "openai-live-model-smoke.test.ts PASS (network calls: 0; N1 diagnostic capsule: PASS; N1 false-PASS guards: PASS)"
  );
}

function assertN5DiagnosticStageSeparation() {
  const validOutput = buildValidAiWorkPackOutput();
  const validation = validateN5FixtureOutputForTest(validOutput);
  assert.equal(validation.schemaPassed, true);
  assert.equal(validation.validatorPassed, true);
  assert.equal(validation.mechanicalCatalogPassed, true);
  assert.ok(validation.diagnosticTree);
  const stages = new Map(
    validation.diagnosticTree.stages.map((stage) => [
      stage.stage,
      stage,
    ])
  );
  assert.deepEqual(
    validation.diagnosticTree.stages.map((stage) => stage.stage),
    [...N5_REQUIRED_ACCEPTANCE_STAGES]
  );
  for (const stage of validation.diagnosticTree.stages) {
    assert.equal(stage.status, "PASS", `${stage.stage} must pass`);
    assert.ok(stage.safeSummary);
  }
  assert.equal(
    stages.get("candidate_exposure_bundle")?.status,
    "PASS"
  );
  assert.equal(stages.get("publishability")?.status, "PASS");
  assert.equal(
    classifyLaneAcceptanceForTest(
      "N5",
      validation.diagnosticTree.stages
    ),
    "PASS_LIVE"
  );
  for (const issue of validation.diagnosticTree.boundaryIssues) {
    assert.ok(issue.artifactId);
    assert.ok(issue.artifactType);
    assert.ok(issue.code);
    assert.ok(issue.issueClass);
    assert.ok(issue.registrySource);
  }

  const failingOutput = buildValidAiWorkPackOutput();
  const tableArtifact = failingOutput.artifacts[0];
  tableArtifact.content.columns.push({
    id: "severity",
    label: "Severity",
    description: "Synthetic severity label.",
  });
  for (const row of tableArtifact.content.rows) {
    // rows birleşim tipi: hücre listeli satır VEYA düz kayıt satırı.
    // Bu fixture ilkini üretiyor; daraltmayı açıkça yapıyoruz.
    if (!("cells" in row)) continue;
    row.cells.push({ columnId: "severity", cellValue: "high" });
  }
  const failingValidation =
    validateN5FixtureOutputForTest(failingOutput);
  assert.equal(failingValidation.schemaPassed, true);
  assert.equal(failingValidation.validatorPassed, false);
  assert.equal(
    failingValidation.safeFailureCode,
    "CANDIDATE_ARTIFACT_BOUNDARY_INVALID"
  );
  assert.equal(
    failingValidation.diagnosticTree?.firstFailingStage,
    "compiler"
  );
  const failingStages = new Map(
    failingValidation.diagnosticTree?.stages.map((stage) => [
      stage.stage,
      stage,
    ])
  );
  assert.equal(
    failingStages.get("candidate_boundary")?.status,
    "FAIL"
  );
  assert.equal(
    failingStages.get("compiler")?.status,
    "FAIL"
  );
  assert.equal(
    failingStages.get("candidate_exposure_bundle")?.status,
    "NOT_REACHED"
  );
  const issue = failingValidation.diagnosticTree?.boundaryIssues[0];
  assert.equal(issue?.code, "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED");
  assert.equal(issue?.artifactId, "art_usage_table");
  assert.equal(issue?.artifactType, "data_table");
  assert.equal(issue?.fieldPath, "columns.5");
  assert.equal(issue?.registryStatus, "established");
  assert.equal(issue?.candidateAvailability, "conditional");
}

function assertN1ProductionAcceptanceAndFalsePassGuards() {
  const valid = validateN1FixtureOutputForTest(buildValidN1Output());
  assert.equal(valid.schemaPassed, true);
  assert.equal(
    valid.evidenceValidationPassed,
    true,
    JSON.stringify(valid.diagnosticTree)
  );
  assert.equal(valid.deterministicFactsPassed, true);
  assert.equal(valid.productionValidationReportPassed, true);
  assert.equal(valid.finalProductionAcceptancePassed, true);
  assert.ok(valid.diagnosticTree);
  assert.deepEqual(
    valid.diagnosticTree.stages.map((stage) => stage.stage),
    [...N1_REQUIRED_ACCEPTANCE_STAGES]
  );
  assert.equal(
    classifyLaneAcceptanceForTest("N1", valid.diagnosticTree.stages),
    "PASS_LIVE"
  );

  const invalidEvidenceOutput = buildValidN1Output();
  invalidEvidenceOutput.roleFrame.explicitTitle.evidence[0].sourceSpanId =
    "S9999";
  const invalidEvidence =
    validateN1FixtureOutputForTest(invalidEvidenceOutput);
  assert.equal(invalidEvidence.schemaPassed, true);
  assert.equal(invalidEvidence.evidenceValidationPassed, false);
  assert.equal(invalidEvidence.finalProductionAcceptancePassed, false);
  assert.notEqual(
    classifyLaneAcceptanceForTest(
      "N1",
      invalidEvidence.diagnosticTree?.stages ?? []
    ),
    "PASS_LIVE"
  );

  const schemaPassEvidenceNotReached = passStages(
    N1_REQUIRED_ACCEPTANCE_STAGES
  ).map((stage) =>
    stage.stage === "evidence_validation"
      ? { ...stage, status: "NOT_REACHED" as const }
      : stage
  );
  assert.equal(
    classifyLaneAcceptanceForTest("N1", schemaPassEvidenceNotReached),
    "RUNNER_ACCEPTANCE_INCOMPLETE"
  );

  const evidenceFail = passStages(N1_REQUIRED_ACCEPTANCE_STAGES).map(
    (stage) =>
      stage.stage === "evidence_validation"
        ? { ...stage, status: "FAIL" as const }
        : stage
  );
  assert.equal(
    classifyLaneAcceptanceForTest("N1", evidenceFail),
    "ACCESS_PASS_SCHEMA_FAIL"
  );

  const deterministicNotReached = passStages(
    N1_REQUIRED_ACCEPTANCE_STAGES
  ).map((stage) =>
    stage.stage === "deterministic_facts"
      ? { ...stage, status: "NOT_REACHED" as const }
      : stage
  );
  assert.equal(
    classifyLaneAcceptanceForTest("N1", deterministicNotReached),
    "RUNNER_ACCEPTANCE_INCOMPLETE"
  );

  const deterministicFailWithoutIssues = passStages(
    N1_REQUIRED_ACCEPTANCE_STAGES
  ).map((stage) =>
    ["deterministic_facts", "final_production_acceptance"].includes(
      stage.stage
    )
      ? { ...stage, status: "FAIL" as const }
      : stage
  );
  assert.equal(
    classifyLaneAcceptanceForTest(
      "N1",
      deterministicFailWithoutIssues,
      []
    ),
    "RUNNER_ACCEPTANCE_INCOMPLETE"
  );

  const missing = passStages(N1_REQUIRED_ACCEPTANCE_STAGES).filter(
    (stage) => stage.stage !== "deterministic_facts"
  );
  const unknown = [
    ...passStages(N1_REQUIRED_ACCEPTANCE_STAGES),
    testStage("unknown_n1_stage", "PASS"),
  ];
  const duplicate = [
    ...passStages(N1_REQUIRED_ACCEPTANCE_STAGES),
    testStage("json_parse", "PASS"),
  ];
  for (const inconsistentStages of [missing, unknown, duplicate]) {
    assert.equal(
      classifyLaneAcceptanceForTest("N1", inconsistentStages),
      "RUNNER_ACCEPTANCE_INCOMPLETE"
    );
  }

  assert.throws(
    () =>
      assertDiagnosticClassificationConsistencyForTest(
        "N1",
        "PASS_LIVE",
        deterministicFailWithoutIssues
      ),
    /PASS_LIVE cannot coexist/
  );
}

function assertN1DeterministicDiagnosticAdapter() {
  const output = buildValidN1Output();
  output.employment.location = {
    value: "Berlin",
    status: "explicit",
    confidence: 0.9,
    evidence: [],
    requiresCompanyApproval: false,
  };
  const validation = validateN1FixtureOutputForTest(output);
  assert.equal(validation.schemaPassed, true);
  assert.equal(validation.evidenceValidationPassed, true);
  assert.equal(validation.deterministicFactsPassed, false);
  assert.equal(validation.finalProductionAcceptancePassed, false);
  assert.equal(validation.deterministicDiagnosticComplete, true);
  assert.equal(validation.diagnosticTree?.firstFailingStage, "deterministic_facts");
  assert.equal(validation.deterministicIssues?.length, 1);
  const issue = validation.deterministicIssues?.[0];
  assert.equal(issue?.code, "JOB_INTELLIGENCE_DETERMINISTIC_LOCATION_CONFLICT");
  assert.equal(
    issue?.ruleId,
    "job_intelligence.deterministic.location.source_consistency.v1"
  );
  assert.equal(issue?.path, "$.employment.location.value");
  assert.equal(issue?.field, "location");
  assert.deepEqual(issue?.evidenceRefs, []);
  assert.equal(issue?.expectedValueClass, "NULL");
  assert.equal(issue?.actualValueClass, "STRING");
  assert.equal(issue?.safeExpectedPreview, "NULL");
  assert.equal(issue?.safeActualPreview, "Berlin");
  assert.equal(issue?.firstFailingStage, "deterministic_facts");
  assert.equal(issue?.diagnosticCompleteness, "COMPLETE");
  assert.equal(
    classifyLaneAcceptanceForTest(
      "N1",
      validation.diagnosticTree?.stages ?? [],
      validation.deterministicIssues
    ),
    "ACCESS_PASS_SCHEMA_FAIL"
  );

  const missingPath = toSafeDeterministicDiagnosticIssue({
    field: "technology:synthetic",
    evidenceRefs: ["S0003"],
    expectedValue: "TypeScript",
    actualValue: "SyntheticTool",
  });
  assert.equal(missingPath.path, undefined);
  assert.equal(missingPath.relatedOutputField, undefined);
  assert.equal(missingPath.diagnosticCompleteness, "MISSING_PATH");

  const preview = safeDiagnosticPreview(
    `line one\nBearer secret-token-value ${"x".repeat(260)}`
  );
  assert.ok(preview.length <= 200);
  assert.doesNotMatch(preview, /secret-token-value/);
  assert.match(preview, /Bearer \[REDACTED\]/);
}

function assertN5FalsePassGuards() {
  const allPass = passStages(N5_REQUIRED_ACCEPTANCE_STAGES);
  assert.equal(
    classifyLaneAcceptanceForTest("N5", allPass),
    "PASS_LIVE"
  );

  for (const stageName of [
    "candidate_exposure_bundle",
    "publishability",
  ] as const) {
    const incomplete = allPass.map((stage) =>
      stage.stage === stageName
        ? { ...stage, status: "NOT_REACHED" as const }
        : stage
    );
    assert.equal(
      classifyLaneAcceptanceForTest("N5", incomplete),
      "RUNNER_ACCEPTANCE_INCOMPLETE"
    );
  }

  const projectionPassBundleNotReached = allPass.map((stage) =>
    stage.stage === "candidate_exposure_bundle"
      ? { ...stage, status: "NOT_REACHED" as const }
      : stage
  );
  assert.equal(
    classifyLaneAcceptanceForTest(
      "N5",
      projectionPassBundleNotReached
    ),
    "RUNNER_ACCEPTANCE_INCOMPLETE"
  );

  const missing = allPass.filter(
    (stage) => stage.stage !== "publishability"
  );
  assert.equal(
    classifyLaneAcceptanceForTest("N5", missing),
    "RUNNER_ACCEPTANCE_INCOMPLETE"
  );

  const unknown = [
    ...allPass,
    testStage("unknown_acceptance_stage", "PASS"),
  ];
  assert.equal(
    classifyLaneAcceptanceForTest("N5", unknown),
    "RUNNER_ACCEPTANCE_INCOMPLETE"
  );

  const duplicate = [...allPass, allPass[0]];
  assert.equal(
    classifyLaneAcceptanceForTest("N5", duplicate),
    "RUNNER_ACCEPTANCE_INCOMPLETE"
  );

  assert.throws(
    () =>
      assertDiagnosticClassificationConsistencyForTest(
        "N5",
        "PASS_LIVE",
        projectionPassBundleNotReached
      ),
    /PASS_LIVE cannot coexist/
  );

  const compilerOnly = allPass.map((stage) =>
    [
      "candidate_projection",
      "candidate_exposure_bundle",
      "final_validation",
      "publishability",
    ].includes(stage.stage)
      ? { ...stage, status: "NOT_REACHED" as const }
      : stage
  );
  assert.equal(
    classifyLaneAcceptanceForTest("N5", compilerOnly),
    "RUNNER_ACCEPTANCE_INCOMPLETE"
  );
}

function assertN1RealCompanyConflictGuard() {
  const conflictingCompanyOutput = buildValidN1Output();
  conflictingCompanyOutput.company.postingCompanyName.value =
    "Different Company";
  const conflictingCompany =
    validateN1FixtureOutputForTest(conflictingCompanyOutput);
  assert.equal(conflictingCompany.schemaPassed, true);
  assert.equal(conflictingCompany.evidenceValidationPassed, true);
  assert.notEqual(
    conflictingCompany.deterministicIssues?.find(
      (issue) =>
        issue.code ===
        "JOB_INTELLIGENCE_DETERMINISTIC_COMPANYNAME_CONFLICT"
    ),
    undefined
  );
  assert.equal(conflictingCompany.deterministicFactsPassed, false);
  assert.equal(conflictingCompany.finalProductionAcceptancePassed, false);
}

function passStages(
  stageNames: readonly string[]
): SafeDiagnosticStage[] {
  return stageNames.map((stage) => testStage(stage, "PASS"));
}

function testStage(
  stage: string,
  status: SafeDiagnosticStage["status"]
): SafeDiagnosticStage {
  return {
    stage,
    status,
    safeSummary: `Synthetic offline ${stage} ${status}.`,
  };
}

function buildValidN1Output() {
  const quote =
    "NEDA Smoke Labs is hiring a Mid Backend Developer.";
  const evidence = {
    sourceSpanId: "S0002",
    quote,
    rationale: "Synthetic exact evidence.",
  };
  const textField = (value: string | null, evidenceItems: typeof evidence[] = []) => ({
    value,
    status: value ? ("explicit" as const) : ("missing" as const),
    confidence: value ? 0.9 : 0,
    evidence: evidenceItems,
    requiresCompanyApproval: false,
  });
  return {
    schemaVersion: "job-intelligence-v2",
    detectedLanguage: "en",
    conciseSummary: "Synthetic backend role.",
    company: {
      postingCompanyName: textField("NEDA Smoke Labs", [evidence]),
      sector: textField(null),
      productType: textField(null),
      targetUsers: {
        values: [],
        status: "missing",
        confidence: 0,
        evidence: [],
        requiresCompanyApproval: false,
      },
      companyDescription: textField(null),
      accountCompanyConflict: {
        hasConflict: false,
        description: null,
        evidence: [],
      },
    },
    employment: {
      jobType: textField(null),
      contractType: textField(null),
      location: textField(null),
      workModel: textField(null),
      compensation: {
        minimum: null,
        maximum: null,
        currency: null,
        period: null,
        grossOrNet: "unknown",
        status: "missing",
        confidence: 0,
        evidence: [],
      },
    },
    roleFrame: {
      explicitTitle: textField("Mid Backend Developer", [evidence]),
      primaryRole: {
        canonicalLabel: "backend_developer",
        displayLabel: "Mid Backend Developer",
        roleFamily: "backend",
        specialization: null,
        confidence: 0.9,
        evidence: [evidence],
      },
      alternativeRoles: [],
      seniority: {
        suggestedBand: "mid",
        alternatives: [],
        confidence: 0.9,
        evidence: [evidence],
        requiresCompanyApproval: false,
      },
      primaryResponsibilities: [],
      implementationSurfaces: [],
      supportSignals: [],
      preferredDepth: [],
      domainContext: [],
      avoidAsPrimary: [],
    },
    skills: {
      core: [],
      supporting: [],
      preferred: [],
      notAssessmentCritical: [],
      alternativeGroups: [],
    },
    scenarioGuidance: {
      recommendedFormats: [],
      focusAreas: [],
      avoidAreas: [],
      artifactSuggestions: [],
    },
    contradictions: [],
    missingCriticalInformation: [],
    clarificationQuestions: [],
    readiness: "draft_allowed",
  };
}

async function assertSingleLaneDryRunAndProductionCompatibleN1Cap() {
  let fetchCalls = 0;
  const dryRun = await runSmoke({
    argv: ["--lane", "N1"],
    env: {},
    nativeFetch: async () => {
      fetchCalls += 1;
      throw new Error("single-lane dry-run must not fetch");
    },
  });
  assert.equal(dryRun.mode, "DRY_RUN");
  assert.deepEqual(
    dryRun.plannedLanes.map((lane) => lane.id),
    ["N1"]
  );
  assert.equal(
    dryRun.plannedLanes[0]?.fixtureInputHash,
    "c745c8337d222d969486066084b4f186cf6f1a980613227e632dc23d55e73be5"
  );
  assert.equal(fetchCalls, 0);

  const productionConfig = getJobIntelligenceConfig({});
  assert.equal(productionConfig.maxOutputTokens, 25_000);
  assert.equal(
    N1_PRODUCTION_MAX_OUTPUT_TOKENS,
    productionConfig.maxOutputTokens
  );
  const n1Plan = LIVE_LANE_PLANS.find((plan) => plan.id === "N1");
  assert.ok(n1Plan);
  assert.equal(n1Plan.maxOutputTokens, productionConfig.maxOutputTokens);
  assert.equal(n1Plan.model, "gpt-5.4-mini-2026-03-17");
  assert.equal(n1Plan.reasoningEffort, "medium");

  const requestBody = buildLaneRequestBodyForTest("N1");
  assert.equal(
    requestBody.max_output_tokens,
    productionConfig.maxOutputTokens
  );
  assert.equal(requestBody.model, "gpt-5.4-mini-2026-03-17");
  assert.deepEqual(requestBody.reasoning, { effort: "medium" });
  assert.equal(requestBody.store, false);
  assert.equal(requestBody.stream, false);
}

async function assertDryRunRequiresBothLocks() {
  let fetchCalls = 0;
  const fakeFetch: typeof fetch = async () => {
    fetchCalls += 1;
    throw new Error("dry-run must not fetch");
  };
  const missingCli = await runSmoke({
    argv: [],
    env: { NEDA_ALLOW_LIVE_MODEL_SMOKE: "1" },
    nativeFetch: fakeFetch,
  });
  const missingEnv = await runSmoke({
    argv: ["--live"],
    env: {},
    nativeFetch: fakeFetch,
  });
  assert.equal(missingCli.mode, "DRY_RUN");
  assert.equal(missingEnv.mode, "DRY_RUN");
  assert.equal(fetchCalls, 0);
  assert.deepEqual(
    missingCli.plannedLanes.map((lane) => [
      lane.id,
      lane.model,
      lane.reasoningEffort,
    ]),
    [
      ["N1", "gpt-5.4-mini-2026-03-17", "medium"],
      ["N3", "gpt-5.6-terra", "medium"],
      ["N4", "gpt-5.4-mini-2026-03-17", "medium"],
      ["N5", "gpt-5.6-terra", "medium"],
    ]
  );
}

async function assertScenarioRouteTestModeBlocksLive() {
  let fetchCalls = 0;
  const result = await runSmoke({
    argv: ["--live"],
    env: {
      NEDA_ALLOW_LIVE_MODEL_SMOKE: "1",
      NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
      OPENAI_API_KEY: "synthetic-never-used",
    },
    nativeFetch: async () => {
      fetchCalls += 1;
      throw new Error("test mode must block before fetch");
    },
  });
  assert.equal(result.mode, "BLOCKED");
  assert.equal(result.safeBlockReason, "LIVE_BLOCKED_SCENARIO_ROUTE_TEST_MODE");
  assert.equal(fetchCalls, 0);
}

async function assertEndpointMethodAndLaneBudgets() {
  let nativeCalls = 0;
  const observedRedirects: Array<RequestRedirect | undefined> = [];
  const nativeFetch: typeof fetch = async (_input, init) => {
    nativeCalls += 1;
    observedRedirects.push(init?.redirect);
    return new Response(
      JSON.stringify({
        id: `offline-${nativeCalls}`,
        model: "offline",
        status: "completed",
        output_text: "{}",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const wrongHostGuard = createLiveNetworkGuard(nativeFetch);
  await assert.rejects(
    wrongHostGuard.runInLane("N1", () =>
      wrongHostGuard.fetch(
        "https://example.invalid/v1/responses",
        requestInit("N1")
      )
    ),
    /exact OpenAI Responses API endpoint/
  );
  assert.equal(nativeCalls, 0);

  const wrongMethodGuard = createLiveNetworkGuard(nativeFetch);
  await assert.rejects(
    wrongMethodGuard.runInLane("N1", () =>
      wrongMethodGuard.fetch("https://api.openai.com/v1/responses", {
        ...requestInit("N1"),
        method: "GET",
      })
    ),
    /Only POST/
  );
  assert.equal(nativeCalls, 0);

  const perLaneGuard = createLiveNetworkGuard(nativeFetch);
  await perLaneGuard.runInLane("N1", () =>
    perLaneGuard.fetch(
      "https://api.openai.com/v1/responses",
      requestInit("N1")
    )
  );
  await assert.rejects(
    perLaneGuard.runInLane("N1", () =>
      perLaneGuard.fetch(
        "https://api.openai.com/v1/responses",
        requestInit("N1")
      )
    ),
    /already consumed/
  );
  assert.equal(nativeCalls, 1);

  const globalGuard = createLiveNetworkGuard(nativeFetch);
  for (const plan of LIVE_LANE_PLANS) {
    await globalGuard.runInLane(plan.id, () =>
      globalGuard.fetch(
        "https://api.openai.com/v1/responses",
        requestInit(plan.id)
      )
    );
  }
  assert.equal(globalGuard.snapshot().openAiResponsesRequests, MAX_LIVE_REQUESTS);
  await assert.rejects(
    globalGuard.runInLane("N1", () =>
      globalGuard.fetch(
        "https://api.openai.com/v1/responses",
        requestInit("N1")
      )
    ),
    /absolute live request budget/
  );
  assert.equal(nativeCalls, 1 + MAX_LIVE_REQUESTS);

  const beforeN1TaskGuardCalls = nativeCalls;
  const n1TaskGuard = createLiveNetworkGuard(
    nativeFetch,
    N1_SINGLE_LANE_LIVE_REQUEST_BUDGET
  );
  await n1TaskGuard.runInLane("N1", () =>
    n1TaskGuard.fetch(
      "https://api.openai.com/v1/responses",
      requestInit("N1")
    )
  );
  await assert.rejects(
    n1TaskGuard.runInLane("N3", () =>
      n1TaskGuard.fetch(
        "https://api.openai.com/v1/responses",
        requestInit("N3")
      )
    ),
    /absolute live request budget/
  );
  assert.equal(nativeCalls, beforeN1TaskGuardCalls + 1);
  assert.ok(observedRedirects.every((redirect) => redirect === "error"));
}

async function assertN1DiagnosticCapsuleSecurity() {
  const parent = await mkdtemp("/private/tmp/neda-n1-smoke-capsule-test-");
  const dryRunTarget = join(parent, "dry-run-capsule");
  const deterministicIssue: SafeDeterministicDiagnosticIssue =
    toSafeDeterministicDiagnosticIssue({
      field: "location",
      path: "$.employment.location.value",
      evidenceRefs: [],
      expectedValue: null,
      actualValue: "Berlin",
    });
  const capsuleStages = passStages(
    N1_REQUIRED_ACCEPTANCE_STAGES
  ).map((stage) => {
    if (stage.stage === "deterministic_facts") {
      return {
        ...stage,
        status: "FAIL" as const,
        safeFailureCode:
          "JOB_INTELLIGENCE_DETERMINISTIC_FACTS_INVALID",
        issueCount: 1,
        safeSummary: "Synthetic deterministic fact conflict.",
      };
    }
    if (stage.stage === "final_production_acceptance") {
      return {
        ...stage,
        status: "FAIL" as const,
        safeFailureCode:
          "JOB_INTELLIGENCE_PRODUCTION_ACCEPTANCE_FAILED",
        issueCount: 1,
        safeSummary: "Synthetic production acceptance failure.",
      };
    }
    return stage;
  });

  try {
    const dryRun = await runSmoke({
      argv: [
        "--lane",
        "N1",
        "--diagnostic-dir",
        dryRunTarget,
      ],
      env: {},
      nativeFetch: async () => {
        throw new Error("N1 diagnostic dry-run must not fetch");
      },
    });
    assert.equal(dryRun.mode, "DRY_RUN");
    assert.equal(
      dryRun.plannedLanes[0]?.fixtureInputHash,
      "c745c8337d222d969486066084b4f186cf6f1a980613227e632dc23d55e73be5"
    );
    await assert.rejects(access(dryRunTarget));

    const target = join(parent, "written-capsule");
    const result = await writeLiveSmokeDiagnosticCapsule({
      diagnosticDir: target,
      laneId: "N1",
      fixtureId: "SYNTHETIC_TEST_DATA_N1_V2",
      fixtureInputHash: "a".repeat(64),
      requestedModel: "gpt-5.4-mini-2026-03-17",
      reasoningEffort: "medium",
      maxOutputTokens: 25_000,
      providerModel: "gpt-5.4-mini-2026-03-17",
      responseStatus: "completed",
      responseId: "resp_synthetic_n1_offline",
      outputSha256: "b".repeat(64),
      finalClassification: "ACCESS_PASS_SCHEMA_FAIL",
      productionAcceptancePassed: false,
      requiredStageIds: N1_REQUIRED_ACCEPTANCE_STAGES,
      parsedSyntheticOutput: {
        schemaVersion: "job-intelligence-v2",
        employment: { location: { value: "Berlin" } },
      },
      diagnosticTree: {
        firstFailingStage: "deterministic_facts",
        stages: capsuleStages,
        boundaryIssues: [],
        deterministicIssues: [deterministicIssue],
      },
    });

    assert.equal(result.parsedSyntheticOutputRetained, true);
    assert.equal((await stat(result.directory)).mode & 0o777, 0o700);
    assert.equal((await stat(result.capsulePath)).mode & 0o777, 0o600);
    assert.ok(result.parsedSyntheticOutputPath);
    assert.equal(
      (await stat(result.parsedSyntheticOutputPath)).mode & 0o777,
      0o600
    );

    const capsuleText = await readFile(result.capsulePath, "utf8");
    const capsule = JSON.parse(capsuleText);
    assert.equal(capsule.dataClassification, "SYNTHETIC_TEST_DATA");
    assert.equal(capsule.laneId, "N1");
    assert.equal(capsule.reasoningEffort, "medium");
    assert.equal(capsule.maxOutputTokens, 25_000);
    assert.equal(capsule.deterministicIssueCount, 1);
    assert.equal(capsule.firstFailingStage, "deterministic_facts");
    assert.equal(capsule.productionAcceptanceResult, "FAIL");
    assert.equal(capsule.rawProviderOutput.retained, false);
    assert.equal(capsule.secretScan.status, "PASS");
    assert.equal(
      capsule.deterministicIssues[0].path,
      "$.employment.location.value"
    );
    assert.equal(
      capsule.deterministicDiagnosticConsistency,
      "COMPLETE"
    );
    assert.doesNotMatch(
      capsuleText,
      /"authorization"\s*:|Bearer\s+[A-Za-z0-9]|"apiKey"\s*:|"systemPrompt"\s*:|"userPrompt"\s*:/i
    );

    const incompleteResult = await writeLiveSmokeDiagnosticCapsule({
      diagnosticDir: join(parent, "empty-issue-capsule"),
      laneId: "N1",
      fixtureId: "SYNTHETIC_TEST_DATA_N1_V2",
      fixtureInputHash: "a".repeat(64),
      requestedModel: "gpt-5.4-mini-2026-03-17",
      reasoningEffort: "medium",
      maxOutputTokens: 25_000,
      outputSha256: "b".repeat(64),
      finalClassification: "RUNNER_ACCEPTANCE_INCOMPLETE",
      productionAcceptancePassed: false,
      requiredStageIds: N1_REQUIRED_ACCEPTANCE_STAGES,
      diagnosticTree: {
        firstFailingStage: "deterministic_facts",
        stages: capsuleStages,
        boundaryIssues: [],
        deterministicIssues: [],
      },
    });
    const incompleteCapsule = JSON.parse(
      await readFile(incompleteResult.capsulePath, "utf8")
    );
    assert.equal(incompleteCapsule.deterministicIssueCount, 0);
    assert.equal(
      incompleteCapsule.deterministicDiagnosticConsistency,
      "INCOMPLETE_EMPTY_ISSUE_LIST"
    );

    await assert.rejects(
      writeLiveSmokeDiagnosticCapsule({
        diagnosticDir: join(parent, "conflicting-n1-capsule"),
        laneId: "N1",
        fixtureId: "SYNTHETIC_TEST_DATA_N1_V2",
        fixtureInputHash: "a".repeat(64),
        requestedModel: "gpt-5.4-mini-2026-03-17",
        reasoningEffort: "medium",
        maxOutputTokens: 25_000,
        outputSha256: "b".repeat(64),
        finalClassification: "PASS_LIVE",
        productionAcceptancePassed: true,
        requiredStageIds: N1_REQUIRED_ACCEPTANCE_STAGES,
        diagnosticTree: {
          firstFailingStage: "deterministic_facts",
          stages: capsuleStages,
          boundaryIssues: [],
          deterministicIssues: [deterministicIssue],
        },
      }),
      /DIAGNOSTIC_CLASSIFICATION_CONFLICT/
    );

    await assert.rejects(
      validateLiveSmokeDiagnosticDir("relative/capsule"),
      /MUST_BE_ABSOLUTE/
    );
    await assert.rejects(
      validateLiveSmokeDiagnosticDir(
        join(process.cwd(), "forbidden-n1-capsule")
      ),
      /OUTSIDE_ALLOWED_TEMP_ROOT/
    );
    await assert.rejects(
      validateLiveSmokeDiagnosticDir(
        join(process.env.HOME ?? "/Users", "forbidden-n1-capsule")
      ),
      /OUTSIDE_ALLOWED_TEMP_ROOT/
    );
    await assert.rejects(
      validateLiveSmokeDiagnosticDir("/etc/forbidden-n1-capsule"),
      /OUTSIDE_ALLOWED_TEMP_ROOT/
    );
    const symlinkParent = join(parent, "repo-symlink");
    await symlink(process.cwd(), symlinkParent);
    await assert.rejects(
      validateLiveSmokeDiagnosticDir(
        join(symlinkParent, "escaped-capsule")
      ),
      /OUTSIDE_ALLOWED_TEMP_ROOT/
    );
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

async function assertDiagnosticCapsuleSecurity() {
  const parent = await mkdtemp("/private/tmp/neda-smoke-capsule-test-");
  const dryRunTarget = join(parent, "dry-run-capsule");
  const dryRun = await runSmoke({
    argv: [
      "--lane",
      "N5",
      "--diagnostic-dir",
      dryRunTarget,
    ],
    env: {},
    nativeFetch: async () => {
      throw new Error("diagnostic dry-run must not fetch");
    },
  });
  assert.equal(dryRun.mode, "DRY_RUN");
  assert.equal(
    dryRun.plannedLanes[0]?.fixtureInputHash,
    "8d7d34b7daa333f240f995730e3e30bad3e9f7ca2922ce8b6105fe2935f823e9"
  );
  await assert.rejects(access(dryRunTarget));

  const target = join(parent, "written-capsule");
  try {
    const capsuleStages = passStages(N5_REQUIRED_ACCEPTANCE_STAGES).map(
      (stage) => {
        if (stage.stage === "candidate_boundary") {
          return {
            ...stage,
            status: "FAIL" as const,
            inputSha256: "c".repeat(64),
            safeFailureCode: "CANDIDATE_ARTIFACT_BOUNDARY_INVALID",
            issueCount: 1,
            safeSummary: "Synthetic candidate boundary failed.",
          };
        }
        if (
          [
            "candidate_projection",
            "candidate_exposure_bundle",
            "final_validation",
            "publishability",
          ].includes(stage.stage)
        ) {
          return {
            ...stage,
            status: "NOT_REACHED" as const,
            safeFailureCode: "PRIOR_STAGE_FAILED",
            safeSummary: "Synthetic downstream stage was not reached.",
          };
        }
        return {
          ...stage,
          inputSha256: "c".repeat(64),
          outputSha256: "c".repeat(64),
        };
      }
    );
    const result = await writeLiveSmokeDiagnosticCapsule({
      diagnosticDir: target,
      laneId: "N5",
      fixtureId: "SYNTHETIC_TEST_DATA_N5_V1",
      fixtureInputHash: "a".repeat(64),
      requestedModel: "gpt-5.6-terra",
      reasoningEffort: "medium",
      maxOutputTokens: 16_000,
      providerModel: "gpt-5.6-terra",
      responseStatus: "completed",
      responseId: "resp_synthetic_offline",
      outputSha256: "b".repeat(64),
      finalClassification: "ACCESS_PASS_SCHEMA_FAIL",
      productionAcceptancePassed: false,
      requiredStageIds: N5_REQUIRED_ACCEPTANCE_STAGES,
      parsedSyntheticOutput: {
        packageTitle: "SYNTHETIC_TEST_DATA offline package",
        artifacts: [
          {
            id: "synthetic-artifact-1",
            type: "logs",
            assessmentRole: "current_state_evidence",
          },
        ],
      },
      diagnosticTree: {
        firstFailingStage: "candidate_boundary",
        stages: capsuleStages,
        boundaryIssues: [
          {
            code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
            artifactId: "synthetic-artifact-1",
            artifactType: "logs",
            assessmentRole: "current_state_evidence",
            fieldPath: "content.hiddenFinding",
            issueClass: "field_policy",
            safeMessage: "Synthetic disallowed field.",
            registrySource: "canonical_registry",
            registryStatus: "legacy_incomplete",
            generationEligibility: "legacy_read_only",
            candidateAvailability: "conditional",
            excludedAssessmentRoles: ["evaluator_only"],
          },
        ],
      },
    });

    assert.equal(result.parsedSyntheticOutputRetained, true);
    assert.equal((await stat(result.directory)).mode & 0o777, 0o700);
    assert.equal((await stat(result.capsulePath)).mode & 0o777, 0o600);
    assert.ok(result.parsedSyntheticOutputPath);
    assert.equal(
      (await stat(result.parsedSyntheticOutputPath)).mode & 0o777,
      0o600
    );

    const capsuleText = await readFile(result.capsulePath, "utf8");
    assert.doesNotMatch(
      capsuleText,
      /"authorization"\s*:|Bearer\s+[A-Za-z0-9]|"apiKey"\s*:|"systemPrompt"\s*:|"userPrompt"\s*:/i
    );
    const capsule = JSON.parse(capsuleText);
    assert.equal(
      capsule.finalClassification,
      "ACCESS_PASS_SCHEMA_FAIL"
    );
    assert.equal(
      capsule.diagnosticTree.boundaryIssues[0].fieldPath,
      "content.hiddenFinding"
    );
    assert.equal(
      capsule.diagnosticTree.boundaryIssues[0].artifactId,
      "synthetic-artifact-1"
    );
    assert.deepEqual(
      capsule.diagnosticTree.stages.map(
        (stage: SafeDiagnosticStage) => stage.stage
      ),
      [...N5_REQUIRED_ACCEPTANCE_STAGES]
    );
    assert.equal(
      capsule.diagnosticTree.stages.find(
        (stage: SafeDiagnosticStage) =>
          stage.stage === "candidate_exposure_bundle"
      ).status,
      "NOT_REACHED"
    );

    await assert.rejects(
      writeLiveSmokeDiagnosticCapsule({
        diagnosticDir: join(parent, "conflicting-capsule"),
        laneId: "N5",
        fixtureId: "SYNTHETIC_TEST_DATA_N5_V1",
        fixtureInputHash: "a".repeat(64),
        requestedModel: "gpt-5.6-terra",
        reasoningEffort: "medium",
        maxOutputTokens: 16_000,
        outputSha256: "b".repeat(64),
        finalClassification: "PASS_LIVE",
        productionAcceptancePassed: true,
        requiredStageIds: N5_REQUIRED_ACCEPTANCE_STAGES,
        diagnosticTree: {
          firstFailingStage: "candidate_boundary",
          stages: capsuleStages,
          boundaryIssues: [],
        },
      }),
      /DIAGNOSTIC_CLASSIFICATION_CONFLICT/
    );

    await assert.rejects(
      writeLiveSmokeDiagnosticCapsule({
        diagnosticDir: join(process.cwd(), "forbidden-diagnostic-capsule"),
        laneId: "N5",
        fixtureId: "SYNTHETIC_TEST_DATA_N5_V1",
        fixtureInputHash: "a".repeat(64),
        requestedModel: "gpt-5.6-terra",
        reasoningEffort: "medium",
        maxOutputTokens: 16_000,
        outputSha256: "b".repeat(64),
        finalClassification: "RUNNER_ACCEPTANCE_INCOMPLETE",
        productionAcceptancePassed: false,
        requiredStageIds: N5_REQUIRED_ACCEPTANCE_STAGES,
        diagnosticTree: {
          stages: passStages(N5_REQUIRED_ACCEPTANCE_STAGES),
          boundaryIssues: [],
        },
      }),
      /OUTSIDE_ALLOWED_TEMP_ROOT/
    );
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

async function assertN1LiveDiagnosticIntegration() {
  const parent = await mkdtemp(
    "/private/tmp/neda-n1-live-integration-test-"
  );
  const target = join(parent, "diagnostic");
  let nativeCalls = 0;
  try {
    const report = await runSmoke({
      argv: [
        "--live",
        "--lane",
        "N1",
        "--diagnostic-dir",
        target,
      ],
      env: {
        NEDA_ALLOW_LIVE_MODEL_SMOKE: "1",
        OPENAI_API_KEY: "synthetic-offline-never-sent",
        NODE_ENV: "test",
      },
      nativeFetch: async () => {
        nativeCalls += 1;
        return new Response(
          JSON.stringify({
            id: "resp_synthetic_n1_live_integration",
            model: "gpt-5.4-mini-2026-03-17",
            status: "completed",
            output_text: JSON.stringify(buildValidN1Output()),
            usage: {
              input_tokens: 10,
              output_tokens: 20,
              total_tokens: 30,
              output_tokens_details: { reasoning_tokens: 5 },
            },
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      },
    });
    assert.equal(nativeCalls, 1);
    assert.equal(report.network.openAiResponsesRequests, 1);
    assert.equal(report.network.otherExternalRequests, 0);
    assert.equal(report.acceptance, "PASS");
    assert.equal(report.lanes[0]?.classification, "PASS_LIVE");
    assert.equal(
      report.lanes[0]?.diagnosticCapsule?.parsedSyntheticOutputRetained,
      true
    );
    assert.equal((await stat(target)).mode & 0o777, 0o700);
    assert.equal(
      (await stat(join(target, "capsule.json"))).mode & 0o777,
      0o600
    );
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

function requestInit(laneId: SmokeLaneId): RequestInit {
  const plan = LIVE_LANE_PLANS.find((item) => item.id === laneId);
  assert.ok(plan);
  return {
    method: "POST",
    body: JSON.stringify({
      model: plan.model,
      store: false,
      stream: false,
      input: [],
      reasoning: { effort: plan.reasoningEffort },
      max_output_tokens: plan.maxOutputTokens,
      tools: [],
      text: {
        format: {
          type: "json_schema",
          name: plan.schemaName,
          schema: {},
          strict: true,
        },
      },
    }),
  };
}

function assertSecretRedaction() {
  const secret = "synthetic-secret-value-never-send";
  assert.doesNotThrow(() =>
    assertReportDoesNotContainSecret(
      {
        mode: "DRY_RUN",
        acceptance: "DRY_RUN",
        apiKeySource: "OPENAI_API_KEY",
        apiKeyValue: "REDACTED / NOT READ INTO REPORT",
        fixtureLabel: "SYNTHETIC_TEST_DATA",
        plannedLanes: [],
        lanes: [],
        network: {
          openAiResponsesRequests: 0,
          otherOpenAiEndpointRequests: 0,
          otherExternalRequests: 0,
          localhostRequests: 0,
          blockedBeforeFetch: 0,
          perLane: { N1: 0, N3: 0, N4: 0, N5: 0 },
          storeFalseRequests: 0,
          streamFalseRequests: 0,
        },
        retryRequests: 0,
        repairRequests: 0,
        fallbackRequests: 0,
        databaseUsed: false,
        cacheUsed: false,
        debugPayloadDatabaseUsed: false,
      },
      secret
    )
  );
}

main();
