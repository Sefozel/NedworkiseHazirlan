import { notFound } from "next/navigation";
import { getCandidateById, getCandidatesByJobAnalysisId } from "@/lib/candidates-db";
import { parseJsonArray } from "@/lib/job-analysis";
import {
  jobPublicationLabel,
  normalizeJobPublicationStatus,
  resolveCanonicalJobPublicationStatus,
  type JobPublicationStatus,
} from "@/lib/job-publication";
import { prisma } from "@/lib/prisma";
import { prepareReadyScenarioPackage } from "@/lib/scenario-packages-db";
import {
  buildPublishedJobPresentation,
  type EnglishAssessmentMode,
} from "@/lib/published-job-presentation";
import type { CandidateApplication } from "@/types";

export type CompanyJobStats = {
  totalApplications: number;
  activeApplications: number;
  archivedApplications: number;
  averageOverallFit: number | null;
  interviewWorthyCount: number;
  verificationRequiredCount: number;
  lowEvidenceCount: number;
  lastAppliedAt: string | null;
  segmentDistribution: Record<"A" | "B" | "C" | "D", number>;
};

export type CompanyJobListItem = {
  id: string;
  companyProfileId: string;
  accountCompanyName: string;
  companyName: string;
  sector: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  createdAt: string;
  updatedAt: string;
  englishModuleEnabled: boolean;
  englishAssessmentMode: EnglishAssessmentMode;
  publicationStatus: JobPublicationStatus;
  publishedAt?: string;
  scenarioPackage: {
    id: string;
    status: string;
    title: string;
    scenarioType: string;
  } | null;
  statusLabel: "Taslak" | "Yayına hazır" | "Yayında" | "Yayından kaldırıldı";
  stats: CompanyJobStats;
};

export type CompanyJobDetail = CompanyJobListItem & {
  companyDescription: string;
  productType: string;
  targetUsers: string;
  realBusinessProblems: string;
  location: string | null;
  workModel: string | null;
  missingPracticalInfo: string[];
  jobPostText: string;
  firstMonthResponsibilities: string;
  successDefinition: string;
  techStack: string[];
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  criticalSkillAreas: string[];
  evaluationPriorities: string[];
  analysisDepth: string;
  candidateTimeLimit: string;
  scenarioPreference: string;
  englishModuleUseCases: string[];
  englishModuleIntensity: string;
  englishScoreImpact: string;
  voiceInterviewLanguageMode: string;
  scenarioPackageDetail: {
    id: string;
    status: string;
    title: string;
    scenarioType: string;
    difficulty: string;
    estimatedDurationMinutes: number | null;
    problemContext: string;
    reportedProblemJson: string[];
    candidateTask: string;
    measuredSkillAreasJson: string[];
    testedSkillsJson: string[];
    supportingSkillsJson: string[];
  } | null;
};

export type CompanyJobApplicationsWorkspace = {
  job: CompanyJobListItem;
  applications: CandidateApplication[];
};

export type ApplicationReportContext = {
  job: CompanyJobDetail;
  application: CandidateApplication;
};

type JobAnalysisRow = Awaited<ReturnType<typeof loadJobRows>>[number];
type CompanyJobScope = {
  companyProfileId?: string;
};

export async function getCompanyJobsWithApplicationStats(
  scope: CompanyJobScope = {}
): Promise<CompanyJobListItem[]> {
  const rows = await loadJobRows(scope);
  const statsByJobId = await loadApplicationStats(
    rows.map((row) => row.id)
  );
  return rows
    .map((row) => mapCompanyJobListItem(row, statsByJobId.get(row.id)))
    .filter(
      (job) => job.publicationStatus === "PUBLISHED" || job.publicationStatus === "PAUSED"
    );
}

