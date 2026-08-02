import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildAiScenarioInputSnapshot } from "../lib/ai-scenario-generation/generator";
import type { AiScenarioOutput } from "../lib/ai-scenario-generation/types";
import { normalizeAiScenarioSuggestions } from "../lib/ai-scenario-generation/normalizer";
import {
  buildJobAnalysis,
  jobAnalysisInputSchema,
  type JobAnalysisInput,
} from "../lib/job-analysis";
import {
  buildScopedJobAnalysisInput,
  resolveJobAnalysisSector,
} from "../lib/job-analysis-context";
import { buildJobAnalysisCreateData } from "../lib/job-analysis-create-data";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";
import { generateScenarioSuggestions } from "../lib/scenario-engine";
import { buildScenarioGenerationFingerprintInput } from "../lib/scenario-generation-jobs";
import { buildEvaluationPlanInput } from "../lib/evaluation-framework/input";
import {
  approveEvaluationPlanDraft,
  buildManualEvaluationPlanDraft,
} from "../lib/evaluation-framework/plan";
import {
  deriveScenarioTaxonomy,
  isDatabaseOperationsText,
  normalizeScenarioTaxonomyText,
} from "../lib/scenario-taxonomy";

const baseInput = {
  companyName: "nedwork",
  sector: "Other",
  productType: "AI kod değerlendirme ve model eğitimi platformu",
  targetUsers:
    "AI araştırma ekipleri, LLM ürün ekipleri ve kod üreten yapay zeka sistemlerini geliştiren teknik ekipler",
  companyDescription:
    "AI tarafından üretilen kodların teknik doğruluğunu ve kalite sinyallerini değerlendiren ürün.",
  realBusinessProblems:
    "AI tarafından üretilen kodların doğruluk, edge-case, okunabilirlik, performans, güvenlik ve test edilebilirlik açısından değerlendirilmesi.",
  jobTitle: "Software Engineer - AI Training / Code Evaluation",
  roleFamily: "Other",
  seniority: "Mid",
  jobPostText:
    "AI-generated code evaluation, code review, debugging, edge-case analysis, multi-language code comparison ve technical feedback writing.",
  firstMonthResponsibilities:
    "Model çıktısı kodları okuyup teknik kanıtlarla kabul veya red kararını açıklamak.",
  successDefinition:
    "Kod değerlendirme kararları test, validation thinking ve okunabilir teknik feedback ile gerekçelendirilir.",
  techStack: ["Python", "TypeScript", "JavaScript"],
  mustHaveSkills: [
    "Code review",
    "Debugging",
    "Edge-case analysis",
    "Technical feedback writing",
  ],
  niceToHaveSkills: ["Multi-language code comparison"],
  criticalSkillAreas: [
    "Kod okuma ve debugging",
    "Test ve kalite farkındalığı",
    "Teknik iletişim ve karar açıklama",
  ],
  evaluationPriorities: ["Kalite", "Test", "Teknik iletişim"],
  analysisDepth: "Dengeli Analiz",
  candidateTimeLimit: "20 dakika",
  scenarioPreference: "Kod okuma senaryosu",
  wantsCustomScenario: false,
  customScenarioText: "",
  customScenarioGoal: "",
  englishModuleEnabled: false,
  englishModuleUseCases: [],
  englishModuleIntensity: "SHORT",
  englishScoreImpact: "REPORT_ONLY",
  voiceInterviewLanguageMode: "TURKISH",
  importContext: {
    importedCompanyName: "",
    originalSectorLabel: "SaaS",
    canonicalSector: "Other",
    sectorMappingReason: "Imported label was mapped before manual review.",
    scenarioFocus: "",
    useImportedCompanyContext: false,
  },
} satisfies Partial<JobAnalysisInput>;

function parseInput(overrides: Partial<JobAnalysisInput> = {}) {
  const parsed = jobAnalysisInputSchema.safeParse({
    ...baseInput,
    ...overrides,
  });
  assert.equal(parsed.success, true, parsed.success ? "" : parsed.error.message);
  return parsed.data;
}

