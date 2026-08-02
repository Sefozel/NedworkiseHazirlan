import {
  buildPublicApplyPath,
  buildPublicJobPath,
  normalizeJobPublicationStatus,
} from "@/lib/job-publication";
import {
  parseJsonArray,
  parseScenarioBrief,
  practicalHiringInfoSchema,
  type PracticalHiringInfo,
} from "@/lib/job-analysis";
import { prisma } from "@/lib/prisma";
import {
  buildPublishedJobPresentation,
  type EnglishAssessmentMode,
  type PublishedJobPresentationRow,
} from "@/lib/published-job-presentation";
import { parseScenarioDataPack } from "@/lib/scenario-data-pack";
import {
  assertScenarioPackageSnapshotBoundForCandidateExposure,
} from "@/lib/scenario-packages-db";
import { isGenerationContractIdentityError } from "@/lib/generation-contract-snapshot";
import { SCENARIO_FORMAT_LABELS } from "@/lib/scenario-taxonomy";

type PublicSearchParams = Record<string, string | string[] | undefined>;

export type CandidateFacingCompanyContext = {
  companyName: string;
  sector: string | null;
  productType: string | null;
  targetUsers: string | null;
  description: string | null;
  realBusinessProblems: string | null;
  usesImportedContext: boolean;
};

export type PublicJobListItem = {
  id: string;
  jobAnalysisId: string;
  company: CandidateFacingCompanyContext;
  companyName: string;
  sector: string | null;
  companyInitial: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  summary: string;
  location: string | null;
  workModel: string | null;
  salaryRange: string | null;
  skillPreview: string[];
  remainingSkillCount: number;
  candidateTimeLimit: string;
  scenarioType: string;
  scenarioFormatLabel: string | null;
  englishModuleEnabled: boolean;
  englishAssessmentMode: EnglishAssessmentMode;
  scenarioPackageId: string;
  publicJobPath: string;
  publicApplyPath: string;
  publishedAt: string | null;
};

export type PublicJobsDiscoveryResult = {
  jobs: PublicJobListItem[];
  allJobs: PublicJobListItem[];
  resultCount: number;
  filters: {
    q: string;
    roleFamily: string;
    seniority: string;
    workModel: string;
    location: string;
  };
  facets: {
    roleFamilies: string[];
    seniorities: string[];
    workModels: string[];
    locations: string[];
  };
};

export type PublicJobDetail = PublicJobListItem & {
  state: "OPEN" | "PAUSED";
  companyDescription: string | null;
  companySignals: string[];
  roleSummary: string;
  responsibilities: string[];
  successDefinition: string;
  realBusinessProblem: string;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  techStack: string[];
  conditions: Array<{ label: string; value: string }>;
  applicationSteps: string[];
  applicationNeeds: string[];
  seoDescription: string;
  jobPostingStructuredData: Record<string, unknown> | null;
};

type PublicJobRow = {
  id: string;
  companyProfileId: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  jobPostText: string;
  firstMonthResponsibilities: string;
  successDefinition: string;
  techStack: string;
  mustHaveSkills: string;
  niceToHaveSkills: string;
  criticalSkillAreas: string;
  candidateTimeLimit: string;
  englishModuleEnabled: boolean;
  englishAssessmentMode?: string | null;
  englishScoreImpact: string;
  voiceInterviewLanguageMode: string;
  practicalHiringInfoJson: string;
  analysisOutputJson: string;
  scenarioBriefJson: string;
  draftInputJson: string;
  aiJobAnalysisDraftJson: string | null;
  approvedEvaluationPlanJson: string | null;
  publicationStatus: string | null;
  publishedAt: Date | string | null;
  scenarioPackage?: {
    id: string;
    status: string;
    title: string;
    scenarioType: string;
    estimatedDurationMinutes: number;
    problemContext: string;
    candidateTask: string;
    scenarioDataPackJson?: string | null;
    publishedAt?: Date | string | null;
  } | null;
  companyProfile: {
    companyName: string;
    sector: string;
    productType: string;
    targetUsers: string;
    companyDescription: string;
    realBusinessProblems: string;
  };
};

