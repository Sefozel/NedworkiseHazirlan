import assert from "node:assert/strict";
import fs from "node:fs";
import { WORK_STYLE_QUESTIONS } from "../data/mock/work-style";
import {
  buildCandidateSkillProfileFromOptionIds,
  buildCandidateSkillSelectionOptions,
} from "../lib/candidate-skill-options";
import { createDynamicDraftEvaluationWithDebug } from "../lib/evaluation/dynamic-draft-engine";
import {
  buildNedaHumanReportInput,
  generateNedaHumanReport,
} from "../lib/neda-human-report/generator";

const testedSkills = ["REST API", "PostgreSQL", "Debugging", "Data consistency"];

function makeCandidate(candidateSkillProfile?: Record<string, unknown>) {
  return {
    id: "candidate-application-experience-fixture",
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageId: "pkg-novaretail-backend",
    jobAnalysisId: "job-novaretail-mid-backend",
    fullName: "Nova Backend Aday",
    email: "candidate@example.com",
    experienceLevel: "Mid",
    appliedAt: new Date("2026-06-04T00:00:00.000Z").toISOString(),
    selectedSkills: testedSkills,
    supportingSkills: ["Queue", "Observability"],
    candidateSkillProfile,
    scenarioPackage: {
      id: "pkg-novaretail-backend",
      scenarioMode: "STANDARD_SCENARIO",
      title: "NovaRetail sipariş state tutarsızlığı",
      scenarioType: "Backend debugging senaryosu",
      rubricProfile: "mid-backend-data-consistency-v1",
      companyContext:
        "NovaRetail e-commerce sipariş servisinde API, PostgreSQL ve stok sistemi birlikte çalışır.",
      problemContext:
        "Sipariş tamamlandıktan sonra API response, DB state ve event log bazen farklı durum gösteriyor.",
      reportedProblems: [
        "API response completed gösteriyor",
        "DB order state pending kalıyor",
        "Event log duplicate webhook içeriyor",
      ],
      candidateTask:
        "Sorunu kanıt sırasıyla analiz et, ilk bakacağın log/API/DB kaydını açıkla ve kalıcı çözüm öner.",
      measuredSkillAreas: ["Problem framing", "Debugging", "Data consistency"],
      testedSkills,
      supportingSkills: ["Queue", "Observability"],
      expectedStrongSignals: ["log", "api", "db", "idempotency", "source of truth"],
      weakSignals: ["kanıt sırası eksik", "retry/idempotency eksik"],
      followUpQuestions: [],
      jobAnalysis: {
        id: "job-novaretail-mid-backend",
        companyName: "NovaRetail",
        jobTitle: "Mid Backend Developer",
        roleFamily: "Backend",
        seniority: "Mid",
        sector: "E-commerce",
        productType: "Marketplace",
      },
    },
    dynamicScenarioAnswers: [
      {
        label: "Problem analizi",
        value:
          "Önce API response, DB order state ve event log arasındaki tutarsızlığı ayırırım. Request id ve correlation id ile aynı siparişin hangi servislerde farklı state aldığını kontrol ederim.",
      },
      {
        label: "Debugging / inceleme yaklaşımı",
        value:
          "İlk iki kanıtım API response logu ve PostgreSQL order kaydı olur. Sonra duplicate webhook veya retry nedeniyle event logda aynı olayın tekrar işlenip işlenmediğini kontrol ederim.",
      },
      {
        label: "Önerilen çözüm",
        value:
          "Source of truth olarak order service DB state kabul edilirse API contract buna göre düzeltilir. Duplicate event riskine karşı idempotency key ve retry guard ekler, reconciliation job ile eski kayıtları karşılaştırırım.",
      },
    ],
    dynamicFollowUpAnswers: [
      {
        question: "Bu çözümde en kritik teknik kararın neydi?",
        answer:
          "Doğru kaynak olarak order service DB state seçmek ve API response ile event logu bu kayda göre doğrulamak kritik karar olur.",
      },
    ],
    scenario: {
      problemAnalysis: "",
      debuggingApproach: "",
      proposedSolution: "",
      codeSnippet: "",
    },
    technicalFollowUp: {
      criticalDecision: "",
      tradeoffChoice: "",
      reproductionPlan: "",
      aiUsage: "Hayır.",
    },
    githubProject: { repoUrl: "", note: "Backend API ve veri tutarlılığı örnekleri." },
    motivation:
      "Backend servislerinde veri tutarlılığı, API güvenilirliği ve operasyonel gözlemlenebilirlik alanlarında çalışmak istiyorum.",
    workStyleAnswers: {
      "ws-ambiguity": 3,
      "ws-debug": 3,
      "ws-review": 3,
      "ws-learning": 3,
      "ws-deadline": 3,
      "ws-alignment": 3,
    },
    status: "submitted",
    evaluation: {} as unknown,
  } as any;
}

function evaluate(candidateSkillProfile?: Record<string, unknown>) {
  const result = createDynamicDraftEvaluationWithDebug(
    makeCandidate(candidateSkillProfile)
  );
  return result.debugJson as any;
}

function evaluateCandidate(candidate: ReturnType<typeof makeCandidate>) {
  return createDynamicDraftEvaluationWithDebug(candidate);
}

function buildNovaRetailProfile({
  selectedCoreSkillOptionIds = [],
  selectedSupportingSkillOptionIds = [],
}: {
  selectedCoreSkillOptionIds?: string[];
  selectedSupportingSkillOptionIds?: string[];
}) {
  return buildCandidateSkillProfileFromOptionIds({
    scenarioPackageId: "pkg-novaretail-backend",
    roleFamily: "Backend",
    seniority: "Mid",
    sector: "E-commerce",
    productType: "Marketplace",
    jobTitle: "Mid Backend Developer",
    scenarioTitle: "NovaRetail sipariş state tutarsızlığı",
    scenarioType: "Backend debugging senaryosu",
    testedSkills,
    supportingSkills: ["Queue", "Observability", "Payment integration"],
    selectedCoreSkillOptionIds,
    selectedSupportingSkillOptionIds,
  });
}

function assertCandidateSkillOptions() {
  const backend = buildCandidateSkillSelectionOptions({
    scenarioPackageId: "pkg-novaretail-backend",
    roleFamily: "Backend",
    seniority: "Mid",
    sector: "E-commerce",
    productType: "Marketplace",
    jobTitle: "Mid Backend Developer",
    scenarioType: "Backend debugging senaryosu",
    testedSkills,
    supportingSkills: ["Queue", "Observability", "Payment integration"],
  });
  assert.ok(backend.coreOptions.length >= 6);
  assert.ok(backend.coreOptions.length <= 8);
  assert.ok(backend.supportingOptions.length >= 8);
  assert.ok(backend.supportingOptions.length <= 12);
  assert.notDeepEqual(
    backend.coreOptions.map((option) => option.id),
    backend.supportingOptions.map((option) => option.id)
  );
  assert.ok(backend.coreOptions.some((option) => option.id === "api_integration"));
  assert.ok(backend.coreOptions.some((option) => option.id === "sql_data_model"));
  assert.ok(backend.supportingOptions.some((option) => option.id === "payment_integration"));
  assert.ok(backend.supportingOptions.some((option) => option.id === "inventory_management"));
  assert.doesNotMatch(
    JSON.stringify([...backend.coreOptions, ...backend.supportingOptions]),
    /mapsToTestedSkill|isScored|isRequired|isTested|internalCategory|weight/i
  );

  const frontendGaming = buildCandidateSkillSelectionOptions({
    scenarioPackageId: "pkg-gaming-frontend",
    roleFamily: "Frontend",
    seniority: "Junior",
    sector: "Gaming",
    productType: "Game platform",
    jobTitle: "Junior Product Frontend Developer",
    scenarioType: "Frontend async state scenario",
    testedSkills: ["React", "TypeScript", "State", "REST API"],
    supportingSkills: ["Design system", "Accessibility"],
  });
  const frontendIds = new Set([
    ...frontendGaming.coreOptions.map((option) => option.id),
    ...frontendGaming.supportingOptions.map((option) => option.id),
  ]);
  assert.ok(frontendIds.has("react_components"));
  assert.ok(frontendIds.has("client_server_sync") || frontendIds.has("game_state"));
  assert.equal(frontendIds.has("payment_integration"), false);
}