function makeSavedAnalysis(
  input: JobAnalysisInput,
  built: ReturnType<typeof buildJobAnalysis>
): SavedJobAnalysis {
  const approvedEvaluationPlan = makeApprovedPlan(input);
  return {
    id: "ctx-regression-job",
    companyProfileId: "ctx-regression-company",
    companyName: input.companyName,
    sector: built.scenarioBrief.sector,
    productType: input.productType,
    targetUsers: input.targetUsers,
    companyDescription: input.companyDescription,
    realBusinessProblems: input.realBusinessProblems,
    jobTitle: input.jobTitle,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    jobPostText: input.jobPostText,
    firstMonthResponsibilities: input.firstMonthResponsibilities,
    successDefinition: input.successDefinition,
    techStack: input.techStack,
    mustHaveSkills: input.mustHaveSkills,
    niceToHaveSkills: input.niceToHaveSkills,
    criticalSkillAreas: input.criticalSkillAreas,
    evaluationPriorities: input.evaluationPriorities,
    analysisDepth: input.analysisDepth,
    candidateTimeLimit: input.candidateTimeLimit,
    scenarioPreference: input.scenarioPreference,
    wantsCustomScenario: input.wantsCustomScenario,
    customScenarioText: input.customScenarioText,
    customScenarioGoal: input.customScenarioGoal,
    englishModuleEnabled: input.englishModuleEnabled,
    englishModuleUseCases: input.englishModuleUseCases,
    englishModuleIntensity: input.englishModuleIntensity,
    englishScoreImpact: input.englishScoreImpact,
    voiceInterviewLanguageMode: input.voiceInterviewLanguageMode,
    practicalHiringInfo: input.practicalHiringInfo,
    analysisOutput: built.analysisOutput,
    scenarioBrief: built.scenarioBrief,
    approvedEvaluationPlan,
    aiScenarioGenerationCount: 0,
    publicationStatus: "DRAFT",
    draftStep: 4,
    createdAt: new Date("2026-06-23T00:00:00.000Z").toISOString(),
    updatedAt: new Date("2026-06-23T00:00:00.000Z").toISOString(),
  };
}

function makeApprovedPlan(input: JobAnalysisInput) {
  const planInput = buildEvaluationPlanInput({
    approvedJobAnalysisId: "ctx-regression-job",
    jobTitle: input.jobTitle,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    sector: input.sector,
    productType: input.productType,
    targetUsers: input.targetUsers,
    realJobProblem: input.realBusinessProblems,
    responsibilities: input.firstMonthResponsibilities,
    coreSkills: input.mustHaveSkills,
    supportingSkills: input.techStack,
    preferredSkills: input.niceToHaveSkills,
    evaluationIntent: "balanced_evidence",
    model: "test-model",
  });
  return approveEvaluationPlanDraft({
    draft: buildManualEvaluationPlanDraft({
      input: planInput,
      model: "test-model",
      planRunId: "ctx-regression-plan",
    }),
    approvedJobAnalysisId: "ctx-regression-job",
    approvedBy: "test",
  });
}

