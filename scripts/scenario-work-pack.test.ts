import assert from "node:assert/strict";
import {
  buildRoleCapabilityProfile,
  buildScenarioDataPack,
  ROLE_CAPABILITY_TAXONOMY_VERSION,
} from "../lib/scenario-work-pack";

function profile(input: Partial<Parameters<typeof buildRoleCapabilityProfile>[0]>) {
  return buildRoleCapabilityProfile({
    roleFamily: input.roleFamily ?? "",
    scenarioType: input.scenarioType ?? "",
    jobTitle: input.jobTitle ?? "",
    measuredSkillAreas: input.measuredSkillAreas ?? [],
    testedSkills: input.testedSkills ?? [],
    supportingSkills: input.supportingSkills ?? [],
    problemContext: input.problemContext ?? "",
    candidateTask: input.candidateTask ?? "",
    companyContext: input.companyContext ?? "",
  });
}

function build(input: Partial<Parameters<typeof buildScenarioDataPack>[0]>) {
  return buildScenarioDataPack({
    jobAnalysisId: input.jobAnalysisId ?? "job_001",
    selectedScenarioId: input.selectedScenarioId ?? "scenario_001",
    scenarioDifficulty: input.scenarioDifficulty ?? "deep",
    assessmentDurationMinutes: input.assessmentDurationMinutes ?? 75,
    requiredQuestionCount: input.requiredQuestionCount ?? 4,
    generationKey: input.generationKey ?? "job_001:selected",
    roleFamily: input.roleFamily ?? "Full Stack Development",
    scenarioType: input.scenarioType ?? "Feature implementation",
    jobTitle: input.jobTitle ?? "Full Stack Developer",
    problemContext: input.problemContext ?? "A business application feature needs validation.",
    candidateTask: input.candidateTask ?? "Implement and explain the API/UI/data flow.",
    companyContext: input.companyContext ?? "B2B software",
    reportedProblems: input.reportedProblems ?? [],
    seniority: input.seniority ?? "Mid",
    measuredSkillAreas: input.measuredSkillAreas ?? ["Implementation"],
    testedSkills: input.testedSkills ?? ["API", "React", "Database"],
    supportingSkills: input.supportingSkills ?? ["Testing"],
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash ?? "plan_hash",
    approvedJobContextHash: input.approvedJobContextHash ?? "job_hash",
  });
}

