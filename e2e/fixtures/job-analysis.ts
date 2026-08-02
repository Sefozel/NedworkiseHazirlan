import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const E2E_JOB_TEXT = `We are hiring a Junior Full Stack Developer for an internal operations dashboard.

The role will build React and Next.js UI flows, Node.js and NestJS APIs, validation, and relational data access for internal transport operations.

Responsibilities:
- Implement end-to-end dashboard features from UI to API and database persistence.
- Build REST API endpoints and integrate them with responsive React pages.
- Validate user input, handle API errors, and explain trade-offs clearly.
- Work with MSSQL tables for vehicle, fuel, and kilometer tracking.

Required skills:
- JavaScript, TypeScript, React, Next.js, Node.js, NestJS
- REST API development
- HTML, CSS, responsive UI
- MSSQL or similar relational database experience
- Git

Nice to have:
- Interest in AI-assisted internal tooling.`;

export type PublishedJobFixture = {
  jobAnalysisId: string;
  publicJobPath: string;
  publicApplyPath: string;
  scenarioPackageId: string;
};

export async function createPublishedE2EJob(page: Page): Promise<PublishedJobFixture> {
  await page.goto("/company/jobs");
  await expect(page.getByRole("heading", { name: "İlanlarım" })).toBeVisible();

  const base = baseJobAnalysisPayload();
  const planResponse = await page.request.post("/api/evaluation-plan", {
    data: {
      manual: true,
      approvedJobAnalysisId: "pending-job-analysis",
      evaluationIntent: base.evaluationIntent,
      jobTitle: base.jobTitle,
      roleFamily: base.roleFamily,
      specialization: null,
      seniority: base.seniority,
      sector: base.sector,
      sectorSelection: base.sectorSelection,
      productType: base.productType,
      targetUsers: base.targetUsers,
      realJobProblem: base.realBusinessProblems,
      responsibilities: base.firstMonthResponsibilities,
      coreSkills: base.mustHaveSkills,
      supportingSkills: base.niceToHaveSkills,
      preferredSkills: ["AI-assisted internal tooling"],
    },
  });
  await expectOkResponse(planResponse, "evaluation-plan");
  const planJson = await planResponse.json();
  expect(planJson.ok).toBe(true);

  const draft = planJson.draft;
  const approvedEvaluationPlan = {
    schemaVersion: "approved-evaluation-plan-v1",
    catalogVersion: draft.catalogVersion,
    approvedJobAnalysisId: "pending-job-analysis",
    evaluationIntent: draft.evaluationIntent,
    measurementAreaIds: draft.measurementAreaCandidates
      .filter((item: { selectedByDefault: boolean }) => item.selectedByDefault)
      .map((item: { id: string }) => item.id),
    customMeasurementAreas: [],
    priorityIds: draft.priorityCandidates
      .filter((item: { selectedByDefault: boolean }) => item.selectedByDefault)
      .map((item: { id: string }) => item.id),
    approachId:
      draft.approachCandidates.find((item: { recommended: boolean }) => item.recommended)?.id ??
      draft.approachCandidates[0].id,
    customApproach: null,
    durationMinutes: draft.suggestedDurationMinutes,
    depth: draft.suggestedDepth,
    companyNotes: "Local e2e smoke plan approval.",
    approvedBy: "E2E Company User",
    approvedAt: new Date().toISOString(),
    sourceAiPlanRunId: draft.planRunId,
    planInputHash: draft.inputHash,
  };

  const createResponse = await page.request.post("/api/job-analysis", {
    data: {
      ...base,
      aiEvaluationPlanDraft: draft,
      approvedEvaluationPlan,
    },
  });
  await expectOkResponse(createResponse, "job-analysis-create");
  const createJson = await createResponse.json();
  expect(createJson.ok).toBe(true);
  const jobAnalysisId = createJson.analysisId as string;

  const suggestionsResponse = await page.request.post("/api/scenario-suggestions", {
    data: { jobAnalysisId },
  });
  await expectOkResponse(suggestionsResponse, "scenario-suggestions");
  const suggestionsJson = await suggestionsResponse.json();
  expect(suggestionsJson.ok).toBe(true);
  expect(suggestionsJson.suggestions.length).toBeGreaterThan(0);
  const suggestionId = suggestionsJson.suggestions[0].id as string;

  const selectResponse = await page.request.post(
    `/api/scenario-suggestions/${suggestionId}/select`
  );
  await expectOkResponse(selectResponse, "scenario-select");
  const selectJson = await selectResponse.json();
  expect(selectJson.ok).toBe(true);
  expect(selectJson.scenarioPackage?.id).toBeTruthy();

  const publishResponse = await page.request.post(
    `/api/job-analysis/${jobAnalysisId}/publish`
  );
  await expectOkResponse(publishResponse, "job-publish");
  const publishJson = await publishResponse.json();
  expect(publishJson.ok).toBe(true);
  expect(publishJson.publicJobPath).toBeTruthy();
  expect(publishJson.publicApplyPath).toBeTruthy();

  return {
    jobAnalysisId,
    publicJobPath: publishJson.publicJobPath,
    publicApplyPath: publishJson.publicApplyPath,
    scenarioPackageId: selectJson.scenarioPackage.id,
  };
}