function assertDataAnalyticsCandidateSkillOptions() {
  const data = buildCandidateSkillSelectionOptions({
    scenarioPackageId: "pkg-pulsemetric-data",
    roleFamily: "Data/Analytics",
    seniority: "Junior",
    sector: "SaaS",
    productType: "Product analytics dashboard",
    jobTitle: "Junior Product Data Analyst",
    scenarioType: "Junior data product analytics senaryosu",
    scenarioTitle: "Funnel Adımında Anlık Kullanıcı Düşüşünü Araştırma",
    testedSkills: [
      "SQL",
      "Event tracking",
      "Data validation",
      "Funnel analysis",
      "Metric definition",
    ],
    supportingSkills: ["Looker/Metabase", "Retention analysis"],
  });
  const coreIds = data.coreOptions.map((option) => option.id);
  const supportIds = data.supportingOptions.map((option) => option.id);
  const allCoreText = data.coreOptions.map((option) => option.label).join(" ");
  const allSupportText = data.supportingOptions.map((option) => option.label).join(" ");

  assert.deepEqual(coreIds, [
    "sql_data_model",
    "event_tracking",
    "data_validation",
    "metric_definition",
    "funnel_analysis",
    "dashboard_metrics",
    "segment_cohort_analysis",
    "problem_solving",
  ]);
  assert.deepEqual(supportIds, [
    "product_analytics_tools",
    "looker_metabase",
    "retention_analysis",
    "data_quality_monitoring",
    "experiment_ab_testing",
    "basic_statistics",
    "data_storytelling",
    "stakeholder_communication",
  ]);
  assert.equal(new Set(coreIds).size, coreIds.length);
  assert.equal(new Set(supportIds).size, supportIds.length);
  assert.equal(coreIds.filter((id) => id === "problem_solving").length <= 1, true);
  assert.doesNotMatch(
    allCoreText,
    /SLO|Terraform|Kubernetes|Billing|Feature flag|Entitlement|Auth|permission|Queue|Security|Audit|Backup|Cost|Admin dashboard|Observability|Tenant/i
  );
  assert.doesNotMatch(
    allSupportText,
    /SLO|Terraform|Kubernetes|Billing|Feature flag|Entitlement|Auth|permission|Queue|Security|Audit|Backup|Cost|Admin dashboard|Observability|Tenant/i
  );

  const profile = buildCandidateSkillProfileFromOptionIds({
    roleFamily: "Data/Analytics",
    seniority: "Junior",
    sector: "SaaS",
    productType: "Product analytics dashboard",
    jobTitle: "Junior Product Data Analyst",
    scenarioType: "Junior data product analytics senaryosu",
    testedSkills: ["SQL", "Event tracking", "Data validation", "Funnel analysis", "Metric definition"],
    selectedCoreSkillOptionIds: [
      "sql_data_model",
      "event_tracking",
      "metric_definition",
      "problem_solving",
      "problem_solving",
    ],
    selectedSupportingSkillOptionIds: ["looker_metabase"],
  });
  assert.deepEqual(profile.selectedCoreSkillOptionIds, [
    "sql_data_model",
    "event_tracking",
    "metric_definition",
    "problem_solving",
  ]);
  assert.deepEqual(profile.selectedMappedTestedSkills, [
    "SQL",
    "Event tracking",
    "Metric definition",
  ]);

  const contextualProfile = buildCandidateSkillProfileFromOptionIds({
    roleFamily: "Data/Analytics",
    seniority: "Junior",
    sector: "SaaS",
    productType: "Product analytics dashboard",
    jobTitle: "Junior Product Data Analyst",
    scenarioType: "Junior data product analytics senaryosu",
    testedSkills: ["SQL", "Event tracking", "Data validation", "Funnel analysis", "Metric definition"],
    selectedCoreSkillOptionIds: [
      "dashboard_metrics",
      "segment_cohort_analysis",
      "data_validation",
      "problem_solving",
    ],
    selectedSupportingSkillOptionIds: ["data_storytelling"],
  });
  assert.deepEqual(contextualProfile.selectedMappedTestedSkills, [
    "Data validation",
    "Funnel analysis",
    "Metric definition",
  ]);
  assert.equal(contextualProfile.supportingSkillsScored, false);
}

function assertCandidateSkillMatch() {
  const highProfile = buildNovaRetailProfile({
    selectedCoreSkillOptionIds: [
      "api_integration",
      "sql_data_model",
      "log_debugging",
    ],
    selectedSupportingSkillOptionIds: ["queue_events"],
  });
  assert.deepEqual(highProfile.selectedMappedTestedSkills, [
    "REST API",
    "PostgreSQL",
    "Debugging",
  ]);
  assert.deepEqual(highProfile.selectedSupportingSkills, ["Queue / event akışı"]);

  const high = evaluate(highProfile);
  assert.equal(high.candidateSkillProfile.coreSkillMatchRatio, 0.75);
  assert.equal(high.candidateSkillProfile.coreSkillMatchScore, 75);
  assert.equal(high.candidateSkillProfile.testedSkillMatchRatio, 0.75);
  assert.equal(high.candidateSkillProfile.requiredSkillMatchScore, 75);
  assert.equal(high.candidateSkillProfile.scoreImpact, 2);
  assert.equal(high.candidateSkillProfile.supportingSkillsScored, false);
  assert.equal(high.skillContext.supportingSkillsScored, false);

  const lowProfile = buildNovaRetailProfile({
    selectedCoreSkillOptionIds: ["api_integration"],
    selectedSupportingSkillOptionIds: [
      "queue_events",
      "observability",
      "payment_integration",
    ],
  });
  const low = evaluate(lowProfile);
  assert.equal(low.candidateSkillProfile.testedSkillMatchRatio, 0.25);
  assert.equal(low.candidateSkillProfile.requiredSkillMatchScore, 25);
  assert.equal(low.candidateSkillProfile.scoreImpact, -1);
  assert.equal(low.candidateSkillProfile.supportingSkillsScored, false);
  assert.deepEqual(low.candidateSkillProfile.selectedMappedTestedSkills, [
    "REST API",
  ]);
  assert.ok(
    low.candidateSkillProfile.selectedSupportingSkills.includes(
      "Payment integration"
    )
  );
}

function assertDataAnalyticsEvaluationIsRoleAwareAndStrict() {
  const candidate = makeCandidate(
    buildCandidateSkillProfileFromOptionIds({
      roleFamily: "Data/Analytics",
      seniority: "Junior",
      sector: "SaaS",
      productType: "Product analytics dashboard",
      jobTitle: "Junior Product Data Analyst",
      scenarioType: "Junior data product analytics senaryosu",
      testedSkills: [
        "SQL",
        "Event tracking",
        "Data validation",
        "Funnel analysis",
        "Metric definition",
      ],
      selectedCoreSkillOptionIds: [
        "sql_data_model",
        "event_tracking",
        "metric_definition",
      ],
      selectedSupportingSkillOptionIds: ["looker_metabase"],
    })
  );
  candidate.id = "candidate-data-analytics-role-aware";
  candidate.scenarioPackageId = "pkg-pulsemetric-data";
  candidate.jobAnalysisId = "job-pulsemetric-data";
  candidate.selectedSkills = [
    "SQL",
    "Event tracking",
    "Data validation",
    "Funnel analysis",
    "Metric definition",
  ];
  candidate.supportingSkills = ["Looker/Metabase", "Retention analysis"];
  candidate.scenarioPackage = {
    ...candidate.scenarioPackage,
    id: "pkg-pulsemetric-data",
    title: "Funnel Adımında Anlık Kullanıcı Düşüşünü Araştırma",
    scenarioType: "Junior data product analytics senaryosu",
    rubricProfile: "junior-data-product-analytics-v1",
    companyContext:
      "PulseMetric ürün ekiplerine dashboard, funnel ve event tracking metrikleri sunar.",
    problemContext:
      "Funnel'ın 2. adımında anlık kullanıcı düşüşü dashboard'da görünür; ham event kaynağıyla tutarlılık doğrulanmalıdır.",
    reportedProblems: [
      "Dashboard funnel metriği anlık düşüş gösteriyor",
      "Ham event tablosuyla metrik tutarlılığı doğrulanmalı",
    ],
    candidateTask:
      "Dashboard metriğini SQL, event adı, segment filtresi ve metrik tanımı üzerinden doğrula.",
    measuredSkillAreas: [
      "SQL",
      "Event tracking",
      "Metric definition",
      "Data validation",
      "Funnel analysis",
    ],
    testedSkills: candidate.selectedSkills,
    supportingSkills: candidate.supportingSkills,
    expectedStrongSignals: [
      "Aday, event_timestamp üzerinden sorgulama yapar.",
      "Aday, SQL ile COUNT DISTINCT user_id farkını raporlar.",
      "Aday, segment overlap veya duplicate user kontrolü yapar.",
    ],
    weakSignals: [
      "Aday, zaman aralığı, segment filtresi veya duplicate user ihtimalini kontrol etmez.",
      "Aday, metrik tanımını belirtmeden SQL sonucunu yeterli kanıt sayar.",
    ],
    followUpQuestions: [],
    jobAnalysis: {
      id: "job-pulsemetric-data",
      companyName: "PulseMetric",
      jobTitle: "Junior Product Data Analyst",
      roleFamily: "Data/Analytics",
      seniority: "Junior",
      sector: "SaaS",
      productType: "Product analytics dashboard",
    },
  };
  candidate.dynamicScenarioAnswers = [
    {
      label: "Problem analizi",
      value:
        "Funnel ikinci adımındaki düşüşü dashboard metriği ve ham event tablosu arasında karşılaştırırım. SQL ile COUNT DISTINCT user_id hesaplarım ve event_date aralığına bakarım.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "event_name ve segment filtresi varsa kontrol ederim. Dashboard sonucu ile SQL query çıktısını karşılaştırırım.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "Metrik tanımı ve filtre kararını netleştirip ürün ekibine dashboard ile ham event farkını açıklarım.",
    },
  ];
  candidate.dynamicFollowUpAnswers = [
    {
      question: "Funnel düşüşünü hangi kanıtla doğrularsın?",
      answer:
        "SQL çıktısı, event_name ve metrik tanımıyla karar veririm; timestamp sıralamasını detaylandırmam gerekir.",
    },
  ];
  candidate.githubProject = {
    repoUrl: "",
    note: "Funnel metriği ve dashboard query çıktısı içeren data projesi.",
  };
  candidate.motivation =
    "Product analytics, dashboard metriği ve SQL tabanlı karar destek süreçlerinde gelişmek istiyorum.";

  const result = evaluateCandidate(candidate);
  const debug = result.debugJson as any;
  const areaKeys = Object.keys(result.evaluation.skillAreaScores ?? {});
  const matched = debug.expectedStrongSignalsMatched.join(" ");
  const miniQuestions = debug.miniVerification.miniVerificationQuestions.join(" ");
  const dedupedQuestions = debug.dedupedVerificationQuestions.join(" ");

  for (const key of [
    "sql_querying",
    "event_tracking",
    "metric_definition",
    "data_validation",
    "funnel_retention",
    "dashboard_consistency",
    "segment_cohort",
    "communication",
  ]) {
    assert.ok(areaKeys.includes(key), `${key} missing from ${areaKeys.join(", ")}`);
  }
  assert.equal(areaKeys.includes("ui_component"), false);
  assert.equal(areaKeys.includes("typescript_safety"), false);
  assert.equal(areaKeys.includes("state_interaction"), false);
  assert.equal(areaKeys.includes("api_data_flow"), false);
  assert.equal(areaKeys.includes("error_debugging"), false);
  assert.equal(areaKeys.includes("testing"), false);
  assert.match(matched, /COUNT DISTINCT user_id/i);
  assert.doesNotMatch(matched, /event_timestamp üzerinden sorgulama/i);
  assert.match(`${miniQuestions} ${dedupedQuestions}`, /Dashboard|SQL|event|Metric|metrik|segment|Duplicate user|query/i);
  assert.doesNotMatch(
    `${miniQuestions} ${dedupedQuestions}`,
    /frontend\/backend|billing|feature flag|entitlement|yetki/i
  );
}

