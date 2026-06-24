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
import { prepareReadyScenarioPackage } from "@/lib/scenario-packages-db";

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
  englishModuleEnabled: boolean;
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
  practicalHiringInfoJson: string;
  analysisOutputJson: string;
  scenarioBriefJson: string;
  publicationStatus: string | null;
  publishedAt: Date | string | null;
  scenarioPackage?: {
    id: string;
    status: string;
    title: string;
    scenarioType: string;
    estimatedDurationMinutes: number;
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
  let row = await prisma.jobAnalysis.findUnique({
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
    !row.scenarioPackage &&
    row.scenarioSuggestions.length > 0 &&
    (status === "PUBLISHED" || status === "PAUSED")
  ) {
    try {
      await prepareReadyScenarioPackage(row.id, {
        preservePublicationStatus: true,
        publishPackage: true,
      });
      row = await prisma.jobAnalysis.findUnique({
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
    } catch (error) {
      console.error("[public-jobs] scenario package repair failed", {
        jobAnalysisId,
        error,
      });
    }
  }
  if (!row) return null;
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
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      companyProfile: true,
      scenarioPackage: true,
    },
  });

  const allJobs = rows
    .filter(isJobOpenForPublicApplication)
    .map((row) => mapPublicJobListItem(row as PublicJobRow));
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
  let row = await prisma.jobAnalysis.findUnique({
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
    !row.scenarioPackage &&
    row.scenarioSuggestions.length > 0
  ) {
    try {
      await prepareReadyScenarioPackage(row.id, {
        preservePublicationStatus: true,
        publishPackage: status === "PUBLISHED",
      });
      row = await prisma.jobAnalysis.findUnique({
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
    } catch (error) {
      console.error("[public-jobs] detail scenario package repair failed", {
        jobAnalysisId,
        error,
      });
    }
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

export function resolveCandidateFacingCompanyContext(
  row: Pick<PublicJobRow, "scenarioBriefJson" | "companyProfile">
): CandidateFacingCompanyContext {
  const scenarioBrief = parseScenarioBrief(row.scenarioBriefJson);
  const companyName = cleanText(
    scenarioBrief?.companyName ?? row.companyProfile.companyName
  );
  const profileCompanyName = cleanText(row.companyProfile.companyName);
  const usesImportedContext =
    Boolean(scenarioBrief?.companyName) &&
    Boolean(companyName) &&
    companyName.toLocaleLowerCase("tr-TR") !==
      profileCompanyName.toLocaleLowerCase("tr-TR");
  const sector = cleanSector(scenarioBrief?.sector ?? row.companyProfile.sector);
  const productType = cleanText(
    scenarioBrief?.productType ??
      (usesImportedContext ? "" : row.companyProfile.productType)
  );
  const targetUsers = cleanText(
    scenarioBrief?.targetUsers ??
      (usesImportedContext ? "" : row.companyProfile.targetUsers)
  );

  return {
    companyName: companyName || profileCompanyName || "Firma",
    sector,
    productType: productType || null,
    targetUsers: targetUsers || null,
    description: usesImportedContext
      ? null
      : cleanPublicText(row.companyProfile.companyDescription),
    realBusinessProblems: usesImportedContext
      ? null
      : cleanPublicText(row.companyProfile.realBusinessProblems),
    usesImportedContext,
  };
}

export function candidateFacingScenarioFormat(value?: string | null) {
  const normalized = (value ?? "").toLocaleLowerCase("tr-TR");
  if (/incident|production|operasyon/.test(normalized)) {
    return "Operasyonel vaka incelemesi";
  }
  if (/debug|hata|kod okuma/.test(normalized)) {
    return "Kod inceleme ve hata ayıklama";
  }
  if (/veri|metrik|data/.test(normalized)) {
    return "Veri ve metrik analizi";
  }
  if (/müşteri|customer/.test(normalized)) {
    return "Müşteri vakası";
  }
  if (/test|kalite|qa/.test(normalized)) {
    return "Test ve doğrulama";
  }
  if (/mimari|review|liderlik|senior/.test(normalized)) {
    return "Teknik karar değerlendirmesi";
  }
  return "Role özel değerlendirme";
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
  const scenarioBrief = parseScenarioBrief(row.scenarioBriefJson);
  const practical = parsePracticalHiringInfo(row.practicalHiringInfoJson);
  const problemContext = scenarioBrief?.problemContext ?? [];
  const responsibilities = splitCandidateResponsibilities(
    cleanPublicText(row.firstMonthResponsibilities)
  );
  const realBusinessProblem =
    dedupeCandidateProblemText(
      cleanPublicText(problemContext.join("\n")) ||
        base.company.realBusinessProblems ||
        "",
      responsibilities
    );
  const conditions = [
    valueRow("Lokasyon", base.location),
    valueRow("Çalışma modeli", base.workModel),
    valueRow("Maaş aralığı", base.salaryRange),
    valueRow("Başlama tarihi", formatStartDate(practical)),
    valueRow("Mesai dışı nöbet / alarm sorumluluğu", practical.onCallExpectation),
  ].filter((item): item is { label: string; value: string } => Boolean(item));
  const applicationSteps = [
    "Bilgilerini paylaş",
    "Role özel değerlendirmeyi tamamla",
    row.englishModuleEnabled ? "Kısa İngilizce değerlendirmeyi tamamla" : null,
    "Başvurunu gönder",
  ].filter((item): item is string => Boolean(item));
  const applicationNeeds = [
    "İletişim bilgileri",
    "Rol tercihlerin",
    "Role özel senaryo yanıtın",
    "Varsa proje veya GitHub bağlantın",
    row.englishModuleEnabled ? "Kısa İngilizce yanıtın" : null,
  ].filter((item): item is string => Boolean(item));
  const roleSummary = cleanPublicText(row.jobPostText);

  const detail: PublicJobDetail = {
    ...base,
    state,
    companyDescription: base.company.description,
    companySignals: buildCompanySignals(base.company),
    roleSummary,
    responsibilities,
    successDefinition: cleanPublicText(row.successDefinition),
    realBusinessProblem,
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
  const company = resolveCandidateFacingCompanyContext(row);
  const practical = parsePracticalHiringInfo(row.practicalHiringInfoJson);
  const mustHaveSkills = normalizeCandidateLabelList(parseJsonArray(row.mustHaveSkills));
  const techStack = normalizeCandidateLabelList(parseJsonArray(row.techStack), {
    preserveTechnicalTerms: true,
  });
  const preview = uniqueValues([...mustHaveSkills, ...techStack]).slice(0, 3);
  const allSkillCount = uniqueValues([...mustHaveSkills, ...techStack]).length;
  const scenarioType = candidateFacingScenarioFormat(
    row.scenarioPackage?.scenarioType
  );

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
    summary: cleanPublicText(row.jobPostText),
    location: cleanText(practical.location) || null,
    workModel: workModelLabel(practical.workModel),
    salaryRange: formatSalaryRange(practical, row.practicalHiringInfoJson),
    skillPreview: preview,
    remainingSkillCount: Math.max(0, allSkillCount - preview.length),
    candidateTimeLimit:
      row.scenarioPackage?.estimatedDurationMinutes
        ? `${row.scenarioPackage.estimatedDurationMinutes} dakika`
        : row.candidateTimeLimit,
    scenarioType,
    englishModuleEnabled: Boolean(row.englishModuleEnabled),
    scenarioPackageId: row.scenarioPackage?.id ?? "",
    publicJobPath: buildPublicJobPath(row.id),
    publicApplyPath: buildPublicApplyPath(row.id),
    publishedAt:
      dateToIso(row.publishedAt) ??
      dateToIso(row.scenarioPackage?.publishedAt) ??
      null,
  };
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

function cleanSector(value?: string | null) {
  const cleaned = cleanText(value);
  if (!cleaned) return null;
  const normalized = cleaned.toLocaleLowerCase("tr-TR");
  if (normalized === "other" || normalized === "diğer") return null;
  return cleaned;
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
    .split(/\n|(?:^|\s)[-•]\s+|;\s+/)
    .flatMap((item) => item.split(/\s+-\s+/))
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
