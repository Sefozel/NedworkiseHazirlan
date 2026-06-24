import type {
  NedaHumanReportInput,
  NedaHumanReportLayerOutput,
} from "@/lib/neda-human-report/types";

export type AiNarrativeStatus =
  | "disabled"
  | "skipped_missing_api_key"
  | "success"
  | "fallback_validation_failed"
  | "fallback_provider_error"
  | "fallback_parse_error";

export type AiNarrativeProvider = "openai" | "mock";

export type AiNarrativeCacheStatus =
  | "hit"
  | "miss_generated"
  | "disabled"
  | "bypassed"
  | "failure_cached"
  | "memory_hit"
  | "not_configured";

export type AiNarrativeCacheProvider = "prisma" | "memory" | "none";

export type AiNarrativeInput = {
  deterministicHumanReport: NedaHumanReportLayerOutput;
  humanReportInput: NedaHumanReportInput;
  safeEvaluationSnapshot: {
    overallFit: number;
    segment: string;
    evidenceConfidence: string;
    roleFamily?: string;
    sector?: string;
    seniority?: string;
    scenarioMode?: string;
  };
  narrativeConstraints: string[];
  locale: "tr";
  generationMode: "company_report" | "voice_context" | "full";
};

export type AiNarrativeOutput = {
  humanSummary: string;
  thinkingStyle: string;
  positiveSignals: string[];
  mainRisks: string[];
  firstVerificationPoint: string;
  recommendedInterviewQuestions: string[];
  voiceInterviewContext: string;
  segmentReasoning: {
    summary: string;
    interpretation: string;
  };
  selectionReasoning: {
    reason: string;
    whyWorthReviewing?: string;
  };
  finalRecommendationReasoning: string;
  doNotOverclaim: string[];
};

export type AiNarrativeResult = {
  status: AiNarrativeStatus;
  provider: AiNarrativeProvider;
  output?: AiNarrativeOutput;
  fallbackReason?: string;
  validationWarnings?: string[];
  model?: string;
  generatedAt?: string;
  cacheStatus?: AiNarrativeCacheStatus;
  cacheKeyPreview?: string;
  cachedAt?: string;
  cacheProvider?: AiNarrativeCacheProvider;
  forceRegenerated?: boolean;
};

export type AiNarrativeEnv = Partial<NodeJS.ProcessEnv>;

export type AiNarrativeGenerationOptions = {
  env?: AiNarrativeEnv;
  provider?: AiNarrativeProvider;
  mockOutput?: AiNarrativeOutput;
  mockProviderError?: boolean;
  onMockGenerate?: () => void;
  now?: () => string;
  forceRegenerate?: boolean;
  cacheAdapter?: import("@/lib/neda-human-report/ai-narrative/cache").HumanReportAiCacheAdapter;
};
