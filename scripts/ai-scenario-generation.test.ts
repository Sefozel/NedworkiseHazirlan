import assert from "node:assert/strict";
import { getAiScenarioGenerationConfig } from "../lib/ai-scenario-generation/env";
import {
  buildAiScenarioInputSnapshot,
  generateAiScenarioDrafts,
} from "../lib/ai-scenario-generation/generator";
import {
  normalizeAiScenarioOutputSignals,
  normalizeAiScenarioSuggestions,
  normalizeScenarioSignalText,
} from "../lib/ai-scenario-generation/normalizer";
import { requestAiScenarioGeneration } from "../lib/ai-scenario-generation/openai-client";
import type { AiScenarioOutput } from "../lib/ai-scenario-generation/types";
import { validateAiScenarioOutput } from "../lib/ai-scenario-generation/validator";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";
import {
  buildEvaluationPlanInput,
  type EvaluationPlanSourceInput,
} from "../lib/evaluation-framework/input";
import {
  approveEvaluationPlanDraft,
  buildManualEvaluationPlanDraft,
} from "../lib/evaluation-framework/plan";
import {
  generateScenarioSuggestions,
  type ScenarioSuggestionDraft,
} from "../lib/scenario-engine";

function makeAnalysis(
  overrides: Partial<SavedJobAnalysis> = {}
): SavedJobAnalysis {
  return {
    id: "ai-scenario-job",
    companyProfileId: "company-fixture",
    companyName: "NovaRetail",
    sector: "E-commerce",
    productType: "Retail tech platform",
    targetUsers: "operasyon ve müşteri destek ekipleri",
    companyDescription:
      "Sipariş, ödeme ve stok servisleri olan bir retail teknoloji ürünü.",
    realBusinessProblems:
      "Ödeme başarılı göründüğü halde order ve inventory state bazı siparişlerde güncellenmiyor.",
    jobTitle: "Mid Backend Developer",
    roleFamily: "Backend",
    seniority: "Mid",
    jobPostText: "Backend servislerinde API, PostgreSQL ve event akışları.",
    firstMonthResponsibilities:
      "Order/payment/inventory servislerinde hata analizi ve kalıcı çözüm üretmek.",
    successDefinition:
      "Retry, idempotency, veri tutarlılığı ve production debugging yaklaşımını göstermek.",
    techStack: ["Node.js", "PostgreSQL", "Redis"],
    mustHaveSkills: ["REST API", "PostgreSQL", "Debugging", "Data consistency"],
    niceToHaveSkills: ["Queue", "Observability"],
    criticalSkillAreas: ["API ve veri akışı", "Hata yönetimi / debugging"],
    evaluationPriorities: ["Debugging", "Data consistency", "Production risk"],
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit: "40 dk",
    scenarioPreference: "Debugging senaryosu",
    wantsCustomScenario: false,
    publicationStatus: "DRAFT",
    draftStep: 0,
    analysisOutput: {
      companyContextSummary:
        "NovaRetail, order/payment/inventory akışlarında veri tutarlılığına odaklanıyor.",
      roleFamily: "Backend",
      seniority: "Mid",
      criticalSkillAtlasAreas: ["API ve veri akışı", "Hata yönetimi / debugging"],
      recommendedDuration: "40 dakika",
      businessProblems: ["Payment success sonrası order/inventory state tutarsızlığı"],
      testedSkillRecommendations: ["REST API", "PostgreSQL", "Debugging"],
      supportingSkillRecommendations: ["Queue", "Observability"],
      recommendedScenarioType: "Backend debugging",
      scenarioBriefText:
        "Payment success sonrası order ve inventory state tutarsızlığını analiz ettir.",
      customScenarioIncluded: false,
    },
    scenarioBrief: {
      companyName: "NovaRetail",
      sector: "E-commerce",
      productType: "Retail tech platform",
      targetUsers: "operasyon ve müşteri destek ekipleri",
      roleFamily: "Backend",
      seniority: "Mid",
      jobTitle: "Mid Backend Developer",
      candidateTimeLimit: "40 dk",
      scenarioPreference: "Debugging senaryosu",
      recommendedScenarioType: "Backend debugging",
      measuredSkillAreas: ["API ve veri akışı", "Hata yönetimi / debugging"],
      testedSkills: ["REST API", "PostgreSQL", "Debugging"],
      supportingSkills: ["Queue", "Observability"],
      scenarioContext:
        "Payment success sonrası order ve inventory state bazı kullanıcılarda güncellenmiyor.",
      problemContext: [
        "Payment success sonrası order state pending kalıyor.",
        "Inventory movement kaydı bazı siparişlerde oluşmuyor.",
      ],
      expectedSignals: [
        "orderId/transactionId kanıt sırası",
        "idempotency/reconciliation kontrolü",
      ],
      followUpDirections: [
        "Duplicate callback kontrolünü açtır.",
        "Doğru kaynak kararını sor.",
      ],
      successDefinition:
        "Kök nedeni analiz eder, kanıt sırasını kurar ve kalıcı çözüm önerir.",
    },
    approvedEvaluationPlan: approvedPlan(),
    aiScenarioGenerationCount: 0,
    aiScenarioLastStatus: undefined,
    aiScenarioLastProvider: undefined,
    aiScenarioLastModel: undefined,
    aiScenarioLastGeneratedAt: undefined,
    aiScenarioFallbackMessage: undefined,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    ...overrides,
  };
}

