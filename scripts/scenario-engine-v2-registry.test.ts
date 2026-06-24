import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generateScenarioSuggestions } from "../lib/scenario-engine";
import {
  deriveScenarioDomains,
  deriveScenarioTaxonomy,
} from "../lib/scenario-taxonomy";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";

function makeAnalysis(
  overrides: Partial<SavedJobAnalysis>
): SavedJobAnalysis {
  return {
    id: "job-fixture",
    companyProfileId: "company-fixture",
    companyName: "FixtureCo",
    sector: "SaaS",
    productType: "B2B platform",
    targetUsers: "operasyon ekipleri",
    companyDescription: "Demo company",
    realBusinessProblems: "Gerçek ürün akışı tutarsızlıkları",
    jobTitle: "Software Developer",
    roleFamily: "Frontend",
    seniority: "Mid",
    jobPostText: "",
    firstMonthResponsibilities: "",
    successDefinition: "",
    techStack: [],
    mustHaveSkills: [],
    niceToHaveSkills: [],
    criticalSkillAreas: [],
    evaluationPriorities: [],
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit: "40 dk",
    scenarioPreference: "",
    wantsCustomScenario: false,
    analysisOutput: {
      companyContextSummary: "",
      roleFamily: "Frontend",
      seniority: "Mid",
      criticalSkillAtlasAreas: [],
      recommendedDuration: "40 dakika",
      businessProblems: [],
      testedSkillRecommendations: [],
      supportingSkillRecommendations: [],
      recommendedScenarioType: "",
      scenarioBriefText: "",
      customScenarioIncluded: false,
    },
    scenarioBrief: null,
    aiScenarioGenerationCount: 0,
    aiScenarioLastStatus: undefined,
    aiScenarioLastProvider: undefined,
    aiScenarioLastModel: undefined,
    aiScenarioLastGeneratedAt: undefined,
    aiScenarioFallbackMessage: undefined,
    publicationStatus: "DRAFT",
    draftStep: 0,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    ...overrides,
  };
}

function assertBackendTelecomSenior() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      roleFamily: "Backend",
      sector: "Telecom",
      seniority: "Senior",
      jobTitle: "Senior Backend Developer",
      mustHaveSkills: ["REST API", "PostgreSQL", "Debugging"],
    })
  );

  assert.equal(suggestions.length, 3);
  assert.ok(
    suggestions.every(
      (suggestion) => suggestion.scenarioMode === "SENIOR_REVIEW_SIMULATION"
    )
  );
  assert.ok(
    suggestions.every((suggestion) =>
      suggestion.candidateTask.toLocaleLowerCase("tr-TR").includes("teknik lider")
    )
  );
  assert.ok(
    suggestions.every((suggestion) =>
      suggestion.answerFieldsJson.includes(
        "Junior/Mid geliştiriciye nasıl feedback verirdin?"
      )
    )
  );
  assert.ok(
    suggestions.every((suggestion) =>
      suggestion.rubricProfile.includes("senior-backend-review")
    )
  );
  assert.ok(
    suggestions.every(
      (suggestion) => suggestion.templateId === "backend-telecom-senior-review-v2"
    )
  );
}

function assertBackendFintechSeniorNoTelecomLeak() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      companyName: "PayLedger",
      roleFamily: "Backend",
      sector: "Fintech",
      seniority: "Senior",
      jobTitle: "Senior Backend Developer",
      scenarioPreference: "Mimari karar review’u",
      mustHaveSkills: ["Backend architecture", "PostgreSQL", "Idempotency"],
    })
  );
  const balanced = suggestions.find((item) => item.variant === "BALANCED")!;
  const payload = scenarioPayloadText(balanced);

  assert.ok(
    suggestions.every(
      (suggestion) => suggestion.scenarioMode === "SENIOR_REVIEW_SIMULATION"
    )
  );
  assert.equal(balanced.templateId, "backend-fintech-senior-review-v2");
  assert.equal(
    balanced.rubricProfile,
    "senior-backend-review-fintech-transaction-consistency-v1"
  );
  assert.ok(
    /payment provider|transaction status|ledger|idempotency|duplicate webhook|audit|reconciliation|compensating action/i.test(
      payload
    )
  );
  assert.ok(
    balanced.answerFieldsJson.includes(
      "Junior/Mid geliştiriciye nasıl feedback verirdin?"
    )
  );
  assertNoForbidden(
    payload,
    [
      /CRM/i,
      /mobil uygulama yeni paket/i,
      /abonelik tablosu/i,
      /subscription_package_id/i,
      /subscription update/i,
      /CRM webhook/i,
      /Telecom|Telekom/i,
    ],
    "Backend Fintech Senior leaked Telecom template content"
  );
}

