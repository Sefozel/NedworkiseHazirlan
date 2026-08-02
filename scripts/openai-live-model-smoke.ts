import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import {
  JOB_INTELLIGENCE_OUTPUT_JSON_SCHEMA,
  validateJobIntelligenceOutput,
} from "../lib/job-intelligence/schema";
import { getJobIntelligenceConfig } from "../lib/job-intelligence/config";
import {
  buildEvidenceCatalog,
  toModelEvidenceCatalog,
} from "../lib/job-intelligence/evidence-catalog";
import { buildValidationReport } from "../lib/job-intelligence/validation";
import { buildJobIntelligenceInputMessages } from "../lib/job-intelligence/prompt";
import {
  JOB_INTELLIGENCE_PROMPT_VERSION,
  JOB_INTELLIGENCE_SCHEMA_VERSION,
  type JobIntelligenceInput,
} from "../lib/job-intelligence/types";
import { buildEvaluationPlanPrompt } from "../lib/evaluation-framework/prompt";
import {
  AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA,
  aiEvaluationPlanDraftSchema,
} from "../lib/evaluation-framework/schema";
import { buildEvaluationPlanInput } from "../lib/evaluation-framework/input";
import { applyCanonicalEvaluationPlanIdentity } from "../lib/evaluation-framework/identity";
import {
  EVALUATION_PLAN_PROMPT_VERSION,
  type ApprovedEvaluationPlan,
  type EvaluationPlanInput,
} from "../lib/evaluation-framework/types";
import {
  AI_SCENARIO_OUTPUT_JSON_SCHEMA,
  buildAiScenarioGenerationPrompt,
} from "../lib/ai-scenario-generation/prompt";
import { normalizeAiScenarioOutputSignals } from "../lib/ai-scenario-generation/normalizer";
import { validateAiScenarioOutput } from "../lib/ai-scenario-generation/validator";
import type { AiScenarioInputSnapshot } from "../lib/ai-scenario-generation/types";
import {
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  AI_WORK_PACK_OUTPUT_JSON_SCHEMA,
  CandidateArtifactBoundaryValidationError,
  applyAiWorkPackQuestionEvidenceClosure,
  aiWorkPackOutputSchema,
  buildAiWorkPackPrompt,
  canonicalizeAiWorkPackLogicalEvidence,
  compileAiWorkPackOutput,
  validateAiWorkPackCandidateArtifactBoundary,
} from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import {
  resolveCandidateArtifactPolicyIntegration,
  type CandidateArtifactPolicyIssue,
} from "../lib/candidate-artifact-policy";
import {
  buildCandidateScenarioPackageDto,
  type CandidateScenarioPackageSource,
} from "../lib/candidate-scenario-package";
import { buildCandidateExposureBundleFromDto } from "../lib/candidate-exposure-bundle";
import {
  getScenarioPackageVisibilityBlockReason,
  type ScenarioPackageVisibilityInput,
} from "../lib/scenario-package-visibility";
import { buildEvaluationApproachSnapshotFromApprovedPlan } from "../lib/evaluation-approach-material-contract";
import {
  cleanEnv,
  resolveAiScenarioApiKey,
} from "../lib/ai-scenario-generation/env";
import { getNedaOpenAiLanePolicy } from "../lib/openai-model-policy";
import {
  toSafeDeterministicDiagnosticIssue,
  validateLiveSmokeDiagnosticDir,
  writeLiveSmokeDiagnosticCapsule,
  type DiagnosticCapsuleWriteResult,
  type SafeBoundaryDiagnosticIssue,
  type SafeDeterministicDiagnosticIssue,
  type SafeDiagnosticStage,
  type SafeDiagnosticTree,
} from "./openai-live-model-smoke-diagnostics";

const RESPONSES_URL = "https://api.openai.com/v1/responses";
export const MAX_LIVE_REQUESTS = 4;
export const MAX_LIVE_REQUESTS_PER_LANE = 1;
export const N1_SINGLE_LANE_LIVE_REQUEST_BUDGET = 1;
export const N1_PRODUCTION_MAX_OUTPUT_TOKENS =
  getJobIntelligenceConfig({}).maxOutputTokens;

export type SmokeLaneId = "N1" | "N3" | "N4" | "N5";
type ReasoningEffort = "medium";
type LaneClassification =
  | "PASS_LIVE"
  | "RUNNER_ACCEPTANCE_INCOMPLETE"
  | "ACCESS_PASS_SCHEMA_FAIL"
  | "ACCESS_PASS_REFUSAL"
  | "INCOMPLETE_OUTPUT_LIMIT"
  | "FAIL_MODEL_ACCESS"
  | "AUTHORIZATION_FAILED"
  | "RATE_LIMIT_OR_QUOTA_BLOCKED"
  | "NETWORK_BLOCKED"
  | "REVIEW_PROVIDER_MODEL_ID"
  | "FAIL_REQUEST_CONTRACT"
  | "SKIPPED_MODEL_UNAVAILABLE"
  | "SKIPPED_RUN_HALTED";

export const N1_REQUIRED_ACCEPTANCE_STAGES = [
  "json_parse",
  "job_intelligence_schema",
  "evidence_validation",
  "deterministic_facts",
  "production_validation_report",
  "final_production_acceptance",
] as const;

export const N5_REQUIRED_ACCEPTANCE_STAGES = [
  "json_parse",
  "work_pack_schema",
  "normalizer",
  "compiler",
  "registry_resolution",
  "candidate_boundary",
  "candidate_projection",
  "candidate_exposure_bundle",
  "final_validation",
  "publishability",
] as const;

type LanePlan = Readonly<{
  id: SmokeLaneId;
  lane: string;
  model: string;
  reasoningEffort: ReasoningEffort;
  maxOutputTokens: number;
  schemaName: string;
  promptVersion: string;
  fixtureId: string;
}>;

export const LIVE_LANE_PLANS: readonly LanePlan[] = Object.freeze([
  Object.freeze({
    id: "N1",
    lane: "Job Intelligence",
    model: getNedaOpenAiLanePolicy("JOB_INTELLIGENCE").model,
    reasoningEffort:
      getNedaOpenAiLanePolicy("JOB_INTELLIGENCE").reasoningEffort,
    maxOutputTokens: N1_PRODUCTION_MAX_OUTPUT_TOKENS,
    schemaName: "neda_job_intelligence_snapshot",
    promptVersion: JOB_INTELLIGENCE_PROMPT_VERSION,
    fixtureId: "SYNTHETIC_TEST_DATA_N1_V2",
  }),
  Object.freeze({
    id: "N3",
    lane: "Evaluation Plan",
    model: getNedaOpenAiLanePolicy("EVALUATION_PLAN").model,
    reasoningEffort:
      getNedaOpenAiLanePolicy("EVALUATION_PLAN").reasoningEffort,
    maxOutputTokens: 8_000,
    schemaName: "neda_ai_evaluation_plan",
    promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
    fixtureId: "SYNTHETIC_TEST_DATA_N3_V1",
  }),
  Object.freeze({
    id: "N4",
    lane: "Scenario Suggestions",
    model: getNedaOpenAiLanePolicy("SCENARIO_SUGGESTIONS").model,
    reasoningEffort:
      getNedaOpenAiLanePolicy("SCENARIO_SUGGESTIONS").reasoningEffort,
    maxOutputTokens: 10_000,
    schemaName: "neda_ai_scenario_generation",
    promptVersion: "ai-scenario-generation-v2",
    fixtureId: "SYNTHETIC_TEST_DATA_N4_V1",
  }),
  Object.freeze({
    id: "N5",
    lane: "Work Pack initial generation",
    model: getNedaOpenAiLanePolicy("WORK_PACK").model,
    reasoningEffort: getNedaOpenAiLanePolicy("WORK_PACK").reasoningEffort,
    maxOutputTokens: 16_000,
    schemaName: "neda_ai_scenario_work_pack",
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    fixtureId: "SYNTHETIC_TEST_DATA_N5_V1",
  }),
]);

type NetworkSnapshot = {
  openAiResponsesRequests: number;
  otherOpenAiEndpointRequests: number;
  otherExternalRequests: number;
  localhostRequests: number;
  blockedBeforeFetch: number;
  perLane: Record<SmokeLaneId, number>;
  storeFalseRequests: number;
  streamFalseRequests: number;
};

type GuardController = {
  fetch: typeof fetch;
  runInLane<T>(laneId: SmokeLaneId, operation: () => Promise<T>): Promise<T>;
  snapshot(): NetworkSnapshot;
};

export class LiveSmokeGuardError extends Error {
  constructor(
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "LiveSmokeGuardError";
  }
}

