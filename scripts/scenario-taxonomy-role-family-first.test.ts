import assert from "node:assert/strict";
import {
  deriveScenarioDomains,
  deriveScenarioTaxonomy,
  type ScenarioTaxonomyInput,
} from "../lib/scenario-taxonomy";

function assertNoDataSqlLabel(display: ReturnType<typeof deriveScenarioTaxonomy>) {
  const text = `${display.formatLabel} ${display.domainLabel} ${display.domainTags.join(" ")}`;
  assert.doesNotMatch(
    text,
    /Veri \/ metrik analizi|Metric \/ dashboard \/ SQL|SQL validation|dashboard metric|database query debugging/i
  );
  assert.notEqual(display.formatKey, "DATA_METRIC_ANALYSIS");
}

function assertNoBackendLabel(display: ReturnType<typeof deriveScenarioTaxonomy>) {
  const text = `${display.formatLabel} ${display.domainLabel} ${display.domainTags.join(" ")}`;
  assert.doesNotMatch(
    text,
    /API contract|Service logic|Data access|backend data consistency/i
  );
}

function assertMindriftFrontendLandingPageRegression() {
  const input: ScenarioTaxonomyInput = {
    roleFamily: "Frontend",
    jobTitle: "Freelance Frontend Developer (Landing Pages & Websites)",
    scenarioType: "AI-generated landing page production review",
    title:
      "AI-generated landing page bileşeninde mobil kırılma ve CTA davranışı incelemesi",
    problemContext:
      "AI agent tarafından üretilmiş landing page taslağında responsive, accessibility, SEO/meta, Core Web Vitals, analytics event, form capture, conversion ve cross-browser riskleri var.",
    candidateTask:
      "HTML, CSS, JavaScript, React, Next.js ve Tailwind kodunu okuyup production-ready hale getirmek için UI component davranışı, LCP, CLS, INP, page speed ve form completion risklerini değerlendirin.",
    measuredSkillAreas: [
      "UI component davranışı",
      "Responsive/accessibility validation",
      "Frontend performance",
    ],
    testedSkills: ["HTML", "CSS", "React", "Next.js", "Accessibility", "SEO"],
  };

  const before = structuredClone(input);
  const display = deriveScenarioTaxonomy(input);
  const domain = deriveScenarioDomains({
    ...input,
    scenarioTitle: input.title,
    reportedSymptoms: [input.problemContext ?? ""],
    responseAreas: ["Responsive review", "SEO/meta review"],
    strongSignals: [
      "Aday, Core Web Vitals etkisini frontend bağlamında açıklar.",
      "Aday, form capture UX riskini conversion etkisiyle ilişkilendirir.",
    ],
  });

  assertNoDataSqlLabel(display);
  assertNoDataSqlLabel(domain);
  assert.match(
    `${display.domainLabel} ${display.domainTags.join(" ")}`,
    /Frontend|Landing page|Responsive|accessibility|performance|Conversion|Web production/i
  );
  assert.deepEqual(input, before);
}

function assertMindriftWaitlistReadPathRegression() {
  const input: ScenarioTaxonomyInput = {
    roleFamily: "Frontend",
    jobTitle: "Freelance Frontend Developer (Landing Pages & Websites)",
    scenarioType: "Özellik geliştirme",
    title: "Mobil kırılan waitlist formu ve CTA akışı code review",
    problemContext:
      "AI ile oluşturulmuş bir waitlist page taslağında mobilde form alanları taşıyor, CTA üst üste biniyor ve bazı etiketler erişilebilir değil.",
    candidateTask:
      "Verilen HTML/CSS/React parçalarında mobil kırılma, form label ilişkisi, CTA hiyerarşisi ve temel semantic sorunları inceleyin.",
    measuredSkillAreas: [
      "UI component davranışı",
      "Responsive ve erişilebilirlik",
      "Frontend performansı",
      "Kod okuma ve debugging",
    ],
    testedSkills: [
      "Responsive web design",
      "Landing page implementation",
      "Accessibility basics",
      "HTML/CSS/JavaScript craftsmanship",
      "Design-to-code implementation",
      "React",
    ],
  };
  const strongSignals = [
    "Aday, mobil breakpoint içindeki flex veya grid düzenini CSS kuralı üzerinden inceler.",
    "Aday, form label-for ve input id eşleşmesini HTML kaynağında doğrular.",
    "Aday, CTA sıralaması için DOM akışı ve visual hierarchy ilişkisini açıklar.",
    "Aday, overflow veya spacing sorununu belirli class ya da style kuralı ile işaretler.",
  ];
  const before = structuredClone({ input, strongSignals });
  const display = deriveScenarioTaxonomy(input);
  const domain = deriveScenarioDomains({
    ...input,
    scenarioTitle: input.title,
    strongSignals,
  });

  assertNoBackendLabel(display);
  assertNoBackendLabel(domain);
  assertNoDataSqlLabel(display);
  assertNoDataSqlLabel(domain);
  assert.match(
    `${domain.domainLabel} ${domain.domainTags.join(" ")}`,
    /Frontend kalite incelemesi|Landing page|Responsive|Conversion|Frontend implementation/i
  );
  assert.deepEqual({ input, strongSignals }, before);
}

function assertFrontendCoreWebVitalsIsNotDataSql() {
  const display = deriveScenarioTaxonomy({
    roleFamily: "Frontend",
    jobTitle: "Frontend Engineer",
    scenarioType: "Frontend performance review",
    title: "Core Web Vitals ve form completion metric incelemesi",
    problemContext:
      "LCP, CLS, INP, conversion metric, analytics event, form completion ve page speed sinyalleri frontend kalite bağlamında değerlendirilecek.",
    candidateTask:
      "Responsive layout, accessibility ve frontend performance risklerini UI davranışıyla birlikte açıklayın.",
    testedSkills: ["React", "Web performance", "Accessibility"],
  });

  assertNoDataSqlLabel(display);
  assert.match(
    `${display.domainLabel} ${display.domainTags.join(" ")}`,
    /Frontend|performance|Web production/i
  );
}