function assertBackendTelecomMid() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      roleFamily: "Backend",
      sector: "Telecom",
      seniority: "Mid",
      jobTitle: "Backend Developer",
      mustHaveSkills: ["REST API", "PostgreSQL", "Debugging"],
    })
  );
  const balanced = suggestions.find((item) => item.variant === "BALANCED")!;

  assert.equal(balanced.scenarioMode, "STANDARD_SCENARIO");
  assert.ok(balanced.title.includes("Paket değişikliği"));
  assert.ok(balanced.answerFieldsJson.includes("Problem analizi"));
  assert.ok(
    balanced.answerFieldsJson.includes("Debugging / inceleme yaklaşımı")
  );
  assert.equal(
    balanced.answerFieldsJson.includes(
      "Junior/Mid geliştiriciye nasıl feedback verirdin?"
    ),
    false
  );
  assert.equal(balanced.templateId, "backend-telecom-mid-debugging-v2");
}

function assertBackendLogisticsMidNoTelecomLeak() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      companyName: "RouteSync",
      roleFamily: "Backend",
      sector: "Logistics",
      seniority: "Mid",
      jobTitle: "Backend Developer",
      scenarioPreference: "Debugging senaryosu",
      mustHaveSkills: ["Backend debugging", "PostgreSQL", "Event handling"],
    })
  );
  const balanced = suggestions.find((item) => item.variant === "BALANCED")!;
  const payload = scenarioPayloadText(balanced);

  assert.equal(balanced.scenarioMode, "STANDARD_SCENARIO");
  assert.equal(balanced.templateId, "backend-logistics-mid-shipment-status-v2");
  assert.ok(
    /shipment status|carrier API|ETA|route update|event ordering|tracking|shipment status table/i.test(
      payload
    )
  );
  assert.ok(
    balanced.answerFieldsJson.includes("Debugging / inceleme yaklaşımı")
  );
  assert.equal(
    balanced.answerFieldsJson.includes(
      "Junior/Mid geliştiriciye nasıl feedback verirdin?"
    ),
    false
  );
  assertNoForbidden(
    payload,
    [
      /CRM/i,
      /abonelik/i,
      /subscription/i,
      /paket değişikliği/i,
      /payment success/i,
      /ledger/i,
      /billing plan/i,
      /permission contract/i,
    ],
    "Backend Logistics Mid leaked unrelated sector template content"
  );
}

function assertFrontendGamingMid() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      roleFamily: "Frontend",
      sector: "Gaming",
      seniority: "Mid",
      jobTitle: "Frontend Developer",
      mustHaveSkills: ["React", "TypeScript", "REST API", "State"],
    })
  );
  const differentiating = suggestions.find(
    (item) => item.variant === "DIFFERENTIATING"
  )!;
  const combined = [
    differentiating.problemContext,
    ...differentiating.expectedStrongSignalsJson,
    ...differentiating.followUpQuestionsJson,
  ].join(" ");

  assert.equal(differentiating.scenarioMode, "STANDARD_SCENARIO");
  assert.ok(/stale|cache|freshness|state/i.test(combined));
  assert.ok(differentiating.testedSkillsJson.includes("React"));
  assert.ok(differentiating.testedSkillsJson.includes("State"));
  assert.equal(/CRM|abonelik|paket değişikliği/i.test(combined), false);
  assert.equal(differentiating.templateId, "frontend-gaming-mid-async-dashboard-v2");
}