export function createLiveNetworkGuard(
  nativeFetch: typeof fetch,
  absoluteRequestBudget = MAX_LIVE_REQUESTS
): GuardController {
  let activeLane: SmokeLaneId | null = null;
  let total = 0;
  let blockedBeforeFetch = 0;
  let storeFalseRequests = 0;
  let streamFalseRequests = 0;
  const perLane: Record<SmokeLaneId, number> = {
    N1: 0,
    N3: 0,
    N4: 0,
    N5: 0,
  };

  const block = (code: string, message: string): never => {
    blockedBeforeFetch += 1;
    throw new LiveSmokeGuardError(code, message);
  };

  const guardedFetch: typeof fetch = async (input, init) => {
    if (!activeLane) {
      return block(
        "NO_ACTIVE_LANE",
        "Live smoke fetch was attempted outside an authorized lane."
      );
    }
    if (total >= absoluteRequestBudget) {
      return block(
        "GLOBAL_REQUEST_BUDGET_EXCEEDED",
        "The absolute live request budget was exceeded before fetch."
      );
    }
    if (perLane[activeLane] >= MAX_LIVE_REQUESTS_PER_LANE) {
      return block(
        "LANE_REQUEST_BUDGET_EXCEEDED",
        `${activeLane} already consumed its single live request.`
      );
    }

    const rawUrl =
      typeof input === "string" || input instanceof URL
        ? input.toString()
        : input.url;
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      return block("INVALID_URL", "Live smoke fetch URL was invalid.");
    }
    if (url.href !== RESPONSES_URL) {
      return block(
        "ENDPOINT_NOT_ALLOWED",
        "Only the exact OpenAI Responses API endpoint is allowed."
      );
    }
    if ((init?.method ?? "GET").toUpperCase() !== "POST") {
      return block("METHOD_NOT_ALLOWED", "Only POST is allowed.");
    }
    if (typeof init?.body !== "string") {
      return block(
        "INVALID_REQUEST_BODY",
        "Live smoke request body must be serialized JSON."
      );
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      return block(
        "INVALID_REQUEST_BODY",
        "Live smoke request body was not valid JSON."
      );
    }
    const plan = LIVE_LANE_PLANS.find((item) => item.id === activeLane);
    if (!plan) {
      return block("UNKNOWN_LANE", "Unknown live smoke lane.");
    }
    if (body.model !== plan.model) {
      return block("MODEL_MISMATCH", "Request model did not match lane policy.");
    }
    if (
      !isRecord(body.reasoning) ||
      body.reasoning.effort !== plan.reasoningEffort
    ) {
      return block(
        "REASONING_MISMATCH",
        "Request reasoning effort did not match lane policy."
      );
    }
    if (body.store !== false) {
      return block("STORE_NOT_FALSE", "store:false is mandatory.");
    }
    if (body.stream !== false) {
      return block("STREAM_NOT_FALSE", "stream:false is mandatory.");
    }
    if (
      typeof body.max_output_tokens !== "number" ||
      body.max_output_tokens <= 0 ||
      body.max_output_tokens > plan.maxOutputTokens
    ) {
      return block(
        "OUTPUT_BUDGET_INVALID",
        "max_output_tokens exceeded the lane smoke ceiling."
      );
    }
    if (
      !Array.isArray(body.tools) ||
      body.tools.length !== 0 ||
      "previous_response_id" in body ||
      "temperature" in body ||
      "top_p" in body
    ) {
      return block(
        "FORBIDDEN_REQUEST_OPTION",
        "Tools, state continuation, and sampling overrides are forbidden."
      );
    }

    total += 1;
    perLane[activeLane] += 1;
    storeFalseRequests += 1;
    streamFalseRequests += 1;
    return nativeFetch(input, {
      ...init,
      redirect: "error",
    });
  };

  return {
    fetch: guardedFetch,
    async runInLane<T>(
      laneId: SmokeLaneId,
      operation: () => Promise<T>
    ): Promise<T> {
      if (activeLane) {
        throw new LiveSmokeGuardError(
          "CONCURRENT_LANE_NOT_ALLOWED",
          "Live smoke lanes must run sequentially."
        );
      }
      activeLane = laneId;
      try {
        return await operation();
      } finally {
        activeLane = null;
      }
    },
    snapshot() {
      return {
        openAiResponsesRequests: total,
        otherOpenAiEndpointRequests: 0,
        otherExternalRequests: 0,
        localhostRequests: 0,
        blockedBeforeFetch,
        perLane: { ...perLane },
        storeFalseRequests,
        streamFalseRequests,
      };
    },
  };
}

type ValidationEvidence = {
  jsonParsePassed: boolean;
  schemaPassed: boolean;
  validatorPassed: boolean;
  mechanicalCatalogPassed: boolean;
  evidenceValidationPassed?: boolean;
  deterministicFactsPassed?: boolean;
  productionValidationReportPassed?: boolean;
  finalProductionAcceptancePassed?: boolean;
  deterministicIssues?: readonly SafeDeterministicDiagnosticIssue[];
  deterministicDiagnosticComplete?: boolean;
  safeFailureCode?: string;
  diagnosticTree?: SafeDiagnosticTree;
};

type LaneEvidence = {
  id: SmokeLaneId;
  lane: string;
  fixtureId: string;
  fixtureInputHash: string;
  requestedModel: string;
  providerModel?: string;
  requestedReasoningEffort: ReasoningEffort;
  promptVersion: string;
  httpStatus?: number;
  responseId?: string;
  responseStatus?: string;
  refusal: boolean;
  incompleteReason?: string;
  durationMs?: number;
  usage?: {
    inputTokens?: number;
    cachedInputTokens?: number;
    outputTokens?: number;
    reasoningTokens?: number;
    totalTokens?: number;
  };
  outputTextBytes?: number;
  outputSha256?: string;
  jsonParsed: boolean;
  jsonParsePassed: boolean;
  schemaPassed: boolean;
  validatorPassed: boolean;
  mechanicalCatalogPassed: boolean;
  evidenceValidationPassed?: boolean;
  deterministicFactsPassed?: boolean;
  productionValidationReportPassed?: boolean;
  finalProductionAcceptancePassed?: boolean;
  deterministicIssues?: readonly SafeDeterministicDiagnosticIssue[];
  deterministicDiagnosticComplete?: boolean;
  acceptanceStages?: readonly SafeDiagnosticStage[];
  wouldRequireRetry: boolean;
  wouldRequireRepair: boolean;
  storeFalse: boolean;
  streamFalse: boolean;
  classification: LaneClassification;
  safeFailureCode?: string;
  diagnosticCapsule?: {
    directory: string;
    capsulePath: string;
    parsedSyntheticOutputPath?: string;
    parsedSyntheticOutputRetained: boolean;
    parsedSyntheticOutputSafeReason?: string;
  };
};

type SafeSmokeReport = {
  mode: "DRY_RUN" | "LIVE" | "BLOCKED";
  acceptance: "DRY_RUN" | "PASS" | "PARTIAL" | "FAIL" | "BLOCKED";
  apiKeySource: string;
  apiKeyValue: "REDACTED / NOT READ INTO REPORT";
  fixtureLabel: "SYNTHETIC_TEST_DATA";
  plannedLanes: Array<{
    id: SmokeLaneId;
    lane: string;
    model: string;
    reasoningEffort: ReasoningEffort;
    maxOutputTokens: number;
    fixtureId: string;
    fixtureInputHash: string;
  }>;
  lanes: LaneEvidence[];
  network: NetworkSnapshot;
  retryRequests: 0;
  repairRequests: 0;
  fallbackRequests: 0;
  databaseUsed: false;
  cacheUsed: false;
  debugPayloadDatabaseUsed: false;
  safeBlockReason?: string;
};

const emptyNetworkSnapshot = (): NetworkSnapshot => ({
  openAiResponsesRequests: 0,
  otherOpenAiEndpointRequests: 0,
  otherExternalRequests: 0,
  localhostRequests: 0,
  blockedBeforeFetch: 0,
  perLane: { N1: 0, N3: 0, N4: 0, N5: 0 },
  storeFalseRequests: 0,
  streamFalseRequests: 0,
});

export async function runSmoke({
  argv = process.argv.slice(2),
  env = process.env,
  nativeFetch = globalThis.fetch,
}: {
  argv?: string[];
  env?: Partial<NodeJS.ProcessEnv>;
  nativeFetch?: typeof fetch;
} = {}): Promise<SafeSmokeReport> {
  const requestedLive = argv.includes("--live");
  const selectedLaneId = parseSelectedLane(argv);
  const diagnosticDir = parseDiagnosticDir(argv);
  const environmentAuthorized =
    cleanEnv(env.NEDA_ALLOW_LIVE_MODEL_SMOKE) === "1";
  const fixtures = buildLaneFixtures();
  const selectedPlans = selectedLaneId
    ? LIVE_LANE_PLANS.filter((plan) => plan.id === selectedLaneId)
    : LIVE_LANE_PLANS;
  const plannedLanes = selectedPlans.map((plan) => ({
    id: plan.id,
    lane: plan.lane,
    model: plan.model,
    reasoningEffort: plan.reasoningEffort,
    maxOutputTokens: plan.maxOutputTokens,
    fixtureId: plan.fixtureId,
    fixtureInputHash: fixtures[plan.id].hash,
  }));

  if (
    diagnosticDir &&
    selectedLaneId !== "N1" &&
    selectedLaneId !== "N5"
  ) {
    return blockedReport(
      plannedLanes,
      "DIAGNOSTIC_DIR_REQUIRES_SINGLE_N1_OR_N5_LANE"
    );
  }
  if (diagnosticDir) {
    try {
      await validateLiveSmokeDiagnosticDir(diagnosticDir);
    } catch {
      return blockedReport(plannedLanes, "DIAGNOSTIC_DIR_INVALID");
    }
  }

  if (!requestedLive || !environmentAuthorized) {
    return {
      mode: "DRY_RUN",
      acceptance: "DRY_RUN",
      apiKeySource: "NOT_RESOLVED_IN_DRY_RUN",
      apiKeyValue: "REDACTED / NOT READ INTO REPORT",
      fixtureLabel: "SYNTHETIC_TEST_DATA",
      plannedLanes,
      lanes: [],
      network: emptyNetworkSnapshot(),
      retryRequests: 0,
      repairRequests: 0,
      fallbackRequests: 0,
      databaseUsed: false,
      cacheUsed: false,
      debugPayloadDatabaseUsed: false,
    };
  }

  if (cleanEnv(env.NEDA_SCENARIO_ROUTE_TEST_MODE)) {
    return blockedReport(
      plannedLanes,
      "LIVE_BLOCKED_SCENARIO_ROUTE_TEST_MODE"
    );
  }

  const apiKey = resolveAiScenarioApiKey(env);
  if (!apiKey) {
    return blockedReport(plannedLanes, "BLOCKED_MISSING_API_KEY");
  }
  const apiKeySource = cleanEnv(env.AI_SCENARIO_API_KEY)
    ? "AI_SCENARIO_API_KEY"
    : cleanEnv(env.OPENAI_API_KEY)
      ? "OPENAI_API_KEY"
      : "UNRESOLVED";

  // NODE_ENV güncel @types/node'da salt-okunur; bu smoke script'i onu bilerek
  // override ediyor (canlı model çağrısında debug yollarını kapatmak için).
  (process.env as { NODE_ENV?: string }).NODE_ENV = "test";
  process.env.ENABLE_AI_DEBUG_PAYLOADS = "false";
  process.env.NEXT_PUBLIC_ENABLE_AI_DEBUG_PANEL = "false";

  const absoluteRequestBudget =
    selectedPlans.length === 1 && selectedPlans[0]?.id === "N1"
      ? N1_SINGLE_LANE_LIVE_REQUEST_BUDGET
      : MAX_LIVE_REQUESTS;
  const guard = createLiveNetworkGuard(
    nativeFetch,
    absoluteRequestBudget
  );
  Object.defineProperty(globalThis, "fetch", {
    value: guard.fetch,
    writable: false,
    configurable: false,
    enumerable: true,
  });

  const lanes: LaneEvidence[] = [];
  const unavailableModels = new Set<string>();
  let haltCode: string | undefined;

  for (const plan of selectedPlans) {
    if (haltCode) {
      lanes.push(skippedEvidence(plan, fixtures[plan.id].hash, "SKIPPED_RUN_HALTED"));
      continue;
    }
    if (unavailableModels.has(plan.model)) {
      lanes.push(
        skippedEvidence(
          plan,
          fixtures[plan.id].hash,
          "SKIPPED_MODEL_UNAVAILABLE"
        )
      );
      continue;
    }

    const evidence = await guard.runInLane(plan.id, () =>
      runLiveLane(plan, fixtures[plan.id], apiKey, diagnosticDir)
    );
    lanes.push(evidence);

    if (evidence.classification === "FAIL_MODEL_ACCESS") {
      unavailableModels.add(plan.model);
    }
    if (
      evidence.classification === "AUTHORIZATION_FAILED" ||
      evidence.classification === "RATE_LIMIT_OR_QUOTA_BLOCKED" ||
      evidence.classification === "NETWORK_BLOCKED"
    ) {
      haltCode = evidence.classification;
    }
  }

  const network = guard.snapshot();
  const acceptance = classifyRun(lanes, network, selectedPlans.length);
  const report: SafeSmokeReport = {
    mode: "LIVE",
    acceptance,
    apiKeySource,
    apiKeyValue: "REDACTED / NOT READ INTO REPORT",
    fixtureLabel: "SYNTHETIC_TEST_DATA",
    plannedLanes,
    lanes,
    network,
    retryRequests: 0,
    repairRequests: 0,
    fallbackRequests: 0,
    databaseUsed: false,
    cacheUsed: false,
    debugPayloadDatabaseUsed: false,
  };
  assertReportDoesNotContainSecret(report, apiKey);
  return report;
}

