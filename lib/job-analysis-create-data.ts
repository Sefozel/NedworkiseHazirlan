import type { Prisma } from "@prisma/client";
import type {
  JobAnalysisInput,
  JobAnalysisOutput,
  ScenarioBrief,
} from "./job-analysis";

export const JOB_ANALYSIS_CREATE_FIELD_ALLOWLIST = [
  "companyProfileId",
  "jobTitle",
  "roleFamily",
  "seniority",
  "jobPostText",
  "firstMonthResponsibilities",
  "successDefinition",
  "techStack",
  "mustHaveSkills",
  "niceToHaveSkills",
  "criticalSkillAreas",
  "evaluationPriorities",
  "analysisDepth",
  "candidateTimeLimit",
  "scenarioPreference",
  "wantsCustomScenario",
  "customScenarioText",
  "customScenarioGoal",
  "englishModuleEnabled",
  "englishAssessmentMode",
  "englishModuleUseCases",
  "englishModuleIntensity",
  "englishScoreImpact",
  "voiceInterviewLanguageMode",
  "practicalHiringInfoJson",
  "analysisOutputJson",
  "scenarioBriefJson",
  "aiJobAnalysisDraftJson",
  "aiJobAnalysisRunId",
  "evaluationIntent",
  "aiEvaluationPlanDraftJson",
  "aiEvaluationPlanRunId",
  "approvedEvaluationPlanJson",
  "evaluationPlanInputHash",
  "evaluationPlanApprovedAt",
  "publicationStatus",
  "draftStep",
  "draftInputJson",
] as const;

export type JobAnalysisCreateField =
  (typeof JOB_ANALYSIS_CREATE_FIELD_ALLOWLIST)[number];

type BuildJobAnalysisCreateDataArgs = {
  companyProfileId: string;
  input: JobAnalysisInput;
  analysisOutput: JobAnalysisOutput;
  scenarioBrief: ScenarioBrief;
  supportsPracticalHiringInfoJson?: boolean;
};

export function buildJobAnalysisCreateData({
  companyProfileId,
  input,
  analysisOutput,
  scenarioBrief,
  supportsPracticalHiringInfoJson = true,
}: BuildJobAnalysisCreateDataArgs): Prisma.JobAnalysisUncheckedCreateInput {
  const data: Record<string, unknown> = {
    companyProfileId,
    jobTitle: input.jobTitle,
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    jobPostText: input.jobPostText,
    firstMonthResponsibilities: input.firstMonthResponsibilities,
    successDefinition: input.successDefinition,
    techStack: JSON.stringify(input.techStack),
    mustHaveSkills: JSON.stringify(input.mustHaveSkills),
    niceToHaveSkills: JSON.stringify(input.niceToHaveSkills),
    criticalSkillAreas: JSON.stringify(input.criticalSkillAreas),
    evaluationPriorities: JSON.stringify(input.evaluationPriorities),
    analysisDepth: input.analysisDepth,
    candidateTimeLimit: input.candidateTimeLimit,
    scenarioPreference: input.scenarioPreference,
    wantsCustomScenario: input.wantsCustomScenario,
    customScenarioText: input.customScenarioText || undefined,
    customScenarioGoal: input.customScenarioGoal || undefined,
    englishModuleEnabled: input.englishModuleEnabled,
    englishAssessmentMode: input.englishAssessmentMode ?? "disabled",
    englishModuleUseCases: JSON.stringify(input.englishModuleUseCases),
    englishModuleIntensity: input.englishModuleIntensity,
    englishScoreImpact: input.englishScoreImpact,
    voiceInterviewLanguageMode: input.voiceInterviewLanguageMode,
    analysisOutputJson: JSON.stringify(analysisOutput),
    scenarioBriefJson: JSON.stringify(scenarioBrief),
    aiJobAnalysisDraftJson: input.aiJobAnalysisDraft
      ? JSON.stringify(input.aiJobAnalysisDraft)
      : undefined,
    aiJobAnalysisRunId:
      typeof input.aiJobAnalysisRunId === "string" && input.aiJobAnalysisRunId
        ? input.aiJobAnalysisRunId
        : undefined,
    evaluationIntent: input.evaluationIntent ?? "balanced_evidence",
    aiEvaluationPlanDraftJson: input.aiEvaluationPlanDraft
      ? JSON.stringify(input.aiEvaluationPlanDraft)
      : undefined,
    aiEvaluationPlanRunId:
      input.approvedEvaluationPlan?.sourceAiPlanRunId || undefined,
    approvedEvaluationPlanJson: input.approvedEvaluationPlan
      ? JSON.stringify(input.approvedEvaluationPlan)
      : undefined,
    evaluationPlanInputHash: input.approvedEvaluationPlan?.planInputHash,
    evaluationPlanApprovedAt: input.approvedEvaluationPlan?.approvedAt
      ? new Date(input.approvedEvaluationPlan.approvedAt)
      : undefined,
    publicationStatus: "DRAFT",
    draftStep: 4,
    draftInputJson: JSON.stringify(input),
  };

  if (supportsPracticalHiringInfoJson) {
    data.practicalHiringInfoJson = JSON.stringify(input.practicalHiringInfo);
  }

  return sanitizeJobAnalysisCreateData(
    data
  ) as Prisma.JobAnalysisUncheckedCreateInput;
}

export function sanitizeJobAnalysisCreateData(
  data: Record<string, unknown>
): Partial<Record<JobAnalysisCreateField, unknown>> {
  const allowed = new Set<string>(JOB_ANALYSIS_CREATE_FIELD_ALLOWLIST);
  return Object.fromEntries(
    Object.entries(data).filter(([key]) => allowed.has(key))
  );
}
