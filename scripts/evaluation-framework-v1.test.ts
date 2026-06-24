import assert from "node:assert/strict";
import {
  EVALUATION_APPROACH_CATALOG,
  EVALUATION_PRIORITY_CATALOG,
  MEASUREMENT_AREA_CATALOG,
} from "../lib/evaluation-framework/catalog";
import {
  buildEvaluationPlanInput,
  type EvaluationPlanSourceInput,
} from "../lib/evaluation-framework/input";
import {
  approveEvaluationPlanDraft,
  buildManualEvaluationPlanDraft,
  evaluationPlanSummary,
} from "../lib/evaluation-framework/plan";
import { aiEvaluationPlanDraftSchema } from "../lib/evaluation-framework/schema";
import { generateScenarioSuggestions } from "../lib/scenario-engine";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";

const MODEL = "gpt-5.4-mini";

const roleFixtures = [
  {
    id: "backend-junior",
    source: source({ roleFamily: "Backend", jobTitle: "Backend Developer", seniority: "Junior" }),
    expectedAreas: [
      "code_reading_debugging",
      "api_service_behavior",
      "data_modeling_persistence",
      "validation_quality",
      "test_design",
      "technical_business_communication",
    ],
    expectedPriorities: [
      "correctness_quality",
      "validation_testing",
      "product_business_logic",
      "technical_communication",
    ],
    expectedApproaches: ["debugging_root_cause", "code_review", "feature_design"],
  },
  {
    id: "full-stack-mid",
    source: source({
      roleFamily: "Full-stack",
      jobTitle: "Full Stack Developer",
      seniority: "Mid",
      coreSkills: ["React", "Next.js", "Node.js", "REST API"],
    }),
    expectedAreas: [
      "ui_component_behavior",
      "api_service_behavior",
      "data_flow_integration",
      "data_modeling_persistence",
      "test_design",
    ],
    expectedApproaches: ["end_to_end_implementation", "code_review", "debugging_root_cause"],
  },
  {
    id: "frontend-junior",
    source: source({ roleFamily: "Frontend", jobTitle: "Frontend Developer", seniority: "Junior" }),
    expectedAreas: [
      "ui_component_behavior",
      "state_management",
      "responsive_accessibility",
      "data_flow_integration",
      "test_design",
    ],
  },
  {
    id: "data-analyst-junior",
    source: source({ roleFamily: "Data/Analytics", jobTitle: "Data Analyst", seniority: "Junior", coreSkills: ["SQL", "BI"] }),
    expectedAreas: [
      "sql_metric_analysis",
      "data_validation_quality",
      "product_business_context",
      "evidence_based_reasoning",
      "technical_business_communication",
    ],
  },
  {
    id: "data-engineering-mid",
    source: source({ roleFamily: "Data Engineering", jobTitle: "Data Engineer", seniority: "Mid", coreSkills: ["ETL", "SQL"] }),
    expectedAreas: [
      "data_pipeline_transformation",
      "data_modeling_analytics",
      "data_validation_quality",
      "operational_reliability",
      "cloud_infrastructure_automation",
    ],
  },
  {
    id: "ai-engineering-intern",
    source: source({ roleFamily: "AI Engineering", jobTitle: "AI Engineering Intern", seniority: "Intern", coreSkills: ["Python", "SQL", "training data"] }),
    expectedAreas: [
      "training_data_quality",
      "llm_output_evaluation",
      "model_ml_evaluation",
      "validation_quality",
    ],
    mustNotDefaultAreas: ["architecture_maintainability", "performance_scalability"],
    expectedApproaches: ["ai_llm_workflow_evaluation", "data_quality_pipeline_case", "code_review"],
  },
  {
    id: "qa-junior",
    source: source({ roleFamily: "QA/Test Automation", jobTitle: "QA Engineer", seniority: "Junior", coreSkills: ["test design"] }),
    expectedAreas: [
      "test_design",
      "defect_risk_analysis",
      "code_reading_debugging",
      "technical_business_communication",
      "validation_quality",
    ],
  },
  {
    id: "devops-mid",
    source: source({ roleFamily: "DevOps/Platform", jobTitle: "SRE Engineer", seniority: "Mid", coreSkills: ["observability", "CI/CD"] }),
    expectedAreas: [
      "observability_incident_analysis",
      "operational_reliability",
      "cloud_infrastructure_automation",
      "security_privacy_reasoning",
      "performance_scalability",
    ],
  },
  {
    id: "support-implementation-junior",
    source: source({ roleFamily: "Technical Support", jobTitle: "Implementation Specialist", seniority: "Junior", coreSkills: ["integration troubleshooting"] }),
    expectedAreas: [
      "customer_implementation_troubleshooting",
      "configuration_integration_reasoning",
      "evidence_based_reasoning",
      "technical_business_communication",
      "product_business_context",
    ],
  },
];

