import { getAdminCandidates, requireCandidateById } from "@/lib/candidates-db";
import { getApplicationsForJob, getCompanyJobDetail } from "@/lib/company-jobs-db";
import { prisma } from "@/lib/prisma";
import { resolveEffectiveJobSector } from "@/lib/job-sector-selection";
import type { CandidateApplication } from "@/types";

export type AdminApplicationContext = {
  application: CandidateApplication;
  companyName: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  sector: string;
};

export type AdminApplicationReportContext = AdminApplicationContext & {
  job: Awaited<ReturnType<typeof getCompanyJobDetail>> | null;
  evaluatedRank?: number;
};

type JobContext = {
  id: string;
  sectorCatalogId: string | null;
  sectorLabel: string | null;
  sectorSource: string | null;
  sectorNormalized: string | null;
  draftInputJson: string;
  scenarioBriefJson: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  companyProfile: {
    companyName: string;
    sector: string;
  };
};

export async function getAdminApplicationCenterRows() {
  const applications = await getAdminCandidates();
  const jobContextById = await loadJobContextById(applications);
  return applications.map((application) =>
    buildAdminApplicationContext(application, jobContextById.get(application.jobAnalysisId ?? ""))
  );
}

export async function getAdminApplicationReportContext(
  applicationId: string
): Promise<AdminApplicationReportContext> {
  const application = await requireCandidateById(applicationId);
  const job = application.jobAnalysisId
    ? await getCompanyJobDetail(application.jobAnalysisId)
    : null;
  const jobContextById = await loadJobContextById([application]);
  const base = buildAdminApplicationContext(
    application,
    jobContextById.get(application.jobAnalysisId ?? "")
  );
  const rankingPool = application.jobAnalysisId
    ? await getApplicationsForJob(application.jobAnalysisId, { includeArchived: true })
    : await getAdminCandidates();
  const evaluatedRank =
    rankingPool
      .filter((candidate) => candidate.status === "evaluated")
      .sort((a, b) => b.evaluation.overallFit - a.evaluation.overallFit)
      .findIndex((candidate) => candidate.id === application.id) + 1 || undefined;

  return {
    ...base,
    job,
    evaluatedRank,
  };
}

async function loadJobContextById(applications: CandidateApplication[]) {
  const jobIds = Array.from(
    new Set(applications.map((application) => application.jobAnalysisId).filter(Boolean))
  ) as string[];
  if (!jobIds.length) return new Map<string, JobContext>();
  const jobs = await prisma.jobAnalysis.findMany({
    where: { id: { in: jobIds } },
    include: { companyProfile: true },
  });
  return new Map(jobs.map((job) => [job.id, job]));
}

function buildAdminApplicationContext(
  application: CandidateApplication,
  jobContext?: JobContext
): AdminApplicationContext {
  const snapshotJob = application.scenarioPackage?.jobAnalysis;
  return {
    application,
    companyName:
      jobContext?.companyProfile.companyName ??
      snapshotJob?.companyName ??
      "Firma bilgisi yok",
    jobTitle: jobContext?.jobTitle ?? snapshotJob?.jobTitle ?? "İlan bilgisi yok",
    roleFamily: jobContext?.roleFamily ?? snapshotJob?.roleFamily ?? "—",
    seniority: jobContext?.seniority ?? snapshotJob?.seniority ?? application.experienceLevel,
    sector:
      (jobContext ? resolveEffectiveJobSector(jobContext) : null) ??
      snapshotJob?.sector ??
      "—",
  };
}
