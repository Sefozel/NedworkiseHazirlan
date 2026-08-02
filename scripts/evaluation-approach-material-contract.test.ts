import assert from "node:assert/strict";
import {
  EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
  EvaluationApproachMaterialContractValidationError,
  buildEvaluationApproachSnapshot,
  materialContractForEvaluationApproach,
  validateCompiledEvaluationApproachMaterialContract,
  validateEvaluationApproachMaterialContract,
  type EvaluationApproachId,
} from "../lib/evaluation-approach-material-contract";
import {
  hashApprovedEvaluationPlanJson,
  resolveEvaluationApproach,
} from "../lib/evaluation-approach-resolution";
import type { ApprovedEvaluationPlan } from "../lib/evaluation-framework/types";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  buildAiWorkPackPrompt,
  compileAiWorkPackOutput,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  validateAiWorkPackEvaluationApproachMaterial,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  ARTIFACT_PLANNER_VERSION,
  type ScenarioDataPackBuildInput,
} from "../lib/scenario-work-pack";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

const CURRENT_SOURCE_ID = "art_current_source";
const MEANINGFUL_CURRENT_SOURCE = [
  "export function pendingShipmentCount(rows: ShipmentRow[]) {",
  "  const pending = rows.filter((row) => row.actualAt === null);",
  "  return { total: rows.length, pending: pending.length };",
  "}",
].join("\n");

async function main() {
  canonicalSnapshotAndContractTest();
  featureDesignHasNoMaterialContractTest();
  resolutionPrecedenceHashAndLegacyTest();
  rawMaterialValidationTest();
  compiledMaterialVisibilityAndLinkageTest();
  promptV6MaterialPayloadTest();
  compilerFailsBeforeHashInputTest();
  compilerBuildsRequiredArtifactPlanTest();
  await exactMaviLimanRoleAndWorkModeRegressionTest();
  await deterministicFallbackCannotBypassMaterialContractTest();

  console.log("evaluation-approach-material-contract.test.ts PASS");
}

async function deterministicFallbackCannotBypassMaterialContractTest() {
  const input = codeReviewInput();
  const missingSource = buildValidAiWorkPackOutput();
  let providerCalls = 0;

  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        allowDeterministicFallback: true,
        requestWorkPack: async () => {
          providerCalls += 1;
          return {
            ok: true as const,
            output: missingSource,
            rawOutput: missingSource,
          };
        },
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.phase, "validation");
      assert.equal(error.retryable, false);
      assert.equal(error.attempts, 2);
      assert.match(
        error.reasons.join("\n"),
        /CODE_REVIEW_SOURCE_CODE_MISSING/
      );
      return true;
    }
  );
  assert.equal(providerCalls, 2, "generation plus exactly one repair is allowed");
}

function canonicalSnapshotAndContractTest() {
  const approach = buildEvaluationApproachSnapshot("code_review");
  assert.deepEqual(approach, {
    id: "code_review",
    label: "Code review",
    taskClass: "review_critique_validate",
    expectedMaterialKinds: ["source_code"],
    materialContractVersion: EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
  });
  assert.deepEqual(materialContractForEvaluationApproach(approach), {
    version: EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
    approachId: "code_review",
    taskClass: "review_critique_validate",
    requiredRawArtifactTypes: ["source_code"],
    minimumRequiredArtifactCount: 1,
    requiresRequiredQuestionReference: true,
  });
}

function featureDesignHasNoMaterialContractTest() {
  const approach = buildEvaluationApproachSnapshot("feature_design");
  assert.deepEqual(approach, {
    id: "feature_design",
    label: "Feature design",
    taskClass: "design_implement",
    expectedMaterialKinds: ["feature brief"],
    materialContractVersion: EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
  });
  assert.equal(materialContractForEvaluationApproach(approach), null);
  assert.deepEqual(
    validateEvaluationApproachMaterialContract({
      evaluationApproach: approach,
      materialContract: null,
      workPack: { artifacts: [], questions: [] },
    }),
    {
      ok: true,
      issues: [],
      metrics: {
        observedArtifactTypes: [],
        observedArtifactCount: 0,
        sourceCodeArtifactIds: [],
        meaningfulSourceCodeArtifactIds: [],
        referencedRequiredQuestionCount: 0,
      },
    }
  );
}

