import { z } from "zod";
import {
  ENGLISH_ROLE_FIT_INTENSITIES,
  ENGLISH_ASSESSMENT_MODES,
  ENGLISH_ROLE_FIT_USE_CASES,
  ENGLISH_SCORE_IMPACTS,
  VOICE_INTERVIEW_LANGUAGE_MODES,
} from "@/lib/english-role-fit";
import { deriveScenarioTaxonomy } from "@/lib/scenario-taxonomy";
import { approvedEvaluationPlanSchema } from "@/lib/evaluation-framework/schema";
import {
  EVALUATION_INTENTS,
  type ApprovedEvaluationPlan,
  type EvaluationIntent,
} from "@/lib/evaluation-framework/types";
import type {
  CompanyResearchResult,
  ReconciledJobContext,
} from "@/lib/company-research";
import {
  JOB_SECTOR_SOURCES,
  type JobSectorSelection,
} from "@/lib/job-sector-selection";
import {
  LEGACY_COMPATIBLE_SECTOR_LABELS,
  type LegacySectorLabel,
  type SectorCatalogLabel,
} from "@/lib/sector-catalog";

export const SECTORS = LEGACY_COMPATIBLE_SECTOR_LABELS;
export type LegacyCompatibleSectorLabel = SectorCatalogLabel | LegacySectorLabel;

export const ROLE_FAMILIES = [
  "Frontend",
  "Backend",
  "Full-stack",
  "Mobile",
  "AI Engineering",
  "AI Evaluation",
  "QA/Test Automation",
  "DevOps/Platform",
  "Data/Analytics",
  "Other",
] as const;

export const SENIORITIES = [
  "Intern",
  "Junior",
  "Junior+",
  "Mid",
  "Senior",
] as const;

export const SKILL_ATLAS_AREAS = [
  "Kod okuma ve debugging",
  "Problem çözme ve algoritmik düşünme",
  "Framework kullanımı",
  "API ve veri akışı",
  "Veri tabanı / veri modelleme",
  "Kod kalitesi ve mimari ayrım",
  "Test ve kalite farkındalığı",
  "Teknik iletişim ve karar açıklama",
] as const;

export const EVALUATION_PRIORITIES = [
  "Hız",
  "Kalite",
  "Test",
  "Mimari",
  "Ürün mantığı",
  "Teknik iletişim",
  "Operasyonel güvenilirlik",
] as const;

export const ANALYSIS_DEPTHS = [
  "Hızlı Analiz",
  "Dengeli Analiz",
  "Orta Seviye Analiz",
  "İleri Seviye Analiz",
  "Derin Analiz",
] as const;

export const CANDIDATE_TIME_LIMITS = [
  "8 dakika",
  "12 dakika",
  "15 dakika",
  "20 dakika",
  "40 dakika",
  "55 dakika",
] as const;

export const SCENARIO_PREFERENCES = [
  "Debugging senaryosu",
  "Ürün/veri akışı senaryosu",
  "Kod okuma senaryosu",
  "Mimari karar senaryosu",
  "API/veri modelleme senaryosu",
  "Test/kalite senaryosu",
  "Senior review simülasyonu",
  "Teknik liderlik simülasyonu",
  "Mimari karar review’u",
  "Incident / production readiness review’u",
  "Ekip standardı / code review simülasyonu",
] as const;

export const PRACTICAL_WORK_MODELS = [
  "",
  "onsite",
  "hybrid",
  "remote",
  "unknown",
] as const;

export type WorkModel = Exclude<(typeof PRACTICAL_WORK_MODELS)[number], "">;

export function normalizeWorkModel(value: unknown): (typeof PRACTICAL_WORK_MODELS)[number] {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (!text) return "";
  const normalized = text
    .toLocaleLowerCase("tr-TR")
    .replace(/[._]/g, " ")
    .replace(/\s+/g, " ");
  if (/^(onsite|on site|on-site|office|in office|in-office|ofis|ofisten)$/.test(normalized)) {
    return "onsite";
  }
  if (/5\s*days?\s*(in|at)\s*(the\s*)?office|tam zamanlı ofis/.test(normalized)) {
    return "onsite";
  }
  if (/^(hybrid|hibrit|partly remote|partially remote)$/.test(normalized)) {
    return "hybrid";
  }
  if (/\b\d+\s*days?\s*(office|ofis)\b/.test(normalized)) {
    return "hybrid";
  }
  if (/^(remote|fully remote|work from home|wfh|uzaktan)$/.test(normalized)) {
    return "remote";
  }
  if (/farketmez|esnek|belirsiz|görüşmede|gorusmede|unknown/.test(normalized)) {
    return "unknown";
  }
  return "";
}