function assertDataAnalyticsStillAllowsDataLabel() {
  const display = deriveScenarioTaxonomy({
    roleFamily: "Data/Analytics",
    jobTitle: "Data Analyst",
    scenarioType: "Dashboard metric discrepancy",
    title: "SQL query ve dashboard metric discrepancy",
    problemContext:
      "Dashboard metric definition, SQL query, event table, cohort, funnel ve segment kontrolleri gerekiyor.",
    candidateTask:
      "Metric definition ile dashboard sonucunu SQL validation üzerinden doğrulayın.",
    testedSkills: ["SQL", "Metric definition", "Funnel analysis"],
  });

  assert.equal(display.formatKey, "DATA_METRIC_ANALYSIS");
  assert.match(`${display.formatLabel} ${display.domainLabel}`, /Veri \/ metrik|Metric \/ dashboard \/ SQL/i);
}

function assertBackendEvidenceStaysBackend() {
  const display = deriveScenarioTaxonomy({
    roleFamily: "Backend",
    jobTitle: "Backend Engineer",
    scenarioType: "Backend incident debugging",
    title: "API logs, DB record, retry/cache ve idempotency incelemesi",
    problemContext:
      "API logs, DB record, retry, cache, state ve idempotency kanıtları backend servis davranışı için değerlendirilecek.",
    candidateTask:
      "Endpoint, service logic, data access ve error handling kanıtlarını sırayla açıklayın.",
    testedSkills: ["REST API", "Database", "Debugging"],
  });

  assert.notEqual(display.formatKey, "DATA_METRIC_ANALYSIS");
  assert.match(`${display.domainLabel} ${display.domainTags.join(" ")}`, /API contract|backend|Service logic|Data access/i);
}

function assertRoleConflictFrontendWinsOverMetricKeywords() {
  const display = deriveScenarioTaxonomy({
    roleFamily: "Frontend",
    jobTitle: "Frontend Developer",
    scenarioType: "Dashboard component review",
    title: "Dashboard component metric ve analytics event UI davranışı",
    problemContext:
      "Dashboard kelimesi burada frontend component, metric kelimesi conversion metric, event kelimesi UI interaction event anlamında kullanılıyor.",
    candidateTask:
      "React component state, responsive layout ve accessibility kararlarını inceleyin.",
    testedSkills: ["React", "Component state", "Accessibility"],
  });

  assertNoDataSqlLabel(display);
  assert.match(`${display.domainLabel} ${display.domainTags.join(" ")}`, /Frontend|UI|Responsive|Conversion/i);
}

function assertJavaScriptDoesNotTriggerBackend() {
  const display = deriveScenarioTaxonomy({
    roleFamily: "Frontend",
    jobTitle: "Frontend Developer",
    scenarioType: "Code review",
    title: "HTML/CSS/JavaScript, React ve Next.js code review",
    problemContext:
      "JavaScript, React, Next.js, form validation, accessibility ve responsive layout birlikte inceleniyor.",
    candidateTask:
      "Frontend UI davranışını, form erişilebilirliğini ve production-ready component kalitesini değerlendirin.",
    testedSkills: ["HTML", "CSS", "JavaScript", "React", "Next.js"],
  });

  assertNoBackendLabel(display);
  assert.match(`${display.domainLabel} ${display.domainTags.join(" ")}`, /Frontend|Responsive|implementation/i);
}

function assertRolelessTaxonomyUsesSafeGenericFallback() {
  const display = deriveScenarioTaxonomy({
    scenarioType: "Özellik geliştirme",
    title: "JavaScript form validation, analytics event ve Core Web Vitals incelemesi",
    problemContext:
      "HTML/CSS/JavaScript, React, Next.js, performance metric, analytics event ve form validation kelimeleri geçiyor.",
    candidateTask:
      "CTA akışı, form accessibility, conversion ve responsive kaliteyi inceleyin.",
    testedSkills: ["JavaScript", "React", "Analytics", "Performance"],
  });
  const domain = deriveScenarioDomains({
    scenarioTitle: "JavaScript form validation, analytics event ve Core Web Vitals incelemesi",
    scenarioType: "Özellik geliştirme",
    problemContext:
      "HTML/CSS/JavaScript, dashboard, metric, event ve form validation kelimeleri roleFamily olmadan geçiyor.",
    candidateTask: "Frontend gibi görünen metni roleFamily olmadan sınıflandırma.",
    strongSignals: [
      "Aday, event ve metric kelimelerini UI davranışı bağlamında açıklar.",
    ],
  });

  assertNoBackendLabel(display);
  assertNoBackendLabel(domain);
  assertNoDataSqlLabel(display);
  assertNoDataSqlLabel(domain);
  assert.equal(display.domainLabel, "Teknik problem incelemesi");
  assert.equal(domain.domainLabel, "Teknik problem incelemesi");
}

assertMindriftFrontendLandingPageRegression();
assertMindriftWaitlistReadPathRegression();
assertFrontendCoreWebVitalsIsNotDataSql();
assertDataAnalyticsStillAllowsDataLabel();
assertBackendEvidenceStaysBackend();
assertRoleConflictFrontendWinsOverMetricKeywords();
assertJavaScriptDoesNotTriggerBackend();
assertRolelessTaxonomyUsesSafeGenericFallback();

console.log("scenario-taxonomy-role-family-first tests passed");
