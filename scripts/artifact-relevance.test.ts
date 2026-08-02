import assert from "node:assert/strict";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";

const base = {
  jobAnalysisId: "job_artifact_relevance",
  selectedScenarioId: "scenario_artifact_relevance",
  generationKey: "job_artifact_relevance:selected",
  companyContext: "Fleet software company",
  reportedProblems: [],
  seniority: "Junior+ / Mid",
  approvedEvaluationPlanHash: "plan_hash",
  approvedJobContextHash: "job_hash",
};

function main() {
  const soma = buildScenarioDataPack({
    ...base,
    roleFamily: "Full Stack Development",
    jobTitle: "Junior Full-Stack Developer",
    scenarioType: "Araç Bazlı Yakıt Tüketimini Gösteren Raporlama ve Tutarsızlık Kontrolü",
    problemContext: "Araç bazlı yakıt tüketimi raporunda km ve litre tutarsızlığı var.",
    candidateTask: "DB schema, API, UI state, service code ve validation test yaklaşımını tasarlayın.",
    measuredSkillAreas: ["Full-stack feature implementation", "API", "UI", "Data validation"],
    testedSkills: ["React", "REST API", "Database", "Validation", "Test", "Metric"],
    supportingSkills: ["AI-powered future roadmap", "SQL awareness"],
  });
  assert.equal(soma.validation.ok, true, soma.validation.errors.join("; "));
  const artifactTypes = soma.publicPack.artifacts.map((artifact) => artifact.type);
  for (const type of ["data", "database", "code", "api"] as const) {
    assert.ok(artifactTypes.includes(type), `missing ${type}`);
  }
  assert.equal(
    soma.publicPack.artifacts.length,
    4,
    "the balanced deterministic fallback must keep the smallest four-artifact core"
  );
  assert.ok(
    !artifactTypes.includes("ui_ux") && !artifactTypes.includes("testing"),
    "lower-ranked material must not pad the balanced candidate budget"
  );
  assert.ok(!artifactTypes.includes("ai_ml"), "weak AI/supporting signal must not create AI/ML artifact");
  const referenced = new Set(soma.publicPack.answerSections.flatMap((section) => section.relevantArtifactIds));
  for (const artifact of soma.publicPack.artifacts) {
    assert.ok(referenced.has(artifact.id), `${artifact.id} is not used by any question`);
  }
  assert.doesNotMatch(JSON.stringify(soma.publicPack), /grounded_answer_rate|manual_review_rate|evaluation_dataset/i);

  const ai = buildScenarioDataPack({
    ...base,
    jobAnalysisId: "job_ai_artifact_relevance",
    selectedScenarioId: "scenario_ai_artifact_relevance",
    generationKey: "job_ai_artifact_relevance:selected",
    roleFamily: "AI/ML Engineering",
    jobTitle: "AI Evaluation Engineer",
    scenarioType: "RAG answer quality evaluation",
    problemContext: "Model outputs sometimes answer ambiguous prompts without asking clarification.",
    candidateTask: "Use eval dataset, model output and metric definitions to propose an experiment.",
    measuredSkillAreas: ["AI evaluation", "LLM output evaluation"],
    testedSkills: ["LLM", "RAG", "eval dataset", "model output"],
    supportingSkills: ["Python"],
  });
  assert.equal(ai.validation.ok, true, ai.validation.errors.join("; "));
  assert.ok(ai.publicPack.artifacts.some((artifact) => artifact.type === "ai_ml"));

  console.log("artifact-relevance tests passed");
}

main();
