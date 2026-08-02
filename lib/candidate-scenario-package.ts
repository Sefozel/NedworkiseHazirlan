import "server-only";

import { projectCandidateWorkPack } from "@/lib/candidate-artifact-policy";
import { resolveAssessmentTaskClass } from "@/lib/assessment-work-mode-resolver";
import { buildCandidateSkillSelectionOptions } from "@/lib/candidate-skill-options";
import type { EvaluationApproachSnapshot } from "@/lib/evaluation-approach-material-contract";
import { resolveRoleCapabilityClassification } from "@/lib/role-capability-resolver";
import { getScenarioPackageVisibilityBlockReason } from "@/lib/scenario-package-visibility";
import {
  scenarioWorkPackSchema,
  type ScenarioWorkPackV1,
} from "@/lib/scenario-work-pack";
import type {
  CandidateArtifactDto,
  CandidateArtifactType,
  CandidateScenarioPackageDto,
  CandidateScenarioWorkPackDto,
} from "@/lib/candidate-scenario-package.types";

export type CandidateScenarioPackageSource = {
  id: string;
  scenarioMode: string;
  title: string;
  scenarioType: string;
  difficulty: string;
  assessmentDurationMinutes: number | null;
  problemContext: string;
  reportedProblemJson: string[];
  candidateTask: string;
  answerFieldsJson: string[];
  measuredSkillAreasJson: string[];
  testedSkillsJson: string[];
  supportingSkillsJson: string[];
  followUpQuestionsJson: string[];
  rubricProfile: string;
  scenarioDataPack?: unknown;
  scenarioDataPackVersion?: string;
  scenarioDataPackHash?: string;
  scenarioDataPackSource?: string | null;
  scenarioDataPackGenerationMetadata?: unknown;
  evaluationApproach?: EvaluationApproachSnapshot | null;
  jobAnalysis: {
    jobTitle: string;
    roleFamily: string;
    seniority: string;
    companyName: string;
    sector: string;
    productType: string;
    englishAssessmentMode?: string;
    englishModuleEnabled?: boolean;
    englishModuleUseCases?: string[];
    englishModuleIntensity?: string;
    englishScoreImpact?: string;
    voiceInterviewLanguageMode?: string;
  };
};

export class CandidateScenarioPackageProjectionError extends Error {
  readonly code = "CANDIDATE_SCENARIO_PACKAGE_UNAVAILABLE" as const;

  constructor(message: string) {
    super(message);
    this.name = "CandidateScenarioPackageProjectionError";
  }
}

export function isCandidateScenarioPackageProjectionError(
  error: unknown
): error is CandidateScenarioPackageProjectionError {
  return error instanceof CandidateScenarioPackageProjectionError;
}

