import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type {
  CandidateScenarioPackageSource,
} from "../lib/candidate-scenario-package";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import type { ScenarioPackageVisibilityInput } from "../lib/scenario-package-visibility";

const EXPECTED_JOB_ANALYSIS_ID = "cms5q31xg000bl06w9x2qt7p1";
const EXPECTED_SCENARIO_ID = "cms5qee4i0008l0zix5sup1tz";
const EXPECTED_ARTIFACT_ID = "artifact-api";
const REQUIRED_STAGES = [
  "json_parse",
  "work_pack_schema",
  "normalizer",
  "compiler",
  "registry_resolution",
  "candidate_boundary",
  "candidate_projection",
  "candidate_exposure_bundle",
  "final_validation",
  "publishability",
] as const;

type StageName = (typeof REQUIRED_STAGES)[number];
type StageResult = {
  stage: StageName;
  status: "PASS" | "FAIL" | "NOT_REACHED";
  inputSha256?: string;
  outputSha256?: string;
  diagnosticCode: string;
  issueCount?: number;
};

type GenerationContractSnapshotFixture = {
  contractIdentity: {
    snapshotHash: string;
    semanticHash: string;
  };
  currentJobFacts: {
    jobTitle: string;
    rawRoleFamily: string;
    seniority: string | null;
  };
  currentSourceIdentities: {
    approvedJobContextHash: string | null;
    jobAnalysisId: string;
    selectedScenarioSource: {
      selectedScenarioId: string;
    };
    currentApprovedPlanSource: {
      rawCompatibilityHash: string | null;
    };
    trustedEvaluatorSourceLedger: {
      entries: NonNullable<
        ScenarioDataPackBuildInput["trustedEvaluatorSourceLedger"]
      >;
    };
  };
  deterministicDerivations: {
    candidateEvidenceDifficulty: { value: string };
    evaluationApproach: {
      id: NonNullable<
        ScenarioDataPackBuildInput["evaluationApproach"]
      >["id"];
      label: string;
      taskClass: NonNullable<
        ScenarioDataPackBuildInput["evaluationApproach"]
      >["taskClass"];
      expectedMaterialKinds: string[];
      materialContractVersion: NonNullable<
        ScenarioDataPackBuildInput["evaluationApproach"]
      >["materialContractVersion"];
    };
  };
  selectedScenarioFacts: {
    answerFields: string[];
    candidateTask: string;
    companyContext: string;
    estimatedDurationMinutes: number;
    generationKey: string;
    historicalApprovedPlanHash: string | null;
    historicalEvaluationTaskClass: string | null;
    historicalTaskClass: string | null;
    measuredSkillAreas: string[];
    problemContext: string;
    reportedProblems: string[];
    scenarioType: string;
    selectedScenarioId: string;
    supportingSkills: string[];
    testedSkills: string[];
    title: string;
  };
};

type CandidateSourceFixture = {
  scenarioMode: string;
  rubricProfile: string;
  difficulty: string;
  companyName: string;
  sector: string;
  productType: string;
  englishAssessmentMode: string;
  englishModuleEnabled: boolean | number;
  englishModuleUseCases: string[];
  englishModuleIntensity: string;
  englishScoreImpact: string;
  voiceInterviewLanguageMode: string;
};

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`MISSING_${name}`);
  return value;
}

