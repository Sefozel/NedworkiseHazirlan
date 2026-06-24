import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import { buildJobAnalysis, jobAnalysisInputSchema } from "../lib/job-analysis";
import {
  buildJobAnalysisCreateData,
  JOB_ANALYSIS_CREATE_FIELD_ALLOWLIST,
  sanitizeJobAnalysisCreateData,
} from "../lib/job-analysis-create-data";
import { canUseImportedCompanyContextOverride } from "../lib/job-post-import/context-override";
import { generateScenarioSuggestions } from "../lib/scenario-engine";
import {
  deriveScenarioDomains,
  deriveScenarioTaxonomy,
} from "../lib/scenario-taxonomy";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";
import {
  appendPracticalHiringNotes,
  emptyImportReviewAnswerState,
  formatSalaryRange,
  getImportFieldEditValue,
  getImportFieldVisibleActions,
  getImportFieldVisibleStatus,
  listFromImportEditValue,
  parseImportFieldDraft,
  serializeImportFieldValue,
  shouldShowMissingFieldEditor,
  stringFromImportEditValue,
  validateSalaryRange,
  type ImportFieldEdits,
  type ImportReviewAnswerState,
} from "../lib/job-post-import/review-state";

const juniorDbaJobPost = `
As the first and largest insurance marketplace in Turkey, Sigortam.net currently
cooperates with 25+ insurance companies to serve 10+ million customers and this
is just the beginning. Our culture values ownership, humility, data-driven
decisions and a growth mindset.

Position: Junior Database Administrator

We are looking for a Junior Database Administrator to join our data platform
operations team. The role supports PostgreSQL and Oracle Database operations,
monitoring, backup controls, replication health checks and incident triage with
senior team guidance.

Responsibilities
- Monitor PostgreSQL database health, Prometheus alerts and Grafana dashboards.
- Review database logs and help investigate slow queries, locks and replication lag.
- Support backup and recovery checks with the senior DBA team.
- Help maintain Patroni, PgBouncer and HAProxy based high availability setups.
- Document findings clearly and escalate risks when production impact is possible.

Requirements
- 1-2 years of experience or strong internship experience in database operations.
- Basic PostgreSQL and SQL knowledge.
- Familiarity with Linux command line and Git.
- Ability to read and understand technical documentation in English.
- Clear written communication and willingness to learn operational discipline.

Preferred qualifications
- Exposure to Oracle Database.
- Awareness of Patroni, PgBouncer, HAProxy, Prometheus or Grafana.
- Interest in backup/recovery, monitoring and performance troubleshooting.
`;

const analysis = analyzeJobPostText(juniorDbaJobPost, {
  currentCompanyName: "nedwork",
});

function collectSourceSnippets(value: unknown, snippets: string[] = []) {
  if (!value || typeof value !== "object") return snippets;
  const record = value as Record<string, unknown>;
  if (typeof record.sourceSnippet === "string") {
    snippets.push(record.sourceSnippet);
  }
  for (const child of Object.values(record)) {
    collectSourceSnippets(child, snippets);
  }
  return snippets;
}

function normalizeSourceText(value: string) {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr-TR");
}

assert.equal(analysis.company.name.value, "Sigortam.net");
assert.ok(
  analysis.warnings.companyMismatchWarnings.some((warning) =>
    /Sigortam\.net.*nedwork/i.test(warning)
  ),
  "Different logged-in company name should produce mismatch warning"
);
assert.equal(
  canUseImportedCompanyContextOverride({
    companyProfileId: "normal-company",
    companyName: "NormalCo",
  }),
  false,
  "Normal company accounts should not be allowed to use imported company-name override by default"
);
assert.equal(
  canUseImportedCompanyContextOverride({
    companyProfileId: "nedwork-demo",
    companyName: "Nedwork",
  }),
  true,
  "Nedwork internal/demo account can use import context override in development/test without changing tenant ownership"
);
assert.equal(
  analysis.company.sector.value,
  "InsurTech / Online sigorta pazaryeri"
);
assert.equal(
  analysis.prefill.sector,
  "Fintech",
  "InsurTech import context should canonicalize to the closest available controlled sector, not SaaS"
);
assert.equal(
  analysis.importContext.originalSectorLabel,
  "InsurTech / Online sigorta pazaryeri"
);
assert.equal(analysis.importContext.canonicalSector, "Fintech");
assert.match(
  analysis.importContext.sectorMappingReason ?? "",
  /Fintech|InsurTech/i
);
assert.equal(analysis.company.productContext.value, "Online sigorta pazaryeri");
assert.equal(analysis.prefill.productType, "Online sigorta pazaryeri");
assert.match(
  analysis.prefill.companyDescription ?? "",
  /InsurTech platformudur/i
);
assert.doesNotMatch(
  analysis.prefill.companyDescription ?? "",
  /As the first and largest insurance marketplace/i,
  "Company description should be normalized, not raw job post copy"
);