function assertMertAnchorDataAnalyticsScoreGuardrail() {
  const candidate = makeCandidate({
    displayedCoreSkillOptions: [
      { id: "billing_subscription", label: "Billing / subscription logic" },
      { id: "feature_flag", label: "Feature flag" },
      { id: "auth_permission_flow", label: "Auth / permission flow" },
      { id: "sql_data_model", label: "SQL sorgu ve veri modeli" },
      { id: "metric_definition", label: "Metric definition" },
    ],
    displayedSupportingSkillOptions: [
      { id: "slo_sla", label: "SLO/SLA" },
      { id: "terraform", label: "Terraform" },
      { id: "kubernetes", label: "Kubernetes" },
      { id: "looker_metabase", label: "Looker/Metabase" },
    ],
    selectedCoreSkillOptionIds: [
      "sql_data_model",
      "metric_definition",
      "billing_subscription",
      "feature_flag",
    ],
    selectedSupportingSkillOptionIds: ["slo_sla", "looker_metabase"],
    selectedSkillOptionIds: [
      "sql_data_model",
      "metric_definition",
      "billing_subscription",
      "feature_flag",
      "slo_sla",
      "looker_metabase",
    ],
    selectedCandidateSkillOptionIds: [
      "sql_data_model",
      "metric_definition",
      "billing_subscription",
      "feature_flag",
      "slo_sla",
      "looker_metabase",
    ],
    testedSkills: [
      "SQL",
      "Event tracking",
      "Data validation",
      "Funnel analysis",
      "Metric definition",
    ],
    selectedMappedTestedSkills: ["SQL", "Metric definition"],
    selectedTestedSkills: ["SQL", "Metric definition"],
    coreSkillMatchRatio: 1,
    testedSkillMatchRatio: 1,
    requiredSkillMatchScore: 100,
    supportingSkillsScored: false,
  });
  candidate.id = "mert-yildiz-anchor-data-analytics";
  candidate.fullName = "Mert Yıldız";
  candidate.experienceLevel = "Junior";
  candidate.scenarioPackageId = "pkg-pulsemetric-data";
  candidate.jobAnalysisId = "job-pulsemetric-data";
  candidate.selectedSkills = [
    "SQL",
    "Event tracking",
    "Data validation",
    "Funnel analysis",
    "Metric definition",
  ];
  candidate.supportingSkills = ["Looker/Metabase", "Retention analysis"];
  candidate.scenarioPackage = {
    ...candidate.scenarioPackage,
    id: "pkg-pulsemetric-data",
    title: "Funnel Adımında Anlık Kullanıcı Düşüşünü Araştırma",
    scenarioType: "Junior data product analytics senaryosu",
    rubricProfile: "junior-data-product-analytics-v1",
    companyContext:
      "PulseMetric ürün ekiplerine dashboard, funnel ve event tracking metrikleri sunar.",
    problemContext:
      "Funnel'ın 2. adımında anlık kullanıcı düşüşü dashboard'da görünür; ham event kaynağıyla tutarlılık doğrulanmalıdır.",
    reportedProblems: [
      "Dashboard funnel metriği anlık düşüş gösteriyor",
      "Ham event tablosuyla metrik tutarlılığı doğrulanmalı",
    ],
    candidateTask:
      "Dashboard metriğini SQL, event adı, segment filtresi ve metrik tanımı üzerinden doğrula.",
    measuredSkillAreas: [
      "SQL",
      "Event tracking",
      "Metric definition",
      "Data validation",
      "Funnel analysis",
    ],
    testedSkills: candidate.selectedSkills,
    supportingSkills: candidate.supportingSkills,
    expectedStrongSignals: [
      "Aday, dashboard'daki aktif kullanıcı sayısını event tablosundaki user_id ve event_timestamp kayıtlarıyla karşılaştırır.",
      "Aday, metriğin hangi event adı, zaman aralığı ve segment filtresiyle hesaplandığını açıklar.",
      "Aday, funnel adımındaki düşüşü event parametresi, tracking değişikliği veya filtre farkıyla ilişkilendirir.",
      "Aday, duplicate user veya segment çakışmasının metriği nasıl bozabileceğini belirtir.",
      "Aday, SQL doğrulamasını ürün kararına etkisiyle birlikte açıklar.",
    ],
    weakSignals: [
      "Aday, zaman aralığı, segment filtresi veya duplicate user ihtimalini kontrol etmez.",
      "Aday, metrik tanımını belirtmeden SQL sonucunu yeterli kanıt sayar.",
      "Aday, funnel düşüşünü kullanıcı davranışı ile tracking hatası arasında ayırmaz.",
      "Aday, event adı veya event parametresi değişikliklerinin metriği nasıl etkileyebileceğini açıklamaz.",
      "Aday, bulgusunu ürün/growth ekibinin karar etkisine bağlamaz.",
    ],
    followUpQuestions: [],
    jobAnalysis: {
      id: "job-pulsemetric-data",
      companyName: "PulseMetric",
      jobTitle: "Junior Product Data Analyst",
      roleFamily: "Data/Analytics",
      seniority: "Junior",
      sector: "SaaS",
      productType: "Product analytics dashboard",
    },
  };
  candidate.dynamicScenarioAnswers = [
    {
      label: "Problem analizi",
      value:
        "İlk olarak düşüşün hangi tarihten sonra başladığına bakardım. Yeni onboarding funnel yayına alındıktan sonra olmuşsa önce 1. adım ve 2. adım eventlerinin gerçekten aynı şekilde çalışıp çalışmadığını kontrol ederdim.\n\nDashboard’da görünen sayı ile event tablosundaki sayı aynı mı diye SQL ile bakarım. Özellikle 2. adım event’i eksik atılıyor olabilir. Bir de bazı kullanıcılar 1. adıma girip 2. adımda event üretmiyor olabilir. Bu gerçek bir kullanıcı düşüşü de olabilir, tracking hatası da olabilir.\n\nÖnce event isimleri, tarih aralığı ve kullanıcı sayısını kontrol ederim. Sonra segment filtresi varsa onun da sonucu değiştirip değiştirmediğine bakarım.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "Önce funnel’da kullanılan event adlarını netleştiririm. Mesela onboarding_step_1 ve onboarding_step_2 gibi eventler varsa aynı tarih aralığında kaç unique kullanıcı geldiğine bakarım.\n\nÖrnek olarak şöyle bir sorgu yazardım:\n\nSELECT\n  event_name,\n  COUNT(DISTINCT user_id) AS user_count\nFROM events\nWHERE event_date >= '2026-06-01'\n  AND event_date < '2026-06-08'\n  AND event_name IN ('onboarding_step_1', 'onboarding_step_2')\nGROUP BY event_name;\n\nEğer 2. adımda ciddi düşüş varsa bunun gerçekten kullanıcıların devam etmemesinden mi yoksa event’in eksik basılmasından mı olduğunu anlamaya çalışırım. Gerekirse birkaç kullanıcı id üzerinden akışı tek tek kontrol ederim.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "Eğer SQL sonucunda dashboard ile benzer düşüş görünüyorsa bu gerçek kullanıcı davranışı olabilir. Ama dashboard başka, event tablosu başka sonuç veriyorsa metrik tanımı veya dashboard filtresi yanlış olabilir.\n\nTeknik olmayan ekibe şöyle anlatırdım: Şu an gördüğümüz düşüş gerçek olabilir ama önce ölçümün doğru çalıştığını doğrulamak gerekiyor. Çünkü event yanlış atılıyorsa ürün problemi varmış gibi görünebilir. Eğer eventler doğruysa o zaman onboarding’in 2. adımında kullanıcıların neden ayrıldığını ayrıca incelemek gerekir.",
    },
  ];
  candidate.dynamicFollowUpAnswers = [
    {
      question: "Bunu hangi canlı kanıtla doğrularsın?",
      answer:
        "Bunu doğrulamak için test bir kullanıcıyla onboarding akışını tekrar geçip 1. ve 2. adım eventlerinin oluşup oluşmadığına bakardım. Event adı, user_id ve timestamp doğru geliyor mu kontrol ederdim. Eğer event eksikse tracking tarafında problem olduğunu düşünürdüm.",
    },
    {
      question: "Segmentleri nasıl ele alırsın?",
      answer:
        "Sadece genel toplam sayıya bakmazdım. Segment filtresi varsa örneğin yeni kullanıcılar, eski kullanıcılar veya plan tipine göre sonuç değişiyor mu diye bakardım. Çünkü düşüş sadece bir segmentte olabilir. Ama açıkçası önce genel event sayılarını kontrol eder, sonra segment detayına inerdim.",
    },
  ];
  candidate.technicalFollowUp = {
    ...candidate.technicalFollowUp,
    aiUsage: "Evet, taslak kontrolü için AI kullandım.",
  };
  candidate.githubProject = {
    repoUrl: "",
    note: "Funnel metriği ve dashboard query çıktısı içeren junior data analizi projesi.",
  };
  candidate.motivation =
    "Product analytics, dashboard metriği ve SQL tabanlı karar destek süreçlerinde gelişmek istiyorum.";

  const result = evaluateCandidate(candidate);
  const debug = result.debugJson as any;
  const technicalScore = debug.scoreBreakdown.technicalScenario.score;
  const skillConsistency = debug.scoreBreakdown.skillConsistency.score;
  const displayedCoreIds = debug.candidateSkillProfile.displayedCoreSkillOptions.map(
    (option: { id: string }) => option.id
  );
  const displayedSupportingIds =
    debug.candidateSkillProfile.displayedSupportingSkillOptions.map(
      (option: { id: string }) => option.id
    );
  const matched = debug.expectedStrongSignalsMatched.join(" ");

  assert.ok(
    technicalScore >= 70 && technicalScore <= 78,
    `technicalScore=${technicalScore}`
  );
  assert.ok(debug.overallFit >= 62 && debug.overallFit <= 72, `overall=${debug.overallFit}`);
  assert.notEqual(skillConsistency, 100);
  assert.ok(skillConsistency >= 55 && skillConsistency <= 75, `skillConsistency=${skillConsistency}`);
  assert.equal(debug.evidenceConfidence, "MEDIUM");
  assert.equal(debug.ownershipBoostApplied, 0);
  assert.deepEqual(debug.candidateSkillProfile.selectedMappedTestedSkills, [
    "SQL",
    "Metric definition",
  ]);
  for (const blocked of [
    "billing_subscription",
    "feature_flag",
    "auth_permission_flow",
    "slo_sla",
    "terraform",
    "kubernetes",
    "entitlement_state",
  ]) {
    assert.equal(displayedCoreIds.includes(blocked), false, `${blocked} leaked to core`);
    assert.equal(
      displayedSupportingIds.includes(blocked),
      false,
      `${blocked} leaked to supporting`
    );
  }
  assert.doesNotMatch(matched, /event_timestamp kayıtlarıyla karşılaştırır/i);
  assert.doesNotMatch(matched, /duplicate user|segment çakış/i);
}

