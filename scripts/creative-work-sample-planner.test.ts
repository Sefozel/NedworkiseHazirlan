import assert from "node:assert/strict";
import {
  ARTIFACT_PLANNER_VERSION,
  buildScenarioDataPack,
} from "../lib/scenario-work-pack";
import {
  buildCreativeWorkSamplePlan,
  CREATIVE_WORK_SAMPLE_PLANNER_VERSION,
} from "../lib/work-sample/creative-work-sample-planner";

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

const patientPortalInput = {
  ...uxBankingInput,
  jobAnalysisId: "job_ux_patient_portal",
  selectedScenarioId: "scenario_ux_patient_portal",
  generationKey: "job_ux_patient_portal:selected",
  scenarioType: "Patient portal appointment flow design review",
  problemContext:
    "Hasta portalında randevu oluşturma akışında mobil ve web ekranları arasında erişilebilirlik ve durum tutarlılığı gerekiyor.",
  candidateTask:
    "Hasta portalının randevu akışını, ekran durumlarını ve erişilebilirlik sorunlarını değerlendir.",
  companyContext:
    "Healthcare / Patient Portal product with mobile and web appointment surfaces.",
  reportedProblems: ["Randevu adımları arasında görünür durum tutarsızlığı var."],
};

const backendValidationInput = {
  ...uxBankingInput,
  jobAnalysisId: "job_backend_validation",
  selectedScenarioId: "scenario_backend_validation",
  generationKey: "job_backend_validation:selected",
  roleFamily: "Backend Engineering",
  scenarioType: "API validation regression investigation",
  jobTitle: "Backend Engineer",
  problemContext:
    "A REST API returns inconsistent validation responses after a database schema change.",
  candidateTask:
    "Inspect the API contract and database schema, reproduce the validation failure, and propose a fix.",
  companyContext: "Synthetic B2B API product.",
  measuredSkillAreas: ["API design", "Database"],
  testedSkills: ["Regression testing"],
  supportingSkills: [],
};

function artifactTypesFor(input: typeof uxBankingInput) {
  return buildScenarioDataPack(input).caseSpec.artifactPlan.map(
    (artifact) => artifact.type
  );
}

function assertUniqueArtifactTypes(types: string[]) {
  assert.equal(new Set(types).size, types.length);
}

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
  assert.deepEqual(artifactTypes, [
    "screen_mock",
    "flow_map",
    "ui_ux",
    "component_audit",
  ]);
  assert.equal(artifactTypes.length, 4);
  assertUniqueArtifactTypes(artifactTypes);
  for (const artifact of plan.artifacts.filter((item) => item.required)) {
    assert.ok(artifactTypes.includes(artifact.artifactType));
  }
  // component_audit remains optional in the creative contract even though the
  // downstream budget retains its deterministic matrix priority.
  assert.equal(
    plan.artifacts.find((artifact) => artifact.artifactType === "component_audit")
      ?.required,
    false
  );
  assert.equal(
    ["screen_mock", "flow_map", "component_audit", "accessibility_issue_cards"].filter(
      (type) => artifactTypes.includes(type as never)
    ).length,
    3
  );
  assert.equal(artifactTypes.includes("testing"), false);
  assert.equal(artifactTypes.includes("existing_test_case"), false);
  assert.equal(
    pack.caseSpec.selectedScenarioSnapshot.creativeWorkSamplePlannerVersion,
    CREATIVE_WORK_SAMPLE_PLANNER_VERSION
  );
  assert.ok(
    pack.caseSpec.artifactPlan.every(
      (artifact) => artifact.plannerVersion === ARTIFACT_PLANNER_VERSION
    )
  );
  assert.equal(pack.validation.ok, true, pack.validation.errors.join("; "));

  const repeatedArtifactTypes = artifactTypesFor(uxBankingInput);
  assert.deepEqual(repeatedArtifactTypes, artifactTypes);

  const patientPortalPlan = buildCreativeWorkSamplePlan(patientPortalInput);
  const patientPortalArtifactTypes = artifactTypesFor(patientPortalInput);
  assert.equal(patientPortalPlan.extraction.subSector, "Patient Portal");
  assert.ok(
    patientPortalPlan.artifacts.some(
      (artifact) => artifact.artifactType === "flow_map" && artifact.required
    )
  );
  assert.ok(patientPortalArtifactTypes.includes("flow_map"));
  assert.equal(patientPortalArtifactTypes.length, 4);
  assertUniqueArtifactTypes(patientPortalArtifactTypes);

  const backendPlan = buildCreativeWorkSamplePlan(backendValidationInput);
  const backendPack = buildScenarioDataPack(backendValidationInput);
  const backendArtifactTypes = backendPack.publicPack.artifacts.map(
    (artifact) => artifact.type
  );
  assert.ok(
    backendPlan.artifacts.some(
      (artifact) =>
        artifact.artifactType === "repro_observation" && artifact.required
    )
  );
  assert.ok(backendArtifactTypes.includes("repro_observation"));
  assert.equal(backendArtifactTypes.includes("testing"), false);
  assert.equal(backendArtifactTypes.includes("existing_test_case"), false);
  assert.equal(backendArtifactTypes.includes("flow_map"), false);
  assert.equal(backendArtifactTypes.length, 4);
  assertUniqueArtifactTypes(backendArtifactTypes);
  assert.equal(
    backendPack.validation.ok,
    true,
    backendPack.validation.errors.join("; ")
  );
  assert.deepEqual(artifactTypesFor(backendValidationInput), backendArtifactTypes);

  console.log("creative-work-sample-planner tests passed (3 scenarios)");
}

main();