assert.equal(analysis.role.title.value, "Junior Database Administrator");
assert.equal(analysis.role.family.value, "DevOps/Platform");
assert.equal(analysis.prefill.roleFamily, "DevOps/Platform");
assert.equal(analysis.role.specialization.value, "Database Administration / DBA");
assert.equal(analysis.role.seniority.value, "Junior");
assert.ok(
  analysis.warnings.seniorityWarnings.some((warning) => /junior\+/i.test(warning)),
  "Junior DBA fixture should produce junior+ complexity warning"
);

for (const technology of [
  "PostgreSQL",
  "Oracle Database",
  "Patroni",
  "PostgreSQL Streaming Replication",
  "Linux",
  "PgBouncer",
  "HAProxy",
  "Prometheus",
  "Grafana",
  "Git",
]) {
  assert.ok(
    analysis.technologies.value?.includes(technology),
    `Expected technology extraction for ${technology}`
  );
}

assert.ok(
  (analysis.requiredQualifications.value ?? []).includes(
    "PostgreSQL administration"
  )
);
assert.ok(
  (analysis.requiredQualifications.value ?? []).includes(
    "SQL ve ilişkisel veritabanı temelleri"
  )
);
assert.ok(
  (analysis.requiredQualifications.value ?? []).includes("Linux ortamı")
);
assert.ok(
  (analysis.requiredQualifications.value ?? []).includes(
    "Teknik dokümantasyon okuyabilme"
  ),
  "Required qualifications should be normalized skill labels"
);
assert.ok(
  (analysis.preferredQualifications.value ?? []).includes(
    "Monitoring/observability"
  )
);
assert.ok(
  (analysis.preferredQualifications.value ?? []).includes(
    "Oracle Database administration basics"
  ),
  "Preferred qualifications should be normalized skill labels"
);
assert.doesNotMatch(
  analysis.prefill.mustHaveSkillsText ?? "",
  /Experience working|Ability to read/i,
  "Must-have field should not receive raw requirement sentences"
);

assert.equal(analysis.language.englishRequired.value, true);
assert.match(
  analysis.language.englishRequired.sourceSnippet ?? "",
  /technical documentation in English/i
);
assert.equal(analysis.prefill.englishModuleEnabled, true);
assert.ok(
  analysis.prefill.englishModuleUseCases?.includes(
    "Teknik dokümanları anlayabilsin"
  )
);

assert.equal(analysis.practical.salaryRange.value, null);
assert.equal(analysis.practical.salaryRange.confidence, "MISSING");
assert.equal(analysis.practical.location.value, null);
assert.equal(analysis.practical.location.confidence, "MISSING");
assert.equal(analysis.practical.workModel.value, null);
assert.equal(analysis.practical.workModel.confidence, "MISSING");
assert.equal(analysis.practical.onCallOrShift.value, null);
assert.equal(analysis.practical.onCallOrShift.confidence, "MISSING");

assert.ok(
  analysis.warnings.missingFields.includes("Lokasyon"),
  "Missing fields should include location"
);
assert.ok(
  analysis.warnings.missingFields.includes("Çalışma modeli"),
  "Missing fields should include work model"
);
assert.ok(
  analysis.warnings.missingFields.includes("Maaş aralığı"),
  "Missing fields should include salary"
);

for (const forbiddenInventedValue of [
  analysis.practical.salaryRange.value,
  analysis.practical.location.value,
  analysis.practical.workModel.value,
]) {
  assert.equal(
    forbiddenInventedValue,
    null,
    "Parser must not invent salary/location/work model"
  );
}

assert.ok(
  (analysis.nedaSuggestions.scenarioDomains.value ?? []).some((domain) =>
    /replication|backup|monitoring|locking|log/i.test(domain)
  ),
  "Scenario domain suggestions should stay in DBA operations context"
);
assert.equal(analysis.prefill.seniority, "Junior");
assert.equal(analysis.prefill.scenarioPreference, "Debugging senaryosu");
assert.equal(analysis.prefill.wantsCustomScenario, false);
assert.equal(analysis.prefill.customScenarioText, "");

assert.match(
  analysis.prefill.jobPostText ?? "",
  /PostgreSQL veritabanı ortamlarının günlük operasyonu/i
);
assert.doesNotMatch(
  analysis.prefill.jobPostText ?? "",
  /As the first and largest insurance marketplace/i,
  "Job summary should be role-focused, not mixed with company marketing copy"
);
assert.match(
  analysis.prefill.firstMonthResponsibilities ?? "",
  /PostgreSQL ortamlarının günlük operasyonunu destekler/i
);
assert.match(
  analysis.prefill.firstMonthResponsibilities ?? "",
  /Backup\/recovery süreçlerinde doğrulama ve destek sağlar/i
);
assert.match(
  analysis.prefill.successDefinition ?? "",
  /monitoring\/log sinyallerini doğru sıraya koyar/i
);
assert.match(
  analysis.prefill.realBusinessProblems ?? "",
  /replication\/HA davranışı/i
);