type PublicJobApplyRow = PublicJobRow & {
  scenarioSuggestions?: Array<{ id: string }>;
};

export function isJobOpenForPublicApplication(job: {
  scenarioPackage?: {
    id: string;
    status: string;
    preparedAt?: Date | string | null;
    publishedAt?: Date | string | null;
  } | null;
  publicationStatus?: string | null;
  publishedAt?: Date | string | null;
}) {
  const pkg = job.scenarioPackage;
  if (!pkg) return false;
  return (
    normalizeJobPublicationStatus(job.publicationStatus) === "PUBLISHED" &&
    pkg.status === "PUBLISHED"
  );
}

export async function getPublicJobApplyState(jobAnalysisId: string) {
  const row = await prisma.jobAnalysis.findUnique({
    where: { id: jobAnalysisId },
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
  const status = normalizeJobPublicationStatus(row.publicationStatus);
  if (
    !row.scenarioPackage ||
    row.scenarioPackage.status !== "PUBLISHED" ||
    !(await isScenarioPackageTrustedForPublicExposure(row.scenarioPackage))
  ) {
    return null;
  }
  if (isJobOpenForPublicApplication(row)) {
    return { state: "OPEN" as const, job: row as PublicJobApplyRow };
  }
  if (status === "PAUSED") {
    return {
      state: "PAUSED" as const,
      job: row as PublicJobApplyRow,
    };
  }
  return null;
}

export async function getPublicJobsDiscovery(
  searchParams: PublicSearchParams = {}
): Promise<PublicJobsDiscoveryResult> {
  const filters = normalizeDiscoveryFilters(searchParams);
  const rows = await prisma.jobAnalysis.findMany({
    where: {
      publicationStatus: "PUBLISHED",
      scenarioPackage: {
        is: {
          status: "PUBLISHED",
          generationLineageMode: "SNAPSHOT_BOUND",
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      companyProfile: true,
      scenarioPackage: true,
    },
  });

  const verifiedRows = await mapWithConcurrency(
    rows,
    4,
    async (row) =>
      row.scenarioPackage &&
      isJobOpenForPublicApplication(row) &&
      (await isScenarioPackageTrustedForPublicExposure(row.scenarioPackage))
        ? row
        : null
  );
  const trustedRows = verifiedRows.filter(
    (row): row is (typeof rows)[number] => row !== null
  );
  const allJobs = trustedRows.map((row) =>
    mapPublicJobListItem(row as PublicJobRow)
  );
  const jobs = allJobs.filter((job) => matchesDiscoveryFilters(job, filters));

  return {
    jobs,
    allJobs,
    resultCount: jobs.length,
    filters,
    facets: {
      roleFamilies: uniqueValues(allJobs.map((job) => job.roleFamily)),
      seniorities: uniqueValues(allJobs.map((job) => job.seniority)),
      workModels: uniqueValues(allJobs.map((job) => job.workModel)),
      locations: uniqueValues(allJobs.map((job) => job.location)),
    },
  };
}

export async function listPublicJobs(): Promise<PublicJobListItem[]> {
  return (await getPublicJobsDiscovery()).jobs;
}

export async function getPublicJobDetail(
  jobAnalysisId: string
): Promise<PublicJobDetail | null> {
  const row = await prisma.jobAnalysis.findUnique({
    where: { id: jobAnalysisId },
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

  const status = normalizeJobPublicationStatus(row.publicationStatus);
  if (status !== "PUBLISHED" && status !== "PAUSED") return null;
  if (
    !row.scenarioPackage ||
    row.scenarioPackage.status !== "PUBLISHED" ||
    !(await isScenarioPackageTrustedForPublicExposure(row.scenarioPackage))
  ) {
    return null;
  }

  return mapPublicJobDetail(
    row as PublicJobApplyRow,
    status === "PAUSED" ? "PAUSED" : "OPEN"
  );
}

export async function getPublicJobForApply(jobAnalysisId: string) {
  const state = await getPublicJobApplyState(jobAnalysisId);
  return state?.state === "OPEN" ? state.job : null;
}

async function isScenarioPackageTrustedForPublicExposure(
  scenarioPackage: Parameters<
    typeof assertScenarioPackageSnapshotBoundForCandidateExposure
  >[0]
) {
  try {
    await assertScenarioPackageSnapshotBoundForCandidateExposure(
      scenarioPackage
    );
    return true;
  } catch (error) {
    if (!isGenerationContractIdentityError(error)) throw error;
    console.error("[public-jobs] scenario package lineage rejected", {
      scenarioPackageId: scenarioPackage.id,
      code: error.code,
    });
    return false;
  }
}

async function mapWithConcurrency<T, R>(
  values: readonly T[],
  concurrency: number,
  mapper: (value: T, index: number) => Promise<R>
): Promise<R[]> {
  const output = new Array<R>(values.length);
  let nextIndex = 0;
  const workerCount = Math.min(
    values.length,
    Math.max(1, Math.floor(concurrency))
  );
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < values.length) {
        const index = nextIndex;
        nextIndex += 1;
        output[index] = await mapper(values[index] as T, index);
      }
    })
  );
  return output;
}

export function resolveCandidateFacingCompanyContext(
  row: PublishedJobPresentationRow
): CandidateFacingCompanyContext {
  const presentation = buildPublishedJobPresentation(row);
  const usesImportedContext =
    presentation.postingContext.source !== "account_fallback";

  return {
    companyName: presentation.displayCompanyName,
    sector: presentation.postingContext.sector,
    productType: presentation.postingContext.productType,
    targetUsers: presentation.postingContext.targetUsers.join(", ") || null,
    description: presentation.postingContext.companyDescription,
    realBusinessProblems: presentation.realJobProblem,
    usesImportedContext,
  };
}

export function candidateFacingScenarioFormat(value?: string | null) {
  return candidateFacingScenarioDisplay({ scenarioType: value }).categoryLabel;
}

export function candidateFacingScenarioDisplay(input: {
  scenarioFormat?: string | null;
  scenarioFormatLabel?: string | null;
  scenarioType?: string | null;
}) {
  const normalizedFormat = normalizeScenarioFormat(input.scenarioFormat);
  const explicitLabel = cleanText(input.scenarioFormatLabel);
  if (isSupportScenarioFormat(normalizedFormat)) {
    return {
      categoryLabel: "Teknik destek vakası",
      detailLabel:
        explicitLabel ||
        SCENARIO_FORMAT_LABELS.CUSTOMER_SUPPORT_TRIAGE,
    };
  }
  if (normalizedFormat === "internal_tool_implementation") {
    return {
      categoryLabel: "Teknik senaryo",
      detailLabel:
        explicitLabel ||
        SCENARIO_FORMAT_LABELS.INTERNAL_TOOL_IMPLEMENTATION,
    };
  }
  if (normalizedFormat === "feature_implementation") {
    return {
      categoryLabel: "Teknik senaryo",
      detailLabel: explicitLabel || SCENARIO_FORMAT_LABELS.FEATURE_IMPLEMENTATION,
    };
  }
  if (normalizedFormat === "data_metric_analysis") {
    return {
      categoryLabel: "Teknik senaryo",
      detailLabel: explicitLabel || SCENARIO_FORMAT_LABELS.DATA_METRIC_ANALYSIS,
    };
  }
  if (normalizedFormat === "test_validation") {
    return {
      categoryLabel: "Teknik senaryo",
      detailLabel: explicitLabel || SCENARIO_FORMAT_LABELS.TEST_VALIDATION,
    };
  }
  if (normalizedFormat === "operational_incident_review" || normalizedFormat === "incident_diagnosis") {
    return {
      categoryLabel: "Operasyonel vaka incelemesi",
      detailLabel: explicitLabel || SCENARIO_FORMAT_LABELS.OPERATIONAL_INCIDENT_REVIEW,
    };
  }
  if (normalizedFormat === "ai_evaluation_case") {
    return {
      categoryLabel: "Teknik senaryo",
      detailLabel: explicitLabel || "AI değerlendirme senaryosu",
    };
  }

  const value = input.scenarioType;
  const normalized = (value ?? "").toLocaleLowerCase("tr-TR");
  if (/incident|production|operasyon/.test(normalized)) {
    return { categoryLabel: "Operasyonel vaka incelemesi", detailLabel: explicitLabel || null };
  }
  if (/debug|hata|kod okuma/.test(normalized)) {
    return { categoryLabel: "Teknik senaryo", detailLabel: "Kod inceleme ve hata ayıklama" };
  }
  if (/veri|metrik|data/.test(normalized)) {
    return { categoryLabel: "Teknik senaryo", detailLabel: "Veri ve metrik analizi" };
  }
  if (hasExplicitCustomerSupportDisplaySignal(normalized)) {
    return {
      categoryLabel: "Teknik destek vakası",
      detailLabel: SCENARIO_FORMAT_LABELS.CUSTOMER_SUPPORT_TRIAGE,
    };
  }
  if (/test|kalite|qa/.test(normalized)) {
    return { categoryLabel: "Teknik senaryo", detailLabel: "Test ve doğrulama" };
  }
  if (/mimari|review|liderlik|senior/.test(normalized)) {
    return { categoryLabel: "Teknik senaryo", detailLabel: "Teknik karar değerlendirmesi" };
  }
  return { categoryLabel: "Teknik senaryo", detailLabel: explicitLabel || "Role özel değerlendirme" };
}

export function buildPublicJobPostingStructuredData(
  job: PublicJobDetail,
  absoluteUrl?: string
) {
  if (job.state !== "OPEN") return null;
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.jobTitle,
    description: job.seoDescription,
    datePosted: job.publishedAt,
    hiringOrganization: {
      "@type": "Organization",
      name: job.company.companyName,
    },
    directApply: true,
  };

  if (absoluteUrl) data.url = absoluteUrl;
  if (job.location) {
    data.jobLocation = {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location,
        addressCountry: "TR",
      },
    };
  }
  if (job.workModel?.toLocaleLowerCase("tr-TR").includes("uzaktan")) {
    data.jobLocationType = "TELECOMMUTE";
  }
  if (job.salaryRange) {
    data.baseSalary = job.salaryRange;
  }

  return data;
}

