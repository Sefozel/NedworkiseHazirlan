import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/job-analysis";
import {
  buildPublishedJobPresentation,
  type EnglishAssessmentMode,
} from "@/lib/published-job-presentation";
import type { ScenarioVariant } from "@/lib/scenario-engine";
import { getScenarioEngineV2Metadata } from "@/lib/scenario-template-registry";
import type { ScenarioMode, SeniorReviewCase } from "@/types";
import type {
  EnglishRoleFitIntensity,
  EnglishScoreImpact,
  VoiceInterviewLanguageMode,
} from "@/lib/english-role-fit";
import {
  SCENARIO_DATA_PACK_VERSION,
  parseScenarioDataPack,
  requiresScenarioDataPack,
  type ScenarioDataPackV1,
} from "@/lib/scenario-data-pack";
import { getScenarioPackageVisibilityBlockReason } from "@/lib/scenario-package-visibility";
import {
  ScenarioWorkPackGenerationFailedError,
  generateScenarioDataPackWithRetry,
  type GeneratedScenarioDataPackResult,
  type WorkPackGenerationMetadata,
} from "@/lib/scenario-work-pack-ai";

export type ReadyScenarioPackage = {
  id: string;
  jobAnalysisId: string;
  sourceScenarioSuggestionId: string;
  status: "READY" | "PUBLISHED" | string;
  scenarioMode: ScenarioMode | string;
  title: string;
  variant: ScenarioVariant | string;
  scenarioType: string;
  difficulty: string;
  estimatedDurationMinutes: number;
  companyContext: string;
  problemContext: string;
  reportedProblemJson: string[];
  candidateTask: string;
  answerFieldsJson: string[];
  measuredSkillAreasJson: string[];
  testedSkillsJson: string[];
  supportingSkillsJson: string[];
  expectedStrongSignalsJson: string[];
  weakSignalsJson: string[];
  followUpQuestionsJson: string[];
  rubricProfile: string;
  templateId?: string;
  templateVersion?: string;
  evaluationConfigVersion?: string;
  selectionTagsJson?: string[];
  templateNotes?: string;
  companyExplanation: string;
  seniorReviewCaseJson?: SeniorReviewCase;
  candidatePreviewJson: Record<string, unknown>;
  companyEvidenceJson: Record<string, unknown>;
  scenarioDataPack?: ScenarioDataPackV1;
  scenarioDataPackVersion?: string;
  scenarioDataPackHash?: string;
  scenarioDataPackSource?: string;
  scenarioDataPackGeneratedAt?: string;
  scenarioDataPackGenerationMetadata?: WorkPackGenerationMetadata;
  preparedAt: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
};

async function findScenarioPackageRow(jobAnalysisId: string) {
  return prisma.scenarioPackage.findUnique({
    where: { jobAnalysisId },
  });
}

type ScenarioPackageRow = NonNullable<
  Awaited<ReturnType<typeof findScenarioPackageRow>>
>;

export class ScenarioDataPackValidationError extends Error {
  readonly code = "SCENARIO_MATERIAL_VALIDATION_FAILED" as const;
  readonly reasons: string[];

  constructor(reasons: string[]) {
    super(`Scenario data pack validation failed: ${reasons.join("; ")}`);
    this.name = "ScenarioDataPackValidationError";
    this.reasons = reasons;
  }
}

export function isScenarioDataPackValidationError(
  error: unknown
): error is ScenarioDataPackValidationError {
  return error instanceof ScenarioDataPackValidationError;
}

export async function getReadyScenarioPackage(
  jobAnalysisId: string
): Promise<ReadyScenarioPackage | null> {
  const row = await findScenarioPackageRow(jobAnalysisId);
  return row ? mapScenarioPackage(row) : null;
}