export const PRACTICAL_START_DATE_TYPES = [
  "",
  "Hemen",
  "2 hafta içinde",
  "1 ay içinde",
  "Tarih seç",
  "Görüşmede netleşsin",
] as const;

export const PRACTICAL_ON_CALL_EXPECTATIONS = [
  "",
  "Yok",
  "Var",
  "Belirsiz",
  "Görüşmede netleşsin",
] as const;

export const PRACTICAL_SALARY_CURRENCIES = [
  "TRY",
  "USD",
  "EUR",
  "Diğer",
] as const;

export const importContextSchema = z
  .object({
    importedCompanyName: z.string().trim().optional().default(""),
    originalSectorLabel: z.string().trim().optional().default(""),
    canonicalSector: z.string().trim().max(100).optional(),
    sectorMappingReason: z.string().trim().optional().default(""),
    scenarioFocus: z.string().trim().optional().default(""),
    useImportedCompanyContext: z.boolean().optional().default(false),
  })
  .optional();

const practicalSalaryAmountSchema = z.preprocess((value) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "number") return Number.isFinite(value) ? value : value;
  if (typeof value !== "string") return value;

  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const normalized = trimmed.replace(/[^\d]/g, "");
  if (!normalized) return value;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : value;
}, z.number().int().nonnegative().optional());

export const practicalHiringInfoSchema = z
  .object({
    location: z.string().trim().optional().default(""),
    workModel: z
      .preprocess((value) => normalizeWorkModel(value), z.enum(PRACTICAL_WORK_MODELS))
      .optional()
      .default(""),
    salaryMin: practicalSalaryAmountSchema,
    salaryMax: practicalSalaryAmountSchema,
    salaryCurrency: z.enum(PRACTICAL_SALARY_CURRENCIES).optional().default("TRY"),
    compensationNote: z.string().trim().optional(),
    startDateType: z.enum(PRACTICAL_START_DATE_TYPES).optional().default(""),
    startDate: z.string().trim().optional().default(""),
    onCallExpectation: z
      .enum(PRACTICAL_ON_CALL_EXPECTATIONS)
      .optional()
      .default(""),
  })
  .superRefine((value, ctx) => {
    if (
      typeof value.salaryMin === "number" &&
      typeof value.salaryMax === "number" &&
      value.salaryMin > value.salaryMax
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["salaryMin"],
        message: "Minimum maaş maksimumdan büyük olamaz.",
      });
    }
  })
  .default({
    location: "",
    workModel: "",
    salaryMin: undefined,
    salaryMax: undefined,
    salaryCurrency: "TRY",
    startDateType: "",
    startDate: "",
    onCallExpectation: "",
  });

export const jobAnalysisInputSchema = z.object({
  companyName: z.string().trim().min(1),
  sector: z.string().trim().max(100).optional().default(""),
  sectorSelection: z
    .object({
      source: z.enum(JOB_SECTOR_SOURCES),
      catalogId: z.string().trim().nullable().optional().default(null),
      label: z.string().max(120).optional().default(""),
    })
    .optional(),
  productType: z.string().trim().min(1),
  targetUsers: z.string().trim().min(1),
  companyDescription: z.string().trim().min(1),
  realBusinessProblems: z.string().trim().min(1),
  jobTitle: z.string().trim().min(1),
  roleFamily: z.enum(ROLE_FAMILIES),
  seniority: z.enum(SENIORITIES),
  jobPostText: z.string().trim().min(1),
  firstMonthResponsibilities: z.string().trim().min(1),
  successDefinition: z.string().trim().min(1),
  techStack: z.array(z.string().trim().min(1)).default([]),
  mustHaveSkills: z.array(z.string().trim().min(1)).default([]),
  niceToHaveSkills: z.array(z.string().trim().min(1)).default([]),
  criticalSkillAreas: z.array(z.enum(SKILL_ATLAS_AREAS)).default([]),
  evaluationPriorities: z.array(z.enum(EVALUATION_PRIORITIES)).default([]),
  analysisDepth: z.enum(ANALYSIS_DEPTHS).default("Hızlı Analiz"),
  candidateTimeLimit: z.enum(CANDIDATE_TIME_LIMITS),
  scenarioPreference: z.enum(SCENARIO_PREFERENCES),
  wantsCustomScenario: z.boolean().default(false),
  customScenarioText: z.string().trim().optional().default(""),
  customScenarioGoal: z.string().trim().optional().default(""),
  englishModuleEnabled: z.boolean().default(false),
  englishAssessmentMode: z.enum(ENGLISH_ASSESSMENT_MODES).default("disabled"),
  englishModuleUseCases: z
    .array(z.enum(ENGLISH_ROLE_FIT_USE_CASES))
    .default([]),
  englishModuleIntensity: z.enum(ENGLISH_ROLE_FIT_INTENSITIES).default("SHORT"),
  englishScoreImpact: z.enum(ENGLISH_SCORE_IMPACTS).default("REPORT_ONLY"),
  voiceInterviewLanguageMode: z
    .enum(VOICE_INTERVIEW_LANGUAGE_MODES)
    .default("TURKISH"),
  practicalHiringInfo: practicalHiringInfoSchema,
  importContext: importContextSchema,
  roleIntelligenceSnapshot: z.unknown().optional(),
  companyResearch: z.unknown().optional(),
  reconciledContext: z.unknown().optional(),
  aiJobAnalysisDraft: z.unknown().optional(),
  aiJobAnalysisRunId: z.string().trim().optional(),
  evaluationIntent: z.enum(EVALUATION_INTENTS).default("balanced_evidence"),
  approvedEvaluationPlan: approvedEvaluationPlanSchema.optional(),
  aiEvaluationPlanDraft: z.unknown().optional(),
});