function blockedReport(
  plannedLanes: SafeSmokeReport["plannedLanes"],
  safeBlockReason: string
): SafeSmokeReport {
  return {
    mode: "BLOCKED",
    acceptance: "BLOCKED",
    apiKeySource: "NOT_RESOLVED",
    apiKeyValue: "REDACTED / NOT READ INTO REPORT",
    fixtureLabel: "SYNTHETIC_TEST_DATA",
    plannedLanes,
    lanes: [],
    network: emptyNetworkSnapshot(),
    retryRequests: 0,
    repairRequests: 0,
    fallbackRequests: 0,
    databaseUsed: false,
    cacheUsed: false,
    debugPayloadDatabaseUsed: false,
    safeBlockReason,
  };
}

type LaneFixture = {
  hash: string;
  messages: unknown[];
  jsonSchema: unknown;
  validate(value: unknown): ValidationEvidence;
};

function buildLaneFixtures(): Record<SmokeLaneId, LaneFixture> {
  const n1Input = buildN1Fixture();
  const n3Input = buildN3Fixture();
  const n4Input = buildN4Fixture();
  const n5Input = buildN5Fixture();
  for (const input of [n1Input, n3Input, n4Input, n5Input]) {
    assertSyntheticFixture(input);
  }

  return {
    N1: {
      hash: hashValue(n1Input),
      messages: buildJobIntelligenceInputMessages(n1Input),
      jsonSchema: JOB_INTELLIGENCE_OUTPUT_JSON_SCHEMA,
      validate(value) {
        return validateN1ProductionAcceptance(n1Input, value);
      },
    },
    N3: {
      hash: hashValue(n3Input),
      messages: buildEvaluationPlanPrompt(n3Input),
      jsonSchema: AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA,
      validate(value) {
        try {
          const canonical = applyCanonicalEvaluationPlanIdentity(
            isRecord(value) ? value : {},
            n3Input,
            getNedaOpenAiLanePolicy("EVALUATION_PLAN").model
          );
          const candidate = {
            ...canonical,
            planRunId: "synthetic-live-smoke-validation",
            model: getNedaOpenAiLanePolicy("EVALUATION_PLAN").model,
            promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
            generatedAt: new Date(0).toISOString(),
          };
          const result = aiEvaluationPlanDraftSchema.safeParse(candidate);
          return {
            jsonParsePassed: true,
            schemaPassed: result.success,
            validatorPassed: result.success,
            mechanicalCatalogPassed: result.success,
            safeFailureCode: result.success
              ? undefined
              : "EVALUATION_PLAN_SCHEMA_OR_CATALOG_INVALID",
          };
        } catch {
          return failedValidation("EVALUATION_PLAN_VALIDATION_EXCEPTION");
        }
      },
    },
    N4: {
      hash: hashValue(n4Input),
      messages: buildAiScenarioGenerationPrompt(n4Input),
      jsonSchema: AI_SCENARIO_OUTPUT_JSON_SCHEMA,
      validate(value) {
        try {
          const normalized = normalizeAiScenarioOutputSignals(value, n4Input);
          const result = validateAiScenarioOutput(
            normalized.output,
            n4Input
          );
          return {
            jsonParsePassed: true,
            schemaPassed: result.ok,
            validatorPassed: result.ok,
            mechanicalCatalogPassed: result.ok,
            safeFailureCode: result.ok
              ? undefined
              : "SCENARIO_SUGGESTION_VALIDATION_FAILED",
          };
        } catch {
          return failedValidation("SCENARIO_SUGGESTION_VALIDATION_EXCEPTION");
        }
      },
    },
    N5: {
      hash: hashValue(n5Input),
      messages: buildAiWorkPackPrompt(n5Input),
      jsonSchema: AI_WORK_PACK_OUTPUT_JSON_SCHEMA,
      validate(value) {
        return validateN5ProductionAcceptance(n5Input, value);
      },
    },
  };
}

function validateN1ProductionAcceptance(
  input: JobIntelligenceInput,
  value: unknown
): ValidationEvidence {
  const inputHash = hashValue(value);
  const stages = new Map<string, SafeDiagnosticStage>();
  stages.set(
    "json_parse",
    diagnosticStage({
      stage: "json_parse",
      status: "PASS",
      inputSha256: inputHash,
      outputSha256: inputHash,
      safeSummary: "The provider text was parsed as JSON before N1 validation.",
    })
  );

  const schema = validateJobIntelligenceOutput(value);
  if (!schema.success) {
    stages.set(
      "job_intelligence_schema",
      diagnosticStage({
        stage: "job_intelligence_schema",
        status: "FAIL",
        inputSha256: inputHash,
        safeFailureCode: "JOB_INTELLIGENCE_SCHEMA_INVALID",
        issueCount: schema.error.issues.length,
        safeSummary: "The production Job Intelligence schema rejected the output.",
      })
    );
    const diagnosticTree = completeDiagnosticTree(
      N1_REQUIRED_ACCEPTANCE_STAGES,
      stages
    );
    return {
      jsonParsePassed: true,
      schemaPassed: false,
      validatorPassed: false,
      mechanicalCatalogPassed: false,
      evidenceValidationPassed: false,
      deterministicFactsPassed: false,
      productionValidationReportPassed: false,
      finalProductionAcceptancePassed: false,
      safeFailureCode: "JOB_INTELLIGENCE_SCHEMA_INVALID",
      diagnosticTree,
    };
  }

  const schemaHash = hashValue(schema.data);
  stages.set(
    "job_intelligence_schema",
    diagnosticStage({
      stage: "job_intelligence_schema",
      status: "PASS",
      inputSha256: inputHash,
      outputSha256: schemaHash,
      safeSummary: "The production Job Intelligence schema accepted the output.",
    })
  );

  try {
    const catalog = buildEvidenceCatalog(input.jobPosting.rawText);
    const report = buildValidationReport({
      jobIntelligenceRunId: "SYNTHETIC_TEST_DATA_N1_V2_VALIDATION",
      output: schema.data,
      catalog,
      catalogBuildMs: 0,
      schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
    });
    const evidencePassed = report.evidenceResult.passed;
    const deterministicFactsPassed =
      report.deterministicFactResult.passed;
    const deterministicIssues =
      buildSafeN1DeterministicIssues(report);
    const deterministicDiagnosticComplete =
      deterministicFactsPassed || deterministicIssues.length > 0;
    const reportConstructed =
      typeof report.overallResult.passed === "boolean" &&
      typeof report.evidenceResult.passed === "boolean" &&
      typeof report.deterministicFactResult.passed === "boolean";
    const finalProductionAcceptancePassed =
      reportConstructed && report.overallResult.passed;

    stages.set(
      "evidence_validation",
      diagnosticStage({
        stage: "evidence_validation",
        status: evidencePassed ? "PASS" : "FAIL",
        inputSha256: schemaHash,
        outputSha256: hashValue(report.evidenceResult),
        safeFailureCode: evidencePassed
          ? undefined
          : "JOB_INTELLIGENCE_EVIDENCE_INVALID",
        issueCount: report.evidenceResult.violations.length,
        safeSummary: evidencePassed
          ? "Production evidence-reference validation passed."
          : "Production evidence-reference validation rejected one or more references.",
      })
    );
    stages.set(
      "deterministic_facts",
      diagnosticStage({
        stage: "deterministic_facts",
        status: deterministicFactsPassed ? "PASS" : "FAIL",
        inputSha256: schemaHash,
        outputSha256: hashValue(report.deterministicFactResult),
        safeFailureCode: deterministicFactsPassed
          ? undefined
          : deterministicDiagnosticComplete
            ? "JOB_INTELLIGENCE_DETERMINISTIC_FACTS_INVALID"
            : "JOB_INTELLIGENCE_DETERMINISTIC_DIAGNOSTIC_INCOMPLETE",
        issueCount: report.deterministicFactResult.violations.length,
        safeSummary: deterministicFactsPassed
          ? "Production deterministic fact validation passed."
          : "Production deterministic fact validation found a conflict.",
      })
    );
    stages.set(
      "production_validation_report",
      diagnosticStage({
        stage: "production_validation_report",
        status: reportConstructed ? "PASS" : "FAIL",
        inputSha256: schemaHash,
        outputSha256: hashValue(report),
        safeFailureCode: reportConstructed
          ? undefined
          : "JOB_INTELLIGENCE_VALIDATION_REPORT_INVALID",
        safeSummary: reportConstructed
          ? "The production validation report was constructed with independent results."
          : "The production validation report did not expose all required results.",
      })
    );
    stages.set(
      "final_production_acceptance",
      diagnosticStage({
        stage: "final_production_acceptance",
        status: finalProductionAcceptancePassed ? "PASS" : "FAIL",
        inputSha256: hashValue(report),
        outputSha256: hashValue(report.overallResult),
        safeFailureCode: finalProductionAcceptancePassed
          ? undefined
          : "JOB_INTELLIGENCE_PRODUCTION_ACCEPTANCE_FAILED",
        issueCount: report.overallResult.violations.length,
        safeSummary: finalProductionAcceptancePassed
          ? "The production validation report accepted the N1 output."
          : "The production validation report did not accept the N1 output.",
      })
    );
    const diagnosticTree = completeDiagnosticTree(
      N1_REQUIRED_ACCEPTANCE_STAGES,
      stages,
      [],
      deterministicIssues
    );
    return {
      jsonParsePassed: true,
      schemaPassed: true,
      evidenceValidationPassed: evidencePassed,
      deterministicFactsPassed,
      productionValidationReportPassed: reportConstructed,
      finalProductionAcceptancePassed,
      deterministicIssues,
      deterministicDiagnosticComplete,
      validatorPassed: finalProductionAcceptancePassed,
      mechanicalCatalogPassed:
        evidencePassed && deterministicFactsPassed,
      safeFailureCode: firstNonPassCode(diagnosticTree),
      diagnosticTree,
    };
  } catch (error) {
    stages.set(
      "production_validation_report",
      diagnosticStage({
        stage: "production_validation_report",
        status: "FAIL",
        inputSha256: schemaHash,
        safeFailureCode: safeErrorCode(
          error,
          "JOB_INTELLIGENCE_VALIDATION_REPORT_FAILED"
        ),
        safeSummary: "The production validation report could not be constructed.",
      })
    );
    const diagnosticTree = completeDiagnosticTree(
      N1_REQUIRED_ACCEPTANCE_STAGES,
      stages
    );
    return {
      jsonParsePassed: true,
      schemaPassed: true,
      validatorPassed: false,
      mechanicalCatalogPassed: false,
      evidenceValidationPassed: false,
      deterministicFactsPassed: false,
      productionValidationReportPassed: false,
      finalProductionAcceptancePassed: false,
      safeFailureCode: firstNonPassCode(diagnosticTree),
      diagnosticTree,
    };
  }
}