function approvedPlan() {
  const source: EvaluationPlanSourceInput = {
    approvedJobAnalysisId: "ai-scenario-job",
    jobTitle: "Mid Backend Developer",
    roleFamily: "Backend",
    specialization: "Backend API",
    seniority: "Mid",
    sector: "E-commerce",
    productType: "Retail tech platform",
    targetUsers: ["operasyon ekipleri", "müşteri destek ekipleri"],
    realJobProblem:
      "Ödeme başarılı göründüğü halde order ve inventory state bazı siparişlerde güncellenmiyor.",
    responsibilities: [
      "Order/payment/inventory servislerinde hata analizi ve kalıcı çözüm üretmek.",
    ],
    coreSkills: ["REST API", "PostgreSQL", "Debugging", "Data consistency"],
    supportingSkills: ["Queue", "Observability"],
    preferredSkills: [],
    evaluationIntent: "balanced_evidence",
    model: "gpt-4.1",
  };
  const input = buildEvaluationPlanInput(source);
  const draft = buildManualEvaluationPlanDraft({
    input,
    model: "gpt-4.1",
    planRunId: "manual-ai-scenario-test",
  });
  return approveEvaluationPlanDraft({
    draft,
    approvedJobAnalysisId: "ai-scenario-job",
    approvedBy: "test",
  });
}

function makeAiOutput(): AiScenarioOutput {
  return {
    companyContextSummary:
      "NovaRetail order, payment ve inventory servisleriyle e-commerce operasyonu yürütüyor.",
    roleContextSummary:
      "Mid Backend Developer rolü API davranışı, veri modeli ve debugging kanıt sırasını ölçer.",
    highlightedBusinessProblems: [
      "Payment success sonrası order state pending kalıyor.",
      "Inventory movement kaydı bazı siparişlerde oluşmuyor.",
    ],
    testedSkillRecommendations: ["REST API", "PostgreSQL", "Debugging"],
    supportingSkillRecommendations: ["Queue", "Observability"],
    scenarioEngineBrief:
      "Order/payment/inventory state tutarsızlığını orderId ve transactionId üzerinden analiz ettir.",
    guardrailWarnings: [],
    scenarioOptions: [
      option("fast", "Ödeme başarılı ama sipariş beklemede: ilk kanıt kontrolü", 9),
      option(
        "balanced",
        "Payment success sonrası inventory update gecikiyor: state tutarsızlığı analizi",
        14
      ),
      option(
        "differentiating",
        "Duplicate payment callback stokun iki kez düşmesine neden oluyor",
        18
      ),
    ],
  };
}

function makeDataAnalyticsAiOutput(): AiScenarioOutput {
  const strongSignals = [
    "Aday, aktif kullanıcı metriğinin hangi event ve zaman aralığıyla hesaplandığını açıklar.",
    "Aday, dashboard sayısı ile event tablosu arasındaki farkı SQL kontrolüyle doğrular.",
    "Aday, segment filtresi veya duplicate user sayımının metriği nasıl bozabileceğini belirtir.",
    "Aday, funnel adımındaki düşüşü event parametresi veya tracking değişikliğiyle ilişkilendirir.",
  ];
  const weakSignals = [
    "Aday, sadece dashboard ekranındaki sayıya bakıp event kaynağını doğrulamaz.",
    "Aday, metrik tanımını belirtmeden SQL sonucunu yeterli kanıt sayar.",
    "Aday, zaman aralığı, segment filtresi veya duplicate user ihtimalini kontrol etmez.",
    "Aday, funnel düşüşünü kullanıcı davranışı ile tracking hatası arasında ayırmaz.",
  ];

  return {
    companyContextSummary:
      "PulseMetric product analytics dashboard metrikleri ve event tracking doğruluğuna odaklanıyor.",
    roleContextSummary:
      "Junior Data Analyst rolü SQL, metric definition ve dashboard validation sinyallerini ölçer.",
    highlightedBusinessProblems: [
      "Dashboard aktif kullanıcı metriği event tablosuyla uyuşmuyor.",
      "Funnel adımında beklenmeyen düşüş segment filtresiyle değişiyor.",
    ],
    testedSkillRecommendations: ["SQL", "Event tracking", "Metric definition"],
    supportingSkillRecommendations: ["Funnel analysis", "Looker/Metabase"],
    scenarioEngineBrief:
      "Dashboard metric validation, event table checks and product analytics reasoning.",
    guardrailWarnings: [],
    scenarioOptions: [
      dataOption("fast", "Dashboard metriği ilk doğrulama kontrolü", 9, strongSignals, weakSignals),
      dataOption(
        "balanced",
        "Aktif kullanıcı metriği ve event tracking tutarsızlığı analizi",
        14,
        strongSignals,
        weakSignals
      ),
      dataOption(
        "differentiating",
        "Funnel düşüşü, segment çakışması ve veri kalite kontrolü",
        18,
        strongSignals,
        weakSignals
      ),
    ],
  };
}