type ParsedJobAnalysisInput = z.infer<typeof jobAnalysisInputSchema>;
export type JobAnalysisInput = Omit<
  ParsedJobAnalysisInput,
  | "evaluationIntent"
  | "approvedEvaluationPlan"
  | "aiEvaluationPlanDraft"
  | "englishAssessmentMode"
  | "sectorSelection"
> & {
  englishAssessmentMode?: ParsedJobAnalysisInput["englishAssessmentMode"];
  sectorSelection?: JobSectorSelection;
  evaluationIntent?: ParsedJobAnalysisInput["evaluationIntent"];
  approvedEvaluationPlan?: ApprovedEvaluationPlan;
  aiEvaluationPlanDraft?: unknown;
};
export type PracticalHiringInfo = z.infer<typeof practicalHiringInfoSchema>;

export type JobAnalysisOutput = {
  companyContextSummary: string;
  roleFamily: string;
  seniority: string;
  criticalSkillAtlasAreas: string[];
  recommendedDuration: string;
  businessProblems: string[];
  testedSkillRecommendations: string[];
  supportingSkillRecommendations: string[];
  recommendedScenarioType: string;
  scenarioBriefText: string;
  customScenarioIncluded: boolean;
  customScenarioNote?: string;
  evaluationPlanSummary?: {
    evaluationIntent: EvaluationIntent;
    measurementAreas: string[];
    priorities: string[];
    approach: string;
    durationMinutes: number;
    depth: string;
  };
};

export type ScenarioBrief = {
  companyName: string;
  sector: string;
  sectorSelection?: JobSectorSelection;
  productType: string;
  targetUsers: string;
  roleFamily: string;
  seniority: string;
  jobTitle: string;
  candidateTimeLimit: string;
  scenarioPreference: string;
  recommendedScenarioType: string;
  scenarioContext: string;
  roleIntelligenceGuidance?: {
    canonicalRole?: string;
    avoidAreas?: string[];
  };
  companyResearch?: CompanyResearchResult;
  reconciledContext?: ReconciledJobContext;
  scenarioGuardrails?: string[];
  problemContext: string[];
  measuredSkillAreas: string[];
  testedSkills: string[];
  supportingSkills: string[];
  expectedSignals: string[];
  followUpDirections: string[];
  successDefinition: string;
  practicalHiringInfo?: PracticalHiringInfo;
  aiJobAnalysisDraft?: {
    analysisRunId: string;
    schemaVersion: string;
    role?: string | null;
    roleFamily?: string | null;
    seniority?: string | null;
    focus: string[];
    avoidAsPrimary: string[];
    readiness: string;
  };
  approvedEvaluationPlan?: {
    schemaVersion: string;
    catalogVersion: string;
    evaluationIntent: EvaluationIntent;
    measurementAreaIds: string[];
    customMeasurementAreas: string[];
    priorityIds: string[];
    approachId: string;
    durationMinutes: number;
    depth: string;
    planInputHash: string;
  };
};

export type JobAnalysisResult = {
  analysisOutput: JobAnalysisOutput;
  scenarioBrief: ScenarioBrief;
};

