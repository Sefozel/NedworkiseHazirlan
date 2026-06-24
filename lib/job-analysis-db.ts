import { prisma } from "@/lib/prisma";
import {
  parseAnalysisOutput,
  parseJsonArray,
  parseScenarioBrief,
  type JobAnalysisOutput,
  type PracticalHiringInfo,
  type ScenarioBrief,
} from "@/lib/job-analysis";
import type {
  EnglishRoleFitIntensity,
  EnglishScoreImpact,
  VoiceInterviewLanguageMode,
} from "@/lib/english-role-fit";
import {
  resolveCanonicalJobPublicationStatus,
  type JobPublicationStatus,
} from "@/lib/job-publication";
import type { RoleIntelligenceSnapshot } from "@/lib/role-intelligence/types";
import type { AiJobAnalysisDraft } from "@/lib/ai-job-analysis/draft";
import type {
  AiEvaluationPlanDraft,
  ApprovedEvaluationPlan,
} from "@/lib/evaluation-framework/types";
import {
  parseAiEvaluationPlanDraft,
  parseApprovedEvaluationPlan,
} from "@/lib/evaluation-framework/schema";

export type SavedJobAnalysis = {
  id: string;
  companyProfileId: string;
  companyName: string;
  sector: string;
  productType: string;
  targetUsers: string;
  companyDescription: string;
  realBusinessProblems: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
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
  wantsCustomScenario: boolean;
  customScenarioText?: string;
  customScenarioGoal?: string;
  englishModuleEnabled?: boolean;
  englishModuleUseCases?: string[];
  englishModuleIntensity?: EnglishRoleFitIntensity;
  englishScoreImpact?: EnglishScoreImpact;
  voiceInterviewLanguageMode?: VoiceInterviewLanguageMode;
  practicalHiringInfo?: PracticalHiringInfo;
  analysisOutput: JobAnalysisOutput;
  scenarioBrief: ScenarioBrief | null;
  roleIntelligenceSnapshot?: RoleIntelligenceSnapshot;
  aiJobAnalysisDraft?: AiJobAnalysisDraft;
  aiJobAnalysisRunId?: string;
  evaluationIntent?: string;
  aiEvaluationPlanDraft?: AiEvaluationPlanDraft;
  aiEvaluationPlanRunId?: string;
  approvedEvaluationPlan?: ApprovedEvaluationPlan;
  evaluationPlanInputHash?: string;
  evaluationPlanApprovedAt?: string;
  aiScenarioGenerationCount: number;
  aiScenarioLastStatus?: string;
  aiScenarioLastProvider?: string;
  aiScenarioLastModel?: string;
  aiScenarioLastGeneratedAt?: string;
  aiScenarioFallbackMessage?: string;
  publicationStatus: JobPublicationStatus;
  publishedAt?: string;
  draftStep: number;
  createdAt: string;
  updatedAt: string;
};

type JobAnalysisScope = {
  companyProfileId?: string;
};

