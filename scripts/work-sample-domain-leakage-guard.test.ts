import assert from "node:assert/strict";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";
import { checkDomainLeakage } from "../lib/work-sample/domain-leakage-guard";
import { buildCreativeWorkSamplePlan } from "../lib/work-sample/creative-work-sample-planner";
import { critiqueWorkSample } from "../lib/work-sample/work-sample-soft-critic";

const uxExtraction = buildCreativeWorkSamplePlan({
  jobAnalysisId: "job_ux_guard",
  selectedScenarioId: "scenario_ux_guard",
  generationKey: "job_ux_guard:selected",
  roleFamily: "UX/UI Design",
  scenarioType: "Digital banking flow review",
  jobTitle: "UX Designer",
  companyContext: "Finance digital banking mobile app and web banking design system",
  problemContext: "Money transfer screen usability and accessibility need review.",
  candidateTask: "Review screen flow and component decisions.",
  reportedProblems: [],
  seniority: "Senior",
  measuredSkillAreas: ["UX", "Accessibility"],
  testedSkills: ["Figma", "User flow"],
  supportingSkills: [],
}).extraction;

function main() {
  const leaked = checkDomainLeakage({
    extraction: uxExtraction,
    text: "Candidate receives a CSV with km_total, fuel_liters and liters_per_100_km for vehicles.",
  });
  assert.equal(leaked.ok, false);
  assert.ok(leaked.blockingIssues.some((issue) => /fuel_liters|km_total|liters_per_100_km/.test(issue)));

  const tableOnlyCritic = critiqueWorkSample({
    extraction: uxExtraction,
    artifactTypes: ["data"],
    text: "Role-relevant table with screen, state and accessibility notes.",
    renderable: true,
    solvable: true,
  });
  assert.equal(tableOnlyCritic.ok, true);
  assert.ok(tableOnlyCritic.warnings.some((warning) => /spreadsheet-only|Visual/.test(warning)));

  const visualCritic = critiqueWorkSample({
    extraction: uxExtraction,
    artifactTypes: ["screen_mock", "flow_map", "component_audit"],
    text: "Screen mock with flow map, component state and accessibility notes.",
    renderable: true,
    solvable: true,
  });
  assert.equal(visualCritic.ok, true);
  assert.ok(visualCritic.candidateEngagementScore > tableOnlyCritic.candidateEngagementScore);

  const geoExtraction = buildCreativeWorkSamplePlan({
    jobAnalysisId: "job_geo_guard",
    selectedScenarioId: "scenario_geo_guard",
    generationKey: "job_geo_guard:selected",
    roleFamily: "Frontend",
    scenarioType: "2D/3D harita dashboard çalışma paketi",
    jobTitle: "Senior Frontend Developer",
    companyContext:
      "Telekomünikasyon, finans, üretim, kamu ve hizmet sektörlerine çözüm üreten bilişim şirketi.",
    problemContext:
      "Saha ekipleri 2D/3D arazi profili, baz istasyonları ve canlı ölçüm noktalarını GIS harita ekranında görmek istiyor.",
    candidateTask:
      "Harita katmanları, eksik koordinat validation'ı, WebGL/Web Worker performansı ve dashboard state davranışını açıklayın.",
    reportedProblems: [],
    seniority: "Senior",
    measuredSkillAreas: ["UI component davranışı", "State yönetimi"],
    testedSkills: ["Frontend geliştirme", "GIS / mapping libraries", "TypeScript"],
    supportingSkills: ["WebGL", "Web Workers", "Mapbox", "Cesium"],
  }).extraction;
  assert.equal(geoExtraction.roleFamily, "FRONTEND_ENGINEERING");
  assert.equal(geoExtraction.sector, "Telecommunications");

  const geoBankingLeak = checkDomainLeakage({
    extraction: geoExtraction,
    text: "Transfer Flow mock includes Alıcı IBAN, OTP/güvenli onay and /api/transfer-flow details.",
  });
  assert.equal(geoBankingLeak.ok, false);
  assert.ok(
    geoBankingLeak.blockingIssues.some((issue) =>
      /IBAN|OTP|transfer flow|api\/transfer-flow/i.test(issue)
    )
  );

  const geoClean = checkDomainLeakage({
    extraction: geoExtraction,
    text: "Harita katmanları, baz istasyonu markerları, arazi profili, ölçüm noktaları, WebGL ve Web Worker performansı incelenir.",
  });
  assert.equal(geoClean.ok, true);

  const logisticsPack = buildScenarioDataPack({
    jobAnalysisId: "job_logistics_guard",
    selectedScenarioId: "scenario_logistics_guard",
    generationKey: "job_logistics_guard:selected",
    roleFamily: "Data Analytics",
    scenarioType: "Fleet fuel analysis",
    jobTitle: "Data Analyst",
    companyContext: "Logistics fleet operations",
    problemContext: "Fleet fuel and route metrics need analysis.",
    candidateTask: "Analyze fuel_liters and km_total to explain consumption outliers.",
    reportedProblems: ["Fuel usage anomaly"],
    seniority: "Mid",
    measuredSkillAreas: ["SQL", "Metric analysis"],
    testedSkills: ["fuel_liters", "km_total"],
    supportingSkills: ["Reporting"],
  });
  assert.equal(logisticsPack.validation.ok, true, logisticsPack.validation.errors.join("; "));
  assert.match(JSON.stringify(logisticsPack.publicPack), /fuel_liters|km_total/);

  console.log("work-sample-domain-leakage-guard tests passed");
}

main();