function resolutionPrecedenceHashAndLegacyTest() {
  assert.equal(
    hashApprovedEvaluationPlanJson("approved-plan"),
    "f217982f42c6598eed7d95fde1e7020dea7c2e0d07165dc4a94dc7a26f9ba3f5"
  );

  const codeReviewPlanJson = JSON.stringify(approvedPlan("code_review"));
  const matchingHash = hashApprovedEvaluationPlanJson(codeReviewPlanJson);
  const durableWins = resolveEvaluationApproach({
    durableSnapshot: {
      id: "debugging_root_cause",
      label: "client-controlled label",
      taskClass: "review_critique_validate",
      expectedMaterialKinds: ["client-controlled material"],
    },
    selectedScenarioApprovedEvaluationPlanHash: matchingHash,
    currentApprovedEvaluationPlanJson: codeReviewPlanJson,
    legacyApproachValues: ["Code review"],
  });
  assert.deepEqual(
    durableWins,
    buildEvaluationApproachSnapshot("debugging_root_cause"),
    "A canonical durable snapshot must outrank matching current-plan and legacy sources."
  );

  assert.deepEqual(
    resolveEvaluationApproach({
      selectedScenarioApprovedEvaluationPlanHash: matchingHash,
      currentApprovedEvaluationPlanJson: codeReviewPlanJson,
    }),
    buildEvaluationApproachSnapshot("code_review"),
    "A current approved plan may supply the approach only when its hash matches the selected scenario."
  );

  assert.equal(
    resolveEvaluationApproach({
      selectedScenarioApprovedEvaluationPlanHash: "0".repeat(64),
      currentApprovedEvaluationPlanJson: codeReviewPlanJson,
      legacyApproachValues: ["feature_design", "frontend code review exercise"],
    }),
    null,
    "A stale plan and non-exact legacy labels must not infer an approach."
  );

  assert.deepEqual(
    resolveEvaluationApproach({
      selectedScenarioApprovedEvaluationPlanHash: "0".repeat(64),
      currentApprovedEvaluationPlanJson: codeReviewPlanJson,
      legacyApproachValues: [null, "Code review"],
    }),
    buildEvaluationApproachSnapshot("code_review"),
    "The narrow exact legacy Code review value remains supported after safer sources fail."
  );

  assert.equal(resolveEvaluationApproach({}), null);
  assert.equal(
    resolveEvaluationApproach({
      durableSnapshot: { id: "unknown_approach" },
      selectedScenarioApprovedEvaluationPlanHash: matchingHash,
      currentApprovedEvaluationPlanJson: "{malformed",
      legacyApproachValues: [null, ""],
    }),
    null
  );
}

