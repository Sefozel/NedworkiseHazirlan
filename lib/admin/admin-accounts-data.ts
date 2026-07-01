import { prisma } from "@/lib/prisma";
import {
  cleanQuery,
  dateToIso,
  pageCount,
  paginationFromParams,
  searchParam,
  type AdminSearchParams,
} from "@/lib/admin/admin-utils";

export async function getCompanyAccountsPage(params?: AdminSearchParams) {
  const pagination = paginationFromParams(params);
  const query = cleanQuery(searchParam(params, "q"));
  const sector = cleanQuery(searchParam(params, "sector"));
  const minJobs = Number(searchParam(params, "minJobs") || "0");

  const where = {
    ...(sector ? { sector } : {}),
    ...(query
      ? {
          OR: [
            { companyName: { contains: query } },
            { sector: { contains: query } },
            {
              memberships: {
                some: {
                  user: {
                    OR: [
                      { email: { contains: query } },
                      { name: { contains: query } },
                    ],
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [totalRaw, companies, sectors, jobGroups, publishedGroups, applicationGroups] =
    await Promise.all([
      prisma.companyProfile.count({ where }),
      prisma.companyProfile.findMany({
        where,
        include: {
          memberships: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  role: true,
                  createdAt: true,
                  sessions: {
                    select: { createdAt: true },
                    orderBy: { createdAt: "desc" },
                    take: 1,
                  },
                },
              },
            },
            orderBy: { createdAt: "asc" },
          },
          jobAnalyses: {
            select: { id: true, jobTitle: true, createdAt: true, publicationStatus: true },
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: pagination.skip,
        take: pagination.take,
      }),
      prisma.companyProfile.findMany({
        select: { sector: true },
        distinct: ["sector"],
        orderBy: { sector: "asc" },
      }),
      prisma.jobAnalysis.groupBy({
        by: ["companyProfileId"],
        _count: { _all: true },
      }),
      prisma.jobAnalysis.groupBy({
        by: ["companyProfileId"],
        where: { publicationStatus: "PUBLISHED" },
        _count: { _all: true },
      }),
      prisma.candidateApplication.groupBy({
        by: ["companyProfileId"],
        where: { companyProfileId: { not: null } },
        _count: { _all: true },
      }),
    ]);

  const jobCount = new Map(jobGroups.map((row) => [row.companyProfileId, row._count._all]));
  const publishedCount = new Map(
    publishedGroups.map((row) => [row.companyProfileId, row._count._all])
  );
  const appCount = new Map(
    applicationGroups
      .filter((row) => row.companyProfileId)
      .map((row) => [row.companyProfileId ?? "", row._count._all])
  );

  const rows = companies
    .map((company) => {
      const owner = company.memberships[0]?.user ?? null;
      return {
        id: company.id,
        companyName: company.companyName,
        sector: company.sector,
        productType: company.productType,
        ownerName: owner?.name ?? "—",
        ownerEmail: owner?.email ?? "—",
        phone: null as string | null,
        website: null as string | null,
        jobCount: jobCount.get(company.id) ?? 0,
        publishedJobCount: publishedCount.get(company.id) ?? 0,
        applicationCount: appCount.get(company.id) ?? 0,
        lastJobAt: dateToIso(company.jobAnalyses[0]?.createdAt),
        createdAt: dateToIso(company.createdAt),
        status: "ACTIVE",
        lastLoginAt: dateToIso(owner?.sessions[0]?.createdAt),
      };
    })
    .filter((row) => (!Number.isFinite(minJobs) || minJobs <= 0 ? true : row.jobCount >= minJobs));

  return {
    rows,
    total: minJobs > 0 ? rows.length : totalRaw,
    page: pagination.page,
    pageSize: pagination.pageSize,
    pageCount: pageCount(minJobs > 0 ? rows.length : totalRaw, pagination.pageSize),
    filters: {
      q: query,
      sector,
      minJobs: Number.isFinite(minJobs) ? minJobs : 0,
      sectors: sectors.map((item) => item.sector).filter(Boolean),
    },
  };
}

export async function getCompanyAccountDetail(id: string) {
  const company = await prisma.companyProfile.findUnique({
    where: { id },
    include: {
      memberships: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              createdAt: true,
              updatedAt: true,
              sessions: {
                select: { createdAt: true, expiresAt: true },
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          },
        },
      },
      jobAnalyses: {
        include: {
          scenarioPackage: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!company) return null;

  const applications = await prisma.candidateApplication.findMany({
    where: { companyProfileId: company.id },
    select: { id: true, status: true, appliedAt: true, jobAnalysisId: true },
    orderBy: { appliedAt: "desc" },
    take: 50,
  });

  return {
    company,
    applications,
  };
}

export async function getCandidateAccountsPage(params?: AdminSearchParams) {
  const pagination = paginationFromParams(params);
  const query = cleanQuery(searchParam(params, "q"));
  const city = cleanQuery(searchParam(params, "city"));
  const seniority = cleanQuery(searchParam(params, "seniority"));

  const where = {
    ...(city ? { location: { contains: city } } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query } },
            { email: { contains: query } },
            { phone: { contains: query } },
            { user: { name: { contains: query } } },
          ],
        }
      : {}),
  };

  const [total, candidates, cityRows] = await Promise.all([
    prisma.candidateProfile.count({ where }),
    prisma.candidateProfile.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            role: true,
            createdAt: true,
            sessions: {
              select: { createdAt: true },
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
        },
        applications: {
          select: {
            id: true,
            status: true,
            experienceLevel: true,
            appliedAt: true,
            jobAnalysisId: true,
          },
          orderBy: { appliedAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.candidateProfile.findMany({
      select: { location: true },
      distinct: ["location"],
      orderBy: { location: "asc" },
    }),
  ]);

  const rows = candidates
    .map((candidate) => {
      const latest = candidate.applications[0];
      return {
        id: candidate.id,
        userId: candidate.userId,
        name: candidate.name,
        email: candidate.email,
        phone: candidate.phone,
        location: candidate.location,
        seniority: latest?.experienceLevel ?? "Bilinmiyor",
        applicationCount: candidate.applications.length,
        completedApplicationCount: candidate.applications.filter((app) =>
          ["submitted", "evaluated"].includes(app.status)
        ).length,
        lastApplicationAt: dateToIso(latest?.appliedAt),
        createdAt: dateToIso(candidate.createdAt),
        status: "ACTIVE",
        lastLoginAt: dateToIso(candidate.user.sessions[0]?.createdAt),
      };
    })
    .filter((row) => (seniority ? row.seniority === seniority : true));

  return {
    rows,
    total: seniority ? rows.length : total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    pageCount: pageCount(seniority ? rows.length : total, pagination.pageSize),
    filters: {
      q: query,
      city,
      seniority,
      cities: cityRows.map((item) => item.location).filter(Boolean) as string[],
    },
  };
}

export async function getCandidateAccountDetail(id: string) {
  return prisma.candidateProfile.findUnique({
    where: { id },
    include: {
      user: {
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      },
      applications: {
        include: { evaluation: true },
        orderBy: { appliedAt: "desc" },
      },
      references: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
}
