import assert from "node:assert/strict";
import { normalizeWorkModel, practicalHiringInfoSchema } from "../lib/job-analysis";
import { buildPublishedJobPresentation } from "../lib/published-job-presentation";

function main() {
  assert.equal(normalizeWorkModel("on-site"), "onsite");
  assert.equal(normalizeWorkModel("onsite"), "onsite");
  assert.equal(normalizeWorkModel("in-office"), "onsite");
  assert.equal(normalizeWorkModel("ofisten"), "onsite");
  assert.equal(normalizeWorkModel("hybrid"), "hybrid");
  assert.equal(normalizeWorkModel("partly remote"), "hybrid");
  assert.equal(normalizeWorkModel("fully remote"), "remote");

  const parsed = practicalHiringInfoSchema.parse({
    location: "Istanbul, Levent",
    workModel: "on-site",
  });
  assert.equal(parsed.workModel, "onsite");

  const presentation = buildPublishedJobPresentation({
    id: "job_work_model",
    companyProfileId: "company_1",
    jobTitle: "Data Analyst",
    roleFamily: "Data/Analytics",
    seniority: "Mid",
    jobPostText: "This is an on-site role in Istanbul, Levent.",
    firstMonthResponsibilities: "Analyze funnel metrics.",
    successDefinition: "Clear data-backed findings.",
    practicalHiringInfoJson: JSON.stringify({
      location: "Istanbul, Levent",
      workModel: "on-site",
    }),
    scenarioBriefJson: "{}",
    approvedEvaluationPlanJson: null,
    englishAssessmentMode: "disabled",
    englishModuleEnabled: false,
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    companyProfile: {
      companyName: "Account Co",
      sector: "Gaming",
      productType: "Mobile games",
      targetUsers: "Players",
      companyDescription: "Account company",
      realBusinessProblems: "Funnel drop",
    },
  });
  assert.equal(presentation.practicalInfo.location, "Istanbul, Levent");
  assert.equal(presentation.practicalInfo.workModel, "onsite");
  assert.equal(presentation.practicalInfo.workModelLabel, "Ofisten / On-site");

  const override = practicalHiringInfoSchema.parse({
    location: "Istanbul, Levent",
    workModel: "hybrid",
  });
  assert.equal(override.workModel, "hybrid");

  console.log("work-model-transfer tests passed");
}

main();
