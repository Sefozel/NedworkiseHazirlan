import assert from "node:assert/strict";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";
import { buildCreativeWorkSamplePlan } from "../lib/work-sample/creative-work-sample-planner";

const uxBankingInput = {
  jobAnalysisId: "job_ux_banking",
  selectedScenarioId: "scenario_ux_banking",
  generationKey: "job_ux_banking:selected",
  roleFamily: "UX/UI Design",
  scenarioType: "Digital banking transfer flow design review",
  jobTitle: "Senior UX Designer",
  problemContext:
    "Mobil ve web internet bankacılığı para transferi akışında kullanılabilirlik, erişilebilirlik ve tasarım sistemi standardizasyonu gerekiyor.",
  candidateTask:
    "Mobil uygulama, web ekranı ve şube ekranı arasında para transferi akışını, component kararını ve erişilebilirlik notlarını değerlendir.",
  companyContext:
    "Finance / Digital Banking product. Surfaces include mobile app, web banking, branch screens and Figma design system.",
  reportedProblems: ["Transfer onay deneyimi ve OTP akışı tutarsız."],
  seniority: "Senior",
  measuredSkillAreas: ["UX flow", "Design system", "Accessibility", "Microcopy"],
  testedSkills: ["Figma", "Prototyping", "Information architecture"],
  supportingSkills: ["Product collaboration"],
  approvedEvaluationPlanHash: "plan_hash",
  approvedJobContextHash: "job_hash",
};

function main() {
  const plan = buildCreativeWorkSamplePlan(uxBankingInput);
  assert.equal(plan.extraction.roleFamily, "UX_UI_DESIGN");
  assert.equal(plan.extraction.subSector, "Digital Banking");
  assert.ok(plan.extraction.preferredArtifactTypes.includes("screen_mock"));
  assert.ok(plan.extraction.preferredArtifactTypes.includes("flow_map"));
  assert.ok(plan.extraction.preferredArtifactTypes.includes("component_audit"));
  assert.ok(plan.extraction.forbiddenDomainTerms.includes("fuel_liters"));
  assert.ok(plan.extraction.forbiddenDomainTerms.includes("km_total"));
  assert.ok(plan.extraction.forbiddenDomainTerms.includes("liters_per_100_km"));
  assert.ok(["visual_first", "mixed"].includes(plan.strategy));
  assert.ok(
    plan.artifacts.filter((artifact) =>
      ["screen_mock", "flow_map", "component_audit", "accessibility_issue_cards"].includes(
        artifact.artifactType
      )
    ).length >= 2
  );

  const pack = buildScenarioDataPack(uxBankingInput);
  const artifactTypes = pack.publicPack.artifacts.map((artifact) => artifact.type);
  assert.ok(artifactTypes.includes("screen_mock"));
  assert.ok(artifactTypes.includes("flow_map"));
  assert.ok(artifactTypes.includes("component_audit"));
  assert.equal(pack.validation.ok, true, pack.validation.errors.join("; "));

  console.log("creative-work-sample-planner tests passed");
}

main();