export function buildCandidateScenarioPackageDto(
  source: CandidateScenarioPackageSource
): CandidateScenarioPackageDto {
  const blockReason = getScenarioPackageVisibilityBlockReason({
    scenarioDataPackSource: source.scenarioDataPackSource,
    scenarioDataPackGenerationMetadata: visibilityMetadata(
      source.scenarioDataPackGenerationMetadata
    ),
  });
  if (blockReason) {
    throw new CandidateScenarioPackageProjectionError(
      "The candidate scenario package is not available."
    );
  }

  const parsedWorkPack = parseCandidateWorkPack(
    source.scenarioDataPack,
    Boolean(source.scenarioDataPackVersion || source.scenarioDataPackHash)
  );
  const presentation = buildCandidatePresentation(source, parsedWorkPack);
  const { coreOptions, supportingOptions } = buildCandidateSkillSelectionOptions({
    scenarioPackageId: requiredString(source.id, "id"),
    roleFamily: requiredString(source.jobAnalysis.roleFamily, "job.roleFamily"),
    seniority: requiredString(source.jobAnalysis.seniority, "job.seniority"),
    sector: source.jobAnalysis.sector,
    productType: source.jobAnalysis.productType,
    jobTitle: requiredString(source.jobAnalysis.jobTitle, "job.title"),
    scenarioTitle: requiredString(source.title, "title"),
    scenarioType: requiredString(source.scenarioType, "scenarioType"),
    testedSkills: stringArray(source.testedSkillsJson, "testedSkillsJson"),
    supportingSkills: stringArray(
      source.supportingSkillsJson,
      "supportingSkillsJson"
    ),
  });

  return {
    scenarioPackageId: requiredString(source.id, "id"),
    scenarioMode: requiredString(source.scenarioMode, "scenarioMode"),
    title: requiredString(source.title, "title"),
    scenarioType: requiredString(source.scenarioType, "scenarioType"),
    difficulty: requiredString(source.difficulty, "difficulty"),
    assessmentDurationMinutes: nullablePositiveNumber(
      source.assessmentDurationMinutes,
      "assessmentDurationMinutes"
    ),
    problemContext: requiredString(source.problemContext, "problemContext"),
    reportedProblemJson: stringArray(
      source.reportedProblemJson,
      "reportedProblemJson"
    ),
    candidateTask: requiredString(source.candidateTask, "candidateTask"),
    answerFieldsJson: stringArray(source.answerFieldsJson, "answerFieldsJson"),
    followUpQuestionsJson: stringArray(
      source.followUpQuestionsJson,
      "followUpQuestionsJson"
    ),
    candidateCoreSkillOptionsJson: coreOptions,
    candidateSupportingSkillOptionsJson: supportingOptions,
    job: {
      title: requiredString(source.jobAnalysis.jobTitle, "job.title"),
      roleFamily: requiredString(
        source.jobAnalysis.roleFamily,
        "job.roleFamily"
      ),
      seniority: requiredString(source.jobAnalysis.seniority, "job.seniority"),
      companyName: requiredString(
        source.jobAnalysis.companyName,
        "job.companyName"
      ),
      englishAssessmentMode: englishAssessmentMode(
        source.jobAnalysis.englishAssessmentMode
      ),
      englishModuleEnabled: source.jobAnalysis.englishModuleEnabled === true,
      englishModuleUseCases: stringArray(
        source.jobAnalysis.englishModuleUseCases ?? [],
        "job.englishModuleUseCases"
      ),
      englishModuleIntensity: englishModuleIntensity(
        source.jobAnalysis.englishModuleIntensity
      ),
      englishScoreImpact: englishScoreImpact(
        source.jobAnalysis.englishScoreImpact
      ),
      voiceInterviewLanguageMode: voiceInterviewLanguageMode(
        source.jobAnalysis.voiceInterviewLanguageMode
      ),
    },
    ...(parsedWorkPack
      ? {
          assessment: buildCandidateScenarioWorkPackDto(parsedWorkPack, {
            evaluationApproach: source.evaluationApproach,
            selectedScenarioSnapshot: candidateSelectedScenarioSnapshot(source),
            candidateTask: source.candidateTask,
            scenarioType: source.scenarioType,
          }),
        }
      : {}),
    presentation,
  };
}