function mapPublicJobDetail(
  row: PublicJobRow,
  state: "OPEN" | "PAUSED"
): PublicJobDetail {
  const base = mapPublicJobListItem(row);
  const presentation = buildPublishedJobPresentation(row);
  const practical = parsePracticalHiringInfo(row.practicalHiringInfoJson);
  const conditions = [
    valueRow("Lokasyon", base.location),
    valueRow("Çalışma modeli", base.workModel),
    valueRow("Maaş aralığı", base.salaryRange),
    valueRow("Başlama tarihi", presentation.practicalInfo.startDate ?? formatStartDate(practical)),
    valueRow("Mesai dışı nöbet / alarm sorumluluğu", presentation.practicalInfo.onCallOrShift),
  ].filter((item): item is { label: string; value: string } => Boolean(item));
  const applicationSteps = [
    "Bilgilerini paylaş",
    "Role özel değerlendirmeyi tamamla",
    base.englishAssessmentMode === "active"
      ? "Kısa İngilizce değerlendirmeyi tamamla"
      : null,
    "Başvurunu gönder",
  ].filter((item): item is string => Boolean(item));
  const applicationNeeds = [
    "İletişim bilgileri",
    "Rol tercihlerin",
    "Role özel senaryo yanıtın",
    "Varsa proje veya GitHub bağlantın",
    base.englishAssessmentMode === "active" ? "Kısa İngilizce yanıtın" : null,
  ].filter((item): item is string => Boolean(item));
  const roleSummary = presentation.role.summary;

  const detail: PublicJobDetail = {
    ...base,
    state,
    companyDescription: base.company.description,
    companySignals: buildCompanySignals(base.company),
    roleSummary,
    responsibilities: presentation.role.responsibilities,
    successDefinition: presentation.role.successExpectation ?? "",
    realBusinessProblem: presentation.realJobProblem ?? "",
    mustHaveSkills: normalizeCandidateLabelList(parseJsonArray(row.mustHaveSkills)),
    niceToHaveSkills: normalizeCandidateLabelList(parseJsonArray(row.niceToHaveSkills)),
    techStack: normalizeCandidateLabelList(parseJsonArray(row.techStack), {
      preserveTechnicalTerms: true,
    }),
    conditions,
    applicationSteps,
    applicationNeeds,
    seoDescription: truncateText(
      roleSummary ||
        `${base.company.companyName} ${row.jobTitle} rolü için başvuru süreci.`,
      155
    ),
    jobPostingStructuredData: null,
  };
  return {
    ...detail,
    jobPostingStructuredData: buildPublicJobPostingStructuredData(detail),
  };
}

