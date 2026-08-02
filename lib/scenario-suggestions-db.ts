import { prisma } from "@/lib/prisma";
import { getAiScenarioGenerationConfig } from "@/lib/ai-scenario-generation/env";
import { generateAiScenarioDrafts } from "@/lib/ai-scenario-generation/generator";
import { recordAiDebugPayloadEvent } from "@/lib/ai-debug-payloads";
import { getJobAnalysisById } from "@/lib/job-analysis-db";
import { parseJsonArray } from "@/lib/job-analysis";
import {
  deriveScenarioDomains,
  deriveScenarioTaxonomy,
} from "@/lib/scenario-taxonomy";
import {
  generateScenarioSuggestions,
  sortScenarioSuggestionsByVariant,
  type ScenarioSuggestionDraft,
  type ScenarioVariant,
} from "@/lib/scenario-engine";
import { getScenarioEngineV2Metadata } from "@/lib/scenario-template-registry";
import {
  parseEvaluationApproachSnapshot,
  type EvaluationApproachSnapshot,
} from "@/lib/evaluation-approach-material-contract";

const scenarioSuggestionRoleContextInclude = {
  jobAnalysis: {
    select: {
      roleFamily: true,
      jobTitle: true,
    },
  },
} as const;

export type SavedScenarioSuggestion = ScenarioSuggestionDraft & {
  id: string;
  jobAnalysisId: string;
  source: string;
  generationKey: string;
  isAiGenerated: boolean;
  aiProvider?: string;
  aiModel?: string;
  isSelected: boolean;
  selectedAt?: string;
  createdAt: string;
  updatedAt: string;
  evaluationApproach?: EvaluationApproachSnapshot | null;
  approvedEvaluationPlanHash?: string | null;
};

export type ScenarioGenerationUsage = {
  used: number;
  limit: number;
  remaining: number;
  locked: boolean;
  lastStatus?: string;
  provider?: string;
  model?: string;
  fallbackMessage?: string;
  activeJobStatus?: string;
  activeJobId?: string;
  activeJobMessage?: string;
};

export type ScenarioSuggestionsGenerationResult = {
  suggestions: SavedScenarioSuggestion[];
  provider: "openai" | "deterministic_fallback";
  model?: string;
  fallbackUsed: boolean;
  warnings: string[];
  generationUsage: ScenarioGenerationUsage;
};

async function findScenarioSuggestionRows(jobAnalysisId: string) {
  return prisma.scenarioSuggestion.findMany({
    where: { jobAnalysisId },
    orderBy: { createdAt: "asc" },
    include: scenarioSuggestionRoleContextInclude,
  });
}

type ScenarioSuggestionRow = Awaited<
  ReturnType<typeof findScenarioSuggestionRows>
>[number];

export async function listScenarioSuggestions(
  jobAnalysisId: string
): Promise<SavedScenarioSuggestion[]> {
  const rows = await findScenarioSuggestionRows(jobAnalysisId);
  return sortScenarioSuggestionSources(rows.map(mapScenarioSuggestion));
}

export async function ensureDefaultScenarioSuggestions(
  jobAnalysisId: string
): Promise<SavedScenarioSuggestion[]> {
  const existingDefaultRows = await prisma.scenarioSuggestion.findMany({
    where: { jobAnalysisId, source: "DEFAULT" },
    orderBy: { createdAt: "asc" },
    include: scenarioSuggestionRoleContextInclude,
  });
  if (existingDefaultRows.length > 0) {
    return sortScenarioSuggestionSources(
      existingDefaultRows.map(mapScenarioSuggestion)
    );
  }

  const jobAnalysis = await getJobAnalysisById(jobAnalysisId);
  if (!jobAnalysis) {
    throw new Error("Job analysis not found");
  }
  if (!jobAnalysis.approvedEvaluationPlan) {
    throw new Error(
      "Approved evaluation plan is required before default scenario suggestions."
    );
  }

  const deterministicDrafts = generateScenarioSuggestions(jobAnalysis);
  await prisma.$transaction(
    deterministicDrafts.map((draft) =>
      prisma.scenarioSuggestion.create({
        data: suggestionCreateData({
          jobAnalysisId,
          draft,
          source: "DEFAULT",
          generationKey: "default",
        }),
      })
    )
  );

  return listScenarioSuggestions(jobAnalysisId);
}

