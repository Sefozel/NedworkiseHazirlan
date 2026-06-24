import assert from "node:assert/strict";
import { buildJobAnalysis, type JobAnalysisInput } from "../lib/job-analysis";
import { buildJobAnalysisCreateData } from "../lib/job-analysis-create-data";
import { getJobAnalysisById } from "../lib/job-analysis-db";
import {
  buildPublicApplyPath,
  deleteUnpublishedJobAnalysis,
  publishJobAnalysis,
  resolveCanonicalJobPublicationStatus,
  unpublishJobAnalysis,
} from "../lib/job-publication";
import {
  getCompanyJobDetail,
  getCompanyJobsWithApplicationStats,
} from "../lib/company-jobs-db";
import {
  getPublicJobApplyState,
  getPublicJobForApply,
  isJobOpenForPublicApplication,
} from "../lib/public-jobs";
import { prepareReadyScenarioPackage } from "../lib/scenario-packages-db";
import {
  ensureDefaultScenarioSuggestions,
  selectScenarioSuggestion,
} from "../lib/scenario-suggestions-db";
import { enqueueScenarioGenerationJob } from "../lib/scenario-generation-jobs";
import { prisma } from "../lib/prisma";

const created = {
  companies: [] as string[],
  analyses: [] as string[],
  roles: [] as string[],
};

function makeInput(overrides: Partial<JobAnalysisInput> = {}): JobAnalysisInput {
  return {
    companyName: "LifecycleCo",
    sector: "SaaS",
    productType: "B2B destek paneli",
    targetUsers: "destek ekipleri",
    companyDescription: "LifecycleCo destek operasyonları için panel geliştirir.",
    realBusinessProblems: "Adayın belirsiz destek problemini teknik kanıtla ayırması beklenir.",
    jobTitle: "Junior Support Engineer",
    roleFamily: "Full-stack",
    seniority: "Junior",
    jobPostText: "REST API, dashboard state ve müşteri destek ticket triage.",
    firstMonthResponsibilities: "Müşteri issue'larını incelemek ve kanıt toplamak.",
    successDefinition: "Aday doğru log/API kanıt sırası kurabilmeli.",
    techStack: ["React", "REST API"],
    mustHaveSkills: ["Debugging", "Teknik iletişim"],
    niceToHaveSkills: ["SQL"],
    criticalSkillAreas: ["API ve veri akışı", "Teknik iletişim ve karar açıklama"],
    evaluationPriorities: ["Kalite", "Teknik iletişim"],
    analysisDepth: "Hızlı Analiz",
    candidateTimeLimit: "12 dakika",
    scenarioPreference: "Debugging senaryosu",
    wantsCustomScenario: false,
    customScenarioText: "",
    customScenarioGoal: "",
    englishModuleEnabled: false,
    englishModuleUseCases: [],
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    practicalHiringInfo: {
      location: "",
      workModel: "",
      salaryCurrency: "TRY",
      startDateType: "",
      startDate: "",
      onCallExpectation: "",
    },
    ...overrides,
  };
}

async function createCompany() {
  const suffix = `${Date.now()}-${Math.random()}`;
  const company = await prisma.companyProfile.create({
    data: {
      companyName: `LifecycleCo ${suffix}`,
      sector: "SaaS",
      productType: "B2B destek paneli",
      targetUsers: "destek ekipleri",
      companyDescription: "Lifecycle test company",
      realBusinessProblems: "Lifecycle test problem",
    },
  });
  created.companies.push(company.id);
  return company;
}

async function createAnalysis(companyProfileId: string, input = makeInput()) {
  const { analysisOutput, scenarioBrief } = buildJobAnalysis(input);
  const row = await prisma.jobAnalysis.create({
    data: buildJobAnalysisCreateData({
      companyProfileId,
      input,
      analysisOutput,
      scenarioBrief,
      supportsPracticalHiringInfoJson: true,
    }),
  });
  created.analyses.push(row.id);
  return row;
}

async function createRole() {
  const suffix = `${Date.now()}-${Math.random()}`;
  const role = await prisma.role.create({
    data: {
      slug: `lifecycle-role-${suffix}`,
      title: "Lifecycle Test Role",
      shortTitle: "Lifecycle",
      tagline: "Lifecycle test",
      promise: "Lifecycle promise",
      description: "Lifecycle role for publication tests",
      stack: "[]",
      evaluationAreas: "[]",
    },
  });
  created.roles.push(role.id);
  return role;
}