function rawMaterialValidationTest() {
  const input = codeReviewInput();

  const missing = buildValidAiWorkPackOutput({ artifacts: [] });
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(input, missing),
    "CODE_REVIEW_SOURCE_CODE_MISSING"
  );

  const trivial = withCurrentSource({ language: "typescript", code: "// TODO" });
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(input, trivial),
    "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL"
  );

  const whitespaceOnly = withCurrentSource({
    language: "typescript",
    code: "   \n\t\n   ",
  });
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(input, whitespaceOnly),
    "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL"
  );

  const commentOnlyPlaceholder = withCurrentSource({
    language: "typescript",
    code: [
      "/*",
      " * Placeholder text deliberately longer than eighty characters but still not reviewable source code.",
      " */",
    ].join("\n"),
  });
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(
      input,
      commentOnlyPlaceholder
    ),
    "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL"
  );

  const belowThreshold = withCurrentSource({
    language: "typescript",
    code: ["const a = 1;", "const b = 2;", "export { a, b };"].join("\n"),
  });
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(input, belowThreshold),
    "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL"
  );

  const blankLanguage = withCurrentSource({
    language: "   ",
    code: MEANINGFUL_CURRENT_SOURCE,
  });
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(input, blankLanguage),
    "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL"
  );

  const unreferenced = withCurrentSource(
    { language: "typescript", code: MEANINGFUL_CURRENT_SOURCE },
    false
  );
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(input, unreferenced),
    "CODE_REVIEW_SOURCE_CODE_UNREFERENCED"
  );

  const optionalQuestionOnly = withCurrentSource({
    language: "typescript",
    code: MEANINGFUL_CURRENT_SOURCE,
  });
  optionalQuestionOnly.questions = optionalQuestionOnly.questions.map(
    (question) =>
      question.referencedArtifactIds.includes(CURRENT_SOURCE_ID)
        ? { ...question, required: false }
        : question
  );
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(input, optionalQuestionOnly),
    "CODE_REVIEW_SOURCE_CODE_UNREFERENCED"
  );

  const completedFix = withCurrentSource({
    language: "typescript",
    code: MEANINGFUL_CURRENT_SOURCE,
  });
  completedFix.artifacts = completedFix.artifacts.map((artifact) =>
    artifact.id === CURRENT_SOURCE_ID
      ? { ...artifact, subtype: "corrected_implementation" }
      : artifact
  );
  assertMaterialIssue(
    validateAiWorkPackEvaluationApproachMaterial(input, completedFix),
    "CODE_REVIEW_SOURCE_CODE_NOT_CURRENT_INPUT"
  );

  const screenOnlyBase = buildValidAiWorkPackOutput();
  const screenOnly = buildValidAiWorkPackOutput({
    artifacts: [
      {
        ...screenOnlyBase.artifacts[0],
        id: "art_screen_only",
        type: "screen_mock",
        subtype: "shipment_review_screen",
        title: "Mevcut sevkiyat inceleme ekranı",
        candidateDescription:
          "Mevcut ekrandaki görünür sevkiyat durumlarını gösterir.",
        fileName: "shipment-review-screen.json",
        content: artifactContent({
          device: "desktop",
          screenName: "Shipment review",
          visibleElements: ["shipment list", "pending badge"],
        }),
      },
    ],
    questions: screenOnlyBase.questions.map((question, index) =>
      index === 0
        ? { ...question, referencedArtifactIds: ["art_screen_only"] }
        : question
    ),
  });
  const screenValidation =
    validateAiWorkPackEvaluationApproachMaterial(input, screenOnly);
  assertMaterialIssue(
    screenValidation,
    "CODE_REVIEW_SOURCE_CODE_MISSING"
  );
  assert.deepEqual(screenValidation.metrics.observedArtifactTypes, [
    "screen_mock",
  ]);

  const valid = withCurrentSource({
    language: "typescript",
    code: MEANINGFUL_CURRENT_SOURCE,
  });
  const validResult = validateAiWorkPackEvaluationApproachMaterial(input, valid);
  assert.equal(validResult.ok, true);
  assert.deepEqual(validResult.issues, []);
  assert.deepEqual(validResult.metrics.meaningfulSourceCodeArtifactIds, [
    CURRENT_SOURCE_ID,
  ]);
  assert.equal(validResult.metrics.referencedRequiredQuestionCount, 1);

  const unavailableContract = validateEvaluationApproachMaterialContract({
    evaluationApproach: input.evaluationApproach,
    materialContract: null,
    workPack: valid,
  });
  assertMaterialIssue(
    unavailableContract,
    "EVALUATION_APPROACH_MATERIAL_CONTRACT_UNAVAILABLE"
  );
  assert.doesNotMatch(
    JSON.stringify(unavailableContract.issues),
    /pendingShipmentCount|actualAt|ShipmentRow/
  );
}

