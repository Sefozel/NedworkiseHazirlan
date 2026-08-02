export type AiDebugPayloadStage =
  | "job_text_analysis"
  | "company_research"
  | "company_reconciliation"
  | "evaluation_plan"
  | "scenario_suggestions"
  | "scenario_selection"
  | "scenario_suggestion_select_route_failed"
  | "scenario_package_db_persist_failed"
  | "scenario_package_db_persist_succeeded"
  | "scenario_package_staging_created"
  | "scenario_package_staging_reused"
  | "scenario_package_staging_invalidated"
  | "scenario_package_generation_flight_claimed"
  | "scenario_package_generation_flight_joined"
  | "scenario_package_generation_flight_taken_over"
  | "scenario_package_generation_flight_staged"
  | "scenario_package_generation_flight_completed"
  | "scenario_package_generation_flight_failed"
  | "scenario_package_generation_flight_wait_timed_out"
  | "scenario_package_generation_flight_ownership_lost"
  | "scenario_package_transaction_failed"
  | "scenario_package_create_failed"
  | "scenario_package_job_analysis_update_failed"
  | "work_pack_generation"
  | "work_pack_compile"
  | "work_pack_validation"
  | "final_candidate_package"
  | "error";

export type AiDebugGenerationContractMetadata = {
  workPackAttemptId?: string;
  generationContractVersion?: string;
  generationContractSemanticHash?: string;
  generationContractSnapshotHash?: string;
  generationExecutionIdentityHash?: string;
  currentApprovedPlanRawCompatibilityHash?: string | null;
  canonicalApprovedPlanSemanticHash?: string | null;
  selectedHistoricalPlanHash?: string | null;
  selectedScenarioInputHash?: string | null;
  sourceConflictStatusCodes?: string[];
};

export type AiDebugPayloadEvent = {
  id: string;
  jobAnalysisId?: string;
  draftAnalysisId?: string;
  scenarioSuggestionId?: string;
  scenarioPackageId?: string;
  generationKey?: string;
  stage: AiDebugPayloadStage;
  provider: "openai" | "internal" | "unknown";
  model?: string;
  status: "pending" | "success" | "failed" | "skipped";
  createdAt: string;
  completedAt?: string;
  durationMs?: number;
  requestPayload?: unknown;
  requestMessages?: unknown;
  responseRaw?: unknown;
  responseParsed?: unknown;
  normalizedOutput?: unknown;
  openaiRequest?: {
    requestPayload?: unknown;
    requestMessages?: unknown;
    systemPrompt?: unknown;
    userPrompt?: unknown;
    tools?: unknown;
    responseFormat?: unknown;
    modelConfig?: unknown;
  };
  openaiResponse?: {
    responseRaw?: unknown;
    responseParsed?: unknown;
    toolResults?: unknown;
    usage?: unknown;
    finishReason?: string;
    parseError?: unknown;
  };
  systemOutput?: {
    normalizedOutput?: unknown;
    finalUsedOutput?: unknown;
    initialAiOutput?: unknown;
    initialValidation?: unknown;
    repairRequest?: unknown;
    repairResponse?: unknown;
    repairMergeResult?: unknown;
    finalValidation?: unknown;
    finalUsedPreviewOutput?: unknown;
    phaseDiagnostics?: unknown;
    validationMode?: string;
    validationResult?: unknown;
    validationWarnings?: unknown;
    candidateVisiblePackage?: unknown;
    filteredCandidateHiddenFields?: unknown;
    uiFieldValues?: unknown;
  };
  error?: {
    name?: string;
    message: string;
    code?: string;
    stack?: string;
    details?: unknown;
  };
  metadata?: AiDebugGenerationContractMetadata & {
    companyName?: string;
    roleTitle?: string;
    roleFamily?: string;
    scenarioKind?: string;
    validationMode?: string;
    source?: string;
    retryAttempt?: number;
    warningCount?: number;
    warnings?: string[];
    [key: string]: unknown;
  };
};
