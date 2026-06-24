import assert from "node:assert/strict";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import {
  buildJobAnalysis,
  jobAnalysisInputSchema,
  type JobAnalysisInput,
} from "../lib/job-analysis";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";
import { buildJobAnalysisCreateData } from "../lib/job-analysis-create-data";
import { generateScenarioSuggestions } from "../lib/scenario-engine";

const infonalJobPost = `İş ilanı hakkında

Infonal, yazılım yaşam döngüsünün her aşamasında uzmanlık gerektiren roller için teknoloji hizmetleri sunan bir IT danışmanlık şirketidir.

Bankacılık, e-ticaret ve ödeme sistemleri gibi alanlarda sektöre özel, ölçeklenebilir ve güvenli çözümler üreterek müşterilerine katma değerli IT danışmanlık hizmetleri sağlamaktadır.

Sektör tecrübemizle, müşteriye özel ihtiyaçlara uygun çözümler geliştiriyor; güncel teknolojilerle sürdürülebilir, esnek ve kaliteli yazılımlar tasarlıyoruz.

Pozisyon Hakkında

Yazılım geliştirme ekibimize katılacak, modern teknolojilerle çözüm üretebilecek, öğrenmeye ve gelişmeye açık takım arkadaşları arıyoruz.

Aranan Nitelikler

* Üniversitelerin Bilgisayar, Yazılım veya Bilişim Mühendisliği bölümlerinden mezun,
* Java 11+ veya tercihen Java 17+ ile yazılım geliştirme konusunda deneyimli veya kendini geliştirmeye istekli,
* Spring Boot, Spring Data JPA, REST API teknolojilerinde bilgi sahibi,
* SQL (PostgreSQL, MySQL) veya NoSQL (MongoDB) veritabanlarıyla çalışmış,
* Tercihen Docker, Git, CI/CD süreçleri hakkında temel bilgi sahibi,
* React, Angular veya Vue.js gibi modern frontend teknolojilerinden en az biriyle çalışmaya istekli,
* Yazılım geliştirme ilkeleri (OOP, Clean Code, Design Patterns, Unit Testing) hakkında farkındalığı olan,
* İyi derecede İngilizce teknik doküman okuma ve araştırma becerisine sahip,
* Problem çözme, analiz ve iletişim yönü güçlü,
* Öğrenmeye ve sürekli gelişime açık.

Tercihen

* Microservice mimarisi,
* Cloud (AWS, Azure) teknolojileri,
* Test otomasyonu (JUnit, Mockito) konularında deneyim sahibi olmak avantajdır.`;