function compiledMaterialVisibilityAndLinkageTest() {
  const approach = buildEvaluationApproachSnapshot("code_review");
  const contract = materialContractForEvaluationApproach(approach);
  const compiledCode = {
    id: CURRENT_SOURCE_ID,
    type: "code",
    title: "Mevcut sevkiyat servisi",
    description: "İncelenecek mevcut uygulama.",
    subtype: "existing_implementation",
    candidateVisible: true,
    content: {
      kind: "source_file",
      language: "typescript",
      code: MEANINGFUL_CURRENT_SOURCE,
    },
  };

  assertMaterialIssue(
    validateCompiledEvaluationApproachMaterialContract({
      evaluationApproach: approach,
      materialContract: contract,
      workPack: {
        artifacts: [{ ...compiledCode, candidateVisible: false }],
        answerSections: [
          { required: true, relevantArtifactIds: [CURRENT_SOURCE_ID] },
        ],
      },
    }),
    "CODE_REVIEW_SOURCE_CODE_MISSING"
  );

  assertMaterialIssue(
    validateCompiledEvaluationApproachMaterialContract({
      evaluationApproach: approach,
      materialContract: contract,
      workPack: {
        artifacts: [compiledCode],
        answerSections: [
          { required: false, relevantArtifactIds: [CURRENT_SOURCE_ID] },
        ],
      },
    }),
    "CODE_REVIEW_SOURCE_CODE_UNREFERENCED"
  );

  const valid = validateCompiledEvaluationApproachMaterialContract({
    evaluationApproach: approach,
    materialContract: contract,
    workPack: {
      artifacts: [compiledCode],
      answerSections: [
        { required: true, relevantArtifactIds: [CURRENT_SOURCE_ID] },
      ],
    },
  });
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.metrics.meaningfulSourceCodeArtifactIds, [
    CURRENT_SOURCE_ID,
  ]);
  assert.equal(valid.metrics.referencedRequiredQuestionCount, 1);
}

function promptV6MaterialPayloadTest() {
  assert.equal(AI_SCENARIO_WORK_PACK_PROMPT_VERSION, "ai-scenario-work-pack-v11");
  assert.equal(
    AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    "ai-scenario-work-pack-schema-v6"
  );
  assert.equal(AI_ARTIFACT_GENERATOR_VERSION, "ai-artifact-generator-v12");
  assert.equal(ARTIFACT_PLANNER_VERSION, "artifact-planner-v5");
  const input = codeReviewInput();
  const prompt = buildAiWorkPackPrompt(input);
  const userMessage = prompt.find((message) => message.role === "user");
  assert.ok(userMessage);
  const payload = JSON.parse(userMessage.content) as {
    evaluationApproach: unknown;
    materialContract: unknown;
    selectedScenario: {
      evaluationApproach: unknown;
      materialContract: unknown;
    };
    outputRules: string[];
  };
  assert.deepEqual(payload.evaluationApproach, input.evaluationApproach);
  assert.deepEqual(payload.materialContract, input.materialContract);
  assert.deepEqual(
    payload.selectedScenario.evaluationApproach,
    input.evaluationApproach
  );
  assert.deepEqual(payload.selectedScenario.materialContract, input.materialContract);

  const rules = payload.outputRules.join("\n");
  assert.match(rules, /approved evaluation approach is code_review/i);
  assert.match(
    rules,
    /meaningful current source_code artifact with nonblank content\.language and reviewable content\.code/i
  );
  assert.match(rules, /candidate input, not a corrected implementation/i);
  assert.match(
    rules,
    /required=true must reference the source_code artifact/i
  );
  assert.match(
    rules,
    /Screen descriptions, state cards, component audits and general notes alone do not satisfy/i
  );

  const featureInput = buildAiWorkPackTestInput({
    evaluationApproach: buildEvaluationApproachSnapshot("feature_design"),
    materialContract: null,
  });
  const featurePayload = JSON.parse(
    buildAiWorkPackPrompt(featureInput)[1]?.content ?? "{}"
  ) as { materialContract: unknown; outputRules: string[] };
  assert.equal(featurePayload.materialContract, null);
  assert.doesNotMatch(
    featurePayload.outputRules.join("\n"),
    /approved evaluation approach is code_review/i
  );
}

function compilerFailsBeforeHashInputTest() {
  const input = codeReviewInput();
  let hashIdentityReads = 0;
  for (const [key, value] of [
    ["jobAnalysisId", "job_material_contract"],
    ["selectedScenarioId", "scenario_material_contract"],
    ["generationKey", "material-contract-generation"],
  ] as const) {
    Object.defineProperty(input, key, {
      configurable: true,
      enumerable: true,
      get() {
        hashIdentityReads += 1;
        return value;
      },
    });
  }

  assert.throws(
    () =>
      compileAiWorkPackOutput(
        input,
        (() => {
          const withoutArtifacts = buildValidAiWorkPackOutput({
            artifacts: [],
            expectedFindings: [],
          });
          return {
            ...withoutArtifacts,
            questions: withoutArtifacts.questions.map((question) => ({
              ...question,
              referencedArtifactIds: [],
              rubricCriteria: question.rubricCriteria.map((criterion) => ({
                ...criterion,
                evidenceRefs: [],
              })),
            })),
          };
        })()
      ),
    (error) => {
      assert.ok(
        error instanceof EvaluationApproachMaterialContractValidationError
      );
      assert.ok(
        error.issues.some(
          (issue) => issue.code === "CODE_REVIEW_SOURCE_CODE_MISSING"
        )
      );
      return true;
    }
  );
  assert.equal(
    hashIdentityReads,
    0,
    "Material validation must fail before case/pack hash identity is read."
  );
}

