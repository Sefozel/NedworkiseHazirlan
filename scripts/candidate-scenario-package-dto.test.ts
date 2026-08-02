import assert from "node:assert/strict";
import {
  buildCandidateScenarioPackageDto,
  CandidateScenarioPackageProjectionError,
} from "../lib/candidate-scenario-package";
import { buildScenarioDataPack } from "../lib/scenario-data-pack";
import { compileAiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import { buildMaviLimanQaP21Fixture } from "./candidate-evidence-maviliman-p21-fixtures";

const SAFE_SENTINELS = [
  "__SAFE_CANDIDATE_TITLE__",
  "__SAFE_ARTIFACT_CONTENT__",
  "__SAFE_QUESTION_PROMPT__",
] as const;

const FORBIDDEN_SENTINELS = [
  "__FORBIDDEN_STRONG_SIGNAL__",
  "__FORBIDDEN_WEAK_SIGNAL__",
  "__FORBIDDEN_RUBRIC__",
  "__FORBIDDEN_COMPANY_EXPLANATION__",
  "__FORBIDDEN_GENERATION_MODEL__",
  "__FORBIDDEN_INTERNAL_HASH__",
  "__FORBIDDEN_CAPABILITY_EVIDENCE__",
  "__FORBIDDEN_DEBUG_EVENT__",
  "__FORBIDDEN_ISSUE__",
  "__FORBIDDEN_USER_IMPACT__",
  "__FORBIDDEN_SEVERITY__",
  "__FORBIDDEN_PROPOSED_FIX__",
  "__FORBIDDEN_DESIGN_DECISION__",
  "__FORBIDDEN_REUSE_RULE__",
  "__FORBIDDEN_TRADEOFF__",
  "__FORBIDDEN_EXPECTED_FINDING__",
] as const;

const FORBIDDEN_PATH_KEYS = new Set([
  "expectedStrongSignalsJson",
  "weakSignalsJson",
  "rubricProfileJson",
  "rubricProfile",
  "evaluatorPack",
  "evaluatorPackage",
  "companyExplanation",
  "companyEvidence",
  "companyEvidenceJson",
  "generationEventId",
  "originGenerationEventId",
  "debugEventId",
  "debugEventIds",
  "stagingId",
  "stagingKey",
  "flightId",
  "flightKey",
  "generationModel",
  "modelConfig",
  "tokenUsage",
  "usage",
  "promptVersion",
  "schemaVersion",
  "compilerVersion",
  "cacheStatus",
  "questionEvidenceClosureVersion",
  "questionEvidenceClosureApplied",
  "canonicalizedQuestionCount",
  "canonicalizedArtifactMembershipCount",
  "unresolvedQuestionEvidenceMembershipCount",
  "repairAvoidedByQuestionEvidenceClosure",
  "questionEvidenceClosureIssueCodes",
  "caseHash",
  "packHash",
  "sourceCaseHash",
  "businessRules",
  "expectedFindings",
  "hiddenFacts",
  "hiddenAnomalies",
  "hiddenEvaluator",
  "acceptableAlternatives",
  "keyEvidenceBehaviors",
  "scoringEvidenceMap",
  "answerSectionRubric",
  "failureModes",
  "roleSeniorityExpectations",
  "artifactEvidenceMap",
  "ownershipEvidenceExpectations",
  "roleCapabilityProfile",
  "primaryFamilyId",
  "secondaryFamilyIds",
  "confidence",
  "preferredArtifactTypes",
  "preferredWorkModes",
  "workModes",
  "roleClassificationVersion",
  "roleClassificationSource",
  "explicitRoleFamily",
  "effectivePrimaryFamilyId",
  "roleClassificationMismatch",
  "roleClassificationWarnings",
  "workModeResolutionSource",
  "effectivePrimaryWorkMode",
]);

function fixture() {
  const built = buildScenarioDataPack({
    jobAnalysisId: "candidate-dto-job",
    selectedScenarioId: "candidate-dto-scenario",
    generationKey: "candidate-dto-generation-key",
    roleFamily: "Frontend Development",
    scenarioType: "Frontend debugging",
    jobTitle: "Frontend Developer",
    companyContext: "Synthetic company context",
    problemContext: "A responsive interface behaves inconsistently.",
    candidateTask: "Inspect the candidate material and explain your decision.",
    reportedProblems: ["Desktop and mobile state disagree."],
    seniority: "Mid",
    measuredSkillAreas: ["Diagnosis", "Frontend"],
    testedSkills: ["React", "Accessibility"],
    supportingSkills: ["Testing"],
  }).publicPack;
  const baseArtifact = built.artifacts[0];
  const baseAnswerSection = built.answerSections[0];
  const baseOwnershipPrompt = built.ownershipPrompts[0];
  assert.ok(baseArtifact && baseAnswerSection && baseOwnershipPrompt);

  const visibleArtifact = {
    ...baseArtifact,
    id: "candidate-visible-artifact",
    type: "screen_mock" as const,
    subtype: "current-screen",
    title: "Candidate-visible artifact",
    content: {
      kind: "screen_mock",
      device: "tablet",
      screenName: "Current detail panel",
      context: "__SAFE_ARTIFACT_CONTENT__",
      visibleElements: ["Status: DELAYED", "aria-expanded=false"],
      states: [],
      annotations: [],
      problems: ["__FORBIDDEN_ISSUE__"],
      accessibilityNotes: ["__FORBIDDEN_USER_IMPACT__"],
      microcopyNotes: [],
    },
    downloadable: false,
    candidateVisible: true,
    evidenceTier: "supporting" as const,
    sourceCaseHash: "__FORBIDDEN_INTERNAL_HASH__",
  };
  const hiddenArtifact = {
    ...baseArtifact,
    id: "candidate-hidden-artifact",
    title: "Hidden evaluator artifact",
    content: {
      answer: "__FORBIDDEN_STRONG_SIGNAL__",
      expectedFinding: "__FORBIDDEN_EXPECTED_FINDING__",
      severity: "__FORBIDDEN_SEVERITY__",
      proposedFix: "__FORBIDDEN_PROPOSED_FIX__",
      designDecisionNeeded: "__FORBIDDEN_DESIGN_DECISION__",
      reuseRule: "__FORBIDDEN_REUSE_RULE__",
      tradeOffs: ["__FORBIDDEN_TRADEOFF__"],
    },
    downloadable: true,
    candidateVisible: false,
    sourceCaseHash: "__FORBIDDEN_INTERNAL_HASH__",
  };
  const workPack = {
    ...built,
    caseHash: "__FORBIDDEN_INTERNAL_HASH__",
    packHash: "__FORBIDDEN_INTERNAL_HASH__",
    title: "__SAFE_CANDIDATE_TITLE__",
    roleCapabilityProfile: {
      ...built.roleCapabilityProfile,
      confidence: 0.99,
      evidence: [
        {
          origin: "internal-classifier",
          value: "__FORBIDDEN_CAPABILITY_EVIDENCE__",
          weight: 1,
          quote: "__FORBIDDEN_CAPABILITY_EVIDENCE__",
        },
      ],
    },
    workModes: {
      primary: "review" as const,
      secondary: ["diagnose" as const],
    },
    artifacts: [visibleArtifact, hiddenArtifact],
    answerSections: [
      {
        ...baseAnswerSection,
        id: "candidate-question",
        prompt: "__SAFE_QUESTION_PROMPT__",
        relevantArtifactIds: [visibleArtifact.id, hiddenArtifact.id],
      },
    ],
    ownershipPrompts: [
      {
        ...baseOwnershipPrompt,
        id: "candidate-ownership-question",
        relevantArtifactIds: [visibleArtifact.id, hiddenArtifact.id],
      },
    ],
  };

  return {
    id: "candidate-package-id",
    scenarioMode: "STANDARD_SCENARIO",
    title: "Candidate scenario",
    scenarioType: "Frontend debugging",
    difficulty: "Medium",
    assessmentDurationMinutes: 45,
    problemContext: "Candidate-visible problem context",
    reportedProblemJson: ["Candidate-visible reported problem"],
    candidateTask: "Candidate-visible task",
    answerFieldsJson: ["Legacy candidate answer field"],
    measuredSkillAreasJson: ["Internal measurement area"],
    testedSkillsJson: ["React"],
    supportingSkillsJson: ["Testing"],
    expectedStrongSignalsJson: ["__FORBIDDEN_STRONG_SIGNAL__"],
    weakSignalsJson: ["__FORBIDDEN_WEAK_SIGNAL__"],
    followUpQuestionsJson: ["Candidate-visible follow-up"],
    rubricProfile: "__FORBIDDEN_RUBRIC__",
    companyExplanation: "__FORBIDDEN_COMPANY_EXPLANATION__",
    scenarioDataPack: workPack,
    scenarioDataPackHash: "__FORBIDDEN_INTERNAL_HASH__",
    scenarioDataPackGenerationMetadata: {
      source: "AI_GENERATED",
      model: "__FORBIDDEN_GENERATION_MODEL__",
      generationEventId: "__FORBIDDEN_DEBUG_EVENT__",
      debugEventIds: ["__FORBIDDEN_DEBUG_EVENT__"],
      tokenUsage: { secret: "__FORBIDDEN_DEBUG_EVENT__" },
      roleClassificationVersion: "role-capability-taxonomy-v2",
      roleClassificationSource: "explicit_role_family",
      explicitRoleFamily: "Frontend",
      effectivePrimaryFamilyId: "software_application_engineering",
      roleClassificationMismatch: false,
      workModeResolutionSource: "approved_evaluation_approach",
      effectivePrimaryWorkMode: "review",
      generationStatus: "SUCCESS",
      validationReport: { ok: true },
    },
    jobAnalysis: {
      jobTitle: "Frontend Developer",
      roleFamily: "Frontend Development",
      seniority: "Mid",
      companyName: "Candidate-safe company",
      sector: "Technology",
      productType: "Web application",
      englishAssessmentMode: "active",
      englishModuleEnabled: true,
      englishModuleUseCases: ["Technical communication"],
      englishModuleIntensity: "SHORT",
      englishScoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    },
  };
}

function assertCandidateDtoProjection() {
  const source = fixture();
  const dto = buildCandidateScenarioPackageDto(source);
  const serialized = JSON.stringify(dto);

  for (const sentinel of SAFE_SENTINELS) {
    assert.ok(serialized.includes(sentinel), `missing safe sentinel ${sentinel}`);
  }
  for (const sentinel of FORBIDDEN_SENTINELS) {
    assert.equal(
      serialized.includes(sentinel),
      false,
      `forbidden sentinel leaked: ${sentinel}`
    );
  }
  assert.deepEqual(JSON.parse(serialized), dto, "DTO must be plain JSON");
  assert.deepEqual(Object.keys(dto).sort(), [
    "answerFieldsJson",
    "assessment",
    "assessmentDurationMinutes",
    "candidateCoreSkillOptionsJson",
    "candidateSupportingSkillOptionsJson",
    "candidateTask",
    "difficulty",
    "followUpQuestionsJson",
    "job",
    "presentation",
    "problemContext",
    "reportedProblemJson",
    "scenarioMode",
    "scenarioPackageId",
    "scenarioType",
    "title",
  ]);
  assert.ok(dto.assessment);
  assert.deepEqual(
    dto.assessment.artifacts.map((artifact) => artifact.id),
    ["candidate-visible-artifact"]
  );
  assert.equal(dto.assessment.artifacts[0]?.downloadable, false);
  assert.equal(dto.assessment.artifacts[0]?.evidenceTier, "supporting");
  assert.equal(
    dto.assessment.artifacts[0]?.candidateVisible,
    true,
    "visible artifacts carry an explicit true marker"
  );
  assert.deepEqual(dto.assessment.answerSections[0]?.relevantArtifactIds, [
    "candidate-visible-artifact",
  ]);

  assertNoForbiddenPaths(dto);
}

function assertFailClosedProjection() {
  const source = fixture();
  assert.throws(
    () =>
      buildCandidateScenarioPackageDto({
        ...source,
        scenarioDataPack: undefined,
      }),
    CandidateScenarioPackageProjectionError
  );
  assert.throws(
    () =>
      buildCandidateScenarioPackageDto({
        ...source,
        scenarioDataPack: { unexpectedInternalObject: true },
      }),
    CandidateScenarioPackageProjectionError
  );
  assert.throws(
    () =>
      buildCandidateScenarioPackageDto({
        ...source,
        scenarioDataPack: {
          ...source.scenarioDataPack,
          artifacts: source.scenarioDataPack.artifacts.map((artifact, index) =>
            index === 0 ? { ...artifact, content: new Date() } : artifact
          ),
        },
      }),
    CandidateScenarioPackageProjectionError
  );
}

function assertLegacyTopLevelCompatibility() {
  const source = fixture();
  const dto = buildCandidateScenarioPackageDto({
    ...source,
    scenarioDataPack: undefined,
    scenarioDataPackHash: undefined,
    scenarioDataPackGenerationMetadata: undefined,
  });
  assert.equal(dto.assessment, undefined);
  assert.deepEqual(dto.answerFieldsJson, ["Legacy candidate answer field"]);
  assert.deepEqual(dto.followUpQuestionsJson, ["Candidate-visible follow-up"]);
  const serialized = JSON.stringify(dto);
  for (const sentinel of FORBIDDEN_SENTINELS) {
    assert.equal(serialized.includes(sentinel), false);
  }
}

function assertServerDerivedPresentationUsesPersistedRoleIdentity() {
  const source = fixture();
  const legacyStoredUxWorkPack = {
    ...source.scenarioDataPack,
    roleCapabilityProfile: {
      ...source.scenarioDataPack.roleCapabilityProfile,
      version: "role-capability-taxonomy-v1" as const,
      primaryFamilyId: "ux_research_design_content" as const,
    },
  };
  const legacyFrontendDto = buildCandidateScenarioPackageDto({
    ...source,
    scenarioDataPack: legacyStoredUxWorkPack,
    jobAnalysis: {
      ...source.jobAnalysis,
      roleFamily: "Frontend",
      jobTitle: "Mid Frontend Developer",
    },
  });

  assert.equal(
    legacyFrontendDto.presentation.answerHeading,
    "Teknik senaryo cevabı"
  );
  assert.match(
    legacyFrontendDto.presentation.answerDescription,
    /aynı problemi farklı açıdan/
  );
  assert.match(
    legacyFrontendDto.presentation.scenarioRelevanceText,
    /frontend senaryosunda/
  );
  assert.doesNotMatch(
    legacyFrontendDto.presentation.answerHeading,
    /Tasarım/
  );
  assertCandidatePresentationDoesNotLeakInternalRoleClassification(
    legacyFrontendDto
  );

  const productDesignerDto = buildCandidateScenarioPackageDto({
    ...source,
    scenarioDataPack: legacyStoredUxWorkPack,
    scenarioType: "Product design decision",
    jobAnalysis: {
      ...source.jobAnalysis,
      roleFamily: "UX/UI Design",
      jobTitle: "Product Designer",
    },
  });

  assert.equal(
    productDesignerDto.presentation.answerHeading,
    "Tasarım senaryosu cevabı"
  );
  assert.match(
    productDesignerDto.presentation.answerDescription,
    /tasarım kararını/
  );
  assertCandidatePresentationDoesNotLeakInternalRoleClassification(
    productDesignerDto
  );
}

function assertCandidatePresentationDoesNotLeakInternalRoleClassification(
  value: unknown
) {
  const serialized = JSON.stringify(value);
  for (const internalValue of [
    "roleCapabilityProfile",
    "ux_research_design_content",
    "software_application_engineering",
    "explicit_role_family",
    "exact_job_title",
    "role-capability-taxonomy-v2",
  ]) {
    assert.equal(
      serialized.includes(internalValue),
      false,
      `candidate DTO leaked internal role classification: ${internalValue}`
    );
  }
  assertNoForbiddenPaths(value);
}

function assertExactMaviLimanP21DtoBoundary() {
  const p21 = buildMaviLimanQaP21Fixture();
  const built = compileAiWorkPackOutput(p21.input, p21.corrected, {
    semanticValidationMode: "strict",
  });
  assert.equal(built.validation.ok, true, built.validation.errors.join("; "));
  const source = {
    ...fixture(),
    id: "maviliman-p21-package",
    title: p21.corrected.packageTitle,
    scenarioType: p21.input.scenarioType,
    difficulty: "Discriminating",
    assessmentDurationMinutes: 45,
    problemContext: p21.input.problemContext,
    candidateTask: p21.input.candidateTask,
    scenarioDataPack: built.publicPack,
    evaluatorPack: {
      ...built.evaluatorPack,
      answerSectionRubric: "__P21_FORBIDDEN_RUBRIC__",
      expectedFindings: "__P21_FORBIDDEN_EXPECTED_FINDING__",
      packageGuidance: "__P21_FORBIDDEN_HIDDEN_EVALUATOR__",
      trustedSourceLedgerIdentity: "__P21_FORBIDDEN_SOURCE_LEDGER__",
    },
    rawProviderOutput: {
      ...p21.initial,
      rejectedGenericField: "__P21_REJECTED_GENERIC_FIELD__",
    },
    scenarioDataPackGenerationMetadata: {
      source: "AI_GENERATED",
      model: "__P21_FORBIDDEN_MODEL__",
      generationStatus: "SUCCESS",
    },
    jobAnalysis: {
      ...fixture().jobAnalysis,
      jobTitle: p21.input.jobTitle,
      roleFamily: p21.input.roleFamily,
      seniority: p21.input.seniority ?? "Mid",
    },
  };
  const dto = buildCandidateScenarioPackageDto(source);
  const serialized = JSON.stringify(dto);
  assert.equal(dto.assessmentDurationMinutes, 45);
  assert.equal(dto.assessment?.artifacts.length, 4);
  assert.equal(dto.assessment?.answerSections.length, 4);
  assert.deepEqual(
    dto.assessment?.artifacts.map((artifact) => artifact.id).sort(),
    ["art-1", "art-2", "art-3", "art-4"]
  );
  for (const expected of [
    "berth-assignment-rest-schema.json",
    "websocket-event-sequence.json",
    "berth-assignment.spec.ts",
    "run-observation-matrix.json",
    "B-17",
    "toContainText",
  ]) {
    assert.ok(serialized.includes(expected), `exact DTO is missing ${expected}`);
  }
  for (const forbidden of [
    "__P21_FORBIDDEN_RUBRIC__",
    "__P21_FORBIDDEN_EXPECTED_FINDING__",
    "__P21_FORBIDDEN_HIDDEN_EVALUATOR__",
    "__P21_FORBIDDEN_SOURCE_LEDGER__",
    "__P21_REJECTED_GENERIC_FIELD__",
    "__P21_FORBIDDEN_MODEL__",
  ]) {
    assert.equal(serialized.includes(forbidden), false, `DTO leaked ${forbidden}`);
  }
  assertNoForbiddenPaths(dto);
}

function assertRedactedPreviewCannotCrossCandidateBoundary() {
  assert.throws(
    () =>
      buildCandidateScenarioPackageDto({
        ...fixture(),
        scenarioDataPackGenerationMetadata: {
          source: "AI_GENERATED",
          outcome: "DEGRADED_UNREPAIRED",
          candidatePublishable: false,
          scenarioPackageReady: false,
          validationReport: { ok: true },
          previewRedactions: [
            {
              artifactId: "art-3",
              field: "candidateDescription",
              reasonCode: "__FORBIDDEN_ISSUE__",
            },
          ],
          unsafeOriginalText: "__FORBIDDEN_COMPANY_EXPLANATION__",
        },
      }),
    (error: unknown) =>
      error instanceof CandidateScenarioPackageProjectionError &&
      error.code === "CANDIDATE_SCENARIO_PACKAGE_UNAVAILABLE"
  );
}

function assertNoForbiddenPaths(value: unknown, path = "dto") {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoForbiddenPaths(item, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, item] of Object.entries(value)) {
    assert.equal(FORBIDDEN_PATH_KEYS.has(key), false, `forbidden path ${path}.${key}`);
    assertNoForbiddenPaths(item, `${path}.${key}`);
  }
}

assertCandidateDtoProjection();
assertFailClosedProjection();
assertLegacyTopLevelCompatibility();
assertServerDerivedPresentationUsesPersistedRoleIdentity();
assertExactMaviLimanP21DtoBoundary();
assertRedactedPreviewCannotCrossCandidateBoundary();

console.log("candidate scenario package DTO tests passed");