function splitCsv(value?: string) {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

const analysis = analyzeJobPostText(infonalJobPost, {
  currentCompanyName: "nedwork",
});
const prefill = analysis.prefill;

assert.equal(analysis.company.name.value, "Infonal");
assert.equal(analysis.role.family.value, "Backend");
assert.equal(analysis.role.title.needsHumanReview, true);
assert.equal(analysis.role.seniority.needsHumanReview, true);
assert.equal(analysis.practical.location.confidence, "MISSING");
assert.equal(analysis.practical.salaryRange.confidence, "MISSING");
assert.equal(analysis.practical.workModel.confidence, "MISSING");

const transferredInput = {
  companyName: prefill.companyName,
  sector: prefill.sector,
  productType: prefill.productType,
  targetUsers: prefill.targetUsers,
  companyDescription: prefill.companyDescription,
  realBusinessProblems: prefill.realBusinessProblems,
  jobTitle: prefill.jobTitle,
  roleFamily: prefill.roleFamily,
  seniority: prefill.seniority,
  jobPostText: prefill.jobPostText,
  firstMonthResponsibilities: prefill.firstMonthResponsibilities,
  successDefinition: prefill.successDefinition,
  techStack: splitCsv(prefill.techStackText),
  mustHaveSkills: splitCsv(prefill.mustHaveSkillsText),
  niceToHaveSkills: splitCsv(prefill.niceToHaveSkillsText),
  criticalSkillAreas: prefill.criticalSkillAreas ?? [],
  evaluationPriorities: prefill.evaluationPriorities ?? [],
  analysisDepth: prefill.analysisDepth ?? "Dengeli Analiz",
  candidateTimeLimit: prefill.candidateTimeLimit,
  scenarioPreference: prefill.scenarioPreference,
  wantsCustomScenario: prefill.wantsCustomScenario ?? false,
  customScenarioText: prefill.customScenarioText ?? "",
  customScenarioGoal: prefill.customScenarioGoal ?? "",
  englishModuleEnabled: prefill.englishModuleEnabled ?? false,
  englishModuleUseCases: prefill.englishModuleUseCases ?? [],
  englishModuleIntensity: prefill.englishModuleIntensity ?? "SHORT",
  englishScoreImpact: prefill.englishScoreImpact ?? "REPORT_ONLY",
  voiceInterviewLanguageMode: prefill.voiceInterviewLanguageMode ?? "TURKISH",
  importContext: {
    importedCompanyName: analysis.importContext.importedCompanyName ?? "",
    originalSectorLabel: analysis.importContext.originalSectorLabel ?? "",
    canonicalSector: analysis.importContext.canonicalSector,
    sectorMappingReason: analysis.importContext.sectorMappingReason ?? "",
    scenarioFocus: analysis.nedaSuggestions.scenarioDomains.value?.join(", ") ?? "",
    useImportedCompanyContext: false,
  },
} satisfies Partial<JobAnalysisInput>;

const parsed = jobAnalysisInputSchema.safeParse(transferredInput);
assert.equal(parsed.success, true, parsed.success ? "" : parsed.error.message);
const input = parsed.data;

assert.equal(input.companyName, "Infonal");
assert.equal(input.sector, "Other");
assert.equal(input.importContext?.originalSectorLabel, "IT danışmanlık / yazılım hizmetleri");
assert.match(input.productType, /IT danışmanlık/i);
assert.match(input.targetUsers, /Bankacılık/i);
assert.equal(input.roleFamily, "Backend");
assert.equal(input.seniority, "Junior");
assert.equal(input.jobTitle, "Java Backend Developer");
assert.ok(input.techStack.includes("Java 11+"));
assert.ok(input.techStack.includes("Spring Boot"));
assert.ok(input.techStack.includes("REST API"));
assert.ok(input.techStack.includes("React"));
assert.ok(input.mustHaveSkills.includes("Spring Data JPA"));
assert.ok(input.mustHaveSkills.includes("REST API"));
assert.ok(input.niceToHaveSkills.includes("Frontend teknolojilerine temel aşinalık veya çalışma isteği"));
assert.ok(input.niceToHaveSkills.includes("Microservice mimarisi"));
assert.equal(input.practicalHiringInfo.location, "");
assert.equal(input.practicalHiringInfo.workModel, "");
assert.equal(input.englishModuleEnabled, true);

const { analysisOutput, scenarioBrief } = buildJobAnalysis(input);
assert.equal(analysisOutput.roleFamily, "Backend");
assert.equal(scenarioBrief.roleFamily, "Backend");
assert.equal(scenarioBrief.recommendedScenarioType, "Kod okuma ve debugging");
assert.ok(scenarioBrief.testedSkills.some((skill) => /Java|Spring|REST|veri/i.test(skill)));

const createData = buildJobAnalysisCreateData({
  input,
  analysisOutput,
  scenarioBrief,
  companyProfileId: "audit-company",
});
const createDraftInput = JSON.parse(createData.draftInputJson as string) as JobAnalysisInput;
const createScenarioBrief = JSON.parse(createData.scenarioBriefJson as string);
assert.equal(createDraftInput.companyName, "Infonal");
assert.equal(createScenarioBrief.companyName, "Infonal");
assert.equal(createData.roleFamily, "Backend");
assert.equal(createDraftInput.importContext?.originalSectorLabel, "IT danışmanlık / yazılım hizmetleri");
assert.equal(createData.publicationStatus, "DRAFT");

const savedAnalysis: SavedJobAnalysis = {
  id: "audit-infonal-analysis",
  companyProfileId: "audit-company",
  companyName: input.companyName,
  sector: input.sector,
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
  analysisOutput,
  scenarioBrief,
  aiScenarioGenerationCount: 0,
  publicationStatus: "DRAFT",
  draftStep: 4,
  createdAt: new Date("2026-06-19T00:00:00.000Z").toISOString(),
  updatedAt: new Date("2026-06-19T00:00:00.000Z").toISOString(),
};

const suggestions = generateScenarioSuggestions(savedAnalysis);
assert.equal(suggestions.length, 3);
for (const suggestion of suggestions) {
  const scenarioText = [
    suggestion.title,
    suggestion.scenarioType,
    suggestion.problemContext,
    suggestion.candidateTask,
    ...(suggestion.scenarioDomainTagsJson ?? []),
    suggestion.scenarioDomainLabel,
  ].join(" ");
  assert.equal(suggestion.scenarioFormatLabel, "Kod okuma ve debugging");
  assert.doesNotMatch(
    scenarioText,
    /React component|Browser UI|CSS|Responsive design|Frontend loading|Marketplace ürün listeleme/i,
    "Generated suggestions should stay backend-safe for Infonal fixture"
  );
  assert.match(scenarioText, /API|service|data|veri|Spring|Java|REST/i);
}

console.log("neda-job-post-import-end-to-end.test.ts PASS");
