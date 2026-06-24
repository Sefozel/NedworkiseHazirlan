import type { SavedJobAnalysis } from "@/lib/job-analysis-db";
import type { ScenarioMode } from "@/types";

export type ScenarioTemplateRoleFamily = "Backend" | "Frontend" | "Fullstack";
export type ScenarioTemplateSeniority = "Junior" | "Mid" | "Senior";
export type ScenarioTemplateSector =
  | "SaaS"
  | "E-commerce"
  | "Telecom"
  | "Gaming"
  | "Fintech"
  | "Logistics"
  | "Generic";

export type ScenarioEngineV2Template = {
  templateId: string;
  version: string;
  title: string;
  roleFamily: ScenarioTemplateRoleFamily;
  seniority: ScenarioTemplateSeniority;
  sectors: ScenarioTemplateSector[];
  scenarioMode: ScenarioMode;
  scenarioType: string;
  difficulty: string;
  estimatedDuration: number;
  companyContextPattern: string;
  problemContext: string;
  reportedProblems: string[];
  candidateTask: string;
  answerFields: string[];
  followUpQuestions: string[];
  testedSkills: string[];
  supportingSkills: string[];
  measuredSkillAreas: string[];
  strongAnswerSignals: string[];
  weakAnswerSignals: string[];
  rubricProfile: string;
  evaluationConfigVersion: string;
  selectionTags: string[];
  internalDescription: string;
  contentKey?: string;
};

export type ScenarioTemplateMetadata = {
  templateId: string;
  templateVersion: string;
  evaluationConfigVersion: string;
  selectionTags: string[];
  internalDescription: string;
  roleFamily: ScenarioTemplateRoleFamily;
  seniority: ScenarioTemplateSeniority;
  sectors: ScenarioTemplateSector[];
};

const STANDARD_EVALUATION_CONFIG_VERSION = "dynamic-scenario-rubric-v1";
const SENIOR_EVALUATION_CONFIG_VERSION = "senior-review-simulation-v1";