const highConfidenceFields = [
  analysis.company.name,
  analysis.role.title,
  analysis.technologies,
  analysis.requiredQualifications,
  analysis.preferredQualifications,
  analysis.language.englishRequired,
].filter((field) => field.confidence === "HIGH");

for (const field of highConfidenceFields) {
  assert.ok(
    field.sourceSnippet,
    `High-confidence field should include source snippet: ${JSON.stringify(field)}`
  );
}

const sourceSnippets = collectSourceSnippets(analysis);
const normalizedJobPost = normalizeSourceText(juniorDbaJobPost);
for (const snippet of sourceSnippets) {
  assert.ok(
    normalizedJobPost.includes(normalizeSourceText(snippet.replace(/\.\.\.$/, ""))),
    `Source snippet must come from the raw job post text: ${snippet}`
  );
}
for (const leakedPromptPhrase of [
  /Junior Database Administrator gibi bir rolde firma şu kararsızlığı yaşayabilir/i,
  /Monitoring, backup, HA, Patroni gibi alanları.*senaryo tipi gibi gösterme/i,
  /Sigortam\.net Junior DBA ilanını import et/i,
]) {
  assert.equal(
    sourceSnippets.some((snippet) => leakedPromptPhrase.test(snippet)),
    false,
    `Prompt/instruction phrase should not leak into sourceSnippet: ${leakedPromptPhrase}`
  );
}

const englishLanguageOnlyAnalysis = analyzeJobPostText(
  juniorDbaJobPost.replace(
    "- Ability to read and understand technical documentation in English.",
    "- Clear written documentation habits for operational handover."
  )
);
assert.equal(
  englishLanguageOnlyAnalysis.language.englishRequired.value,
  true,
  "Mostly English job post language should recommend English role fit even without an explicit English requirement"
);
assert.match(
  englishLanguageOnlyAnalysis.language.englishRequired.reason ?? "",
  /büyük bölümü İngilizce/i
);
assert.ok(
  englishLanguageOnlyAnalysis.language.englishUseCases.value?.includes(
    "Teknik dokümanları anlayabilsin"
  )
);
assert.ok(
  englishLanguageOnlyAnalysis.language.englishUseCases.value?.includes(
    "Kısa teknik açıklama yazabilsin"
  )
);
assert.equal(
  englishLanguageOnlyAnalysis.language.recommendedIntensity.value,
  "SHORT"
);

assert.ok(
  (analysis.nedaSuggestions.scenarioDomains.value ?? []).length > 0,
  "Scenario suggestions should be present but remain suggestions"
);

const emptyReview = emptyImportReviewAnswerState();
assert.equal(
  shouldShowMissingFieldEditor(emptyReview, "Lokasyon"),
  false,
  "Leave-empty default should not open field editor"
);

const filledReview: ImportReviewAnswerState = {
  missingChoices: {
    Lokasyon: "fill",
    "Çalışma modeli": "fill",
    "Maaş aralığı": "fill",
    "Başlama tarihi": "fill",
    "On-call / nöbet": "fill",
  },
  practicalValues: {
    location: "İstanbul, Türkiye",
    workModel: "Hibrit",
    salaryMin: "100000",
    salaryMax: "150000",
    salaryCurrency: "TRY",
    availability: "2 hafta içinde",
    onCallOrShift: "Belirsiz",
  },
};

assert.equal(
  shouldShowMissingFieldEditor(filledReview, "Lokasyon"),
  true,
  "Fill choice should open field editor"
);
assert.equal(
  formatSalaryRange(filledReview.practicalValues),
  "100.000–150.000 TRY",
  "Min/max/currency salary should format for transfer"
);
assert.equal(validateSalaryRange(filledReview.practicalValues), null);

const invalidSalaryReview: ImportReviewAnswerState = {
  ...filledReview,
  practicalValues: {
    ...filledReview.practicalValues,
    salaryMin: "200000",
    salaryMax: "150000",
  },
};
assert.match(
  validateSalaryRange(invalidSalaryReview.practicalValues) ?? "",
  /Minimum maaş maksimumdan büyük olamaz/,
  "Min > max should produce validation warning"
);

const minOnlySalary = formatSalaryRange({
  salaryMin: "100000",
  salaryCurrency: "TRY",
});
assert.equal(minOnlySalary, "100.000 TRY+");

const maxOnlySalary = formatSalaryRange({
  salaryMax: "150000",
  salaryCurrency: "TRY",
});
assert.equal(maxOnlySalary, "150.000 TRY'ye kadar");