function validateN5ProductionAcceptance(
  input: ScenarioDataPackBuildInput,
  value: unknown
): ValidationEvidence {
  const inputHash = hashValue(value);
  const stages = new Map<string, SafeDiagnosticStage>();
  let boundaryIssues: SafeBoundaryDiagnosticIssue[] = [];
  stages.set(
    "json_parse",
    diagnosticStage({
      stage: "json_parse",
      status: "PASS",
      inputSha256: inputHash,
      outputSha256: inputHash,
      safeSummary: "The provider text was parsed as JSON before N5 validation.",
    })
  );

  const parsed = aiWorkPackOutputSchema.safeParse(value);
  if (!parsed.success) {
    stages.set(
      "work_pack_schema",
      diagnosticStage({
        stage: "work_pack_schema",
        status: "FAIL",
        inputSha256: inputHash,
        safeFailureCode: "WORK_PACK_ZOD_SCHEMA_INVALID",
        issueCount: parsed.error.issues.length,
        safeSummary: "The production Work Pack schema rejected the output.",
      })
    );
    return n5ValidationEvidence(
      completeDiagnosticTree(
        N5_REQUIRED_ACCEPTANCE_STAGES,
        stages,
        boundaryIssues
      )
    );
  }

  const schemaHash = hashValue(parsed.data);
  stages.set(
    "work_pack_schema",
    diagnosticStage({
      stage: "work_pack_schema",
      status: "PASS",
      inputSha256: inputHash,
      outputSha256: schemaHash,
      safeSummary: "The production Work Pack schema accepted the output.",
    })
  );

  const canonicalization = canonicalizeAiWorkPackLogicalEvidence(
    input,
    parsed.data
  );
  const normalizedHash = hashValue(canonicalization.workPack);
  stages.set(
    "normalizer",
    diagnosticStage({
      stage: "normalizer",
      status: canonicalization.ok ? "PASS" : "FAIL",
      inputSha256: schemaHash,
      outputSha256: normalizedHash,
      safeFailureCode: canonicalization.ok
        ? undefined
        : "WORK_PACK_LOGICAL_EVIDENCE_CANONICALIZATION_FAILED",
      issueCount: canonicalization.issues.filter(
        (issue) => issue.severity !== "canonicalized"
      ).length,
      safeSummary: canonicalization.ok
        ? "The production logical-evidence canonicalizer completed."
        : "The production logical-evidence canonicalizer left unresolved issues.",
    })
  );
  if (!canonicalization.ok) {
    return n5ValidationEvidence(
      completeDiagnosticTree(
        N5_REQUIRED_ACCEPTANCE_STAGES,
        stages,
        boundaryIssues
      )
    );
  }

  const registrySummary = parsed.data.artifacts.map((artifact) => {
    const resolution = resolveCandidateArtifactPolicyIntegration(artifact.type);
    return {
      artifactId: artifact.id,
      artifactType: artifact.type,
      source: resolution.source,
      contractStatus: resolution.contract?.status,
      generationEligibility: resolution.contract?.generationEligibility,
      candidateAvailability:
        resolution.contract?.surfaces.candidate.availability,
    };
  });
  const registryPassed = registrySummary.every(
    (resolution) =>
      resolution.source !== "unknown_artifact_type" &&
      resolution.contractStatus !== undefined &&
      resolution.generationEligibility === "allowed"
  );
  stages.set(
    "registry_resolution",
    diagnosticStage({
      stage: "registry_resolution",
      status: registryPassed ? "PASS" : "FAIL",
      inputSha256: schemaHash,
      outputSha256: hashValue(registrySummary),
      safeFailureCode: registryPassed
        ? undefined
        : "ARTIFACT_CONTRACT_REGISTRY_RESOLUTION_FAILED",
      issueCount: registrySummary.filter(
        (resolution) =>
          resolution.source === "unknown_artifact_type" ||
          resolution.contractStatus === undefined ||
          resolution.generationEligibility !== "allowed"
      ).length,
      safeSummary: registryPassed
        ? "Every generated artifact resolved through the production contract registry."
        : "At least one generated artifact did not resolve to an allowed production contract.",
    })
  );

  const initialBoundary = validateAiWorkPackCandidateArtifactBoundary(
    input,
    canonicalization.workPack
  );
  const closure = applyAiWorkPackQuestionEvidenceClosure(
    input,
    canonicalization.workPack,
    initialBoundary.projection,
    initialBoundary.issues
  );
  const finalBoundary = validateAiWorkPackCandidateArtifactBoundary(
    input,
    closure.workPack
  );
  boundaryIssues = toSafeBoundaryDiagnosticIssues(finalBoundary.issues);
  stages.set(
    "candidate_boundary",
    diagnosticStage({
      stage: "candidate_boundary",
      status: finalBoundary.ok ? "PASS" : "FAIL",
      inputSha256: normalizedHash,
      outputSha256: hashValue({
        taskClass: finalBoundary.taskClass,
        candidateArtifactIds: finalBoundary.projection.artifacts.map(
          (artifact) => artifact.id
        ),
        issueCodes: finalBoundary.issues.map((issue) => issue.code),
      }),
      safeFailureCode: finalBoundary.ok
        ? undefined
        : "CANDIDATE_ARTIFACT_BOUNDARY_INVALID",
      issueCount: finalBoundary.issues.length,
      safeSummary: finalBoundary.ok
        ? "The production candidate artifact boundary accepted the closed Work Pack."
        : "The production candidate artifact boundary rejected the closed Work Pack.",
    })
  );

  let compiled: ReturnType<typeof compileAiWorkPackOutput>;
  try {
    compiled = compileAiWorkPackOutput(input, parsed.data);
    stages.set(
      "compiler",
      diagnosticStage({
        stage: "compiler",
        status: "PASS",
        inputSha256: schemaHash,
        outputSha256: hashValue({
          caseHash: compiled.caseSpec.caseHash,
          packHash: compiled.publicPack.packHash,
          evaluatorCandidatePackHash: compiled.evaluatorPack.candidatePackHash,
        }),
        safeSummary: "The production Work Pack compiler completed.",
      })
    );
  } catch (error) {
    const compilerBoundaryIssues =
      error instanceof CandidateArtifactBoundaryValidationError
        ? toSafeBoundaryDiagnosticIssues(error.issues)
        : [];
    if (compilerBoundaryIssues.length > 0) {
      boundaryIssues = compilerBoundaryIssues;
    }
    stages.set(
      "compiler",
      diagnosticStage({
        stage: "compiler",
        status: "FAIL",
        inputSha256: schemaHash,
        safeFailureCode: safeErrorCode(error, "WORK_PACK_COMPILE_FAILED"),
        issueCount:
          error instanceof CandidateArtifactBoundaryValidationError
            ? error.issues.length
            : undefined,
        safeSummary: "The production Work Pack compiler failed closed.",
      })
    );
    return n5ValidationEvidence(
      completeDiagnosticTree(
        N5_REQUIRED_ACCEPTANCE_STAGES,
        stages,
        boundaryIssues
      )
    );
  }

  const finalValidationPassed = compiled.validation.ok;
  stages.set(
    "final_validation",
    diagnosticStage({
      stage: "final_validation",
      status: finalValidationPassed ? "PASS" : "FAIL",
      inputSha256: hashValue(compiled.publicPack),
      outputSha256: hashValue(compiled.validation),
      safeFailureCode: finalValidationPassed
        ? undefined
        : "WORK_PACK_PRODUCTION_VALIDATOR_FAILED",
      issueCount: compiled.validation.errors.length,
      safeSummary: finalValidationPassed
        ? "The production Work Pack final validation passed."
        : "The production Work Pack final validation rejected the compiled package.",
    })
  );
  if (!registryPassed || !finalBoundary.ok || !finalValidationPassed) {
    return n5ValidationEvidence(
      completeDiagnosticTree(
        N5_REQUIRED_ACCEPTANCE_STAGES,
        stages,
        boundaryIssues
      )
    );
  }

  const candidateSource = buildN5CandidateScenarioPackageSource(
    input,
    compiled
  );
  let candidateDto: ReturnType<typeof buildCandidateScenarioPackageDto>;
  try {
    candidateDto = buildCandidateScenarioPackageDto(candidateSource);
    stages.set(
      "candidate_projection",
      diagnosticStage({
        stage: "candidate_projection",
        status: "PASS",
        inputSha256: hashValue(compiled.publicPack),
        outputSha256: hashValue(candidateDto),
        safeSummary: "The production candidate DTO projection completed.",
      })
    );
  } catch (error) {
    stages.set(
      "candidate_projection",
      diagnosticStage({
        stage: "candidate_projection",
        status: "FAIL",
        inputSha256: hashValue(compiled.publicPack),
        safeFailureCode: safeErrorCode(
          error,
          "CANDIDATE_PROJECTION_FAILED"
        ),
        safeSummary: "The production candidate DTO projection failed closed.",
      })
    );
    return n5ValidationEvidence(
      completeDiagnosticTree(
        N5_REQUIRED_ACCEPTANCE_STAGES,
        stages,
        boundaryIssues
      )
    );
  }

  try {
    const bundle = buildCandidateExposureBundleFromDto(candidateDto, {
      packageReference: candidateSource.id,
      revisionReference: candidateSource.scenarioDataPackHash ?? null,
    });
    stages.set(
      "candidate_exposure_bundle",
      diagnosticStage({
        stage: "candidate_exposure_bundle",
        status: "PASS",
        inputSha256: hashValue(candidateDto),
        outputSha256: bundle.candidateExposureContentHash,
        safeSummary: "The production CandidateExposureBundle was constructed and runtime-validated.",
      })
    );
  } catch (error) {
    stages.set(
      "candidate_exposure_bundle",
      diagnosticStage({
        stage: "candidate_exposure_bundle",
        status: "FAIL",
        inputSha256: hashValue(candidateDto),
        safeFailureCode: safeErrorCode(
          error,
          "CANDIDATE_EXPOSURE_BUNDLE_FAILED"
        ),
        safeSummary: "The production CandidateExposureBundle failed closed.",
      })
    );
    return n5ValidationEvidence(
      completeDiagnosticTree(
        N5_REQUIRED_ACCEPTANCE_STAGES,
        stages,
        boundaryIssues
      )
    );
  }

  // CandidateScenarioPackageSource.scenarioDataPackGenerationMetadata bilinçli
  // olarak `unknown` (JSON-in-String sınırından ham geliyor, visibilityMetadata()
  // ile normalleştiriliyor). Bu fixture zaten normalleştirilmiş şekli üretiyor.
  const publishabilityBlockReason = getScenarioPackageVisibilityBlockReason(
    candidateSource as ScenarioPackageVisibilityInput
  );
  stages.set(
    "publishability",
    diagnosticStage({
      stage: "publishability",
      status: publishabilityBlockReason === null ? "PASS" : "FAIL",
      inputSha256: hashValue(
        candidateSource.scenarioDataPackGenerationMetadata
      ),
      outputSha256: hashValue({
        publishable: publishabilityBlockReason === null,
        blockReason: publishabilityBlockReason,
      }),
      safeFailureCode:
        publishabilityBlockReason === null
          ? undefined
          : `SCENARIO_PACKAGE_${publishabilityBlockReason.toUpperCase()}`,
      safeSummary:
        publishabilityBlockReason === null
          ? "The production candidate-visibility policy accepted the package as publishable."
          : "The production candidate-visibility policy blocked publication.",
    })
  );
  return n5ValidationEvidence(
    completeDiagnosticTree(
      N5_REQUIRED_ACCEPTANCE_STAGES,
      stages,
      boundaryIssues
    )
  );
}