async function findJobAnalysisRows(scope: JobAnalysisScope = {}) {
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

async function findJobAnalysisRow(id: string, scope: JobAnalysisScope = {}) {
  return prisma.jobAnalysis.findFirst({
    where: {
      id,
      ...(scope.companyProfileId ? { companyProfileId: scope.companyProfileId } : {}),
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
}

type JobAnalysisRow = Awaited<ReturnType<typeof findJobAnalysisRows>>[number];

export async function listJobAnalyses(
  scope: JobAnalysisScope = {}
): Promise<SavedJobAnalysis[]> {
  const rows = await findJobAnalysisRows(scope);
  const applicationCounts = await loadApplicationCounts(rows.map((row) => row.id));
  return rows.map((row) => mapJobAnalysis(row, applicationCounts.get(row.id) ?? 0));
}

export async function getJobAnalysisById(
  id: string,
  scope: JobAnalysisScope = {}
): Promise<SavedJobAnalysis | null> {
  const row = await findJobAnalysisRow(id, scope);
  if (!row) return null;
  const applicationCounts = await loadApplicationCounts([row.id]);
  return mapJobAnalysis(row, applicationCounts.get(row.id) ?? 0);
}

async function loadApplicationCounts(jobAnalysisIds: string[]) {
  if (!jobAnalysisIds.length) return new Map<string, number>();
  const grouped = await prisma.candidateApplication.groupBy({
    by: ["jobAnalysisId"],
    where: { jobAnalysisId: { in: jobAnalysisIds } },
    _count: { _all: true },
  });
  const counts = new Map<string, number>();
  for (const row of grouped) {
    if (row.jobAnalysisId) counts.set(row.jobAnalysisId, row._count._all);
  }
  return counts;
}

function mapJobAnalysis(row: JobAnalysisRow, applicationCount = 0): SavedJobAnalysis {
  const scenarioBrief = parseScenarioBrief(row.scenarioBriefJson);
  const publicationStatus = resolveCanonicalJobPublicationStatus({
    publicationStatus: row.publicationStatus,
    publishedAt: row.publishedAt,
    scenarioPackage: row.scenarioPackage,
    selectedScenarioCount: row.scenarioSuggestions?.length ?? 0,
    applicationCount,
  });
  return {
    id: row.id,
    companyProfileId: row.companyProfileId,
    companyName: scenarioBrief?.companyName ?? row.companyProfile.companyName,
    sector: scenarioBrief?.sector ?? row.companyProfile.sector,
    productType: scenarioBrief?.productType ?? row.companyProfile.productType,
    targetUsers: scenarioBrief?.targetUsers ?? row.companyProfile.targetUsers,
    companyDescription: row.companyProfile.companyDescription,
    realBusinessProblems: row.companyProfile.realBusinessProblems,
    jobTitle: row.jobTitle,
    roleFamily: row.roleFamily,
    seniority: row.seniority,
    jobPostText: row.jobPostText,
    firstMonthResponsibilities: row.firstMonthResponsibilities,
    successDefinition: row.successDefinition,
    techStack: parseJsonArray(row.techStack),
    mustHaveSkills: parseJsonArray(row.mustHaveSkills),
    niceToHaveSkills: parseJsonArray(row.niceToHaveSkills),
    criticalSkillAreas: parseJsonArray(row.criticalSkillAreas),
    evaluationPriorities: parseJsonArray(row.evaluationPriorities),
    analysisDepth: row.analysisDepth,
    candidateTimeLimit: row.candidateTimeLimit,
    scenarioPreference: row.scenarioPreference,
    wantsCustomScenario: row.wantsCustomScenario,
    customScenarioText: row.customScenarioText ?? undefined,
    customScenarioGoal: row.customScenarioGoal ?? undefined,
    englishModuleEnabled: row.englishModuleEnabled ?? false,
    englishModuleUseCases: parseJsonArray(row.englishModuleUseCases ?? "[]"),
    englishModuleIntensity:
      (row.englishModuleIntensity as EnglishRoleFitIntensity | null) ??
      "SHORT",
    englishScoreImpact:
      (row.englishScoreImpact as EnglishScoreImpact | null) ?? "REPORT_ONLY",
    voiceInterviewLanguageMode:
      (row.voiceInterviewLanguageMode as VoiceInterviewLanguageMode | null) ??
      "TURKISH",
    practicalHiringInfo: parsePracticalHiringInfo(row.practicalHiringInfoJson),
    analysisOutput: parseAnalysisOutput(row.analysisOutputJson),
    scenarioBrief,
    roleIntelligenceSnapshot: parseRoleIntelligenceSnapshot(
      row.roleIntelligenceSnapshotJson
    ),
    aiJobAnalysisDraft: parseAiJobAnalysisDraft(row.aiJobAnalysisDraftJson),
    aiJobAnalysisRunId: row.aiJobAnalysisRunId ?? undefined,
    evaluationIntent: row.evaluationIntent ?? undefined,
    aiEvaluationPlanDraft: parseAiEvaluationPlanDraftJson(
      row.aiEvaluationPlanDraftJson
    ),
    aiEvaluationPlanRunId: row.aiEvaluationPlanRunId ?? undefined,
    approvedEvaluationPlan: parseApprovedEvaluationPlanJson(
      row.approvedEvaluationPlanJson
    ),
    evaluationPlanInputHash: row.evaluationPlanInputHash ?? undefined,
    evaluationPlanApprovedAt: row.evaluationPlanApprovedAt?.toISOString(),
    aiScenarioGenerationCount: row.aiScenarioGenerationCount,
    aiScenarioLastStatus: row.aiScenarioLastStatus ?? undefined,
    aiScenarioLastProvider: row.aiScenarioLastProvider ?? undefined,
    aiScenarioLastModel: row.aiScenarioLastModel ?? undefined,
    aiScenarioLastGeneratedAt: row.aiScenarioLastGeneratedAt?.toISOString(),
    aiScenarioFallbackMessage: row.aiScenarioFallbackMessage ?? undefined,
    publicationStatus,
    publishedAt: row.publishedAt?.toISOString(),
    draftStep: row.draftStep ?? 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function parseRoleIntelligenceSnapshot(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value) as RoleIntelligenceSnapshot;
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.version === "string" &&
      (parsed.mode === "shadow" || parsed.mode === "assist")
    ) {
      return parsed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function parseAiJobAnalysisDraft(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value) as Partial<AiJobAnalysisDraft>;
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.schemaVersion === "ai-job-analysis-v2" &&
      typeof parsed.analysisRunId === "string"
    ) {
      return parsed as AiJobAnalysisDraft;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function parseAiEvaluationPlanDraftJson(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    return parseAiEvaluationPlanDraft(JSON.parse(value)) ?? undefined;
  } catch {
    return undefined;
  }
}

function parseApprovedEvaluationPlanJson(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    return parseApprovedEvaluationPlan(JSON.parse(value)) ?? undefined;
  } catch {
    return undefined;
  }
}

function parsePracticalHiringInfo(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value) as PracticalHiringInfo;
    return parsed && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}