const transferredSummary = appendPracticalHiringNotes(
  analysis.prefill.jobPostText,
  filledReview
);
assert.match(transferredSummary, /Lokasyon: İstanbul, Türkiye/);
assert.match(transferredSummary, /Çalışma modeli: Hibrit/);
assert.match(transferredSummary, /Maaş aralığı: 100\.000–150\.000 TRY/);
assert.match(transferredSummary, /Başlama tarihi: 2 hafta içinde/);
assert.match(
  transferredSummary,
  /Mesai dışı nöbet \/ alarm sorumluluğu: Belirsiz/
);
assert.doesNotMatch(
  transferredSummary,
  /On-call \/ nöbet/,
  "User-facing practical notes should use the clearer Turkish on-call label"
);

const leaveEmptyReview: ImportReviewAnswerState = {
  missingChoices: { Lokasyon: "leave" },
  practicalValues: {},
};
assert.equal(
  shouldShowMissingFieldEditor(leaveEmptyReview, "Lokasyon"),
  false,
  "Leave empty choice should keep editor closed and not block flow"
);
assert.equal(
  appendPracticalHiringNotes(analysis.prefill.jobPostText, leaveEmptyReview),
  analysis.prefill.jobPostText,
  "Leave empty choice should not add practical notes"
);

const parsedJobAnalysisInput = jobAnalysisInputSchema.safeParse({
  ...analysis.prefill,
  techStack: analysis.prefill.techStackText?.split(",").map((item) => item.trim()),
  mustHaveSkills: analysis.prefill.mustHaveSkillsText
    ?.split(",")
    .map((item) => item.trim()),
  niceToHaveSkills: analysis.prefill.niceToHaveSkillsText
    ?.split(",")
    .map((item) => item.trim()),
  practicalHiringInfo: {
    location: "İstanbul",
    workModel: "Hibrit",
    salaryMin: "100000",
    salaryMax: "150000",
    salaryCurrency: "TRY",
    startDateType: "2 hafta içinde",
    startDate: "",
    onCallExpectation: "Belirsiz",
  },
});
if (!parsedJobAnalysisInput.success) {
  throw parsedJobAnalysisInput.error;
}
assert.equal(
  parsedJobAnalysisInput.success,
  true,
  "Manual/import job-analysis submit schema should preserve practical hiring info"
);
assert.equal(parsedJobAnalysisInput.data.practicalHiringInfo.salaryMin, 100000);
assert.equal(parsedJobAnalysisInput.data.practicalHiringInfo.salaryMax, 150000);
assert.equal(
  Object.prototype.hasOwnProperty.call(
    parsedJobAnalysisInput.data,
    "reviewStatus"
  ),
  false,
  "Submit schema should not carry UI review metadata"
);

const { analysisOutput, scenarioBrief } = buildJobAnalysis(
  parsedJobAnalysisInput.data
);
assert.equal(
  analysisOutput.recommendedScenarioType,
  "Operasyonel incident incelemesi",
  "DBA Step 4/output should expose role-aware scenario format instead of generic debugging"
);
assert.equal(
  scenarioBrief.recommendedScenarioType,
  "Operasyonel incident incelemesi",
  "Scenario brief should carry the same role-aware scenario format"
);
assert.equal(
  scenarioBrief.scenarioPreference,
  "Debugging senaryosu",
  "Internal scenarioPreference compatibility can stay on the existing safe value"
);
assert.match(
  analysisOutput.scenarioBriefText,
  /log\/metric|eskalasyon|backup\/recovery|HA\/Patroni/i,
  "Scenario brief text should explain DBA operational evidence/domain focus"
);
for (const supportingTool of [
  "Oracle Database",
  "Linux",
  "PgBouncer",
  "HAProxy",
  "Prometheus",
  "Grafana",
  "Git",
]) {
  assert.ok(
    analysis.prefill.techStackText?.includes(supportingTool) ||
      analysisOutput.supportingSkillRecommendations.includes(supportingTool),
    `DBA supporting/tools context should preserve ${supportingTool}`
  );
}
const prismaCreateData = buildJobAnalysisCreateData({
  companyProfileId: "company_profile_test",
  input: parsedJobAnalysisInput.data,
  analysisOutput,
  scenarioBrief,
});
const createFieldAllowlist = new Set<string>(JOB_ANALYSIS_CREATE_FIELD_ALLOWLIST);

for (const key of Object.keys(prismaCreateData)) {
  assert.ok(
    createFieldAllowlist.has(key),
    `Prisma create payload should only contain allowlisted JobAnalysis fields: ${key}`
  );
}

for (const forbiddenRootField of [
  "practicalHiringInfo",
  "roleSpecialization",
  "scenarioFocusNote",
  "importContext",
  "importReviewState",
  "reviewStatus",
  "confidence",
  "sourceSnippet",
  "needsHumanReview",
]) {
  assert.equal(
    Object.prototype.hasOwnProperty.call(prismaCreateData, forbiddenRootField),
    false,
    `${forbiddenRootField} should not be sent as a root Prisma create field`
  );
}