function dataSkillProfile(selectedCoreSkillOptionIds: string[]) {
  return buildCandidateSkillProfileFromOptionIds({
    roleFamily: "Data/Analytics",
    seniority: "Junior",
    sector: "SaaS",
    productType: "Product analytics dashboard",
    jobTitle: "Junior Product Data Analyst",
    scenarioType: "Junior data product analytics senaryosu",
    testedSkills: [
      "SQL",
      "Event tracking",
      "Data validation",
      "Funnel analysis",
      "Metric definition",
    ],
    supportingSkills: ["Looker/Metabase", "Retention analysis"],
    selectedCoreSkillOptionIds,
    selectedSupportingSkillOptionIds: ["looker_metabase"],
  });
}

function assertDataAnalyticsJuniorCandidateSeparation() {
  const weak = applyDataAnalyticsScenario(makeCandidate(dataSkillProfile([
    "sql_data_model",
    "event_tracking",
    "metric_definition",
  ])));
  weak.dynamicScenarioAnswers = [
    {
      label: "Problem analizi",
      value:
        "Dashboard'da funnel 2. adım düşmüşse önce dashboard'a bakarım. Step 1 ve step 2 event sayıları farklı olabilir.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "SQL ile COUNT(*) yapıp event sayısını kontrol ederim. Event isimleri doğru mu bakarım. Segment varsa daha sonra bakılabilir.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "Eğer dashboard düşüş gösteriyorsa onboarding ekranına bakarız. Event yanlışsa tracking düzeltilir.",
    },
  ];
  weak.dynamicFollowUpAnswers = [];
  weak.githubProject = { repoUrl: "", note: "" };
  weak.motivation = "SQL ve dashboard tarafında gelişmek istediğim için başvuruyorum.";
  weak.workStyleAnswers = {
    "ws-ambiguity": 4,
    "ws-debug": 4,
    "ws-review": 3,
    "ws-learning": 3,
    "ws-deadline": 3,
    "ws-alignment": 4,
  };

  const weakResult = evaluateCandidate(weak);
  const weakDebug = weakResult.debugJson as any;
  const weakTechnical = weakDebug.scoreBreakdown.technicalScenario.score;
  assert.ok(weakTechnical >= 45 && weakTechnical <= 55, `weak technical=${weakTechnical}`);
  assert.ok(weakDebug.overallFit >= 48 && weakDebug.overallFit <= 58, `weak overall=${weakDebug.overallFit}`);
  assert.ok(["D", "C"].includes(weakDebug.segment), `weak segment=${weakDebug.segment}`);
  assert.notEqual(weakDebug.segment, "B");

  const medium = applyDataAnalyticsScenario(makeCandidate(dataSkillProfile([
    "sql_data_model",
    "event_tracking",
    "metric_definition",
  ])));
  medium.dynamicScenarioAnswers = [
    {
      label: "Problem analizi",
      value:
        "Dashboard'daki düşüşü ham event tablosuyla karşılaştırırım. Step 1 ve step 2 için aynı tarih aralığında COUNT(DISTINCT user_id) bakarım. Bu gerçek kullanıcı davranışı mı yoksa tracking hatası mı ayırmaya çalışırım.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "event_name, event_date ve segment filtresini kontrol ederim. Dashboard sonucu ile SQL çıktısı farklıysa metrik tanımı veya filtre yanlış olabilir.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "Metrik tanımı ve filtre kararını netleştirip teknik olmayan ekibe ölçüm doğruysa ürün davranışını, ölçüm yanlışsa event problemini anlatırım.",
    },
  ];
  medium.dynamicFollowUpAnswers = [];
  medium.githubProject = { repoUrl: "", note: "Basit dashboard ve SQL query çalışması." };
  medium.motivation =
    "Product analytics alanında SQL, dashboard ve ürün metriği doğrulama konularında gelişmek istiyorum.";
  medium.workStyleAnswers = weak.workStyleAnswers;

  const mediumResult = evaluateCandidate(medium);
  const mediumDebug = mediumResult.debugJson as any;
  const mediumTechnical = mediumDebug.scoreBreakdown.technicalScenario.score;
  assert.ok(
    mediumTechnical >= 70 && mediumTechnical <= 78,
    `medium technical=${mediumTechnical} breakdown=${JSON.stringify(mediumDebug.scoreBreakdown.technicalScenario.breakdown)} notes=${mediumDebug.scoreBreakdown.technicalScenario.notes.join(" | ")}`
  );
  assert.ok(
    mediumDebug.overallFit >= 62 && mediumDebug.overallFit <= 72,
    `medium overall=${mediumDebug.overallFit}`
  );
  assert.equal(mediumDebug.segment, "C");

  const strong = applyDataAnalyticsScenario(makeCandidate(dataSkillProfile([
    "sql_data_model",
    "event_tracking",
    "data_validation",
    "metric_definition",
    "funnel_analysis",
  ])));
  strong.dynamicScenarioAnswers = [
    {
      label: "Problem analizi",
      value:
        "Önce düşüşün gerçek kullanıcı davranışı mı yoksa ölçüm/tracking hatası mı olduğunu ayırırım. Dashboard metriğinin unique user mı event count mu saydığını, metrik tanımı, tarih aralığı ve filtrelerini netleştiririm. Ham event tablosuyla aynı tarih ve filtrede karşılaştırırım.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "SQL ile onboarding_step_1 ve onboarding_step_2 için COUNT(DISTINCT user_id) hesaplarım. user_id geçişini, event_name, event_timestamp, platform ve app_version kırılımlarını kontrol ederim. Step 1'e girip step 2'ye geçmeyen kullanıcıları ayrıca örneklerim.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "Dashboard SQL ile uyuşmuyorsa metrik tanımı veya dashboard filtresi düzeltilir. Ham eventler de düşüşü gösteriyorsa ürün/growth ekibine bunun gerçek funnel düşüşü olduğunu, hangi segmentte yoğunlaştığını ve onboarding kararına etkisini açıklarım.",
    },
  ];
  strong.dynamicFollowUpAnswers = [];
  strong.githubProject = {
    repoUrl: "",
    note: "Funnel analizi, SQL sorgusu ve dashboard kontrolü içeren junior product analytics çalışması.",
  };
  strong.motivation =
    "Product analytics rolünde SQL, dashboard metrikleri ve kullanıcı davranışı analizini ürün kararlarına bağlamak istiyorum.";
  strong.workStyleAnswers = weak.workStyleAnswers;

  const strongResult = evaluateCandidate(strong);
  const strongDebug = strongResult.debugJson as any;
  const strongTechnical = strongDebug.scoreBreakdown.technicalScenario.score;
  assert.ok(
    strongTechnical >= 78 && strongTechnical <= 85,
    `strong technical=${strongTechnical}`
  );
  assert.ok(
    strongDebug.overallFit >= 72 && strongDebug.overallFit <= 80,
    `strong overall=${strongDebug.overallFit}`
  );
  assert.equal(
    strongDebug.segment,
    "B",
    `strong segment=${strongDebug.segment} overall=${strongDebug.overallFit} technical=${strongTechnical} skill=${strongDebug.scoreBreakdown.skillConsistency.score} workStyle=${strongDebug.scoreBreakdown.workStyle.score}`
  );
  assert.ok(
    strongDebug.evidenceConfidence === "MEDIUM" ||
      strongDebug.evidenceConfidence === "HIGH"
  );

  const boundary = applyDataAnalyticsScenario(makeCandidate(dataSkillProfile([
    "sql_data_model",
    "event_tracking",
    "data_validation",
    "metric_definition",
    "funnel_analysis",
  ])));
  boundary.dynamicScenarioAnswers = [
    {
      label: "Problem analizi",
      value:
        "Önce dashboard'daki düşüş gerçek kullanıcı davranışı mı yoksa ölçüm/tracking problemi mi ayırırım. Dashboard metriğini ham event tablosuyla aynı tarih aralığı ve aynı filtrelerle karşılaştırırım.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "SQL ile onboarding_step_1 ve onboarding_step_2 için COUNT(DISTINCT user_id) alırım. Dashboard unique user mı event count mu sayıyor kontrol ederim. Platform kırılımında düşüş sadece web veya mobile tarafta mı bakarım.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "SQL ve dashboard aynı düşüşü gösterirse ürün/growth ekibine bunun gerçek funnel düşüşü olduğunu açıklarım. Farklıysa metrik tanımı, dashboard filtresi veya event mapping tarafını düzeltmek gerekir.",
    },
  ];
  boundary.dynamicFollowUpAnswers = [];
  boundary.githubProject = { repoUrl: "", note: "" };
  boundary.motivation =
    "SQL ve dashboard tarafında gelişmek istediğim için bu role başvuruyorum.";
  boundary.workStyleAnswers = weak.workStyleAnswers;

  const boundaryResult = evaluateCandidate(boundary);
  const boundaryDebug = boundaryResult.debugJson as any;
  const boundaryTechnical = boundaryDebug.scoreBreakdown.technicalScenario.score;
  assert.ok(
    boundaryTechnical >= 78 && boundaryTechnical <= 85,
    `boundary technical=${boundaryTechnical}`
  );
  assert.ok(
    boundaryDebug.scoreBreakdown.technicalScenario.breakdown.scenarioSpecificSignalMatch >= 9 &&
      boundaryDebug.scoreBreakdown.technicalScenario.breakdown.scenarioSpecificSignalMatch <= 11,
    `boundary scenarioSpecific=${boundaryDebug.scoreBreakdown.technicalScenario.breakdown.scenarioSpecificSignalMatch}`
  );
  assert.ok(
    boundaryDebug.overallFit >= 72 && boundaryDebug.overallFit <= 80,
    `boundary overall=${boundaryDebug.overallFit}`
  );
  assert.equal(
    boundaryDebug.segment,
    "B",
    `boundary segment=${boundaryDebug.segment} overall=${boundaryDebug.overallFit}`
  );
  assert.doesNotMatch(
    boundaryDebug.weakSignalsDetected.join(" "),
    /kullanıcı davranışı ile tracking hatası arasında ayırmaz/i
  );
  assert.equal(boundaryDebug.evidenceConfidence, "MEDIUM");
  assert.match(
    boundaryDebug.capsApplied.join(" "),
    /data_strong_junior_boundary_segment_b/,
    `boundary caps=${boundaryDebug.capsApplied.join(" ")} overall=${boundaryDebug.overallFit} technical=${boundaryTechnical}`
  );

  assert.ok(
    weakDebug.scoreBreakdown.workStyle.score >= 70 &&
      weakDebug.scoreBreakdown.workStyle.score <= 82,
    `balanced workStyle=${weakDebug.scoreBreakdown.workStyle.score}`
  );

  const edgeHeavy = applyDataAnalyticsScenario(makeCandidate(dataSkillProfile(["sql_data_model"])));
  edgeHeavy.workStyleAnswers = {
    "ws-ambiguity": 5,
    "ws-debug": 5,
    "ws-review": 5,
    "ws-learning": 5,
    "ws-deadline": 5,
    "ws-alignment": 5,
  };
  const edgeDebug = evaluateCandidate(edgeHeavy).debugJson as any;
  assert.ok(
    edgeDebug.scoreBreakdown.workStyle.score <= 65,
    `edge workStyle=${edgeDebug.scoreBreakdown.workStyle.score}`
  );
}

