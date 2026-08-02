import assert from "node:assert/strict";
import { buildAiScenarioInputSnapshot } from "../lib/ai-scenario-generation/generator";
import { normalizeAiScenarioSuggestions } from "../lib/ai-scenario-generation/normalizer";
import type { AiScenarioOutput } from "../lib/ai-scenario-generation/types";
import {
  buildEvaluationApproachSnapshotFromApprovedPlan,
  EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
  parseEvaluationApproachSnapshot,
} from "../lib/evaluation-approach-material-contract";
import { hashApprovedEvaluationPlanJson } from "../lib/evaluation-approach-resolution";
import {
  APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_FRAMEWORK_VERSION,
  type ApprovedEvaluationPlan,
} from "../lib/evaluation-framework/types";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";
import { suggestionCreateData } from "../lib/scenario-suggestions-db";

const CANONICAL_CODE_REVIEW_SNAPSHOT = {
  id: "code_review",
  label: "Code review",
  taskClass: "review_critique_validate",
  expectedMaterialKinds: ["source_code"],
  materialContractVersion: EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
} as const;

function main() {
  const plan = approvedPlan("code_review");
  const planJson = JSON.stringify(plan);
  const planHash = hashApprovedEvaluationPlanJson(planJson);
  const analysis = frontendAnalysis(plan, planHash);

  assertApprovedPlanBuildsCanonicalGenerationSnapshot(analysis, planHash);
  assertScenarioTaxonomyCannotOverrideApprovedApproach(analysis);
  assertUnknownApproachesAreNullSafe(plan);
  assertCanonicalSnapshotJsonIsStable(plan);
  assertSuggestionPersistenceKeepsParserFacingContract(analysis, planHash);

  console.log("evaluation-approach scenario-normalization tests passed");
}

function assertApprovedPlanBuildsCanonicalGenerationSnapshot(
  analysis: SavedJobAnalysis,
  planHash: string
) {
  const input = buildAiScenarioInputSnapshot(analysis);

  assert.deepEqual(
    buildEvaluationApproachSnapshotFromApprovedPlan(
      analysis.approvedEvaluationPlan
    ),
    CANONICAL_CODE_REVIEW_SNAPSHOT
  );
  assert.deepEqual(input.evaluationApproach, CANONICAL_CODE_REVIEW_SNAPSHOT);
  assert.equal(input.approvedEvaluationPlan?.approachId, "code_review");
  assert.equal(input.approvedEvaluationPlanHash, planHash);
  assert.match(planHash, /^[a-f0-9]{64}$/);
}

function assertScenarioTaxonomyCannotOverrideApprovedApproach(
  analysis: SavedJobAnalysis
) {
  const rawCodeReview = normalizeAiScenarioSuggestions(
    aiOutput("Code review"),
    analysis
  )[0];

  // Frontend taxonomy is intentionally presentation-oriented. It may relabel
  // the scenario while the approved evaluation approach remains authoritative.
  assert.equal(rawCodeReview.scenarioFormat, "FEATURE_IMPLEMENTATION");
  assert.equal(rawCodeReview.scenarioType, "Özellik geliştirme");
  assert.deepEqual(
    rawCodeReview.evaluationApproach,
    CANONICAL_CODE_REVIEW_SNAPSHOT
  );

  const rawAlternateApproach = normalizeAiScenarioSuggestions(
    aiOutput("Feature design"),
    analysis
  )[0];
  assert.deepEqual(
    rawAlternateApproach.evaluationApproach,
    CANONICAL_CODE_REVIEW_SNAPSHOT,
    "A model-provided alternate approach label must not replace the approved plan"
  );
  assert.equal(
    rawAlternateApproach.approvedEvaluationPlanHash,
    analysis.approvedEvaluationPlanHash
  );
}

function assertUnknownApproachesAreNullSafe(plan: ApprovedEvaluationPlan) {
  assert.equal(buildEvaluationApproachSnapshotFromApprovedPlan(null), null);
  assert.equal(buildEvaluationApproachSnapshotFromApprovedPlan(undefined), null);
  assert.equal(
    buildEvaluationApproachSnapshotFromApprovedPlan({
      approachId: "future_unknown_approach",
    }),
    null
  );
  assert.equal(parseEvaluationApproachSnapshot(null), null);
  assert.equal(parseEvaluationApproachSnapshot({}), null);
  assert.equal(
    parseEvaluationApproachSnapshot({ id: "future_unknown_approach" }),
    null
  );

  const unknownPlan = {
    ...plan,
    approachId: "future_unknown_approach",
  };
  const analysis = frontendAnalysis(
    unknownPlan,
    hashApprovedEvaluationPlanJson(JSON.stringify(unknownPlan))
  );
  assert.doesNotThrow(() => buildAiScenarioInputSnapshot(analysis));
  assert.equal(
    buildAiScenarioInputSnapshot(analysis).evaluationApproach,
    null
  );
  assert.equal(
    normalizeAiScenarioSuggestions(aiOutput("Code review"), analysis)[0]
      .evaluationApproach,
    null
  );
}

