import {
  EVALUATION_FRAMEWORK_VERSION,
  EVALUATION_INTENTS,
  type EvaluationApproachCatalogItem,
  type EvaluationIntent,
  type EvaluationPriorityCatalogItem,
  type MeasurementAreaCatalogItem,
} from "@/lib/evaluation-framework/types";

function measurement(
  id: string,
  category: string,
  tr: string,
  en: string,
  descriptionTr: string,
  descriptionEn: string,
  evidenceExamples: string[]
): MeasurementAreaCatalogItem {
  return {
    id,
    category,
    labels: { tr, en },
    description: { tr: descriptionTr, en: descriptionEn },
    evidenceExamples,
    catalogVersion: EVALUATION_FRAMEWORK_VERSION,
    active: true,
  };
}

function priority(
  id: string,
  tr: string,
  en: string,
  descriptionTr: string,
  descriptionEn: string
): EvaluationPriorityCatalogItem {
  return {
    id,
    labels: { tr, en },
    description: { tr: descriptionTr, en: descriptionEn },
    catalogVersion: EVALUATION_FRAMEWORK_VERSION,
    active: true,
  };
}

function approach(
  id: string,
  tr: string,
  en: string,
  descriptionTr: string,
  descriptionEn: string,
  requiredArtifactTypes: string[]
): EvaluationApproachCatalogItem {
  return {
    id,
    labels: { tr, en },
    description: { tr: descriptionTr, en: descriptionEn },
    requiredArtifactTypes,
    catalogVersion: EVALUATION_FRAMEWORK_VERSION,
    active: true,
  };
}