function makeAiOutput(): AiScenarioOutput {
  const option = {
    level: "balanced" as const,
    title: "AI kod çıktısı teknik değerlendirme vakası",
    whyRecommended:
      "Rolün kod okuma, edge-case analizi ve teknik feedback beklentisini ölçer.",
    estimatedMinutes: 20,
    difficulty: "balanced" as const,
    scenarioType: "Kod okuma ve doğrulama senaryosu",
    reportedProblem:
      "Bir model çıktısı edge-case davranışını eksik ele alıyor ve test gerekçesi zayıf.",
    candidateTask:
      "Kod çıktısını doğruluk, test edilebilirlik ve teknik feedback açısından değerlendir.",
    answerSections: [
      "Kodda doğru bulduğun noktalar",
      "Eksik veya riskli gördüğün noktalar",
      "Kabul/red kararını teknik kanıtla açıkla",
    ],
    testedSkills: ["Code review", "Debugging", "Test reasoning"],
    supportingSkills: ["Technical feedback writing"],
    measuredSkillAreas: [
      "Kod okuma ve debugging",
      "Test ve kalite farkındalığı",
      "Teknik iletişim ve karar açıklama",
    ],
    expectedStrongSignals: [
      "Aday edge-case riskini somut test kanıtına bağlar.",
      "Aday kabul/red kararını teknik gerekçeyle açıklar.",
    ],
    expectedWeakSignals: [
      "Aday yalnız genel kalite yorumu yapar.",
      "Aday test veya doğrulama kanıtı belirtmez.",
    ],
    followUpSeeds: [
      "Bu kararı hangi minimal test setiyle doğrulardın?",
    ],
    evidenceExpectations: [
      "edge-case analizi",
      "test/validation reasoning",
      "teknik feedback kalitesi",
    ],
    scenarioEngineBrief:
      "AI kod çıktısı üzerinde code review ve validation thinking ölçülür.",
  };

  return {
    companyContextSummary:
      "nedwork, AI kod değerlendirme ürünü için teknik ekiplerin model çıktısı kod kalitesini ölçmesine odaklanıyor.",
    roleContextSummary:
      "Software Engineer - AI Training / Code Evaluation rolü code review ve teknik feedback üretir.",
    highlightedBusinessProblems: [
      "AI tarafından üretilen kodun doğruluğunu teknik kanıtla değerlendirmek.",
    ],
    testedSkillRecommendations: option.testedSkills,
    supportingSkillRecommendations: option.supportingSkills,
    scenarioEngineBrief: option.scenarioEngineBrief,
    scenarioOptions: [option],
    guardrailWarnings: [],
  };
}

const staleOriginalResolution = resolveJobAnalysisSector({
  inputSector: "Other",
  canonicalSector: "Other",
  companyProfileSector: "SaaS",
});
assert.deepEqual(staleOriginalResolution, {
  sector: "Other",
  source: "user_selection",
});

const arbitraryOriginalResolution = resolveJobAnalysisSector({
  inputSector: "Other",
  canonicalSector: "Other",
  companyProfileSector: "SaaS",
});
assert.equal(arbitraryOriginalResolution.sector, "Other");

assert.deepEqual(
  resolveJobAnalysisSector({
    inputSector: undefined,
    canonicalSector: "Fintech",
    companyProfileSector: "SaaS",
  }),
  { sector: "Fintech", source: "canonical_import" }
);

assert.deepEqual(
  resolveJobAnalysisSector({
    inputSector: undefined,
    canonicalSector: null,
    companyProfileSector: "SaaS",
  }),
  { sector: "SaaS", source: "company_profile" }
);

assert.deepEqual(
  resolveJobAnalysisSector({
    inputSector: "Other",
    canonicalSector: undefined,
    companyProfileSector: "SaaS",
  }),
  { sector: "Other", source: "user_selection" }
);

const input = parseInput();
const scoped = buildScopedJobAnalysisInput({
  input,
  accountCompanyName: "nedwork",
  canUseImportedContext: false,
  companyProfileSector: "SaaS",
});
assert.equal(scoped.sector, "Other");
assert.equal(scoped.importContext?.originalSectorLabel, "SaaS");

const arbitraryOriginalInput = parseInput({
  importContext: {
    importedCompanyName: "",
    originalSectorLabel: "ilan metni veya uzun açıklama",
    canonicalSector: "Other",
    sectorMappingReason: "Arbitrary imported display label.",
    scenarioFocus: "",
    useImportedCompanyContext: false,
  },
});
const arbitraryScoped = buildScopedJobAnalysisInput({
  input: arbitraryOriginalInput,
  accountCompanyName: "nedwork",
  canUseImportedContext: false,
  companyProfileSector: "SaaS",
});
assert.equal(arbitraryScoped.sector, "Other");

const built = buildJobAnalysis(scoped);
assert.equal(built.scenarioBrief.sector, "Other");
assert.doesNotMatch(built.analysisOutput.companyContextSummary, /SaaS alanında/);
assert.doesNotMatch(built.analysisOutput.scenarioBriefText, /ilan metni veya uzun açıklama/);
assert.doesNotMatch(built.scenarioBrief.scenarioContext, /backup|patroni|operasyonel incident/i);

