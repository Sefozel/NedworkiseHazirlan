export type ScenarioFormatKey =
  | "CODE_DEBUGGING"
  | "FEATURE_IMPLEMENTATION"
  | "INTERNAL_TOOL_IMPLEMENTATION"
  | "OPERATIONAL_INCIDENT_REVIEW"
  | "DATA_METRIC_ANALYSIS"
  | "TEST_VALIDATION"
  | "AI_RESPONSE_EVALUATION"
  | "SYSTEM_DESIGN_DECISION"
  | "CUSTOMER_SUPPORT_TRIAGE"
  | "PROCESS_DOCUMENTATION";

export type ScenarioTaxonomyDisplay = {
  formatKey: ScenarioFormatKey;
  formatLabel: string;
  domainLabel: string;
  domainTags: string[];
};

export const SCENARIO_FORMAT_LABELS: Record<ScenarioFormatKey, string> = {
  CODE_DEBUGGING: "Kod okuma ve debugging",
  FEATURE_IMPLEMENTATION: "Özellik geliştirme",
  INTERNAL_TOOL_IMPLEMENTATION: "İç operasyon paneli geliştirme",
  OPERATIONAL_INCIDENT_REVIEW: "Operasyonel incident incelemesi",
  DATA_METRIC_ANALYSIS: "Veri / metrik analizi",
  TEST_VALIDATION: "Test ve doğrulama senaryosu",
  AI_RESPONSE_EVALUATION: "Yanıt değerlendirme senaryosu",
  SYSTEM_DESIGN_DECISION: "Sistem / tasarım kararı",
  CUSTOMER_SUPPORT_TRIAGE: "Müşteri / destek vakası incelemesi",
  PROCESS_DOCUMENTATION: "Süreç / dokümantasyon senaryosu",
};

export type ScenarioTaxonomyInput = {
  roleFamily?: string;
  jobTitle?: string;
  scenarioMode?: string;
  scenarioType?: string;
  title?: string;
  problemContext?: string;
  candidateTask?: string;
  rubricProfile?: string;
  testedSkills?: string[];
  measuredSkillAreas?: string[];
  supportingSkills?: string[];
  selectionTags?: string[];
};

export type ScenarioDomainInput = ScenarioTaxonomyInput & {
  roleSpecialization?: string;
  scenarioTitle?: string;
  reportedSymptoms?: string[];
  responseAreas?: string[];
  strongSignals?: string[];
};