const ROLE_AREA_MAP: Record<string, string[]> = {
  Frontend: [
    "Framework kullanımı",
    "API ve veri akışı",
    "Kod okuma ve debugging",
    "Teknik iletişim ve karar açıklama",
  ],
  Backend: [
    "API ve veri akışı",
    "Veri tabanı / veri modelleme",
    "Kod kalitesi ve mimari ayrım",
    "Test ve kalite farkındalığı",
  ],
  "Full-stack": [
    "API ve veri akışı",
    "Framework kullanımı",
    "Veri tabanı / veri modelleme",
    "Kod kalitesi ve mimari ayrım",
    "Kod okuma ve debugging",
  ],
  Mobile: [
    "Framework kullanımı",
    "API ve veri akışı",
    "Test ve kalite farkındalığı",
    "Teknik iletişim ve karar açıklama",
  ],
  "AI Evaluation": [
    "Test ve kalite farkındalığı",
    "Problem çözme ve algoritmik düşünme",
    "Teknik iletişim ve karar açıklama",
    "Kod okuma ve debugging",
  ],
  "QA/Test Automation": [
    "Test ve kalite farkındalığı",
    "Kod okuma ve debugging",
    "Teknik iletişim ve karar açıklama",
    "Problem çözme ve algoritmik düşünme",
  ],
  "DevOps/Platform": [
    "Kod okuma ve debugging",
    "Kod kalitesi ve mimari ayrım",
    "Test ve kalite farkındalığı",
    "Teknik iletişim ve karar açıklama",
  ],
  "Data/Analytics": [
    "Veri tabanı / veri modelleme",
    "Problem çözme ve algoritmik düşünme",
    "API ve veri akışı",
    "Teknik iletişim ve karar açıklama",
  ],
};

export function buildJobAnalysis(input: JobAnalysisInput): JobAnalysisResult {
  const isSenior = isSeniorInput(input);
  const roleAreas = ROLE_AREA_MAP[input.roleFamily] ?? [
    "Kod okuma ve debugging",
    "Teknik iletişim ve karar açıklama",
    "Kod kalitesi ve mimari ayrım",
  ];
  const criticalSkillAtlasAreas = unique([
    ...input.criticalSkillAreas,
    ...roleAreas,
  ]).slice(0, 6);
  const testedSkills = recommendTestedSkills(input);
  const supportingSkills = recommendSupportingSkills(input, testedSkills);
  const scenarioDirection = scenarioDirectionFor(input);
  const scenarioTaxonomy = deriveScenarioTaxonomy({
    roleFamily: input.roleFamily,
    jobTitle: input.jobTitle,
    scenarioType: scenarioDirection.type,
    problemContext: scenarioDirection.context,
    candidateTask: input.customScenarioText,
    testedSkills: [...testedSkills, ...input.techStack, ...input.mustHaveSkills],
    measuredSkillAreas: criticalSkillAtlasAreas,
    supportingSkills: [...supportingSkills, ...input.niceToHaveSkills],
  });
  const recommendedScenarioType =
    isSenior
      ? "Senior Teknik Liderlik Simülasyonu"
      :
    input.wantsCustomScenario && input.customScenarioText
      ? "Firma senaryosu üzerinden yapılandırılmış değerlendirme"
      : scenarioTaxonomy.formatLabel;
  const businessProblems = extractBusinessProblems(input);
  const scenarioBrief = buildScenarioBriefJson({
    input,
    criticalSkillAtlasAreas,
    testedSkills,
    supportingSkills,
    scenarioDirection,
    recommendedScenarioType,
    businessProblems,
  });

  return {
    analysisOutput: {
      companyContextSummary: `${input.companyName}, ${input.sector} alanında ${input.productType} geliştiren; hedef kullanıcı olarak ${input.targetUsers} kitlesine odaklanan bir yapı olarak okunuyor. Bu analiz, senaryo motoruna verilecek rol ve firma bağlamını hazırlar.`,
      roleFamily: input.roleFamily,
      seniority: input.seniority,
      recommendedDuration: input.candidateTimeLimit,
      businessProblems,
      criticalSkillAtlasAreas,
      testedSkillRecommendations: testedSkills,
      supportingSkillRecommendations: supportingSkills,
      recommendedScenarioType,
      scenarioBriefText: buildScenarioBriefText({
        input,
        criticalSkillAtlasAreas,
        testedSkills,
        supportingSkills,
        scenarioDirection,
        recommendedScenarioType,
      }),
      customScenarioIncluded: input.wantsCustomScenario && Boolean(input.customScenarioText),
      customScenarioNote:
        input.wantsCustomScenario && input.customScenarioText
          ? "NEDA ileride bu senaryonun hangi becerileri ölçtüğünü ayrıca analiz edecek."
          : undefined,
    },
    scenarioBrief,
  };
}