export async function getReadyScenarioPackageById(
  id: string
): Promise<
  | (ReadyScenarioPackage & {
      jobAnalysis: {
        id: string;
        jobTitle: string;
        roleFamily: string;
        seniority: string;
        companyProfileId: string;
        companyName: string;
        sector: string;
        productType: string;
        englishAssessmentMode: EnglishAssessmentMode;
        englishModuleEnabled: boolean;
        englishModuleUseCases: string[];
        englishModuleIntensity: EnglishRoleFitIntensity;
        englishScoreImpact: EnglishScoreImpact;
        voiceInterviewLanguageMode: VoiceInterviewLanguageMode;
        publicationStatus: string;
        publishedAt?: string;
      };
    })
  | null
> {
  const row = await prisma.scenarioPackage.findUnique({
    where: { id },
    include: {
      jobAnalysis: {
        include: { companyProfile: true },
      },
    },
  });

  if (!row) return null;
  const presentation = buildPublishedJobPresentation({
    ...row.jobAnalysis,
    scenarioPackage: row,
  });
  return {
    ...mapScenarioPackage(row),
    jobAnalysis: {
      id: row.jobAnalysis.id,
      jobTitle: row.jobAnalysis.jobTitle,
      roleFamily: row.jobAnalysis.roleFamily,
      seniority: row.jobAnalysis.seniority,
        companyProfileId: row.jobAnalysis.companyProfileId,
        companyName: presentation.displayCompanyName,
        sector: presentation.postingContext.sector ?? row.jobAnalysis.companyProfile.sector,
        productType:
          presentation.postingContext.productType ??
          row.jobAnalysis.companyProfile.productType,
        englishAssessmentMode: presentation.evaluation.englishAssessmentMode,
        englishModuleEnabled:
          presentation.evaluation.englishAssessmentMode === "active",
        englishModuleUseCases: parseJsonArray(
          row.jobAnalysis.englishModuleUseCases ?? "[]"
        ),
        englishModuleIntensity:
          (row.jobAnalysis
            .englishModuleIntensity as EnglishRoleFitIntensity | null) ??
          "SHORT",
        englishScoreImpact:
          (row.jobAnalysis.englishScoreImpact as EnglishScoreImpact | null) ??
          "REPORT_ONLY",
        voiceInterviewLanguageMode:
          (row.jobAnalysis
            .voiceInterviewLanguageMode as VoiceInterviewLanguageMode | null) ??
          "TURKISH",
        publicationStatus: row.jobAnalysis.publicationStatus,
        publishedAt: row.jobAnalysis.publishedAt?.toISOString(),
      },
  };
}