function compilerBuildsRequiredArtifactPlanTest() {
  const input = codeReviewInput();
  const output = withCurrentSource({
    language: "typescript",
    code: MEANINGFUL_CURRENT_SOURCE,
  });
  const compiled = compileAiWorkPackOutput(input, output);

  const publicSource = compiled.publicPack.artifacts.find(
    (artifact) => artifact.id === CURRENT_SOURCE_ID
  );
  assert.ok(publicSource);
  assert.equal(publicSource.type, "code");
  assert.equal(publicSource.candidateVisible, true);
  assert.equal(
    (publicSource.content as { kind?: unknown }).kind,
    "source_file"
  );

  const linkedSection = compiled.publicPack.answerSections.find(
    (section) =>
      section.required && section.relevantArtifactIds.includes(CURRENT_SOURCE_ID)
  );
  assert.ok(linkedSection);

  const requiredPlanItem = compiled.caseSpec.artifactPlan.find(
    (item) => item.type === "code" && item.subtype === "existing_implementation"
  );
  assert.ok(requiredPlanItem);
  assert.equal(requiredPlanItem.required, true);
  assert.ok(requiredPlanItem.supportedQuestionIds.includes(linkedSection.id));
  assert.equal(compiled.validation.ok, true);
}

async function exactMaviLimanRoleAndWorkModeRegressionTest() {
  const evaluationApproach = buildEvaluationApproachSnapshot("code_review");
  assert.ok(evaluationApproach);
  const skills = [
    "Responsive Design",
    "Accessibility",
    "Frontend Testing",
    "State Management",
    "Frontend Development",
    "API Response Handling",
    "Design Systems",
    "Data Visualization",
  ];
  const input = buildAiWorkPackTestInput({
    roleFamily: "Frontend",
    jobTitle: "Mid Frontend Developer",
    seniority: "Mid",
    scenarioType: "Özellik geliştirme",
    candidateTask:
      "Mevcut frontend akışını inceleyerek masaüstü ve tablet arasındaki tutarsızlıkları, erişilebilirlik risklerini ve en kritik düzeltme alanlarını önceliklendirin.",
    measuredSkillAreas: skills.slice(0, 4),
    testedSkills: skills.slice(4, 7),
    supportingSkills: skills.slice(7),
    evaluationApproach,
    materialContract: materialContractForEvaluationApproach(evaluationApproach),
  });
  const output = withCurrentSource({
    language: "typescript",
    code: MEANINGFUL_CURRENT_SOURCE,
  });
  const compiled = compileAiWorkPackOutput(input, output);
  const repeated = compileAiWorkPackOutput(
    input,
    withCurrentSource({
      language: "typescript",
      code: MEANINGFUL_CURRENT_SOURCE,
    })
  );
  const profile = compiled.caseSpec.roleCapabilityProfile;

  assert.equal(profile.version, "role-capability-taxonomy-v2");
  assert.equal(profile.primaryFamilyId, "software_application_engineering");
  assert.notEqual(profile.primaryFamilyId, "ux_research_design_content");
  assert.deepEqual(compiled.caseSpec.workModes, {
    primary: "review",
    secondary: ["analyze", "diagnose"],
  });
  assert.notEqual(compiled.caseSpec.workModes.primary, "implement");
  assert.equal(repeated.caseSpec.caseHash, compiled.caseSpec.caseHash);
  assert.equal(repeated.publicPack.packHash, compiled.publicPack.packHash);
  for (const skill of skills.slice(0, 4)) {
    assert.ok(profile.specializations.includes(skill), `missing ${skill}`);
  }
  for (const capabilityId of [
    "responsive_design",
    "accessibility",
    "frontend_testing",
    "state_management",
  ]) {
    assert.ok(profile.capabilityIds.includes(capabilityId), capabilityId);
  }
  const publicSource = compiled.publicPack.artifacts.find(
    (artifact) => artifact.id === CURRENT_SOURCE_ID
  );
  assert.equal(publicSource?.candidateVisible, true);
  assert.equal(compiled.validation.ok, true);

  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    requestWorkPack: async () => ({
      ok: true as const,
      output,
      rawOutput: output,
    }),
  });
  assert.equal(
    generated.generationMetadata.roleClassificationSource,
    "explicit_role_family"
  );
  assert.equal(
    generated.generationMetadata.effectivePrimaryFamilyId,
    "software_application_engineering"
  );
  assert.equal(
    generated.generationMetadata.workModeResolutionSource,
    "approved_evaluation_approach"
  );
  assert.equal(generated.generationMetadata.effectivePrimaryWorkMode, "review");
}

