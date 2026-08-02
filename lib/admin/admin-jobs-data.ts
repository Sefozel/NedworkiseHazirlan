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
import { resolveEffectiveJobSector } from "@/lib/job-sector-selection";
import { buildPublishedJobPresentation } from "@/lib/published-job-presentation";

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

  const [jobs, companies, sectorEvidence, roleFamilies, applications] = await Promise.all([
    prisma.jobAnalysis.findMany({
      where,
      include: {
        companyProfile: true,
        scenarioPackage: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.companyProfile.findMany({
      select: { id: true, companyName: true },
      orderBy: { companyName: "asc" },
    }),
    prisma.jobAnalysis.findMany({
      select: {
        sectorCatalogId: true,
        sectorLabel: true,
        sectorSource: true,
        sectorNormalized: true,
        draftInputJson: true,
        scenarioBriefJson: true,
        companyProfile: { select: { sector: true } },
      },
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
  const filteredRows = jobs
    .map((job) => ({
      id: job.id,
      jobTitle: job.jobTitle,
      companyName: job.companyProfile.companyName,
      companyProfileId: job.companyProfileId,
      sector: resolveEffectiveJobSector(job) ?? "—",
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
    )
    .filter((row) => (sector ? row.sector === sector : true));
  const rows = filteredRows.slice(
    pagination.skip,
    pagination.skip + pagination.take
  );
  const total = filteredRows.length;

  return {
    rows,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    pageCount: pageCount(total, pagination.pageSize),
    filters: {
      q: query,
      companyProfileId,
      sector,
      roleFamily,
      status,
      workPackSource,
      companies,
      sectors: Array.from(
        new Set(
          sectorEvidence
            .map((item) => resolveEffectiveJobSector(item))
            .filter((item): item is string => Boolean(item))
        )
      ).sort((left, right) => left.localeCompare(right, "tr")),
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
  return {
    job,
    applications,
    presentation: buildPublishedJobPresentation(job),
  };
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