export const SCENARIO_ENGINE_V2_TEMPLATES: ScenarioEngineV2Template[] = [
  {
    templateId: "backend-telecom-senior-review-v2",
    version: "v2.0",
    title: "Senior backend review: paket değişikliği veri tutarlılığı",
    roleFamily: "Backend",
    seniority: "Senior",
    sectors: ["Telecom"],
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    scenarioType: "Senior Teknik Liderlik Simülasyonu",
    difficulty: "Teknik liderlik simülasyonu",
    estimatedDuration: 55,
    companyContextPattern:
      "Telecom ürününde ödeme, abonelik, CRM ve mobil uygulama state’i birlikte değerlendirilir.",
    problemContext:
      "Ödeme başarılı, mobil uygulama yeni paketi gösteriyor, CRM eski paketi gösteriyor.",
    reportedProblems: [
      "CRM ve mobil uygulama abonelik paketini farklı gösteriyor.",
      "Ödeme sistemi başarılı işlem kaydı tutuyor.",
      "Junior/mid çözüm CRM webhook ve abonelik tablosu güncellemesine odaklanıyor.",
    ],
    candidateTask:
      "Junior/mid çözümü teknik lider gibi inceleyin; source of truth, idempotency, retry, audit/reconciliation ve feedback kalitesini değerlendirin.",
    answerFields: seniorReviewAnswerFields(),
    followUpQuestions: seniorReviewFollowUps(),
    testedSkills: ["REST API", "Veri modelleme", "Debugging", "Reliability", "Code review"],
    supportingSkills: ["Microservices", "Message queue", "Observability", "Clean architecture"],
    measuredSkillAreas: seniorReviewAreas(),
    strongAnswerSignals: [
      "Source of truth ve subscription state ilişkisini kurar.",
      "Idempotency, retry, audit log, correlation id veya reconciliation riskini tartışır.",
      "Junior/mid geliştiriciye yapıcı ve öğretici feedback verir.",
    ],
    weakAnswerSignals: [
      "Problemi yalnızca cache veya endpoint çağrısı gibi ele alır.",
      "Servis state, veri modeli ve production reliability ilişkisini kurmaz.",
    ],
    rubricProfile: "senior-backend-review-data-consistency-v1",
    evaluationConfigVersion: SENIOR_EVALUATION_CONFIG_VERSION,
    selectionTags: ["backend", "telecom", "senior", "review", "data-consistency"],
    internalDescription:
      "Senior backend adayları küçük task çözmek yerine junior/mid veri tutarlılığı çözümünü review eder.",
  },
  {
    templateId: "backend-fintech-senior-review-v2",
    version: "v2.0",
    title: "Senior backend review: payment callback ve ledger consistency",
    roleFamily: "Backend",
    seniority: "Senior",
    sectors: ["Fintech"],
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    scenarioType: "Senior Teknik Liderlik Simülasyonu",
    difficulty: "Teknik liderlik simülasyonu",
    estimatedDuration: 55,
    companyContextPattern:
      "Fintech ürününde payment provider callback, transaction state, ledger consistency ve audit trail birlikte review edilir.",
    problemContext:
      "Payment provider başarılı callback gönderiyor; transaction status pending/paid arasında tutarsız kalırken ledger kaydıyla transaction state uyuşmuyor.",
    reportedProblems: [
      "Payment provider başarılı callback gönderiyor.",
      "Transaction status bazı kayıtlarda pending kalıyor, bazı kayıtlarda paid görünüyor.",
      "Ledger kaydı ile transaction status uyuşmuyor ve retry edilen webhook duplicate kayıt riski yaratıyor.",
    ],
    candidateTask:
      "Junior/mid çözümü teknik lider gibi inceleyin; transaction source of truth, idempotency, duplicate webhook, audit trail, reconciliation ve rollback/compensating action kararlarını değerlendirin.",
    answerFields: seniorReviewAnswerFields(),
    followUpQuestions: seniorReviewFollowUps(),
    testedSkills: [
      "Backend architecture",
      "Transaction state management",
      "Idempotency",
      "API veri akışı",
      "PostgreSQL",
    ],
    supportingSkills: [
      "Ledger consistency",
      "Reconciliation",
      "Audit trail",
      "Payment provider integration",
      "Distributed systems",
    ],
    measuredSkillAreas: seniorReviewAreas(),
    strongAnswerSignals: [
      "Transaction state source of truth ve ledger consistency ilişkisini kurar.",
      "Idempotency key, duplicate webhook handling, retry/failure handling ve audit/correlation id risklerini tartışır.",
      "Reconciliation job, rollback veya compensating action ihtiyacını production etkisiyle açıklar.",
      "Junior/mid geliştiriciye finansal risk ve ekip standardı üzerinden yapıcı feedback verir.",
    ],
    weakAnswerSignals: [
      "Sadece transaction status update yapar.",
      "Duplicate callback, idempotency, ledger/audit/reconciliation riskini görmez.",
      "Finansal risk ve operasyon etkisini tartışmaz.",
    ],
    rubricProfile: "senior-backend-review-fintech-transaction-consistency-v1",
    evaluationConfigVersion: SENIOR_EVALUATION_CONFIG_VERSION,
    selectionTags: ["backend", "fintech", "senior", "review", "ledger", "idempotency"],
    internalDescription:
      "Senior backend/fintech adayları payment callback ve ledger consistency çözümünü review eder.",
  },
  {
    templateId: "backend-generic-senior-review-v2",
    version: "v2.0",
    title: "Senior backend review: API response ve database state consistency",
    roleFamily: "Backend",
    seniority: "Senior",
    sectors: ["Generic"],
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    scenarioType: "Senior Teknik Liderlik Simülasyonu",
    difficulty: "Teknik liderlik simülasyonu",
    estimatedDuration: 55,
    companyContextPattern:
      "Backend servislerinde source of truth, API response, database state, delayed event processing ve production readiness nötr bağlamda review edilir.",
    problemContext:
      "İki backend servis aynı iş kaydı için farklı state gösteriyor; API response, database state ve delayed event processing birlikte incelenmeli.",
    reportedProblems: [
      "Service A yeni state’i gösterirken Service B eski API response’u döndürüyor.",
      "Database state ve event record bazı kayıtlarda farklı.",
      "Retry veya delayed event eski state’i tekrar yazmış olabilir.",
    ],
    candidateTask:
      "Junior/mid çözümü teknik lider gibi inceleyin; source of truth, event ordering, retry/idempotency, audit/reconciliation ve rollback kararlarını değerlendirin.",
    answerFields: seniorReviewAnswerFields(),
    followUpQuestions: seniorReviewFollowUps(),
    testedSkills: ["REST API", "Veri modelleme", "Debugging", "Reliability", "Code review"],
    supportingSkills: ["Event handling", "Idempotency", "Observability", "Clean architecture"],
    measuredSkillAreas: seniorReviewAreas(),
    strongAnswerSignals: [
      "Source of truth, API response ve database state ilişkisini kurar.",
      "Delayed event, retry/idempotency ve event ordering riskini tartışır.",
      "Audit/correlation id, reconciliation ve rollback ihtiyacını açıklar.",
      "Junior/mid geliştiriciye yapıcı feedback ve ekip standardı önerir.",
    ],
    weakAnswerSignals: [
      "Tek endpoint/cache düzeltmesiyle kalır.",
      "Source of truth, event processing veya data model ilişkisini kurmaz.",
      "Production risk ve ekip standardı önerisi yoktur.",
    ],
    rubricProfile: "senior-backend-service-consistency-review-v1",
    evaluationConfigVersion: SENIOR_EVALUATION_CONFIG_VERSION,
    selectionTags: ["backend", "generic", "senior", "review", "service-state"],
    internalDescription:
      "Backend exact sector bulunamazsa Telecom’a düşmeyen nötr senior review fallback’i.",
  },
  {
    templateId: "backend-telecom-mid-debugging-v2",
    version: "v2.0",
    title: "Paket değişikliği sonrası servisler arası veri tutarsızlığı",
    roleFamily: "Backend",
    seniority: "Mid",
    sectors: ["Telecom"],
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: "API/veri modelleme odaklı debugging senaryosu",
    difficulty: "Orta",
    estimatedDuration: 40,
    companyContextPattern:
      "Telecom CRM, mobil uygulama, ödeme ve subscription service akışı birlikte okunur.",
    problemContext:
      "Müşteri paket değişikliği yaptıktan sonra CRM eski paketi gösterirken mobil uygulama yeni paketi gösteriyor; ödeme sistemi işlemi başarılı kaydetmiş.",
    reportedProblems: [
      "CRM, mobil uygulama ve operasyon paneli aynı abonelik state’ini göstermiyor.",
      "API response bazı istemcilerde eski veri döndürüyor.",
      "Loglar eksik veya geciken event ihtimalini işaret ediyor.",
    ],
    candidateTask:
      "Problemi backend debugging yaklaşımıyla teşhis edin; API response, servis state, veri modeli ve kalıcı çözüm kararınızı açıklayın.",
    answerFields: standardAnswerFields(),
    followUpQuestions: [
      "CRM ve mobil uygulama farklı veri gösteriyorsa önce hangi servisi kontrol ederdin?",
      "Bu problemi hangi log veya request/response kayıtlarıyla doğrulardın?",
      "Paket değişikliği event’i geç gelirse sistemi nasıl dayanıklı tasarlardın?",
    ],
    testedSkills: ["REST API", "TypeScript", "PostgreSQL", "Debugging"],
    supportingSkills: ["Logging", "Integration", "Unit testing", "Clean architecture"],
    measuredSkillAreas: backendAreas(),
    strongAnswerSignals: [
      "Log, API response ve veri modeli arasındaki bağı açıklar.",
      "Ödeme, abonelik ve servis aktifliği ilişkisini kurar.",
      "Geçici fix yerine veri tutarlılığı sağlayan kalıcı akış önerir.",
    ],
    weakAnswerSignals: [
      "Servis/veri modeli ilişkisini kurmadan endpoint düzeltmesi önerir.",
      "Log ve request/response kanıtı toplamadan sonuca gider.",
    ],
    rubricProfile: "backend-telecom-data-consistency-mid-v1",
    evaluationConfigVersion: STANDARD_EVALUATION_CONFIG_VERSION,
    selectionTags: ["backend", "telecom", "mid", "debugging", "service-state"],
    internalDescription:
      "Mid backend adayı doğrudan problemi teşhis eder; senior review alanları gösterilmez.",
    contentKey: "backendDataConsistencyServiceDebugging",
  },
  {
    templateId: "backend-logistics-mid-shipment-status-v2",
    version: "v2.0",
    title: "Carrier API ve route event sonrası shipment status tutarsızlığı",
    roleFamily: "Backend",
    seniority: "Mid",
    sectors: ["Logistics"],
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: "Backend shipment status debugging senaryosu",
    difficulty: "Orta",
    estimatedDuration: 40,
    companyContextPattern:
      "Logistics ürününde carrier API, shipment status table, route update event ve ETA hesaplama akışı birlikte incelenir.",
    problemContext:
      "Carrier API gönderi durumunu delivered/in_transit olarak güncelliyor; operasyon paneli yeni status’u gösterirken müşteri takip ekranı eski status’u göstermeye devam ediyor.",
    reportedProblems: [
      "Carrier API response ile internal shipment status kaydı farklı görünüyor.",
      "Route update event’leri sırayla işlenmemiş olabilir.",
      "ETA hesaplama servisi eski route verisiyle hesap yapıyor olabilir.",
      "Background job gecikmiş veya retry sonrası eski event yeni event’in üstüne yazmış olabilir.",
    ],
    candidateTask:
      "Log, API response, event records, shipment status table, ETA calculation input/output ve update ordering üzerinden backend teşhis ve çözüm yaklaşımınızı açıklayın.",
    answerFields: standardAnswerFields(),
    followUpQuestions: [
      "Carrier API ve internal shipment status arasındaki farkı hangi kanıtlarla doğrularsın?",
      "Event ordering problemi olup olmadığını nasıl anlarsın?",
      "ETA hesaplamasının eski route verisiyle çalışıp çalışmadığını nasıl kontrol edersin?",
      "Bu hatanın tekrar etmemesi için hangi test veya guardrail eklenebilir?",
    ],
    testedSkills: ["Backend debugging", "API veri akışı", "PostgreSQL", "Event handling"],
    supportingSkills: [
      "Carrier integrations",
      "ETA calculation",
      "Queue processing",
      "Retry handling",
      "Observability",
    ],
    measuredSkillAreas: backendAreas(),
    strongAnswerSignals: [
      "Carrier API response ve internal status kaydını karşılaştırır.",
      "Event ordering, stale event ve retry etkisini düşünür.",
      "Shipment status state modelini, operasyon paneli ve customer tracking farkını ayırır.",
      "ETA input/output ve route update ilişkisini log/event record kanıtıyla kurar.",
      "Test ve doğrulama planı önerir.",
    ],
    weakAnswerSignals: [
      "Sadece status’u elle güncellemeyi önerir.",
      "Carrier API, event record ve DB kaydı ilişkisini kurmaz.",
      "Event ordering veya stale update riskini görmez.",
      "ETA veya customer tracking etkisini tartışmaz.",
      "Test/doğrulama planı yoktur.",
    ],
    rubricProfile: "backend-logistics-shipment-status-debugging-v1",
    evaluationConfigVersion: STANDARD_EVALUATION_CONFIG_VERSION,
    selectionTags: ["backend", "logistics", "mid", "shipment", "carrier", "eta"],
    internalDescription:
      "Mid backend/logistics adayı shipment status, carrier API, ETA ve event ordering problemini doğrudan teşhis eder.",
  },
  {
    templateId: "backend-generic-mid-service-consistency-v2",
    version: "v2.0",
    title: "Service event sonrası API response ve database state tutarsızlığı",
    roleFamily: "Backend",
    seniority: "Mid",
    sectors: ["Generic"],
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: "Backend service consistency debugging senaryosu",
    difficulty: "Orta",
    estimatedDuration: 40,
    companyContextPattern:
      "Backend servislerinde API response, database state, delayed event processing ve retry/idempotency nötr bağlamda ölçülür.",
    problemContext:
      "Bir servis event’i işlendiğinde admin view yeni state’i gösterirken customer view eski API response’u döndürüyor; database state ve event processing sırası birlikte incelenmeli.",
    reportedProblems: [
      "Service A event’i işlemiş görünüyor ancak Service B eski state döndürüyor.",
      "API response ile database state bazı kayıtlarda farklı.",
      "Delayed event processing veya retry aynı state’i tekrar yazmış olabilir.",
    ],
    candidateTask:
      "Log, request/response, data model, event records ve retry/idempotency üzerinden backend teşhis ve çözüm yaklaşımınızı açıklayın.",
    answerFields: standardAnswerFields(),
    followUpQuestions: [
      "API response ve database state farklıysa önce hangi kanıtı toplarsın?",
      "Delayed event processing veya retry etkisini nasıl doğrularsın?",
      "Bu tutarsızlığın tekrar etmemesi için hangi test/guardrail gerekir?",
    ],
    testedSkills: ["REST API", "Veri modelleme", "Debugging", "Event handling"],
    supportingSkills: ["Logging", "Retry handling", "Idempotency", "Observability"],
    measuredSkillAreas: backendAreas(),
    strongAnswerSignals: [
      "API response, database state ve event record ilişkisini kurar.",
      "Retry/idempotency ve delayed processing riskini tartışır.",
      "Kanıt odaklı test/doğrulama planı önerir.",
    ],
    weakAnswerSignals: [
      "Tek endpoint düzeltmesiyle kalır.",
      "Event/data model ilişkisini kurmaz.",
      "Retry/idempotency veya doğrulama planı yoktur.",
    ],
    rubricProfile: "backend-generic-service-consistency-mid-v1",
    evaluationConfigVersion: STANDARD_EVALUATION_CONFIG_VERSION,
    selectionTags: ["backend", "generic", "mid", "service-state", "event"],
    internalDescription:
      "Backend exact sector bulunamazsa Telecom’a düşmeyen nötr service consistency fallback’i.",
  },
  {
    templateId: "backend-saas-junior-endpoint-debugging-v2",
    version: "v2.0",
    title: "SaaS plan endpoint’inde beklenmeyen response davranışı",
    roleFamily: "Backend",
    seniority: "Junior",
    sectors: ["SaaS", "Fintech", "Generic"],
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: "Junior backend endpoint debugging senaryosu",
    difficulty: "Temel sinyal",
    estimatedDuration: 20,
    companyContextPattern:
      "SaaS/Fintech ürününde tek endpoint, validation ve response kontratı sınırlı scope ile incelenir.",
    problemContext:
      "Bir plan/hesap endpoint’i bazı kullanıcılarda beklenen alanı boş döndürüyor ve istemci farklı hata gösteriyor.",
    reportedProblems: [
      "Response bazı durumlarda plan limitini boş döndürüyor.",
      "Validation ve error handling davranışı net değil.",
      "Loglarda request parametresi ve kullanıcı planı birlikte kontrol edilmeli.",
    ],
    candidateTask:
      "Küçük scope’lu endpoint davranışını inceleyin; hangi veriyi, logu ve basit testi kontrol edeceğinizi açıklayın.",
    answerFields: [
      "Problem analizi",
      "İlk kontrol adımları",
      "Kısa çözüm önerisi",
      "Basit test / doğrulama",
    ],
    followUpQuestions: [
      "Response formatını hangi testle doğrulardın?",
      "İlk hangi log kaydına bakardın?",
      "Validation hatası kullanıcıya nasıl dönmeli?",
    ],
    testedSkills: ["REST API", "TypeScript", "Debugging", "Unit testing"],
    supportingSkills: ["SQL", "Logging", "Validation", "Error handling"],
    measuredSkillAreas: backendAreas(),
    strongAnswerSignals: [
      "Response kontratı ve validation ilişkisini kurar.",
      "Basit log/test kanıtıyla ilk teşhisi yapar.",
      "Küçük, uygulanabilir bir düzeltme önerir.",
    ],
    weakAnswerSignals: [
      "Endpoint bozuk diyerek kanıt akışı kurmaz.",
      "Validation veya test doğrulamasını atlar.",
    ],
    rubricProfile: "backend-saas-endpoint-debugging-junior-v1",
    evaluationConfigVersion: STANDARD_EVALUATION_CONFIG_VERSION,
    selectionTags: ["backend", "saas", "fintech", "junior", "endpoint"],
    internalDescription:
      "Junior backend için tek endpoint/tek davranış odaklı sınırlı debugging görevi.",
    contentKey: "backendApiDataModelDebugging",
  },
  {
    templateId: "frontend-gaming-mid-async-dashboard-v2",
    version: "v2.0",
    title: "Oyun operasyon panelinde async dashboard veri tutarsızlığı",
    roleFamily: "Frontend",
    seniority: "Mid",
    sectors: ["Gaming"],
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: "Ürün/veri akışı senaryosu",
    difficulty: "Orta",
    estimatedDuration: 40,
    companyContextPattern:
      "Gaming operasyon dashboard’unda canlıya yakın metrik, cache ve state/freshness davranışı birlikte ölçülür.",
    problemContext:
      "Region filtresi değiştiğinde crash rate kartı güncelleniyor, matchmaking tablosu gecikiyor ve oyuncu segmenti listesi bazen eski veriyi gösteriyor.",
    reportedProblems: [
      "Dashboard kartları farklı zamanlarda güncelleniyor.",
      "Eski response yeni filtre sonucunu ezebiliyor.",
      "Loading/error ve metric freshness kullanıcıya net yansımıyor.",
    ],
    candidateTask:
      "Frontend state, async API, stale response/cache ve kullanıcıya yansıyan veri tazeliği kararınızı açıklayın.",
    answerFields: standardAnswerFields(),
    followUpQuestions: [
      "Eski response yeni filtre sonucunu ezmesin diye hangi yaklaşımı seçerdin?",
      "Loading/error state’i nasıl tasarlardın?",
      "Metric freshness operasyon ekibine nasıl gösterilmeli?",
    ],
    testedSkills: ["React", "TypeScript", "REST API", "State"],
    supportingSkills: ["React Query", "Performance", "Monitoring", "UX"],
    measuredSkillAreas: frontendAreas(),
    strongAnswerSignals: [
      "Stale response, cache ve request race riskini ayırır.",
      "State/request stratejisini ürün operasyon etkisiyle açıklar.",
      "Loading/error/freshness kararını senaryo bağlamında verir.",
    ],
    weakAnswerSignals: [
      "Problemi yalnızca render veya setState hatası gibi görür.",
      "Cache/stale response ve freshness kararını tartışmaz.",
    ],
    rubricProfile: "frontend-gameops-async-dashboard-mid-v1",
    evaluationConfigVersion: STANDARD_EVALUATION_CONFIG_VERSION,
    selectionTags: ["frontend", "gaming", "mid", "state", "stale-response"],
    internalDescription:
      "Mid frontend için async dashboard state, cache ve freshness problemi.",
    contentKey: "gameOpsDashboardDebugging",
  },
  {
    templateId: "frontend-saas-junior-form-state-v2",
    version: "v2.0",
    title: "SaaS formunda validation ve response state problemi",
    roleFamily: "Frontend",
    seniority: "Junior",
    sectors: ["SaaS", "Generic"],
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: "Junior frontend state/debugging senaryosu",
    difficulty: "Temel sinyal",
    estimatedDuration: 20,
    companyContextPattern:
      "SaaS form veya dashboard ekranında component state, validation ve API response davranışı sınırlı scope ile ölçülür.",
    problemContext:
      "Kullanıcı formu kaydettiğinde başarı mesajı görünüyor ancak alanlardan biri eski değerde kalabiliyor.",
    reportedProblems: [
      "Form submit sonrası bir alan eski state’i koruyor.",
      "API response başarılı dönüyor ancak UI her alanı güncellemiyor.",
      "Validation ve error state kullanıcıya net yansımıyor.",
    ],
    candidateTask:
      "Component state, form validation ve API response akışında ilk kontrol edeceğiniz adımları açıklayın.",
    answerFields: [
      "Problem analizi",
      "İlk kontrol adımları",
      "Kısa çözüm önerisi",
      "Basit test / doğrulama",
    ],
    followUpQuestions: [
      "Submit sonrası eski state kalıyorsa önce neyi kontrol ederdin?",
      "API response başarılı ama UI eskiyse nasıl doğrularsın?",
      "Bu hata için hangi basit test yeterli olur?",
    ],
    testedSkills: ["React", "TypeScript", "REST API", "State"],
    supportingSkills: ["Form validation", "UX", "Unit testing", "Error handling"],
    measuredSkillAreas: frontendAreas(),
    strongAnswerSignals: [
      "Component state ve API response ilişkisini kurar.",
      "Validation/loading/error davranışını ayırır.",
      "Basit test/doğrulama önerir.",
    ],
    weakAnswerSignals: [
      "Sadece sayfayı yenileme veya yeniden render önerir.",
      "API response ve state ilişkisini kurmaz.",
    ],
    rubricProfile: "frontend-saas-form-state-junior-v1",
    evaluationConfigVersion: STANDARD_EVALUATION_CONFIG_VERSION,
    selectionTags: ["frontend", "saas", "junior", "form", "state"],
    internalDescription:
      "Junior frontend için küçük form/state debugging görevi.",
    contentKey: "frontendAsyncStateDebugging",
  },
  {
    templateId: "frontend-gaming-senior-review-v2",
    version: "v2.0",
    title: "Senior frontend review: canlı metrik panelinde cache/state trade-off",
    roleFamily: "Frontend",
    seniority: "Senior",
    sectors: ["Gaming", "E-commerce", "Generic"],
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    scenarioType: "Senior Teknik Liderlik Simülasyonu",
    difficulty: "Teknik liderlik simülasyonu",
    estimatedDuration: 55,
    companyContextPattern:
      "Frontend senior adayı junior/mid dashboard cache/state çözümünü ürün etkisiyle review eder.",
    problemContext:
      "Canlı metrik dashboard’unda cache, stale response, request race ve metric freshness kararları belirsiz.",
    reportedProblems: [
      "Junior/mid çözüm global loading veya query cache ile yetiniyor.",
      "Eski response yeni filtre sonucunu ezebilir.",
      "Metric freshness ve operasyon etkisi net değil.",
    ],
    candidateTask:
      "Junior/mid frontend çözümünü teknik lider gibi inceleyin; state/request/cache trade-off, UX riski ve ekip standardı önerinizi açıklayın.",
    answerFields: seniorReviewAnswerFields(),
    followUpQuestions: seniorReviewFollowUps(),
    testedSkills: ["React", "TypeScript", "REST API", "State", "Code review"],
    supportingSkills: ["React Query", "Monitoring", "Performance", "UX writing"],
    measuredSkillAreas: seniorReviewAreas(),
    strongAnswerSignals: [
      "Stale response/cache/request race riskini teknik lider gözüyle açıklar.",
      "Freshness, loading/error ve operasyon etkisi trade-off’unu tartışır.",
      "Junior/mid geliştiriciye öğretici feedback ve takım standardı önerir.",
    ],
    weakAnswerSignals: [
      "Problemi yalnızca render veya setState hatası gibi ele alır.",
      "Freshness ve ürün/operasyon etkisini tartışmaz.",
    ],
    rubricProfile: "senior-frontend-review-async-dashboard-v1",
    evaluationConfigVersion: SENIOR_EVALUATION_CONFIG_VERSION,
    selectionTags: ["frontend", "gaming", "senior", "review", "cache-state"],
    internalDescription:
      "Senior frontend adayları dashboard/cache/state çözümünü review eder.",
  },
  {
    templateId: "fullstack-ecommerce-mid-order-status-v2",
    version: "v2.0",
    title: "Ödeme sonrası order status ve müşteri UI tutarsızlığı",
    roleFamily: "Fullstack",
    seniority: "Mid",
    sectors: ["E-commerce"],
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: "Full-stack ödeme/sipariş state tutarlılığı senaryosu",
    difficulty: "Orta",
    estimatedDuration: 40,
    companyContextPattern:
      "E-commerce checkout akışında UI, API ve DB status flow birlikte değerlendirilir.",
    problemContext:
      "Ödeme başarılı görünüyor ancak admin panel order status’u beklemede, müşteri ekranı ise sipariş onaylandı gösteriyor.",
    reportedProblems: [
      "Customer UI, admin panel ve backend order status farklı görünüyor.",
      "Payment callback ve order update sırası belirsiz.",
      "Stok/fulfillment state’i bazı edge-case’lerde eski kalabiliyor.",
    ],
    candidateTask:
      "UI/API/DB status akışını birlikte ele alarak kök neden, çözüm ve test yaklaşımınızı açıklayın.",
    answerFields: standardAnswerFields(),
    followUpQuestions: [
      "Payment callback başarılı ama order status beklemedeyse nereden başlarsın?",
      "Frontend ve backend farklı status gösteriyorsa contract’ı nasıl doğrularsın?",
      "Bu edge-case için hangi entegrasyon testi gerekir?",
    ],
    testedSkills: ["REST API", "React", "Veri modelleme", "Debugging"],
    supportingSkills: ["Payments", "Integration testing", "State machine", "Observability"],
    measuredSkillAreas: fullstackAreas(),
    strongAnswerSignals: [
      "UI, API ve DB status flow ilişkisini kurar.",
      "Payment callback/order state edge-case’lerini tartışır.",
      "Contract ve entegrasyon testleriyle doğrulama önerir.",
    ],
    weakAnswerSignals: [
      "Sadece frontend ya da sadece backend düzeltmesiyle kalır.",
      "Payment/order/status tutarlılığını birlikte düşünmez.",
    ],
    rubricProfile: "fullstack-ecommerce-order-status-mid-v1",
    evaluationConfigVersion: STANDARD_EVALUATION_CONFIG_VERSION,
    selectionTags: ["fullstack", "e-commerce", "mid", "payment", "status"],
    internalDescription:
      "Mid full-stack için checkout/payment/order status consistency problemi.",
  },
  {
    templateId: "fullstack-saas-senior-review-v2",
    version: "v2.0",
    title: "Senior full-stack review: feature flag, billing plan ve permission mismatch",
    roleFamily: "Fullstack",
    seniority: "Senior",
    sectors: ["SaaS", "Generic"],
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    scenarioType: "Senior Teknik Liderlik Simülasyonu",
    difficulty: "Teknik liderlik simülasyonu",
    estimatedDuration: 55,
    companyContextPattern:
      "SaaS ürününde billing plan, feature flag, permission ve UI/API uyumluluğu birlikte review edilir.",
    problemContext:
      "Plan yükseltme sonrası bazı kullanıcılar yeni özelliği görürken API permission eski plan gibi davranıyor.",
    reportedProblems: [
      "Frontend feature flag yeni durumu gösteriyor.",
      "Backend permission response bazı endpoint’lerde eski planı uyguluyor.",
      "Billing plan migration ve rollback yaklaşımı belirsiz.",
    ],
    candidateTask:
      "Junior/mid çözümü teknik lider gibi inceleyin; source of truth, backward compatibility, rollback, observability ve takım standardı kararlarını açıklayın.",
    answerFields: seniorReviewAnswerFields(),
    followUpQuestions: seniorReviewFollowUps(),
    testedSkills: ["REST API", "React", "Yetkilendirme", "Veri modelleme", "Code review"],
    supportingSkills: ["Feature flags", "Migration", "Observability", "Clean architecture"],
    measuredSkillAreas: seniorReviewAreas(),
    strongAnswerSignals: [
      "Billing plan/source of truth ve permission contract ilişkisini kurar.",
      "Migration/compatibility/rollback riskini tartışır.",
      "Junior/mid geliştiriciye ekip standardı ve guardrail önerir.",
    ],
    weakAnswerSignals: [
      "Sadece frontend flag veya tek endpoint düzeltmesi önerir.",
      "Permission, billing ve migration sınırını kurmaz.",
    ],
    rubricProfile: "senior-fullstack-review-state-consistency-v1",
    evaluationConfigVersion: SENIOR_EVALUATION_CONFIG_VERSION,
    selectionTags: ["fullstack", "saas", "senior", "review", "permission"],
    internalDescription:
      "Senior full-stack adayları SaaS permission/billing mismatch çözümünü review eder.",
  },
  {
    templateId: "fullstack-logistics-mid-shipment-status-v2",
    version: "v2.0",
    title: "Shipment status entegrasyonunda panel ve müşteri ekranı tutarsızlığı",
    roleFamily: "Fullstack",
    seniority: "Mid",
    sectors: ["Logistics", "Generic"],
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: "Full-stack entegrasyon ve status consistency senaryosu",
    difficulty: "Orta",
    estimatedDuration: 40,
    companyContextPattern:
      "Logistics ürününde carrier integration, route/ETA update ve müşteri/operasyon ekranı tutarlılığı birlikte ölçülür.",
    problemContext:
      "Carrier entegrasyonundan gelen shipment status operasyon panelinde gecikmeli görünürken müşteri ekranı eski ETA göstermeye devam ediyor.",
    reportedProblems: [
      "Carrier status update event’i bazı kayıtlarda geç işleniyor.",
      "Operasyon paneli ve müşteri ekranı farklı shipment status gösteriyor.",
      "ETA update ve route değişikliği API/cache katmanlarında tutarsız görünüyor.",
    ],
    candidateTask:
      "UI/API/integration status akışını birlikte teşhis edin; retry, eventual consistency, kullanıcı/operasyon etkisi ve test yaklaşımınızı açıklayın.",
    answerFields: standardAnswerFields(),
    followUpQuestions: [
      "Shipment status farklı ekranlarda farklı görünüyorsa önce hangi akışı kontrol ederdin?",
      "Carrier retry veya geç event durumunda kullanıcıya ne gösterilmeli?",
      "Bu entegrasyon hatasını nasıl test ederdin?",
    ],
    testedSkills: ["REST API", "React", "Integration", "Debugging"],
    supportingSkills: ["Message queue", "Monitoring", "Caching", "E2E testing"],
    measuredSkillAreas: fullstackAreas(),
    strongAnswerSignals: [
      "Carrier integration, API cache ve UI status ilişkisini kurar.",
      "Retry/eventual consistency ve operasyon etkisini tartışır.",
      "Cross-layer test ve monitoring yaklaşımı önerir.",
    ],
    weakAnswerSignals: [
      "Sadece UI refresh veya tek API çağrısı önerir.",
      "Integration retry ve müşteri/operasyon etkisini tartışmaz.",
    ],
    rubricProfile: "fullstack-logistics-shipment-status-mid-v1",
    evaluationConfigVersion: STANDARD_EVALUATION_CONFIG_VERSION,
    selectionTags: ["fullstack", "logistics", "mid", "integration", "shipment"],
    internalDescription:
      "Mid full-stack/logistics için carrier integration ve shipment status consistency problemi.",
  },
];