export const MEASUREMENT_AREA_CATALOG = [
  measurement("problem_framing", "universal", "Problem çerçeveleme", "Problem framing", "Belirsiz problemi parçalara ayırma ve doğru varsayımları görünür kılma.", "Breaks down ambiguous problems and states assumptions.", ["problem statement", "scope", "assumption"]),
  measurement("evidence_based_reasoning", "universal", "Kanıta dayalı akıl yürütme", "Evidence-based reasoning", "Kararı veri, kod, log, metrik veya açık kanıtla gerekçelendirme.", "Justifies decisions with visible evidence.", ["metric", "quote", "trace", "test result"]),
  measurement("validation_quality", "universal", "Doğrulama kalitesi", "Validation quality", "Çözümün doğruluğunu edge-case ve kontrol adımlarıyla kanıtlama.", "Validates correctness with checks and edge cases.", ["edge case", "validation step", "acceptance criteria"]),
  measurement("technical_business_communication", "universal", "Teknik ve iş iletişimi", "Technical and business communication", "Teknik bulguyu ürün/iş etkisiyle açık anlatma.", "Explains technical decisions with business impact.", ["trade-off", "stakeholder summary"]),
  measurement("product_business_context", "universal", "Ürün ve iş bağlamı", "Product and business context", "Teknik kararı kullanıcı akışı ve iş problemiyle ilişkilendirme.", "Connects technical choices to user and business context.", ["user flow", "business rule"]),
  measurement("learning_iteration", "universal", "Öğrenme ve iterasyon", "Learning and iteration", "Eksik bilgiyle kontrollü ilerleme, soru sorma ve çözümü iyileştirme.", "Iterates safely with incomplete information.", ["clarifying question", "iteration"]),
  measurement("code_reading_debugging", "software", "Kod okuma ve debugging", "Code reading and debugging", "Mevcut kod veya davranıştan hatayı izole etme.", "Reads code and isolates defects.", ["stack trace", "reproduction", "faulty branch"]),
  measurement("algorithmic_reasoning", "software", "Algoritmik düşünme", "Algorithmic reasoning", "Veri yapısı, akış ve karmaşıklık kararlarını açıklama.", "Reasons about algorithms and data flow.", ["complexity", "data structure"]),
  measurement("api_service_behavior", "software", "API ve servis davranışı", "API and service behavior", "Endpoint, kontrat, validation ve hata akışını tasarlama.", "Designs endpoint contracts, validation and errors.", ["REST", "status code", "payload"]),
  measurement("data_flow_integration", "software", "Veri akışı ve entegrasyon", "Data flow and integration", "UI, servis, dış sistem ve veri kaynağı arasındaki akışı kurma.", "Connects UI, services, integrations and data sources.", ["integration", "request/response", "state transition"]),
  measurement("data_modeling_persistence", "software", "Veri modelleme ve persistence", "Data modeling and persistence", "Uygulama seviyesinde veri modeli, sorgu ve kayıt ilişkilerini düşünme.", "Models persistence, queries and application data relationships.", ["schema", "query", "relational model"]),
  measurement("architecture_maintainability", "software", "Mimari ve sürdürülebilirlik", "Architecture and maintainability", "Sorumluluk ayrımı, bakım kolaylığı ve değişime açıklık.", "Separates responsibilities and improves maintainability.", ["module boundary", "refactor"]),
  measurement("performance_scalability", "software", "Performans ve ölçeklenebilirlik", "Performance and scalability", "Darboğaz, latency, throughput veya kaynak maliyetini değerlendirme.", "Assesses bottlenecks, latency, throughput and cost.", ["latency", "query plan", "load"]),
  measurement("ui_component_behavior", "frontend", "UI component davranışı", "UI component behavior", "Bileşen state, props, event ve kullanıcı etkileşimini kurma.", "Builds component state, props, events and interactions.", ["component state", "event handler"]),
  measurement("state_management", "frontend", "State yönetimi", "State management", "Client state, server state, loading/error ve cache davranışını açıklama.", "Handles client/server state, loading and cache behavior.", ["loading state", "stale data"]),
  measurement("responsive_accessibility", "frontend", "Responsive ve erişilebilirlik", "Responsive and accessibility", "Farklı ekran ve erişilebilir kullanım koşullarını dikkate alma.", "Considers responsive and accessible use.", ["keyboard", "screen size", "semantic HTML"]),
  measurement("frontend_performance", "frontend", "Frontend performansı", "Frontend performance", "Render, bundle, network ve perceived performance etkisini değerlendirme.", "Assesses rendering, bundle, network and perceived performance.", ["render", "bundle", "network waterfall"]),
  measurement("test_design", "quality", "Test tasarımı", "Test design", "Doğru test kapsamı, acceptance criteria ve risk tabanlı doğrulama.", "Designs meaningful tests and acceptance checks.", ["unit test", "acceptance criteria"]),
  measurement("test_automation", "quality", "Test otomasyonu", "Test automation", "Otomasyon yaklaşımı, test seviyesi ve sürdürülebilir test kurgusu.", "Plans sustainable automated tests.", ["E2E", "mock", "fixture"]),
  measurement("defect_risk_analysis", "quality", "Defect ve risk analizi", "Defect and risk analysis", "Hata etkisini, önceliğini ve kaçırılabilecek edge-case'leri ayırma.", "Prioritizes defects and missed edge cases.", ["severity", "regression risk"]),
  measurement("sql_metric_analysis", "data", "SQL ve metrik analizi", "SQL and metric analysis", "SQL, metrik tanımı ve raporlama sonucunu doğrulama.", "Validates SQL, metric definitions and reports.", ["SQL", "metric", "dashboard"]),
  measurement("data_validation_quality", "data", "Veri doğrulama kalitesi", "Data validation quality", "Veri kaynağı, dönüşüm, tutarlılık ve kalite kontrollerini açıklama.", "Explains source, transformation and data quality checks.", ["null", "duplicate", "source of truth"]),
  measurement("data_pipeline_transformation", "data", "Pipeline ve transformasyon", "Pipeline and transformation", "ETL/ELT, batch/stream ve dönüşüm hatalarını analiz etme.", "Analyzes ETL/ELT and transformation problems.", ["pipeline", "DAG", "transformation"]),
  measurement("data_modeling_analytics", "data", "Analitik veri modelleme", "Analytics data modeling", "Analitik model, dimension/fact ve raporlama kurgusu.", "Models analytical data for reporting.", ["fact", "dimension", "cohort"]),
  measurement("training_data_quality", "ai", "Training data kalitesi", "Training data quality", "Label, sample, prompt veya veri kalitesi hatalarını değerlendirme.", "Evaluates labels, samples, prompts and data quality.", ["label quality", "sample", "annotation"]),
  measurement("model_ml_evaluation", "ai", "Model / ML değerlendirme", "Model / ML evaluation", "Model çıktısını metrik, benchmark ve hata sınıflarıyla değerlendirme.", "Evaluates model outputs with metrics and error classes.", ["precision", "recall", "benchmark"]),
  measurement("llm_output_evaluation", "ai", "LLM çıktı değerlendirme", "LLM output evaluation", "LLM yanıtlarını doğruluk, hallucination, güvenlik ve fayda açısından okuma.", "Reviews LLM outputs for correctness, hallucination, safety and usefulness.", ["hallucination", "rubric", "ground truth"]),
  measurement("agent_workflow_design", "ai", "Agent/workflow tasarımı", "Agent/workflow design", "AI agent adımları, tool kullanımı ve failure path'leri tasarlama.", "Designs agent steps, tool use and failure paths.", ["tool call", "workflow", "fallback"]),
  measurement("ai_failure_mode_reasoning", "ai", "AI failure mode reasoning", "AI failure mode reasoning", "AI sisteminde edge-case, güvenilirlik ve kalite risklerini ayırma.", "Separates AI system edge cases, reliability and quality risks.", ["failure mode", "guardrail", "evaluation"]),
  measurement("observability_incident_analysis", "operations", "Observability ve incident analizi", "Observability and incident analysis", "Log, metrik, trace ve incident kanıtıyla problemi daraltma.", "Uses logs, metrics, traces and incident evidence.", ["log", "metric", "trace", "incident"]),
  measurement("cloud_infrastructure_automation", "operations", "Cloud ve altyapı otomasyonu", "Cloud infrastructure automation", "Cloud kaynak, CI/CD, IaC veya deployment otomasyonunu değerlendirme.", "Assesses cloud resources, CI/CD, IaC and deployment automation.", ["CI/CD", "Terraform", "deployment"]),
  measurement("operational_reliability", "operations", "Operasyonel güvenilirlik", "Operational reliability", "Uptime, rollback, on-call, failure recovery ve üretim riskini düşünme.", "Reasons about uptime, rollback, on-call and production risk.", ["SLO", "rollback", "on-call"]),
  measurement("security_privacy_reasoning", "security", "Güvenlik ve gizlilik reasoning", "Security and privacy reasoning", "Yetki, veri güvenliği, gizlilik ve abuse risklerini tanıma.", "Identifies auth, privacy and abuse risks.", ["authorization", "PII", "threat"]),
  measurement("customer_implementation_troubleshooting", "support", "Müşteri implementasyon troubleshooting", "Customer implementation troubleshooting", "Müşteri vakasında konfigürasyon, entegrasyon ve iletişim kanıtı toplama.", "Troubleshoots customer implementation and integration cases.", ["customer ticket", "configuration", "integration"]),
  measurement("configuration_integration_reasoning", "support", "Konfigürasyon ve entegrasyon reasoning", "Configuration and integration reasoning", "Config, mapping, environment ve entegrasyon sınırlarını çözme.", "Reasons about config, mappings, environments and integration boundaries.", ["configuration", "mapping", "environment"]),
  measurement("mobile_lifecycle_offline", "mobile", "Mobile lifecycle ve offline", "Mobile lifecycle and offline", "Mobil yaşam döngüsü, offline state ve platform davranışını anlama.", "Handles mobile lifecycle, offline state and platform behavior.", ["offline", "lifecycle", "sync"]),
  measurement("device_platform_constraints", "mobile", "Device/platform kısıtları", "Device/platform constraints", "Cihaz, OS, network ve platform kısıtlarını hesaba katma.", "Accounts for device, OS, network and platform constraints.", ["device", "OS", "network"]),
] as const satisfies readonly MeasurementAreaCatalogItem[];