export async function prepareReadyScenarioPackageForSuggestion(
  suggestionId: string,
  options: {
    preservePublicationStatus?: boolean;
    publishPackage?: boolean;
  } = {}
): Promise<ReadyScenarioPackage> {
  const selected = await prisma.scenarioSuggestion.findUnique({
    where: { id: suggestionId },
    include: { jobAnalysis: true },
  });
  if (!selected) {
    throw new Error("Scenario suggestion not found");
  }

  const existing = await findScenarioPackageRow(selected.jobAnalysisId);
  if (existing) {
    throw new Error("Scenario package is already prepared and locked");
  }

  const candidatePreview = {
    ...scenarioTemplateSnapshot(selected),
    scenarioContext: selected.companyContext,
    problemContext: selected.problemContext,
    reportedProblems: parseJsonArray(selected.reportedProblemJson),
    candidateTask: selected.candidateTask,
    answerFields: parseJsonArray(selected.answerFieldsJson),
    followUpQuestions: parseJsonArray(selected.followUpQuestionsJson),
    scenarioMode: selected.scenarioMode,
    seniorReviewCase: parseJsonObject<SeniorReviewCase>(
      selected.seniorReviewCaseJson ?? "{}"
    ),
  };
  const companyEvidence = {
    ...scenarioTemplateSnapshot(selected),
    measuredSkillAreas: parseJsonArray(selected.measuredSkillAreasJson),
    testedSkills: parseJsonArray(selected.testedSkillsJson),
    supportingSkills: parseJsonArray(selected.supportingSkillsJson),
    expectedStrongSignals: parseJsonArray(selected.expectedStrongSignalsJson),
    weakSignals: parseJsonArray(selected.weakSignalsJson),
  };
  const dataPackBuild = await buildValidScenarioDataPackOrThrow(selected);

  const row = await prisma.$transaction(async (tx) => {
    const lockedPackage = await tx.scenarioPackage.findUnique({
      where: { jobAnalysisId: selected.jobAnalysisId },
      select: { id: true },
    });
    if (lockedPackage) {
      throw new Error("Scenario package is already prepared and locked");
    }

    const now = new Date();
    await tx.scenarioSuggestion.updateMany({
      where: { jobAnalysisId: selected.jobAnalysisId },
      data: { isSelected: false, selectedAt: null },
    });
    await tx.scenarioSuggestion.update({
      where: { id: suggestionId },
      data: { isSelected: true, selectedAt: now },
    });

    const scenarioPackage = await tx.scenarioPackage.create({
      data: {
        jobAnalysisId: selected.jobAnalysisId,
        sourceScenarioSuggestionId: selected.id,
        status: options.publishPackage ? "PUBLISHED" : "READY",
        scenarioMode: selected.scenarioMode,
        title: selected.title,
        variant: selected.variant,
        scenarioType: selected.scenarioType,
        difficulty: selected.difficulty,
        estimatedDurationMinutes: selected.estimatedDurationMinutes,
        companyContext: selected.companyContext,
        problemContext: selected.problemContext,
        reportedProblemJson: selected.reportedProblemJson,
        candidateTask: selected.candidateTask,
        answerFieldsJson: selected.answerFieldsJson,
        measuredSkillAreasJson: selected.measuredSkillAreasJson,
        testedSkillsJson: selected.testedSkillsJson,
        supportingSkillsJson: selected.supportingSkillsJson,
        expectedStrongSignalsJson: selected.expectedStrongSignalsJson,
        weakSignalsJson: selected.weakSignalsJson,
        followUpQuestionsJson: selected.followUpQuestionsJson,
        rubricProfile: selected.rubricProfile,
        companyExplanation: selected.companyExplanation,
        seniorReviewCaseJson: selected.seniorReviewCaseJson,
        candidatePreviewJson: JSON.stringify(candidatePreview),
        companyEvidenceJson: JSON.stringify(companyEvidence),
        scenarioDataPackJson: dataPackBuild
          ? JSON.stringify(dataPackBuild.publicPack)
          : undefined,
        scenarioDataPackEvaluationJson: dataPackBuild
          ? JSON.stringify(withScenarioDataPackGenerationMetadata(dataPackBuild))
          : undefined,
        scenarioDataPackVersion: dataPackBuild
          ? SCENARIO_DATA_PACK_VERSION
          : undefined,
        scenarioDataPackHash: dataPackBuild?.publicPack.packHash,
        scenarioDataPackGeneratedAt: dataPackBuild ? now : undefined,
        scenarioDataPackSource: dataPackBuild
          ? dataPackBuild.generationMetadata.source
          : undefined,
        preparedAt: now,
        publishedAt: options.publishPackage ? now : undefined,
      },
    });

    if (!options.preservePublicationStatus) {
      await tx.jobAnalysis.update({
        where: { id: selected.jobAnalysisId },
        data: {
          publicationStatus: "READY_TO_PUBLISH",
          publishedAt: null,
        },
      });
    }
    return scenarioPackage;
  });

  return mapScenarioPackage(row);
}

