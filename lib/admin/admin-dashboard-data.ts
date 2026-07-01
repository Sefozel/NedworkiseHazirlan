import { prisma } from "@/lib/prisma";
import {
  bucket,
  increment,
  normalizeApplicationStatus,
  normalizeSeniority,
  normalizeWorkPackSource,
  toDistribution,
} from "@/lib/admin/admin-utils";

export async function getAdminDashboardStats() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [
    companies,
    candidates,
    jobs,
    applications,
    packages,
  ] = await Promise.all([
    prisma.companyProfile.findMany({
      select: {
        id: true,
        companyName: true,
        sector: true,
        createdAt: true,
        jobAnalyses: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.candidateProfile.findMany({
      select: {
        id: true,
        location: true,
        createdAt: true,
        applications: {
          select: { id: true, experienceLevel: true, status: true, appliedAt: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.jobAnalysis.findMany({
      select: {
        id: true,
        companyProfileId: true,
        publicationStatus: true,
        roleFamily: true,
        seniority: true,
        createdAt: true,
        companyProfile: { select: { companyName: true, sector: true } },
        scenarioPackage: { select: { id: true, scenarioDataPackSource: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.candidateApplication.findMany({
      select: {
        id: true,
        status: true,
        appliedAt: true,
        experienceLevel: true,
        companyProfileId: true,
        jobAnalysisId: true,
      },
      orderBy: { appliedAt: "desc" },
    }),
    prisma.scenarioPackage.findMany({
      select: {
        id: true,
        scenarioDataPackSource: true,
        scenarioDataPackVersion: true,
        createdAt: true,
      },
    }),
  ]);

  const sectorMap = new Map<string, number>();
  const jobStatusMap = new Map<string, number>();
  const workPackMap = new Map<string, number>();
  const applicationStatusMap = new Map<string, number>();
  const seniorityMap = new Map<string, number>();
  const cityMap = new Map<string, number>();

  for (const job of jobs) {
    increment(sectorMap, bucket(job.companyProfile?.sector));
    increment(jobStatusMap, bucket(job.publicationStatus).toLowerCase());
  }
  for (const pack of packages) {
    increment(workPackMap, normalizeWorkPackSource(pack.scenarioDataPackSource));
  }
  for (const application of applications) {
    increment(applicationStatusMap, normalizeApplicationStatus(application.status));
    increment(seniorityMap, normalizeSeniority(application.experienceLevel));
  }
  for (const candidate of candidates) {
    increment(cityMap, bucket(candidate.location, "Şehir verisi yok"));
    if (!candidate.applications.length) increment(seniorityMap, "Bilinmiyor");
  }

  const jobsByCompany = companies
    .map((company) => ({
      label: company.companyName,
      value: company.jobAnalyses.length,
    }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "tr"))
    .slice(0, 10);

  return {
    generatedAt: new Date().toISOString(),
    cards: {
      totalCompanies: companies.length,
      totalCandidates: candidates.length,
      totalJobs: jobs.length,
      publishedJobs: jobs.filter((job) => job.publicationStatus === "PUBLISHED").length,
      draftJobs: jobs.filter((job) => job.publicationStatus !== "PUBLISHED").length,
      totalApplications: applications.length,
      completedApplications: applications.filter((item) =>
        ["evaluated", "submitted"].includes(normalizeApplicationStatus(item.status))
      ).length,
      newCompanies7d: companies.filter((item) => item.createdAt >= sevenDaysAgo).length,
      newCandidates7d: candidates.filter((item) => item.createdAt >= sevenDaysAgo).length,
      newApplications7d: applications.filter((item) => item.appliedAt >= sevenDaysAgo).length,
      aiGeneratedWorkPacks: packages.filter(
        (item) => item.scenarioDataPackSource === "AI_GENERATED"
      ).length,
      deterministicFallbackWorkPacks: packages.filter(
        (item) => item.scenarioDataPackSource === "DETERMINISTIC_FALLBACK"
      ).length,
    },
    charts: {
      sectorDistribution: toDistribution(sectorMap),
      jobsByCompany,
      seniorityDistribution: toDistribution(seniorityMap),
      cityDistribution: toDistribution(cityMap, 10),
      jobStatusDistribution: toDistribution(jobStatusMap),
      workPackSourceDistribution: toDistribution(workPackMap),
      applicationStatusDistribution: toDistribution(applicationStatusMap),
    },
  };
}