function codeReviewInput(): ScenarioDataPackBuildInput {
  const evaluationApproach = buildEvaluationApproachSnapshot("code_review");
  assert.ok(evaluationApproach);
  return buildAiWorkPackTestInput({
    roleFamily: "Frontend",
    jobTitle: "Frontend Developer",
    scenarioType: "existing_implementation_review",
    problemContext:
      "Mevcut sevkiyat paneli bazı bekleyen kayıtları toplam sayıya dahil etmiyor.",
    candidateTask:
      "Mevcut TypeScript uygulamasını inceleyip riskleri ve doğrulama adımlarını açıkla.",
    testedSkills: ["TypeScript", "React", "Code review"],
    evaluationApproach,
    materialContract: materialContractForEvaluationApproach(evaluationApproach),
  });
}

function withCurrentSource(
  source: { language: string; code: string },
  referencedByRequiredQuestion = true
): AiWorkPackOutput {
  const base = buildValidAiWorkPackOutput();
  const template = base.artifacts[0];
  return buildValidAiWorkPackOutput({
    artifacts: [
      ...base.artifacts.filter((artifact) => artifact.id !== "art_db_schema"),
      {
        ...template,
        id: CURRENT_SOURCE_ID,
        type: "source_code",
        subtype: "existing_implementation",
        title: "Mevcut sevkiyat özet servisi",
        candidateDescription:
          "İncelenecek mevcut TypeScript sevkiyat özet uygulaması.",
        mimeType: "text/typescript",
        fileName: "shipment-summary.ts",
        content: artifactContent({
          language: source.language,
          code: source.code,
          notes: [],
        }),
      },
    ],
    questions: base.questions.map((question, index) => ({
      ...question,
      referencedArtifactIds:
        index === 0
          ? referencedByRequiredQuestion
            ? [
                ...question.referencedArtifactIds.filter(
                  (artifactId) => artifactId !== "art_db_schema"
                ),
                CURRENT_SOURCE_ID,
              ]
            : ["art_usage_table"]
          : question.referencedArtifactIds.filter(
              (artifactId) => artifactId !== "art_db_schema"
            ),
    })),
  });
}

function assertMaterialIssue(
  result: {
    ok: boolean;
    issues: Array<{ code: string }>;
  },
  expectedCode: string
) {
  assert.equal(result.ok, false);
  assert.equal(result.issues[0]?.code, expectedCode);
}

function approvedPlan(approachId: EvaluationApproachId): ApprovedEvaluationPlan {
  return {
    schemaVersion: "approved-evaluation-plan-v1",
    catalogVersion: "evaluation-framework-v1",
    approvedJobAnalysisId: "job_material_contract",
    evaluationIntent: "balanced_evidence",
    measurementAreaIds: [
      "code_reading_debugging",
      "validation_quality",
      "technical_business_communication",
    ],
    customMeasurementAreas: [],
    priorityIds: [
      "correctness_quality",
      "validation_testing",
      "maintainability",
    ],
    approachId,
    customApproach: null,
    durationMinutes: 45,
    depth: "balanced",
    companyNotes: null,
    approvedBy: "material-contract-test",
    approvedAt: "2026-07-20T09:00:00.000Z",
    sourceAiPlanRunId: "material-contract-plan-run",
    planInputHash: "a".repeat(64),
  };
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