assert.equal(
  JSON.parse(String(prismaCreateData.practicalHiringInfoJson)).salaryMin,
  100000,
  "Practical hiring info should be persisted under practicalHiringInfoJson"
);
assert.equal(
  JSON.parse(String(prismaCreateData.practicalHiringInfoJson)).salaryMax,
  150000,
  "Practical hiring salary max should be persisted as a number"
);
const staleClientCreateData = buildJobAnalysisCreateData({
  companyProfileId: "company_profile_test",
  input: parsedJobAnalysisInput.data,
  analysisOutput,
  scenarioBrief,
  supportsPracticalHiringInfoJson: false,
});
assert.equal(
  Object.prototype.hasOwnProperty.call(
    staleClientCreateData,
    "practicalHiringInfoJson"
  ),
  false,
  "Create payload should omit practicalHiringInfoJson when the generated Prisma client does not expose it"
);
assert.deepEqual(
  sanitizeJobAnalysisCreateData({
    jobTitle: "Junior DBA",
    reviewStatus: "Firma onayladı",
    confidence: "HIGH",
    sourceSnippet: "Position: Junior Database Administrator",
    practicalHiringInfo: { location: "İstanbul" },
  }),
  { jobTitle: "Junior DBA" },
  "Create data sanitizer should drop UI review/provenance fields"
);