function assertFrontendSaasJuniorNoRegression() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      companyName: "Taskly",
      roleFamily: "Frontend",
      sector: "SaaS",
      seniority: "Junior",
      jobTitle: "Junior Frontend Developer",
      mustHaveSkills: ["React", "TypeScript", "REST API", "State"],
    })
  );
  const balanced = suggestions.find((item) => item.variant === "BALANCED")!;
  const payload = scenarioPayloadText(balanced);

  assert.equal(balanced.scenarioMode, "STANDARD_SCENARIO");
  assert.equal(balanced.templateId, "frontend-saas-junior-form-state-v2");
  assert.equal(
    deriveScenarioTaxonomy({
      roleFamily: "Frontend",
      scenarioType: balanced.scenarioType,
      title: balanced.title,
      problemContext: balanced.problemContext,
      testedSkills: balanced.testedSkillsJson,
    }).formatLabel,
    "Kod okuma ve debugging"
  );
  assert.ok(/filter|filtre|dashboard|state|API response|loading|error|stale/i.test(payload));
  assert.equal(/Senior Review|Senior Teknik Liderlik|feedback verirdin/i.test(payload), false);
  assertNoForbidden(
    payload,
    [/CRM/i, /ledger/i, /rollback/i, /reconciliation/i, /transaction state/i],
    "Frontend SaaS Junior leaked senior or wrong-sector content"
  );
}

function assertDatabaseOperationsDbaScenarioSeparation() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      companyName: "Sigortam.net",
      roleFamily: "DevOps/Platform",
      sector: "InsurTech / Online sigorta pazaryeri",
      seniority: "Junior",
      jobTitle: "Junior Database Administrator",
      jobPostText:
        "PostgreSQL, Oracle Database, Patroni, PgBouncer, HAProxy, Prometheus, Grafana, backup/recovery ve replication süreçleri.",
      firstMonthResponsibilities:
        "PostgreSQL ortamlarının günlük operasyonunu destekler; monitoring, backup/recovery ve log analizi yapar.",
      mustHaveSkills: [
        "PostgreSQL administration",
        "Linux ortamı",
        "Backup/recovery temelleri",
      ],
      niceToHaveSkills: ["Patroni", "PgBouncer", "HAProxy", "Prometheus/Grafana"],
      criticalSkillAreas: [
        "Monitoring ve alarm triage",
        "Backup / recovery doğrulama",
      ],
      scenarioPreference: "Debugging senaryosu",
    })
  );
  const fast = suggestions.find((item) => item.variant === "FAST")!;
  const balanced = suggestions.find((item) => item.variant === "BALANCED")!;
  const differentiating = suggestions.find(
    (item) => item.variant === "DIFFERENTIATING"
  )!;
  const payload = scenarioPayloadText(balanced);
  const display = deriveScenarioTaxonomy({
    roleFamily: "DevOps/Platform",
    jobTitle: "Junior Database Administrator",
    scenarioType: balanced.scenarioType,
    title: balanced.title,
    problemContext: balanced.problemContext,
    candidateTask: balanced.candidateTask,
    testedSkills: balanced.testedSkillsJson,
    measuredSkillAreas: balanced.measuredSkillAreasJson,
    supportingSkills: balanced.supportingSkillsJson,
  });
  const fastDomains = deriveScenarioDomains({
    scenarioType: fast.scenarioType,
    scenarioTitle: fast.title,
    problemContext: fast.problemContext,
    candidateTask: fast.candidateTask,
    reportedSymptoms: fast.reportedProblemJson,
    responseAreas: fast.answerFieldsJson,
    strongSignals: fast.expectedStrongSignalsJson,
    testedSkills: fast.testedSkillsJson,
    measuredSkillAreas: fast.measuredSkillAreasJson,
  });
  const balancedDomains = deriveScenarioDomains({
    scenarioType: balanced.scenarioType,
    scenarioTitle: balanced.title,
    problemContext: balanced.problemContext,
    candidateTask: balanced.candidateTask,
    reportedSymptoms: balanced.reportedProblemJson,
    responseAreas: balanced.answerFieldsJson,
    strongSignals: balanced.expectedStrongSignalsJson,
    testedSkills: balanced.testedSkillsJson,
    measuredSkillAreas: balanced.measuredSkillAreasJson,
  });
  const differentiatingDomains = deriveScenarioDomains({
    scenarioType: differentiating.scenarioType,
    scenarioTitle: differentiating.title,
    problemContext: differentiating.problemContext,
    candidateTask: differentiating.candidateTask,
    reportedSymptoms: differentiating.reportedProblemJson,
    responseAreas: differentiating.answerFieldsJson,
    strongSignals: differentiating.expectedStrongSignalsJson,
    testedSkills: differentiating.testedSkillsJson,
    measuredSkillAreas: differentiating.measuredSkillAreasJson,
  });

  assert.equal(balanced.scenarioType, "Operasyonel incident incelemesi");
  assert.equal(display.formatLabel, "Operasyonel incident incelemesi");
  assert.ok(
    fastDomains.domainTags.some((tag) => /locking|blocking/i.test(tag)),
    "DBA fast scenario should expose transaction locking domain tags"
  );
  assert.ok(
    balancedDomains.domainTags.some((tag) => /backup|restore|data integrity/i.test(tag)),
    "DBA balanced scenario should expose backup/recovery domain tags"
  );
  assert.ok(
    differentiatingDomains.domainTags.some((tag) => /replication|patroni|ha/i.test(tag)),
    "DBA differentiating scenario should expose replication/HA/Patroni domain tags"
  );
  assert.equal(
    differentiatingDomains.domainTags.some((tag) => /Restore validation/i.test(tag)),
    false,
    "Replication scenario should not inherit backup restore validation tags"
  );
  assert.notDeepEqual(fastDomains.domainTags, balancedDomains.domainTags);
  assert.notDeepEqual(balancedDomains.domainTags, differentiatingDomains.domainTags);
  assert.ok(/Monitoring alarmı.*transaction lock/i.test(fast.title));
  assert.ok(/Backup doğrulama/i.test(balanced.title));
  assert.ok(/HA cluster|kök neden/i.test(differentiating.title));
  assert.ok(/PostgreSQL|backup|recovery|Patroni|HA|metric|log/i.test(payload));
  assert.equal(
    /Debugging senaryosu/i.test(balanced.scenarioType),
    false,
    "DBA firm-facing scenario type should not be generic debugging"
  );
  assert.ok(
    balanced.answerFieldsJson.includes("Kanıt sırası / doğrulama yaklaşımı"),
    "DBA answer fields should emphasize evidence order"
  );
}