export function selectScenarioEngineV2Template(
  analysis: Pick<
    SavedJobAnalysis,
    | "roleFamily"
    | "seniority"
    | "sector"
    | "scenarioPreference"
    | "mustHaveSkills"
    | "criticalSkillAreas"
  >
): ScenarioEngineV2Template {
  const roleFamily = normalizeRoleFamily(analysis.roleFamily);
  const seniority = normalizeSeniority(analysis.seniority);
  const sector = normalizeSector(analysis.sector);
  const preference = normalizeText(analysis.scenarioPreference);
  const skillText = normalizeText([
    ...analysis.mustHaveSkills,
    ...analysis.criticalSkillAreas,
  ].join(" "));

  const strictCandidates = SCENARIO_ENGINE_V2_TEMPLATES.filter(
    (template) =>
      template.roleFamily === roleFamily && template.seniority === seniority
  );
  const candidates =
    strictCandidates.length > 0
      ? strictCandidates
      : SCENARIO_ENGINE_V2_TEMPLATES.filter(
          (template) => template.seniority === seniority
        );

  const sorted = [...candidates].sort(
    (a, b) =>
      scoreTemplate(b, sector, preference, skillText) -
      scoreTemplate(a, sector, preference, skillText)
  );

  if (sorted[0]) return sorted[0];

  if (seniority === "Senior") {
    return SCENARIO_ENGINE_V2_TEMPLATES.find(
      (template) =>
        template.scenarioMode === "SENIOR_REVIEW_SIMULATION" &&
        template.seniority === "Senior"
    )!;
  }

  return SCENARIO_ENGINE_V2_TEMPLATES.find(
    (template) =>
      template.roleFamily === "Frontend" && template.seniority === "Junior"
  )!;
}