const dbaScenarioSuggestions = generateScenarioSuggestions({
  id: "import-fixture",
  companyProfileId: "company-fixture",
  companyName: analysis.prefill.companyName,
  sector: analysis.prefill.sector,
  productType: analysis.prefill.productType,
  targetUsers: analysis.prefill.targetUsers,
  companyDescription: analysis.prefill.companyDescription,
  realBusinessProblems: analysis.prefill.realBusinessProblems,
  jobTitle: analysis.prefill.jobTitle,
  roleFamily: analysis.prefill.roleFamily,
  seniority: analysis.prefill.seniority,
  jobPostText: analysis.prefill.jobPostText,
  firstMonthResponsibilities: analysis.prefill.firstMonthResponsibilities,
  successDefinition: analysis.prefill.successDefinition,
  techStack: parsedJobAnalysisInput.data.techStack,
  mustHaveSkills: parsedJobAnalysisInput.data.mustHaveSkills,
  niceToHaveSkills: parsedJobAnalysisInput.data.niceToHaveSkills,
  criticalSkillAreas: parsedJobAnalysisInput.data.criticalSkillAreas,
  evaluationPriorities: parsedJobAnalysisInput.data.evaluationPriorities,
  analysisDepth: parsedJobAnalysisInput.data.analysisDepth,
  candidateTimeLimit: parsedJobAnalysisInput.data.candidateTimeLimit,
  scenarioPreference: parsedJobAnalysisInput.data.scenarioPreference,
  wantsCustomScenario: parsedJobAnalysisInput.data.wantsCustomScenario,
  customScenarioText: parsedJobAnalysisInput.data.customScenarioText,
  customScenarioGoal: parsedJobAnalysisInput.data.customScenarioGoal,
  englishModuleEnabled: parsedJobAnalysisInput.data.englishModuleEnabled,
  englishModuleUseCases: parsedJobAnalysisInput.data.englishModuleUseCases,
  englishModuleIntensity: parsedJobAnalysisInput.data.englishModuleIntensity,
  englishScoreImpact: parsedJobAnalysisInput.data.englishScoreImpact,
  voiceInterviewLanguageMode:
    parsedJobAnalysisInput.data.voiceInterviewLanguageMode,
  practicalHiringInfo: parsedJobAnalysisInput.data.practicalHiringInfo,
  analysisOutput,
  scenarioBrief,
  aiScenarioGenerationCount: 0,
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
} as SavedJobAnalysis);
const dbaBalancedScenario = dbaScenarioSuggestions.find(
  (suggestion) => suggestion.variant === "BALANCED"
)!;
const dbaFastScenario = dbaScenarioSuggestions.find(
  (suggestion) => suggestion.variant === "FAST"
)!;
const dbaDifferentiatingScenario = dbaScenarioSuggestions.find(
  (suggestion) => suggestion.variant === "DIFFERENTIATING"
)!;
const dbaScenarioDisplay = deriveScenarioTaxonomy({
  roleFamily: analysis.prefill.roleFamily,
  jobTitle: analysis.prefill.jobTitle,
  scenarioType: dbaBalancedScenario.scenarioType,
  title: dbaBalancedScenario.title,
  problemContext: dbaBalancedScenario.problemContext,
  candidateTask: dbaBalancedScenario.candidateTask,
  testedSkills: dbaBalancedScenario.testedSkillsJson,
  measuredSkillAreas: dbaBalancedScenario.measuredSkillAreasJson,
  supportingSkills: dbaBalancedScenario.supportingSkillsJson,
});
assert.equal(
  dbaScenarioDisplay.formatLabel,
  "Operasyonel incident incelemesi",
  "DBA import should produce role-aware operational incident format"
);
assert.equal(
  /Debugging senaryosu/i.test(dbaBalancedScenario.scenarioType),
  false,
  "DBA scenario card main label should not be generic debugging"
);
const dbaFastDomains = deriveScenarioDomains({
  scenarioType: dbaFastScenario.scenarioType,
  scenarioTitle: dbaFastScenario.title,
  problemContext: dbaFastScenario.problemContext,
  candidateTask: dbaFastScenario.candidateTask,
  reportedSymptoms: dbaFastScenario.reportedProblemJson,
  responseAreas: dbaFastScenario.answerFieldsJson,
  strongSignals: dbaFastScenario.expectedStrongSignalsJson,
  testedSkills: dbaFastScenario.testedSkillsJson,
  measuredSkillAreas: dbaFastScenario.measuredSkillAreasJson,
});
const dbaBalancedDomains = deriveScenarioDomains({
  scenarioType: dbaBalancedScenario.scenarioType,
  scenarioTitle: dbaBalancedScenario.title,
  problemContext: dbaBalancedScenario.problemContext,
  candidateTask: dbaBalancedScenario.candidateTask,
  reportedSymptoms: dbaBalancedScenario.reportedProblemJson,
  responseAreas: dbaBalancedScenario.answerFieldsJson,
  strongSignals: dbaBalancedScenario.expectedStrongSignalsJson,
  testedSkills: dbaBalancedScenario.testedSkillsJson,
  measuredSkillAreas: dbaBalancedScenario.measuredSkillAreasJson,
});
const dbaDifferentiatingDomains = deriveScenarioDomains({
  scenarioType: dbaDifferentiatingScenario.scenarioType,
  scenarioTitle: dbaDifferentiatingScenario.title,
  problemContext: dbaDifferentiatingScenario.problemContext,
  candidateTask: dbaDifferentiatingScenario.candidateTask,
  reportedSymptoms: dbaDifferentiatingScenario.reportedProblemJson,
  responseAreas: dbaDifferentiatingScenario.answerFieldsJson,
  strongSignals: dbaDifferentiatingScenario.expectedStrongSignalsJson,
  testedSkills: dbaDifferentiatingScenario.testedSkillsJson,
  measuredSkillAreas: dbaDifferentiatingScenario.measuredSkillAreasJson,
});
assert.ok(
  dbaFastDomains.domainTags.some((tag) => /locking|blocking/i.test(tag)),
  "Transaction lock scenario should expose locking/blocking domain tags"
);
assert.ok(
  dbaFastDomains.domainTags.some((tag) => /monitoring|alarm/i.test(tag)),
  "Transaction lock scenario should expose monitoring/alarm domain tags"
);
assert.ok(
  dbaDifferentiatingDomains.domainTags.some((tag) => /replication|patroni|ha/i.test(tag)),
  "Replication lag scenario should expose replication/HA/Patroni domain tags"
);
assert.equal(
  dbaDifferentiatingDomains.domainTags.some((tag) => /restore validation/i.test(tag)),
  false,
  "Replication lag scenario should not carry restore validation as its main domain tag"
);
assert.ok(
  dbaBalancedDomains.domainTags.some((tag) => /backup|restore|data integrity/i.test(tag)),
  "Backup scenario should expose backup/restore/data-integrity domain tags"
);
assert.notDeepEqual(
  dbaFastDomains.domainTags,
  dbaBalancedDomains.domainTags,
  "Scenario cards should not be forced into the same domain tag list"
);
assert.notDeepEqual(
  dbaBalancedDomains.domainTags,
  dbaDifferentiatingDomains.domainTags,
  "Backup and replication scenarios should have different domain tag lists"
);

const invalidSubmitSalary = jobAnalysisInputSchema.safeParse({
  ...parsedJobAnalysisInput.data,
  practicalHiringInfo: {
    ...parsedJobAnalysisInput.data.practicalHiringInfo,
    salaryMin: "200000",
    salaryMax: "150000",
  },
});
assert.equal(invalidSubmitSalary.success, false);
assert.match(
  invalidSubmitSalary.success
    ? ""
    : invalidSubmitSalary.error.issues.map((issue) => issue.message).join(" "),
  /Minimum maaş maksimumdan büyük olamaz/,
  "Submit schema should reject min > max salary"
);

const editedFields: ImportFieldEdits = {
  "company.companyDescription": {
    status: "edited",
    value:
      "Sigortam.net için firma tarafından sadeleştirilmiş InsurTech açıklaması.",
  },
  "role.summary": {
    status: "edited",
    value:
      "Junior DBA rolü, günlük PostgreSQL operasyonları ve doğru eskalasyon adımlarını kapsar.",
  },
  technologies: {
    status: "edited",
    value: ["PostgreSQL", "Patroni", "Grafana", "Linux"],
  },
  requiredQualifications: {
    status: "edited",
    value: ["PostgreSQL administration", "Linux ortamı"],
  },
};

