import { prisma } from "@/lib/prisma";

export const JOB_PUBLICATION_STATUSES = [
  "DRAFT",
  "READY_TO_PUBLISH",
  "PUBLISHED",
  "PAUSED",
] as const;

export type JobPublicationStatus = (typeof JOB_PUBLICATION_STATUSES)[number];

export function normalizeJobPublicationStatus(
  status: string | null | undefined
): JobPublicationStatus {
  if (
    status === "READY_TO_PUBLISH" ||
    status === "PUBLISHED" ||
    status === "PAUSED" ||
    status === "UNPUBLISHED_FROM_PUBLIC"
  ) {
    return status === "UNPUBLISHED_FROM_PUBLIC" ? "PAUSED" : status;
  }
  return "DRAFT";
}

export function jobPublicationLabel(status: string | null | undefined) {
  const normalized = normalizeJobPublicationStatus(status);
  if (normalized === "PUBLISHED") return "Yayında";
  if (normalized === "PAUSED") return "Yayından kaldırıldı";
  if (normalized === "READY_TO_PUBLISH") return "Yayına hazır";
  return "Taslak";
}

export function isPublishedJob(status: string | null | undefined) {
  return normalizeJobPublicationStatus(status) === "PUBLISHED";
}

export function buildPublicApplyPath(jobAnalysisId: string) {
  return `/jobs/${jobAnalysisId}/apply`;
}

export function buildPublicJobPath(jobAnalysisId: string) {
  return `/jobs/${jobAnalysisId}`;
}

export function resolveCanonicalJobPublicationStatus({
  publicationStatus,
  publishedAt,
  scenarioPackage,
  selectedScenarioCount = 0,
  applicationCount = 0,
}: {
  publicationStatus?: string | null;
  publishedAt?: Date | string | null;
  scenarioPackage?: { status?: string | null; publishedAt?: Date | string | null } | null;
  selectedScenarioCount?: number;
  applicationCount?: number;
}): JobPublicationStatus {
  const normalized = normalizeJobPublicationStatus(publicationStatus);
  if (normalized === "PAUSED") return normalized;
  if (
    normalized === "PUBLISHED" ||
    applicationCount > 0 ||
    Boolean(publishedAt) ||
    scenarioPackage?.status === "PUBLISHED" ||
    Boolean(scenarioPackage?.publishedAt)
  ) {
    return "PUBLISHED";
  }
  if (scenarioPackage || selectedScenarioCount > 0) return "READY_TO_PUBLISH";
  return "DRAFT";
}

export async function publishJobAnalysis({
  jobAnalysisId,
  companyProfileId,
}: {
  jobAnalysisId: string;
  companyProfileId: string;
}) {
  const row = await prisma.jobAnalysis.findFirst({
    where: { id: jobAnalysisId, companyProfileId },
    include: { scenarioPackage: true },
  });

  if (!row) {
    throw new JobPublicationError("NOT_FOUND", "İlan analizi bulunamadı.");
  }

  const currentStatus = normalizeJobPublicationStatus(row.publicationStatus);
  if (currentStatus !== "PUBLISHED" && !hasRequiredJobFields(row)) {
    throw new JobPublicationError(
      "MISSING_REQUIRED_FIELDS",
      "İlanı yayınlamak için zorunlu rol bilgilerini tamamlayın."
    );
  }

  let scenarioPackage = row.scenarioPackage;
  if (!scenarioPackage && currentStatus !== "PUBLISHED") {
    const selectedScenario = await prisma.scenarioSuggestion.findFirst({
      where: { jobAnalysisId, isSelected: true },
      select: { id: true },
    });
    if (selectedScenario) {
      const { prepareReadyScenarioPackage } = await import(
        "@/lib/scenario-packages-db"
      );
      await prepareReadyScenarioPackage(jobAnalysisId, {
        preservePublicationStatus: true,
      });
      const refreshed = await prisma.jobAnalysis.findFirst({
        where: { id: jobAnalysisId, companyProfileId },
        include: { scenarioPackage: true },
      });
      scenarioPackage = refreshed?.scenarioPackage ?? null;
    }
  }

  if (!scenarioPackage) {
    throw new JobPublicationError(
      "MISSING_SCENARIO_PACKAGE",
      "Senaryo seçilmeden ilan yayınlanamaz."
    );
  }

  if (scenarioPackage.jobAnalysisId !== row.id) {
    throw new JobPublicationError(
      "INVALID_SCENARIO_PACKAGE",
      "Seçili senaryo bu ilana ait değil."
    );
  }
  const { assertScenarioPackagePublicationGenerationLineage } = await import(
    "@/lib/scenario-packages-db"
  );

  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const durable = await tx.jobAnalysis.findFirst({
      where: { id: jobAnalysisId, companyProfileId },
      include: { scenarioPackage: true },
    });
    if (!durable?.scenarioPackage) {
      throw new JobPublicationError(
        "MISSING_SCENARIO_PACKAGE",
        "Senaryo paketi yayın sınırında bulunamadı."
      );
    }
    if (durable.scenarioPackage.jobAnalysisId !== durable.id) {
      throw new JobPublicationError(
        "INVALID_SCENARIO_PACKAGE",
        "Seçili senaryo bu ilana ait değil."
      );
    }
    await assertScenarioPackagePublicationGenerationLineage(
      durable.scenarioPackage,
      tx
    );
    if (
      normalizeJobPublicationStatus(durable.publicationStatus) ===
      "PUBLISHED"
    ) {
      return durable;
    }

    const updated = await tx.jobAnalysis.updateMany({
      where: {
        id: jobAnalysisId,
        companyProfileId,
        publicationStatus: { not: "PUBLISHED" },
      },
      data: {
        publicationStatus: "PUBLISHED",
        publishedAt: durable.publishedAt ?? now,
      },
    });

    if (updated.count === 0) {
      return tx.jobAnalysis.findUniqueOrThrow({
        where: { id: jobAnalysisId },
        include: { scenarioPackage: true },
      });
    }

    await tx.scenarioPackage.update({
      where: { jobAnalysisId },
      data: {
        status: "PUBLISHED",
        publishedAt: durable.scenarioPackage.publishedAt ?? now,
      },
    });

    return tx.jobAnalysis.findUniqueOrThrow({
      where: { id: jobAnalysisId },
      include: { scenarioPackage: true },
    });
  });
}