export function buildCandidateScenarioWorkPackDto(
  value: unknown,
  context: {
    evaluationApproach?: EvaluationApproachSnapshot | null;
    selectedScenarioSnapshot?: unknown;
    evaluationTaskClass?: string | null;
    candidateTask?: string | null;
    scenarioType?: string | null;
  } = {}
): CandidateScenarioWorkPackDto {
  const parsed = scenarioWorkPackSchema.safeParse(value);
  if (!parsed.success) {
    throw new CandidateScenarioPackageProjectionError(
      "The candidate work pack could not be projected safely."
    );
  }

  const taskClass = resolveAssessmentTaskClass({
    evaluationApproach: context.evaluationApproach,
    selectedScenarioSnapshot: context.selectedScenarioSnapshot,
    evaluationTaskClass: context.evaluationTaskClass,
    candidateTask: context.candidateTask ?? parsed.data.candidateBrief.task,
    expectedDeliverables: parsed.data.candidateBrief.expectedDeliverables,
    questionPhases: parsed.data.answerSections.map((section) => section.phase),
    scenarioFormat: parsed.data.scenarioFormat,
    scenarioType: context.scenarioType,
    packageTitle: parsed.data.title,
  }).taskClass;
  const projection = projectCandidateWorkPack({
    artifacts: parsed.data.artifacts,
    questions: parsed.data.answerSections,
    taskClass,
    allowLegacyMissingRole: true,
  });
  const unavailableQuestion = projection.issues.find(
    (issue) =>
      issue.code ===
      "CANDIDATE_QUESTION_EVIDENCE_UNAVAILABLE_AFTER_PROJECTION"
  );
  if (unavailableQuestion) {
    throw new CandidateScenarioPackageProjectionError(
      "The candidate work pack has no safe evidence for a required question."
    );
  }
  const visibleArtifactIds = new Set(
    projection.artifacts.map((artifact) => artifact.id)
  );

  return {
    durationMinutes: parsed.data.durationMinutes,
    title: parsed.data.title,
    description: parsed.data.description,
    syntheticDataNotice: parsed.data.syntheticDataNotice,
    candidateBrief: {
      problem: parsed.data.candidateBrief.problem,
      task: parsed.data.candidateBrief.task,
      expectedDeliverables: [...parsed.data.candidateBrief.expectedDeliverables],
    },
    artifacts: projection.artifacts.map(projectCandidateArtifact),
    answerSections: parsed.data.answerSections.map((section) => ({
      id: section.id,
      title: section.title,
      prompt: section.prompt,
      responseMode: section.responseMode,
      expectedResponseParts: [...section.expectedResponseParts],
      relevantArtifactIds: section.relevantArtifactIds.filter((artifactId) =>
        visibleArtifactIds.has(artifactId)
      ),
      required: section.required,
      estimatedMinutes: section.estimatedMinutes,
    })),
    ownershipPrompts: parsed.data.ownershipPrompts.map((prompt) => ({
      id: prompt.id,
      prompt: prompt.prompt,
    })),
    ...(parsed.data.reportedObservations
      ? { reportedObservations: [...parsed.data.reportedObservations] }
      : {}),
  };
}

function parseCandidateWorkPack(
  value: unknown,
  storedPackExpected: boolean
): ScenarioWorkPackV1 | undefined {
  if (value === undefined || value === null) {
    if (storedPackExpected) {
      throw new CandidateScenarioPackageProjectionError(
        "The stored candidate work pack is unavailable."
      );
    }
    return undefined;
  }
  const parsed = scenarioWorkPackSchema.safeParse(value);
  if (!parsed.success) {
    throw new CandidateScenarioPackageProjectionError(
      "The candidate work pack is unavailable."
    );
  }
  return parsed.data;
}

function projectCandidateArtifact(
  artifact: ReturnType<typeof projectCandidateWorkPack>["artifacts"][number]
): CandidateArtifactDto {
  return {
    id: artifact.id,
    type: artifact.type as CandidateArtifactType,
    subtype: artifact.subtype,
    title: artifact.title,
    description: artifact.description,
    ...(artifact.fileName ? { fileName: artifact.fileName } : {}),
    languageOrFormat: artifact.languageOrFormat,
    downloadable: artifact.downloadable === true,
    candidateVisible: true,
    ...(artifact.evidenceTier ? { evidenceTier: artifact.evidenceTier } : {}),
    content: projectPlainJson(artifact.content, `artifact.${artifact.id}.content`),
  };
}