function main() {
  const mlops = profile({
    roleFamily: "MLOps Engineer",
    testedSkills: ["model deployment", "cloud", "monitoring", "LLM"],
  });
  assert.equal(mlops.version, ROLE_CAPABILITY_TAXONOMY_VERSION);
  assert.ok(
    [mlops.primaryFamilyId, ...mlops.secondaryFamilyIds].includes(
      "ai_ml_intelligent_systems"
    )
  );
  assert.ok(
    [mlops.primaryFamilyId, ...mlops.secondaryFamilyIds].includes(
      "platform_cloud_devops_sre"
    )
  );

  const devsecops = profile({
    roleFamily: "DevSecOps",
    testedSkills: ["CI/CD", "security", "threat", "deployment"],
  });
  assert.ok(
    [devsecops.primaryFamilyId, ...devsecops.secondaryFamilyIds].includes(
      "platform_cloud_devops_sre"
    )
  );
  assert.ok(
    [devsecops.primaryFamilyId, ...devsecops.secondaryFamilyIds].includes(
      "cybersecurity_privacy_trust"
    )
  );

  const analyticsEngineer = profile({
    roleFamily: "Analytics Engineer",
    testedSkills: ["SQL", "data modeling", "software pipelines"],
  });
  assert.ok(
    [analyticsEngineer.primaryFamilyId, ...analyticsEngineer.secondaryFamilyIds].includes(
      "data_analytics_information"
    )
  );
  assert.ok(
    [analyticsEngineer.primaryFamilyId, ...analyticsEngineer.secondaryFamilyIds].includes(
      "software_application_engineering"
    )
  );

  const solutions = profile({
    roleFamily: "Solutions Engineer",
    testedSkills: ["customer integration", "API", "technical consulting"],
  });
  assert.ok(
    [solutions.primaryFamilyId, ...solutions.secondaryFamilyIds].includes(
      "solutions_implementation_technical_consulting"
    )
  );
  assert.ok(solutions.preferredArtifactTypes.includes("api"));

  const unknown = profile({
    roleFamily: "Other",
    scenarioType: "Belirsiz problem",
    testedSkills: [],
  });
  assert.notEqual(unknown.primaryFamilyId, "data_analytics_information");

  const fullStack = build({
    scenarioType: "Araç Bazlı Yakıt Tüketimini Gösteren Raporlama ve Tutarsızlık Kontrolü",
    problemContext: "Araç yakıt/km raporunda tutarsızlık var.",
    candidateTask: "API, DB schema, UI state ve validation yaklaşımını tasarlayın.",
    testedSkills: ["React UI", "REST API", "Database schema", "Test"],
  });
  const types = fullStack.publicPack.artifacts.map((artifact) => artifact.type);
  assert.equal(fullStack.publicPack.title, "Araç tüketim çalışma paketi");
  assert.doesNotMatch(fullStack.publicPack.title, /vehicles|fuel_logs|trip_logs/i);
  assert.ok(types.includes("data"));
  assert.ok(types.includes("api"));
  assert.ok(types.includes("database"));
  assert.ok(types.includes("ui_ux"));
  assert.ok(types.includes("repro_observation"));
  assert.equal(types.includes("testing"), false);
  assert.equal(fullStack.validation.ok, true, fullStack.validation.errors.join("; "));

  const innovaLikeFrontend = build({
    jobAnalysisId: "job_innova_like_geo_frontend",
    selectedScenarioId: "scenario_geo_frontend",
    generationKey: "job_innova_like_geo_frontend:selected",
    roleFamily: "Frontend",
    scenarioType: "İç operasyon paneli geliştirme",
    jobTitle: "Senior Frontend Developer",
    companyContext:
      "Platform bağımsız çözümler üreten; telekomünikasyon, finans, üretim, kamu ve hizmet sektörlerine hizmet eden bir bilişim şirketi.",
    problemContext:
      "Saha ekipleri aynı ekranda 2D/3D arazi profili, baz istasyonları, coğrafi kayıtlar ve canlı ölçüm noktalarını görmek istiyor. Yoğun nokta setleri tarayıcı performansını düşürüyor.",
    candidateTask:
      "Harita ekranının veri katmanlarını, state yönetimini, eksik koordinat validation'ını ve WebGL/Web Worker performans yaklaşımını açıklayın.",
    measuredSkillAreas: [
      "UI component davranışı",
      "State yönetimi",
      "Responsive ve erişilebilirlik",
      "Veri akışı ve entegrasyon",
    ],
    testedSkills: [
      "Frontend geliştirme",
      "TypeScript",
      "GIS / mapping libraries",
      "Data visualization libraries",
    ],
    supportingSkills: [
      "CesiumJS",
      "Mapbox GL JS",
      "Leaflet",
      "OpenLayers",
      "WebGL",
      "Web Workers",
      "Real-time dashboarding",
    ],
    reportedProblems: [
      "Baz istasyonu ve canlı ölçüm noktaları farklı zoom seviyelerinde performans riski yaratıyor.",
    ],
    seniority: "Senior",
  });
  const innovaText = JSON.stringify(innovaLikeFrontend.publicPack);
  assert.equal(
    innovaLikeFrontend.publicPack.title,
    "2D/3D harita dashboard çalışma paketi"
  );
  assert.equal(innovaLikeFrontend.validation.ok, true, innovaLikeFrontend.validation.errors.join("; "));
  assert.doesNotMatch(innovaText, /Transfer Flow|IBAN|OTP|para transferi|Gönderen hesap|Alıcı hesap|\/api\/transfer-flow|transferFlowSummary/i);
  assert.match(innovaText, /harita|map|GIS|geospatial|baz istasyonu|base station|arazi profili|terrain|ölçüm|measurement|WebGL|Web Worker/i);
  assert.doesNotMatch(innovaText, /SQL\/pseudo-SQL/i);
  const innovaExtraction = innovaLikeFrontend.caseSpec.selectedScenarioSnapshot
    .workActivityExtraction as { roleFamily?: string; sector?: string } | undefined;
  assert.notEqual(
    innovaExtraction?.roleFamily,
    "UX_UI_DESIGN"
  );
  assert.equal(
    innovaExtraction?.sector,
    "Telecommunications"
  );

  const bankingUx = build({
    jobAnalysisId: "job_banking_ux_regression",
    selectedScenarioId: "scenario_banking_ux_regression",
    generationKey: "job_banking_ux_regression:selected",
    roleFamily: "UX/UI Design",
    scenarioType: "Digital banking para transferi akışı",
    jobTitle: "UX Designer",
    companyContext: "Finance digital banking mobile and web banking product.",
    problemContext:
      "Mobil ve web para transferi akışında IBAN, tutar ve OTP onay adımlarında kullanılabilirlik sorunu var.",
    candidateTask:
      "Para transferi ekranını, flow map'i, component kararını ve erişilebilirlik notlarını değerlendirin.",
    measuredSkillAreas: ["UX", "Accessibility", "Flow"],
    testedSkills: ["Figma", "User flow"],
    supportingSkills: ["Design system"],
    seniority: "Senior",
  });
  const bankingText = JSON.stringify(bankingUx.publicPack);
  assert.equal(bankingUx.validation.ok, true, bankingUx.validation.errors.join("; "));
  assert.match(bankingText, /Transfer Flow|para transferi|IBAN|OTP/i);

  console.log("scenario-work-pack tests passed");
}

main();