export async function prepareReadyScenarioPackage(
  jobAnalysisId: string,
  options: {
    preservePublicationStatus?: boolean;
    publishPackage?: boolean;
  } = {}
): Promise<ReadyScenarioPackage> {
  const existing = await findScenarioPackageRow(jobAnalysisId);
  if (existing) {
    let current = existing;
    if (!existing.scenarioDataPackJson && existing.status !== "PUBLISHED") {
      current = await ensureScenarioDataPackForExistingPackage(existing);
    }
    if (options.publishPackage) {
      assertScenarioPackagePublishable(current);
    }
    if (options.publishPackage && existing.status !== "PUBLISHED") {
      const published = await prisma.scenarioPackage.update({
        where: { jobAnalysisId },
        data: {
          status: "PUBLISHED",
          publishedAt: existing.publishedAt ?? new Date(),
        },
      });
      return mapScenarioPackage(published);
    }
    if (!options.preservePublicationStatus && current.status !== "PUBLISHED") {
      await prisma.jobAnalysis.update({
        where: { id: jobAnalysisId },
        data: { publicationStatus: "READY_TO_PUBLISH" },
      });
    }
    return mapScenarioPackage(current);
  }

  const selected = await prisma.scenarioSuggestion.findFirst({
    where: { jobAnalysisId, isSelected: true },
    include: {
      jobAnalysis: true,
    },
  });

  if (!selected) {
    throw new Error("Selected scenario suggestion not found");
  }

  const candidatePreview = {
    ...scenarioTemplateSnapshot(selected),
    scenarioContext: selected.companyContext,
    problemContext: selected.problemContext,
    reportedProblems: parseJsonArray(selected.reportedProblemJson),
    candidateTask: selected.candidateTask,
    answerFields: parseJsonArray(selected.answerFieldsJson),
    followUpQuestions: parseJsonArray(selected.followUpQuestionsJson),
    scenarioMode: selected.scenarioMode,
    seniorReviewCase: parseJsonObject<SeniorReviewCase>(
      selected.seniorReviewCaseJson ?? "{}"
    ),
  };
  const companyEvidence = {
    ...scenarioTemplateSnapshot(selected),
    measuredSkillAreas: parseJsonArray(selected.measuredSkillAreasJson),
    testedSkills: parseJsonArray(selected.testedSkillsJson),
    supportingSkills: parseJsonArray(selected.supportingSkillsJson),
    expectedStrongSignals: parseJsonArray(selected.expectedStrongSignalsJson),
    weakSignals: parseJsonArray(selected.weakSignalsJson),
  };
  const dataPackBuild = await buildValidScenarioDataPackOrThrow(selected);

  const row = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const scenarioPackage = await tx.scenarioPackage.upsert({
      where: { jobAnalysisId },
      create: {
        jobAnalysisId,
        sourceScenarioSuggestionId: selected.id,
        status: options.publishPackage ? "PUBLISHED" : "READY",
        scenarioMode: selected.scenarioMode,
        title: selected.title,
        variant: selected.variant,
        scenarioType: selected.scenarioType,
        difficulty: selected.difficulty,
        estimatedDurationMinutes: selected.estimatedDurationMinutes,
        companyContext: selected.companyContext,
        problemContext: selected.problemContext,
        reportedProblemJson: selected.reportedProblemJson,
        candidateTask: selected.candidateTask,
        answerFieldsJson: selected.answerFieldsJson,
        measuredSkillAreasJson: selected.measuredSkillAreasJson,
        testedSkillsJson: selected.testedSkillsJson,
        supportingSkillsJson: selected.supportingSkillsJson,
        expectedStrongSignalsJson: selected.expectedStrongSignalsJson,
        weakSignalsJson: selected.weakSignalsJson,
        followUpQuestionsJson: selected.followUpQuestionsJson,
        rubricProfile: selected.rubricProfile,
        companyExplanation: selected.companyExplanation,
        seniorReviewCaseJson: selected.seniorReviewCaseJson,
        candidatePreviewJson: JSON.stringify(candidatePreview),
        companyEvidenceJson: JSON.stringify(companyEvidence),
        scenarioDataPackJson: dataPackBuild
          ? JSON.stringify(dataPackBuild.publicPack)
          : undefined,
        scenarioDataPackEvaluationJson: dataPackBuild
          ? JSON.stringify(withScenarioDataPackGenerationMetadata(dataPackBuild))
          : undefined,
        scenarioDataPackVersion: dataPackBuild
          ? SCENARIO_DATA_PACK_VERSION
          : undefined,
        scenarioDataPackHash: dataPackBuild?.publicPack.packHash,
        scenarioDataPackGeneratedAt: dataPackBuild ? now : undefined,
        scenarioDataPackSource: dataPackBuild
          ? dataPackBuild.generationMetadata.source
          : undefined,
        preparedAt: now,
        publishedAt: options.publishPackage ? now : undefined,
      },
      update: {
        updatedAt: new Date(),
      },
    });
    if (!options.preservePublicationStatus) {
      await tx.jobAnalysis.update({
        where: { id: jobAnalysisId },
        data: {
          publicationStatus: "READY_TO_PUBLISH",
          publishedAt: null,
        },
      });
    }
    return scenarioPackage;
  });

  return mapScenarioPackage(row);
}