export function parseJsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function parseAnalysisOutput(value: string): JobAnalysisOutput {
  const parsed = JSON.parse(value) as Partial<JobAnalysisOutput> & {
    estimatedSeniority?: string;
    highlightedBusinessProblems?: string[];
    testedSkills?: string[];
    supportingSkills?: string[];
    scenarioEngineBrief?: string;
  };

  return {
    companyContextSummary: parsed.companyContextSummary ?? "",
    roleFamily: parsed.roleFamily ?? "",
    seniority: parsed.seniority ?? parsed.estimatedSeniority ?? "",
    recommendedDuration: parsed.recommendedDuration ?? "",
    businessProblems: sanitizeBusinessProblemBullets(
      parsed.businessProblems ?? parsed.highlightedBusinessProblems ?? []
    ),
    criticalSkillAtlasAreas: parsed.criticalSkillAtlasAreas ?? [],
    testedSkillRecommendations:
      parsed.testedSkillRecommendations ?? parsed.testedSkills ?? [],
    supportingSkillRecommendations:
      parsed.supportingSkillRecommendations ?? parsed.supportingSkills ?? [],
    recommendedScenarioType: parsed.recommendedScenarioType ?? "",
    scenarioBriefText: parsed.scenarioBriefText ?? parsed.scenarioEngineBrief ?? "",
    customScenarioIncluded: parsed.customScenarioIncluded ?? false,
    customScenarioNote: parsed.customScenarioNote,
    evaluationPlanSummary: parsed.evaluationPlanSummary,
  };
}

export function parseScenarioBrief(value: string): ScenarioBrief | null {
  try {
    const parsed = JSON.parse(value) as ScenarioBrief;
    return {
      ...parsed,
      problemContext: sanitizeBusinessProblemBullets(parsed.problemContext ?? []),
    };
  } catch {
    return null;
  }
}

export function sanitizeBusinessProblemBullets(input: string[]): string[] {
  const seen = new Set<string>();
  const sanitized: string[] = [];

  for (const rawItem of input) {
    const cleaned = cleanBusinessProblemBullet(rawItem);
    if (!cleaned) continue;

    const key = cleaned.toLocaleLowerCase("tr-TR");
    if (seen.has(key)) continue;
    seen.add(key);
    sanitized.push(cleaned);
  }

  return sanitized;
}

function buildScenarioBriefJson({
  input,
  criticalSkillAtlasAreas,
  testedSkills,
  supportingSkills,
  scenarioDirection,
  recommendedScenarioType,
  businessProblems,
}: {
  input: JobAnalysisInput;
  criticalSkillAtlasAreas: string[];
  testedSkills: string[];
  supportingSkills: string[];
  scenarioDirection: { type: string; context: string };
  recommendedScenarioType: string;
  businessProblems: string[];
}): ScenarioBrief {
  return {
    companyName: input.companyName,
    sector: input.sector,
    sectorSelection: input.sectorSelection,
    productType: input.productType,
    targetUsers: input.targetUsers,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    jobTitle: input.jobTitle,
    candidateTimeLimit: input.candidateTimeLimit,
    scenarioPreference: input.scenarioPreference,
    recommendedScenarioType,
    scenarioContext: scenarioDirection.context,
    companyResearch: isCompanyResearchResult(input.companyResearch)
      ? input.companyResearch
      : undefined,
    reconciledContext: isReconciledJobContext(input.reconciledContext)
      ? input.reconciledContext
      : undefined,
    scenarioGuardrails: isReconciledJobContext(input.reconciledContext)
      ? input.reconciledContext.scenarioGuardrails
      : undefined,
    problemContext: businessProblems,
    measuredSkillAreas: criticalSkillAtlasAreas,
    testedSkills,
    supportingSkills,
    expectedSignals: expectedSignalsFor(input.roleFamily),
    followUpDirections: followUpDirectionsFor(input.roleFamily),
    successDefinition: input.successDefinition,
  };
}