assert.equal(
  serializeImportFieldValue(analysis.company.companyDescription.value),
  analysis.company.companyDescription.value,
  "Edit editor should open with existing automatic value preserved"
);
assert.equal(
  stringFromImportEditValue(
    getImportFieldEditValue(
      editedFields,
      "company.companyDescription",
      analysis.company.companyDescription.value
    )
  ),
  "Sigortam.net için firma tarafından sadeleştirilmiş InsurTech açıklaması.",
  "Edited company description should override automatic value for transfer"
);
assert.equal(
  stringFromImportEditValue(
    getImportFieldEditValue(
      editedFields,
      "role.summary",
      analysis.role.summary.value
    )
  ),
  "Junior DBA rolü, günlük PostgreSQL operasyonları ve doğru eskalasyon adımlarını kapsar.",
  "Edited role summary should override automatic value for transfer"
);
assert.deepEqual(
  listFromImportEditValue(
    getImportFieldEditValue(editedFields, "technologies", analysis.technologies.value)
  ),
  ["PostgreSQL", "Patroni", "Grafana", "Linux"],
  "Edited technologies should transfer as normalized list"
);
assert.deepEqual(
  listFromImportEditValue(
    getImportFieldEditValue(
      editedFields,
      "requiredQualifications",
      analysis.requiredQualifications.value
    )
  ),
  ["PostgreSQL administration", "Linux ortamı"],
  "Edited required skills should transfer as normalized list"
);
assert.deepEqual(
  parseImportFieldDraft("PostgreSQL\nPatroni, Grafana", "list"),
  ["PostgreSQL", "Patroni", "Grafana"],
  "List editor should split comma and newline separated values"
);
assert.equal(
  parseImportFieldDraft(analysis.company.companyDescription.value ?? "", "textarea"),
  analysis.company.companyDescription.value,
  "Textarea edit draft should preserve automatic value when saved without changes"
);

assert.equal(
  getImportFieldVisibleStatus(analysis.company.name),
  "high",
  "High-confidence fields should show only high-confidence status by default"
);
assert.deepEqual(
  getImportFieldVisibleActions(analysis.company.name),
  { showConfirm: false, showEdit: true },
  "High-confidence fields should not show confirm action"
);
assert.equal(
  getImportFieldVisibleStatus(analysis.role.seniority),
  "review_required",
  "Review-required fields should show approval-needed status initially"
);
assert.deepEqual(
  getImportFieldVisibleActions(analysis.role.seniority),
  { showConfirm: true, showEdit: true },
  "Review-required fields should show confirm and edit actions"
);
assert.equal(
  getImportFieldVisibleStatus(analysis.role.seniority, {
    status: "confirmed",
    value: analysis.role.seniority.value,
  }),
  "confirmed",
  "Confirmed fields should replace approval-needed status"
);
assert.deepEqual(
  getImportFieldVisibleActions(analysis.role.seniority, {
    status: "confirmed",
    value: analysis.role.seniority.value,
  }),
  { showConfirm: false, showEdit: true },
  "Confirmed fields should hide confirm action and keep edit action"
);
assert.equal(
  getImportFieldVisibleStatus(analysis.role.seniority, {
    status: "edited",
    value: "Junior+",
  }),
  "edited",
  "Edited fields should show firm-edited final status"
);
assert.notEqual(
  getImportFieldVisibleStatus(analysis.role.seniority, {
    status: "confirmed",
    value: analysis.role.seniority.value,
  }),
  "review_required",
  "Approval-needed and firm-confirmed states should never render together"
);
assert.deepEqual(
  getImportFieldVisibleActions(analysis.practical.onCallOrShift),
  { showConfirm: false, showEdit: false },
  "Missing Step 2 fields should stay informational; Step 3 handles filling them"
);

const wizardSource = readFileSync(
  "components/company/job-analysis/job-analysis-wizard.tsx",
  "utf8"
);
const transferReviewSource =
  wizardSource.match(
    /function ImportTransferReview[\s\S]*?function ImportPracticalHiringReview/
  )?.[0] ?? "";