export async function unpublishJobAnalysis({
  jobAnalysisId,
  companyProfileId,
}: {
  jobAnalysisId: string;
  companyProfileId: string;
}) {
  const row = await prisma.jobAnalysis.findFirst({
    where: { id: jobAnalysisId, companyProfileId },
    include: { scenarioPackage: true },
  });
  if (!row) {
    throw new JobPublicationError("NOT_FOUND", "İlan bulunamadı.");
  }
  const applicationCount = await prisma.candidateApplication.count({
    where: { jobAnalysisId },
  });
  if (
    resolveCanonicalJobPublicationStatus({
      publicationStatus: row.publicationStatus,
      publishedAt: row.publishedAt,
      scenarioPackage: row.scenarioPackage,
      applicationCount,
    }) !== "PUBLISHED"
  ) {
    return row;
  }

  return prisma.$transaction(async (tx) => {
    await tx.jobAnalysis.update({
      where: { id: jobAnalysisId },
      data: { publicationStatus: "PAUSED" },
    });
    return tx.jobAnalysis.findUniqueOrThrow({
      where: { id: jobAnalysisId },
      include: { scenarioPackage: true },
    });
  });
}

export async function deleteUnpublishedJobAnalysis({
  jobAnalysisId,
  companyProfileId,
}: {
  jobAnalysisId: string;
  companyProfileId: string;
}) {
  const row = await prisma.jobAnalysis.findFirst({
    where: { id: jobAnalysisId, companyProfileId },
    include: {
      scenarioPackage: true,
      scenarioSuggestions: {
        where: { isSelected: true },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!row) {
    throw new JobPublicationError("NOT_FOUND", "Taslak bulunamadı.");
  }

  const applicationCount = await prisma.candidateApplication.count({
    where: { jobAnalysisId },
  });
  const resolvedStatus = resolveCanonicalJobPublicationStatus({
    publicationStatus: row.publicationStatus,
    publishedAt: row.publishedAt,
    scenarioPackage: row.scenarioPackage,
    selectedScenarioCount: row.scenarioSuggestions.length,
    applicationCount,
  });

  if (
    resolvedStatus === "PUBLISHED" ||
    resolvedStatus === "PAUSED"
  ) {
    throw new JobPublicationError(
      "PUBLISHED_DELETE_BLOCKED",
      "Yayındaki ilan bu işlemle silinemez."
    );
  }

  if (applicationCount > 0) {
    throw new JobPublicationError(
      "APPLICATIONS_EXIST",
      "Bu ilana bağlı başvuru olduğu için taslak silinemedi."
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.scenarioGenerationJob.updateMany({
      where: {
        jobAnalysisId,
        status: { in: ["QUEUED", "GENERATING", "RETRY_WAIT"] },
      },
      data: {
        status: "CANCELLED",
        nextAttemptAt: null,
        failedAt: new Date(),
        lastFailureCode: "JOB_ANALYSIS_DELETED",
        lastFailureSummary: "Job analysis draft was deleted by the company.",
      },
    });
    await tx.companyNotification.deleteMany({
      where: {
        companyProfileId,
        OR: [
          { targetUrl: { contains: jobAnalysisId } },
          { metadataJson: { contains: jobAnalysisId } },
        ],
      },
    });
    await tx.jobAnalysis.delete({ where: { id: jobAnalysisId } });
  });
}

export class JobPublicationError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "JobPublicationError";
  }
}

function hasRequiredJobFields(
  row: {
    jobTitle: string;
    roleFamily: string;
    seniority: string;
    jobPostText: string;
    firstMonthResponsibilities: string;
    successDefinition: string;
  }
) {
  return Boolean(
    row.jobTitle.trim() &&
      row.roleFamily.trim() &&
      row.seniority.trim() &&
      row.jobPostText.trim() &&
      row.firstMonthResponsibilities.trim() &&
      row.successDefinition.trim()
  );
}
