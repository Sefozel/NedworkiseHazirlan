export const JOB_INTELLIGENCE_LEGACY_SCHEMA_VERSION = "job-intelligence-v1" as const;
export const JOB_INTELLIGENCE_SCHEMA_VERSION = "job-intelligence-v2" as const;
export const JOB_INTELLIGENCE_PROMPT_VERSION = "job-intelligence-shadow-v2" as const;
export const JOB_INTELLIGENCE_VALIDATION_VERSION = "job-intelligence-validation-v1" as const;

export type JobIntelligenceMode = "off" | "shadow";
export type JobIntelligenceRunStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "refused"
  | "incomplete";

export type JobIntelligenceConfig = {
  mode: JobIntelligenceMode;
  model: string;
  reasoningEffort: "minimal" | "low" | "medium" | "high";
  maxOutputTokens: number;
  timeoutMs: number;
  promptVersion: string;
  schemaVersion: string;
  apiKey?: string;
};

export type JobIntelligenceInput = {
  jobPosting: {
    rawText: string;
    sourceType: "pasted_text" | "job_board" | "ats" | "unknown";
    evidenceCatalog?: {
      catalogVersion: string;
      sourceHash: string;
      detectedLanguage: "tr" | "en" | "mixed" | "unknown";
      sourceSpans: Array<{
        id: string;
        section: string;
        text: string;
      }>;
    };
  };
  accountCompanyContext: {
    name: string | null;
    sector: string | null;
    productType: string | null;
    targetUsers: string[];
    publicDescription: string | null;
  };
  analysisContext: {
    accountCompanyMayDifferFromPostingCompany: true;
    mode: "shadow";
  };
};

export type JobIntelligenceOpenAiUsage = {
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
  reasoning_tokens?: number;
  cached_input_tokens?: number;
  [key: string]: unknown;
};

export type JobIntelligenceOpenAiResult =
  | {
      ok: true;
      status: "completed";
      responseId?: string;
      modelResolved?: string;
      output: unknown;
      usage?: JobIntelligenceOpenAiUsage;
      latencyMs: number;
    }
  | {
      ok: false;
      status: "failed" | "refused" | "incomplete";
      responseId?: string;
      modelResolved?: string;
      errorCode: string;
      errorMessage: string;
      usage?: JobIntelligenceOpenAiUsage;
      latencyMs: number;
      retryable: boolean;
    };

export type JobIntelligenceRunView = {
  id: string;
  jobAnalysisId: string;
  mode: string;
  status: string;
  inputHash: string;
  promptVersion: string;
  schemaVersion: string;
  modelRequested: string;
  modelResolved?: string;
  reasoningEffort: string;
  openaiResponseId?: string;
  latencyMs?: number;
  errorCode?: string;
  errorMessage?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
};