function makeDbaAiOutput(): AiScenarioOutput {
  return {
    companyContextSummary:
      "Sigortam.net online sigorta pazaryeri bağlamında PostgreSQL operasyon sürekliliğine odaklanıyor.",
    roleContextSummary:
      "Junior Database Administrator rolü monitoring, replication, backup ve eskalasyon kanıt sırasını ölçer.",
    highlightedBusinessProblems: [
      "PostgreSQL transaction lock alarmı sonrası ilk kontrol ihtiyacı.",
      "Patroni/HA ortamında replication lag davranışı.",
      "Backup doğrulama sonrası restore riskinin ayrılması.",
    ],
    testedSkillRecommendations: [
      "PostgreSQL monitoring",
      "Backup/recovery",
      "Replication / HA",
    ],
    supportingSkillRecommendations: [
      "Patroni",
      "Prometheus",
      "Grafana",
      "PgBouncer",
    ],
    scenarioEngineBrief:
      "Junior DBA için operasyonel incident incelemesi ve doğru eskalasyon davranışı ölçülmeli.",
    guardrailWarnings: [],
    scenarioOptions: [
      dbaOption(
        "fast",
        "Monitoring alarmı: transaction lock alarmı sonrası ilk kontrol",
        "Grafana üzerinde PostgreSQL transaction lock alarmı oluşuyor. Adaydan blocking query, lock süresi, etkilenen transaction ve SQL evidence üzerinden ilk kontrol sırasını açıklaması bekleniyor.",
        "Transaction lock alarmında hangi SQL view, log ve metric kanıtlarına bakacağını, riski nasıl ayıracağını ve ne zaman eskalasyon yapacağını yaz.",
        10
      ),
      dbaOption(
        "balanced",
        "HA ortamında replication lag problemi analizi",
        "Patroni cluster üzerinde replica lag yükseliyor ve HA davranışı izleniyor. Adaydan replication status, Patroni state, WAL lag ve log/metric evidence kontrolü bekleniyor.",
        "Replication lag durumunda hangi Patroni/PostgreSQL göstergelerine bakacağını, kullanıcı etkisini nasıl ayıracağını ve eskalasyon kararını nasıl vereceğini açıklayın.",
        15
      ),
      dbaOption(
        "differentiating",
        "Backup/Recovery senaryosu: tutarsız backup alarmı sonrası doğrulama",
        "Backup job success görünmesine rağmen restore validation tutarsızlığı uyarısı geliyor. Adaydan backup/recovery, restore validation, data integrity ve recovery risk kanıtlarını ayırması bekleniyor.",
        "Backup doğrulamasında hangi restore validation ve SQL evidence kontrollerini yapacağını, recovery riskini nasıl sınıflandıracağını yaz.",
        18
      ),
    ],
  };
}

function dataOption(
  level: "fast" | "balanced" | "differentiating",
  title: string,
  minutes: number,
  strongSignals: string[],
  weakSignals: string[]
): AiScenarioOutput["scenarioOptions"][number] {
  return {
    level,
    difficulty: level,
    title,
    whyRecommended:
      "Data/Analytics rolünde dashboard metric validation ve event tracking kanıtlarını ölçer.",
    estimatedMinutes: minutes,
    scenarioType: "Junior data product analytics senaryosu",
    reportedProblem:
      "Product dashboard üzerinde aktif kullanıcı metriği bazı günlerde beklenenden düşük görünüyor. Event tablosundaki login ve session_start kayıtları ile dashboard filtresi aynı sonucu vermiyor.",
    candidateTask:
      "Aktif kullanıcı metriğinin hangi event, zaman aralığı, segment filtresi ve SQL sorgusuyla hesaplandığını açıklayın. Dashboard sayısı ile event tablosu çelişirse farkı nasıl doğrulayacağınızı ve funnel etkisini nasıl yorumlayacağınızı yazın.",
    answerSections: ["Metrik tanımı", "SQL kontrolü", "Ürün etkisi"],
    testedSkills: ["SQL", "Event tracking", "Metric definition"],
    supportingSkills: ["Funnel analysis", "Looker/Metabase"],
    measuredSkillAreas: [
      "Veri tabanı / veri modelleme",
      "Test ve kalite farkındalığı",
      "Teknik iletişim ve karar açıklama",
    ],
    expectedStrongSignals: strongSignals,
    expectedWeakSignals: weakSignals,
    followUpSeeds: [
      "Dashboard sayısı ile SQL sonucu çelişirse hangi event parametresini kontrol edersin?",
    ],
    evidenceExpectations: ["SQL query", "event table", "dashboard filter"],
    scenarioEngineBrief:
      "Metric definition, SQL validation, event tracking and funnel interpretation.",
  };
}

