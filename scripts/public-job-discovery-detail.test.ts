import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  buildPublicApplyPath,
  buildPublicJobPath,
} from "../lib/job-publication";
import {
  getPublicJobDetail,
  getPublicJobsDiscovery,
} from "../lib/public-jobs";
import { prisma } from "../lib/prisma";

function source(path: string) {
  return readFileSync(path, "utf8");
}

const created = {
  companies: [] as string[],
  analyses: [] as string[],
  packages: [] as string[],
};

async function createCompany() {
  const suffix = `${Date.now()}-${Math.random()}`;
  const company = await prisma.companyProfile.create({
    data: {
      companyName: `Public Detail Test ${suffix}`,
      sector: "Other",
      productType: "B2B panel",
      targetUsers: "operasyon ekipleri",
      companyDescription: "Adaya gösterilebilir firma açıklaması.",
      realBusinessProblems: "Adayın gerçek operasyon problemlerini çözmesi beklenir.",
    },
  });
  created.companies.push(company.id);
  return company;
}

async function createJob({
  companyProfileId,
  title,
  publicationStatus,
  published = false,
}: {
  companyProfileId: string;
  title: string;
  publicationStatus: string;
  published?: boolean;
}) {
  const job = await prisma.jobAnalysis.create({
    data: {
      companyProfileId,
      jobTitle: title,
      roleFamily: "Frontend",
      seniority: "Junior",
      jobPostText: "React, API state ve kullanıcı akışı odaklı kısa rol özeti.",
      firstMonthResponsibilities: "Ekran akışlarını incelemek ve küçük UI problemlerini çözmek.",
      successDefinition: "Aday kullanıcı etkisini açıklayarak temiz çözüm önerebilmeli.",
      techStack: JSON.stringify(["React", "TypeScript", "REST API"]),
      mustHaveSkills: JSON.stringify(["React", "API ve veri akışı"]),
      niceToHaveSkills: JSON.stringify(["Test farkındalığı"]),
      criticalSkillAreas: JSON.stringify(["API ve veri akışı"]),
      evaluationPriorities: JSON.stringify(["Kalite"]),
      analysisDepth: "Hızlı Analiz",
      candidateTimeLimit: "12 dakika",
      scenarioPreference: "Debugging senaryosu",
      practicalHiringInfoJson: JSON.stringify({
        location: "İstanbul",
        workModel: "Remote",
        salaryCurrency: "TRY",
      }),
      analysisOutputJson: "{}",
      scenarioBriefJson: JSON.stringify({
        companyName: "Sigortam.net",
        sector: "Fintech",
        productType: "Sigorta platformu",
        targetUsers: "sigorta müşterileri",
        roleFamily: "Frontend",
        seniority: "Junior",
        jobTitle: title,
        candidateTimeLimit: "12 dakika",
        scenarioPreference: "Debugging senaryosu",
        recommendedScenarioType: "Kod okuma ve debugging",
        scenarioContext: "Aday müşteri akışındaki UI/API tutarsızlığını inceler.",
        problemContext: ["Başvuru akışında state ve API cevabı ayrışıyor."],
        measuredSkillAreas: ["API ve veri akışı"],
        testedSkills: ["React"],
        supportingSkills: ["TypeScript"],
        expectedSignals: [],
        followUpDirections: [],
        successDefinition: "Aday doğru kaynakları ayırabilmeli.",
      }),
      publicationStatus,
      publishedAt: published ? new Date() : null,
    },
  });
  created.analyses.push(job.id);
  return job;
}

async function createPublishedPackage(jobAnalysisId: string) {
  const pkg = await prisma.scenarioPackage.create({
    data: {
      jobAnalysisId,
      sourceScenarioSuggestionId: `public-detail-suggestion-${Date.now()}-${Math.random()}`,
      status: "PUBLISHED",
      title: "API response ve loading state analizi",
      variant: "A",
      scenarioType: "Debugging",
      difficulty: "Junior",
      estimatedDurationMinutes: 12,
      companyContext: "Sigorta başvuru paneli",
      problemContext: "Loading state ve API response ayrışıyor.",
      reportedProblemJson: JSON.stringify(["State uyuşmazlığı"]),
      candidateTask: "İlk kontrol edeceğin yerleri açıkla.",
      answerFieldsJson: JSON.stringify(["Problem analizi"]),
      measuredSkillAreasJson: JSON.stringify(["API ve veri akışı"]),
      testedSkillsJson: JSON.stringify(["React"]),
      supportingSkillsJson: JSON.stringify(["TypeScript"]),
      expectedStrongSignalsJson: JSON.stringify([]),
      weakSignalsJson: JSON.stringify([]),
      followUpQuestionsJson: JSON.stringify([]),
      rubricProfile: "junior",
      companyExplanation: "Public detail test",
      publishedAt: new Date(),
    },
  });
  created.packages.push(pkg.id);
  return pkg;
}