export function getScenarioEngineV2Metadata(input: {
  templateId?: string;
  rubricProfile?: string;
  scenarioMode?: string;
  roleFamily?: string;
  seniority?: string;
  sector?: string;
}): ScenarioTemplateMetadata | undefined {
  const template =
    (input.templateId
      ? SCENARIO_ENGINE_V2_TEMPLATES.find(
          (item) => item.templateId === input.templateId
        )
      : undefined) ??
    (input.rubricProfile
      ? SCENARIO_ENGINE_V2_TEMPLATES.find(
          (item) => item.rubricProfile === input.rubricProfile
        )
      : undefined) ??
    (input.roleFamily && input.seniority && input.sector
      ? selectScenarioEngineV2Template({
          roleFamily: input.roleFamily,
          seniority: input.seniority,
          sector: input.sector,
          scenarioPreference: "",
          mustHaveSkills: [],
          criticalSkillAreas: [],
        })
      : undefined);

  return template ? metadataForTemplate(template) : undefined;
}

export function metadataForTemplate(
  template: ScenarioEngineV2Template
): ScenarioTemplateMetadata {
  return {
    templateId: template.templateId,
    templateVersion: template.version,
    evaluationConfigVersion: template.evaluationConfigVersion,
    selectionTags: template.selectionTags,
    internalDescription: template.internalDescription,
    roleFamily: template.roleFamily,
    seniority: template.seniority,
    sectors: template.sectors,
  };
}