assert.equal(MEASUREMENT_AREA_CATALOG.length, 37);
assert.equal(EVALUATION_PRIORITY_CATALOG.length, 12);
assert.equal(EVALUATION_APPROACH_CATALOG.length, 14);

for (const fixture of roleFixtures) {
  const draft = plan(fixture.source);
  assert.equal(aiEvaluationPlanDraftSchema.safeParse(draft).success, true, fixture.id);
  const areaIds = draft.measurementAreaCandidates.map((item) => item.id);
  assertIncludes(areaIds, fixture.expectedAreas, `${fixture.id} areas`);
  if (fixture.expectedPriorities) {
    assertIncludes(
      draft.priorityCandidates.map((item) => item.id),
      fixture.expectedPriorities,
      `${fixture.id} priorities`
    );
  }
  if (fixture.expectedApproaches) {
    assertIncludes(
      draft.approachCandidates.map((item) => item.id),
      fixture.expectedApproaches,
      `${fixture.id} approaches`
    );
  }
  for (const forbidden of fixture.mustNotDefaultAreas ?? []) {
    assert.equal(
      draft.measurementAreaCandidates.some(
        (item) => item.id === forbidden && item.selectedByDefault
      ),
      false,
      `${fixture.id} should not default ${forbidden}`
    );
  }
}

const fintech = plan(source({ roleFamily: "Backend", seniority: "Mid", sector: "Fintech payments", productType: "wallet" }));
assertIncludes(
  fintech.priorityCandidates.map((item) => item.id),
  ["security_privacy", "operational_reliability", "data_quality"],
  "fintech overlay"
);
assert.equal(fintech.roleFamilyUsed, "backend_api");

const ecommerce = plan(source({ roleFamily: "Backend", seniority: "Mid", sector: "E-commerce", productType: "checkout" }));
assertIncludes(
  ecommerce.priorityCandidates.map((item) => item.id),
  ["product_business_logic", "performance_efficiency", "data_quality"],
  "ecommerce overlay"
);

const consulting = plan(source({ roleFamily: "Backend", seniority: "Mid", sector: "IT Services Consulting", productType: "client implementation" }));
assertIncludes(
  consulting.priorityCandidates.map((item) => item.id),
  ["technical_communication", "product_business_logic", "maintainability"],
  "consulting overlay"
);

const quick = plan(source({ roleFamily: "Full-stack", evaluationIntent: "quick_screening" }));
assert.equal(quick.suggestedDepth, "short");
assert.ok(quick.suggestedDurationMinutes <= 18);
assert.equal(quick.measurementAreaCandidates.filter((item) => item.selectedByDefault).length, 3);

const production = plan(source({ roleFamily: "Full-stack", evaluationIntent: "production_readiness", seniority: "Mid+" }));
assert.equal(production.suggestedDepth, "deep");
assertIncludes(
  production.priorityCandidates.map((item) => item.id),
  ["operational_reliability", "security_privacy", "performance_efficiency"],
  "production intent"
);

const approved = approveEvaluationPlanDraft({
  draft: plan(source({ roleFamily: "Full-stack", jobTitle: "Full Stack Developer", seniority: "Mid" })),
  approvedJobAnalysisId: "job_test",
  approvedBy: "test",
});
const summary = evaluationPlanSummary(approved);
const analysis = fakeSavedAnalysis(approved);
const suggestions = generateScenarioSuggestions(analysis);
assert.equal(suggestions.length, 3);
for (const suggestion of suggestions) {
  assertIncludes(
    suggestion.measuredSkillAreasJson,
    summary.measurementAreaLabels.slice(0, 3),
    "scenario measured areas use approved plan"
  );
  assert.doesNotMatch(
    suggestion.candidateTask,
    /Role Intelligence odağı|ESCO|legacy scenarioBrief/i
  );
}