export async function getCompanyJobDetail(
  jobAnalysisId: string,
  scope: CompanyJobScope = {}
): Promise<CompanyJobDetail | null> {
  let row = await prisma.jobAnalysis.findFirst({
    where: {
      id: jobAnalysisId,
      ...(scope.companyProfileId
        ? { companyProfileId: scope.companyProfileId }
        : {}),
    },
    include: {
      companyProfile: true,
      scenarioPackage: true,
      scenarioSuggestions: {
        where: { isSelected: true },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!row) return null;
  if (!row.scenarioPackage && row.scenarioSuggestions.length > 0) {
    try {
      const status = normalizeJobPublicationStatus(row.publicationStatus);
      await prepareReadyScenarioPackage(row.id, {
        preservePublicationStatus: status === "PUBLISHED" || status === "PAUSED",
        publishPackage: status === "PUBLISHED" || status === "PAUSED",
      });
      row = await prisma.jobAnalysis.findFirst({
        where: {
          id: jobAnalysisId,
          ...(scope.companyProfileId
            ? { companyProfileId: scope.companyProfileId }
            : {}),
        },
        include: {
          companyProfile: true,
          scenarioPackage: true,
          scenarioSuggestions: {
            where: { isSelected: true },
            select: { id: true },
            take: 1,
          },
        },
      });
      if (!row) return null;
    } catch (error) {
      console.error("[company-jobs] scenario package repair failed", {
        jobAnalysisId,
        error,
      });
    }
  }
  if (!row) return null;
  const statsByJobId = await loadApplicationStats([row.id]);
  return mapCompanyJobDetail(row, statsByJobId.get(row.id));
}

export async function requireCompanyJobDetail(
  jobAnalysisId: string,
  scope: CompanyJobScope = {}
) {
  const job = await getCompanyJobDetail(jobAnalysisId, scope);
  if (!job) notFound();
  return job;
}

export async function getCompanyJobApplicationsWorkspace(
  jobAnalysisId: string,
  scope: CompanyJobScope = {}
): Promise<CompanyJobApplicationsWorkspace | null> {
  const row = await prisma.jobAnalysis.findFirst({
    where: {
      id: jobAnalysisId,
      ...(scope.companyProfileId
        ? { companyProfileId: scope.companyProfileId }
        : {}),
    },
    select: {
      id: true,
      companyProfileId: true,
      jobTitle: true,
      roleFamily: true,
      seniority: true,
      createdAt: true,
      updatedAt: true,
      englishModuleEnabled: true,
      publicationStatus: true,
      publishedAt: true,
      companyProfile: {
        select: {
          companyName: true,
          sector: true,
        },
      },
      scenarioPackage: {
        select: {
          id: true,
          status: true,
          title: true,
          scenarioType: true,
        },
      },
      scenarioSuggestions: {
        where: { isSelected: true },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!row) return null;

  const [statsByJobId, applications] = await Promise.all([
    loadApplicationStats([row.id]),
    getApplicationsForJob(row.id),
  ]);

  return {
    job: mapCompanyJobListItem(
      row as unknown as JobAnalysisRow,
      statsByJobId.get(row.id)
    ),
    applications,
  };
}

export async function getApplicationsForJob(
  jobAnalysisId: string,
  options: { includeArchived?: boolean } = {}
) {
  return getCandidatesByJobAnalysisId(jobAnalysisId, options);
}

export async function getApplicationReportContext(
  jobAnalysisId: string,
  applicationId: string,
  scope: CompanyJobScope = {}
): Promise<ApplicationReportContext | null> {
  const [job, application] = await Promise.all([
    getCompanyJobDetail(jobAnalysisId, scope),
    getCandidateById(applicationId),
  ]);
  if (!job || !application) return null;
  if (application.jobAnalysisId !== jobAnalysisId) return null;
  if (
    scope.companyProfileId &&
    application.companyProfileId !== scope.companyProfileId
  ) {
    return null;
  }
  return { job, application };
}

async function loadJobRows(scope: CompanyJobScope = {}) {
  return prisma.jobAnalysis.findMany({
    where: scope.companyProfileId
      ? { companyProfileId: scope.companyProfileId }
      : undefined,
    orderBy: { updatedAt: "desc" },
    include: {
      companyProfile: true,
      scenarioPackage: true,
      scenarioSuggestions: {
        where: { isSelected: true },
        select: { id: true },
        take: 1,
      },
    },
  });
}

async function loadApplicationStats(jobAnalysisIds: string[]) {
  if (!jobAnalysisIds.length) return new Map<string, CompanyJobStats>();
  const rows = await prisma.candidateApplication.findMany({
    where: { jobAnalysisId: { in: jobAnalysisIds } },
    include: { evaluation: true },
  });
  const grouped = new Map<string, typeof rows>();
  for (const row of rows) {
    if (!row.jobAnalysisId) continue;
    grouped.set(row.jobAnalysisId, [...(grouped.get(row.jobAnalysisId) ?? []), row]);
  }
  return new Map(
    jobAnalysisIds.map((jobId) => [jobId, summarizeApplications(grouped.get(jobId) ?? [])])
  );
}

function summarizeApplications(
  rows: Array<{
    archivedAt: Date | null;
    status: string;
    appliedAt: Date;
    evaluation: {
      overallFit: number;
      segment: string;
      evidenceConfidence: string;
      miniVerificationRequired: boolean;
    } | null;
  }>
): CompanyJobStats {
  const active = rows.filter((row) => !isArchivedApplication(row));
  const evaluated = active.filter((row) => row.evaluation);
  const averageOverallFit = evaluated.length
    ? Math.round(
        evaluated.reduce((sum, row) => sum + (row.evaluation?.overallFit ?? 0), 0) /
          evaluated.length
      )
    : null;
  const segmentDistribution = { A: 0, B: 0, C: 0, D: 0 };
  for (const row of evaluated) {
    const segment = row.evaluation?.segment;
    if (segment === "A" || segment === "B" || segment === "C" || segment === "D") {
      segmentDistribution[segment] += 1;
    }
  }

  return {
    totalApplications: rows.length,
    activeApplications: active.length,
    archivedApplications: rows.length - active.length,
    averageOverallFit,
    interviewWorthyCount: evaluated.filter((row) =>
      row.evaluation?.segment === "A" || row.evaluation?.segment === "B"
    ).length,
    verificationRequiredCount: evaluated.filter(
      (row) =>
        row.evaluation?.miniVerificationRequired ||
        row.evaluation?.evidenceConfidence === "LOW"
    ).length,
    lowEvidenceCount: evaluated.filter(
      (row) => row.evaluation?.evidenceConfidence === "LOW"
    ).length,
    lastAppliedAt: active.length
      ? new Date(
          Math.max(...active.map((row) => row.appliedAt.getTime()))
        ).toISOString()
      : null,
    segmentDistribution,
  };
}

function mapCompanyJobListItem(
  row: JobAnalysisRow,
  stats: CompanyJobStats = emptyStats()
): CompanyJobListItem {
  const presentation = buildPublishedJobPresentation(row);
  const publicationStatus = resolveCanonicalJobPublicationStatus({
    publicationStatus: row.publicationStatus,
    publishedAt: row.publishedAt,
    scenarioPackage: row.scenarioPackage,
    selectedScenarioCount: row.scenarioSuggestions?.length ?? 0,
    applicationCount: stats.totalApplications,
  });
  const scenarioPackage = row.scenarioPackage
    ? {
        id: row.scenarioPackage.id,
        status: row.scenarioPackage.status,
        title: row.scenarioPackage.title,
        scenarioType: row.scenarioPackage.scenarioType,
      }
    : null;
  return {
    id: row.id,
    companyProfileId: row.companyProfileId,
    accountCompanyName: presentation.accountContext.companyName,
    companyName: presentation.displayCompanyName,
    sector: presentation.postingContext.sector ?? "",
    jobTitle: row.jobTitle,
    roleFamily: row.roleFamily,
    seniority: row.seniority,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    englishModuleEnabled: presentation.evaluation.englishAssessmentMode === "active",
    englishAssessmentMode: presentation.evaluation.englishAssessmentMode,
    publicationStatus,
    publishedAt: row.publishedAt?.toISOString(),
    scenarioPackage,
    statusLabel: jobPublicationLabel(publicationStatus),
    stats,
  };
}

function mapCompanyJobDetail(
  row: JobAnalysisRow,
  stats: CompanyJobStats = emptyStats()
): CompanyJobDetail {
  const base = mapCompanyJobListItem(row, stats);
  const presentation = buildPublishedJobPresentation(row);
  const missingPracticalInfo = [
    presentation.practicalInfo.location ? null : "Lokasyon",
    presentation.practicalInfo.workModelLabel ? null : "Çalışma modeli",
    presentation.practicalInfo.compensation ? null : "Maaş aralığı",
    presentation.practicalInfo.startDate ? null : "Başlama tarihi",
  ].filter((item): item is string => Boolean(item));
  return {
    ...base,
    companyDescription:
      presentation.postingContext.companyDescription ??
      row.companyProfile.companyDescription,
    productType: presentation.postingContext.productType ?? row.companyProfile.productType,
    targetUsers: presentation.postingContext.targetUsers.join(", ") || row.companyProfile.targetUsers,
    realBusinessProblems: presentation.realJobProblem ?? "",
    location: presentation.practicalInfo.location,
    workModel: presentation.practicalInfo.workModelLabel,
    missingPracticalInfo,
    jobPostText: presentation.role.summary,
    firstMonthResponsibilities: presentation.role.responsibilities.join("\n"),
    successDefinition: presentation.role.successExpectation ?? "",
    techStack: parseJsonArray(row.techStack),
    mustHaveSkills: parseJsonArray(row.mustHaveSkills),
    niceToHaveSkills: parseJsonArray(row.niceToHaveSkills),
    criticalSkillAreas: parseJsonArray(row.criticalSkillAreas),
    evaluationPriorities: parseJsonArray(row.evaluationPriorities),
    analysisDepth: row.analysisDepth,
    candidateTimeLimit: presentation.evaluation.durationLabel,
    scenarioPreference: row.scenarioPreference,
    englishModuleUseCases: parseJsonArray(row.englishModuleUseCases),
    englishModuleIntensity: row.englishModuleIntensity,
    englishScoreImpact: row.englishScoreImpact,
    voiceInterviewLanguageMode: row.voiceInterviewLanguageMode,
    scenarioPackageDetail: row.scenarioPackage
      ? {
          id: row.scenarioPackage.id,
          status: row.scenarioPackage.status,
          title: row.scenarioPackage.title,
          scenarioType: row.scenarioPackage.scenarioType,
          difficulty: row.scenarioPackage.difficulty,
          estimatedDurationMinutes:
            presentation.selectedScenario?.durationMinutes ?? null,
          problemContext: row.scenarioPackage.problemContext,
          reportedProblemJson: parseJsonArray(row.scenarioPackage.reportedProblemJson),
          candidateTask: row.scenarioPackage.candidateTask,
          measuredSkillAreasJson: parseJsonArray(
            row.scenarioPackage.measuredSkillAreasJson
          ),
          testedSkillsJson: parseJsonArray(row.scenarioPackage.testedSkillsJson),
          supportingSkillsJson: parseJsonArray(
            row.scenarioPackage.supportingSkillsJson
          ),
        }
      : null,
  };
}

function isArchivedApplication(row: {
  archivedAt: Date | null;
  status: string;
}) {
  return Boolean(row.archivedAt) || row.status === "ARCHIVED" || row.status === "DELETED";
}

function emptyStats(): CompanyJobStats {
  return {
    totalApplications: 0,
    activeApplications: 0,
    archivedApplications: 0,
    averageOverallFit: null,
    interviewWorthyCount: 0,
    verificationRequiredCount: 0,
    lowEvidenceCount: 0,
    lastAppliedAt: null,
    segmentDistribution: { A: 0, B: 0, C: 0, D: 0 },
  };
}
