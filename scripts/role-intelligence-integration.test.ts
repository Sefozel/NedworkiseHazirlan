import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildAiScenarioInputSnapshot } from "../lib/ai-scenario-generation/generator";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import { buildJobAnalysis, jobAnalysisInputSchema } from "../lib/job-analysis";
import { buildJobAnalysisCreateData } from "../lib/job-analysis-create-data";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";
import { generateRoleIntelligenceSnapshot } from "../lib/role-intelligence/pipeline";

async function main() {
  const fixture = JSON.parse(
    readFileSync("tests/fixtures/role-intelligence/infonal-java-backend.json", "utf8")
  ) as { jobText: string };
  const importAnalysis = analyzeJobPostText(fixture.jobText);
  const roleIntelligenceSnapshot = await generateRoleIntelligenceSnapshot({
    jobText: fixture.jobText,
    importAnalysis,
    mode: "assist",
  });
  assert.ok(roleIntelligenceSnapshot);
  assert.equal(roleIntelligenceSnapshot.selectedRole?.displayTitle, "Java Backend Developer");
  assert.equal(
    roleIntelligenceSnapshot.skills.find((skill) => skill.displayLabel === "React / Angular / Vue.js")?.roleRelevance,
    "supporting"
  );
  assert.equal(
    roleIntelligenceSnapshot.skills.find((skill) => skill.displayLabel === "React / Angular / Vue.js")?.shouldDriveScenario,
    false
  );

  const parsed = jobAnalysisInputSchema.safeParse({
  companyName: "Infonal",
  sector: "Other",
  productType: "Müşteriye özel kurumsal yazılım ve IT danışmanlık hizmetleri",
  targetUsers: "Bankacılık, e-ticaret ve ödeme sistemleri müşterileri",
  companyDescription: "IT danışmanlık şirketi",
  realBusinessProblems: "Kurumsal yazılım geliştirme ve backend servis güvenilirliği",
  jobTitle: "Java Backend Developer",
  roleFamily: "Backend",
  seniority: "Junior+",
  jobPostText: fixture.jobText,
  firstMonthResponsibilities: "Java/Spring backend servisleri geliştirmek",
  successDefinition: "REST API, validation, JPA ve test yaklaşımıyla güvenilir çözüm üretmek",
  techStack: ["Java 11+", "Spring Boot", "Spring Data JPA", "REST API"],
  mustHaveSkills: ["Java 11+", "Spring Boot", "Spring Data JPA", "REST API"],
  niceToHaveSkills: ["Docker", "Git", "CI/CD", "Microservices", "AWS/Azure"],
  criticalSkillAreas: ["Kod okuma ve debugging", "API ve veri akışı", "Test ve kalite farkındalığı"],
  evaluationPriorities: ["Kalite", "Test", "Teknik iletişim"],
  analysisDepth: "Dengeli Analiz",
  candidateTimeLimit: "20 dakika",
  scenarioPreference: "Kod okuma senaryosu",
  wantsCustomScenario: false,
  customScenarioText: "",
  customScenarioGoal: "",
  englishModuleEnabled: true,
  englishModuleUseCases: ["Teknik dokümanları anlayabilsin"],
  englishModuleIntensity: "SHORT",
  englishScoreImpact: "REPORT_ONLY",
  voiceInterviewLanguageMode: "TURKISH",
  practicalHiringInfo: {},
  roleIntelligenceSnapshot,
  });
  assert.equal(parsed.success, true, parsed.success ? "" : parsed.error.message);
  const built = buildJobAnalysis(parsed.data);
  assert.equal(built.scenarioBrief.roleIntelligenceGuidance?.canonicalRole, "Java Backend Developer");

  const createData = buildJobAnalysisCreateData({
  companyProfileId: "role-intelligence-company",
  input: parsed.data,
  analysisOutput: built.analysisOutput,
  scenarioBrief: built.scenarioBrief,
  });
  assert.equal(createData.roleIntelligenceMode, "assist");
  assert.ok(String(createData.roleIntelligenceSnapshotJson).includes("Java Backend Developer"));

  const saved: SavedJobAnalysis = {
  id: "role-intelligence-job",
  companyProfileId: "role-intelligence-company",
  companyName: parsed.data.companyName,
  sector: parsed.data.sector,
  productType: parsed.data.productType,
  targetUsers: parsed.data.targetUsers,
  companyDescription: parsed.data.companyDescription,
  realBusinessProblems: parsed.data.realBusinessProblems,
  jobTitle: parsed.data.jobTitle,
  roleFamily: parsed.data.roleFamily,
  seniority: parsed.data.seniority,
  jobPostText: parsed.data.jobPostText,
  firstMonthResponsibilities: parsed.data.firstMonthResponsibilities,
  successDefinition: parsed.data.successDefinition,
  techStack: parsed.data.techStack,
  mustHaveSkills: parsed.data.mustHaveSkills,
  niceToHaveSkills: parsed.data.niceToHaveSkills,
  criticalSkillAreas: parsed.data.criticalSkillAreas,
  evaluationPriorities: parsed.data.evaluationPriorities,
  analysisDepth: parsed.data.analysisDepth,
  candidateTimeLimit: parsed.data.candidateTimeLimit,
  scenarioPreference: parsed.data.scenarioPreference,
  wantsCustomScenario: false,
  englishModuleEnabled: true,
  englishModuleUseCases: parsed.data.englishModuleUseCases,
  englishModuleIntensity: "SHORT",
  englishScoreImpact: "REPORT_ONLY",
  voiceInterviewLanguageMode: "TURKISH",
  practicalHiringInfo: parsed.data.practicalHiringInfo,
  analysisOutput: built.analysisOutput,
  scenarioBrief: built.scenarioBrief,
  roleIntelligenceSnapshot,
  aiScenarioGenerationCount: 0,
  publicationStatus: "DRAFT",
  draftStep: 4,
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  };
  const snapshot = buildAiScenarioInputSnapshot(saved);
  assert.equal(snapshot.roleIntelligenceGuidance?.canonicalRole, "Java Backend Developer");
  assert.ok(snapshot.roleIntelligenceGuidance?.avoidAreas.includes("DBA operations"));

  console.log("role-intelligence-integration.test.ts PASS");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