function candidateSelectedScenarioSnapshot(
  source: CandidateScenarioPackageSource
) {
  const metadata = record(source.scenarioDataPackGenerationMetadata);
  const durableSnapshot = metadata?.selectedScenarioSnapshot;
  if (durableSnapshot && typeof durableSnapshot === "object") {
    return durableSnapshot;
  }
  const evaluationTaskClass = optionalString(metadata?.evaluationTaskClass);
  return evaluationTaskClass
    ? { taskClass: evaluationTaskClass }
    : undefined;
}

function projectPlainJson(
  value: unknown,
  path: string,
  ancestors: WeakSet<object> = new WeakSet()
): unknown {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "number") {
    if (Number.isFinite(value)) return value;
    throw projectionError(`${path} contains a non-finite number.`);
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) {
      throw projectionError(`${path} contains a circular array.`);
    }
    ancestors.add(value);
    try {
      return value.map((item, index) =>
        projectPlainJson(item, `${path}[${index}]`, ancestors)
      );
    } finally {
      ancestors.delete(value);
    }
  }
  if (value && typeof value === "object") {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw projectionError(`${path} contains a non-JSON object.`);
    }
    if (ancestors.has(value)) {
      throw projectionError(`${path} contains a circular object.`);
    }
    ancestors.add(value);
    try {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          projectPlainJson(item, `${path}.${key}`, ancestors),
        ])
      );
    } finally {
      ancestors.delete(value);
    }
  }
  throw projectionError(`${path} is not plain JSON.`);
}

function buildCandidatePresentation(
  source: CandidateScenarioPackageSource,
  workPack?: ScenarioWorkPackV1
): CandidateScenarioPackageDto["presentation"] {
  const isSeniorReview =
    source.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  const isAiEvaluation = isAiEvaluationScenario(source, workPack);
  const family = resolveRoleCapabilityClassification({
    roleFamily: source.jobAnalysis.roleFamily,
    jobTitle: source.jobAnalysis.jobTitle,
  }).primaryFamilyId;

  let answerHeading = "Teknik senaryo cevabı";
  let answerDescription =
    "Bu senaryoyu birkaç bölümde cevaplayacaksın. Her bölüm aynı problemi farklı açıdan değerlendirmeni ister.";
  if (isSeniorReview) {
    answerHeading = "Senior review cevap bölümleri";
    answerDescription =
      "Her bölümü ayrı açıp verilen problemi teknik lider bakışıyla değerlendir.";
  } else if (isAiEvaluation) {
    answerHeading = "AI değerlendirme senaryosu cevabı";
    answerDescription =
      "Yanıtları verilen materyale göre değerlendir; kararını, kanıtını, riskini ve düzeltme önerini yapılandırılmış şekilde yaz.";
  } else if (family === "ux_research_design_content") {
    answerHeading = "Tasarım senaryosu cevabı";
    answerDescription =
      "Ekran, akış, state ve component materyallerine dayanarak tasarım kararını yapılandırılmış şekilde yaz.";
  } else if (family === "product_project_delivery") {
    answerHeading = "Ürün karar senaryosu";
    answerDescription =
      "Kullanıcı etkisi, seçenekler ve trade-off bilgisine dayanarak ürün kararını gerekçelendir.";
  }

  return {
    answerHeading,
    answerDescription,
    scenarioRelevanceText: scenarioRelevanceText(source, isSeniorReview),
  };
}

