import {
  parseJsonArray,
  parseScenarioBrief,
  practicalHiringInfoSchema,
  normalizeWorkModel,
  type PracticalHiringInfo,
} from "@/lib/job-analysis";
import { parseApprovedEvaluationPlan } from "@/lib/evaluation-framework/schema";
import { evaluationPlanSummary } from "@/lib/evaluation-framework/summary";
import type { ApprovedEvaluationPlan } from "@/lib/evaluation-framework/types";
import {
  parseAssessmentDurationMinutes,
  resolveEffectiveAssessmentDuration,
} from "@/lib/assessment-duration";
import { parseScenarioDataPack } from "@/lib/scenario-data-pack";
import {
  resolveEnglishAssessmentMode,
  type EnglishAssessmentMode,
} from "@/lib/english-role-fit";
import {
  resolvePersistedJobSectorSelection,
  type JobSectorSelection,
} from "@/lib/job-sector-selection";

export type { EnglishAssessmentMode } from "@/lib/english-role-fit";

export type PublishedJobPresentation = {
  version: "published-job-presentation-v1";
  accountContext: {
    companyId: string;
    companyName: string;
  };
  postingContext: {
    companyName: string | null;
    sector: string | null;
    sectorSelection: JobSectorSelection | null;
    productType: string | null;
    targetUsers: string[];
    companyDescription: string | null;
    source: "approved_job_analysis" | "ai_job_analysis" | "account_fallback";
  };
  displayCompanyName: string;
  role: {
    title: string;
    family: string;
    specialization: string | null;
    seniority: string;
    summary: string;
    successExpectation: string | null;
    responsibilities: string[];
  };
  practicalInfo: {
    location: string | null;
    workModel: string | null;
    workModelLabel: string | null;
    compensation: string | null;
    startDate: string | null;
    onCallOrShift: string | null;
  };
  evaluation: {
    durationMinutes: number | null;
    durationLabel: string;
    approachLabel: string;
    measurementAreas: string[];
    priorities: string[];
    englishAssessmentMode: EnglishAssessmentMode;
    englishAssessmentLabel: string;
  };
  selectedScenario: {
    id: string;
    title: string;
    problem: string;
    candidateTask: string;
    durationMinutes: number | null;
    scenarioType: string;
  } | null;
  realJobProblem: string | null;
};