function assertStaticRoutesAndLinks() {
  assert.ok(
    existsSync("app/jobs/[jobAnalysisId]/page.tsx"),
    "Public job detail route should exist"
  );
  assert.ok(
    existsSync("app/jobs/[jobAnalysisId]/apply/page.tsx"),
    "Public apply route should remain available"
  );
  assert.equal(buildPublicJobPath("job_123"), "/jobs/job_123");
  assert.equal(buildPublicApplyPath("job_123"), "/jobs/job_123/apply");

  const listPage = source("app/jobs/page.tsx");
  const companyPanel = source("components/company/jobs/publication-panel.tsx");
  assert.ok(listPage.includes("job.publicJobPath"));
  assert.ok(listPage.includes("job.publicApplyPath"));
  assert.ok(listPage.includes("İlanı incele"));
  assert.ok(listPage.includes("Başvur"));
  assert.ok(companyPanel.includes("publicJobPath"));
  assert.ok(
    !companyPanel.includes("href={publicApplyPath}"),
    "Company candidate page action should point to detail route"
  );
}

async function assertDiscoveryAndDetail() {
  const company = await createCompany();
  const published = await createJob({
    companyProfileId: company.id,
    title: "Junior Frontend Developer",
    publicationStatus: "PUBLISHED",
    published: true,
  });
  await createPublishedPackage(published.id);

  const paused = await createJob({
    companyProfileId: company.id,
    title: "Paused Frontend Developer",
    publicationStatus: "PAUSED",
    published: true,
  });
  await createPublishedPackage(paused.id);

  const draft = await createJob({
    companyProfileId: company.id,
    title: "Draft Frontend Developer",
    publicationStatus: "DRAFT",
  });
  const ready = await createJob({
    companyProfileId: company.id,
    title: "Ready Frontend Developer",
    publicationStatus: "READY_TO_PUBLISH",
  });

  const discovery = await getPublicJobsDiscovery();
  const item = discovery.jobs.find((job) => job.jobAnalysisId === published.id);
  assert.ok(item, "Published job should appear in public discovery list");
  assert.equal(item.jobAnalysisId, published.id);
  assert.equal(item.publicJobPath, `/jobs/${published.id}`);
  assert.equal(item.publicApplyPath, `/jobs/${published.id}/apply`);
  assert.equal(item.companyName, "Sigortam.net");
  assert.equal(item.sector, "Fintech");
  assert.ok(
    !discovery.jobs.some((job) => job.jobAnalysisId === paused.id),
    "Paused job should not appear in public discovery list"
  );

  const detail = await getPublicJobDetail(published.id);
  assert.ok(detail, "Public list item should open through detail resolver");
  assert.equal(detail.state, "OPEN");
  assert.equal(detail.jobAnalysisId, published.id);
  assert.equal(detail.publicJobPath, `/jobs/${published.id}`);
  assert.equal(detail.publicApplyPath, `/jobs/${published.id}/apply`);

  const pausedDetail = await getPublicJobDetail(paused.id);
  assert.ok(pausedDetail, "Paused direct detail should return closed state data");
  assert.equal(pausedDetail.state, "PAUSED");
  assert.equal(await getPublicJobDetail(draft.id), null);
  assert.equal(await getPublicJobDetail(ready.id), null);
  assert.equal(await getPublicJobDetail("missing-job-analysis-id"), null);
}

async function main() {
  assertStaticRoutesAndLinks();
  try {
    await assertDiscoveryAndDetail();
    console.log("Public job discovery/detail regression tests passed.");
  } finally {
    await prisma.scenarioPackage.deleteMany({
      where: { id: { in: created.packages } },
    });
    await prisma.jobAnalysis.deleteMany({
      where: { id: { in: created.analyses } },
    });
    await prisma.companyProfile.deleteMany({
      where: { id: { in: created.companies } },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