export async function getScenarioGenerationUsage(
  jobAnalysisId: string
): Promise<ScenarioGenerationUsage> {
  const config = getAiScenarioGenerationConfig();
  const [analysis, scenarioPackage, activeJob] = await Promise.all([
    prisma.jobAnalysis.findUnique({
      where: { id: jobAnalysisId },
      select: {
        aiScenarioGenerationCount: true,
        aiScenarioLastStatus: true,
        aiScenarioLastProvider: true,
        aiScenarioLastModel: true,
        aiScenarioFallbackMessage: true,
      },
    }),
    prisma.scenarioPackage.findUnique({
      where: { jobAnalysisId },
      select: { id: true, status: true },
    }),
    prisma.scenarioGenerationJob.findFirst({
      where: {
        jobAnalysisId,
        status: { in: ["QUEUED", "GENERATING", "RETRY_WAIT"] },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true },
    }),
  ]);
  const used = analysis?.aiScenarioGenerationCount ?? 0;
  const limit = config.maxGenerationsPerAnalysis;
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    locked: Boolean(scenarioPackage),
    lastStatus: analysis?.aiScenarioLastStatus ?? undefined,
    provider: analysis?.aiScenarioLastProvider ?? undefined,
    model: analysis?.aiScenarioLastModel ?? undefined,
    fallbackMessage: analysis?.aiScenarioFallbackMessage ?? undefined,
    activeJobStatus: activeJob?.status,
    activeJobId: activeJob?.id,
    activeJobMessage: activeJob
      ? activeJob.status === "RETRY_WAIT"
        ? "NEDA önerileri iyileştiriyor"
        : "NEDA role özel senaryo önerilerini hazırlıyor"
      : undefined,
  };
}