function buildN5CandidateScenarioPackageSource(
  input: ScenarioDataPackBuildInput,
  compiled: ReturnType<typeof compileAiWorkPackOutput>
): CandidateScenarioPackageSource {
  const validationPassed = compiled.validation.ok;
  return {
    id: "SYNTHETIC_TEST_DATA_N5_PACKAGE",
    scenarioMode: "STANDARD",
    title: compiled.publicPack.title,
    scenarioType: input.scenarioType,
    // ScenarioDataPackBuildInput'ta opsiyonel; hedef tipte zorunlu string.
    // buildN5Fixture() her zaman "balanced" veriyor, yedek onunla hizalı.
    difficulty: input.scenarioDifficulty ?? "balanced",
    assessmentDurationMinutes: compiled.publicPack.durationMinutes,
    problemContext: input.problemContext,
    reportedProblemJson: [...(input.reportedProblems ?? [])],
    candidateTask: input.candidateTask,
    answerFieldsJson: compiled.publicPack.answerSections.map(
      (section) => section.title
    ),
    measuredSkillAreasJson: [...input.measuredSkillAreas],
    testedSkillsJson: [...input.testedSkills],
    supportingSkillsJson: [...input.supportingSkills],
    followUpQuestionsJson: compiled.publicPack.ownershipPrompts.map(
      (prompt) => prompt.prompt
    ),
    rubricProfile: "SYNTHETIC_TEST_DATA_N5_RUBRIC",
    scenarioDataPack: compiled.publicPack,
    scenarioDataPackVersion: compiled.publicPack.version,
    scenarioDataPackHash: compiled.publicPack.packHash,
    scenarioDataPackSource: "AI_GENERATED",
    scenarioDataPackGenerationMetadata: {
      source: "AI_GENERATED",
      outcome: "VALID",
      candidatePublishable: validationPassed,
      scenarioPackageReady: validationPassed,
      validationReport: compiled.validation,
    },
    evaluationApproach: input.evaluationApproach,
    jobAnalysis: {
      jobTitle: input.jobTitle,
      roleFamily: input.roleFamily,
      seniority: input.seniority ?? "Mid",
      companyName: "NEDA Smoke Labs",
      sector: "Fictional software",
      productType: "Fictional order-processing platform",
    },
  };
}

function n5ValidationEvidence(
  diagnosticTree: SafeDiagnosticTree
): ValidationEvidence {
  const status = new Map(
    diagnosticTree.stages.map((stage) => [stage.stage, stage.status])
  );
  const schemaPassed = status.get("work_pack_schema") === "PASS";
  const mechanicalCatalogPassed =
    status.get("registry_resolution") === "PASS" &&
    status.get("candidate_boundary") === "PASS";
  const validatorPassed =
    status.get("final_validation") === "PASS" &&
    status.get("candidate_projection") === "PASS" &&
    status.get("candidate_exposure_bundle") === "PASS" &&
    status.get("publishability") === "PASS";
  return {
    jsonParsePassed: status.get("json_parse") === "PASS",
    schemaPassed,
    validatorPassed,
    mechanicalCatalogPassed,
    safeFailureCode: firstNonPassCode(diagnosticTree),
    diagnosticTree,
  };
}

export function validateN1FixtureOutputForTest(value: unknown) {
  return validateN1ProductionAcceptance(buildN1Fixture(), value);
}

export function validateN5FixtureOutputForTest(value: unknown) {
  return validateN5ProductionAcceptance(buildN5Fixture(), value);
}