function buildScenarioBriefText({
      input,
      criticalSkillAtlasAreas,
      testedSkills,
      supportingSkills,
      scenarioDirection,
      recommendedScenarioType,
}: {
  input: JobAnalysisInput;
  criticalSkillAtlasAreas: string[];
  testedSkills: string[];
  supportingSkills: string[];
  scenarioDirection: { type: string; context: string };
  recommendedScenarioType: string;
}) {
  const customNote =
    input.wantsCustomScenario && input.customScenarioText
      ? ` Firma kendi senaryosunu eklemek istiyor: ${input.customScenarioText}${
          input.customScenarioGoal ? ` Amaç: ${input.customScenarioGoal}` : ""
        }`
      : "";

  return [
    `${input.jobTitle} rolü için ${input.seniority} seviyesine uygun, ${input.candidateTimeLimit} içinde tamamlanabilecek bir ${recommendedScenarioType.toLowerCase()} hazırlanmalı.`,
    `Firma bağlamı: ${input.sector} / ${input.productType}. Senaryo yönü: ${scenarioDirection.context}.`,
    isReconciledJobContext(input.reconciledContext) &&
    input.reconciledContext.scenarioGuardrails.length
      ? `Context guardrails: ${input.reconciledContext.scenarioGuardrails.join(" ")}`
      : "",
    `Ölçülecek ana alanlar: ${criticalSkillAtlasAreas.join(", ")}.`,
    `Test edilecek yetenekler: ${testedSkills.join(", ")}. Destekleyici yetenekler profil bağlamı olarak okunmalı: ${supportingSkills.join(", ") || "belirtilmedi"}.`,
    `Başarı tanımı: ${input.successDefinition}`,
    customNote,
  ]
    .filter(Boolean)
    .join(" ");
}

function isCompanyResearchResult(value: unknown): value is CompanyResearchResult {
  return value !== null && typeof value === "object" && "status" in value;
}

function isReconciledJobContext(value: unknown): value is ReconciledJobContext {
  return (
    value !== null &&
    typeof value === "object" &&
    "roleContextType" in value &&
    "scenarioGuardrails" in value
  );
}

function recommendTestedSkills(input: JobAnalysisInput) {
  const roleDefaults: Record<string, string[]> = {
    Frontend: ["React", "TypeScript", "REST API", "State"],
    Backend: ["API tasarımı", "Veri modelleme", "Hata yönetimi", "Test"],
    "Full-stack": ["React", "REST API", "Veri modelleme", "Mimari ayrım"],
    Mobile: ["Mobil framework", "API/veri akışı", "UI state", "Test"],
    "AI Evaluation": ["Yanıt değerlendirme", "Prompt stres testi", "Risk/bias analizi", "Yapılandırılmış geri bildirim"],
    "QA/Test Automation": ["Test tasarımı", "Debugging", "Otomasyon mantığı", "Teknik iletişim"],
    "DevOps/Platform": ["Operasyonel güvenilirlik", "Debugging", "Konfigürasyon", "Teknik iletişim"],
    "Data/Analytics": ["Veri modelleme", "Problem çözme", "Veri akışı", "Teknik iletişim"],
  };
  return unique([
    ...input.mustHaveSkills,
    ...(roleDefaults[input.roleFamily] ?? ["Debugging", "Teknik iletişim"]),
  ]).slice(0, 4);
}

function recommendSupportingSkills(input: JobAnalysisInput, testedSkills: string[]) {
  const isOpsOrDba =
    input.roleFamily === "DevOps/Platform" ||
    [...input.techStack, ...input.mustHaveSkills, ...input.niceToHaveSkills].some(
      (skill) =>
        /postgresql|oracle|patroni|pgbouncer|haproxy|prometheus|grafana|linux|database|backup|recovery|replication/i.test(
          skill
        )
    );
  const sourceItems = isOpsOrDba
    ? [
        ...input.techStack,
        ...input.niceToHaveSkills,
        ...input.evaluationPriorities.map((priority) => `${priority} odağı`),
      ]
    : [
        ...input.niceToHaveSkills,
        ...input.techStack,
        ...input.evaluationPriorities.map((priority) => `${priority} odağı`),
      ];
  return unique(sourceItems)
    .filter((skill) => !testedSkills.includes(skill))
    .slice(0, isOpsOrDba ? 10 : 4);
}

