import assert from "node:assert/strict";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";

function main() {
  const result = buildScenarioDataPack({
    jobAnalysisId: "job_denizbank_like_ux",
    selectedScenarioId: "scenario_denizbank_like_ux",
    generationKey: "job_denizbank_like_ux:selected",
    roleFamily: "UX/UI Design",
    scenarioType: "Mobil ve web para transferi akışında tasarım sistemi standardizasyonu",
    jobTitle: "Senior UX Designer",
    companyContext:
      "Banking / Finance / Digital Banking. Work surfaces: mobile app, web internet banking, branch screens, Figma design system.",
    problemContext:
      "Mobil ve web para transferi akışında kullanıcı güveni, erişilebilirlik, kullanılabilirlik, mikro etkileşim ve bilgi mimarisi iyileştirilmeli.",
    candidateTask:
      "Adaydan ekran, akış, component ve accessibility kararlarını kanıtla açıklaması bekleniyor.",
    reportedProblems: [
      "Para transferi onay deneyimi platformlar arasında tutarlı değil.",
      "OTP ve hata durumlarında kullanıcı güveni düşüyor.",
    ],
    seniority: "Senior",
    measuredSkillAreas: ["User flow", "Design system", "Accessibility", "Microcopy"],
    testedSkills: ["Figma", "Prototype", "Information architecture", "Usability"],
    supportingSkills: ["Product collaboration"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  });

  assert.equal(result.validation.ok, true, result.validation.errors.join("; "));
  const pack = result.publicPack;
  const types = new Set(pack.artifacts.map((artifact) => artifact.type));
  const visualTypes = [
    "screen_mock",
    "wireframe_cards",
    "flow_map",
    "state_cards",
    "component_audit",
    "accessibility_issue_cards",
  ];
  assert.ok(visualTypes.filter((type) => types.has(type as never)).length >= 2);
  assert.ok(types.has("screen_mock"));
  assert.ok(types.has("flow_map"));
  assert.ok(types.has("component_audit") || types.has("accessibility_issue_cards"));

  const text = JSON.stringify(pack).toLocaleLowerCase("tr-TR");
  assert.doesNotMatch(text, /km_total|fuel_liters|liters_per_100_km|distance_km|mazot|araç|arac|rota/);
  assert.doesNotMatch(text, /\blog\/api\/db\b|monitoring|incident triage|runbook|backend debugging/);
  assert.match(text, /para transferi|transfer|erişilebilirlik|erisilebilirlik|component|akış|akis/);

  const designSection = pack.answerSections.find((section) => section.id === "design_work_sample");
  assert.ok(designSection, "missing design work sample answer section");
  assert.equal(designSection.responseMode, "ui_decision");

  console.log("ux-digital-banking-work-sample tests passed");
}

main();
