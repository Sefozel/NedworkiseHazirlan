import type { SavedJobAnalysis } from "@/lib/job-analysis-db";
import type { ScenarioSuggestionDraft } from "@/lib/scenario-engine";
import type { ApprovedEvaluationPlan } from "@/lib/evaluation-framework/types";
import type { ScenarioGuidance } from "@/lib/role-intelligence/types";
import type { ReconciledJobContext } from "@/lib/company-research";
import type { EvaluationApproachSnapshot } from "@/lib/evaluation-approach-material-contract";

export type AiScenarioLevel = "fast" | "balanced" | "differentiating";

export type AiScenarioConfig = {
  provider: "openai" | "disabled";
  model: string;
  reasoningEffort: "medium";
  maxGenerationsPerAnalysis: number;
  promptVersion: string;
  schemaVersion: string;
  timeoutMs: number;
  apiKey?: string;
};

export type AiScenarioInputSnapshot = {
  contextVersion?: string;
  jobAnalysisId: string;
  companyName: string;
  sector: string;
  sectorCatalogId?: string | null;
  sectorSource?: string | null;
  productType: string;
  targetUsers: string;
  companyDescription: string;
  realBusinessProblems: string;
  jobTitle: string;
  roleFamily: string;
  seniority: string;
  jobDescription: string;
  firstMonthResponsibilities: string;
  successfulCandidateDescription: string;
  techStack: string[];
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  selectedSkillAtlasAreas: string[];
  evaluationPriorities: string[];
  evaluationPreference: string;
  candidateDuration: string;
  scenarioPreference: string;
  deterministicSummary: {
    companyContextSummary: string;
    scenarioBriefText: string;
    recommendedScenarioType: string;
    measuredSkillAreas: string[];
    testedSkills: string[];
    supportingSkills: string[];
  };
  constraints: {
    roleFamily: string;
    seniority: string;
    sector: string;
    productType: string;
  };
  approvedEvaluationPlan?: ApprovedEvaluationPlan;
  approvedEvaluationPlanHash?: string | null;
  evaluationApproach?: EvaluationApproachSnapshot | null;
  approvedEvaluationPlanLabels?: {
    measurementAreas: string[];
    priorities: string[];
    approach: string;
  };
  /**
   * Deprecated compatibility field. New scenario generation does not populate or
   * consume Role Intelligence guidance as evaluation-plan source.
   */
  roleIntelligenceGuidance?: ScenarioGuidance;
  contextReconciliation?: ReconciledJobContext;
  repairInstructions?: string[];
};

export type AiScenarioOutput = {
  companyContextSummary: string;
  roleContextSummary: string;
  highlightedBusinessProblems: string[];
  testedSkillRecommendations: string[];
  supportingSkillRecommendations: string[];
  scenarioEngineBrief: string;
  scenarioOptions: AiScenarioOptionOutput[];
  guardrailWarnings: string[];
};

export type AiScenarioOptionOutput = {
  level: AiScenarioLevel;
  title: string;
  whyRecommended: string;
  estimatedMinutes: number;
  difficulty: AiScenarioLevel;
  scenarioType: string;
  reportedProblem: string;
  candidateTask: string;
  answerSections: string[];
  testedSkills: string[];
  supportingSkills: string[];
  measuredSkillAreas: string[];
  expectedStrongSignals: string[];
  expectedWeakSignals: string[];
  followUpSeeds: string[];
  evidenceExpectations: string[];
  scenarioEngineBrief: string;
};

export type AiScenarioValidationResult = {
  ok: boolean;
  warnings: string[];
  errors: string[];
  output?: AiScenarioOutput;
};

export type AiScenarioGenerationStatus =
  | "success"
  | "failed"
  | "validation_failed"
  | "skipped_missing_api_key"
  | "skipped_disabled";

export type AiScenarioGenerationResult = {
  status: AiScenarioGenerationStatus;
  provider: string;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  inputSnapshot: AiScenarioInputSnapshot;
  inputHash: string;
  rawOutput?: unknown;
  normalizedOutput?: AiScenarioOutput;
  drafts?: ScenarioSuggestionDraft[];
  validationWarnings: string[];
  validationErrors: string[];
  debugError?: AiScenarioSafeDebugError;
  errorMessage?: string;
  tokenUsage?: Record<string, unknown>;
};

export type AiScenarioSafeDebugError = {
  stage:
    | "openai_request"
    | "openai_response_parse"
    | "invalid_json"
    | "validation_failed"
    | "normalization_failed"
    | "unknown";
  name?: string;
  message?: string;
  status?: number;
  code?: string;
  type?: string;
  param?: string;
  model?: string;
  promptVersion?: string;
  schemaVersion?: string;
  timeoutMs?: number;
};

export type AiScenarioOpenAiResult =
  | {
      ok: true;
      rawOutput: unknown;
      output: unknown;
      tokenUsage?: Record<string, unknown>;
    }
  | {
      ok: false;
      status: "failed";
      errorMessage: string;
      rawOutput?: unknown;
      debugError?: AiScenarioSafeDebugError;
      tokenUsage?: Record<string, unknown>;
    };

export type AiScenarioGenerationContext = {
  analysis: SavedJobAnalysis;
  deterministicDrafts: ScenarioSuggestionDraft[];
  repairInstructions?: string[];
  env?: Partial<NodeJS.ProcessEnv>;
  bypassCache?: boolean;
};
