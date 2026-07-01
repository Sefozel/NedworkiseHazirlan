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

export async function getAdminEvaluationsPage(params?: AdminSearchParams) {
  const pagination = paginationFromParams(params);
  const query = cleanQuery(searchParam(params, "q"));
  const status = cleanQuery(searchParam(params, "status"));
  const workPackSource = cleanQuery(searchParam(params, "workPackSource"));
  const companyProfileId = cleanQuery(searchParam(params, "company"));

  const where = {
    ...(status ? { status } : {}),
    ...(companyProfileId ? { companyProfileId } : {}),
    ...(query
      ? {
          OR: [
            { fullName: { contains: query } },
            { email: { contains: query } },
            { scenarioProblemAnalysis: { contains: query } },
          ],
        }
      : {}),
  };

  const [total, applications, companies] = await Promise.all([
    prisma.candidateApplication.count({ where }),
    prisma.candidateApplication.findMany({
      where,
      include: { evaluation: true },
      orderBy: { appliedAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.companyProfile.findMany({
      select: { id: true, companyName: true },
      orderBy: { companyName: "asc" },
    }),
  ]);

  const jobIds = Array.from(
    new Set(applications.map((app) => app.jobAnalysisId).filter(Boolean))
  ) as string[];
  const packageIds = Array.from(
    new Set(applications.map((app) => app.scenarioPackageId).filter(Boolean))
  ) as string[];
  const [jobs, packages] = await Promise.all([
    jobIds.length
      ? prisma.jobAnalysis.findMany({
          where: { id: { in: jobIds } },
          include: { companyProfile: true },
        })
      : [],
    packageIds.length
      ? prisma.scenarioPackage.findMany({
          where: { id: { in: packageIds } },
        })
      : [],
  ]);
  const jobById = new Map(jobs.map((job) => [job.id, job]));
  const packageById = new Map(packages.map((pack) => [pack.id, pack]));
  const rows = applications
    .map((application) => {
      const job = jobById.get(application.jobAnalysisId ?? "");
      const pack = packageById.get(application.scenarioPackageId ?? "");
      return {
        id: application.id,
        candidateName: application.fullName,
        candidateEmail: application.email,
        companyName: job?.companyProfile.companyName ?? "Firma bilgisi yok",
        companyProfileId: job?.companyProfileId ?? application.companyProfileId,
        jobTitle: job?.jobTitle ?? "İlan bilgisi yok",
        roleFamily: job?.roleFamily ?? "—",
        status: application.status,
        scenarioTitle: pack?.title ?? "—",
        startedAt: dateToIso(application.createdAt),
        completedAt: dateToIso(application.updatedAt),
        evaluationStatus: application.evaluation ? "evaluated" : "pending",
        score: application.evaluation?.overallFit ?? null,
        segment: application.evaluation?.segment ?? null,
        workPackSource: normalizeWorkPackSource(pack?.scenarioDataPackSource),
        reportExists: Boolean(application.evaluation),
        appliedAt: dateToIso(application.appliedAt),
      };
    })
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
      status,
      workPackSource,
      companyProfileId,
      companies,
    },
  };
}

export async function getAdminEvaluationDetail(applicationId: string) {
  const application = await prisma.candidateApplication.findUnique({
    where: { id: applicationId },
    include: { evaluation: { include: { skillAreaScores: true } } },
  });
  if (!application) return null;
  const [job, scenarioPackage] = await Promise.all([
    application.jobAnalysisId
      ? prisma.jobAnalysis.findUnique({
          where: { id: application.jobAnalysisId },
          include: { companyProfile: true },
        })
      : null,
    application.scenarioPackageId
      ? prisma.scenarioPackage.findUnique({
          where: { id: application.scenarioPackageId },
        })
      : null,
  ]);
  return { application, job, scenarioPackage };
}
