import assert from "node:assert/strict";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";
import { generateScenarioSuggestions } from "../lib/scenario-engine";
import { deriveScenarioTaxonomy } from "../lib/scenario-taxonomy";
import {
  dataAnalystJobPost,
  infonalJavaBackendJobPost,
  juniorDbaJobPost,
  legacyFrontendDemoJobPost,
  technicalSupportJobPost,
  unityGameDeveloperJobPost,
} from "./neda-job-post-import-fixtures";

function text(values: unknown[]) {
  return values.flat().filter(Boolean).join(" ");
}

function assertContains(haystack: string, pattern: RegExp, message: string) {
  assert.match(haystack, pattern, message);
}

function assertMissing(haystack: string, pattern: RegExp, message: string) {
  assert.doesNotMatch(haystack, pattern, message);
}

function toSavedJobAnalysis(raw: string): SavedJobAnalysis {
  const analysis = analyzeJobPostText(raw);
  return {
    id: "test-analysis",
    companyProfileId: "test-company",
    companyName: analysis.company.name.value ?? "TestCo",
    sector: analysis.prefill.sector ?? analysis.importContext.canonicalSector ?? "Other",
    productType: analysis.prefill.productType ?? "Test product",
    targetUsers: analysis.prefill.targetUsers ?? "Test users",
    companyDescription: analysis.prefill.companyDescription ?? "",
    realBusinessProblems: analysis.prefill.realBusinessProblems ?? "",
    jobTitle: analysis.prefill.jobTitle ?? analysis.role.title.value ?? "Role",
    roleFamily: analysis.prefill.roleFamily ?? "Other",
    seniority: analysis.prefill.seniority ?? "Junior",
    jobPostText: analysis.prefill.jobPostText ?? "",
    firstMonthResponsibilities: analysis.prefill.firstMonthResponsibilities ?? "",
    successDefinition: analysis.prefill.successDefinition ?? "",
    techStack: (analysis.prefill.techStackText ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    mustHaveSkills: (analysis.prefill.mustHaveSkillsText ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    niceToHaveSkills: (analysis.prefill.niceToHaveSkillsText ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    criticalSkillAreas: analysis.prefill.criticalSkillAreas ?? [],
    evaluationPriorities: analysis.prefill.evaluationPriorities ?? [],
    analysisDepth: analysis.prefill.analysisDepth ?? "Dengeli Analiz",
    candidateTimeLimit: analysis.prefill.candidateTimeLimit ?? "12 dakika",
    scenarioPreference: analysis.prefill.scenarioPreference ?? "Debugging senaryosu",
    wantsCustomScenario: false,
    customScenarioText: "",
    customScenarioGoal: "",
    englishModuleEnabled: analysis.prefill.englishModuleEnabled,
    englishModuleUseCases: analysis.prefill.englishModuleUseCases ?? [],
    englishModuleIntensity: analysis.prefill.englishModuleIntensity,
    englishScoreImpact: analysis.prefill.englishScoreImpact,
    voiceInterviewLanguageMode: analysis.prefill.voiceInterviewLanguageMode,
    practicalHiringInfo: undefined,
    analysisOutput: {
      companyContextSummary: analysis.company.companyDescription.value ?? "",
      roleFamily: analysis.prefill.roleFamily ?? analysis.role.family.value ?? "Other",
      seniority: analysis.prefill.seniority ?? "Junior",
      criticalSkillAtlasAreas: analysis.prefill.criticalSkillAreas ?? [],
      recommendedDuration: analysis.prefill.candidateTimeLimit ?? "12 dakika",
      businessProblems: analysis.prefill.realBusinessProblems
        ? [analysis.prefill.realBusinessProblems]
        : [],
      testedSkillRecommendations: [],
      supportingSkillRecommendations: [],
      recommendedScenarioType: analysis.prefill.scenarioPreference ?? "Debugging senaryosu",
      scenarioBriefText: "",
      customScenarioIncluded: false,
    },
    scenarioBrief: null,
    aiScenarioGenerationCount: 0,
    publicationStatus: "DRAFT",
    draftStep: 0,
    createdAt: "2026-06-19T00:00:00.000Z",
    updatedAt: "2026-06-19T00:00:00.000Z",
  };
}

const game = analyzeJobPostText(unityGameDeveloperJobPost);
const gameSuggestions = text([
  game.nedaSuggestions.measuredAreas.value ?? [],
  game.nedaSuggestions.scenarioDomains.value ?? [],
  game.nedaSuggestions.scenarioTypes.value ?? [],
  game.nedaSuggestions.interviewFocus.value ?? [],
]);
assertContains(gameSuggestions, /Unity/i, "Game Developer suggestions should use Unity context");
assertContains(gameSuggestions, /C#/i, "Game Developer suggestions should use C# context");
assertContains(gameSuggestions, /CPU\/GPU\/memory|profiling|performans/i, "Game Developer suggestions should use profiling/performance context");
assertContains(gameSuggestions, /Feature ownership|release/i, "Game Developer suggestions should use feature ownership context");
assertMissing(gameSuggestions, /Patroni|replication|backup\/recovery/i, "Game Developer suggestions must not inherit DBA fallback");
assertMissing(gameSuggestions, /Ürün\/veri tutarlılığı|component state|marketplace/i, "Game Developer suggestions must not inherit legacy frontend/product-data fallback");

const gameScenarioPayload = text(
  generateScenarioSuggestions(toSavedJobAnalysis(unityGameDeveloperJobPost)).map((item) => [
    item.title,
    item.scenarioType,
    item.problemContext,
    item.reportedProblemJson,
    item.candidateTask,
    item.testedSkillsJson,
  ])
);
assertContains(gameScenarioPayload, /Unity|gameplay|CPU|GPU|memory|profiling/i, "Scenario engine should produce current game-development scenario content");
assertMissing(gameScenarioPayload, /dashboard async|component state|Patroni|API response ve database state/i, "Scenario engine should not fall back to old frontend/backend/DBA templates for game roles");

const gameTaxonomy = deriveScenarioTaxonomy({
  roleFamily: game.role.family.value ?? undefined,
  jobTitle: game.role.title.value ?? undefined,
  testedSkills: [
    ...(game.technologyGroups.primaryTechnologies.value ?? []),
    ...(game.requiredQualifications.value ?? []),
  ],
  measuredSkillAreas: game.nedaSuggestions.measuredAreas.value ?? [],
  scenarioType: game.nedaSuggestions.scenarioTypes.value?.[0],
});
assert.equal(gameTaxonomy.domainLabel, "Unity gameplay / mobile performance");
assertContains(gameTaxonomy.domainTags.join(" "), /Unity|C#|Gameplay|Performance/i, "Scenario taxonomy should carry game-development tags");

const backend = analyzeJobPostText(infonalJavaBackendJobPost);
assert.equal(backend.role.family.value, "Backend");
assertContains(
  text([backend.nedaSuggestions.scenarioDomains.value ?? []]),
  /Java|Spring Boot|REST API|Spring Data JPA/i,
  "Infonal backend fixture must remain backend-safe"
);

const frontend = analyzeJobPostText(legacyFrontendDemoJobPost);
assert.equal(frontend.role.family.value, "Frontend");
assertContains(
  text([frontend.nedaSuggestions.scenarioDomains.value ?? [], frontend.nedaSuggestions.interviewFocus.value ?? []]),
  /UI|state|API|component|teknik/i,
  "Pure frontend fixture should still get frontend-relevant suggestions"
);

const dba = analyzeJobPostText(juniorDbaJobPost);
assert.equal(dba.role.family.value, "DevOps/Platform");
assertContains(
  text([dba.nedaSuggestions.scenarioDomains.value ?? []]),
  /PostgreSQL|Patroni|Backup|Replication/i,
  "DBA fixture should keep database operations domains"
);

const data = analyzeJobPostText(dataAnalystJobPost);
assert.equal(data.role.family.value, "Data/Analytics");
assertMissing(
  text([data.nedaSuggestions.scenarioDomains.value ?? []]),
  /component state|React|Unity|Patroni/i,
  "Data fixture should not become frontend/game/DBA because of dashboard wording"
);

const support = analyzeJobPostText(technicalSupportJobPost);
assert.equal(support.role.family.value, "Other");
assertMissing(
  text([support.nedaSuggestions.scenarioDomains.value ?? []]),
  /Backend debugging|Java|Spring|Unity|Patroni/i,
  "Technical support fixture should not be promoted by SQL or stale role defaults"
);

console.log("neda-job-post-import-suggestion-generalization regression passed");