export async function generateScenarioSuggestionsForJobAnalysis(
  jobAnalysisId: string,
  options: { regenerate?: boolean } = {}
): Promise<ScenarioSuggestionsGenerationResult> {
  const existing = await listScenarioSuggestions(jobAnalysisId);
  const lockedPackage = await prisma.scenarioPackage.findUnique({
    where: { jobAnalysisId },
    select: { id: true },
  });
  if (lockedPackage && options.regenerate) {
    throw new Error("Scenario package is already prepared and locked");
  }

  if (existing.length > 0 && !options.regenerate) {
    return {
      suggestions: sortScenarioSuggestionsByVariant(existing),
      provider: existing.some((item) => item.isAiGenerated)
        ? "openai"
        : "deterministic_fallback",
      model: existing.find((item) => item.aiModel)?.aiModel,
      fallbackUsed: false,
      warnings: [],
      generationUsage: await getScenarioGenerationUsage(jobAnalysisId),
    };
  }

  const jobAnalysis = await getJobAnalysisById(jobAnalysisId);
  if (!jobAnalysis) {
    throw new Error("Job analysis not found");
  }

  const usage = await getScenarioGenerationUsage(jobAnalysisId);
  if (usage.locked) {
    return {
      suggestions: sortScenarioSuggestionsByVariant(existing),
      provider: existing.some((item) => item.isAiGenerated)
        ? "openai"
        : "deterministic_fallback",
      model: existing.find((item) => item.aiModel)?.aiModel,
      fallbackUsed: false,
      warnings: ["Scenario package is locked; suggestions were not regenerated."],
      generationUsage: usage,
    };
  }
  if (usage.remaining <= 0) {
    throw new Error("AI scenario generation limit reached");
  }

  const deterministicDrafts = generateScenarioSuggestions(jobAnalysis);
  const ai = await generateAiScenarioDrafts({
    analysis: jobAnalysis,
    deterministicDrafts,
    bypassCache: options.regenerate === true,
  });
  const attemptNumber =
    (await prisma.aiScenarioGenerationAttempt.count({ where: { jobAnalysisId } })) + 1;

  if (ai.status === "success" && ai.drafts?.length) {
    await prisma.$transaction(async (tx) => {
      const attempt = await tx.aiScenarioGenerationAttempt.create({
        data: attemptData({
          jobAnalysisId,
          attemptNumber,
          ai,
          status: "success",
          fallbackUsed: false,
        }),
        select: { id: true },
      });
      const updated = await tx.jobAnalysis.updateMany({
        where: {
          id: jobAnalysisId,
          aiScenarioGenerationCount: { lt: usage.limit },
        },
        data: {
          aiScenarioGenerationCount: { increment: 1 },
          aiScenarioLastStatus: "success",
          aiScenarioLastProvider: ai.provider,
          aiScenarioLastModel: ai.model,
          aiScenarioLastGeneratedAt: new Date(),
          aiScenarioFallbackMessage: null,
        },
      });
      if (updated.count !== 1) {
        throw new Error("AI scenario generation limit reached");
      }
      await tx.scenarioSuggestion.deleteMany({
        where: { jobAnalysisId, source: "AI" },
      });
      for (const draft of ai.drafts ?? []) {
        await tx.scenarioSuggestion.create({
          data: suggestionCreateData({
            jobAnalysisId,
            draft,
            source: "AI",
            generationKey: `legacy-sync-${attempt.id}`,
            aiMetadata: {
              isAiGenerated: true,
              provider: ai.provider,
              model: ai.model,
              promptVersion: ai.promptVersion,
              schemaVersion: ai.schemaVersion,
              attemptId: attempt.id,
              metadata: {
                evidenceExpectations:
                  ai.normalizedOutput?.scenarioOptions.find(
                    (option) => variantForLevel(option.level) === draft.variant
                  )?.evidenceExpectations ?? [],
                scenarioEngineBrief:
                  ai.normalizedOutput?.scenarioOptions.find(
                    (option) => variantForLevel(option.level) === draft.variant
                  )?.scenarioEngineBrief,
              },
            },
          }),
        });
      }
    });

    return {
      suggestions: await listScenarioSuggestions(jobAnalysisId),
      provider: "openai",
      model: ai.model,
      fallbackUsed: false,
      warnings: ai.validationWarnings,
      generationUsage: await getScenarioGenerationUsage(jobAnalysisId),
    };
  }

  const fallbackMessage = fallbackMessageFor(ai.status);
  await prisma.aiScenarioGenerationAttempt.create({
    data: attemptData({
      jobAnalysisId,
      attemptNumber,
      ai,
      status: ai.status,
      fallbackUsed: true,
      errorMessage: ai.errorMessage ?? fallbackMessage,
    }),
  });
  await prisma.jobAnalysis.update({
    where: { id: jobAnalysisId },
    data: {
      aiScenarioLastStatus: ai.status,
      aiScenarioLastProvider: ai.provider,
      aiScenarioLastModel: ai.model,
      aiScenarioFallbackMessage: fallbackMessage,
    },
  });

  if (existing.length > 0) {
    return {
      suggestions: sortScenarioSuggestionsByVariant(existing),
      provider: existing.some((item) => item.isAiGenerated)
        ? "openai"
        : "deterministic_fallback",
      model: existing.find((item) => item.aiModel)?.aiModel,
      fallbackUsed: true,
      warnings: [fallbackMessage, ...ai.validationWarnings, ...ai.validationErrors],
      generationUsage: await getScenarioGenerationUsage(jobAnalysisId),
    };
  }

  await prisma.$transaction([
    prisma.scenarioSuggestion.deleteMany({
      where: { jobAnalysisId, source: "DEFAULT" },
    }),
    ...deterministicDrafts.map((draft) =>
      prisma.scenarioSuggestion.create({
        data: suggestionCreateData({
          jobAnalysisId,
          draft,
          source: "DEFAULT",
          generationKey: "default",
        }),
      })
    ),
  ]);

  return {
    suggestions: await listScenarioSuggestions(jobAnalysisId),
    provider: "deterministic_fallback",
    fallbackUsed: true,
    warnings: [fallbackMessage, ...ai.validationWarnings, ...ai.validationErrors],
    generationUsage: await getScenarioGenerationUsage(jobAnalysisId),
  };
}