function scenarioDirectionFor(input: JobAnalysisInput) {
  if (isSeniorInput(input)) {
    return {
      type: "Senior Teknik Liderlik Simülasyonu",
      context:
        "junior/mid çözüm review’u, problem framing, teknik teşhis, production readiness, feedback kalitesi, ekip standardı ve mimari trade-off değerlendirmesi",
    };
  }

  if (input.wantsCustomScenario && input.customScenarioText) {
    return {
      type: input.scenarioPreference,
      context: input.customScenarioText,
    };
  }

  const taxonomy = deriveScenarioTaxonomy({
    roleFamily: input.roleFamily,
    jobTitle: input.jobTitle,
    scenarioType: input.scenarioPreference,
    problemContext: [
      input.jobPostText,
      input.realBusinessProblems,
      input.firstMonthResponsibilities,
      input.successDefinition,
    ].join(" "),
    testedSkills: [...input.techStack, ...input.mustHaveSkills],
    measuredSkillAreas: input.criticalSkillAreas,
    supportingSkills: input.niceToHaveSkills,
  });

  if (taxonomy.formatKey === "OPERATIONAL_INCIDENT_REVIEW") {
    return {
      type: taxonomy.formatLabel,
      context:
        "operasyonel incident incelemesi, monitoring/log/metric kanıt sırası, backup/recovery veya HA/Patroni doğrulaması, risk ayrımı ve doğru eskalasyon davranışı",
    };
  }

  if (taxonomy.formatKey === "DATA_METRIC_ANALYSIS") {
    return {
      type: taxonomy.formatLabel,
      context:
        "dashboard metriği, raw data veya SQL doğrulaması, metrik tanımı, veri kalitesi ve iş kararı etkisi",
    };
  }

  if (taxonomy.formatKey === "INTERNAL_TOOL_IMPLEMENTATION") {
    return {
      type: taxonomy.formatLabel,
      context:
        "iç operasyon paneli veya admin aracı geliştirme, API + UI akışı, veri modeli, validation ve uygulama seviyesi edge-case kararları",
    };
  }

  if (taxonomy.formatKey === "FEATURE_IMPLEMENTATION") {
    return {
      type: taxonomy.formatLabel,
      context:
        "feature geliştirme, API/UI davranışı, request/response kontratı, data model ve validation/error handling kararları",
    };
  }

  if (taxonomy.formatKey === "CUSTOMER_SUPPORT_TRIAGE") {
    return {
      type: taxonomy.formatLabel,
      context:
        "müşteri vakası triage, log/API kanıt toplama, konfigürasyon doğrulama, iletişim ve eskalasyon kararı",
    };
  }

  if (input.sector === "Gaming" && input.roleFamily === "Frontend") {
    return {
      type:
        input.scenarioPreference === "Debugging senaryosu"
          ? "Ürün/veri akışı odaklı debugging senaryosu"
          : "Ürün/veri akışı senaryosu",
      context:
        "game operations panel, oyuncu metrikleri, retention/crash sinyalleri, matchmaking delay, dashboard state’i, async API veri akışı, filtreleme/loading/error problemleri",
    };
  }
  if (input.sector === "Telecom" && input.roleFamily === "Backend") {
    return {
      type: "API/veri modelleme senaryosu",
      context:
        "abonelik durumu, paket değişikliği, CRM/servis veri tutarlılığı, API güvenilirliği, servis state’i, veri modeli, error handling ve entegrasyon/debugging",
    };
  }
  if (input.sector === "SaaS" && input.roleFamily === "Frontend") {
    return {
      type: "Debugging senaryosu",
      context:
        "dashboard, filtreleme/arama, yetki kontrolleri, loading/error, stale response ve API/state tutarlılığı",
    };
  }

  return {
    type: input.scenarioPreference,
    context:
      "rolün ilk ay sorumluluklarına bağlı gerçek ürün problemi, teknik karar açıklaması ve kanıtlanabilir çözüm yaklaşımı",
  };
}

function isSeniorInput(input: Pick<JobAnalysisInput, "seniority">) {
  return /senior|tech lead|staff|principal/i.test(input.seniority);
}

function extractBusinessProblems(input: JobAnalysisInput) {
  const candidates = [
    ...splitProblemStatements(input.realBusinessProblems),
    ...splitProblemStatements(input.firstMonthResponsibilities),
  ];
  return nonEmptyOrFallback(sanitizeBusinessProblemBullets(candidates), [
    "İlk ay sorumluluklarında görünen gerçek ürün problemini teknik senaryoya çevirmek.",
    "Adayın rol bağlamında karar alıp alamadığını kısa, kanıt temelli bir görevle ölçmek.",
  ]).slice(0, 4);
}

