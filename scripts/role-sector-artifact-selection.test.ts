import assert from "node:assert/strict";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";

function build(overrides: Partial<Parameters<typeof buildScenarioDataPack>[0]>) {
  return buildScenarioDataPack({
    jobAnalysisId: "job_role_sector",
    selectedScenarioId: "scenario_role_sector",
    generationKey: "job_role_sector:selected",
    roleFamily: "Backend Engineering",
    scenarioType: "Feature implementation",
    jobTitle: "Backend Developer",
    companyContext: "B2B product",
    problemContext: "A feature needs validation.",
    candidateTask: "Design the API and data flow.",
    reportedProblems: [],
    seniority: "Mid",
    measuredSkillAreas: ["Implementation"],
    testedSkills: ["API"],
    supportingSkills: [],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
    ...overrides,
  });
}

function main() {
  const gamingBackend = build({
    jobAnalysisId: "job_gaming_backend",
    roleFamily: "Backend Engineering",
    scenarioType: "Game live ops event backend implementation",
    jobTitle: "Backend Engineer",
    companyContext: "Gaming mobile games live ops platform",
    problemContext: "In-game event success ratio needs consistent backend tracking.",
    candidateTask: "Design API contract, event payload, data model and validation.",
    testedSkills: ["API", "event payload", "data model", "validation"],
  });
  const gamingTypes = gamingBackend.publicPack.artifacts.map((artifact) => artifact.type);
  assert.ok(gamingTypes.includes("api"));
  assert.ok(gamingTypes.includes("code") || gamingTypes.includes("data"));
  assert.equal(gamingBackend.validation.ok, true, gamingBackend.validation.errors.join("; "));

  const logisticsData = build({
    jobAnalysisId: "job_logistics_data",
    roleFamily: "Data Analytics",
    scenarioType: "Fleet fuel metric analysis",
    jobTitle: "Data Analyst",
    companyContext: "Logistics fleet route and fuel reporting",
    problemContext: "Fuel liters and total kilometers need monthly outlier analysis.",
    candidateTask: "Use fuel_liters and km_total fields to explain high consumption records.",
    measuredSkillAreas: ["SQL", "Metric analysis"],
    testedSkills: ["fuel_liters", "km_total", "liters_per_100_km"],
  });
  assert.equal(logisticsData.validation.ok, true, logisticsData.validation.errors.join("; "));
  assert.match(JSON.stringify(logisticsData.publicPack), /fuel_liters|km_total/);

  const aiEvaluation = build({
    jobAnalysisId: "job_ai_eval_creative",
    roleFamily: "AI Evaluation",
    scenarioType: "AI response quality evaluation",
    jobTitle: "AI Chatbot Tester",
    companyContext: "AI/ML Evaluation",
    problemContext: "Candidate reviews chatbot responses for correctness, safety and helpfulness.",
    candidateTask: "Classify response issues and write evidence-based feedback.",
    measuredSkillAreas: ["AI response review", "Technical feedback"],
    testedSkills: ["response quality", "rubric", "prompt variants"],
  });
  const aiTypes = aiEvaluation.publicPack.artifacts.map((artifact) => artifact.type);
  assert.ok(aiTypes.includes("ai_ml") || aiTypes.includes("document"));
  assert.doesNotMatch(JSON.stringify(aiEvaluation.publicPack), /fuel_liters|km_total|backend log|DB query/i);

  const product = build({
    jobAnalysisId: "job_pm_decision",
    roleFamily: "Product Management",
    scenarioType: "Checkout prioritization decision",
    jobTitle: "Product Manager",
    companyContext: "E-commerce checkout and catalog product",
    problemContext: "Checkout conversion and payment error messaging need prioritization.",
    candidateTask: "Prioritize options and explain trade-offs with KPI impact.",
    measuredSkillAreas: ["Prioritization", "KPI", "Stakeholder communication"],
    testedSkills: ["Product decision", "Trade-off"],
  });
  assert.ok(product.publicPack.artifacts.some((artifact) => artifact.type === "decision_board"));
  assert.equal(product.validation.ok, true, product.validation.errors.join("; "));

  const unknown = build({
    jobAnalysisId: "job_unknown_creative",
    roleFamily: "Other",
    scenarioType: "General work sample",
    jobTitle: "Generalist",
    companyContext: "Other",
    problemContext: "A business problem needs a structured decision.",
    candidateTask: "Read the brief and explain a recommendation.",
    measuredSkillAreas: [],
    testedSkills: [],
  });
  assert.equal(unknown.validation.ok, true, unknown.validation.errors.join("; "));
  assert.ok(unknown.publicPack.artifacts.length > 0);

  const healthcareUx = build({
    jobAnalysisId: "job_healthcare_ux",
    roleFamily: "UX/UI Design",
    scenarioType: "Patient portal UX review",
    jobTitle: "UX Designer",
    companyContext: "Healthcare patient portal appointment booking",
    problemContext: "Patient appointment flow and form validation need improvement.",
    candidateTask: "Review screen flow and accessibility decisions.",
    measuredSkillAreas: ["UX", "Accessibility"],
    testedSkills: ["User flow"],
  });
  assert.ok(healthcareUx.publicPack.artifacts.some((artifact) => artifact.type === "screen_mock"));
  assert.doesNotMatch(JSON.stringify(healthcareUx.publicPack), /fuel_liters|km_total/);

  console.log("role-sector-artifact-selection tests passed");
}

main();