export async function selectScenarioSuggestion(
  suggestionId: string
): Promise<SavedScenarioSuggestion> {
  const suggestion = await prisma.scenarioSuggestion.findUnique({
    where: { id: suggestionId },
    select: { jobAnalysisId: true },
  });

  if (!suggestion) {
    throw new Error("Scenario suggestion not found");
  }

  const lockedPackage = await prisma.scenarioPackage.findUnique({
    where: { jobAnalysisId: suggestion.jobAnalysisId },
    select: { id: true },
  });
  if (lockedPackage) {
    throw new Error("Scenario package is already prepared and locked");
  }

  await prisma.$transaction([
    prisma.scenarioSuggestion.updateMany({
      where: { jobAnalysisId: suggestion.jobAnalysisId },
      data: { isSelected: false, selectedAt: null },
    }),
    prisma.scenarioSuggestion.update({
      where: { id: suggestionId },
      data: { isSelected: true, selectedAt: new Date() },
    }),
  ]);

  const selected = await prisma.scenarioSuggestion.findUniqueOrThrow({
    where: { id: suggestionId },
    include: scenarioSuggestionRoleContextInclude,
  });

  const mapped = mapScenarioSuggestion(selected);
  recordAiDebugPayloadEvent({
    stage: "scenario_selection",
    provider: "internal",
    jobAnalysisId: mapped.jobAnalysisId,
    scenarioSuggestionId: mapped.id,
    status: "success",
    requestPayload: { suggestionId },
    normalizedOutput: mapped,
    metadata: {
      scenarioKind: mapped.scenarioFormat || mapped.scenarioType,
      source: mapped.source,
    },
  });
  return mapped;
}

