import assert from "node:assert/strict";
import {
  englishRoleFitConfigFromAssessmentMode,
  resolveEnglishAssessmentMode,
} from "../lib/english-role-fit";
import { buildPublishedJobPresentation } from "../lib/published-job-presentation";

function main() {
  assert.equal(
    resolveEnglishAssessmentMode({
      explicitMode: "active",
      enabled: true,
      scoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    }),
    "active"
  );
  assert.equal(
    resolveEnglishAssessmentMode({
      explicitMode: "report_only",
      enabled: true,
      scoreImpact: "OVERALL_10",
      voiceInterviewLanguageMode: "FULL_ENGLISH",
    }),
    "report_only"
  );
  assert.equal(
    resolveEnglishAssessmentMode({
      enabled: true,
      scoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    }),
    "report_only"
  );

  const activeConfig = englishRoleFitConfigFromAssessmentMode({
    mode: "active",
    useCases: ["Kısa teknik açıklama yazabilsin"],
    intensity: "SHORT",
    scoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
  });
  assert.equal(activeConfig.enabled, true);
  assert.equal(activeConfig.scoreImpact, "OVERALL_5");
  assert.equal(activeConfig.voiceInterviewLanguageMode, "TURKISH_PLUS_ONE_ENGLISH");

  const reportOnlyConfig = englishRoleFitConfigFromAssessmentMode({
    mode: "report_only",
    useCases: ["Kısa teknik açıklama yazabilsin"],
  });
  assert.equal(reportOnlyConfig.enabled, true);
  assert.equal(reportOnlyConfig.scoreImpact, "REPORT_ONLY");
  assert.equal(reportOnlyConfig.voiceInterviewLanguageMode, "TURKISH");

  const presentation = buildPublishedJobPresentation({
    id: "job_en_active",
    companyProfileId: "company_1",
    jobTitle: "Data Analyst",
    roleFamily: "Data/Analytics",
    seniority: "Mid",
    jobPostText: "Analyze product funnel data.",
    firstMonthResponsibilities: "Analyze funnel metrics.",
    successDefinition: "Clear data-backed findings.",
    practicalHiringInfoJson: "{}",
    scenarioBriefJson: "{}",
    approvedEvaluationPlanJson: null,
    englishAssessmentMode: "active",
    englishModuleEnabled: true,
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    companyProfile: {
      companyName: "Account Co",
      sector: "SaaS",
      productType: "Analytics product",
      targetUsers: "Product teams",
      companyDescription: "Account company",
      realBusinessProblems: "Metrics",
    },
  });
  assert.equal(presentation.evaluation.englishAssessmentMode, "active");
  assert.equal(
    presentation.evaluation.englishAssessmentLabel,
    "Aktif / kısa İngilizce adımı"
  );

  const reportOnlyPresentation = buildPublishedJobPresentation({
    ...presentationRowBase(),
    englishAssessmentMode: "report_only",
    englishModuleEnabled: true,
  });
  assert.equal(reportOnlyPresentation.evaluation.englishAssessmentMode, "report_only");

  const disabledPresentation = buildPublishedJobPresentation({
    ...presentationRowBase(),
    englishAssessmentMode: "disabled",
    englishModuleEnabled: true,
  });
  assert.equal(disabledPresentation.evaluation.englishAssessmentMode, "disabled");

  console.log("english-assessment-mode tests passed");
}

function presentationRowBase() {
  return {
    id: "job_en_base",
    companyProfileId: "company_1",
    jobTitle: "Data Analyst",
    roleFamily: "Data/Analytics",
    seniority: "Mid",
    jobPostText: "Analyze product funnel data.",
    firstMonthResponsibilities: "Analyze funnel metrics.",
    successDefinition: "Clear data-backed findings.",
    practicalHiringInfoJson: "{}",
    scenarioBriefJson: "{}",
    approvedEvaluationPlanJson: null,
    englishScoreImpact: "OVERALL_5",
    voiceInterviewLanguageMode: "FULL_ENGLISH",
    companyProfile: {
      companyName: "Account Co",
      sector: "SaaS",
      productType: "Analytics product",
      targetUsers: "Product teams",
      companyDescription: "Account company",
      realBusinessProblems: "Metrics",
    },
  };
}

main();