async function runLiveLane(
  plan: LanePlan,
  fixture: LaneFixture,
  apiKey: string,
  diagnosticDir?: string
): Promise<LaneEvidence> {
  const startedAt = Date.now();
  const body = buildLaneRequestBody(plan, fixture);

  let response: Response;
  try {
    response = await fetch(RESPONSES_URL, {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    return baseEvidence(plan, fixture.hash, {
      durationMs: Date.now() - startedAt,
      classification: "NETWORK_BLOCKED",
      safeFailureCode: safeErrorCode(error, "NETWORK_REQUEST_FAILED"),
      wouldRequireRetry: true,
    });
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }
  const record = isRecord(payload) ? payload : {};
  const providerModel = safeString(record.model);
  const responseId = safeString(record.id);
  const responseStatus = safeString(record.status);
  const usage = extractUsage(record.usage);
  const refusal = extractRefusal(record);
  const incompleteReason = extractIncompleteReason(record);
  const errorCode = extractSafeProviderErrorCode(record);
  const durationMs = Date.now() - startedAt;

  if (!response.ok) {
    const classification = classifyHttpFailure(
      response.status,
      record,
      errorCode
    );
    return baseEvidence(plan, fixture.hash, {
      providerModel,
      httpStatus: response.status,
      responseId,
      responseStatus,
      refusal: Boolean(refusal),
      incompleteReason,
      durationMs,
      usage,
      classification,
      safeFailureCode: errorCode ?? `HTTP_${response.status}`,
      wouldRequireRetry:
        response.status === 429 || response.status >= 500,
    });
  }

  if (refusal) {
    return baseEvidence(plan, fixture.hash, {
      providerModel,
      httpStatus: response.status,
      responseId,
      responseStatus,
      refusal: true,
      durationMs,
      usage,
      classification: "ACCESS_PASS_REFUSAL",
    });
  }
  if (responseStatus === "incomplete" || incompleteReason) {
    return baseEvidence(plan, fixture.hash, {
      providerModel,
      httpStatus: response.status,
      responseId,
      responseStatus,
      incompleteReason: incompleteReason ?? "incomplete",
      durationMs,
      usage,
      classification: "INCOMPLETE_OUTPUT_LIMIT",
      wouldRequireRetry: true,
    });
  }

  const outputText = extractResponseText(record);
  if (!outputText) {
    return baseEvidence(plan, fixture.hash, {
      providerModel,
      httpStatus: response.status,
      responseId,
      responseStatus,
      durationMs,
      usage,
      classification: "ACCESS_PASS_SCHEMA_FAIL",
      safeFailureCode: "OUTPUT_TEXT_MISSING",
      wouldRequireRepair: plan.id === "N5",
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonMarkdownFence(outputText));
  } catch {
    return baseEvidence(plan, fixture.hash, {
      providerModel,
      httpStatus: response.status,
      responseId,
      responseStatus,
      durationMs,
      usage,
      outputTextBytes: Buffer.byteLength(outputText),
      outputSha256: hashText(outputText),
      classification: "ACCESS_PASS_SCHEMA_FAIL",
      safeFailureCode: "INVALID_JSON",
      wouldRequireRepair: plan.id === "N5",
    });
  }

  const validation = fixture.validate(parsed);
  let classification = classifyLaneAcceptance({
    laneId: plan.id,
    responseStatus,
    refusal: false,
    incomplete: false,
    validation,
  });
  if (providerModel && providerModel !== plan.model) {
    classification = "REVIEW_PROVIDER_MODEL_ID";
  }
  try {
    assertDiagnosticClassificationConsistency(
      plan.id,
      classification,
      validation.diagnosticTree
    );
  } catch (error) {
    classification = "FAIL_REQUEST_CONTRACT";
    validation.safeFailureCode = safeErrorCode(
      error,
      "DIAGNOSTIC_CLASSIFICATION_CONFLICT"
    );
  }

  let diagnosticCapsule: DiagnosticCapsuleWriteResult | undefined;
  if (diagnosticDir && (plan.id === "N1" || plan.id === "N5")) {
    try {
      const requiredStageIds =
        plan.id === "N1"
          ? N1_REQUIRED_ACCEPTANCE_STAGES
          : N5_REQUIRED_ACCEPTANCE_STAGES;
      diagnosticCapsule = await writeLiveSmokeDiagnosticCapsule({
        diagnosticDir,
        laneId: plan.id,
        fixtureId: plan.fixtureId,
        fixtureInputHash: fixture.hash,
        requestedModel: plan.model,
        reasoningEffort: plan.reasoningEffort,
        maxOutputTokens: plan.maxOutputTokens,
        providerModel,
        responseStatus,
        responseId,
        outputSha256: hashText(outputText),
        finalClassification: classification,
        productionAcceptancePassed: Boolean(
          validation.finalProductionAcceptancePassed ??
            validation.validatorPassed
        ),
        requiredStageIds,
        parsedSyntheticOutput: parsed,
        diagnosticTree:
          validation.diagnosticTree ??
          fallbackDiagnosticTree(validation.safeFailureCode),
      });
    } catch {
      return baseEvidence(plan, fixture.hash, {
        providerModel,
        httpStatus: response.status,
        responseId,
        responseStatus,
        durationMs,
        usage,
        outputTextBytes: Buffer.byteLength(outputText),
        outputSha256: hashText(outputText),
        jsonParsed: true,
        jsonParsePassed: validation.jsonParsePassed,
        schemaPassed: validation.schemaPassed,
        validatorPassed: validation.validatorPassed,
        mechanicalCatalogPassed: validation.mechanicalCatalogPassed,
        evidenceValidationPassed: validation.evidenceValidationPassed,
        deterministicFactsPassed: validation.deterministicFactsPassed,
        productionValidationReportPassed:
          validation.productionValidationReportPassed,
        finalProductionAcceptancePassed:
          validation.finalProductionAcceptancePassed,
        deterministicIssues: validation.deterministicIssues,
        deterministicDiagnosticComplete:
          validation.deterministicDiagnosticComplete,
        acceptanceStages: validation.diagnosticTree?.stages,
        classification: "FAIL_REQUEST_CONTRACT",
        safeFailureCode: "DIAGNOSTIC_CAPSULE_WRITE_FAILED",
        wouldRequireRepair: plan.id === "N5",
      });
    }
  }

  return baseEvidence(plan, fixture.hash, {
    providerModel,
    httpStatus: response.status,
    responseId,
    responseStatus,
    durationMs,
    usage,
    outputTextBytes: Buffer.byteLength(outputText),
    outputSha256: hashText(outputText),
    jsonParsed: true,
    jsonParsePassed: validation.jsonParsePassed,
    schemaPassed: validation.schemaPassed,
    validatorPassed: validation.validatorPassed,
    mechanicalCatalogPassed: validation.mechanicalCatalogPassed,
    evidenceValidationPassed: validation.evidenceValidationPassed,
    deterministicFactsPassed: validation.deterministicFactsPassed,
    productionValidationReportPassed:
      validation.productionValidationReportPassed,
    finalProductionAcceptancePassed:
      validation.finalProductionAcceptancePassed,
    deterministicIssues:
      diagnosticDir && plan.id === "N1"
        ? validation.deterministicIssues
        : undefined,
    deterministicDiagnosticComplete:
      validation.deterministicDiagnosticComplete,
    acceptanceStages: validation.diagnosticTree?.stages,
    classification,
    safeFailureCode: validation.safeFailureCode,
    diagnosticCapsule,
    wouldRequireRepair:
      plan.id === "N5" &&
      classification !== "PASS_LIVE",
  });
}

function buildLaneRequestBody(plan: LanePlan, fixture: LaneFixture) {
  return {
    model: plan.model,
    store: false,
    stream: false,
    input: fixture.messages,
    reasoning: { effort: plan.reasoningEffort },
    max_output_tokens: plan.maxOutputTokens,
    tools: [],
    text: {
      format: {
        type: "json_schema",
        name: plan.schemaName,
        schema: fixture.jsonSchema,
        strict: true,
      },
    },
  };
}

export function buildLaneRequestBodyForTest(laneId: SmokeLaneId) {
  const plan = LIVE_LANE_PLANS.find((item) => item.id === laneId);
  if (!plan) throw new Error("UNKNOWN_LANE");
  return buildLaneRequestBody(plan, buildLaneFixtures()[laneId]);
}

function baseEvidence(
  plan: LanePlan,
  fixtureInputHash: string,
  overrides: Partial<LaneEvidence> & {
    classification: LaneClassification;
  }
): LaneEvidence {
  return {
    id: plan.id,
    lane: plan.lane,
    fixtureId: plan.fixtureId,
    fixtureInputHash,
    requestedModel: plan.model,
    requestedReasoningEffort: plan.reasoningEffort,
    promptVersion: plan.promptVersion,
    refusal: false,
    jsonParsed: false,
    jsonParsePassed: false,
    schemaPassed: false,
    validatorPassed: false,
    mechanicalCatalogPassed: false,
    wouldRequireRetry: false,
    wouldRequireRepair: false,
    storeFalse: true,
    streamFalse: true,
    ...overrides,
  };
}

function skippedEvidence(
  plan: LanePlan,
  fixtureInputHash: string,
  classification:
    | "SKIPPED_MODEL_UNAVAILABLE"
    | "SKIPPED_RUN_HALTED"
): LaneEvidence {
  return baseEvidence(plan, fixtureInputHash, {
    classification,
    storeFalse: false,
    streamFalse: false,
  });
}

function toSafeBoundaryDiagnosticIssues(
  issues: readonly CandidateArtifactPolicyIssue[]
): SafeBoundaryDiagnosticIssue[] {
  return issues.map((issue) => {
    const resolution = resolveCandidateArtifactPolicyIntegration(
      issue.artifactType
    );
    return {
      code: issue.code,
      artifactId: issue.artifactId,
      artifactType: issue.artifactType,
      assessmentRole: issue.assessmentRole,
      fieldPath: issue.fieldPath,
      questionId: issue.questionId,
      issueClass: issue.issueClass,
      safeMessage: issue.safeMessage,
      registrySource: resolution.source,
      registryStatus: resolution.contract?.status,
      generationEligibility: resolution.contract?.generationEligibility,
      candidateAvailability:
        resolution.contract?.surfaces.candidate.availability,
      excludedAssessmentRoles:
        resolution.contract?.surfaces.candidate.excludedAssessmentRoles,
    };
  });
}

function buildSafeN1DeterministicIssues(
  report: ReturnType<typeof buildValidationReport>
): SafeDeterministicDiagnosticIssue[] {
  const scalarComparisons: Array<{
    field: string;
    path: string;
    comparison: {
      extractedValue: unknown;
      modelValue: unknown;
      status: string;
      sourceSpanIds: string[];
    };
  }> = [
    {
      field: "compensation",
      path: "$.employment.compensation",
      comparison: report.deterministicFacts.compensation,
    },
    {
      field: "experience",
      path: "$.roleFrame.seniority",
      comparison: report.deterministicFacts.experience,
    },
    {
      field: "explicitTitleMarkers",
      path: "$.roleFrame.explicitTitle.value",
      comparison: report.deterministicFacts.explicitTitleMarkers,
    },
    {
      field: "companyName",
      path: "$.company.postingCompanyName.value",
      comparison: report.deterministicFacts.companyName,
    },
    {
      field: "employmentType",
      path: "$.employment.jobType.value",
      comparison: report.deterministicFacts.employmentType,
    },
    {
      field: "location",
      path: "$.employment.location.value",
      comparison: report.deterministicFacts.location,
    },
    {
      field: "workModel",
      path: "$.employment.workModel.value",
      comparison: report.deterministicFacts.workModel,
    },
  ];
  const scalarIssues = scalarComparisons
    .filter(({ comparison }) => comparison.status === "conflict")
    .map(({ field, path, comparison }) =>
      toSafeDeterministicDiagnosticIssue({
        field,
        path,
        evidenceRefs: comparison.sourceSpanIds,
        expectedValue: comparison.extractedValue,
        actualValue: comparison.modelValue,
      })
    );
  const technologyIssues = report.deterministicFacts.technologies
    .filter((comparison) => comparison.status === "conflict")
    .map((comparison) =>
      toSafeDeterministicDiagnosticIssue({
        field: `technology:${comparison.technology}`,
        evidenceRefs: comparison.sourceSpanIds,
        expectedValue: comparison.extractedValue,
        actualValue: comparison.modelValue,
      })
    );
  return [...scalarIssues, ...technologyIssues];
}

function diagnosticStage(stage: SafeDiagnosticStage): SafeDiagnosticStage {
  return stage;
}

function completeDiagnosticTree(
  requiredStages: readonly string[],
  observedStages: ReadonlyMap<string, SafeDiagnosticStage>,
  boundaryIssues: readonly SafeBoundaryDiagnosticIssue[] = [],
  deterministicIssues: readonly SafeDeterministicDiagnosticIssue[] = []
): SafeDiagnosticTree {
  const stages = requiredStages.map(
    (stage) =>
      observedStages.get(stage) ??
      diagnosticStage({
        stage,
        status: "NOT_REACHED",
        safeFailureCode: "PRIOR_STAGE_FAILED",
        safeSummary:
          "This required production acceptance stage was not reached.",
      })
  );
  return {
    firstFailingStage: firstNonPassStage(stages),
    stages,
    boundaryIssues,
    deterministicIssues,
  };
}

function firstNonPassStage(stages: readonly SafeDiagnosticStage[]) {
  return stages.find((stage) => stage.status !== "PASS")?.stage;
}

function firstNonPassCode(diagnosticTree: SafeDiagnosticTree) {
  return diagnosticTree.stages.find((stage) => stage.status !== "PASS")
    ?.safeFailureCode;
}

function fallbackDiagnosticTree(
  safeFailureCode?: string
): SafeDiagnosticTree {
  return {
    firstFailingStage: safeFailureCode ? "smoke_validator" : undefined,
    stages: [
      {
        stage: "smoke_validator",
        status: safeFailureCode ? "FAIL" : "PASS",
        safeFailureCode,
        safeSummary: safeFailureCode
          ? "The smoke validator failed."
          : "The smoke validator passed.",
      },
    ],
    boundaryIssues: [],
  };
}

type RequiredStageContractResult =
  | { status: "PASS" }
  | { status: "FAIL" }
  | {
      status: "INCOMPLETE";
      code:
        | "MISSING_STAGE"
        | "UNKNOWN_STAGE"
        | "DUPLICATE_STAGE"
        | "INVALID_STAGE_STATUS"
        | "NOT_REACHED";
    };

function requiredAcceptanceStages(laneId: SmokeLaneId) {
  if (laneId === "N1") return N1_REQUIRED_ACCEPTANCE_STAGES;
  if (laneId === "N5") return N5_REQUIRED_ACCEPTANCE_STAGES;
  return null;
}

function evaluateRequiredStageContract(
  laneId: SmokeLaneId,
  stages: readonly SafeDiagnosticStage[]
): RequiredStageContractResult {
  const required = requiredAcceptanceStages(laneId);
  if (!required) return { status: "PASS" };
  const requiredSet = new Set<string>(required);
  const seen = new Set<string>();
  for (const stage of stages) {
    if (!requiredSet.has(stage.stage)) {
      return { status: "INCOMPLETE", code: "UNKNOWN_STAGE" };
    }
    if (seen.has(stage.stage)) {
      return { status: "INCOMPLETE", code: "DUPLICATE_STAGE" };
    }
    seen.add(stage.stage);
    if (
      stage.status !== "PASS" &&
      stage.status !== "FAIL" &&
      stage.status !== "NOT_REACHED"
    ) {
      return { status: "INCOMPLETE", code: "INVALID_STAGE_STATUS" };
    }
  }
  if (required.some((stage) => !seen.has(stage))) {
    return { status: "INCOMPLETE", code: "MISSING_STAGE" };
  }
  if (stages.some((stage) => stage.status === "FAIL")) {
    return { status: "FAIL" };
  }
  if (stages.some((stage) => stage.status === "NOT_REACHED")) {
    return { status: "INCOMPLETE", code: "NOT_REACHED" };
  }
  return { status: "PASS" };
}

function classifyLaneAcceptance({
  laneId,
  responseStatus,
  refusal,
  incomplete,
  validation,
}: {
  laneId: SmokeLaneId;
  responseStatus?: string;
  refusal: boolean;
  incomplete: boolean;
  validation: ValidationEvidence;
}): LaneClassification {
  if (refusal) return "ACCESS_PASS_REFUSAL";
  if (incomplete || responseStatus !== "completed") {
    return "INCOMPLETE_OUTPUT_LIMIT";
  }
  const required = requiredAcceptanceStages(laneId);
  if (required) {
    if (
      laneId === "N1" &&
      validation.diagnosticTree?.stages.find(
        (stage) => stage.stage === "deterministic_facts"
      )?.status === "FAIL" &&
      (validation.deterministicIssues?.length ?? 0) === 0
    ) {
      return "RUNNER_ACCEPTANCE_INCOMPLETE";
    }
    const contract = evaluateRequiredStageContract(
      laneId,
      validation.diagnosticTree?.stages ?? []
    );
    if (contract.status === "INCOMPLETE") {
      return "RUNNER_ACCEPTANCE_INCOMPLETE";
    }
    if (contract.status === "FAIL") {
      return "ACCESS_PASS_SCHEMA_FAIL";
    }
    return "PASS_LIVE";
  }
  return validation.schemaPassed &&
    validation.validatorPassed &&
    validation.mechanicalCatalogPassed
    ? "PASS_LIVE"
    : "ACCESS_PASS_SCHEMA_FAIL";
}

function assertDiagnosticClassificationConsistency(
  laneId: SmokeLaneId,
  classification: LaneClassification,
  diagnosticTree?: SafeDiagnosticTree
) {
  if (classification !== "PASS_LIVE") return;
  const required = requiredAcceptanceStages(laneId);
  if (!required) return;
  const contract = evaluateRequiredStageContract(
    laneId,
    diagnosticTree?.stages ?? []
  );
  if (contract.status !== "PASS") {
    throw new LiveSmokeGuardError(
      "DIAGNOSTIC_CLASSIFICATION_CONFLICT",
      "PASS_LIVE cannot coexist with an incomplete or failed diagnostic stage."
    );
  }
}

export function classifyLaneAcceptanceForTest(
  laneId: "N1" | "N5",
  stages: readonly SafeDiagnosticStage[],
  deterministicIssues: readonly SafeDeterministicDiagnosticIssue[] = []
) {
  return classifyLaneAcceptance({
    laneId,
    responseStatus: "completed",
    refusal: false,
    incomplete: false,
    validation: {
      jsonParsePassed: true,
      schemaPassed: true,
      validatorPassed: true,
      mechanicalCatalogPassed: true,
      deterministicIssues,
      diagnosticTree: {
        stages,
        boundaryIssues: [],
        deterministicIssues,
      },
    },
  });
}

export function assertDiagnosticClassificationConsistencyForTest(
  laneId: "N1" | "N5",
  classification: LaneClassification,
  stages: readonly SafeDiagnosticStage[]
) {
  assertDiagnosticClassificationConsistency(laneId, classification, {
    stages,
    boundaryIssues: [],
  });
}

function classifyHttpFailure(
  status: number,
  payload: Record<string, unknown>,
  errorCode?: string
): LaneClassification {
  if (status === 401 || status === 403) return "AUTHORIZATION_FAILED";
  if (status === 429) return "RATE_LIMIT_OR_QUOTA_BLOCKED";
  const error = isRecord(payload.error) ? payload.error : {};
  const modelAccessText = [
    errorCode,
    safeString(error.type),
    safeString(error.message),
  ]
    .filter(Boolean)
    .join(" ");
  if (
    /model_not_found|model.*(?:access|permission|available|exist)|unsupported_model/i.test(
      modelAccessText
    )
  ) {
    return "FAIL_MODEL_ACCESS";
  }
  return "FAIL_REQUEST_CONTRACT";
}

function classifyRun(
  lanes: LaneEvidence[],
  network: NetworkSnapshot,
  plannedRequestCount: number
): SafeSmokeReport["acceptance"] {
  if (
    network.openAiResponsesRequests > MAX_LIVE_REQUESTS ||
    network.otherOpenAiEndpointRequests > 0 ||
    network.otherExternalRequests > 0 ||
    network.localhostRequests > 0
  ) {
    return "FAIL";
  }
  if (
    lanes.some((lane) =>
      [
        "AUTHORIZATION_FAILED",
        "RATE_LIMIT_OR_QUOTA_BLOCKED",
        "NETWORK_BLOCKED",
        "FAIL_MODEL_ACCESS",
        "SKIPPED_MODEL_UNAVAILABLE",
        "SKIPPED_RUN_HALTED",
      ].includes(lane.classification)
    )
  ) {
    return "BLOCKED";
  }
  if (
    network.openAiResponsesRequests === plannedRequestCount &&
    lanes.length === plannedRequestCount &&
    lanes.every((lane) => lane.classification === "PASS_LIVE") &&
    network.storeFalseRequests === plannedRequestCount &&
    network.streamFalseRequests === plannedRequestCount
  ) {
    return "PASS";
  }
  if (
    lanes.some((lane) =>
      [
        "RUNNER_ACCEPTANCE_INCOMPLETE",
        "ACCESS_PASS_SCHEMA_FAIL",
        "ACCESS_PASS_REFUSAL",
        "INCOMPLETE_OUTPUT_LIMIT",
        "REVIEW_PROVIDER_MODEL_ID",
      ].includes(lane.classification)
    )
  ) {
    return "PARTIAL";
  }
  return "FAIL";
}

function buildN1Fixture(): JobIntelligenceInput {
  const rawText = [
    "SYNTHETIC_TEST_DATA",
    "NEDA Smoke Labs is hiring a Mid Backend Developer.",
    "The role builds TypeScript and Node.js REST APIs backed by PostgreSQL.",
    "The developer will prevent duplicate order events by adding and testing an idempotency boundary for retrying clients.",
    "Responsibilities include API validation, persistence consistency, automated tests, and clear technical documentation.",
  ].join("\n\n");
  const evidenceCatalog = buildEvidenceCatalog(rawText);
  return {
    jobPosting: {
      rawText,
      sourceType: "pasted_text",
      evidenceCatalog: toModelEvidenceCatalog(evidenceCatalog),
    },
    accountCompanyContext: {
      name: "NEDA Smoke Labs",
      sector: "Fictional software",
      productType: "Fictional order-processing platform",
      targetUsers: ["Synthetic merchant engineering teams"],
      publicDescription:
        "SYNTHETIC_TEST_DATA fictional company used only for a controlled model smoke.",
    },
    analysisContext: {
      accountCompanyMayDifferFromPostingCompany: true,
      mode: "shadow",
    },
  };
}

function buildN3Fixture(): EvaluationPlanInput {
  return buildEvaluationPlanInput({
    approvedJobAnalysisId: "SYNTHETIC_TEST_DATA_N3_JOB",
    jobTitle: "Mid Backend Developer",
    roleFamily: "Backend API",
    specialization: "Order processing reliability",
    seniority: "Mid",
    sector: "Fictional software SaaS",
    sectorCatalogId: null,
    productType: "Fictional order-processing platform",
    targetUsers: ["Synthetic merchant engineering teams"],
    realJobProblem:
      "SYNTHETIC_TEST_DATA: a retrying client can create duplicate order events because an idempotency boundary is missing.",
    responsibilities: [
      "Design and maintain TypeScript and Node.js REST APIs.",
      "Protect PostgreSQL persistence against duplicate order events.",
      "Add deterministic validation and automated tests.",
    ],
    coreSkills: ["TypeScript", "Node.js", "PostgreSQL", "REST API"],
    supportingSkills: ["Automated testing", "Technical communication"],
    preferredSkills: [],
    evaluationIntent: "balanced_evidence",
    model: getNedaOpenAiLanePolicy("EVALUATION_PLAN").model,
  });
}

function syntheticApprovedPlan(): ApprovedEvaluationPlan {
  return {
    schemaVersion: "approved-evaluation-plan-v1",
    catalogVersion: "evaluation-framework-v1",
    approvedJobAnalysisId: "SYNTHETIC_TEST_DATA_APPROVED_JOB",
    evaluationIntent: "balanced_evidence",
    measurementAreaIds: [
      "code_reading_debugging",
      "api_service_behavior",
      "data_modeling_persistence",
      "validation_quality",
    ],
    customMeasurementAreas: [],
    priorityIds: [
      "correctness_quality",
      "validation_testing",
      "product_business_logic",
    ],
    approachId: "debugging_root_cause",
    customApproach: null,
    durationMinutes: 45,
    depth: "balanced",
    companyNotes: "SYNTHETIC_TEST_DATA",
    approvedBy: "SYNTHETIC_TEST_DATA",
    approvedAt: "2026-01-01T00:00:00.000Z",
    sourceAiPlanRunId: "SYNTHETIC_TEST_DATA_PLAN_RUN",
    planInputHash: "a".repeat(64),
  };
}

function buildN4Fixture(): AiScenarioInputSnapshot {
  const approvedPlan = syntheticApprovedPlan();
  return {
    contextVersion: "SYNTHETIC_TEST_DATA_N4_CONTEXT_V1",
    jobAnalysisId: "SYNTHETIC_TEST_DATA_N4_JOB",
    companyName: "NEDA Smoke Labs",
    sector: "Fictional software",
    sectorCatalogId: null,
    sectorSource: "synthetic_fixture",
    productType: "Fictional order-processing platform",
    targetUsers: "Synthetic merchant engineering teams",
    companyDescription:
      "SYNTHETIC_TEST_DATA company operating only inside this smoke fixture.",
    realBusinessProblems:
      "A retrying client can create duplicate order events because an idempotency boundary is missing.",
    jobTitle: "Mid Backend Developer",
    roleFamily: "Backend API",
    seniority: "Mid",
    jobDescription:
      "Build TypeScript and Node.js REST APIs backed by PostgreSQL.",
    firstMonthResponsibilities:
      "Trace duplicate order events and implement an idempotency boundary.",
    successfulCandidateDescription:
      "Uses request, persistence, and test evidence to justify a safe design.",
    techStack: ["TypeScript", "Node.js", "PostgreSQL", "REST API"],
    mustHaveSkills: [
      "API validation",
      "Relational persistence",
      "Automated testing",
    ],
    niceToHaveSkills: [],
    selectedSkillAtlasAreas: [
      "Backend API",
      "Persistence",
      "Validation",
    ],
    evaluationPriorities: [
      "Correctness",
      "Validation",
      "Product business logic",
    ],
    evaluationPreference: "Debugging and root-cause analysis",
    candidateDuration: "45 minutes",
    scenarioPreference: "Backend idempotency root-cause scenario",
    deterministicSummary: {
      companyContextSummary:
        "SYNTHETIC_TEST_DATA fictional order-processing platform.",
      scenarioBriefText:
        "Diagnose duplicate order events caused by a missing idempotency boundary.",
      recommendedScenarioType: "backend_idempotency_root_cause",
      measuredSkillAreas: [
        "API service behavior",
        "Data modeling and persistence",
        "Validation quality",
      ],
      testedSkills: ["TypeScript", "Node.js", "PostgreSQL", "REST API"],
      supportingSkills: ["Automated testing", "Technical communication"],
    },
    constraints: {
      roleFamily: "Backend API",
      seniority: "Mid",
      sector: "Fictional software",
      productType: "Fictional order-processing platform",
    },
    approvedEvaluationPlan: approvedPlan,
    approvedEvaluationPlanHash: "b".repeat(64),
    evaluationApproach:
      buildEvaluationApproachSnapshotFromApprovedPlan(approvedPlan),
    approvedEvaluationPlanLabels: {
      measurementAreas: [
        "Code reading and debugging",
        "API service behavior",
        "Data modeling and persistence",
        "Validation quality",
      ],
      priorities: [
        "Correctness and quality",
        "Validation and testing",
        "Product and business logic",
      ],
      approach: "Debugging / root cause",
    },
  };
}

function buildN5Fixture(): ScenarioDataPackBuildInput {
  const approvedPlan = syntheticApprovedPlan();
  return {
    jobAnalysisId: "SYNTHETIC_TEST_DATA_N5_JOB",
    selectedScenarioId: "SYNTHETIC_TEST_DATA_N5_SCENARIO",
    selectedScenarioTitle: "Duplicate order event idempotency investigation",
    scenarioDifficulty: "balanced",
    assessmentDurationMinutes: 45,
    requiredQuestionCount: 4,
    generationKey: "SYNTHETIC_TEST_DATA_N5_GENERATION",
    roleFamily: "Backend API",
    scenarioType: "backend_idempotency_root_cause",
    jobTitle: "Mid Backend Developer",
    companyContext:
      "SYNTHETIC_TEST_DATA: NEDA Smoke Labs operates a fictional order-processing platform.",
    problemContext:
      "A retrying client can create duplicate order events because an idempotency boundary is missing.",
    candidateTask:
      "Investigate request, persistence, and event evidence; identify the missing idempotency boundary; propose a safe TypeScript and PostgreSQL implementation and validation plan.",
    reportedProblems: [
      "The same synthetic order request can produce two order-created events.",
      "The API has no durable idempotency key boundary across retries.",
    ],
    seniority: "Mid",
    measuredSkillAreas: [
      "API service behavior",
      "Data modeling and persistence",
      "Code reading and debugging",
      "Validation quality",
    ],
    testedSkills: ["TypeScript", "Node.js", "PostgreSQL", "REST API"],
    supportingSkills: ["Automated testing", "Technical communication"],
    evaluationApproach:
      buildEvaluationApproachSnapshotFromApprovedPlan(approvedPlan),
    selectedScenarioApprovedEvaluationPlanHash: "c".repeat(64),
    approvedEvaluationPlanHash: "c".repeat(64),
    approvedJobContextHash: "d".repeat(64),
  };
}

function assertSyntheticFixture(value: unknown) {
  const serialized = JSON.stringify(value);
  if (!serialized.includes("SYNTHETIC_TEST_DATA")) {
    throw new Error("Fixture is missing the SYNTHETIC_TEST_DATA label.");
  }
  if (
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(serialized) ||
    /(?:\+\d{8,}\b|\b0\d{10}\b)/.test(serialized)
  ) {
    throw new Error("Fixture safety check found email or phone-like content.");
  }
}

function failedValidation(safeFailureCode: string): ValidationEvidence {
  return {
    jsonParsePassed: true,
    schemaPassed: false,
    validatorPassed: false,
    mechanicalCatalogPassed: false,
    safeFailureCode,
  };
}

function extractUsage(value: unknown): LaneEvidence["usage"] {
  if (!isRecord(value)) return undefined;
  const inputDetails = isRecord(value.input_tokens_details)
    ? value.input_tokens_details
    : {};
  const outputDetails = isRecord(value.output_tokens_details)
    ? value.output_tokens_details
    : {};
  return {
    inputTokens: safeNumber(value.input_tokens),
    cachedInputTokens: safeNumber(inputDetails.cached_tokens),
    outputTokens: safeNumber(value.output_tokens),
    reasoningTokens: safeNumber(outputDetails.reasoning_tokens),
    totalTokens: safeNumber(value.total_tokens),
  };
}

function extractResponseText(payload: Record<string, unknown>) {
  if (typeof payload.output_text === "string") return payload.output_text;
  const output = Array.isArray(payload.output) ? payload.output : [];
  for (const item of output) {
    if (!isRecord(item)) continue;
    const content = Array.isArray(item.content) ? item.content : [];
    for (const contentItem of content) {
      if (!isRecord(contentItem)) continue;
      if (typeof contentItem.text === "string") return contentItem.text;
      if (typeof contentItem.output_text === "string") {
        return contentItem.output_text;
      }
    }
  }
  return undefined;
}

function extractRefusal(payload: Record<string, unknown>) {
  const output = Array.isArray(payload.output) ? payload.output : [];
  for (const item of output) {
    if (!isRecord(item)) continue;
    const content = Array.isArray(item.content) ? item.content : [];
    for (const contentItem of content) {
      if (!isRecord(contentItem)) continue;
      if (typeof contentItem.refusal === "string") return contentItem.refusal;
      if (
        contentItem.type === "refusal" &&
        typeof contentItem.text === "string"
      ) {
        return contentItem.text;
      }
    }
  }
  return undefined;
}

function extractIncompleteReason(payload: Record<string, unknown>) {
  if (payload.status !== "incomplete") return undefined;
  const details = isRecord(payload.incomplete_details)
    ? payload.incomplete_details
    : {};
  return safeString(details.reason) ?? "incomplete";
}

function extractSafeProviderErrorCode(payload: Record<string, unknown>) {
  const error = isRecord(payload.error) ? payload.error : {};
  return (
    safeString(error.code) ??
    safeString(error.type) ??
    safeString(error.param)
  );
}

function safeErrorCode(error: unknown, fallback: string) {
  if (error instanceof LiveSmokeGuardError) return error.code;
  if (isRecord(error)) {
    return (
      safeString(error.code) ??
      safeString(error.name) ??
      fallback
    ).slice(0, 120);
  }
  return fallback;
}

function stripJsonMarkdownFence(value: string) {
  const trimmed = value.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function parseSelectedLane(argv: readonly string[]): SmokeLaneId | undefined {
  const indexes = argv.flatMap((value, index) =>
    value === "--lane" ? [index] : []
  );
  if (indexes.length === 0) return undefined;
  if (indexes.length !== 1) throw new Error("DUPLICATE_LANE_ARGUMENT");
  const value = argv[indexes[0] + 1];
  if (!isSmokeLaneId(value)) throw new Error("INVALID_LANE_ARGUMENT");
  return value;
}

function parseDiagnosticDir(argv: readonly string[]) {
  const indexes = argv.flatMap((value, index) =>
    value === "--diagnostic-dir" ? [index] : []
  );
  if (indexes.length === 0) return undefined;
  if (indexes.length !== 1) {
    throw new Error("DUPLICATE_DIAGNOSTIC_DIR_ARGUMENT");
  }
  const value = argv[indexes[0] + 1];
  if (!value || value.startsWith("--")) {
    throw new Error("MISSING_DIAGNOSTIC_DIR_ARGUMENT");
  }
  return value;
}

function isSmokeLaneId(value: unknown): value is SmokeLaneId {
  return value === "N1" || value === "N3" || value === "N4" || value === "N5";
}

function hashValue(value: unknown) {
  return hashText(JSON.stringify(value));
}

function hashText(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function safeString(value: unknown) {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 160)
    : undefined;
}

function safeNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function assertReportDoesNotContainSecret(
  report: SafeSmokeReport,
  secret: string
) {
  const serialized = JSON.stringify(report);
  if (secret && serialized.includes(secret)) {
    throw new Error("SECRET_REDACTION_FAILURE");
  }
  if (
    /"authorization"\s*:|"apiKey"\s*:|Bearer\s+[A-Za-z0-9._-]+|sk-[A-Za-z0-9_-]{8,}/i.test(
      serialized
    )
  ) {
    throw new Error("SECRET_SHAPE_REDACTION_FAILURE");
  }
}

function printReport(report: SafeSmokeReport) {
  console.log("NEDA_OPENAI_MODEL_SMOKE");
  console.log(`MODE: ${report.mode}`);
  for (const lane of report.plannedLanes) {
    console.log(
      `${lane.id} | ${lane.model} | ${lane.reasoningEffort}`
    );
  }
  console.log(
    `OpenAI request: ${report.network.openAiResponsesRequests}`
  );
  console.log(
    `Other network request: ${
      report.network.otherOpenAiEndpointRequests +
      report.network.otherExternalRequests +
      report.network.localhostRequests
    }`
  );
  console.log(`SAFE_REPORT_JSON=${JSON.stringify(report)}`);
}

async function main() {
  const report = await runSmoke();
  printReport(report);
  if (report.mode === "LIVE" && report.acceptance !== "PASS") {
    process.exitCode = report.acceptance === "FAIL" ? 2 : 3;
  }
  if (report.mode === "BLOCKED") {
    process.exitCode = 3;
  }
}

const isMain =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  main().catch((error) => {
    console.error(
      `NEDA_OPENAI_MODEL_SMOKE_FATAL=${safeErrorCode(error, "UNEXPECTED_FATAL")}`
    );
    process.exitCode = 2;
  });
}