function dbaOption(
  level: "fast" | "balanced" | "differentiating",
  title: string,
  reportedProblem: string,
  candidateTask: string,
  minutes: number
): AiScenarioOutput["scenarioOptions"][number] {
  return {
    level,
    difficulty: level,
    title,
    whyRecommended:
      "DBA rolünde log, metric, SQL evidence ve eskalasyon disiplinini role uygun şekilde ölçer.",
    estimatedMinutes: minutes,
    scenarioType: "Operasyonel incident incelemesi",
    reportedProblem,
    candidateTask,
    answerSections: ["İlk kontrol", "Kanıt sırası", "Risk ve eskalasyon"],
    testedSkills: ["PostgreSQL operations", "Monitoring", "Incident triage"],
    supportingSkills: ["Patroni", "Prometheus", "Grafana", "PgBouncer"],
    measuredSkillAreas: [
      "PostgreSQL operasyonları",
      "Monitoring ve alarm inceleme",
      "Teknik kanıt sırası",
    ],
    expectedStrongSignals: [
      "Aday, ilgili PostgreSQL log/metric ve SQL evidence kaynaklarını doğru sırayla kontrol eder.",
      "Aday, kullanıcı etkisi ile operasyonel riski somut kanıtla ayırır.",
      "Aday, junior seviyede ilk inceleme ve doğru eskalasyon sınırını açıklar.",
    ],
    expectedWeakSignals: [
      "Aday, sadece alarmı kapatmayı veya yeniden denemeyi önerir.",
      "Aday, hangi log/metric veya SQL kanıtına bakacağını belirtmez.",
      "Aday, eskalasyon eşiğini teknik riskle ilişkilendirmez.",
    ],
    followUpSeeds: [
      "Bu alarmda ilk üç kontrolün ne olur?",
      "Hangi durumda DBA senior veya platform ekibine eskale edersin?",
    ],
    evidenceExpectations: ["log/metric evidence", "SQL evidence", "escalation"],
    scenarioEngineBrief:
      "Junior DBA operasyonel incident incelemesi; production müdahalesi değil ilk kontrol ve eskalasyon.",
  };
}

function option(
  level: "fast" | "balanced" | "differentiating",
  title: string,
  minutes: number
): AiScenarioOutput["scenarioOptions"][number] {
  return {
    level,
    difficulty: level,
    title,
    whyRecommended:
      "Firma bağlamındaki order, payment ve inventory veri tutarlılığı problemini role uygun şekilde ölçer.",
    estimatedMinutes: minutes,
    scenarioType: "Backend debugging",
    reportedProblem:
      "Bir müşteri ödeme işlemini başarıyla tamamlıyor. Payment servisinde transaction status success görünüyor. Ancak order servisinde sipariş bazı kullanıcılarda pending kalıyor ve inventory servisinde stok hareketi oluşmamış görünüyor.",
    candidateTask:
      "OrderId ve transactionId üzerinden payment transaction, order state, inventory movement, retry ve event processing kayıtlarını hangi sırayla inceleyeceğini açıkla. Kök nedeni nasıl ayıracağını, geçici düzeltmeyi ve kalıcı idempotency/reconciliation kontrolünü hangi teknik kanıtlarla doğrulayacağını yaz.",
    answerSections: [
      "Problem analizi",
      "Debugging / inceleme yaklaşımı",
      "Önerilen çözüm",
    ],
    testedSkills: ["REST API", "PostgreSQL", "Debugging"],
    supportingSkills: ["Queue", "Observability"],
    measuredSkillAreas: ["API ve veri akışı", "Hata yönetimi / debugging"],
    expectedStrongSignals: [
      "Payment transaction, order state ve inventory movement kayıtlarını aynı orderId/transactionId üzerinden karşılaştırır.",
      "Duplicate callback veya retry için idempotency key ve processed event kontrolü önerir.",
      "Log/API/DB kanıt sırasını kurar ve monitoring/alert ile production riskini izler.",
    ],
    expectedWeakSignals: [
      "Sadece loglara bakacağını söyler ama hangi API/DB kaydını kontrol edeceğini belirtmez.",
      "Payment success kaydını tek başına yeterli kabul eder ve inventory/order state tutarsızlığını sorgulamaz.",
      "Retry, duplicate callback veya reconciliation riskini teknik kanıtla açıklamaz.",
    ],
    followUpSeeds: [
      "Duplicate callback geldiğinde aynı event'in ikinci kez işlenmediğini hangi kayıtla ayırt edersin?",
      "Order, payment ve inventory kayıtları çelişirse hangi veriyi esas alırsın?",
    ],
    evidenceExpectations: [
      "orderId/transactionId kanıt sırası",
      "idempotency/reconciliation kontrolü",
    ],
    scenarioEngineBrief:
      "E-commerce backend debugging, state consistency ve idempotency sinyallerini ölç.",
  };
}

function deterministicDrafts(): ScenarioSuggestionDraft[] {
  return normalizeAiScenarioSuggestions(makeAiOutput(), makeAnalysis());
}

function assertValidOutputNormalizesToThreeSuggestions() {
  const analysis = makeAnalysis();
  const input = buildAiScenarioInputSnapshot(analysis);
  const validation = validateAiScenarioOutput(makeAiOutput(), input);

  assert.equal(validation.ok, true, validation.errors.join("\n"));
  assert.equal(validation.errors.length, 0);

  const suggestions = normalizeAiScenarioSuggestions(validation.output!, analysis);
  assert.equal(suggestions.length, 3);
  assert.deepEqual(
    suggestions.map((item) => item.variant),
    ["FAST", "BALANCED", "DIFFERENTIATING"]
  );
  assert.ok(suggestions.every((item) => item.scenarioMode === "STANDARD_SCENARIO"));
  assert.ok(suggestions.every((item) => item.title.length > 10));
}