export function normalizeRoleFamily(value: string): ScenarioTemplateRoleFamily {
  const normalized = normalizeText(value).replace(/[-_\s]/g, "");
  if (normalized.includes("backend")) return "Backend";
  if (normalized.includes("fullstack") || normalized.includes("full-stack")) {
    return "Fullstack";
  }
  return "Frontend";
}

export function normalizeSeniority(value: string): ScenarioTemplateSeniority {
  const normalized = normalizeText(value);
  if (
    normalized.includes("senior") ||
    normalized.includes("tech lead") ||
    normalized.includes("staff") ||
    normalized.includes("principal")
  ) {
    return "Senior";
  }
  if (normalized.includes("mid") || normalized.includes("orta")) return "Mid";
  return "Junior";
}

export function normalizeSector(value: string): ScenarioTemplateSector {
  const normalized = normalizeText(value);
  if (normalized.includes("telecom")) return "Telecom";
  if (normalized.includes("gaming") || normalized.includes("game")) return "Gaming";
  if (normalized.includes("commerce") || normalized.includes("e-ticaret")) {
    return "E-commerce";
  }
  if (normalized.includes("fintech") || normalized.includes("finance")) {
    return "Fintech";
  }
  if (normalized.includes("logistics") || normalized.includes("lojistik")) {
    return "Logistics";
  }
  if (normalized.includes("saas")) return "SaaS";
  return "Generic";
}