assert.ok(
  transferReviewSource.includes("ImportTransferSummary"),
  "Step 3 should render transfer summary"
);
assert.ok(
  !transferReviewSource.includes("TransferMissingFields"),
  "Step 3 should not render missing-field inputs/selects"
);
assert.ok(
  wizardSource.includes("Pratik işe alım bilgileri"),
  "Manual 4-step form should include practical hiring info section"
);
assert.ok(
  wizardSource.includes("Mesai dışı nöbet / alarm sorumluluğu"),
  "User-facing on-call label should use the clearer Turkish label"
);
assert.ok(
  wizardSource.includes("buildJobAnalysisSubmitPayload"),
  "Submit should be built through an explicit sanitized payload helper"
);
assert.ok(
  !wizardSource.includes("const payload = {\n        ...state"),
  "Submit payload should not spread UI-only form state into the API body"
);
assert.ok(
  wizardSource.includes("NEDA’nın önerdiği değerlendirme yaklaşımı"),
  "Step 4 should start from the NEDA recommendation card"
);
assert.ok(
  wizardSource.includes("Burada belirli vaka seçilmez"),
  "Step 4 should explain that final scenario choice happens later"
);
assert.ok(
  wizardSource.includes("Değerlendirme yaklaşımı"),
  "Step 4 should use the firm-facing assessment approach label"
);
assert.ok(
  !wizardSource.includes('label="Senaryo tercihi"'),
  "Raw scenario preference dropdown should not be the primary Step 4 surface"
);
assert.ok(
  wizardSource.includes("roleAwareScenarioApproachOptions"),
  "Step 4 should expose role-aware format alternatives behind Change"
);
assert.ok(
  wizardSource.includes("format değil, senaryo domain/odak"),
  "Step 4 should keep monitoring/backup/HA as domain focus, not format choices"
);
assert.ok(
  wizardSource.includes("Firma tarafından seçilen odak"),
  "Import-selected scenario focus should be propagated into Step 4 recommendation context"
);
assert.ok(
  wizardSource.includes("İlan metnindeki firma bağlamını analiz ve senaryolarda kullan"),
  "Allowed demo/internal accounts should see a controlled import context override explanation"
);
assert.ok(
  wizardSource.includes("sectorMappingNote"),
  "Mapped sector helper note should be preserved in form state"
);
assert.ok(
  wizardSource.includes("wantsCustomScenario: false"),
  "Custom scenario checkbox should be initialized as closed"
);
assert.ok(
  !wizardSource.includes("Boolean(scenarioFocus?.trim()) ||"),
  "Scenario focus review answer should not auto-enable the custom scenario checkbox"
);
assert.ok(
  wizardSource.includes("{state.wantsCustomScenario &&"),
  "Custom scenario fields should remain hidden until the checkbox is opened"
);

const apiRouteSource = readFileSync("app/api/job-analysis/route.ts", "utf8");
assert.ok(
  apiRouteSource.includes("Analiz oluşturulamadı:"),
  "Development error response should expose the sanitized root cause"
);
assert.ok(
  apiRouteSource.includes("ensureDefaultScenarioSuggestions"),
  "Job analysis creation should persist deterministic ready suggestions immediately"
);
assert.ok(
  apiRouteSource.includes("enqueueScenarioGenerationJob"),
  "Job analysis creation should enqueue async AI scenario generation instead of waiting on OpenAI"
);

const scenarioSelectionSource = readFileSync(
  "components/company/job-analysis/scenario-suggestions-section.tsx",
  "utf8"
);
const scenarioDisplaySource = readFileSync(
  "lib/scenario-suggestion-display.ts",
  "utf8"
);
assert.ok(
  scenarioSelectionSource.includes("ScenarioFormatSummary"),
  "Scenario cards should render role-aware format/domain summary"
);
assert.ok(
  scenarioSelectionSource.includes("deriveScenarioDomains"),
  "Scenario card and selected scenario display should derive scenario-specific domains from card content"
);
assert.ok(
  scenarioSelectionSource.includes("Final senaryo seçimi firmaya aittir"),
  "Scenario selection should state that final scenario choice stays with the company"
);
assert.ok(
  scenarioSelectionSource.includes("Hazır öneriler"),
  "Scenario selection should keep deterministic default suggestions visible while AI runs"
);
assert.ok(
  scenarioDisplaySource.includes("Role özel AI önerileri"),
  "Scenario selection should separate AI suggestions from ready defaults"
);
assert.ok(
  scenarioSelectionSource.includes("NEDA role özel senaryo önerilerini hazırlıyor"),
  "Scenario selection should show a real pending job state without fake progress"
);
assert.ok(
  scenarioSelectionSource.includes("NEDA hazırlıyor"),
  "Active jobs should replace regenerate action with a non-duplicating pending state"
);

const notificationCenterSource = readFileSync(
  "components/company/company-notification-center.tsx",
  "utf8"
);
const companyNavSource = readFileSync("components/company/company-nav.tsx", "utf8");
assert.ok(
  companyNavSource.includes("CompanyNotificationCenter"),
  "Company navigation should include the persistent notification center"
);
assert.ok(
  notificationCenterSource.includes("/api/company/notifications"),
  "Notification center should load persistent company-scoped notifications"
);
assert.ok(
  notificationCenterSource.includes("/read"),
  "Notification click should mark items read before navigation"
);

console.log("NEDA job post import tests passed.");