function seniorFullStackSkillProfile(selectedCoreSkillOptionIds: string[]) {
  return buildCandidateSkillProfileFromOptionIds({
    roleFamily: "Full-stack",
    seniority: "Senior",
    sector: "EdTech",
    productType: "Career outcomes reporting",
    jobTitle: "Senior Full-stack Product Engineer",
    scenarioTitle: "İşe yerleşme metrik raporlama standardı",
    scenarioType: "Senior full-stack metric reporting architecture scenario",
    testedSkills: [
      "Metrik tanımı netliği geliştirme",
      "Mimari standardizasyon",
      "Veri entegrasyonu ve validation mimarisi",
      "Ekip içi teknik iletişim ve liderlik",
      "Full-stack ürün geliştirme",
      "API tasarımı",
    ],
    supportingSkills: [
      "Metric/reporting sistemleri",
      "Dashboard/report API deneyimi",
      "Dokümantasyon ve ekip standardı",
    ],
    selectedCoreSkillOptionIds,
    selectedSupportingSkillOptionIds: ["technical_leadership"],
  });
}

function applySeniorFullStackEdTechScenario(candidate: ReturnType<typeof makeCandidate>) {
  candidate.id = "candidate-senior-fullstack-edtech";
  candidate.fullName = "Senior Fullstack Aday";
  candidate.experienceLevel = "Senior";
  candidate.scenarioPackageId = "pkg-edtech-fullstack-metric";
  candidate.jobAnalysisId = "job-edtech-fullstack-senior";
  candidate.selectedSkills = [
    "Metrik tanımı netliği geliştirme",
    "Mimari standardizasyon",
    "Veri entegrasyonu ve validation mimarisi",
    "Ekip içi teknik iletişim ve liderlik",
    "Full-stack ürün geliştirme",
    "API tasarımı",
  ];
  candidate.supportingSkills = [
    "Metric/reporting sistemleri",
    "Dashboard/report API deneyimi",
    "Dokümantasyon ve ekip standardı",
  ];
  candidate.scenarioPackage = {
    ...candidate.scenarioPackage,
    id: "pkg-edtech-fullstack-metric",
    title: "İşe yerleşme metrik raporlama standardı",
    scenarioType: "Senior full-stack metric reporting architecture scenario",
    rubricProfile: "senior-fullstack-edtech-metric-reporting-v1",
    companyContext:
      "EdTech platformunda eğitim, kariyer ve işveren ekipleri aynı işe yerleşme metriğini dashboard ve backend report API üzerinden takip eder.",
    problemContext:
      "Dashboard query'si ile backend report API farklı sonuç üretir; ekipler metrik tanımı ve kaynak standardı konusunda ayrışır.",
    reportedProblems: [
      "Dashboard query ve report API farklı metrik sonucu gösteriyor",
      "Event/API/DB kayıtları için ortak validation standardı yok",
      "Metric definition değişiklikleri ekip içinde dokümante edilmiyor",
    ],
    candidateTask:
      "Metric source of truth, report API standardı, validation/reconciliation ve ekip standardını tasarla.",
    measuredSkillAreas: [
      "Mimari standardizasyon",
      "API tasarımı",
      "Metric/reporting sistemleri",
      "Validation mimarisi",
      "Teknik liderlik",
    ],
    testedSkills: candidate.selectedSkills,
    supportingSkills: candidate.supportingSkills,
    expectedStrongSignals: [
      "Aday, metric dictionary veya metrik contract önerir.",
      "Aday, dashboard query ile backend report API çıktısını karşılaştırır.",
      "Aday, event/API/DB validation ve reconciliation kontrolü önerir.",
      "Aday, versioning veya migration planı kurar.",
      "Aday, ekip dokümantasyonu ve review standardı önerir.",
    ],
    weakSignals: [
      "Aday, metrik dictionary veya standardization önerisi sunmaz.",
      "Aday, event/API validation kontrol adımı önermez.",
      "Aday, funnel düşüşünü kullanıcı davranışı ile tracking hatası arasında ayırmaz.",
    ],
    followUpQuestions: [],
    jobAnalysis: {
      id: "job-edtech-fullstack-senior",
      companyName: "LearnBridge",
      jobTitle: "Senior Full-stack Product Engineer",
      roleFamily: "Full-stack",
      seniority: "Senior",
      sector: "EdTech",
      productType: "Career outcomes reporting",
    },
  };
  candidate.githubProject = { repoUrl: "", note: "" };
  return candidate;
}