function scoreTemplate(
  template: ScenarioEngineV2Template,
  sector: ScenarioTemplateSector,
  preference: string,
  skillText: string
) {
  const sectorScore = template.sectors.includes(sector)
    ? 40
    : template.sectors.includes("Generic")
      ? 8
      : 0;
  const preferenceScore = template.selectionTags.some((tag) =>
    preference.includes(normalizeText(tag))
  )
    ? 8
    : 0;
  const skillScore = template.testedSkills.filter((skill) =>
    skillText.includes(normalizeText(skill))
  ).length;
  return sectorScore + preferenceScore + skillScore;
}

function normalizeText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .trim();
}

function standardAnswerFields() {
  return [
    "Problem analizi",
    "Debugging / inceleme yaklaşımı",
    "Önerilen çözüm",
    "Opsiyonel kod / pseudo-code",
  ];
}

function seniorReviewAnswerFields() {
  return [
    "Çözümde doğru bulduğun noktalar",
    "Eksik veya riskli gördüğün noktalar",
    "Production’a almadan önce ne isterdin?",
    "Junior/Mid geliştiriciye nasıl feedback verirdin?",
    "Kalıcı çözüm veya ekip standardı önerin nedir?",
  ];
}

function seniorReviewFollowUps() {
  return [
    "Bu feedback’i canlı code review’da nasıl ifade ederdin?",
    "Junior/Mid geliştiricinin öğrenmesi için hangi örneği veya kanıtı kullanırdın?",
    "Deadline baskısı varsa hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?",
    "Bu problemi tekrar yaşamamak için ekip standardı olarak ne değiştirirdin?",
  ];
}

function backendAreas() {
  return [
    "API ve veri akışı",
    "Veri tabanı / veri modelleme",
    "Kod kalitesi ve mimari ayrım",
    "Test ve kalite farkındalığı",
    "Kod okuma ve debugging",
  ];
}

function frontendAreas() {
  return [
    "Framework kullanımı",
    "API ve veri akışı",
    "Kod okuma ve debugging",
    "Teknik iletişim ve karar açıklama",
    "Test ve kalite farkındalığı",
  ];
}

function fullstackAreas() {
  return [
    "API ve veri akışı",
    "Framework kullanımı",
    "Veri tabanı / veri modelleme",
    "Kod kalitesi ve mimari ayrım",
    "Kod okuma ve debugging",
  ];
}

function seniorReviewAreas() {
  return [
    "Problem framing",
    "Teknik teşhis",
    "Mimari karar / trade-off",
    "Production risk ve reliability",
    "Code review / kalite standardı",
    "Mentorluk ve feedback",
    "Teknik iletişim",
    "Ürün / müşteri etkisi",
  ];
}