function mapPublicJobListItem(row: PublicJobRow): PublicJobListItem {
  const presentation = buildPublishedJobPresentation(row);
  const company = resolveCandidateFacingCompanyContext(row);
  const mustHaveSkills = normalizeCandidateLabelList(parseJsonArray(row.mustHaveSkills));
  const techStack = normalizeCandidateLabelList(parseJsonArray(row.techStack), {
    preserveTechnicalTerms: true,
  });
  const preview = uniqueValues([...mustHaveSkills, ...techStack]).slice(0, 3);
  const allSkillCount = uniqueValues([...mustHaveSkills, ...techStack]).length;
  const scenarioDisplay = candidateFacingScenarioDisplayForRow(row);

  return {
    id: row.id,
    jobAnalysisId: row.id,
    company,
    companyName: company.companyName,
    sector: company.sector,
    companyInitial: company.companyName.slice(0, 1).toLocaleUpperCase("tr-TR"),
    jobTitle: row.jobTitle,
    roleFamily: row.roleFamily,
    seniority: row.seniority,
    summary: presentation.role.summary,
    location: presentation.practicalInfo.location,
    workModel: presentation.practicalInfo.workModelLabel,
    salaryRange: presentation.practicalInfo.compensation,
    skillPreview: preview,
    remainingSkillCount: Math.max(0, allSkillCount - preview.length),
    candidateTimeLimit: presentation.evaluation.durationLabel,
    scenarioType: scenarioDisplay.categoryLabel,
    scenarioFormatLabel: scenarioDisplay.detailLabel,
    englishModuleEnabled: presentation.evaluation.englishAssessmentMode === "active",
    englishAssessmentMode: presentation.evaluation.englishAssessmentMode,
    scenarioPackageId: row.scenarioPackage?.id ?? "",
    publicJobPath: buildPublicJobPath(row.id),
    publicApplyPath: buildPublicApplyPath(row.id),
    publishedAt:
      dateToIso(row.publishedAt) ??
      dateToIso(row.scenarioPackage?.publishedAt) ??
      null,
  };
}