export function deriveScenarioTaxonomy(
  input: ScenarioTaxonomyInput
): ScenarioTaxonomyDisplay {
  const roleFamilyText = normalizeScenarioTaxonomyText(input.roleFamily ?? "");
  const roleKind = approvedRoleFamilyKind(roleFamilyText);
  const text = normalizeScenarioTaxonomyText([
    input.roleFamily,
    input.jobTitle,
    input.scenarioMode,
    input.scenarioType,
    input.title,
    input.problemContext,
    input.candidateTask,
    input.rubricProfile,
    ...(input.testedSkills ?? []),
    ...(input.measuredSkillAreas ?? []),
    ...(input.supportingSkills ?? []),
    ...(input.selectionTags ?? []),
  ].join(" "));

  const roleScopedTaxonomy = roleFamilyScopedTaxonomy(roleKind, text);
  if (roleScopedTaxonomy) {
    return roleScopedTaxonomy;
  }

  if (roleKind === "unknown") {
    return rolelessScenarioTaxonomy();
  }

  if (canUseAiEvaluationTaxonomy(roleKind) && isAiEvaluationScenarioText(text)) {
    return aiEvaluationScenarioTaxonomy(text);
  }

  if (isDatabaseOperationsText(text)) {
    return databaseScenarioTaxonomy(text);
  }

  if (isPlatformOpsText(text)) {
    return taxonomy("OPERATIONAL_INCIDENT_REVIEW", "Monitoring / alerting / service availability", [
      "Incident triage",
      "Monitoring",
      "Runbook",
    ]);
  }

  if (isInternalToolImplementationText(text, roleFamilyText)) {
    return taxonomy("INTERNAL_TOOL_IMPLEMENTATION", "İç operasyon paneli / full-stack feature", [
      "Internal tool",
      "API + UI flow",
      "Data validation",
      "Feature implementation",
    ]);
  }

  if (isFeatureImplementationText(text, roleFamilyText)) {
    return taxonomy("FEATURE_IMPLEMENTATION", "Feature implementation / API + UI flow", [
      "Feature implementation",
      "API + UI flow",
      "Validation",
      "Data model",
    ]);
  }

  if (canUseDataMetricTaxonomy(roleKind, text) && isAiDataScenarioText(text)) {
    return aiTrainingDataTaxonomy();
  }

  if (canUseDataMetricTaxonomy(roleKind, text) && isDataScenarioText(text)) {
    return dataMetricScenarioTaxonomy();
  }

  if (isGameDevelopmentScenarioText(text)) {
    return taxonomy("CODE_DEBUGGING", "Unity gameplay / mobile performance", [
      "Unity",
      "C#",
      "Gameplay systems",
      "Performance profiling",
      "Mobile optimization",
    ]);
  }

  if (roleFamilyText.includes("backend") || isBackendText(text)) {
    return backendScenarioTaxonomy(text);
  }

  if (roleFamilyText.includes("frontend") || isFrontendText(text)) {
    return frontendScenarioTaxonomy(text);
  }

  if (isSeniorReviewText(text) || hasAny(text, ["mimari", "architecture", "system design", "tasarim", "trade-off"])) {
    return taxonomy("SYSTEM_DESIGN_DECISION", "Teknik liderlik / production readiness", [
      "Teknik review",
      "Production risk",
      "Trade-off",
    ]);
  }

  if (hasAny(text, ["test", "validation", "dogrulama", "regression", "contract"])) {
    return taxonomy("TEST_VALIDATION", "API / regression / doğrulama", [
      "Test design",
      "Validation",
      "Regression",
    ]);
  }

  if (isCustomerSupportText(text)) {
    return taxonomy("CUSTOMER_SUPPORT_TRIAGE", "Müşteri problemi / teknik destek triage", [
      "Customer issue",
      "Evidence collection",
      "Escalation",
    ]);
  }

  return taxonomy("CODE_DEBUGGING", "Teknik problem incelemesi", [
    "Problem analysis",
    "Evidence order",
    "Solution reasoning",
  ]);
}

export function deriveScenarioDomains(
  input: ScenarioDomainInput
): ScenarioTaxonomyDisplay {
  const roleFamilyText = normalizeScenarioTaxonomyText(input.roleFamily ?? "");
  const roleKind = approvedRoleFamilyKind(roleFamilyText);
  const focusedText = normalizeScenarioTaxonomyText([
    input.scenarioTitle,
    input.title,
    input.problemContext,
    input.candidateTask,
    ...(input.reportedSymptoms ?? []),
    ...(input.responseAreas ?? []),
    ...(input.strongSignals ?? []),
  ].join(" "));
  const text = normalizeScenarioTaxonomyText([
    input.roleFamily,
    input.roleSpecialization,
    input.jobTitle,
    input.scenarioMode,
    input.scenarioType,
    input.scenarioTitle,
    input.title,
    input.problemContext,
    input.candidateTask,
    input.rubricProfile,
    ...(input.reportedSymptoms ?? []),
    ...(input.responseAreas ?? []),
    ...(input.strongSignals ?? []),
    ...(input.testedSkills ?? []),
    ...(input.measuredSkillAreas ?? []),
  ].join(" "));

  if (roleKind === "frontend") {
    return frontendScenarioTaxonomy(text);
  }

  if (roleKind === "backend") {
    return backendScenarioTaxonomy(text);
  }

  if (roleKind === "data") {
    return dataMetricScenarioTaxonomy();
  }

  if (roleKind === "ai_evaluation") {
    return aiEvaluationScenarioTaxonomy(text);
  }

  if (roleKind === "unknown") {
    return rolelessScenarioTaxonomy();
  }

  if (isDatabaseOperationsText(text)) {
    return databaseScenarioTaxonomy(
      hasDatabaseDomainCue(focusedText) ? focusedText : text
    );
  }

  return deriveScenarioTaxonomy(input);
}