function scenarioRelevanceText(
  source: CandidateScenarioPackageSource,
  isSeniorReview: boolean
) {
  const context = [
    source.jobAnalysis.roleFamily,
    source.scenarioType,
    source.rubricProfile,
    source.jobAnalysis.sector,
    source.jobAnalysis.productType,
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  if (isSeniorReview) {
    return "Bu adım, teknik liderlik bakışınızı ve hangi alanlarda güçlü hissettiğinizi anlamak için kullanılır.";
  }
  if (context.includes("backend") && /e-commerce|marketplace|retail/.test(context)) {
    return "Bu backend/e-commerce senaryosunda ana yetenekler veri akışı, kayıt tutarlılığı ve debugging yaklaşımınızla birlikte okunur. Ek yetenekler ödeme, stok ve event akışı bağlamını zenginleştirir.";
  }
  if (context.includes("backend")) {
    return "Bu backend senaryosunda profil seçiminiz; servisler arası veri akışı, veri modeli ve debugging yaklaşımınızla birlikte okunur.";
  }
  if (context.includes("frontend")) {
    return "Bu frontend senaryosunda profil seçiminiz; UI state, async response ve kullanıcı etkisiyle birlikte okunur.";
  }
  return "Bu seçimler, senaryodaki teknik problemi nasıl analiz ettiğiniz ve kararlarınızı nasıl gerekçelendirdiğinizle birlikte okunur.";
}

function isAiEvaluationScenario(
  source: CandidateScenarioPackageSource,
  workPack?: ScenarioWorkPackV1
) {
  const workPackText = workPack
    ? [
        workPack.scenarioFormat,
        workPack.title,
        workPack.candidateBrief.problem,
        workPack.candidateBrief.task,
        ...workPack.answerSections.map(
          (section) => `${section.title} ${section.responseMode}`
        ),
      ].join(" ")
    : "";
  const text = [
    source.jobAnalysis.roleFamily,
    source.jobAnalysis.jobTitle,
    source.scenarioType,
    source.rubricProfile,
    workPackText,
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  return /ai evaluation|llm evaluation|chatbot|yanıt|yanit|response quality|response evaluation|conversation_annotation|response_quality_review|safety_bias_review/.test(
    text
  );
}

function visibilityMetadata(value: unknown) {
  const metadata = record(value);
  if (!metadata) return undefined;
  const validationReport = record(metadata.validationReport);
  return {
    source: optionalString(metadata.source),
    fallbackReason: optionalString(metadata.fallbackReason),
    generationStatus: optionalString(metadata.generationStatus),
    outcome: optionalString(metadata.outcome),
    candidatePublishable:
      typeof metadata.candidatePublishable === "boolean"
        ? metadata.candidatePublishable
        : undefined,
    scenarioPackageReady:
      typeof metadata.scenarioPackageReady === "boolean"
        ? metadata.scenarioPackageReady
        : undefined,
    validationReport: validationReport
      ? {
          ok:
            typeof validationReport.ok === "boolean"
              ? validationReport.ok
              : undefined,
        }
      : undefined,
  };
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function optionalString(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

function requiredString(value: unknown, path: string) {
  if (typeof value === "string" && value.trim()) return value;
  throw projectionError(`${path} must be a non-empty string.`);
}

function stringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw projectionError(`${path} must be a string array.`);
  }
  return [...value];
}

function nullablePositiveNumber(value: unknown, path: string) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  throw projectionError(`${path} must be a positive number or null.`);
}

function englishAssessmentMode(
  value: unknown
): CandidateScenarioPackageDto["job"]["englishAssessmentMode"] {
  return value === "active" || value === "report_only" ? value : "disabled";
}

function englishModuleIntensity(
  value: unknown
): CandidateScenarioPackageDto["job"]["englishModuleIntensity"] {
  return value === "STANDARD" || value === "STRONG" ? value : "SHORT";
}

function englishScoreImpact(
  value: unknown
): CandidateScenarioPackageDto["job"]["englishScoreImpact"] {
  return value === "OVERALL_5" || value === "OVERALL_10"
    ? value
    : "REPORT_ONLY";
}

function voiceInterviewLanguageMode(
  value: unknown
): CandidateScenarioPackageDto["job"]["voiceInterviewLanguageMode"] {
  return value === "TURKISH_PLUS_ONE_ENGLISH" || value === "FULL_ENGLISH"
    ? value
    : "TURKISH";
}

function projectionError(message: string) {
  return new CandidateScenarioPackageProjectionError(message);
}