export const EVALUATION_PRIORITY_CATALOG = [
  priority("correctness_quality", "Doğruluk ve kalite", "Correctness and quality", "Çözümün doğru, anlaşılır ve güvenilir olmasını öne çıkarır.", "Prioritizes correct, clear and reliable solutions."),
  priority("validation_testing", "Doğrulama ve test", "Validation and testing", "Adayın çözümü nasıl kanıtladığını öne çıkarır.", "Prioritizes how the candidate validates the solution."),
  priority("product_business_logic", "Ürün / iş mantığı", "Product / business logic", "Teknik kararın kullanıcı ve iş kuralına etkisini öne çıkarır.", "Prioritizes user flow and business rule impact."),
  priority("technical_communication", "Teknik iletişim", "Technical communication", "Kararların açık ve kanıtlı anlatımını öne çıkarır.", "Prioritizes clear evidence-based explanation."),
  priority("maintainability", "Sürdürülebilirlik", "Maintainability", "Bakımı kolay, okunabilir ve değiştirilebilir çözümü öne çıkarır.", "Prioritizes maintainable and readable solutions."),
  priority("performance_efficiency", "Performans ve verimlilik", "Performance and efficiency", "Latency, throughput ve kaynak kullanımını öne çıkarır.", "Prioritizes latency, throughput and resource use."),
  priority("security_privacy", "Güvenlik ve gizlilik", "Security and privacy", "Yetki, güvenlik ve kişisel veri risklerini öne çıkarır.", "Prioritizes auth, security and privacy risk."),
  priority("operational_reliability", "Operasyonel güvenilirlik", "Operational reliability", "Production risk, recovery ve dayanıklılığı öne çıkarır.", "Prioritizes production risk, recovery and resilience."),
  priority("ux_accessibility", "UX ve erişilebilirlik", "UX and accessibility", "Kullanıcı deneyimi ve erişilebilir davranışı öne çıkarır.", "Prioritizes user experience and accessibility."),
  priority("speed_pragmatism", "Hız ve pragmatizm", "Speed and pragmatism", "Kısıtlı sürede makul kapsam ve net trade-off üretmeyi öne çıkarır.", "Prioritizes scoped practical decisions under time limits."),
  priority("data_quality", "Veri kalitesi", "Data quality", "Veri doğruluğu, kaynak ve tutarlılık kontrollerini öne çıkarır.", "Prioritizes data correctness and source checks."),
  priority("architecture_scalability", "Mimari ve ölçek", "Architecture and scalability", "Sistem sınırları, ölçek ve trade-off kararlarını öne çıkarır.", "Prioritizes system boundaries and scale trade-offs."),
] as const satisfies readonly EvaluationPriorityCatalogItem[];