async function createApplication({
  jobAnalysisId,
  companyProfileId,
  scenarioPackageId,
}: {
  jobAnalysisId: string;
  companyProfileId: string;
  scenarioPackageId: string;
}) {
  const role = await createRole();
  return prisma.candidateApplication.create({
    data: {
      roleId: role.id,
      scenarioPackageId,
      jobAnalysisId,
      companyProfileId,
      applicationSource: "READY_SCENARIO_PACKAGE",
      scenarioPackageSnapshotJson: "{}",
      fullName: "Lifecycle Candidate",
      email: `lifecycle-${Date.now()}-${Math.random()}@example.com`,
      normalizedEmail: `lifecycle-${Date.now()}@example.com`,
      phone: "+905551112233",
      normalizedPhone: "905551112233",
      experienceLevel: "Junior",
      selectedSkills: "[]",
      scenarioProblemAnalysis: "Problem analysis",
      scenarioDebuggingApproach: "Debugging approach",
      scenarioProposedSolution: "Proposed solution",
      githubProjectRepoUrl: "",
      motivation: "Motivation",
      workStyleAnswers: "[]",
    },
  });
}

async function assertDraftReadyPublishLifecycle() {
  const company = await createCompany();
  const job = await createAnalysis(company.id);
  assert.equal(job.publicationStatus, "DRAFT");
  assert.equal(job.publishedAt, null);

  await prisma.jobAnalysis.update({
    where: { id: job.id },
    data: {
      jobTitle: "Junior Support Engineer Updated",
      draftStep: 2,
      draftInputJson: JSON.stringify({ jobTitle: "Junior Support Engineer Updated" }),
    },
  });
  const countAfterUpdate = await prisma.jobAnalysis.count({
    where: { companyProfileId: company.id },
  });
  assert.equal(countAfterUpdate, 1, "Updating the same draft should not duplicate it");

  const reopened = await getJobAnalysisById(job.id, { companyProfileId: company.id });
  assert.equal(reopened?.jobTitle, "Junior Support Engineer Updated");
  assert.equal(reopened?.draftStep, 2);

  await assert.rejects(
    () => publishJobAnalysis({ jobAnalysisId: job.id, companyProfileId: company.id }),
    /senaryo/i
  );

  const defaults = await ensureDefaultScenarioSuggestions(job.id);
  const selected = await selectScenarioSuggestion(defaults[0].id);
  assert.equal(selected.isSelected, true);
  const readyPackage = await prepareReadyScenarioPackage(job.id);
  assert.equal(readyPackage.status, "READY");

  const readyJob = await prisma.jobAnalysis.findUniqueOrThrow({
    where: { id: job.id },
    include: { scenarioPackage: true },
  });
  assert.equal(readyJob.publicationStatus, "READY_TO_PUBLISH");
  assert.equal(readyJob.publishedAt, null);
  assert.equal(isJobOpenForPublicApplication(readyJob), false);
  assert.equal(await getPublicJobForApply(job.id), null);

  const published = await publishJobAnalysis({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(published.publicationStatus, "PUBLISHED");
  assert.ok(published.publishedAt);
  assert.equal(published.scenarioPackage?.status, "PUBLISHED");
  assert.ok(published.scenarioPackage?.publishedAt);
  assert.equal(buildPublicApplyPath(job.id), `/jobs/${job.id}/apply`);
  assert.equal(buildPublicApplyPath(job.id), `/jobs/${job.id}/apply`);
  assert.ok(await getPublicJobForApply(job.id));

  const publishedAgain = await publishJobAnalysis({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(publishedAgain.id, job.id);
  assert.equal(publishedAgain.publishedAt?.toISOString(), published.publishedAt?.toISOString());

  const draftForList = await createAnalysis(
    company.id,
    makeInput({ jobTitle: "List Draft" })
  );
  const readyForList = await createAnalysis(
    company.id,
    makeInput({ jobTitle: "List Ready" })
  );
  const readyDefaults = await ensureDefaultScenarioSuggestions(readyForList.id);
  await selectScenarioSuggestion(readyDefaults[0].id);
  await prepareReadyScenarioPackage(readyForList.id);
  const companyJobs = await getCompanyJobsWithApplicationStats({
    companyProfileId: company.id,
  });
  assert.ok(
    companyJobs.some((item) => item.id === job.id),
    "Published jobs should appear in /company/jobs data"
  );
  assert.ok(
    !companyJobs.some((item) => item.id === draftForList.id || item.id === readyForList.id),
    "Draft and ready-to-publish analyses should stay out of /company/jobs data"
  );

  assert.equal(
    resolveCanonicalJobPublicationStatus({
      publicationStatus: "DRAFT",
      applicationCount: 1,
    }),
    "PUBLISHED",
    "Application-bearing legacy records must not resolve as DRAFT"
  );
  assert.equal(
    resolveCanonicalJobPublicationStatus({
      publicationStatus: "DRAFT",
      selectedScenarioCount: 1,
    }),
    "READY_TO_PUBLISH",
    "Selected scenario without publication resolves as ready to publish"
  );

  const legacySelected = await createAnalysis(
    company.id,
    makeInput({ jobTitle: "Selected Scenario Without Package" })
  );
  const legacyDefaults = await ensureDefaultScenarioSuggestions(legacySelected.id);
  await selectScenarioSuggestion(legacyDefaults[0].id);
  assert.equal(
    await prisma.scenarioPackage.count({ where: { jobAnalysisId: legacySelected.id } }),
    0
  );
  const repairedDetail = await getCompanyJobDetail(legacySelected.id, {
    companyProfileId: company.id,
  });
  assert.equal(repairedDetail?.publicationStatus, "READY_TO_PUBLISH");
  assert.ok(
    repairedDetail?.scenarioPackageDetail,
    "Job detail should repair a missing package from the selected scenario"
  );
  const publishedLegacy = await publishJobAnalysis({
    jobAnalysisId: legacySelected.id,
    companyProfileId: company.id,
  });
  assert.equal(publishedLegacy.publicationStatus, "PUBLISHED");
  assert.equal(
    await prisma.scenarioPackage.count({ where: { jobAnalysisId: legacySelected.id } }),
    1,
    "Publishing a repaired legacy selection should not duplicate packages"
  );

  const application = await createApplication({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
    scenarioPackageId: published.scenarioPackage!.id,
  });
  assert.ok(application.id);
  const unpublished = await unpublishJobAnalysis({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(unpublished.publicationStatus, "PAUSED");
  assert.equal(await getPublicJobForApply(job.id), null);
  const pausedApplyState = await getPublicJobApplyState(job.id);
  assert.equal(pausedApplyState?.state, "PAUSED");
  assert.equal(
    await prisma.candidateApplication.count({ where: { jobAnalysisId: job.id } }),
    1,
    "Unpublishing should preserve existing applications"
  );
  const pausedCompanyJobs = await getCompanyJobsWithApplicationStats({
    companyProfileId: company.id,
  });
  assert.ok(
    pausedCompanyJobs.some(
      (item) => item.id === job.id && item.publicationStatus === "PAUSED"
    ),
    "Paused completed jobs should remain visible in /company/jobs data"
  );
  const scenarioPackageIdBeforeRepublish = published.scenarioPackage!.id;
  const republished = await publishJobAnalysis({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(republished.publicationStatus, "PUBLISHED");
  assert.equal(republished.scenarioPackage?.id, scenarioPackageIdBeforeRepublish);
  assert.equal(buildPublicApplyPath(republished.id), buildPublicApplyPath(job.id));
  assert.equal((await getPublicJobApplyState(job.id))?.state, "OPEN");
}

async function assertDeleteRulesAndCleanup() {
  const company = await createCompany();
  const otherCompany = await createCompany();
  const draft = await createAnalysis(company.id, makeInput({ jobTitle: "Delete Draft" }));
  const activeJob = await enqueueScenarioGenerationJob({
    jobAnalysisId: draft.id,
    companyProfileId: company.id,
  });
  assert.ok(activeJob);

  await assert.rejects(
    () =>
      deleteUnpublishedJobAnalysis({
        jobAnalysisId: draft.id,
        companyProfileId: otherCompany.id,
      }),
    /bulunamadı/i
  );

  await deleteUnpublishedJobAnalysis({
    jobAnalysisId: draft.id,
    companyProfileId: company.id,
  });
  assert.equal(await prisma.jobAnalysis.count({ where: { id: draft.id } }), 0);
  assert.equal(
    await prisma.scenarioGenerationJob.count({ where: { jobAnalysisId: draft.id } }),
    0,
    "Deleting a draft should not leave orphan generation jobs"
  );

  const published = await createAnalysis(company.id, makeInput({ jobTitle: "Published Delete" }));
  const defaults = await ensureDefaultScenarioSuggestions(published.id);
  await selectScenarioSuggestion(defaults[0].id);
  await prepareReadyScenarioPackage(published.id);
  await publishJobAnalysis({ jobAnalysisId: published.id, companyProfileId: company.id });
  await assert.rejects(
    () =>
      deleteUnpublishedJobAnalysis({
        jobAnalysisId: published.id,
        companyProfileId: company.id,
      }),
    /Yayındaki ilan/i
  );
}

async function cleanup() {
  await prisma.candidateApplication.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.companyNotification.deleteMany({
    where: { companyProfileId: { in: created.companies } },
  });
  await prisma.scenarioGenerationJob.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.aiScenarioGenerationAttempt.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.scenarioPackage.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.scenarioSuggestion.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.jobAnalysis.deleteMany({ where: { id: { in: created.analyses } } });
  await prisma.companyProfile.deleteMany({ where: { id: { in: created.companies } } });
  await prisma.role.deleteMany({ where: { id: { in: created.roles } } });
}

async function run() {
  try {
    await assertDraftReadyPublishLifecycle();
    await assertDeleteRulesAndCleanup();
    console.log("job draft publication lifecycle tests passed");
  } finally {
    await cleanup();
    await prisma.$disconnect();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