const createData = buildJobAnalysisCreateData({
  companyProfileId: "ctx-regression-company",
  input: scoped,
  analysisOutput: built.analysisOutput,
  scenarioBrief: built.scenarioBrief,
});
const draftInput = JSON.parse(createData.draftInputJson as string) as JobAnalysisInput;
const draftScenarioBrief = JSON.parse(createData.scenarioBriefJson as string);
assert.equal(draftInput.sector, "Other");
assert.equal(draftScenarioBrief.sector, "Other");

const savedAnalysis = makeSavedAnalysis(scoped, built);
const deterministicSuggestions = generateScenarioSuggestions(savedAnalysis);
assert.equal(deterministicSuggestions.length, 3);
assert.ok(
  deterministicSuggestions.every(
    (suggestion) => !suggestion.rubricProfile.includes("database-operations")
  )
);
assert.ok(
  deterministicSuggestions.every(
    (suggestion) => !/Backup & recovery/i.test(suggestion.scenarioDomainLabel ?? "")
  )
);

const snapshot = buildAiScenarioInputSnapshot(savedAnalysis);
assert.equal(snapshot.sector, "Other");
assert.equal(snapshot.constraints.sector, "Other");
assert.doesNotMatch(snapshot.deterministicSummary.companyContextSummary, /SaaS alanında/);

const aiDraft = normalizeAiScenarioSuggestions(makeAiOutput(), savedAnalysis)[0];
assert.equal(aiDraft.rubricProfile, "ai-other-other-mid-balanced-v1");
assert.doesNotMatch(aiDraft.rubricProfile, /saas/i);

for (const text of [
  "Technical feedback writing",
  "AI feedback",
  "feedback loop",
  "code review feedback",
]) {
  assert.equal(
    isDatabaseOperationsText(normalizeScenarioTaxonomyText(text)),
    false,
    `${text} should not be classified as database operations`
  );
  const taxonomy = deriveScenarioTaxonomy({
    roleFamily: "Other",
    jobTitle: "Software Engineer - AI Training / Code Evaluation",
    problemContext: text,
  });
  assert.notEqual(taxonomy.formatKey, "OPERATIONAL_INCIDENT_REVIEW");
}

for (const text of [
  "DBA operations",
  "PostgreSQL DBA",
  "database backup and recovery",
  "SQL database administration",
]) {
  assert.equal(
    isDatabaseOperationsText(normalizeScenarioTaxonomyText(text)),
    true,
    `${text} should still be classified as database operations`
  );
}

const config = {
  promptVersion: "prompt-test",
  schemaVersion: "schema-test",
  model: "model-test",
};
const saasFingerprint = buildScenarioGenerationFingerprintInput({
  jobAnalysis: { ...savedAnalysis, sector: "SaaS" },
  config,
});
const otherFingerprint = buildScenarioGenerationFingerprintInput({
  jobAnalysis: { ...savedAnalysis, sector: "Other" },
  config,
});
assert.notDeepEqual(saasFingerprint, otherFingerprint);
assert.equal(otherFingerprint.sector, "Other");
assert.equal(otherFingerprint.productType, savedAnalysis.productType);
assert.equal(otherFingerprint.roleTitle, savedAnalysis.jobTitle);
assert.equal(otherFingerprint.jobProblem, savedAnalysis.realBusinessProblems);
assert.deepEqual(otherFingerprint.techStack, savedAnalysis.techStack);

const wizardSource = readFileSync(
  "components/company/job-analysis/job-analysis-wizard.tsx",
  "utf8"
);
assert.match(wizardSource, /const setSectorSelection = \(selection: JobSectorSelection\)/);
assert.match(wizardSource, /sector:\s*selection\.label/);
assert.match(wizardSource, /sectorSelection:\s*selection/);
assert.match(wizardSource, /sectorOriginalLabel:\s*""/);
assert.match(wizardSource, /sectorMappingNote:\s*""/);

console.log("context-contamination-regression.test.ts PASS");