function assertDataAndSupportTaxonomyMappings() {
  const dataSuggestions = generateScenarioSuggestions(
    makeAnalysis({
      roleFamily: "Data Analyst",
      sector: "SaaS",
      seniority: "Junior",
      jobTitle: "Junior Data Analyst",
      mustHaveSkills: ["SQL", "Metric definition", "Event tracking"],
    })
  );
  const data = dataSuggestions.find((item) => item.variant === "BALANCED")!;
  assert.equal(
    deriveScenarioTaxonomy({
      roleFamily: "Data Analyst",
      scenarioType: data.scenarioType,
      title: data.title,
      problemContext: data.problemContext,
      testedSkills: data.testedSkillsJson,
    }).formatLabel,
    "Veri / metrik analizi"
  );

  const supportSuggestions = generateScenarioSuggestions(
    makeAnalysis({
      roleFamily: "Technical Support",
      sector: "SaaS",
      seniority: "Junior",
      jobTitle: "Technical Support Specialist",
      mustHaveSkills: ["Customer support", "API evidence", "Log analysis"],
    })
  );
  const support = supportSuggestions.find((item) => item.variant === "BALANCED")!;
  assert.equal(support.scenarioType, "Müşteri / destek vakası incelemesi");
  assert.equal(
    deriveScenarioTaxonomy({
      roleFamily: "Technical Support",
      scenarioType: support.scenarioType,
      title: support.title,
      problemContext: support.problemContext,
      testedSkills: support.testedSkillsJson,
    }).formatLabel,
    "Müşteri / destek vakası incelemesi"
  );
}

function assertFullstackEcommerceMid() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      roleFamily: "Fullstack",
      sector: "E-commerce",
      seniority: "Mid",
      jobTitle: "Fullstack Developer",
      mustHaveSkills: ["React", "REST API", "PostgreSQL"],
    })
  );
  const balanced = suggestions.find((item) => item.variant === "BALANCED")!;
  const combined = [
    balanced.title,
    balanced.problemContext,
    balanced.candidateTask,
    ...balanced.reportedProblemJson,
  ].join(" ");

  assert.equal(balanced.scenarioMode, "STANDARD_SCENARIO");
  assert.ok(/ödeme|order|status|UI|API|DB/i.test(combined));
  assert.equal(balanced.templateId, "fullstack-ecommerce-mid-order-status-v2");
}