function assertSeniorFullStackEdTechMetricReportingIsolation() {
  const options = buildCandidateSkillSelectionOptions({
    roleFamily: "Full-stack",
    seniority: "Senior",
    sector: "EdTech",
    productType: "Career outcomes reporting",
    jobTitle: "Senior Full-stack Product Engineer",
    scenarioTitle: "İşe yerleşme metrik raporlama standardı",
    scenarioType: "Senior full-stack metric reporting architecture scenario",
    testedSkills: [
      "Metrik tanımı netliği geliştirme",
      "Mimari standardizasyon",
      "Veri entegrasyonu ve validation mimarisi",
      "Ekip içi teknik iletişim ve liderlik",
      "Full-stack ürün geliştirme",
      "API tasarımı",
    ],
    supportingSkills: [
      "Metric/reporting sistemleri",
      "Dashboard/report API deneyimi",
      "Dokümantasyon ve ekip standardı",
    ],
  });
  const coreIds = options.coreOptions.map((option) => option.id);
  const supportIds = options.supportingOptions.map((option) => option.id);
  assert.ok(coreIds.includes("fullstack_product_development"));
  assert.ok(coreIds.includes("reporting_api_design"));
  assert.ok(coreIds.includes("architecture_standardization"));
  assert.ok(coreIds.includes("production_readiness"));
  assert.ok(
    coreIds.includes("technical_communication") ||
      coreIds.includes("technical_leadership")
  );
  assert.equal(coreIds.includes("funnel_analysis"), false);
  assert.equal(coreIds.includes("segment_cohort_analysis"), false);
  assert.ok(supportIds.includes("metric_reporting_systems"));
  assert.ok(supportIds.includes("documentation"));
  assert.ok(supportIds.includes("team_communication"));

  const strong = applySeniorFullStackEdTechScenario(makeCandidate(
    seniorFullStackSkillProfile([
      "fullstack_product_development",
      "reporting_api_design",
      "architecture_standardization",
      "production_readiness",
    ])
  ));
  strong.dynamicScenarioAnswers = [
    {
      label: "Problem analizi",
      value:
        "Bunu tek bir dashboard bug'ı gibi değil, metric definition ve source of truth problemi olarak ele alırım. Önce dashboard query'si, backend report API çıktısı ve DB/event modelinin aynı işe yerleşme tanımını kullanıp kullanmadığını karşılaştırırım.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "Report API response, dashboard query ve event/API/DB kayıtları için küçük bir öğrenci cohort'u üzerinden aynı sonucu hesaplarım. Required field validation, duplicate event kontrolü ve reconciliation job/diff alert ile tutarsızlığı yakalarım.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "Kalıcı çözüm için metric dictionary ve metric contract kurarım; dashboard ve backend report API aynı shared compute/reporting standardını kullanır. Metrik değişiklikleri versioning ve migration planıyla çıkar, ekip dokümantasyonu ve review checklist ile junior/mid geliştiricilerin aynı standarda uyması sağlanır.",
    },
  ];
  strong.dynamicFollowUpAnswers = [
    {
      question: "Bu standardı ekipte nasıl sahiplendirirsin?",
      answer:
        "Metric ownership ve review checklist belirlerim. Ürün, eğitim ve kariyer ekiplerine hangi tanımın geçerli olduğunu dokümante eder, migration riskini ve geriye uyumluluğu release öncesi kontrol ederim.",
    },
  ];
  strong.githubProject = {
    repoUrl: "",
    note: "Report API, dashboard ve metric contract standardı içeren full-stack mimari çalışma.",
  };
  strong.motivation =
    "Senior full-stack rolde ürün ekiplerinin güvendiği metric/reporting mimarisi kurmak istiyorum.";
  strong.workStyleAnswers = {
    "ws-ambiguity": 4,
    "ws-debug": 4,
    "ws-review": 4,
    "ws-learning": 3,
    "ws-deadline": 3,
    "ws-alignment": 4,
  };

  const strongResult = evaluateCandidate(strong);
  const strongDebug = strongResult.debugJson as any;
  const strongTechnical = strongDebug.scoreBreakdown.technicalScenario.score;
  assert.ok(strongTechnical >= 78 && strongTechnical <= 88, `senior strong technical=${strongTechnical}`);
  assert.ok(strongDebug.overallFit >= 74 && strongDebug.overallFit <= 86, `senior strong overall=${strongDebug.overallFit}`);
  assert.ok(["B", "A"].includes(strongDebug.segment), `senior strong segment=${strongDebug.segment}`);
  assert.ok(strongDebug.scoreBreakdown.technicalScenario.breakdown.scenarioSpecificSignalMatch >= 9);
  assert.doesNotMatch(strongDebug.weakSignalsDetected.join(" "), /dictionary.*sunmaz|standardization.*sunmaz|validation.*önermez|funnel düşüş/i);
  assert.match(strongDebug.suppressedWeakSignals.join(" "), /dictionary|validation|funnel/i);
  assert.equal(strongDebug.weightedCalculation.githubEvidence.weight, 0);
  assert.notEqual(strongDebug.candidateSkillProfile.supportingSkillsScored, true);

  const report = generateNedaHumanReport(
    buildNedaHumanReportInput(
      { ...strong, evaluation: strongResult.evaluation } as any,
      strongDebug
    )
  );
  const questionText = [
    ...report.interviewQuestionSet!.primaryQuestions,
    ...report.interviewQuestionSet!.deepDiveQuestions,
    ...strongResult.evaluation.interviewQuestions.map((question) => ({ question })),
  ]
    .map((question) => question.question)
    .join(" ");
  assert.match(questionText, /metric dictionary|source of truth|report API|dashboard query|versioning|migration|review/i);
  assert.doesNotMatch(questionText, /funnel'ın 2\. adımı|unique user|user_id geçiş|duplicate user|segment overlap/i);

  const weak = applySeniorFullStackEdTechScenario(makeCandidate(
    seniorFullStackSkillProfile(["reporting_api_design", "api_contract"])
  ));
  weak.dynamicScenarioAnswers = [
    { label: "Problem analizi", value: "Dashboard query'ye bakarım. Backend API'de hata olabilir." },
    { label: "Debugging / inceleme yaklaşımı", value: "DB'yi kontrol ederim ve API response'a bakarım." },
    { label: "Önerilen çözüm", value: "Hata varsa dashboard sorgusunu düzeltirim." },
  ];
  weak.dynamicFollowUpAnswers = [];
  weak.githubProject = { repoUrl: "", note: "" };
  weak.motivation = "Senior full-stack raporlama tarafında çalışmak istiyorum.";
  weak.workStyleAnswers = strong.workStyleAnswers;
  const weakDebug = evaluateCandidate(weak).debugJson as any;
  assert.ok(
    weakDebug.scoreBreakdown.technicalScenario.score < 70,
    `senior weak technical=${weakDebug.scoreBreakdown.technicalScenario.score}`
  );
  assert.notEqual(weakDebug.segment, "A");
  assert.notEqual(weakDebug.segment, "B");
}

function assertMissingCandidateSkillProfileDoesNotCrash() {
  const debug = evaluate(undefined);
  assert.equal(debug.candidateSkillProfile.coreSkillMatchRatio, null);
  assert.equal(debug.candidateSkillProfile.coreSkillMatchScore, null);
  assert.equal(debug.candidateSkillProfile.testedSkillMatchRatio, null);
  assert.equal(debug.candidateSkillProfile.requiredSkillMatchScore, null);
  assert.equal(debug.candidateSkillProfile.scoreImpact, 0);
  assert.equal(debug.candidateSkillProfile.supportingSkillsScored, false);
}

function assertSkillSelectionUiDoesNotLeakScoringLanguage() {
  const fixedSkillsPage = fs.readFileSync("app/apply/skills/page.tsx", "utf8");
  const dynamicApplication = fs.readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  for (const source of [fixedSkillsPage, dynamicApplication]) {
    assert.doesNotMatch(source, /Bende var|Kilitli|Test ediliyor|Skill Atlas|Eşleşme oranı|mapsToTestedSkill|isScored|isRequired|isTested/i);
    assert.match(source, /Yetenek profiliniz/);
    assert.match(source, /Ana yetenekler/);
    assert.match(source, /Destekleyici yetenekler|Ek yetenekler/);
    assert.match(source, /Seçildi/);
  }
}

function assertWorkStyleQuestionsAreBalanced() {
  const joined = WORK_STYLE_QUESTIONS.map((question) =>
    [question.question, question.leftLabel, question.rightLabel].join(" ")
  ).join("\n");
  assert.equal(WORK_STYLE_QUESTIONS.length, 6);
  assert.doesNotMatch(joined, /Async UI|frontend state|component render/i);
  // Çalışma tarzı adımı "Seni tanıyalım" (about-you) sayfasında birleştirildi.
  const aboutYouPage = fs.readFileSync("app/apply/about-you/page.tsx", "utf8");
  const dynamicApplication = fs.readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  assert.match(aboutYouPage, /Doğru veya yanlış cevap yok/);
  assert.match(dynamicApplication, /Doğru veya yanlış cevap yok/);
}

function assertTechnicalAnswerFocusedModalUi() {
  const fixedPage = fs.readFileSync("app/apply/scenario/page.tsx", "utf8");
  const dynamicPage = fs.readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  const candidatePresentationModel = fs.readFileSync(
    "lib/candidate-package-presentation-model.ts",
    "utf8"
  );
  assert.match(fixedPage, /lg:sticky/);
  assert.match(fixedPage, /lg:max-h-\[calc\(100vh-6rem\)\]/);
  assert.match(fixedPage, /lg:hidden/);

  assert.match(dynamicPage, /FocusedQuestionModal/);
  assert.match(dynamicPage, /Bildirilen problem/);
  assert.doesNotMatch(dynamicPage, /raporlanan belirtiler/i);
  assert.doesNotMatch(dynamicPage, /scenarioBrief\.symptoms/);
  assert.match(dynamicPage, /Aday görevi/);
  assert.match(dynamicPage, /Bu bölümde cevaplayacağın konu/);
  assert.match(dynamicPage, /Cevabını yaz/);
  assert.match(dynamicPage, /Senden beklenen/);
  assert.doesNotMatch(dynamicPage, /Bu soruyla ilgili materyaller/);
  assert.doesNotMatch(dynamicPage, /Taslak olarak kaydet/);
  assert.match(dynamicPage, /data-testid="answer-close"/);
  assert.match(dynamicPage, /Sonraki adıma geç/);
  assert.match(dynamicPage, /Yanıtları gözden geçir/);
  assert.match(dynamicPage, /ScenarioProgressPanel/);
  assert.match(dynamicPage, /role="dialog"/);
  assert.match(
    candidatePresentationModel,
    /candidateReportedObservations\(scenarioPackage\.assessment\)/
  );
  assert.doesNotMatch(dynamicPage, /assessment\.publicFacts\.slice/);
  assert.doesNotMatch(dynamicPage, /ScenarioContextCards|Detaylı senaryoyu göster/);
}

function assertApplicationUxAndEvidenceLanguage() {
  const noAiCandidate = makeCandidate();
  noAiCandidate.technicalFollowUp = {
    ...noAiCandidate.technicalFollowUp,
    aiUsage: "Hayır, AI kullanmadım.",
  };
  noAiCandidate.dynamicFollowUpAnswers = [
    ...noAiCandidate.dynamicFollowUpAnswers,
    {
      question: "Bu cevabı hazırlarken AI kullandın mı?",
      answer: "Hayır, AI kullanmadım.",
    },
  ];
  const noAiDebug = evaluateCandidate(noAiCandidate).debugJson as any;
  assert.equal(noAiDebug.aiUsageDeclared, false);

  const projectNoteOnlyCandidate = makeCandidate();
  projectNoteOnlyCandidate.githubProject = {
    repoUrl: "",
    note: "SQL ile basit funnel analizi yaptım ve dashboard sonucunu ham event kaynağıyla karşılaştırdım.",
  };
  const noteOnlyDebug = evaluateCandidate(projectNoteOnlyCandidate).debugJson as any;
  const noteOnlyGithub = [
    ...noteOnlyDebug.scoreBreakdown.githubEvidence.hits,
    ...noteOnlyDebug.scoreBreakdown.githubEvidence.misses,
  ].join(" ");
  assert.match(
    noteOnlyGithub,
    /repo bağlantısı sunmadı ancak proje açıklaması paylaştı/i
  );
  assert.doesNotMatch(noteOnlyGithub, /geçerli GitHub/i);

  const noProjectEvidenceCandidate = makeCandidate();
  noProjectEvidenceCandidate.githubProject = { repoUrl: "", note: "" };
  const noEvidenceDebug = evaluateCandidate(noProjectEvidenceCandidate).debugJson as any;
  const noEvidenceGithub = [
    ...noEvidenceDebug.scoreBreakdown.githubEvidence.hits,
    ...noEvidenceDebug.scoreBreakdown.githubEvidence.misses,
  ].join(" ");
  assert.match(noEvidenceGithub, /GitHub\/proje kanıtı sunulmadı/i);

  const dynamicApplication = fs.readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  // GitHub adımı "Seni tanıyalım" (about-you) sayfasında birleştirildi; GitHub
  // URL doğrulama metni ve hata-sızıntısı kontrolleri artık orada.
  const aboutYouPage = fs.readFileSync("app/apply/about-you/page.tsx", "utf8");
  const fixedCompletePage = fs.readFileSync("app/apply/complete/page.tsx", "utf8");
  const dynamicRoute = fs.readFileSync(
    "app/api/scenario-package-applications/route.ts",
    "utf8"
  );
  const fixedRoute = fs.readFileSync("app/api/applications/route.ts", "utf8");
  for (const source of [dynamicApplication, aboutYouPage, dynamicRoute, fixedRoute]) {
    assert.match(
      source,
      /Lütfen geçerli bir GitHub repository URL’si girin veya bu alanı boş bırakın\./
    );
  }
  for (const source of [
    dynamicApplication,
    aboutYouPage,
    fixedCompletePage,
    dynamicRoute,
    fixedRoute,
  ]) {
    assert.doesNotMatch(source, /JSON\.stringify\(result\.details/);
    assert.doesNotMatch(source, /Dynamic application validation failed/);
    assert.doesNotMatch(source, /Application validation failed/);
    assert.doesNotMatch(source, /GitHub repository URL is required/);
  }
}

function applyDataAnalyticsScenario(candidate: ReturnType<typeof makeCandidate>) {
  candidate.id = "candidate-data-quality-gate";
  candidate.fullName = "Kalite Gate Aday";
  candidate.experienceLevel = "Junior";
  candidate.scenarioPackageId = "pkg-pulsemetric-data";
  candidate.jobAnalysisId = "job-pulsemetric-data";
  candidate.selectedSkills = [
    "SQL",
    "Event tracking",
    "Data validation",
    "Funnel analysis",
    "Metric definition",
  ];
  candidate.supportingSkills = ["Looker/Metabase", "Retention analysis"];
  candidate.scenarioPackage = {
    ...candidate.scenarioPackage,
    id: "pkg-pulsemetric-data",
    title: "Funnel Adımında Anlık Kullanıcı Düşüşünü Araştırma",
    scenarioType: "Junior data product analytics senaryosu",
    rubricProfile: "junior-data-product-analytics-v1",
    companyContext:
      "PulseMetric ürün ekiplerine dashboard, funnel ve event tracking metrikleri sunar.",
    problemContext:
      "Funnel'ın 2. adımında anlık kullanıcı düşüşü dashboard'da görünür; ham event kaynağıyla tutarlılık doğrulanmalıdır.",
    reportedProblems: [
      "Dashboard funnel metriği anlık düşüş gösteriyor",
      "Ham event tablosuyla metrik tutarlılığı doğrulanmalı",
    ],
    candidateTask:
      "Dashboard metriğini SQL, event adı, segment filtresi ve metrik tanımı üzerinden doğrula.",
    measuredSkillAreas: [
      "SQL",
      "Event tracking",
      "Metric definition",
      "Data validation",
      "Funnel analysis",
    ],
    testedSkills: candidate.selectedSkills,
    supportingSkills: candidate.supportingSkills,
    expectedStrongSignals: [
      "Aday, dashboard'daki aktif kullanıcı sayısını event tablosundaki user_id ve event_timestamp kayıtlarıyla karşılaştırır.",
      "Aday, SQL ile COUNT DISTINCT user_id farkını raporlar.",
      "Aday, funnel adımındaki düşüşü event parametresi veya tracking değişikliğiyle ilişkilendirir.",
    ],
    weakSignals: [
      "Aday, zaman aralığı, segment filtresi veya duplicate user ihtimalini kontrol etmez.",
      "Aday, metrik tanımını belirtmeden SQL sonucunu yeterli kanıt sayar.",
    ],
    followUpQuestions: [],
    jobAnalysis: {
      id: "job-pulsemetric-data",
      companyName: "PulseMetric",
      jobTitle: "Junior Product Data Analyst",
      roleFamily: "Data/Analytics",
      seniority: "Junior",
      sector: "SaaS",
      productType: "Product analytics dashboard",
    },
  };
  candidate.githubProject = { repoUrl: "", note: "" };
  return candidate;
}

function assertInsufficientTechnicalEvidenceGate() {
  const nonsenseCandidate = applyDataAnalyticsScenario(makeCandidate());
  nonsenseCandidate.dynamicScenarioAnswers = [
    { label: "Problem analizi", value: "asdasdasda" },
    { label: "Debugging / inceleme yaklaşımı", value: "asdasdasda" },
    { label: "Önerilen çözüm", value: "asdasdasda" },
  ];
  nonsenseCandidate.dynamicFollowUpAnswers = [
    { question: "Funnel düşüşünü hangi kanıtla doğrularsın?", answer: "asdasdasda" },
  ];
  nonsenseCandidate.technicalFollowUp = {
    ...nonsenseCandidate.technicalFollowUp,
    aiUsage: "Hayır, AI kullanmadım.",
  };
  nonsenseCandidate.motivation = "asdasdasda";

  const result = evaluateCandidate(nonsenseCandidate);
  const debug = result.debugJson as any;
  const expectedFallbackQuestions = [
    "Bu senaryoda yaşanan problemi kendi cümlelerinle açıklar mısın?",
    "Funnel'ın 2. adımında düşüş olup olmadığını hangi temel veriyle kontrol ederdin?",
    "Dashboard'daki metrik ile ham event verisi farklı çıkarsa neyi kontrol ederdin?",
    "Daha önce yaptığın bir SQL, dashboard veya veri analizi çalışmasından somut bir örnek gösterebilir misin?",
    "Bu başvuruda teknik cevabın kısa kaldı; görüşmede çözüm yaklaşımını adım adım anlatabilir misin?",
  ];
  assert.ok(
    debug.scoreBreakdown.technicalScenario.score >= 0 &&
      debug.scoreBreakdown.technicalScenario.score <= 10,
    `technical=${debug.scoreBreakdown.technicalScenario.score}`
  );
  assert.equal(debug.segment, "D");
  assert.equal(debug.evidenceConfidence, "LOW");
  assert.equal(debug.technicalScenarioInvalid, true);
  assert.equal(debug.technicalScenarioInvalidReason, "insufficient_or_nonsense_evidence");
  assert.ok(
    debug.scoreBreakdown.motivation.score >= 0 &&
      debug.scoreBreakdown.motivation.score <= 10,
    `motivation=${debug.scoreBreakdown.motivation.score}`
  );
  assert.deepEqual(debug.scoreBreakdown.motivation.hits, []);
  assert.match(
    debug.scoreBreakdown.motivation.misses.join(" "),
    // Mesaj metni "...değerlendirilebilir kanıt içermiyor/üretmiyor" olarak
    // yeniden yazıldı; semantik aynı, esnek eşleştiriyoruz (copy drift).
    /motivasyon cevab[ıi].{0,80}değerlendirilebilir kanıt (içermiyor|üretmiyor)/i
  );
  assert.deepEqual(debug.detectedSignals.strongSignals, []);
  assert.deepEqual(debug.expectedStrongSignalsMatched, []);
  assert.match(
    debug.detectedSignals.weakSignals.join(" "),
    /değerlendirilebilir kanıt içermiyor|boş, çok kısa veya anlamsız/i
  );
  assert.match(
    debug.detectedSignals.missingSignals.join(" "),
    /motivasyon cevab[ıi].{0,80}değerlendirilebilir kanıt (içermiyor|üretmiyor)/i
  );
  assert.deepEqual(
    debug.miniVerification.miniVerificationQuestions,
    expectedFallbackQuestions
  );
  assert.deepEqual(debug.dedupedVerificationQuestions, expectedFallbackQuestions);
  assert.doesNotMatch(
    `${debug.miniVerification.miniVerificationQuestions.join(" ")} ${debug.dedupedVerificationQuestions.join(" ")}`,
    /Metric definition, segment filtresi|Event tracking sisteminin test edilmesi/i
  );
  const insufficientAreaScores = debug.scoreBreakdown.skillAreaScores ?? result.evaluation.skillAreaScores;
  const insufficientAreaKeys = Object.keys(result.evaluation.skillAreaScores ?? {});
  for (const key of [
    "sql_querying",
    "event_tracking",
    "metric_definition",
    "data_validation",
    "funnel_retention",
    "dashboard_consistency",
    "segment_cohort",
    "communication",
  ]) {
    assert.ok(insufficientAreaKeys.includes(key), `${key} missing from ${insufficientAreaKeys.join(", ")}`);
    assert.match(
      String((insufficientAreaScores as any)[key]?.evidenceNote ?? ""),
      /Ölçülmedi|değerlendirilebilir kanıt içermiyor/i
    );
  }
  assert.equal(insufficientAreaKeys.includes("ui_component"), false);
  assert.equal(insufficientAreaKeys.includes("api_data_flow"), false);
  assert.equal(insufficientAreaKeys.includes("error_debugging"), false);
  assert.equal(insufficientAreaKeys.includes("testing"), false);

  const reportInput = buildNedaHumanReportInput(
    { ...nonsenseCandidate, evaluation: result.evaluation } as any,
    debug
  );
  const report = generateNedaHumanReport(reportInput);
  assert.equal(report.insufficientTechnicalEvidence, true);
  assert.deepEqual(report.positiveSignals, []);
  assert.match(report.humanSummary, /değerlendirilebilir kanıt içermiyor/i);
  assert.match(report.thinkingStyle, /güvenilir şekilde okunamıyor/i);
  assert.match(report.mainRisks.join(" "), /motivasyon cevab[ıi].{0,80}değerlendirilebilir kanıt (içermiyor|üretmiyor)/i);
  assert.equal(
    report.firstVerificationPoint,
    "Bu senaryoda yaşanan problemi kendi cümlelerinle açıklar mısın?"
  );
  const questions = [
    ...report.interviewQuestionSet!.primaryQuestions,
    ...report.interviewQuestionSet!.deepDiveQuestions,
  ];
  assert.equal(report.interviewQuestionSet!.primaryQuestions.length, 3);
  assert.ok(questions.length >= 5);
  assert.match(questions.map((question) => question.question).join(" "), /kendi cümlelerinle açıklar mısın|temel veriyle kontrol/i);
  assert.doesNotMatch(
    questions.map((question) => `${question.anchor} ${question.question}`).join(" "),
    /Cevabında|unique user kontrolüne temas|AI desteği kullandığını belirtmişsin/i
  );

  const reportComponent = fs.readFileSync(
    "components/company/report/candidate-report-redesign.tsx",
    "utf8"
  );
  assert.match(reportComponent, /function insufficientEvidenceInsightSteps/);
  assert.match(reportComponent, /Düşünme Biçimi[\s\S]*Ölçülemedi/);
  assert.match(reportComponent, /Teknik Derinlik[\s\S]*Değerlendirilemedi/);
  assert.match(reportComponent, /Kanıt Disiplini[\s\S]*Kanıt yok/);
  assert.match(reportComponent, /İletişim Stili[\s\S]*Yetersiz kanıt/);
  assert.match(reportComponent, /Potansiyel[\s\S]*Belirsiz/);
}

function assertWeakButMeaningfulAnswerIsEvaluable() {
  const candidate = applyDataAnalyticsScenario(makeCandidate());
  candidate.dynamicScenarioAnswers = [
    {
      label: "Problem analizi",
      value:
        "Dashboard’daki düşüşü SQL ile step_1 ve step_2 event sayılarıyla kontrol ederim.",
    },
    { label: "Debugging / inceleme yaklaşımı", value: "" },
    { label: "Önerilen çözüm", value: "" },
  ];
  candidate.dynamicFollowUpAnswers = [];
  candidate.motivation =
    "Product analytics alanında dashboard ve SQL ile temel doğrulama yapmayı öğrenmek istiyorum.";

  const result = evaluateCandidate(candidate);
  const debug = result.debugJson as any;
  const report = generateNedaHumanReport(
    buildNedaHumanReportInput(
      { ...candidate, evaluation: result.evaluation } as any,
      debug
    )
  );
  assert.equal(debug.technicalScenarioInvalid, false);
  assert.notEqual(report.insufficientTechnicalEvidence, true);
  assert.notEqual(debug.technicalScenarioInvalidReason, "insufficient_or_nonsense_evidence");
  assert.ok(
    debug.scoreBreakdown.technicalScenario.score > 10,
    `technical=${debug.scoreBreakdown.technicalScenario.score}`
  );
  assert.ok(
    debug.scoreBreakdown.motivation.score > 10,
    `motivation=${debug.scoreBreakdown.motivation.score}`
  );
  assert.doesNotMatch(
    debug.scoreBreakdown.motivation.misses.join(" "),
    /değerlendirilebilir kanıt içermiyor/i
  );
}

assertCandidateSkillOptions();
assertDataAnalyticsCandidateSkillOptions();
assertDataAnalyticsEvaluationIsRoleAwareAndStrict();
assertMertAnchorDataAnalyticsScoreGuardrail();
assertDataAnalyticsJuniorCandidateSeparation();
assertSeniorFullStackEdTechMetricReportingIsolation();
assertCandidateSkillMatch();
assertApplicationUxAndEvidenceLanguage();
assertInsufficientTechnicalEvidenceGate();
assertWeakButMeaningfulAnswerIsEvaluable();
assertMissingCandidateSkillProfileDoesNotCrash();
assertSkillSelectionUiDoesNotLeakScoringLanguage();
assertWorkStyleQuestionsAreBalanced();
assertTechnicalAnswerFocusedModalUi();

console.log("NEDA candidate application experience tests passed.");