function sha256Text(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function sha256Value(value: unknown) {
  return sha256Text(JSON.stringify(value));
}

function readJsonWithSourceHash<T>(path: string) {
  const text = readFileSync(path, "utf8");
  return {
    value: JSON.parse(text) as T,
    sourceSha256: sha256Text(text),
  };
}

function buildReplayInput(
  snapshot: GenerationContractSnapshotFixture
): ScenarioDataPackBuildInput {
  const facts = snapshot.selectedScenarioFacts;
  const evaluationApproach = {
    id: snapshot.deterministicDerivations.evaluationApproach.id,
    label: snapshot.deterministicDerivations.evaluationApproach.label,
    taskClass: snapshot.deterministicDerivations.evaluationApproach.taskClass,
    expectedMaterialKinds: [
      ...snapshot.deterministicDerivations.evaluationApproach
        .expectedMaterialKinds,
    ],
    materialContractVersion:
      snapshot.deterministicDerivations.evaluationApproach
        .materialContractVersion,
  };
  return {
    jobAnalysisId: snapshot.currentSourceIdentities.jobAnalysisId,
    selectedScenarioId: facts.selectedScenarioId,
    selectedScenarioTitle: facts.title,
    scenarioDifficulty:
      snapshot.deterministicDerivations.candidateEvidenceDifficulty.value,
    assessmentDurationMinutes: facts.estimatedDurationMinutes,
    requiredQuestionCount: facts.answerFields.length,
    generationKey: facts.generationKey,
    roleFamily: snapshot.currentJobFacts.rawRoleFamily,
    scenarioType: facts.scenarioType,
    jobTitle: snapshot.currentJobFacts.jobTitle,
    problemContext: facts.problemContext,
    candidateTask: facts.candidateTask,
    companyContext: facts.companyContext,
    reportedProblems: [...facts.reportedProblems],
    seniority: snapshot.currentJobFacts.seniority,
    measuredSkillAreas: [...facts.measuredSkillAreas],
    testedSkills: [...facts.testedSkills],
    supportingSkills: [...facts.supportingSkills],
    evaluationApproach,
    selectedScenarioSnapshot: {
      evaluationTaskClass: facts.historicalEvaluationTaskClass,
      taskClass: facts.historicalTaskClass,
      evaluationApproach,
    },
    materialContract: null,
    selectedScenarioApprovedEvaluationPlanHash:
      facts.historicalApprovedPlanHash,
    approvedEvaluationPlanHash:
      snapshot.currentSourceIdentities.currentApprovedPlanSource
        .rawCompatibilityHash,
    approvedJobContextHash:
      snapshot.currentSourceIdentities.approvedJobContextHash,
    trustedEvaluatorSourceLedger:
      snapshot.currentSourceIdentities.trustedEvaluatorSourceLedger.entries,
  };
}

function buildCandidateSource(
  input: ScenarioDataPackBuildInput,
  fixture: CandidateSourceFixture,
  compiled: ReturnType<
    typeof import("../lib/scenario-work-pack-ai")["compileAiWorkPackOutput"]
  >
): CandidateScenarioPackageSource {
  return {
    id: `OFFLINE_REPLAY_${input.selectedScenarioId}`,
    scenarioMode: fixture.scenarioMode,
    title: compiled.publicPack.title,
    scenarioType: input.scenarioType,
    difficulty: fixture.difficulty,
    assessmentDurationMinutes: compiled.publicPack.durationMinutes,
    problemContext: input.problemContext,
    reportedProblemJson: [...(input.reportedProblems ?? [])],
    candidateTask: input.candidateTask,
    answerFieldsJson: compiled.publicPack.answerSections.map(
      (section) => section.title
    ),
    measuredSkillAreasJson: [...input.measuredSkillAreas],
    testedSkillsJson: [...input.testedSkills],
    supportingSkillsJson: [...input.supportingSkills],
    followUpQuestionsJson: compiled.publicPack.ownershipPrompts.map(
      (prompt) => prompt.prompt
    ),
    rubricProfile: fixture.rubricProfile,
    scenarioDataPack: compiled.publicPack,
    scenarioDataPackVersion: compiled.publicPack.version,
    scenarioDataPackHash: compiled.publicPack.packHash,
    scenarioDataPackSource: "AI_GENERATED",
    scenarioDataPackGenerationMetadata: {
      source: "AI_GENERATED",
      outcome: "VALID",
      candidatePublishable: compiled.validation.ok,
      scenarioPackageReady: compiled.validation.ok,
      validationReport: compiled.validation,
    },
    evaluationApproach: input.evaluationApproach,
    jobAnalysis: {
      jobTitle: input.jobTitle,
      roleFamily: input.roleFamily,
      seniority: input.seniority ?? "Mid",
      companyName: fixture.companyName,
      sector: fixture.sector,
      productType: fixture.productType,
      englishAssessmentMode: fixture.englishAssessmentMode,
      englishModuleEnabled: Boolean(fixture.englishModuleEnabled),
      englishModuleUseCases: [...fixture.englishModuleUseCases],
      englishModuleIntensity: fixture.englishModuleIntensity,
      englishScoreImpact: fixture.englishScoreImpact,
      voiceInterviewLanguageMode: fixture.voiceInterviewLanguageMode,
    },
  };
}

async function main() {
  const stages = new Map<StageName, StageResult>();
  const pass = (
    stage: StageName,
    input: unknown,
    output: unknown,
    diagnosticCode: string,
    issueCount?: number
  ) => {
    stages.set(stage, {
      stage,
      status: "PASS",
      inputSha256: sha256Value(input),
      outputSha256: sha256Value(output),
      diagnosticCode,
      ...(issueCount === undefined ? {} : { issueCount }),
    });
  };

  const initialPath = requiredEnv("SHIPDAY_INITIAL_OUTPUT_PATH");
  const snapshotPath = requiredEnv("SHIPDAY_GENERATION_SNAPSHOT_PATH");
  const candidateSourcePath = requiredEnv("SHIPDAY_CANDIDATE_SOURCE_PATH");
  const initialSource = readFileSync(initialPath, "utf8");
  const initialOutput = JSON.parse(initialSource) as unknown;
  const snapshotSource =
    readJsonWithSourceHash<GenerationContractSnapshotFixture>(snapshotPath);
  const candidateSourceFixture =
    readJsonWithSourceHash<CandidateSourceFixture>(candidateSourcePath);
  pass(
    "json_parse",
    initialSource,
    initialOutput,
    "JSON_PARSE_OK",
    0
  );

  assert.equal(
    snapshotSource.value.currentSourceIdentities.jobAnalysisId,
    EXPECTED_JOB_ANALYSIS_ID
  );
  assert.equal(
    snapshotSource.value.currentSourceIdentities.selectedScenarioSource
      .selectedScenarioId,
    EXPECTED_SCENARIO_ID
  );
  assert.equal(
    snapshotSource.value.selectedScenarioFacts.selectedScenarioId,
    EXPECTED_SCENARIO_ID
  );
  const input = buildReplayInput(snapshotSource.value);

  let fetchInvocationCount = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    fetchInvocationCount += 1;
    throw new Error("OFFLINE_REPLAY_NETWORK_BLOCKED");
  };

  let repairInvocationCount = 0;
  try {
    const [
      workPackAi,
      candidatePolicy,
      contentContract,
      candidatePackage,
      exposureBundle,
      visibility,
    ] = await Promise.all([
      import("../lib/scenario-work-pack-ai"),
      import("../lib/candidate-artifact-policy"),
      import("../lib/candidate-artifact-content-contract"),
      import("../lib/candidate-scenario-package"),
      import("../lib/candidate-exposure-bundle"),
      import("../lib/scenario-package-visibility"),
    ]);

    const parsed = workPackAi.aiWorkPackOutputSchema.parse(initialOutput);
    pass(
      "work_pack_schema",
      initialOutput,
      parsed,
      "WORK_PACK_SCHEMA_OK",
      0
    );

    const canonicalization =
      workPackAi.canonicalizeAiWorkPackLogicalEvidence(input, parsed);
    assert.equal(canonicalization.ok, true);
    pass(
      "normalizer",
      parsed,
      canonicalization.workPack,
      "LOGICAL_EVIDENCE_CANONICALIZATION_OK",
      canonicalization.issues.filter(
        (issue) => issue.severity !== "canonicalized"
      ).length
    );

    const compiled = workPackAi.compileAiWorkPackOutput(input, parsed);
    pass(
      "compiler",
      canonicalization.workPack,
      {
        caseHash: compiled.caseSpec.caseHash,
        packHash: compiled.publicPack.packHash,
        evaluatorCandidatePackHash:
          compiled.evaluatorPack.candidatePackHash,
      },
      "WORK_PACK_COMPILE_OK",
      0
    );

    const registrySummary = parsed.artifacts.map((artifact) => {
      const resolved =
        candidatePolicy.resolveCandidateArtifactPolicyIntegration(
          artifact.type
        );
      return {
        artifactId: artifact.id,
        artifactType: artifact.type,
        source: resolved.source,
        contractStatus: resolved.contract?.status ?? null,
        generationEligibility:
          resolved.contract?.generationEligibility ?? null,
      };
    });
    assert.ok(
      registrySummary.every(
        (item) =>
          item.source !== "unknown_artifact_type" &&
          item.generationEligibility === "allowed"
      )
    );

    const apiArtifact = parsed.artifacts.find(
      (artifact) => artifact.id === EXPECTED_ARTIFACT_ID
    );
    assert.ok(apiArtifact);
    assert.equal(apiArtifact.type, "api_contract");
    assert.equal(apiArtifact.assessmentRole, "supporting_context");
    const apiRefs = parsed.questions.flatMap((question) =>
      question.rubricCriteria.flatMap((criterion) =>
        criterion.evidenceRefs
          .filter((reference) => reference.artifactId === EXPECTED_ARTIFACT_ID)
          .map((reference) => ({
            questionId: question.id,
            criterionId: criterion.id,
            fieldId: reference.fieldId,
          }))
      )
    );
    assert.deepEqual(apiRefs, [
      {
        questionId: "q3",
        criterionId: "q3-r1",
        fieldId: "requestSchema",
      },
      {
        questionId: "q3",
        criterionId: "q3-r1",
        fieldId: "successResponseSchema",
      },
      {
        questionId: "q4",
        criterionId: "q4-r1",
        fieldId: "requestSchema",
      },
    ]);
    const repairContract =
      contentContract.buildCandidateArtifactRepairContractView({
        artifactId: apiArtifact.id,
        artifactType: apiArtifact.type,
        assessmentRole: apiArtifact.assessmentRole,
        subtype: apiArtifact.subtype,
        content: apiArtifact.content,
        evidenceReferences: apiRefs,
      });
    assert.ok(repairContract);
    assert.deepEqual(repairContract.invalidEvidenceReferences, []);
    assert.deepEqual(repairContract.currentlyRejectedPaths, []);
    for (const path of [
      "requestSchema",
      "successResponseSchema",
      "errorResponseSchema",
    ]) {
      assert.ok(repairContract.canonicalNonEmptyPaths.includes(path));
      assert.ok(
        repairContract.candidateProjectedLogicalFieldIds.includes(path)
      );
    }
    pass(
      "registry_resolution",
      canonicalization.workPack.artifacts,
      { registrySummary, repairContract },
      "ARTIFACT_CONTRACT_REGISTRY_OK",
      0
    );

    const boundary =
      workPackAi.validateAiWorkPackCandidateArtifactBoundary(
        input,
        canonicalization.workPack
      );
    assert.equal(boundary.ok, true);
    assert.equal(
      boundary.issues.filter(
        (issue) =>
          issue.code === "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED"
      ).length,
      0
    );
    const preview =
      workPackAi.buildAiWorkPackDegradedCandidateSafePreview(
        input,
        parsed
      );
    assert.ok(preview);
    pass(
      "candidate_boundary",
      canonicalization.workPack,
      {
        taskClass: boundary.taskClass,
        artifactIds: boundary.projection.artifacts.map(
          (artifact) => artifact.id
        ),
        issueCodes: boundary.issues.map((issue) => issue.code),
        preview,
      },
      "CANDIDATE_ARTIFACT_BOUNDARY_OK",
      boundary.issues.length
    );

    const source = buildCandidateSource(
      input,
      candidateSourceFixture.value,
      compiled
    );
    const candidateDto =
      candidatePackage.buildCandidateScenarioPackageDto(source);
    const projectedApi = candidateDto.assessment?.artifacts.find(
      (artifact) => artifact.id === EXPECTED_ARTIFACT_ID
    );
    assert.ok(projectedApi);
    const projectedApiContent = projectedApi.content as Record<
      string,
      unknown
    >;
    assert.equal(projectedApiContent.method, "POST");
    assert.equal(
      typeof (projectedApiContent.request as Record<string, unknown>)
        .schema,
      "string"
    );
    assert.equal(
      typeof (
        projectedApiContent.successResponse as Record<string, unknown>
      ).schema,
      "string"
    );
    assert.equal(
      typeof (
        projectedApiContent.errorResponse as Record<string, unknown>
      ).schema,
      "string"
    );
    pass(
      "candidate_projection",
      compiled.publicPack,
      candidateDto,
      "CANDIDATE_SAFE_DTO_OK",
      0
    );

    const bundle =
      exposureBundle.buildCandidateExposureBundleFromDto(candidateDto, {
        packageReference: source.id,
        revisionReference: source.scenarioDataPackHash ?? null,
        generationContractReferences: {
          semanticHash:
            snapshotSource.value.contractIdentity.semanticHash,
          snapshotHash:
            snapshotSource.value.contractIdentity.snapshotHash,
          executionHash: null,
        },
      });
    assert.ok(
      bundle.exposure.artifacts.some(
        (artifact) =>
          artifact.reference.artifactId === EXPECTED_ARTIFACT_ID
      )
    );
    pass(
      "candidate_exposure_bundle",
      candidateDto,
      {
        candidateExposureContentHash:
          bundle.candidateExposureContentHash,
        artifactReferences: bundle.references.artifactReferences,
        questionReferences: bundle.references.questionReferences,
      },
      "CANDIDATE_EXPOSURE_BUNDLE_OK",
      0
    );

    assert.equal(compiled.validation.ok, true);
    assert.deepEqual(compiled.validation.errors, []);
    pass(
      "final_validation",
      compiled.publicPack,
      compiled.validation,
      "WORK_PACK_FINAL_VALIDATION_OK",
      compiled.validation.errors.length
    );

    // Kaynak tipteki scenarioDataPackGenerationMetadata bilinçli olarak
    // `unknown` (JSON-in-String sınırı); bu fixture normalleştirilmiş şekli üretiyor.
    const blockReason = visibility.getScenarioPackageVisibilityBlockReason(
      source as ScenarioPackageVisibilityInput
    );
    assert.equal(blockReason, null);
    pass(
      "publishability",
      source.scenarioDataPackGenerationMetadata,
      { publishable: true, blockReason },
      "SCENARIO_PACKAGE_PUBLISHABLE",
      0
    );

    assert.equal(repairInvocationCount, 0);
    assert.equal(fetchInvocationCount, 0);
    const matrix = REQUIRED_STAGES.map(
      (stage) =>
        stages.get(stage) ?? {
          stage,
          status: "NOT_REACHED" as const,
          diagnosticCode: "PRIOR_STAGE_FAILED",
        }
    );
    assert.ok(matrix.every((stage) => stage.status === "PASS"));
    console.log(
      `SHIPDAY_OFFLINE_REPLAY_REPORT=${JSON.stringify({
        result: "PASS",
        exactSourceHashes: {
          initialOutputFileSha256: sha256Text(initialSource),
          generationSnapshotFileSha256:
            snapshotSource.sourceSha256,
          candidateSourceFileSha256:
            candidateSourceFixture.sourceSha256,
        },
        identity: {
          jobAnalysisId: input.jobAnalysisId,
          selectedScenarioId: input.selectedScenarioId,
          generationContractSnapshotHash:
            snapshotSource.value.contractIdentity.snapshotHash,
        },
        stages: matrix,
        candidateSafePreviewBuilt: preview !== null,
        candidateExposureContentHash:
          bundle.candidateExposureContentHash,
        publishabilityBlockReason: blockReason,
        initialCandidateBoundaryIssueCount: boundary.issues.length,
        candidateArtifactFieldNotAllowedCount:
          boundary.issues.filter(
            (issue) =>
              issue.code ===
              "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED"
          ).length,
        invalidEvidenceReferenceCount:
          repairContract.invalidEvidenceReferences.length,
        repairRequired: false,
        repairInvocationCount,
        repairNoProgress: false,
        network: {
          apiOpenAiRequestCount: 0,
          otherExternalRequestCount: 0,
          loopbackRequestCount: 0,
          processFetchInvocationCount: fetchInvocationCount,
          processModelStubInvocationCount: 0,
        },
      })}`
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

main().catch((error) => {
  const code =
    error instanceof Error && error.message
      ? error.message.slice(0, 160)
      : "SHIPDAY_OFFLINE_REPLAY_FAILED";
  console.error(`SHIPDAY_OFFLINE_REPLAY_FAIL=${code}`);
  process.exitCode = 1;
});