function assertCanonicalSnapshotJsonIsStable(plan: ApprovedEvaluationPlan) {
  const canonical = buildEvaluationApproachSnapshotFromApprovedPlan(plan);
  const canonicalJson = JSON.stringify(canonical);

  assert.equal(
    canonicalJson,
    '{"id":"code_review","label":"Code review","taskClass":"review_critique_validate","expectedMaterialKinds":["source_code"],"materialContractVersion":"evaluation-approach-material-contract-v1"}'
  );
  assert.equal(
    JSON.stringify(buildEvaluationApproachSnapshotFromApprovedPlan(plan)),
    canonicalJson
  );
  assert.equal(
    JSON.stringify(
      parseEvaluationApproachSnapshot({
        materialContractVersion: "untrusted-version",
        expectedMaterialKinds: ["feature_brief"],
        taskClass: "design_implement",
        label: "Feature design",
        id: "code_review",
      })
    ),
    canonicalJson,
    "Only the canonical ID may determine persisted snapshot content and order"
  );
}

function assertSuggestionPersistenceKeepsParserFacingContract(
  analysis: SavedJobAnalysis,
  planHash: string
) {
  const draft = normalizeAiScenarioSuggestions(
    aiOutput("Feature design"),
    analysis
  )[0];
  const createData = suggestionCreateData({
    jobAnalysisId: analysis.id,
    draft,
    source: "AI",
    generationKey: "evaluation-approach-test",
    aiMetadata: {
      isAiGenerated: true,
      provider: "openai",
      model: "test-model",
      promptVersion: "test-prompt-v1",
      schemaVersion: "test-schema-v1",
      attemptId: "attempt-evaluation-approach-test",
      metadata: {
        evidenceExpectations: ["source code review findings"],
        scenarioEngineBrief: "Review the supplied frontend source code.",
      },
    },
  });

  assert.equal(typeof createData.aiMetadataJson, "string");
  const metadata = JSON.parse(createData.aiMetadataJson!) as Record<
    string,
    unknown
  >;
  assert.deepEqual(metadata.evidenceExpectations, [
    "source code review findings",
  ]);
  assert.equal(
    metadata.scenarioEngineBrief,
    "Review the supplied frontend source code."
  );
  assert.deepEqual(
    parseEvaluationApproachSnapshot(metadata.evaluationApproach),
    CANONICAL_CODE_REVIEW_SNAPSHOT
  );
  assert.equal(metadata.approvedEvaluationPlanHash, planHash);
  assert.equal(createData.aiAttemptId, "attempt-evaluation-approach-test");
  assert.equal(createData.aiProvider, "openai");
  assert.equal(createData.aiModel, "test-model");
}

function approvedPlan(approachId: string): ApprovedEvaluationPlan {
  return {
    schemaVersion: APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
    catalogVersion: EVALUATION_FRAMEWORK_VERSION,
    approvedJobAnalysisId: "maviliman-frontend-job",
    evaluationIntent: "balanced_evidence",
    measurementAreaIds: [
      "ui_component_behavior",
      "state_management",
      "responsive_accessibility",
    ],
    customMeasurementAreas: [],
    priorityIds: [
      "correctness_quality",
      "validation_testing",
      "ux_accessibility",
    ],
    approachId,
    customApproach: null,
    durationMinutes: 45,
    depth: "balanced",
    companyNotes: null,
    approvedBy: "evaluation-approach-test",
    approvedAt: "2026-07-20T00:00:00.000Z",
    sourceAiPlanRunId: "plan-run-evaluation-approach-test",
    planInputHash: "a".repeat(64),
  };
}