export const EVALUATION_APPROACH_CATALOG = [
  approach("code_review", "Code review", "Code review", "Aday mevcut kodu okuyup riskleri, iyileştirmeleri ve doğrulama adımlarını açıklar.", "Candidate reviews code for risks, improvements and validation.", ["code"]),
  approach("debugging_root_cause", "Debugging / root cause", "Debugging / root cause", "Aday hatayı kanıtlarla daraltır ve kalıcı çözüm önerir.", "Candidate narrows down a defect with evidence and proposes a fix.", ["bug report", "logs", "code"]),
  approach("feature_design", "Feature design", "Feature design", "Aday küçük bir özelliğin davranış, veri ve edge-case tasarımını yapar.", "Candidate designs behavior, data and edge cases for a feature.", ["feature brief"]),
  approach("end_to_end_implementation", "Uçtan uca implementation", "End-to-end implementation", "Aday UI/API/veri akışını birlikte ele alan uygulama yaklaşımı kurar.", "Candidate plans an end-to-end UI/API/data implementation.", ["feature brief", "API contract"]),
  approach("sql_data_analysis", "SQL / data analysis", "SQL / data analysis", "Aday metrik veya rapor sonucunu SQL/veri kanıtıyla doğrular.", "Candidate validates a metric or report with SQL/data evidence.", ["tables", "metric brief"]),
  approach("data_quality_pipeline_case", "Data quality / pipeline case", "Data quality / pipeline case", "Aday veri pipeline'ında kalite, dönüşüm ve kaynak problemini inceler.", "Candidate investigates data quality, transformation and source issues.", ["pipeline", "sample data"]),
  approach("test_design_automation", "Test design / automation", "Test design / automation", "Aday test stratejisi, otomasyon seviyesi ve risk kapsamı belirler.", "Candidate chooses test strategy, automation level and risk coverage.", ["requirements", "test plan"]),
  approach("ai_llm_workflow_evaluation", "AI / LLM workflow evaluation", "AI / LLM workflow evaluation", "Aday AI/LLM çıktısını ve workflow failure mode'larını değerlendirir.", "Candidate evaluates AI/LLM output and workflow failure modes.", ["model output", "rubric"]),
  approach("system_design_tradeoff", "System design trade-off", "System design trade-off", "Aday sistem sınırları, trade-off ve ölçek kararını açıklar.", "Candidate explains system boundaries, trade-offs and scale.", ["architecture brief"]),
  approach("incident_reliability_analysis", "Incident / reliability analysis", "Incident / reliability analysis", "Aday incident kanıtlarını okuyup reliability riski ve recovery adımlarını ayırır.", "Candidate analyzes incident evidence and recovery steps.", ["incident timeline", "logs"]),
  approach("security_threat_assessment", "Security threat assessment", "Security threat assessment", "Aday yetki, gizlilik ve threat risklerini değerlendirir.", "Candidate assesses auth, privacy and threat risks.", ["threat brief"]),
  approach("integration_implementation_troubleshooting", "Integration troubleshooting", "Integration implementation troubleshooting", "Aday müşteri veya sistem entegrasyonunda config/API/data sınırlarını inceler.", "Candidate troubleshoots config/API/data boundaries in an integration.", ["ticket", "API request"]),
  approach("product_technical_case", "Product technical case", "Product technical case", "Aday ürün problemi için teknik seçenekleri ve iş etkisini birlikte değerlendirir.", "Candidate weighs technical options and business impact.", ["product brief"]),
  approach("live_followup_validation", "Live follow-up validation", "Live follow-up validation", "Aday kısa vaka üzerine canlı takip soruları ve karar doğrulaması yapar.", "Candidate handles live follow-ups and validates decisions.", ["case prompt"]),
] as const satisfies readonly EvaluationApproachCatalogItem[];