function assertValidationFailureRejectsDomainLeakage() {
  const analysis = makeAnalysis();
  const input = buildAiScenarioInputSnapshot(analysis);
  const output = makeAiOutput();
  output.scenarioOptions[0] = {
    ...output.scenarioOptions[0],
    title: "CRM abonelik paketi değişikliği",
    reportedProblem:
      "CRM abonelik paketi yanlış güncellendiği için kullanıcı farklı subscription state görüyor.",
  };

  const validation = validateAiScenarioOutput(output, input);
  assert.equal(validation.ok, false);
  assert.ok(
    validation.errors.some((error) =>
      error.toLocaleLowerCase("tr-TR").includes("domain")
    )
  );
}

function assertDataAnalyticsObservableSignalsPass() {
  const analysis = makeAnalysis({
    companyName: "PulseMetric",
    sector: "SaaS",
    productType: "Product analytics dashboard",
    targetUsers: "growth ve product ekipleri",
    roleFamily: "Data/Analytics",
    seniority: "Junior",
    jobTitle: "Junior Data Analyst",
    scenarioPreference: "Ürün/veri akışı senaryosu",
    mustHaveSkills: ["SQL", "Event tracking", "Metric definition"],
  });
  const input = buildAiScenarioInputSnapshot(analysis);
  const output = makeDataAnalyticsAiOutput();

  const validation = validateAiScenarioOutput(output, input);

  assert.equal(validation.ok, true, validation.errors.join("\n"));
  assert.equal(validation.errors.length, 0);
}

function assertWeakSignalsWithLessThanTwoItemsFail() {
  const analysis = makeAnalysis();
  const input = buildAiScenarioInputSnapshot(analysis);
  const output = makeAiOutput();
  output.scenarioOptions[0] = {
    ...output.scenarioOptions[0],
    expectedWeakSignals: ["Aday, sadece dashboard ekranındaki sayıya bakar."],
  };

  const validation = validateAiScenarioOutput(output, input);

  assert.equal(validation.ok, false);
  assert.ok(
    validation.errors.some((error) =>
      error.includes("expectedWeakSignals must include at least 2 items")
    )
  );
}

function assertDataAnalyticsGenericSignalsNormalizeBeforeValidation() {
  const analysis = makeAnalysis({
    companyName: "PulseMetric",
    sector: "SaaS",
    productType: "Product analytics dashboard",
    targetUsers: "growth ve product ekipleri",
    roleFamily: "Data/Analytics",
    seniority: "Junior",
    jobTitle: "Junior Data Analyst",
    scenarioPreference: "Ürün/veri akışı senaryosu",
    mustHaveSkills: ["SQL", "Event tracking", "Metric definition"],
  });
  const input = buildAiScenarioInputSnapshot(analysis);
  const output = makeDataAnalyticsAiOutput();
  for (const option of output.scenarioOptions) {
    option.expectedStrongSignals = [
      "Aday, metrikleri yorumlar.",
      "Aday, veriyi inceler.",
      "Aday, mantıklı düşünür.",
    ];
    option.expectedWeakSignals = [
      "Aday, zayıf analiz yapar.",
      "Aday, eksik kalır.",
      "Aday, teknik iletişimi iyidir.",
    ];
  }

  const normalized = normalizeAiScenarioOutputSignals(output, input);
  const validation = validateAiScenarioOutput(normalized.output, input);
  const normalizedText = JSON.stringify(normalized.output);

  assert.equal(validation.ok, true, validation.errors.join("\n"));
  assert.ok(normalized.warnings.length >= 6);
  assert.match(normalizedText, /SQL|event|dashboard|metric|metri|funnel/i);
  assert.ok(
    normalized.warnings.some((warning) =>
      warning.includes("expectedStrongSignals were enriched by normalizer")
    )
  );
}

function assertThreeObservableSignalsWarnButPass() {
  const analysis = makeAnalysis();
  const input = buildAiScenarioInputSnapshot(analysis);
  const validation = validateAiScenarioOutput(makeAiOutput(), input);

  assert.equal(validation.ok, true, validation.errors.join("\n"));
  assert.ok(
    validation.warnings.some((warning) =>
      warning.includes("expectedWeakSignals includes 3 items")
    )
  );
}

function assertGenericSignalsFail() {
  const analysis = makeAnalysis();
  const input = buildAiScenarioInputSnapshot(analysis);
  const output = makeAiOutput();
  output.scenarioOptions[0] = {
    ...output.scenarioOptions[0],
    expectedStrongSignals: [
      "Aday, iyi analiz eder.",
      "Aday, mantıklı düşünür.",
      "Aday, detaylı açıklar.",
      "Aday, güçlü cevap verir.",
    ],
  };

  const validation = validateAiScenarioOutput(output, input);

  assert.equal(validation.ok, false);
  assert.ok(
    validation.errors.some((error) =>
      error.includes("expectedStrongSignals are too generic")
    )
  );
}