function mapScenarioSuggestion(
  row: ScenarioSuggestionRow
): SavedScenarioSuggestion {
  const durableMetadata = parseJsonObject(row.aiMetadataJson) ?? {};
  const metadata = getScenarioEngineV2Metadata({
    scenarioMode: row.scenarioMode,
    rubricProfile: row.rubricProfile,
  });
  const reportedProblemJson = parseJsonArray(row.reportedProblemJson);
  const answerFieldsJson = parseJsonArray(row.answerFieldsJson);
  const measuredSkillAreasJson = parseJsonArray(row.measuredSkillAreasJson);
  const testedSkillsJson = parseJsonArray(row.testedSkillsJson);
  const supportingSkillsJson = parseJsonArray(row.supportingSkillsJson);
  const expectedStrongSignalsJson = parseJsonArray(row.expectedStrongSignalsJson);
  const weakSignalsJson = parseJsonArray(row.weakSignalsJson);
  const followUpQuestionsJson = parseJsonArray(row.followUpQuestionsJson);
  const roleFamily = row.jobAnalysis.roleFamily;
  const jobTitle = row.jobAnalysis.jobTitle;
  const format = deriveScenarioTaxonomy({
    roleFamily,
    jobTitle,
    scenarioMode: row.scenarioMode,
    scenarioType: row.scenarioType,
    title: row.title,
    problemContext: row.problemContext,
    candidateTask: row.candidateTask,
    rubricProfile: row.rubricProfile,
    testedSkills: testedSkillsJson,
    measuredSkillAreas: measuredSkillAreasJson,
  });
  const domain = deriveScenarioDomains({
    roleFamily,
    jobTitle,
    scenarioMode: row.scenarioMode,
    scenarioType: row.scenarioType,
    scenarioTitle: row.title,
    problemContext: row.problemContext,
    candidateTask: row.candidateTask,
    rubricProfile: row.rubricProfile,
    reportedSymptoms: reportedProblemJson,
    responseAreas: answerFieldsJson,
    strongSignals: expectedStrongSignalsJson,
    testedSkills: testedSkillsJson,
    measuredSkillAreas: measuredSkillAreasJson,
  });
  return {
    id: row.id,
    jobAnalysisId: row.jobAnalysisId,
    source: row.source,
    generationKey: row.generationKey,
    variant: row.variant as ScenarioVariant,
    scenarioMode: row.scenarioMode,
    title: row.title,
    scenarioType: row.scenarioType,
    evaluationApproach: parseEvaluationApproachSnapshot(
      durableMetadata.evaluationApproach
    ),
    approvedEvaluationPlanHash:
      typeof durableMetadata.approvedEvaluationPlanHash === "string"
        ? durableMetadata.approvedEvaluationPlanHash
        : null,
    difficulty: row.difficulty,
    estimatedDurationMinutes: row.estimatedDurationMinutes,
    companyContext: row.companyContext,
    problemContext: row.problemContext,
    reportedProblemJson,
    candidateTask: row.candidateTask,
    answerFieldsJson,
    measuredSkillAreasJson,
    testedSkillsJson,
    supportingSkillsJson,
    expectedStrongSignalsJson,
    weakSignalsJson,
    followUpQuestionsJson,
    rubricProfile: row.rubricProfile,
    evaluationConfigVersion: metadata?.evaluationConfigVersion,
    templateId: metadata?.templateId,
    templateVersion: metadata?.templateVersion,
    selectionTagsJson: metadata?.selectionTags ?? [],
    templateNotes: metadata?.internalDescription,
    scenarioFormat: format.formatKey,
    scenarioFormatLabel: format.formatLabel,
    scenarioDomainLabel: domain.domainLabel,
    scenarioDomainTagsJson: domain.domainTags,
    companyExplanation: row.companyExplanation,
    seniorReviewCaseJson: parseJsonObject(row.seniorReviewCaseJson),
    isAiGenerated: row.isAiGenerated,
    aiProvider: row.aiProvider ?? undefined,
    aiModel: row.aiModel ?? undefined,
    isSelected: row.isSelected,
    selectedAt: row.selectedAt?.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function suggestionCreateData({
  jobAnalysisId,
  draft,
  source = "DEFAULT",
  generationKey = "default",
  aiMetadata,
}: {
  jobAnalysisId: string;
  draft: ScenarioSuggestionDraft;
  source?: string;
  generationKey?: string;
  aiMetadata?: {
    isAiGenerated: boolean;
    provider: string;
    model: string;
    promptVersion: string;
    schemaVersion: string;
    attemptId: string;
    metadata: Record<string, unknown>;
  };
}) {
  const durableMetadata = {
    ...(aiMetadata?.metadata ?? {}),
    evaluationApproach: draft.evaluationApproach ?? null,
    approvedEvaluationPlanHash:
      draft.approvedEvaluationPlanHash ?? null,
  };
  const hasDurableMetadata = Boolean(
    aiMetadata ||
      draft.evaluationApproach ||
      draft.approvedEvaluationPlanHash
  );
  return {
    jobAnalysisId,
    variant: draft.variant,
    source,
    generationKey,
    scenarioMode: draft.scenarioMode ?? "STANDARD_SCENARIO",
    title: draft.title,
    scenarioType: draft.scenarioType,
    difficulty: draft.difficulty,
    estimatedDurationMinutes: draft.estimatedDurationMinutes,
    companyContext: draft.companyContext,
    problemContext: draft.problemContext,
    reportedProblemJson: JSON.stringify(draft.reportedProblemJson),
    candidateTask: draft.candidateTask,
    answerFieldsJson: JSON.stringify(draft.answerFieldsJson),
    measuredSkillAreasJson: JSON.stringify(draft.measuredSkillAreasJson),
    testedSkillsJson: JSON.stringify(draft.testedSkillsJson),
    supportingSkillsJson: JSON.stringify(draft.supportingSkillsJson),
    expectedStrongSignalsJson: JSON.stringify(draft.expectedStrongSignalsJson),
    weakSignalsJson: JSON.stringify(draft.weakSignalsJson),
    followUpQuestionsJson: JSON.stringify(draft.followUpQuestionsJson),
    rubricProfile: draft.rubricProfile,
    companyExplanation: draft.companyExplanation,
    seniorReviewCaseJson: draft.seniorReviewCaseJson
      ? JSON.stringify(draft.seniorReviewCaseJson)
      : undefined,
    isAiGenerated: aiMetadata?.isAiGenerated ?? false,
    aiProvider: aiMetadata?.provider,
    aiModel: aiMetadata?.model,
    aiPromptVersion: aiMetadata?.promptVersion,
    aiSchemaVersion: aiMetadata?.schemaVersion,
    aiAttemptId: aiMetadata?.attemptId,
    aiMetadataJson: hasDurableMetadata
      ? JSON.stringify(durableMetadata)
      : undefined,
  };
}

export function attemptData({
  jobAnalysisId,
  scenarioGenerationJobId,
  attemptNumber,
  ai,
  status,
  fallbackUsed,
  errorMessage,
}: {
  jobAnalysisId: string;
  scenarioGenerationJobId?: string;
  attemptNumber: number;
  ai: Awaited<ReturnType<typeof generateAiScenarioDrafts>>;
  status: string;
  fallbackUsed: boolean;
  errorMessage?: string;
}) {
  return {
    jobAnalysisId,
    scenarioGenerationJobId,
    attemptNumber,
    provider: ai.provider,
    model: ai.model,
    promptVersion: ai.promptVersion,
    schemaVersion: ai.schemaVersion,
    status,
    inputHash: ai.inputHash,
    inputSnapshotJson: JSON.stringify(ai.inputSnapshot),
    rawOutputJson: ai.rawOutput ? JSON.stringify(ai.rawOutput) : undefined,
    normalizedOutputJson: ai.normalizedOutput
      ? JSON.stringify(ai.normalizedOutput)
      : undefined,
    validationWarningsJson: JSON.stringify(attemptValidationWarnings(ai)),
    validationErrorsJson: JSON.stringify(ai.validationErrors),
    fallbackUsed,
    errorMessage: errorMessage ?? ai.errorMessage,
    tokenUsageJson: ai.tokenUsage ? JSON.stringify(ai.tokenUsage) : undefined,
  };
}

function attemptValidationWarnings(
  ai: Awaited<ReturnType<typeof generateAiScenarioDrafts>>
) {
  if (!ai.debugError) return ai.validationWarnings;
  return [
    ...ai.validationWarnings,
    {
      __debug: true,
      ...ai.debugError,
    },
  ];
}

export function fallbackMessageFor(status: string) {
  if (status === "skipped_missing_api_key") {
    return "AI senaryo önerileri şu anda üretilemedi. NEDA varsayılan senaryo motoruyla öneriler hazırladı. Üretim hakkınız kullanılmadı.";
  }
  if (status === "validation_failed") {
    return "AI senaryo çıktısı kalite kontrolünden geçmedi. NEDA varsayılan senaryo motoruyla öneriler hazırladı. Üretim hakkınız kullanılmadı.";
  }
  return "AI senaryo önerileri şu anda üretilemedi. NEDA varsayılan senaryo motoruyla öneriler hazırladı. Üretim hakkınız kullanılmadı.";
}

function variantForLevel(level: string) {
  if (level === "fast") return "FAST";
  if (level === "balanced") return "BALANCED";
  return "DIFFERENTIATING";
}

export function sortScenarioSuggestionSources(
  suggestions: SavedScenarioSuggestion[]
) {
  const sourceRank = (source: string) => {
    if (source === "AI") return 0;
    if (source === "DEFAULT") return 1;
    return 2;
  };
  const variantRank = (variant: string) => {
    if (variant === "FAST") return 0;
    if (variant === "BALANCED") return 1;
    if (variant === "DIFFERENTIATING") return 2;
    return 3;
  };
  return [...suggestions].sort((a, b) => {
    const sourceDelta = sourceRank(a.source) - sourceRank(b.source);
    if (sourceDelta !== 0) return sourceDelta;
    const variantDelta = variantRank(a.variant) - variantRank(b.variant);
    if (variantDelta !== 0) return variantDelta;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function parseJsonObject<T = Record<string, unknown>>(value: string | null): T | undefined {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as T)
      : undefined;
  } catch {
    return undefined;
  }
}