async function expectOkResponse(
  response: Awaited<ReturnType<Page["request"]["post"]>>,
  label: string
) {
  if (response.ok()) return;
  const body = await response.text().catch(() => "<unreadable>");
  throw new Error(`[e2e ${label}] status=${response.status()} body=${body}`);
}

export function baseJobAnalysisPayload() {
  return {
    companyName: "NEDWORK E2E Company",
    sector: "Internal Tools",
    sectorSelection: {
      source: "CATALOG" as const,
      catalogId: "internal_tools",
      label: "Internal Tools",
    },
    productType: "Internal operations dashboard for transport workflows",
    targetUsers: "Operations coordinators and back-office users",
    companyDescription:
      "Synthetic local e2e company for validating authenticated NEDA flows.",
    realBusinessProblems:
      "Internal teams need a reliable vehicle fuel and kilometer tracking panel.",
    jobTitle: "Junior Full Stack Developer",
    roleFamily: "Full-stack",
    seniority: "Junior",
    jobPostText: E2E_JOB_TEXT,
    firstMonthResponsibilities:
      "Build end-to-end dashboard features with React, Next.js, Node.js, NestJS, REST APIs, validation, and MSSQL-backed persistence.",
    successDefinition:
      "A candidate can explain a small full-stack feature from UI behavior through API validation and relational data access.",
    techStack: ["JavaScript", "TypeScript", "React", "Next.js", "Node.js", "NestJS", "MSSQL"],
    mustHaveSkills: [
      "React UI behavior",
      "Next.js frontend flow",
      "Node.js/NestJS API development",
      "REST API integration",
      "MSSQL relational data access",
      "Validation and error handling",
      "Git",
    ],
    niceToHaveSkills: [
      "Query optimization awareness",
      "Performance awareness",
      "AI-assisted internal tooling",
    ],
    criticalSkillAreas: [
      "API ve veri akışı",
      "Framework kullanımı",
      "Veri tabanı / veri modelleme",
      "Kod okuma ve debugging",
    ],
    evaluationPriorities: [
      "Kalite",
      "Test",
      "Ürün mantığı",
      "Teknik iletişim",
    ],
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit: "20 dakika",
    scenarioPreference: "API/veri modelleme senaryosu",
    wantsCustomScenario: false,
    customScenarioText: "",
    customScenarioGoal: "",
    englishModuleEnabled: false,
    englishAssessmentMode: "disabled",
    englishModuleUseCases: [],
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    practicalHiringInfo: {
      location: "Local E2E",
      workModel: "remote",
      salaryCurrency: "TRY",
      startDateType: "Görüşmede netleşsin",
      onCallExpectation: "Yok",
    },
    importContext: {
      importedCompanyName: "",
      originalSectorLabel: "",
      canonicalSector: "Internal Tools",
      sectorMappingReason: "",
      scenarioFocus: "Full-stack internal dashboard feature implementation",
      useImportedCompanyContext: false,
    },
    evaluationIntent: "balanced_evidence",
  };
}