function assertSignalNormalizerImprovesSimpleDataPhrases() {
  assert.equal(
    normalizeScenarioSignalText("metrik tanımını açıklar"),
    "Aday, metriğin hangi event, zaman aralığı ve segment filtresiyle hesaplandığını açıklar."
  );
  assert.equal(
    normalizeScenarioSignalText("eventleri kontrol eder"),
    "Aday, dashboard metriğini etkileyen event adlarını ve event parametrelerini kontrol eder."
  );
}

async function assertMissingApiKeyDoesNotGenerateDrafts() {
  const result = await generateAiScenarioDrafts({
    analysis: makeAnalysis(),
    deterministicDrafts: deterministicDrafts(),
    env: {
      OPENAI_API_KEY: "",
      AI_SCENARIO_MODEL: "gpt-4.1",
      AI_SCENARIO_PROVIDER: "openai",
    },
  });

  assert.equal(result.status, "skipped_missing_api_key");
  assert.equal(result.model, "gpt-4.1");
  assert.equal(result.drafts, undefined);
  assert.match(result.errorMessage ?? "", /AI_SCENARIO_API_KEY|OPENAI_API_KEY/);
}

function assertScenarioApiKeyFallbackOrder() {
  const openAiFallback = getAiScenarioGenerationConfig({
    AI_SCENARIO_API_KEY: "",
    OPENAI_API_KEY: " openai-key ",
    AI_SCENARIO_PROVIDER: "openai",
  });
  assert.equal(openAiFallback.provider, "openai");
  assert.equal(openAiFallback.apiKey, "openai-key");

  const scenarioOverride = getAiScenarioGenerationConfig({
    AI_SCENARIO_API_KEY: " scenario-key ",
    OPENAI_API_KEY: "openai-key",
    AI_SCENARIO_PROVIDER: "openai",
  });
  assert.equal(scenarioOverride.apiKey, "scenario-key");

  const missingScenarioOverride = getAiScenarioGenerationConfig({
    OPENAI_API_KEY: "openai-key",
    AI_SCENARIO_PROVIDER: "openai",
  });
  assert.equal(missingScenarioOverride.apiKey, "openai-key");

  const placeholderFallsBack = getAiScenarioGenerationConfig({
    AI_SCENARIO_API_KEY: "${OPENAI_API_KEY}",
    OPENAI_API_KEY: "real-openai-key",
    AI_SCENARIO_PROVIDER: "openai",
  });
  assert.equal(placeholderFallsBack.apiKey, "real-openai-key");

  for (const invalidValue of [
    "undefined",
    "null",
    "<hidden>",
    "OPENAI_API_KEY",
    "your-key-here",
  ]) {
    const config = getAiScenarioGenerationConfig({
      AI_SCENARIO_API_KEY: invalidValue,
      OPENAI_API_KEY: "fallback-openai-key",
      AI_SCENARIO_PROVIDER: "openai",
    });
    assert.equal(config.apiKey, "fallback-openai-key");
  }

  const whitespaceRejected = getAiScenarioGenerationConfig({
    AI_SCENARIO_API_KEY: "   ",
    OPENAI_API_KEY: "  ",
    AI_SCENARIO_PROVIDER: "openai",
  });
  assert.equal(whitespaceRejected.apiKey, undefined);

  const missing = getAiScenarioGenerationConfig({
    AI_SCENARIO_PROVIDER: "openai",
  });
  assert.equal(missing.apiKey, undefined);
}

function assertModelConfigUsesGpt41() {
  const config = getAiScenarioGenerationConfig({
    OPENAI_API_KEY: "test-key",
    AI_SCENARIO_MODEL: "gpt-4.1",
  });
  const miniConfig = getAiScenarioGenerationConfig({
    OPENAI_API_KEY: "test-key",
    AI_SCENARIO_MODEL: "gpt-4.1-mini",
  });

  assert.equal(config.model, "gpt-4.1");
  assert.equal(miniConfig.model, "gpt-4.1");
  assert.equal(config.maxGenerationsPerAnalysis, 3);
  assert.equal(config.timeoutMs, 60000);
}

function assertRequestTimeoutConfig() {
  const configured = getAiScenarioGenerationConfig({
    OPENAI_API_KEY: "test-key",
    AI_SCENARIO_REQUEST_TIMEOUT_MS: "45000",
  });
  const legacy = getAiScenarioGenerationConfig({
    OPENAI_API_KEY: "test-key",
    AI_SCENARIO_TIMEOUT_MS: "30000",
  });
  const invalid = getAiScenarioGenerationConfig({
    OPENAI_API_KEY: "test-key",
    AI_SCENARIO_REQUEST_TIMEOUT_MS: "not-a-number",
  });

  assert.equal(configured.timeoutMs, 45000);
  assert.equal(legacy.timeoutMs, 30000);
  assert.equal(invalid.timeoutMs, 60000);
}

