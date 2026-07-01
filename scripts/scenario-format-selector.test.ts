import assert from "node:assert/strict";
import {
  deriveScenarioTaxonomy,
  SCENARIO_FORMAT_LABELS,
} from "../lib/scenario-taxonomy";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";

function taxonomy(input: Parameters<typeof deriveScenarioTaxonomy>[0]) {
  return deriveScenarioTaxonomy(input);
}

function main() {
  const fullStackInternal = taxonomy({
    roleFamily: "Full Stack Development",
    jobTitle: "Junior Full-Stack Developer",
    scenarioType: "Uçtan uca implementation",
    problemContext:
      "İç operasyon paneli için araç yakıt kilometre takibi, dashboard ve raporlama akışı geliştirilecek.",
    candidateTask:
      "API + UI flow, data model, validation ve error handling kararlarını tasarla.",
    testedSkills: ["React", "REST API", "Database schema", "Validation"],
    measuredSkillAreas: ["Full-stack implementation"],
  });
  assert.equal(fullStackInternal.formatKey, "INTERNAL_TOOL_IMPLEMENTATION");
  assert.equal(fullStackInternal.formatLabel, "İç operasyon paneli geliştirme");
  assert.deepEqual(fullStackInternal.domainTags.slice(0, 4), [
    "Internal tool",
    "API + UI flow",
    "Data validation",
    "Feature implementation",
  ]);

  const somaLike = taxonomy({
    roleFamily: "Full Stack Development",
    jobTitle: "Junior Full-Stack Developer",
    scenarioType: "end_to_end_implementation",
    problemContext: "Araç yakıt/km panelinde km_total ve fuel_liters değerleri tutarsız görünüyor.",
    candidateTask: "İç operasyon panelinde API, UI ve veri doğrulama akışını kur.",
    testedSkills: ["React", "Node.js", "REST API", "MSSQL", "Validation"],
    measuredSkillAreas: ["API ve servis davranışı", "UI component davranışı"],
  });
  assert.equal(somaLike.formatKey, "INTERNAL_TOOL_IMPLEMENTATION");

  const backendFeature = taxonomy({
    roleFamily: "Backend",
    jobTitle: "Backend Developer",
    scenarioType: "API/data model feature implementation",
    problemContext: "Yeni REST endpoint, veri modeli ve validation akışı gerekiyor.",
    candidateTask: "API contract, service logic ve data model kararını tasarla.",
    testedSkills: ["REST API", "Data model", "Validation"],
  });
  assert.ok(
    ["FEATURE_IMPLEMENTATION", "INTERNAL_TOOL_IMPLEMENTATION"].includes(
      backendFeature.formatKey
    )
  );
  assert.notEqual(backendFeature.formatKey, "CUSTOMER_SUPPORT_TRIAGE");

  const supportCase = taxonomy({
    roleFamily: "Support / Implementation",
    jobTitle: "Technical Support Engineer",
    scenarioType: "Customer ticket escalation",
    problemContext: "Müşteri destek talebi ve SLA riski var.",
    candidateTask: "Ticket kanıtlarını topla ve escalation mesajını yapılandır.",
    testedSkills: ["Log evidence", "Customer communication"],
  });
  assert.equal(supportCase.formatKey, "CUSTOMER_SUPPORT_TRIAGE");
  assert.equal(supportCase.formatLabel, "Müşteri / destek vakası incelemesi");

  const consultantCase = taxonomy({
    roleFamily: "Support / Implementation",
    jobTitle: "Implementation Consultant",
    scenarioType: "Customer onboarding configuration",
    problemContext: "Customer implementation sırasında configuration mapping hatası oluşuyor.",
    candidateTask: "Customer onboarding config sınırını ve teknik kanıtı açıkla.",
    testedSkills: ["Configuration", "Customer implementation"],
  });
  assert.equal(consultantCase.formatKey, "CUSTOMER_SUPPORT_TRIAGE");

  const implementationAlone = taxonomy({
    roleFamily: "Software Engineering",
    jobTitle: "Software Engineer",
    scenarioType: "implementation",
    problemContext: "Yeni bir feature için API ve data validation yaklaşımı gerekiyor.",
    candidateTask: "Implementation planı çıkar.",
    testedSkills: ["API", "Validation"],
  });
  assert.notEqual(implementationAlone.formatKey, "CUSTOMER_SUPPORT_TRIAGE");

  const workPack = buildScenarioDataPack({
    jobAnalysisId: "job_format_selector",
    selectedScenarioId: "scenario_format_selector",
    generationKey: "job_format_selector:selected",
    roleFamily: "Full Stack Development",
    scenarioType: "Araç Bazlı Yakıt Tüketimini Gösteren İç Operasyon Paneli",
    jobTitle: "Junior Full-Stack Developer",
    companyContext: "Taşımacılık iç operasyon yazılımı",
    problemContext: "Araç yakıt/km panelinde tutarsızlık var.",
    candidateTask: "İç operasyon panelinde API, UI, data model ve validation akışını tasarlayın.",
    reportedProblems: ["Yakıt/km paneli tutarsızlığı"],
    seniority: "Junior",
    measuredSkillAreas: ["Full-stack implementation"],
    testedSkills: ["React", "REST API", "Database", "Validation", "Test"],
    supportingSkills: ["SQL awareness"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  });
  assert.equal(workPack.caseSpec.scenarioFormat, "internal_tool_implementation");
  assert.equal(workPack.publicPack.scenarioFormat, "internal_tool_implementation");

  assert.equal(
    SCENARIO_FORMAT_LABELS.INTERNAL_TOOL_IMPLEMENTATION,
    "İç operasyon paneli geliştirme"
  );
  assert.equal(
    SCENARIO_FORMAT_LABELS.CUSTOMER_SUPPORT_TRIAGE,
    "Müşteri / destek vakası incelemesi"
  );

  console.log("scenario-format-selector tests passed");
}

main();