export async function regenerateScenarioDataPackForPackage(
  packageId: string,
  options: {
    bypassCache?: boolean;
  } = {}
): Promise<{
  before: ReadyScenarioPackage;
  after: ReadyScenarioPackage;
}> {
  const existing = await prisma.scenarioPackage.findUnique({
    where: { id: packageId },
  });
  if (!existing) {
    throw new Error(`Scenario package not found: ${packageId}`);
  }
  const before = mapScenarioPackage(existing);
  const selected = await prisma.scenarioSuggestion.findUnique({
    where: { id: existing.sourceScenarioSuggestionId },
    include: { jobAnalysis: true },
  });
  if (!selected) {
    throw new Error("Selected scenario suggestion not found for data pack regeneration");
  }
  const dataPackBuild = await buildValidScenarioDataPackOrThrow(selected, {
    bypassCache: options.bypassCache,
  });
  if (!dataPackBuild) {
    throw new Error("Selected scenario does not require a scenario work pack");
  }
  const updated = await prisma.scenarioPackage.update({
    where: { id: existing.id },
    data: {
      scenarioDataPackJson: JSON.stringify(dataPackBuild.publicPack),
      scenarioDataPackEvaluationJson: JSON.stringify(
        withScenarioDataPackGenerationMetadata(dataPackBuild)
      ),
      scenarioDataPackVersion: SCENARIO_DATA_PACK_VERSION,
      scenarioDataPackHash: dataPackBuild.publicPack.packHash,
      scenarioDataPackGeneratedAt: new Date(),
      scenarioDataPackSource: dataPackBuild.generationMetadata.source,
    },
  });
  return {
    before,
    after: mapScenarioPackage(updated),
  };
}

