import assert from "node:assert/strict";
import {
  buildScenarioDataPack,
  validateScenarioDataPack,
} from "../lib/scenario-work-pack";

function main() {
  const result = buildScenarioDataPack({
    jobAnalysisId: "job_eval_001",
    selectedScenarioId: "scenario_eval_001",
    generationKey: "job_eval_001:selected",
    roleFamily: "AI/ML Engineering",
    scenarioType: "RAG answer quality evaluation",
    jobTitle: "AI Engineer",
    companyContext: "AI product",
    problemContext: "RAG model outputs sometimes answer ambiguous prompts without clarification.",
    candidateTask: "Use eval artifacts to identify failure pattern and experiment.",
    reportedProblems: ["Ambiguous prompt answered incorrectly"],
    seniority: "Mid",
    measuredSkillAreas: ["AI evaluation"],
    testedSkills: ["LLM", "RAG", "model output", "eval dataset"],
    supportingSkills: ["Python"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  });

  assert.equal(result.validation.ok, true, result.validation.errors.join("; "));
  assert.equal(result.publicPack.caseId, result.evaluatorPack.caseId);
  assert.equal(result.publicPack.caseHash, result.evaluatorPack.caseHash);
  assert.equal(result.publicPack.packHash, result.evaluatorPack.candidatePackHash);

  const publicJson = JSON.stringify(result.publicPack);
  assert.doesNotMatch(publicJson, /hiddenAnomalies|answerSectionRubric|expectedFindings|failureModes/i);
  assert.match(JSON.stringify(result.evaluatorPack), /hiddenAnomalies|answerSectionRubric|expectedFindings|failureModes/i);

  const wrongEvaluator = structuredClone(result.evaluatorPack);
  wrongEvaluator.caseHash = "1234567890abcdef";
  assert.equal(validateScenarioDataPack(result.publicPack, wrongEvaluator).ok, false);

  const forgedProvenance = structuredClone(result.evaluatorPack);
  forgedProvenance.businessRules = [
    {
      id: "BR-FORGED",
      description: "Kritik durum alanları görünür olmalıdır.",
      sourceType: "company_provided",
      value: true,
      unit: null,
      scope: "assessment",
      rationale: "Provider claim cannot establish provenance.",
      candidateVisible: false,
      sourceRefIds: ["FAKE-SOURCE"],
    },
  ];
  const forgedValidation = validateScenarioDataPack(
    result.publicPack,
    forgedProvenance
  );
  assert.equal(forgedValidation.ok, false);
  assert.ok(
    forgedValidation.errors.some((error) =>
      error.includes("BUSINESS_RULE_SOURCE_REFERENCE_INVALID")
    )
  );

  const noFindings = structuredClone(result.evaluatorPack);
  noFindings.expectedFindings = [];
  assert.equal(validateScenarioDataPack(result.publicPack, noFindings).ok, false);

  const noStrongGuidance = structuredClone(result.evaluatorPack);
  noStrongGuidance.packageGuidance.strongSignals = [];
  assert.equal(
    validateScenarioDataPack(result.publicPack, noStrongGuidance).ok,
    false
  );

  const hiddenArtifactPack = structuredClone(result.publicPack);
  hiddenArtifactPack.artifacts[0].candidateVisible = false;
  assert.equal(validateScenarioDataPack(hiddenArtifactPack, result.evaluatorPack).ok, false);

  const missingArtifactPack = structuredClone(result.publicPack);
  missingArtifactPack.answerSections[0].relevantArtifactIds = ["missing_artifact"];
  assert.equal(validateScenarioDataPack(missingArtifactPack, result.evaluatorPack).ok, false);

  const fleet = buildScenarioDataPack({
    jobAnalysisId: "job_eval_fleet",
    selectedScenarioId: "scenario_eval_fleet",
    generationKey: "job_eval_fleet:selected",
    roleFamily: "Full Stack Development",
    scenarioType: "Araç yakıt kilometre iç operasyon paneli",
    jobTitle: "Junior Full-Stack Developer",
    companyContext: "Fleet operations software",
    problemContext: "Araç yakıt/km raporunda tutarsızlık var.",
    candidateTask: "API, UI, data model ve validation akışını tasarlayın.",
    reportedProblems: ["Yakıt/km paneli tutarsızlığı"],
    seniority: "Junior",
    measuredSkillAreas: ["Full-stack implementation"],
    testedSkills: ["React", "REST API", "Database", "Validation", "Test"],
    supportingSkills: ["SQL"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  });
  assert.equal(fleet.validation.ok, true, fleet.validation.errors.join("; "));
  assert.doesNotMatch(
    JSON.stringify(fleet.evaluatorPack),
    /purchase_funnel|store_opened|payment_initiated|tracking event/i
  );

  console.log("scenario-evaluator-alignment tests passed");
}

main();