export function normalizeScenarioTaxonomyText(value: string) {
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

export function isDatabaseOperationsText(text: string) {
  if (hasAny(text, [
    "dba",
    "database administrator",
    "database administration",
    "database operations",
    "data platform operations",
  ])) {
    return true;
  }

  const operationsSignals = [
    "oracle database",
    "patroni",
    "pgbouncer",
    "haproxy",
    "replication",
    "backup",
    "recovery",
    "restore",
    "grafana",
    "prometheus",
    "wal",
    "locking",
    "slow query",
  ];

  return operationsSignals.filter((signal) => hasScenarioTextMatch(text, signal)).length >= 2;
}

function isGameDevelopmentScenarioText(text: string) {
  const signals = [
    "unity",
    "c#",
    "gameplay",
    "mobile game",
    "hybrid casual",
    "performance profiling",
    "cpu",
    "gpu",
    "memory",
  ].filter((signal) => text.includes(signal)).length;
  return (
    (text.includes("game development") ||
      text.includes("game developer") ||
      text.includes("mobile game") ||
      text.includes("gameplay")) &&
    signals >= 2
  );
}

function isAiDataScenarioText(text: string) {
  return (
    hasAny(text, [
      "ai engineering",
      "ai systems",
      "training data",
      "llm",
      "claude",
      "rag",
      "embedding",
    ]) &&
    hasAny(text, ["sql", "python", "data validation", "data quality", "data handling"])
  );
}

type ApprovedRoleFamilyKind =
  | "frontend"
  | "backend"
  | "data"
  | "ai_evaluation"
  | "ai_engineering"
  | "platform"
  | "game"
  | "support"
  | "fullstack"
  | "software"
  | "unknown";

function approvedRoleFamilyKind(roleFamilyText: string): ApprovedRoleFamilyKind {
  if (!roleFamilyText) return "unknown";
  if (
    hasAny(roleFamilyText, [
      "ai evaluation",
      "response evaluation",
      "response evaluator",
      "chatbot tester",
      "yanit degerlendirme",
      "yanıt değerlendirme",
    ])
  ) {
    return "ai_evaluation";
  }
  if (hasAny(roleFamilyText, ["frontend", "front-end", "ui developer", "web frontend"])) {
    return "frontend";
  }
  if (hasAny(roleFamilyText, ["backend", "back-end", "api", "server-side"])) {
    return "backend";
  }
  if (
    hasAny(roleFamilyText, [
      "dba",
      "database administrator",
      "database operations",
      "devops",
      "platform",
      "sre",
      "infrastructure",
    ])
  ) {
    return "platform";
  }
  if (
    hasAny(roleFamilyText, [
      "data/analytics",
      "data analytics",
      "data analyst",
      "data engineer",
      "data engineering",
      "business intelligence",
      "bi",
      "product analyst",
      "analytics",
    ])
  ) {
    return "data";
  }
  if (hasAny(roleFamilyText, ["ai engineering", "machine learning", "ml engineer", "llm engineer"])) {
    return "ai_engineering";
  }
  if (hasAny(roleFamilyText, ["game", "unity", "game development"])) {
    return "game";
  }
  if (hasAny(roleFamilyText, ["technical support", "customer support", "implementation"])) {
    return "support";
  }
  if (hasAny(roleFamilyText, ["full stack", "full-stack", "fullstack"])) {
    return "fullstack";
  }
  if (hasAny(roleFamilyText, ["software", "developer", "engineering"])) {
    return "software";
  }
  return "unknown";
}

function roleFamilyScopedTaxonomy(
  roleKind: ApprovedRoleFamilyKind,
  text: string
): ScenarioTaxonomyDisplay | null {
  if (roleKind === "frontend") {
    return frontendScenarioTaxonomy(text);
  }
  if (roleKind === "backend") {
    return backendScenarioTaxonomy(text);
  }
  if (roleKind === "data") {
    return dataMetricScenarioTaxonomy();
  }
  if (roleKind === "ai_evaluation") {
    return aiEvaluationScenarioTaxonomy(text);
  }
  if (roleKind === "platform") {
    return isDatabaseOperationsText(text)
      ? databaseScenarioTaxonomy(text)
      : taxonomy("OPERATIONAL_INCIDENT_REVIEW", "Monitoring / alerting / service availability", [
          "Incident triage",
          "Monitoring",
          "Runbook",
        ]);
  }
  if (roleKind === "game" && isGameDevelopmentScenarioText(text)) {
    return taxonomy("CODE_DEBUGGING", "Unity gameplay / mobile performance", [
      "Unity",
      "C#",
      "Gameplay systems",
      "Performance profiling",
      "Mobile optimization",
    ]);
  }
  if (roleKind === "support") {
    return taxonomy("CUSTOMER_SUPPORT_TRIAGE", "Müşteri problemi / teknik destek triage", [
      "Customer issue",
      "Evidence collection",
      "Escalation",
    ]);
  }
  return null;
}

function rolelessScenarioTaxonomy() {
  return taxonomy("CODE_DEBUGGING", "Teknik problem incelemesi", [
    "Problem analysis",
    "Evidence order",
    "Solution reasoning",
  ]);
}

function frontendScenarioTaxonomy(text: string) {
  const tags = [
    hasAny(text, ["landing page", "website", "web sitesi", "web site", "seo", "meta"])
      ? "Landing page quality"
      : null,
    hasAny(text, ["responsive", "breakpoint", "accessibility", "aria", "keyboard", "focus"])
      ? "Responsive/accessibility"
      : null,
    hasAny(text, ["core web vitals", "lcp", "cls", "inp", "page speed", "performance"])
      ? "Frontend performance"
      : null,
    hasAny(text, ["conversion", "cta", "form completion", "form capture", "email capture"])
      ? "Conversion-focused UI"
      : null,
    hasAny(text, ["react", "next.js", "nextjs", "component", "html", "css", "tailwind"])
      ? "Frontend implementation"
      : null,
  ].filter((tag): tag is string => Boolean(tag));

  return taxonomy("FEATURE_IMPLEMENTATION", "Frontend kalite incelemesi", tags.length
    ? tags.slice(0, 5)
    : ["Frontend", "UI implementation", "Web production quality"]);
}

function backendScenarioTaxonomy(_text: string) {
  return taxonomy("FEATURE_IMPLEMENTATION", "API contract / backend data consistency", [
    "API contract",
    "Service logic",
    "Data access",
    "Error handling",
  ]);
}

function dataMetricScenarioTaxonomy() {
  return taxonomy("DATA_METRIC_ANALYSIS", "Metric / dashboard / SQL doğrulama", [
    "Metric definition",
    "SQL validation",
    "Data quality",
  ]);
}

function aiTrainingDataTaxonomy() {
  return taxonomy("DATA_METRIC_ANALYSIS", "AI training data / SQL-Python doğrulama", [
    "Training data quality",
    "SQL reasoning",
    "Python / data handling",
    "LLM-assisted review",
  ]);
}

function canUseAiEvaluationTaxonomy(roleKind: ApprovedRoleFamilyKind) {
  return roleKind === "ai_evaluation" || roleKind === "unknown";
}

function canUseDataMetricTaxonomy(roleKind: ApprovedRoleFamilyKind, text: string) {
  if (roleKind === "data") return true;
  if (roleKind === "ai_engineering") return isAiDataScenarioText(text);
  if (roleKind === "unknown" || roleKind === "fullstack" || roleKind === "software") {
    return hasExplicitDataMetricTask(text);
  }
  return false;
}

function hasExplicitDataMetricTask(text: string) {
  return hasAny(text, [
    "data analyst",
    "product analyst",
    "data analytics",
    "business intelligence",
    "bi analyst",
    "sql validation",
    "sql query",
    "sql sorgu",
    "dashboard metric",
    "metric definition",
    "event table",
    "event tablosu",
    "cohort",
    "funnel",
    "segment",
    "data quality",
    "data validation",
  ]);
}

function taxonomy(
  formatKey: ScenarioFormatKey,
  domainLabel: string,
  domainTags: string[]
): ScenarioTaxonomyDisplay {
  return {
    formatKey,
    formatLabel: SCENARIO_FORMAT_LABELS[formatKey],
    domainLabel,
    domainTags,
  };
}

function databaseScenarioTaxonomy(text: string) {
  if (hasAny(text, ["transaction lock", "blocking", "blocking query", "lock alarm", "locking", "lock", "slow query"])) {
    return taxonomy("OPERATIONAL_INCIDENT_REVIEW", "PostgreSQL locking / performance", [
      "Transaction locking",
      "Monitoring / alarm triage",
      "Blocking query analysis",
      "SQL evidence",
      "Operational escalation",
    ]);
  }

  if (hasAny(text, [
    "patroni",
    "failover",
    "replication",
    "replication lag",
    "ha cluster",
    "ha ortam",
    "high availability",
    "haproxy",
    "pgbouncer",
  ])) {
    return taxonomy("OPERATIONAL_INCIDENT_REVIEW", "Replication / HA / Patroni", [
      "Replication lag",
      "HA / Patroni",
      "Log / metric evidence",
      "PostgreSQL replication",
      "Operational escalation",
    ]);
  }

  if (hasAny(text, ["backup", "recovery", "restore", "dogrulama", "validation"])) {
    return taxonomy("OPERATIONAL_INCIDENT_REVIEW", "Backup & recovery", [
      "Backup & recovery",
      "Restore validation",
      "Data integrity",
      "SQL evidence",
      "Recovery risk",
    ]);
  }

  if (hasAny(text, ["monitoring alarm", "alarm triage", "grafana", "prometheus", "metric", "disk", "wal", "capacity"])) {
    return taxonomy("OPERATIONAL_INCIDENT_REVIEW", "PostgreSQL monitoring / alarm triage", [
      "PostgreSQL monitoring",
      "Monitoring / alarm triage",
      "Log / metric evidence",
      "Operational escalation",
    ]);
  }

  return taxonomy("OPERATIONAL_INCIDENT_REVIEW", "PostgreSQL monitoring / alarm triage", [
    "PostgreSQL monitoring",
    "Log / metric evidence",
    "Eskalasyon",
  ]);
}

function hasDatabaseDomainCue(text: string) {
  return hasAny(text, [
    "transaction lock",
    "blocking",
    "blocking query",
    "lock alarm",
    "locking",
    "lock",
    "slow query",
    "patroni",
    "failover",
    "replication",
    "replication lag",
    "ha cluster",
    "ha ortam",
    "high availability",
    "haproxy",
    "pgbouncer",
    "monitoring alarm",
    "alarm triage",
    "grafana",
    "prometheus",
    "metric",
    "disk",
    "wal",
    "capacity",
    "backup",
    "recovery",
    "restore",
    "dogrulama",
    "validation",
  ]);
}

export function hasScenarioTextMatch(text: string, needle: string) {
  const normalizedText = normalizeScenarioTaxonomyText(text);
  const normalizedNeedle = normalizeScenarioTaxonomyText(needle);
  if (!normalizedNeedle) return false;

  if (shouldMatchAsStandaloneToken(normalizedNeedle)) {
    return tokenizeScenarioTaxonomyText(normalizedText).includes(normalizedNeedle);
  }

  return normalizedText.includes(normalizedNeedle);
}

function hasAny(text: string, needles: string[]) {
  return needles.some((needle) => hasScenarioTextMatch(text, needle));
}

function shouldMatchAsStandaloneToken(needle: string) {
  return (needle.length <= 3 || needle === "java") && /^[a-z0-9+#]+$/.test(needle);
}

function tokenizeScenarioTaxonomyText(text: string): string[] {
  return text.match(/[a-z0-9+#]+/g) ?? [];
}

function isSeniorReviewText(text: string) {
  return hasAny(text, ["senior_review", "senior review", "teknik liderlik", "review simulasyonu"]);
}

function isAiEvaluationScenarioText(text: string) {
  return hasAny(text, [
    "ai evaluation",
    "llm evaluation",
    "chatbot tester",
    "chatbot response",
    "response evaluation",
    "response quality",
    "yanit degerlendirme",
    "yanıt değerlendirme",
    "iki yanit",
    "iki yanıt",
    "yanit a",
    "yanıt a",
    "yanit b",
    "yanıt b",
    "structured feedback",
    "failure mode",
    "safety bias",
    "bias review",
  ]);
}

function aiEvaluationScenarioTaxonomy(text: string): ScenarioTaxonomyDisplay {
  if (
    hasAny(text, [
      "yanit a",
      "yanıt a",
      "yanit b",
      "yanıt b",
      "compare",
      "comparison",
      "karsilastir",
      "karşılaştır",
      "iki yanit",
      "iki yanıt",
    ])
  ) {
    return taxonomy("AI_RESPONSE_EVALUATION", "LLM kalite karşılaştırması", [
      "Yanıt değerlendirme",
      "Kanıta dayalı değerlendirme",
      "Quality review",
      "Tone analysis",
    ]);
  }
  if (hasAny(text, ["bias", "safety", "guvenlik", "güvenlik", "onyargi", "önyargı"])) {
    return taxonomy("AI_RESPONSE_EVALUATION", "Safety / bias review", [
      "Safety / bias review",
      "Failure mode classification",
      "Structured feedback",
    ]);
  }
  if (hasAny(text, ["prompt", "rubric", "rubrik"])) {
    return taxonomy("AI_RESPONSE_EVALUATION", "Prompt değerlendirme senaryosu", [
      "Prompt crafting",
      "Rubric review",
      "Structured feedback",
    ]);
  }
  return taxonomy("AI_RESPONSE_EVALUATION", "AI failure mode değerlendirmesi", [
    "Yanıt değerlendirme",
    "Failure mode classification",
    "Structured feedback",
  ]);
}

function isDataScenarioText(text: string) {
  return hasAny(text, [
    "data analyst",
    "product analyst",
    "analytics",
    "analitik",
    "metrik",
    "metric definition",
    "sql validation",
    "data quality",
    "event tracking",
    "funnel",
  ]);
}

function isCustomerSupportText(text: string) {
  return hasAny(text, [
    "support engineer",
    "technical support",
    "customer support",
    "implementation consultant",
    "integration consultant",
    "customer engineer",
    "customer implementation",
    "client onboarding",
    "customer onboarding",
    "musteri destek",
    "musteri problemi",
    "musteri vakasi",
    "musteri sikayeti",
    "destek talebi",
    "musteri kurulumu",
    "ticket",
    "sla",
    "incident escalation",
    "escalation",
    "eskalasyon",
    "teknik destek",
    "destek uzman",
    "konfigurasyon destek vakasi",
    "konfigürasyon destek vakası",
  ]);
}

function isInternalToolImplementationText(text: string, roleFamilyText: string) {
  const implementationSignals = hasAny(text, [
    "end to end implementation",
    "uçtan uca implementation",
    "uctan uca implementation",
    "feature implementation",
    "internal tool",
    "internal operations",
    "iç operasyon",
    "ic operasyon",
    "admin panel",
    "dashboard",
    "panel",
    "crud",
    "raporlama",
    "reporting",
  ]);
  const applicationSignals = hasAny(text, [
    "full stack",
    "full-stack",
    "frontend",
    "backend",
    "api",
    "ui",
    "data model",
    "veri modeli",
    "validation",
    "dogrulama",
    "react",
    "node",
    "nestjs",
  ]);
  const roleSignals =
    roleFamilyText.includes("full") ||
    roleFamilyText.includes("frontend") ||
    roleFamilyText.includes("backend") ||
    roleFamilyText.includes("software");
  return implementationSignals && (applicationSignals || roleSignals);
}

function isFeatureImplementationText(text: string, roleFamilyText: string) {
  const implementationSignals = hasAny(text, [
    "end to end implementation",
    "uçtan uca implementation",
    "uctan uca implementation",
    "feature implementation",
    "feature design",
    "geliştirme",
    "gelistirme",
    "api design",
    "api contract",
    "ui flow",
    "data model",
    "veri modeli",
    "crud",
  ]);
  const roleSignals =
    roleFamilyText.includes("full") ||
    roleFamilyText.includes("frontend") ||
    roleFamilyText.includes("backend") ||
    roleFamilyText.includes("software");
  return implementationSignals && roleSignals;
}

function isPlatformOpsText(text: string) {
  return hasAny(text, [
    "devops",
    "platform",
    "sre",
    "infrastructure",
    "incident",
    "monitoring",
    "alert",
    "deployment",
    "rollback",
    "runbook",
    "availability",
  ]);
}

function isFrontendText(text: string) {
  return hasAny(text, [
    "frontend",
    "react",
    "component",
    "ui state",
    "browser",
    "render",
    "loading",
    "form",
  ]);
}

function isBackendText(text: string) {
  return hasAny(text, [
    "backend",
    "api",
    "rest api",
    "endpoint",
    "java",
    "spring boot",
    "spring data",
    "jpa",
    "service logic",
    "servis",
    "validation",
    "exception",
    "unit test",
    "sql",
    "nosql",
    "database",
    "data access",
    "veri erisimi",
    "transaction",
    "queue",
    "auth",
    "permission",
  ]);
}