async function assertOpenAiOutputTextParsesValidJson() {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        output_text: `\`\`\`json\n${JSON.stringify(makeAiOutput())}\n\`\`\``,
        usage: {
          input_tokens: 11,
          output_tokens: 22,
          total_tokens: 33,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )) as typeof fetch;

  try {
    const result = await requestAiScenarioGeneration(
      buildAiScenarioInputSnapshot(makeAnalysis()),
      getAiScenarioGenerationConfig({
        OPENAI_API_KEY: "sk-test-secret",
        AI_SCENARIO_MODEL: "gpt-4.1",
      })
    );

    assert.equal(result.ok, true);
    assert.equal(result.output && typeof result.output === "object", true);
    assert.equal(result.tokenUsage?.total_tokens, 33);
    assert.doesNotMatch(JSON.stringify(result), /sk-test-secret|Authorization|Bearer/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function assertOpenAiHttpErrorStoresSafeDebug() {
  const originalFetch = globalThis.fetch;
  const restoreConsole = silenceConsoleError();
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        error: {
          message: "Unknown parameter: response_format",
          type: "invalid_request_error",
          param: "response_format",
          code: "unknown_parameter",
        },
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    )) as typeof fetch;

  try {
    const result = await requestAiScenarioGeneration(
      buildAiScenarioInputSnapshot(makeAnalysis()),
      getAiScenarioGenerationConfig({
        OPENAI_API_KEY: "sk-test-secret",
        AI_SCENARIO_MODEL: "gpt-4.1",
      })
    );

    assert.equal(result.ok, false);
    assert.match(result.errorMessage, /400 invalid_request_error/i);
    assert.match(result.errorMessage, /Unknown parameter: response_format/i);
    assert.equal(result.debugError?.stage, "openai_request");
    assert.equal(result.debugError?.status, 400);
    assert.equal(result.debugError?.code, "unknown_parameter");
    assert.doesNotMatch(JSON.stringify(result), /sk-test-secret|Authorization|Bearer/i);
  } finally {
    globalThis.fetch = originalFetch;
    restoreConsole();
  }
}

async function assertOpenAiThrownErrorStoresSafeDebug() {
  const originalFetch = globalThis.fetch;
  const restoreConsole = silenceConsoleError();
  globalThis.fetch = (async () => {
    const error = new Error("connect ECONNRESET for sk-test-secret");
    Object.assign(error, { code: "ECONNRESET" });
    throw error;
  }) as typeof fetch;

  try {
    const result = await requestAiScenarioGeneration(
      buildAiScenarioInputSnapshot(makeAnalysis()),
      getAiScenarioGenerationConfig({
        OPENAI_API_KEY: "sk-test-secret",
        AI_SCENARIO_MODEL: "gpt-4.1",
        AI_SCENARIO_REQUEST_TIMEOUT_MS: "60000",
      })
    );

    assert.equal(result.ok, false);
    assert.equal(result.debugError?.stage, "openai_request");
    assert.equal(result.debugError?.code, "ECONNRESET");
    assert.equal(result.debugError?.timeoutMs, 60000);
    assert.match(result.errorMessage, /OpenAI request failed/i);
    assert.doesNotMatch(JSON.stringify(result), /sk-test-secret|Authorization|Bearer/i);
  } finally {
    globalThis.fetch = originalFetch;
    restoreConsole();
  }
}

function assertDataAnalyticsFallbackIsDataNative() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      companyName: "PulseMetric",
      sector: "SaaS",
      productType: "Product analytics dashboard",
      targetUsers: "growth ve product ekipleri",
      roleFamily: "Data/Analytics",
      seniority: "Junior",
      jobTitle: "Junior Data Analyst",
      scenarioPreference: "Ürün/veri akışı senaryosu",
      mustHaveSkills: ["SQL", "Event tracking", "Metric definition"],
      niceToHaveSkills: ["Funnel analysis", "Looker/Metabase"],
      criticalSkillAreas: [
        "Veri tabanı / veri modelleme",
        "Test ve kalite farkındalığı",
      ],
      analysisOutput: {
        companyContextSummary:
          "PulseMetric ürün metrikleri ve dashboard doğruluğuna odaklanıyor.",
        roleFamily: "Data/Analytics",
        seniority: "Junior",
        criticalSkillAtlasAreas: [
          "Veri tabanı / veri modelleme",
          "Test ve kalite farkındalığı",
        ],
        recommendedDuration: "40 dakika",
        businessProblems: ["Dashboard metriği ile event tracking tutarsızlığı"],
        testedSkillRecommendations: [
          "SQL",
          "Event tracking",
          "Data validation",
          "Metric definition",
        ],
        supportingSkillRecommendations: [
          "Funnel analysis",
          "Retention analysis",
          "Looker/Metabase",
          "Product analytics tools",
        ],
        recommendedScenarioType: "Junior data product analytics senaryosu",
        scenarioBriefText:
          "Aktif kullanıcı metriği ve event tracking tutarsızlığını ölç.",
        customScenarioIncluded: false,
      },
      scenarioBrief: null,
    })
  );

  assert.equal(suggestions.length, 3);
  const payload = JSON.stringify(suggestions).toLocaleLowerCase("tr-TR");
  assert.match(payload, /dashboard|metric|metrik|event|sql|funnel/);
  assert.doesNotMatch(payload, /junior frontend state|frontend async|react|component/);
  assert.ok(
    suggestions.every((suggestion) =>
      suggestion.testedSkillsJson.some((skill) => /sql/i.test(skill))
    )
  );
  assert.ok(
    suggestions.some((suggestion) =>
      suggestion.testedSkillsJson.some((skill) => /event tracking/i.test(skill))
    )
  );
  assert.ok(
    suggestions.some((suggestion) =>
      suggestion.testedSkillsJson.some((skill) => /data validation/i.test(skill))
    )
  );
  assert.ok(
    suggestions.every(
      (suggestion) =>
        !suggestion.scenarioType.toLocaleLowerCase("tr-TR").includes("frontend")
    )
  );
}