function candidateFacingScenarioDisplayForRow(row: PublicJobRow) {
  const dataPack = parseScenarioDataPack(row.scenarioPackage?.scenarioDataPackJson);
  return candidateFacingScenarioDisplay({
    scenarioFormat: dataPack?.scenarioFormat,
    scenarioType: row.scenarioPackage?.scenarioType,
  });
}

function normalizeScenarioFormat(value?: string | null) {
  return cleanText(value)
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function isSupportScenarioFormat(value: string) {
  return [
    "customer_support_troubleshooting",
    "customer_support_triage",
    "support_implementation",
  ].includes(value);
}

function hasExplicitCustomerSupportDisplaySignal(value: string) {
  return /\b(support engineer|technical support|customer support|implementation consultant|customer implementation|client onboarding|ticket|sla|incident escalation)\b|müşteri destek|musteri destek|müşteri şikayeti|musteri sikayeti|destek talebi|müşteri kurulumu|musteri kurulumu|konfigürasyon destek vakası|konfigurasyon destek vakasi/.test(value);
}

function normalizeDiscoveryFilters(searchParams: PublicSearchParams) {
  return {
    q: getParam(searchParams.q).toLocaleLowerCase("tr-TR"),
    roleFamily: getParam(searchParams.roleFamily),
    seniority: getParam(searchParams.seniority),
    workModel: getParam(searchParams.workModel),
    location: getParam(searchParams.location),
  };
}

function matchesDiscoveryFilters(
  job: PublicJobListItem,
  filters: PublicJobsDiscoveryResult["filters"]
) {
  if (filters.roleFamily && job.roleFamily !== filters.roleFamily) return false;
  if (filters.seniority && job.seniority !== filters.seniority) return false;
  if (filters.workModel && job.workModel !== filters.workModel) return false;
  if (filters.location && job.location !== filters.location) return false;
  if (!filters.q) return true;

  const haystack = [
    job.jobTitle,
    job.company.companyName,
    job.roleFamily,
    job.summary,
    ...job.skillPreview,
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  return haystack.includes(filters.q);
}

function parsePracticalHiringInfo(value: string | null | undefined): PracticalHiringInfo {
  const parsed = parseJsonObject<Record<string, unknown>>(value ?? "{}");
  const result = practicalHiringInfoSchema.safeParse(parsed);
  return result.success ? result.data : practicalHiringInfoSchema.parse({});
}

function formatSalaryRange(info: PracticalHiringInfo, rawJson: string) {
  const raw = parseJsonObject<Record<string, unknown>>(rawJson);
  const isPublic =
    raw.salaryVisible === true ||
    raw.salaryPublic === true ||
    raw.isSalaryPublic === true ||
    raw.showSalary === true;
  if (!isPublic) return null;
  if (typeof info.salaryMin !== "number" && typeof info.salaryMax !== "number") {
    return null;
  }
  const currency = info.salaryCurrency && info.salaryCurrency !== "Diğer"
    ? info.salaryCurrency
    : "";
  const min = typeof info.salaryMin === "number" ? formatNumber(info.salaryMin) : "";
  const max = typeof info.salaryMax === "number" ? formatNumber(info.salaryMax) : "";
  const range = min && max ? `${min} - ${max}` : min || max;
  return [range, currency].filter(Boolean).join(" ");
}

function formatStartDate(info: PracticalHiringInfo) {
  if (info.startDateType === "Tarih seç" && info.startDate) return info.startDate;
  return cleanText(info.startDateType);
}

function workModelLabel(value?: string | null) {
  const cleaned = cleanText(value);
  if (!cleaned) return null;
  if (cleaned === "Remote") return "Uzaktan";
  if (cleaned === "Farketmez") return "Esnek";
  if (cleaned === "Belirsiz / görüşmede netleşsin") return null;
  return cleaned;
}

function buildCompanySignals(company: CandidateFacingCompanyContext) {
  return uniqueValues(
    [company.productType, company.targetUsers, company.sector].filter(
      (item): item is string => Boolean(item)
    )
  ).slice(0, 3);
}

function valueRow(label: string, value?: string | null) {
  const cleaned = cleanText(value);
  return cleaned ? { label, value: cleaned } : null;
}

function cleanPublicText(value?: string | null) {
  const cleaned = cleanText(value);
  if (!cleaned) return "";
  const blocked = [
    /neda senaryo/i,
    /rubrik/i,
    /strong signal/i,
    /answer key/i,
    /scoring/i,
    /prompt/i,
    /normalizer/i,
    /provider/i,
  ];
  return cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line && !blocked.some((pattern) => pattern.test(line)))
    .map(normalizeCandidateFacingText)
    .join("\n");
}

function splitCandidateResponsibilities(value: string) {
  const normalized = normalizeCandidateFacingText(value);
  const candidates = normalized
    .split(/\n|;\s+/)
    .map((item) => item.replace(/^[-•]\s*/, "").trim())
    .filter(Boolean);
  const items = candidates.length > 1 ? candidates : splitSentences(normalized);
  return uniqueByNormalized(items.map(normalizeCandidateFacingText));
}

function splitSentences(value: string) {
  const parts = value
    .split(/(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);
  return parts.length ? parts : [value].filter(Boolean);
}

function dedupeCandidateProblemText(value: string, responsibilities: string[]) {
  const responsibilityKeys = new Set(responsibilities.map(normalizeForComparison));
  const lines = splitSentences(value)
    .flatMap((item) => item.split(/\n+/))
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item) => !responsibilityKeys.has(normalizeForComparison(item)))
    .filter((item) => !isInternalPublicText(item));
  return uniqueByNormalized(lines).join("\n");
}