function expectedSignalsFor(roleFamily: string) {
  if (roleFamily === "Backend") {
    return [
      "API kontratını ve veri modelini tutarlı kurması",
      "Hata/edge-case akışını açıklaması",
      "Servis güvenilirliği ve test yaklaşımını düşünmesi",
    ];
  }
  if (roleFamily === "Full-stack") {
    return [
      "Frontend state ile backend API/veri modeli arasındaki sınırı kurması",
      "Mimari ayrımı ve hata akışını açıklaması",
      "Uçtan uca veri akışını test edilebilir düşünmesi",
    ];
  }
  if (roleFamily === "AI Evaluation") {
    return [
      "AI yanıtındaki doğruluk, güvenlik, bias ve tutarsızlık sinyallerini ayırması",
      "Prompt ve değerlendirme kararını kanıta dayalı açıklaması",
      "Yapılandırılmış, uygulanabilir geri bildirim yazması",
    ];
  }
  return [
    "State, API ve kullanıcı deneyimi ilişkisini kurması",
    "Loading/error/stale data davranışlarını açıklaması",
    "Teknik kararlarını kendi cümleleriyle gerekçelendirmesi",
  ];
}

function followUpDirectionsFor(roleFamily: string) {
  if (roleFamily === "Backend") {
    return [
      "Bu API tasarımında en kritik veri tutarlılığı kararı neydi?",
      "Servis hatasını production ortamında nasıl reproduce ederdin?",
      "Hangi entegrasyon veya edge-case çözümü zayıflatabilir?",
    ];
  }
  if (roleFamily === "Full-stack") {
    return [
      "Frontend ve backend arasında sorumlulukları nasıl ayırırdın?",
      "Veri akışındaki hatayı uçtan uca nasıl reproduce ederdin?",
      "Bu çözüm hangi ölçek veya yetki durumunda zayıf kalır?",
    ];
  }
  if (roleFamily === "AI Evaluation") {
    return [
      "Bu AI yanıtında en kritik kalite veya güvenlik sinyali neydi?",
      "Promptu modeli daha zorlayacak şekilde nasıl değiştirirdin?",
      "Geri bildirimin araştırma ekibi için nasıl aksiyona dönüşür?",
    ];
  }
  return [
    "Bu UI/veri akışında en kritik teknik karar neydi?",
    "Filtre/loading/error problemini gerçek üründe nasıl reproduce ederdin?",
    "Bu çözüm hangi async durumda zayıf kalabilir?",
  ];
}

function splitProblemStatements(value: string) {
  return value
    .split(/\n|;|(?:^|\n)\s*(?:[-*•]|\d+[.)])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function cleanBusinessProblemBullet(value: string) {
  let item = value
    .replace(/\s+/g, " ")
    .replace(/^[\s"'“”‘’.,:;!?-]+|[\s"'“”‘’]+$/g, "")
    .trim();

  item = item.replace(
    /^(bu roldeki kişi|bu kişi|aday|ilk ayda)\s*[:,-]\s*/i,
    ""
  );

  const normalized = item.toLocaleLowerCase("tr-TR");
  if (!item || GENERIC_PROBLEM_FRAGMENTS.has(normalized)) {
    return null;
  }
  if (GENERIC_PROBLEM_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return null;
  }

  const hasDomainSignal = DOMAIN_SIGNAL_PATTERN.test(normalized);
  const wordCount = item.split(/\s+/).filter(Boolean).length;
  if (item.length < 18 && !hasDomainSignal) {
    return null;
  }
  if (wordCount < 3 && !hasDomainSignal) {
    return null;
  }

  return item;
}

function nonEmptyOrFallback(values: string[], fallback: string[]) {
  return values.length ? values : fallback;
}

function unique(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

const GENERIC_PROBLEM_FRAGMENTS = new Set([
  "bu roldeki kişi",
  "bu kişi",
  "aday",
  "ilk ayda",
  "ilk ay",
  "iş problemleri",
  "gerçek problemler",
  "teknik beklenti",
  "firma bağlamı",
]);

const GENERIC_PROBLEM_PATTERNS = [
  /^bu roldeki kişi\s*$/,
  /^bu kişi\s*$/,
  /^aday\s*$/,
  /^ilk ayda\s*$/,
  /hangi gerçek problemlerle uğraşacak/,
  /bu roldeki kişi ürününüzde hangi gerçek problemlerle uğraşacak/,
  /bu kişi işe başladığında ilk 1 ayda hangi işleri yapacak/,
];

const DOMAIN_SIGNAL_PATTERN =
  /\b(api|crm|crash|matchmaking|dashboard|abonelik|paket|ödeme|log|servis|state|response|retention|loading|error|filtre|arama|veri|entegrasyon|operasyon|mobil|panel|oyuncu)\b/i;