function assertAiDbaNormalizerDerivesPerScenarioDomains() {
  const suggestions = normalizeAiScenarioSuggestions(
    makeDbaAiOutput(),
    makeAnalysis({
      companyName: "Sigortam.net",
      sector: "InsurTech / Online sigorta pazaryeri",
      productType: "Online sigorta pazaryeri",
      targetUsers: "sigorta ürünü karşılaştıran son kullanıcılar",
      roleFamily: "DevOps/Platform",
      seniority: "Junior",
      jobTitle: "Junior Database Administrator",
      scenarioPreference: "Operasyonel incident incelemesi",
      mustHaveSkills: [
        "PostgreSQL administration",
        "Patroni",
        "Backup/recovery",
        "Monitoring",
      ],
      niceToHaveSkills: ["Oracle Database", "PgBouncer", "HAProxy"],
      criticalSkillAreas: [
        "PostgreSQL operasyonları",
        "Monitoring ve alarm inceleme",
        "Backup/recovery doğrulama",
      ],
    })
  );

  const fast = suggestions.find((suggestion) => suggestion.variant === "FAST");
  const balanced = suggestions.find(
    (suggestion) => suggestion.variant === "BALANCED"
  );
  const differentiating = suggestions.find(
    (suggestion) => suggestion.variant === "DIFFERENTIATING"
  );

  assert.ok(fast);
  assert.ok(balanced);
  assert.ok(differentiating);
  const fastTags = fast.scenarioDomainTagsJson ?? [];
  const balancedTags = balanced.scenarioDomainTagsJson ?? [];
  const differentiatingTags = differentiating.scenarioDomainTagsJson ?? [];
  assert.match(
    fastTags.join(" "),
    /Transaction locking|Blocking query analysis/i
  );
  assert.match(
    balancedTags.join(" "),
    /Replication lag|HA \/ Patroni|PostgreSQL replication/i
  );
  assert.doesNotMatch(
    balancedTags.join(" "),
    /Restore validation/i
  );
  assert.match(
    differentiatingTags.join(" "),
    /Backup & recovery|Restore validation|Data integrity/i
  );
  assert.notDeepEqual(fastTags, balancedTags);
  assert.notDeepEqual(balancedTags, differentiatingTags);
}

function assertRepairInstructionsAreCarriedSafely() {
  const snapshot = buildAiScenarioInputSnapshot(makeAnalysis(), [
    "Önceki çıktı üç benzersiz senaryo üretmedi.",
    "Önceki çıktı schema’ya uymadı.",
    "Önceki öneriler birbirine çok benziyordu.",
    "Önceki domain etiketleri scenario içeriğiyle eşleşmedi.",
    "Önceki öneri junior seviyeyi aştı.",
    "Bu altıncı yönerge modele taşınmamalı.",
  ]);

  assert.deepEqual(snapshot.repairInstructions, [
    "Önceki çıktı üç benzersiz senaryo üretmedi.",
    "Önceki çıktı schema’ya uymadı.",
    "Önceki öneriler birbirine çok benziyordu.",
    "Önceki domain etiketleri scenario içeriğiyle eşleşmedi.",
    "Önceki öneri junior seviyeyi aştı.",
  ]);
  assert.doesNotMatch(
    JSON.stringify(snapshot),
    /provider 5xx|raw provider|system prompt|API key/i
  );
}

function silenceConsoleError() {
  const original = console.error;
  console.error = () => undefined;
  return () => {
    console.error = original;
  };
}

async function run() {
  assertValidOutputNormalizesToThreeSuggestions();
  assertValidationFailureRejectsDomainLeakage();
  assertDataAnalyticsObservableSignalsPass();
  assertWeakSignalsWithLessThanTwoItemsFail();
  assertDataAnalyticsGenericSignalsNormalizeBeforeValidation();
  assertThreeObservableSignalsWarnButPass();
  assertGenericSignalsFail();
  assertSignalNormalizerImprovesSimpleDataPhrases();
  await assertMissingApiKeyDoesNotGenerateDrafts();
  assertScenarioApiKeyFallbackOrder();
  assertModelConfigUsesGpt41();
  assertRequestTimeoutConfig();
  await assertOpenAiOutputTextParsesValidJson();
  await assertOpenAiHttpErrorStoresSafeDebug();
  await assertOpenAiThrownErrorStoresSafeDebug();
  assertDataAnalyticsFallbackIsDataNative();
  assertAiDbaNormalizerDerivesPerScenarioDomains();
  assertRepairInstructionsAreCarriedSafely();
  console.log("ai-scenario-generation tests passed");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