function normalizeCandidateLabelList(
  values: string[],
  options: { preserveTechnicalTerms?: boolean } = {}
) {
  return uniqueByNormalized(
    values
      .map((value) =>
        options.preserveTechnicalTerms
          ? normalizeTechnologyLabel(value)
          : normalizeCandidateFacingText(value)
      )
      .map(cleanText)
      .filter(Boolean)
      .filter((value) => !isInternalPublicText(value))
  );
}

function normalizeCandidateFacingText(value: string) {
  const replacements: Array<[RegExp, string]> = [
    [/\bPatoni\b/g, "Patroni"],
    [/\bMonitoring\/observability\b/gi, "İzleme ve gözlemlenebilirlik"],
    [/Performance troubleshooting/gi, "Performans sorunlarını inceleme"],
    [/\bMonitoring\b/g, "İzleme"],
    [/\bavailability\b/gi, "erişilebilirlik"],
    [/\bcapacity\b/gi, "kapasite"],
    [/\bBackup\/recovery\b/g, "Yedekleme ve kurtarma"],
    [/\bbackup\/recovery\b/gi, "yedekleme ve kurtarma"],
    [/\btroubleshooting\b/gi, "sorun inceleme"],
    [/\bincident\b/gi, "vaka"],
    [/\bescalation\b/gi, "eskalasyon"],
    [/HA\/clustering concepts/gi, "HA ve cluster temelleri"],
    [
      /Oracle Database administration basics/gi,
      "Oracle Database yönetim temelleri",
    ],
  ];
  return replacements.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    value.trim()
  );
}

function normalizeTechnologyLabel(value: string) {
  return value.trim().replace(/\bPatoni\b/g, "Patroni");
}

function normalizeForComparison(value: string) {
  return normalizeCandidateFacingText(value)
    .toLocaleLowerCase("tr-TR")
    .replace(/[.,;:!?()[\]{}'"’“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueByNormalized(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const cleaned = cleanText(value);
    if (!cleaned) continue;
    const key = normalizeForComparison(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

function isInternalPublicText(value: string) {
  return /neda senaryo odak notu|scenario domain|selected scenario|scoring trace|strong signal|answer key|rubric|prisma|resolver|materialization/i.test(
    value
  );
}

function cleanText(value?: string | null) {
  return typeof value === "string" ? value.trim() : "";
}

function truncateText(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1).trim()}…`;
}

function getParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return cleanText(value[0]);
  return cleanText(value);
}

function uniqueValues(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(values.map((value) => cleanText(value)).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, "tr-TR"));
}

function dateToIso(value?: Date | string | null) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("tr-TR").format(value);
}

function parseJsonObject<T = Record<string, unknown>>(value: string): T {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as T)
      : ({} as T);
  } catch {
    return {} as T;
  }
}