assert.throws(
  () => generateScenarioSuggestions({ ...analysis, approvedEvaluationPlan: undefined }),
  /Approved evaluation plan is required/
);

console.log("[evaluation-framework-v1] PASS");

function source(overrides: Partial<EvaluationPlanSourceInput> = {}): EvaluationPlanSourceInput {
  return {
    approvedJobAnalysisId: "job_pending",
    jobTitle: "Software Engineer",
    roleFamily: "Backend",
    specialization: null,
    seniority: "Junior",
    sector: "SaaS",
    productType: "software platform",
    targetUsers: "technical users",
    realJobProblem: "Build and validate role-relevant product behavior.",
    responsibilities: "Implement features\nDebug defects\nExplain decisions",
    coreSkills: ["REST API", "debugging", "validation"],
    supportingSkills: [],
    preferredSkills: [],
    evaluationIntent: "balanced_evidence",
    model: MODEL,
    ...overrides,
  };
}

function plan(sourceInput: EvaluationPlanSourceInput) {
  return buildManualEvaluationPlanDraft({
    input: buildEvaluationPlanInput(sourceInput),
    model: MODEL,
    planRunId: `test-${sourceInput.roleFamily}-${sourceInput.evaluationIntent}`,
  });
}

function assertIncludes(actual: string[], expected: string[], label: string) {
  for (const item of expected) {
    assert.ok(
      actual.includes(item),
      `${label}: expected ${item}, got ${actual.join(", ")}`
    );
  }
}

function fakeSavedAnalysis(plan: ReturnType<typeof approveEvaluationPlanDraft>): SavedJobAnalysis {
  return {
    id: "job_test",
    companyProfileId: "company_test",
    companyName: "Demo",
    sector: "SaaS",
    productType: "software platform",
    targetUsers: "technical teams",
    companyDescription: "Demo company",
    realBusinessProblems: "Build a full-stack feature with validation.",
    jobTitle: "Full Stack Developer",
    roleFamily: "Full-stack",
    seniority: "Mid",
    jobPostText: "Full stack React Node role",
    firstMonthResponsibilities: "Build frontend and backend feature",
    successDefinition: "Clear validated implementation",
    techStack: ["React", "Node.js", "REST API"],
    mustHaveSkills: ["React", "Node.js", "REST API"],
    niceToHaveSkills: ["AI integration"],
    criticalSkillAreas: ["legacy should not be used"],
    evaluationPriorities: ["legacy priority"],
    analysisDepth: "Hızlı Analiz",
    candidateTimeLimit: "12 dakika",
    scenarioPreference: "Debugging senaryosu",
    wantsCustomScenario: false,
    englishModuleEnabled: false,
    englishModuleUseCases: [],
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    analysisOutput: {
      companyContextSummary: "Demo",
      roleFamily: "Full-stack",
      seniority: "Mid",
      criticalSkillAtlasAreas: [],
      recommendedDuration: "20 dakika",
      businessProblems: ["Build feature"],
      testedSkillRecommendations: ["React", "Node.js"],
      supportingSkillRecommendations: ["AI integration"],
      recommendedScenarioType: "Uçtan uca implementation",
      scenarioBriefText: "Approved plan only.",
      customScenarioIncluded: false,
    },
    scenarioBrief: {
      companyName: "Demo",
      sector: "SaaS",
      productType: "software platform",
      targetUsers: "technical teams",
      roleFamily: "Full-stack",
      seniority: "Mid",
      jobTitle: "Full Stack Developer",
      candidateTimeLimit: "20 dakika",
      scenarioPreference: "Uçtan uca implementation",
      recommendedScenarioType: "Uçtan uca implementation",
      scenarioContext: "Approved plan only.",
      problemContext: ["Build feature"],
      measuredSkillAreas: ["legacy should not be used"],
      testedSkills: ["React", "Node.js"],
      supportingSkills: ["AI integration"],
      expectedSignals: ["legacy priority"],
      followUpDirections: ["legacy direction"],
      successDefinition: "Clear validated implementation",
    },
    approvedEvaluationPlan: plan,
    aiScenarioGenerationCount: 0,
    publicationStatus: "DRAFT",
    draftStep: 4,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
