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
  buildScenarioDataPack,
  parseScenarioDataPack,
  requiresScenarioDataPack,
  type ScenarioDataPackV1,
} from "@/lib/scenario-data-pack";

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
  const dataPackBuild = maybeBuildScenarioDataPack(selected);
  if (dataPackBuild?.validation.ok === false) {
    throw new Error(
      `Scenario data pack validation failed: ${dataPackBuild.validation.errors.join("; ")}`
    );
  }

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
          ? JSON.stringify(dataPackBuild.evaluatorPack)
          : undefined,
        scenarioDataPackVersion: dataPackBuild
          ? SCENARIO_DATA_PACK_VERSION
          : undefined,
        scenarioDataPackHash: dataPackBuild?.publicPack.datasetHash,
        scenarioDataPackGeneratedAt: dataPackBuild ? now : undefined,
        scenarioDataPackSource: dataPackBuild
          ? "deterministic_compiler_v1"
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
    preparedAt: row.preparedAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function maybeBuildScenarioDataPack(selected: {
  id: string;
  jobAnalysisId: string;
  generationKey: string;
  scenarioType: string;
  problemContext: string;
  candidateTask: string;
  measuredSkillAreasJson: string;
  testedSkillsJson: string;
  supportingSkillsJson: string;
  jobAnalysis: {
    id: string;
    roleFamily: string;
    jobTitle: string;
    approvedEvaluationPlanJson?: string | null;
    scenarioBriefJson?: string | null;
  };
}) {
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
  return buildScenarioDataPack({
    jobAnalysisId: selected.jobAnalysisId,
    selectedScenarioId: selected.id,
    generationKey: selected.generationKey,
    roleFamily: selected.jobAnalysis.roleFamily,
    scenarioType: selected.scenarioType,
    jobTitle: selected.jobAnalysis.jobTitle,
    problemContext: selected.problemContext,
    candidateTask: selected.candidateTask,
    measuredSkillAreas,
    testedSkills,
    supportingSkills,
    approvedEvaluationPlanHash: selected.jobAnalysis.approvedEvaluationPlanJson
      ? hashText(selected.jobAnalysis.approvedEvaluationPlanJson)
      : null,
    approvedJobContextHash: selected.jobAnalysis.scenarioBriefJson
      ? hashText(selected.jobAnalysis.scenarioBriefJson)
      : null,
  });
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
  const dataPackBuild = maybeBuildScenarioDataPack(selected);
  if (!dataPackBuild) return existing;
  if (!dataPackBuild.validation.ok) {
    throw new Error(
      `Scenario data pack validation failed: ${dataPackBuild.validation.errors.join("; ")}`
    );
  }
  return prisma.scenarioPackage.update({
    where: { id: existing.id },
    data: {
      scenarioDataPackJson: JSON.stringify(dataPackBuild.publicPack),
      scenarioDataPackEvaluationJson: JSON.stringify(dataPackBuild.evaluatorPack),
      scenarioDataPackVersion: SCENARIO_DATA_PACK_VERSION,
      scenarioDataPackHash: dataPackBuild.publicPack.datasetHash,
      scenarioDataPackGeneratedAt: new Date(),
      scenarioDataPackSource: "deterministic_compiler_v1",
    },
  });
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