export const EVALUATION_INTENT_LABELS: Record<EvaluationIntent, string> = {
  quick_screening: "Hızlı ön eleme",
  balanced_evidence: "Dengeli teknik kanıt",
  differentiate_strong_candidates: "Güçlü adayları ayırma",
  junior_friendly: "Junior-dostu değerlendirme",
  production_readiness: "Production readiness",
  consulting_customer_fit: "Müşteri/danışmanlık uyumu",
  live_interview_preparation: "Canlı görüşme hazırlığı",
};

export function measurementAreaById(id: string) {
  return MEASUREMENT_AREA_CATALOG.find((item) => item.id === id);
}

export function priorityById(id: string) {
  return EVALUATION_PRIORITY_CATALOG.find((item) => item.id === id);
}

export function approachById(id: string) {
  return EVALUATION_APPROACH_CATALOG.find((item) => item.id === id);
}

export function isEvaluationIntent(value: string): value is EvaluationIntent {
  return EVALUATION_INTENTS.includes(value as EvaluationIntent);
}

export function catalogSnapshot() {
  return {
    measurementAreas: [...MEASUREMENT_AREA_CATALOG],
    priorities: [...EVALUATION_PRIORITY_CATALOG],
    approaches: [...EVALUATION_APPROACH_CATALOG],
  };
}
