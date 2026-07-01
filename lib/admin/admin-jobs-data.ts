import { prisma } from "@/lib/prisma";
import {
  cleanQuery,
  dateToIso,
  normalizeWorkPackSource,
  pageCount,
  paginationFromParams,
  searchParam,
  type AdminSearchParams,
} from "@/lib/admin/admin-utils";

export async function getAdminJobsPage(params?: AdminSearchParams) {
  const pagination = paginationFromParams(params);
  const query = cleanQuery(searchParam(params, "q"));
  const companyProfileId = cleanQuery(searchParam(params, "company"));
  const sector = cleanQuery(searchParam(params, "sector"));
  const roleFamily = cleanQuery(searchParam(params, "roleFamily"));
  const status = cleanQuery(searchParam(params, "status"));
  const workPackSource = cleanQuery(searchParam(params, "workPackSource"));

  const where = {
    ...(companyProfileId ? { companyProfileId } : {}),
    ...(status ? { publicationStatus: status } : {}),
    ...(roleFamily ? { roleFamily } : {}),
    ...(sector ? { companyProfile: { sector } } : {}),
    ...(query
      ? {
          OR: [
            { jobTitle: { contains: query } },
            { roleFamily: { contains: query } },
            { seniority: { contains: query } },
            { companyProfile: { companyName: { contains: query } } },
          ],
        }
      : {}),
  };

  const [total, jobs, companies, sectors, roleFamilies, applications] = await Promise.all([
    prisma.jobAnalysis.count({ where }),
    prisma.jobAnalysis.findMany({
      where,
      include: {
        companyProfile: true,
        scenarioPackage: true,
      },
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.companyProfile.findMany({
      select: { id: true, companyName: true },
      orderBy: { companyName: "asc" },
    }),
    prisma.companyProfile.findMany({
      select: { sector: true },
      distinct: ["sector"],
      orderBy: { sector: "asc" },
    }),
    prisma.jobAnalysis.findMany({
      select: { roleFamily: true },
      distinct: ["roleFamily"],
      orderBy: { roleFamily: "asc" },
    }),
    prisma.candidateApplication.groupBy({
      by: ["jobAnalysisId"],
      where: { jobAnalysisId: { not: null } },
      _count: { _all: true },
    }),
  ]);
  const appCount = new Map(
    applications
      .filter((row) => row.jobAnalysisId)
      .map((row) => [row.jobAnalysisId ?? "", row._count._all])
  );
  const rows = jobs
    .map((job) => ({
      id: job.id,
      jobTitle: job.jobTitle,
      companyName: job.companyProfile.companyName,
      companyProfileId: job.companyProfileId,
      sector: job.companyProfile.sector,
      roleFamily: job.roleFamily,
      seniority: job.seniority,
      location: readPracticalInfo(job.practicalHiringInfoJson).location,
      workModel: readPracticalInfo(job.practicalHiringInfoJson).workModel,
      status: job.publicationStatus,
      applicationCount: appCount.get(job.id) ?? 0,
      scenarioPackageStatus: job.scenarioPackage?.status ?? "Yok",
      workPackSource: normalizeWorkPackSource(job.scenarioPackage?.scenarioDataPackSource),
      englishAssessmentMode: job.englishAssessmentMode,
      createdAt: dateToIso(job.createdAt),
      publishedAt: dateToIso(job.publishedAt),
    }))
    .filter((row) =>
      workPackSource ? row.workPackSource === workPackSource : true
    );

  return {
    rows,
    total: workPackSource ? rows.length : total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    pageCount: pageCount(workPackSource ? rows.length : total, pagination.pageSize),
    filters: {
      q: query,
      companyProfileId,
      sector,
      roleFamily,
      status,
      workPackSource,
      companies,
      sectors: sectors.map((item) => item.sector).filter(Boolean),
      roleFamilies: roleFamilies.map((item) => item.roleFamily).filter(Boolean),
    },
  };
}

export async function getAdminJobDetail(id: string) {
  const job = await prisma.jobAnalysis.findUnique({
    where: { id },
    include: {
      companyProfile: true,
      scenarioPackage: true,
      scenarioSuggestions: { orderBy: { createdAt: "desc" } },
      aiScenarioGenerationAttempts: { orderBy: { createdAt: "desc" }, take: 20 },
      jobIntelligenceRuns: { orderBy: { createdAt: "desc" }, take: 20 },
      scenarioGenerationJobs: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!job) return null;
  const applications = await prisma.candidateApplication.findMany({
    where: { jobAnalysisId: job.id },
    include: { evaluation: true },
    orderBy: { appliedAt: "desc" },
    take: 50,
  });
  return { job, applications };
}

function readPracticalInfo(value: string) {
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return {
      location: typeof parsed.location === "string" ? parsed.location : "—",
      workModel: typeof parsed.workModel === "string" ? parsed.workModel : "—",
    };
  } catch {
    return { location: "—", workModel: "—" };
  }
}