function mapScenarioPackage(row: ScenarioPackageRow): ReadyScenarioPackage {
  const template = scenarioTemplateSnapshot(row);
  return {
    id: row.id,
    jobAnalysisId: row.jobAnalysisId,
    sourceScenarioSuggestionId: row.sourceScenarioSuggestionId,
    status: row.status,
    scenarioMode: row.scenarioMode,
    title: row.title,
    variant: row.variant,
    scenarioType: row.scenarioType,
    difficulty: row.difficulty,
    estimatedDurationMinutes: row.estimatedDurationMinutes,
    companyContext: row.companyContext,
    problemContext: row.problemContext,
    reportedProblemJson: parseJsonArray(row.reportedProblemJson),
    candidateTask: row.candidateTask,
    answerFieldsJson: parseJsonArray(row.answerFieldsJson),
    measuredSkillAreasJson: parseJsonArray(row.measuredSkillAreasJson),
    testedSkillsJson: parseJsonArray(row.testedSkillsJson),
    supportingSkillsJson: parseJsonArray(row.supportingSkillsJson),
    expectedStrongSignalsJson: parseJsonArray(row.expectedStrongSignalsJson),
    weakSignalsJson: parseJsonArray(row.weakSignalsJson),
    followUpQuestionsJson: parseJsonArray(row.followUpQuestionsJson),
    rubricProfile: row.rubricProfile,
    templateId: template.templateId,
    templateVersion: template.templateVersion,
    evaluationConfigVersion: template.evaluationConfigVersion,
    selectionTagsJson: template.selectionTagsJson,
    templateNotes: template.templateNotes,
    companyExplanation: row.companyExplanation,
    seniorReviewCaseJson: row.seniorReviewCaseJson
      ? parseJsonObject<SeniorReviewCase>(row.seniorReviewCaseJson)
      : undefined,
    candidatePreviewJson: parseJsonObject(row.candidatePreviewJson),
    companyEvidenceJson: parseJsonObject(row.companyEvidenceJson),
    scenarioDataPack: parseScenarioDataPack(row.scenarioDataPackJson),
    scenarioDataPackVersion: row.scenarioDataPackVersion ?? undefined,
    scenarioDataPackHash: row.scenarioDataPackHash ?? undefined,
    scenarioDataPackSource: row.scenarioDataPackSource ?? undefined,
    scenarioDataPackGeneratedAt: row.scenarioDataPackGeneratedAt?.toISOString(),
    scenarioDataPackGenerationMetadata: parseScenarioDataPackGenerationMetadata(
      row.scenarioDataPackEvaluationJson
    ),
    preparedAt: row.preparedAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

type SelectedScenarioSuggestionForDataPack = {
  id: string;
  jobAnalysisId: string;
  title: string;
  generationKey: string;
  scenarioType: string;
  companyContext: string;
  problemContext: string;
  reportedProblemJson: string;
  candidateTask: string;
  measuredSkillAreasJson: string;
  testedSkillsJson: string;
  supportingSkillsJson: string;
  jobAnalysis: {
    id: string;
    roleFamily: string;
    jobTitle: string;
    seniority: string;
    approvedEvaluationPlanJson?: string | null;
    scenarioBriefJson?: string | null;
  };
};

async function maybeBuildScenarioDataPack(
  selected: SelectedScenarioSuggestionForDataPack,
  options: { bypassCache?: boolean } = {}
) {
  const measuredSkillAreas = parseJsonArray(selected.measuredSkillAreasJson);
  const testedSkills = parseJsonArray(selected.testedSkillsJson);
  const supportingSkills = parseJsonArray(selected.supportingSkillsJson);
  if (
    !requiresScenarioDataPack({
      roleFamily: selected.jobAnalysis.roleFamily,
      scenarioType: selected.scenarioType,
      measuredSkillAreas,
      testedSkills,
      supportingSkills,
    })
  ) {
    return null;
  }
  return generateScenarioDataPackWithRetry({
    input: {
      jobAnalysisId: selected.jobAnalysisId,
      selectedScenarioId: selected.id,
      selectedScenarioTitle: selected.title,
      generationKey: selected.generationKey,
      roleFamily: selected.jobAnalysis.roleFamily,
      scenarioType: selected.scenarioType,
      jobTitle: selected.jobAnalysis.jobTitle,
      problemContext: selected.problemContext,
      candidateTask: selected.candidateTask,
      companyContext: selected.companyContext,
      reportedProblems: parseJsonArray(selected.reportedProblemJson),
      seniority: selected.jobAnalysis.seniority,
      measuredSkillAreas,
      testedSkills,
      supportingSkills,
      approvedEvaluationPlanHash: selected.jobAnalysis.approvedEvaluationPlanJson
        ? hashText(selected.jobAnalysis.approvedEvaluationPlanJson)
        : null,
      approvedJobContextHash: selected.jobAnalysis.scenarioBriefJson
        ? hashText(selected.jobAnalysis.scenarioBriefJson)
        : null,
    },
    bypassCache: options.bypassCache,
    allowDeterministicFallback: false,
  });
}

async function buildValidScenarioDataPackOrThrow(
  selected: SelectedScenarioSuggestionForDataPack,
  options: { bypassCache?: boolean } = {}
) {
  const firstBuild = await maybeBuildScenarioDataPack(selected, options);
  if (!firstBuild) return firstBuild;
  assertGeneratedScenarioDataPackIsPublishable(firstBuild);
  if (firstBuild.validation.ok) return firstBuild;

  const firstReasons = firstBuild.validation.errors;
  if (!options.bypassCache && isRecoverableScenarioMaterialValidation(firstReasons)) {
    const retryBuild = await maybeBuildScenarioDataPack(selected, {
      ...options,
      bypassCache: true,
    });
    if (!retryBuild) return retryBuild;
    assertGeneratedScenarioDataPackIsPublishable(retryBuild);
    if (retryBuild.validation.ok) return retryBuild;
    throw new ScenarioDataPackValidationError(retryBuild.validation.errors);
  }

  throw new ScenarioDataPackValidationError(firstReasons);
}

function isRecoverableScenarioMaterialValidation(reasons: string[]) {
  return reasons.some((reason) =>
    /AI Evaluation material missing|material must include|prompt_sensitivity|privacy_pii|tone_problem|helpfulness_gap|coverage|responses|turns/i.test(
      reason
    )
  );
}

async function ensureScenarioDataPackForExistingPackage(
  existing: ScenarioPackageRow
): Promise<ScenarioPackageRow> {
  const selected = await prisma.scenarioSuggestion.findUnique({
    where: { id: existing.sourceScenarioSuggestionId },
    include: { jobAnalysis: true },
  });
  if (!selected) {
    throw new Error("Selected scenario suggestion not found for data pack generation");
  }
  const dataPackBuild = await buildValidScenarioDataPackOrThrow(selected);
  if (!dataPackBuild) return existing;
  return prisma.scenarioPackage.update({
    where: { id: existing.id },
    data: {
      scenarioDataPackJson: JSON.stringify(dataPackBuild.publicPack),
      scenarioDataPackEvaluationJson: JSON.stringify(
        withScenarioDataPackGenerationMetadata(dataPackBuild)
      ),
      scenarioDataPackVersion: SCENARIO_DATA_PACK_VERSION,
      scenarioDataPackHash: dataPackBuild.publicPack.packHash,
      scenarioDataPackGeneratedAt: new Date(),
      scenarioDataPackSource: dataPackBuild.generationMetadata.source,
    },
  });
}

function withScenarioDataPackGenerationMetadata(
  dataPackBuild: GeneratedScenarioDataPackResult
) {
  return {
    ...dataPackBuild.evaluatorPack,
    generationMetadata: dataPackBuild.generationMetadata,
  };
}

function assertGeneratedScenarioDataPackIsPublishable(
  dataPackBuild: GeneratedScenarioDataPackResult
) {
  if (dataPackBuild.generationMetadata.source !== "DETERMINISTIC_FALLBACK") {
    return;
  }
  throw new ScenarioWorkPackGenerationFailedError({
    reasons: [
      dataPackBuild.generationMetadata.fallbackReason ??
        "Deterministic fallback cannot be published.",
    ],
    attempts: dataPackBuild.generationMetadata.generationAttempts ?? 1,
    elapsedMs: dataPackBuild.generationMetadata.elapsedMs ?? 0,
    retryable: true,
  });
}

function assertScenarioPackagePublishable(row: ScenarioPackageRow) {
  const blockReason = getScenarioPackageVisibilityBlockReason({
    scenarioDataPackSource: row.scenarioDataPackSource,
    scenarioDataPackGenerationMetadata: parseScenarioDataPackGenerationMetadata(
      row.scenarioDataPackEvaluationJson
    ),
  });
  if (!blockReason) return;
  throw new ScenarioWorkPackGenerationFailedError({
    reasons: [`Existing scenario package is not candidate-visible: ${blockReason}`],
    attempts: 0,
    elapsedMs: 0,
    retryable: true,
  });
}

function parseScenarioDataPackGenerationMetadata(
  value: string | null
): WorkPackGenerationMetadata | undefined {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    const metadata = parsed.generationMetadata;
    if (!metadata || typeof metadata !== "object") return undefined;
    const record = metadata as WorkPackGenerationMetadata;
    if (
      record.source !== "AI_GENERATED" &&
      record.source !== "DETERMINISTIC_FALLBACK"
    ) {
      return undefined;
    }
    return record;
  } catch {
    return undefined;
  }
}

function scenarioTemplateSnapshot(row: {
  scenarioMode?: string;
  rubricProfile?: string;
}) {
  const metadata = getScenarioEngineV2Metadata({
    scenarioMode: row.scenarioMode,
    rubricProfile: row.rubricProfile,
  });
  return {
    templateId: metadata?.templateId,
    templateVersion: metadata?.templateVersion,
    evaluationConfigVersion: metadata?.evaluationConfigVersion,
    selectionTagsJson: metadata?.selectionTags ?? [],
    templateNotes: metadata?.internalDescription,
  };
}

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return String(hash >>> 0);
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