function assertFullstackSaasSeniorStillSpecific() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      roleFamily: "Fullstack",
      sector: "SaaS",
      seniority: "Senior",
      jobTitle: "Senior Fullstack Developer",
      mustHaveSkills: ["React", "REST API", "System design"],
    })
  );
  const balanced = suggestions.find((item) => item.variant === "BALANCED")!;
  const payload = scenarioPayloadText(balanced);

  assert.equal(balanced.scenarioMode, "SENIOR_REVIEW_SIMULATION");
  assert.equal(balanced.templateId, "fullstack-saas-senior-review-v2");
  assert.ok(/billing plan|permission|feature flag|source of truth|migration|rollback/i.test(payload));
}

function assertSeniorFallbackSafety() {
  const suggestions = generateScenarioSuggestions(
    makeAnalysis({
      roleFamily: "Fullstack",
      sector: "Unknown",
      seniority: "Senior",
      jobTitle: "Senior Fullstack Engineer",
      mustHaveSkills: ["React", "REST API", "System design"],
    })
  );

  assert.ok(
    suggestions.every(
      (suggestion) => suggestion.scenarioMode === "SENIOR_REVIEW_SIMULATION"
    )
  );
  assert.ok(
    suggestions.every((suggestion) =>
      suggestion.scenarioType.includes("Senior")
    )
  );
  assert.ok(
    suggestions.every((suggestion) =>
      suggestion.answerFieldsJson.includes(
        "Junior/Mid geliştiriciye nasıl feedback verirdin?"
      )
    )
  );
}

function assertDefaultAndAiSuggestionSourcesCanCoexist() {
  const dbSource = readFileSync("lib/scenario-suggestions-db.ts", "utf8");
  const schemaSource = readFileSync("prisma/schema.prisma", "utf8");
  assert.ok(
    schemaSource.includes("@@unique([jobAnalysisId, source, variant])"),
    "Scenario suggestions should be unique per source so DEFAULT and AI sets can coexist"
  );
  assert.ok(
    dbSource.includes('source: "DEFAULT"'),
    "Deterministic suggestions should be persisted as DEFAULT source"
  );
  assert.ok(
    dbSource.includes('source: "AI"'),
    "AI suggestions should be persisted as AI source"
  );
  assert.ok(
    dbSource.includes("sortScenarioSuggestionSources"),
    "Suggestion listing should sort DEFAULT and AI sources predictably"
  );
}

assertBackendTelecomSenior();
assertBackendFintechSeniorNoTelecomLeak();
assertBackendTelecomMid();
assertBackendLogisticsMidNoTelecomLeak();
assertDatabaseOperationsDbaScenarioSeparation();
assertFrontendGamingMid();
assertFrontendSaasJuniorNoRegression();
assertFullstackEcommerceMid();
assertFullstackSaasSeniorStillSpecific();
assertSeniorFallbackSafety();
assertDataAndSupportTaxonomyMappings();
assertDefaultAndAiSuggestionSourcesCanCoexist();

console.log("scenario-engine-v2-registry.test.ts passed");

function scenarioPayloadText(suggestion: ReturnType<typeof generateScenarioSuggestions>[number]) {
  return [
    suggestion.title,
    suggestion.scenarioType,
    suggestion.companyContext,
    suggestion.problemContext,
    suggestion.candidateTask,
    suggestion.rubricProfile,
    suggestion.templateId ?? "",
    suggestion.seniorReviewCaseJson
      ? JSON.stringify(suggestion.seniorReviewCaseJson)
      : "",
    ...suggestion.reportedProblemJson,
    ...suggestion.answerFieldsJson,
    ...suggestion.followUpQuestionsJson,
    ...suggestion.expectedStrongSignalsJson,
    ...suggestion.weakSignalsJson,
    ...suggestion.testedSkillsJson,
    ...suggestion.supportingSkillsJson,
  ].join("\n");
}

function assertNoForbidden(
  payload: string,
  forbiddenPatterns: RegExp[],
  message: string
) {
  for (const pattern of forbiddenPatterns) {
    assert.equal(pattern.test(payload), false, `${message}: ${pattern}`);
  }
}