function frontendAnalysis(
  plan: ApprovedEvaluationPlan,
  planHash: string
): SavedJobAnalysis {
  return {
    id: "maviliman-frontend-job",
    companyProfileId: "maviliman-company",
    companyName: "MaviLiman",
    sector: "Liman operasyonları",
    productType: "Liman operasyon platformu",
    targetUsers: "Liman operasyon ekipleri",
    companyDescription:
      "MaviLiman liman ekipleri için web tabanlı operasyon araçları geliştirir.",
    realBusinessProblems:
      "Operasyon ekranındaki karmaşık frontend akışları güvenle incelenmelidir.",
    jobTitle: "Frontend Developer",
    roleFamily: "Frontend",
    seniority: "Mid",
    jobPostText: "React ve TypeScript ile erişilebilir arayüzler geliştirir.",
    firstMonthResponsibilities:
      "Mevcut React bileşenlerini inceleyip riskleri ve iyileştirmeleri belirler.",
    successDefinition:
      "Kaynak kod üzerinden somut bulgular ve doğrulama adımları sunar.",
    techStack: ["React", "TypeScript"],
    mustHaveSkills: ["React", "TypeScript", "Accessibility"],
    niceToHaveSkills: ["Testing Library"],
    criticalSkillAreas: ["UI component davranışı", "State yönetimi"],
    evaluationPriorities: ["Doğruluk ve kalite", "Doğrulama ve test"],
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit: "45 dk",
    scenarioPreference: "Code review",
    wantsCustomScenario: false,
    publicationStatus: "DRAFT",
    draftStep: 0,
    analysisOutput: {
      companyContextSummary:
        "MaviLiman, liman operasyon ekipleri için frontend araçları geliştirir.",
      roleFamily: "Frontend",
      seniority: "Mid",
      criticalSkillAtlasAreas: [
        "UI component davranışı",
        "State yönetimi",
      ],
      recommendedDuration: "45 dakika",
      businessProblems: ["Mevcut arayüz kodunun kalite riskleri"],
      testedSkillRecommendations: ["React", "TypeScript"],
      supportingSkillRecommendations: ["Accessibility"],
      recommendedScenarioType: "Code review",
      scenarioBriefText:
        "Mevcut React bileşenini kod kanıtları üzerinden incelet.",
      customScenarioIncluded: false,
    },
    scenarioBrief: null,
    approvedEvaluationPlan: plan,
    approvedEvaluationPlanHash: planHash,
    aiScenarioGenerationCount: 0,
    createdAt: "2026-07-20T00:00:00.000Z",
    updatedAt: "2026-07-20T00:00:00.000Z",
  };
}

function aiOutput(scenarioType: string): AiScenarioOutput {
  return {
    companyContextSummary:
      "MaviLiman liman operasyon ekiplerine frontend araçları sunar.",
    roleContextSummary:
      "Frontend Developer rolünde mevcut React kodunu okuma ve riskleri açıklama ölçülür.",
    highlightedBusinessProblems: [
      "Mevcut React bileşeninde erişilebilirlik ve state riskleri bulunuyor.",
    ],
    testedSkillRecommendations: ["React", "TypeScript"],
    supportingSkillRecommendations: ["Accessibility"],
    scenarioEngineBrief:
      "Adayın mevcut frontend kaynak kodunu incelemesini sağla.",
    guardrailWarnings: [],
    scenarioOptions: [
      {
        level: "balanced",
        title: "Liman operasyon paneli React bileşeni incelemesi",
        whyRecommended:
          "Mevcut kod üzerindeki somut kalite bulgularını görünür kılar.",
        estimatedMinutes: 45,
        difficulty: "balanced",
        scenarioType,
        reportedProblem:
          "React bileşeninde state, erişilebilirlik ve hata yönetimi riskleri var.",
        candidateTask:
          "Verilen React kaynak kodunu inceleyip riskleri, düzeltmeleri ve test adımlarını açıklayın.",
        answerSections: ["Bulgular", "Önerilen düzeltmeler", "Test planı"],
        testedSkills: ["React", "TypeScript"],
        supportingSkills: ["Accessibility"],
        measuredSkillAreas: [
          "UI component davranışı",
          "State yönetimi",
        ],
        expectedStrongSignals: [
          "Aday, bulguyu kaynak koddaki ilgili bileşen davranışıyla ilişkilendirir.",
          "Aday, önerdiği düzeltmeyi somut bir test ile doğrular.",
        ],
        expectedWeakSignals: [
          "Aday, kaynak koddan bir bulgu göstermeden genel öneriler sunar.",
          "Aday, düzeltmenin nasıl test edileceğini açıklamaz.",
        ],
        followUpSeeds: [
          "Bu bulguyu hangi test ile doğrularsınız?",
          "En yüksek kullanıcı etkisine sahip risk hangisidir?",
        ],
        evidenceExpectations: ["Kaynak kod satırlarına dayalı bulgular"],
        scenarioEngineBrief:
          "Aday mevcut React kodunu inceleyip somut bulgular üretmelidir.",
      },
    ],
  };
}

main();