export type PublishedJobPresentationRow = {
  id: string;
  companyProfileId: string;
  sectorCatalogId?: string | null;
  sectorLabel?: string | null;
  sectorSource?: string | null;
  sectorNormalized?: string | null;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  jobPostText: string;
  firstMonthResponsibilities: string;
  successDefinition: string;
  practicalHiringInfoJson: string;
  scenarioBriefJson: string;
  draftInputJson?: string | null;
  aiJobAnalysisDraftJson?: string | null;
  approvedEvaluationPlanJson?: string | null;
  englishAssessmentMode?: string | null;
  englishModuleEnabled?: boolean | null;
  englishModuleUseCases?: string | null;
  englishModuleIntensity?: string | null;
  englishScoreImpact?: string | null;
  voiceInterviewLanguageMode?: string | null;
  candidateTimeLimit?: string | null;
  scenarioPackage?: {
    id: string;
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

export function buildPublishedJobPresentation(
  row: PublishedJobPresentationRow
): PublishedJobPresentation {
  const scenarioBrief = parseScenarioBrief(row.scenarioBriefJson);
  const draftInput = parseJsonObject<Record<string, unknown>>(row.draftInputJson);
  const aiDraft = parseJsonObject<Record<string, unknown>>(row.aiJobAnalysisDraftJson);
  const practical = parsePracticalHiringInfo(row.practicalHiringInfoJson);
  const approvedPlan = parsePlan(row.approvedEvaluationPlanJson);
  const planSummary = approvedPlan ? evaluationPlanSummary(approvedPlan) : null;
  const finalWorkPack = parseScenarioDataPack(
    row.scenarioPackage?.scenarioDataPackJson
  );
  const durationResolution = resolveEffectiveAssessmentDuration({
    workPack: finalWorkPack,
    approvedEvaluationPlanDurationMinutes: approvedPlan?.durationMinutes,
    candidateTimeLimitMinutes: parseAssessmentDurationMinutes(
      row.candidateTimeLimit
    ),
  });
  const accountCompanyName = cleanText(row.companyProfile.companyName);
  const importedContext = objectAt(draftInput, "importContext");
  const approvedUsePostingCompany =
    importedContext?.useImportedCompanyContext === true ||
    importedContext?.useImportedCompanyContextOverride === true;
  const importedCompanyName = cleanText(
    stringAt(importedContext, "importedCompanyName") ||
      stringAt(importedContext, "importedCompany")
  );
  const scenarioCompanyName = cleanText(scenarioBrief?.companyName);
  const aiPostingCompanyName = cleanText(
    stringAt(objectAt(objectAt(aiDraft, "companyContext"), "postingCompanyName"), "value") ||
      stringAt(objectAt(objectAt(aiDraft, "rawOpenAiSnapshot"), "company")?.postingCompanyName, "value")
  );
  const draftCompanyName = cleanText(stringAt(draftInput, "companyName"));
  const postingCompanyName =
    (approvedUsePostingCompany && importedCompanyName) ||
    scenarioCompanyName ||
    (aiPostingCompanyName && aiPostingCompanyName !== accountCompanyName
      ? aiPostingCompanyName
      : "") ||
    draftCompanyName ||
    "";
  const displayCompanyName = postingCompanyName || accountCompanyName || "Firma";
  const usesPostingCompany =
    Boolean(postingCompanyName) &&
    normalizeForComparison(postingCompanyName) !== normalizeForComparison(accountCompanyName);
  const postingSource = postingCompanyName
    ? scenarioCompanyName || importedCompanyName || draftCompanyName
      ? "approved_job_analysis"
      : "ai_job_analysis"
    : "account_fallback";
  const sectorSelection = resolvePersistedJobSectorSelection(row);
  const sector = sectorSelection?.label ?? null;
  const productType =
    cleanText(scenarioBrief?.productType) ||
    cleanText(stringAt(draftInput, "productType")) ||
    cleanText(stringAt(objectAt(objectAt(aiDraft, "companyContext"), "productType"), "value")) ||
    (usesPostingCompany ? "" : cleanText(row.companyProfile.productType));
  const targetUsers = splitTargetUsers(
    cleanText(scenarioBrief?.targetUsers) ||
      cleanText(stringAt(draftInput, "targetUsers")) ||
      (usesPostingCompany ? "" : cleanText(row.companyProfile.targetUsers))
  );
  const selectedScenario = row.scenarioPackage
    ? {
        id: row.scenarioPackage.id,
        title: cleanText(row.scenarioPackage.title),
        problem: cleanPublicText(row.scenarioPackage.problemContext),
        candidateTask: cleanPublicText(row.scenarioPackage.candidateTask),
        durationMinutes: durationResolution.durationMinutes,
        scenarioType: cleanText(row.scenarioPackage.scenarioType),
      }
    : null;
  const approvedRealProblem = cleanPublicText(stringAt(draftInput, "realBusinessProblems"));
  const realJobProblem =
    cleanPublicText(selectedScenario?.problem) ||
    approvedRealProblem ||
    null;
  const durationMinutes = durationResolution.durationMinutes;
  const englishMode = resolveEnglishAssessmentMode({
    explicitMode: row.englishAssessmentMode,
    enabled: row.englishModuleEnabled,
    scoreImpact: row.englishScoreImpact,
    voiceInterviewLanguageMode: row.voiceInterviewLanguageMode,
  });

  return {
    version: "published-job-presentation-v1",
    accountContext: {
      companyId: row.companyProfileId,
      companyName: accountCompanyName,
    },
    postingContext: {
      companyName: postingCompanyName || null,
      sector,
      sectorSelection,
      productType: productType || null,
      targetUsers,
      companyDescription: usesPostingCompany
        ? null
        : cleanPublicText(row.companyProfile.companyDescription) || null,
      source: postingSource,
    },
    displayCompanyName,
    role: {
      title: cleanText(row.jobTitle),
      family: cleanText(row.roleFamily),
      specialization: cleanText(stringAt(draftInput, "roleSpecialization")) || null,
      seniority: cleanText(row.seniority),
      summary: cleanPublicText(row.jobPostText),
      successExpectation: normalizeSuccessExpectation(row.successDefinition),
      responsibilities: splitPresentationList(row.firstMonthResponsibilities),
    },
    practicalInfo: {
      location: cleanText(practical.location) || null,
      workModel: cleanText(practical.workModel) || null,
      workModelLabel: workModelLabel(practical.workModel),
      compensation: formatSalaryRange(practical, row.practicalHiringInfoJson),
      startDate: formatStartDate(practical),
      onCallOrShift: cleanText(practical.onCallExpectation) || null,
    },
    evaluation: {
      durationMinutes,
      durationLabel: durationMinutes ? `${durationMinutes} dakika` : "Süre netleşmedi",
      approachLabel: planSummary?.approachLabel ?? cleanText(row.scenarioPackage?.scenarioType),
      measurementAreas: planSummary?.measurementAreaLabels ?? [],
      priorities: planSummary?.priorityLabels ?? [],
      englishAssessmentMode: englishMode,
      englishAssessmentLabel: englishAssessmentLabel(englishMode),
    },
    selectedScenario,
    realJobProblem,
  };
}

export function splitPresentationList(value?: string | null) {
  const text = cleanPublicText(value);
  if (!text) return [];
  const lines = text
    .split(/\r?\n/)
    .flatMap((line) => splitLineStartBullets(line))
    .map((item) => item.trim())
    .filter(Boolean);
  const items = lines.length > 1 ? lines : splitSentences(text);
  return uniqueByNormalized(items.map(cleanPublicText));
}

export function normalizeSuccessExpectation(value?: string | null) {
  const text = cleanPublicText(value);
  if (!text) return null;
  return text.replace(/^Aday\s+(?=[A-Z][a-z]+\b)/, "").trim() || null;
}

export function englishAssessmentLabel(mode: EnglishAssessmentMode) {
  if (mode === "active") return "Aktif / kısa İngilizce adımı";
  if (mode === "report_only") return "Sadece raporda öneri";
  return "Kullanılmıyor";
}

export function workModelLabel(value?: string | null) {
  const model = normalizeWorkModel(value);
  if (model === "onsite") return "Ofisten / On-site";
  if (model === "hybrid") return "Hibrit";
  if (model === "remote") return "Uzaktan";
  if (model === "unknown") return null;
  return null;
}

function parsePlan(value?: string | null): ApprovedEvaluationPlan | undefined {
  if (!value) return undefined;
  try {
    return parseApprovedEvaluationPlan(JSON.parse(value)) ?? undefined;
  } catch {
    return undefined;
  }
}

function parsePracticalHiringInfo(value?: string | null): PracticalHiringInfo {
  const parsed = parseJsonObject<Record<string, unknown>>(value);
  const result = practicalHiringInfoSchema.safeParse(parsed);
  if (result.success) return result.data;
  const fallback = practicalHiringInfoSchema.parse({});
  return {
    ...fallback,
    location:
      typeof parsed.location === "string" ? parsed.location.trim() : fallback.location,
    workModel:
      typeof parsed.workModel === "string"
        ? (parsed.workModel.trim() as PracticalHiringInfo["workModel"])
        : fallback.workModel,
    startDateType:
      typeof parsed.startDateType === "string"
        ? (parsed.startDateType.trim() as PracticalHiringInfo["startDateType"])
        : fallback.startDateType,
    startDate:
      typeof parsed.startDate === "string" ? parsed.startDate.trim() : fallback.startDate,
    onCallExpectation:
      typeof parsed.onCallExpectation === "string"
        ? (parsed.onCallExpectation.trim() as PracticalHiringInfo["onCallExpectation"])
        : fallback.onCallExpectation,
  };
}

function formatStartDate(info: PracticalHiringInfo) {
  if (info.startDateType === "Tarih seç" && info.startDate) return info.startDate;
  return cleanText(info.startDateType) || null;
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
  const visible = cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line && !blocked.some((pattern) => pattern.test(line)))
    .join("\n");
  return normalizeCandidateFacingText(visible);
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

function splitLineStartBullets(line: string) {
  const bullet = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)$/);
  return bullet?.[1] ? [bullet[1]] : [line];
}

function splitSentences(value: string) {
  const parts = value
    .split(/(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);
  return parts.length ? parts : [value].filter(Boolean);
}

function splitTargetUsers(value: string) {
  return uniqueByNormalized(parseJsonArray(value).length ? parseJsonArray(value) : value.split(/[,;\n]/));
}

function stringAt(value: unknown, key: string) {
  return value && typeof value === "object" && key in value
    ? typeof (value as Record<string, unknown>)[key] === "string"
      ? ((value as Record<string, unknown>)[key] as string)
      : ""
    : "";
}

function objectAt(value: unknown, key: string) {
  return value && typeof value === "object" && key in value
    ? ((value as Record<string, unknown>)[key] as Record<string, unknown>)
    : undefined;
}

function cleanText(value?: string | null) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeForComparison(value?: string | null) {
  return cleanText(value)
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

function parseJsonObject<T = Record<string, unknown>>(value?: string | null): T {
  try {
    const parsed = JSON.parse(value ?? "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as T)
      : ({} as T);
  } catch {
    return {} as T;
  }
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("tr-TR").format(value);
}
