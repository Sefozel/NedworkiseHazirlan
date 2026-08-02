export const EVALUATION_FRAMEWORK_VERSION = "evaluation-framework-v1" as const;
export const AI_EVALUATION_PLAN_SCHEMA_VERSION = "ai-evaluation-plan-v1" as const;
export const APPROVED_EVALUATION_PLAN_SCHEMA_VERSION =
  "approved-evaluation-plan-v1" as const;
export const EVALUATION_PLAN_PROMPT_VERSION = "evaluation-plan-generator-v1" as const;

export const EVALUATION_INTENTS = [
  "quick_screening",
  "balanced_evidence",
  "differentiate_strong_candidates",
  "junior_friendly",
  "production_readiness",
  "consulting_customer_fit",
  "live_interview_preparation",
] as const;

export type EvaluationIntent = (typeof EVALUATION_INTENTS)[number];

export const CANONICAL_ROLE_FAMILIES = [
  "backend_api",
  "full_stack_web",
  "frontend",
  "data_analyst_bi",
  "data_engineering",
  "applied_ai_ml_llm",
  "qa_test",
  "cloud_devops_sre",
  "cybersecurity",
  "support_implementation",
  "mobile_engineering",
  "software_generalist",
  "other_technical",
] as const;

export type CanonicalRoleFamily = (typeof CANONICAL_ROLE_FAMILIES)[number];

export const INDUSTRY_OVERLAYS = [
  "it_services_consulting",
  "software_saas",
  "fintech_payments",
  "ecommerce_retail",
  "ai_product",
  "manufacturing_iot",
  "healthtech",
  "general_other",
] as const;

export type IndustryOverlay = (typeof INDUSTRY_OVERLAYS)[number];

export const EVALUATION_DEPTHS = ["short", "balanced", "deep"] as const;
export type EvaluationDepth = (typeof EVALUATION_DEPTHS)[number];

export type LocalizedText = {
  tr: string;
  en: string;
};

export type MeasurementAreaCatalogItem = {
  id: string;
  category: string;
  labels: LocalizedText;
  description: LocalizedText;
  evidenceExamples: string[];
  catalogVersion: typeof EVALUATION_FRAMEWORK_VERSION;
  active: boolean;
};

export type EvaluationPriorityCatalogItem = {
  id: string;
  labels: LocalizedText;
  description: LocalizedText;
  catalogVersion: typeof EVALUATION_FRAMEWORK_VERSION;
  active: boolean;
};

export type EvaluationApproachCatalogItem = {
  id: string;
  labels: LocalizedText;
  description: LocalizedText;
  requiredArtifactTypes: string[];
  catalogVersion: typeof EVALUATION_FRAMEWORK_VERSION;
  active: boolean;
};

export type EvaluationPlanInput = {
  approvedJobAnalysisId: string;
  role: {
    title: string;
    roleFamily: string;
    canonicalRoleFamily: CanonicalRoleFamily;
    specialization: string | null;
    seniority: string;
  };
  companyContext: {
    sector: string | null;
    sectorCatalogId: string | null;
    industryOverlay: IndustryOverlay;
    productType: string | null;
    targetUsers: string[];
  };
  realJobProblem: string | null;
  responsibilities: string[];
  skills: {
    core: string[];
    supporting: string[];
    preferred: string[];
  };
  evaluationIntent: EvaluationIntent;
  catalogs: {
    measurementAreas: MeasurementAreaCatalogItem[];
    priorities: EvaluationPriorityCatalogItem[];
    approaches: EvaluationApproachCatalogItem[];
  };
};

export type EvaluationPlanDecisionTrace = {
  roleFamily: CanonicalRoleFamily;
  seniority: string;
  evaluationPurpose: EvaluationIntent;
  approach: string;
  selectedMeasurementAreas: string[];
  selectedPriorities: string[];
  suppressedAreas: Array<{
    id: string;
    reason: string;
  }>;
  guardWarnings: string[];
  durationMinutes: number;
  depth: EvaluationDepth;
};

export type AiEvaluationPlanDraft = {
  schemaVersion: typeof AI_EVALUATION_PLAN_SCHEMA_VERSION;
  catalogVersion: typeof EVALUATION_FRAMEWORK_VERSION;
  inputHash: string;
  planRunId: string;
  model: string;
  promptVersion: typeof EVALUATION_PLAN_PROMPT_VERSION;
  generatedAt: string;
  roleFamilyUsed: CanonicalRoleFamily;
  seniorityUsed: string;
  industryOverlayUsed: IndustryOverlay;
  evaluationIntent: EvaluationIntent;
  measurementAreaCandidates: Array<{
    id: string;
    reason: string;
    selectedByDefault: boolean;
    importance: "primary" | "supporting";
  }>;
  priorityCandidates: Array<{
    id: string;
    reason: string;
    selectedByDefault: boolean;
  }>;
  approachCandidates: Array<{
    id: string;
    reason: string;
    recommended: boolean;
  }>;
  suggestedDurationMinutes: number;
  suggestedDepth: EvaluationDepth;
  expectedEvidence: string[];
  avoidAsPrimary: string[];
  clarificationWarnings: string[];
  decisionTrace?: EvaluationPlanDecisionTrace;
  requiresCompanyApproval: true;
};

export type ApprovedEvaluationPlan = {
  schemaVersion: typeof APPROVED_EVALUATION_PLAN_SCHEMA_VERSION;
  catalogVersion: typeof EVALUATION_FRAMEWORK_VERSION;
  approvedJobAnalysisId: string;
  evaluationIntent: EvaluationIntent;
  measurementAreaIds: string[];
  customMeasurementAreas: Array<{
    id: string;
    label: string;
    description: string | null;
  }>;
  priorityIds: string[];
  approachId: string;
  customApproach: {
    label: string;
    description: string;
  } | null;
  durationMinutes: number;
  depth: EvaluationDepth;
  companyNotes: string | null;
  approvedBy: string;
  approvedAt: string;
  sourceAiPlanRunId: string;
  planInputHash: string;
};

export type EvaluationPlanConfig = {
  provider: "openai" | "disabled";
  model: string;
  reasoningEffort: "medium";
  promptVersion: typeof EVALUATION_PLAN_PROMPT_VERSION;
  schemaVersion: typeof AI_EVALUATION_PLAN_SCHEMA_VERSION;
  timeoutMs: number;
  apiKey?: string;
};

export type EvaluationPlanOpenAiResult =
  | {
      ok: true;
      plan: Omit<
        AiEvaluationPlanDraft,
        "planRunId" | "model" | "promptVersion" | "generatedAt"
      >;
      rawOutput: unknown;
      tokenUsage?: Record<string, unknown>;
    }
  | {
      ok: false;
      errorMessage: string;
      rawOutput?: unknown;
      tokenUsage?: Record<string, unknown>;
    };
