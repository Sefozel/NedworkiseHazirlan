import {
  JOB_INTELLIGENCE_PROMPT_VERSION,
  JOB_INTELLIGENCE_SCHEMA_VERSION,
  JOB_INTELLIGENCE_VALIDATION_VERSION,
} from "@/lib/job-intelligence/types";
import {
  AI_EVALUATION_PLAN_SCHEMA_VERSION,
  APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_PLAN_PROMPT_VERSION,
} from "@/lib/evaluation-framework/types";
import {
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_WORK_PACK_VALIDATOR_VERSION,
} from "@/lib/scenario-work-pack-ai";
import {
  SCENARIO_WORK_PACK_CONTEXT_VERSION,
  SCENARIO_WORK_PACK_PROMPT_VERSION,
  SCENARIO_WORK_PACK_VERSION,
} from "@/lib/scenario-work-pack";

export type AiPromptRegistryItem = {
  scope: string;
  label: string;
  description: string;
  model: string;
  defaultModel: string;
  promptVersion: string;
  schemaVersion: string;
  contextVersion?: string;
  cacheScope: string;
  sourceFile: string;
  promptPreview: string;
  schemaPreview: string;
  warnings: string[];
};

export function getAiPromptRegistry(): AiPromptRegistryItem[] {
  return [
    {
      scope: "job_intelligence",
      label: "Job Intelligence",
      description:
        "İlan metnini AI-first job analysis draft ve kanıtlı rol/skill çıkarımı olarak okur.",
      model: readModel("JOB_INTELLIGENCE_MODEL", "gpt-5.4-mini"),
      defaultModel: "gpt-5.4-mini",
      promptVersion: JOB_INTELLIGENCE_PROMPT_VERSION,
      schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
      contextVersion: JOB_INTELLIGENCE_VALIDATION_VERSION,
      cacheScope: "job_intelligence",
      sourceFile: "lib/job-intelligence/*",
      promptPreview:
        "Server-side builder ilan metni, firma bağlamı ve evidence catalog kurallarını kullanır. API key ve raw secret değerleri registry'ye alınmaz.",
      schemaPreview:
        "AiJobAnalysisDraft / JobIntelligenceSnapshotOutput; source quotes, role frame, skill evidence ve validation warnings içerir.",
      warnings: [],
    },
    {
      scope: "evaluation_plan",
      label: "Evaluation Plan",
      description:
        "ApprovedJobAnalysis üzerinden role-aware ölçüm planı ve değerlendirme alanlarını üretir.",
      model: readModel("EVALUATION_PLAN_MODEL", "gpt-5.4-mini"),
      defaultModel: "gpt-5.4-mini",
      promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
      schemaVersion: AI_EVALUATION_PLAN_SCHEMA_VERSION,
      contextVersion: APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
      cacheScope: "evaluation_plan",
      sourceFile: "lib/evaluation-framework/*",
      promptPreview:
        "Plan generator; approved job analysis, role capabilities ve measurement guardrail'larını server-side prompt builder'dan alır.",
      schemaPreview:
        "ApprovedEvaluationPlan + AI plan draft; role capability, metric contracts, question domains ve readiness state içerir.",
      warnings: [],
    },
    {
      scope: "scenario_generation",
      label: "Scenario Generation",
      description:
        "Firma onaylı analiz ve plan üzerinden scenario suggestions üretir.",
      model: readModel("AI_SCENARIO_MODEL", "gpt-4.1"),
      defaultModel: "gpt-4.1",
      promptVersion: readEnv("AI_SCENARIO_PROMPT_VERSION", "ai-scenario-generation-v1"),
      schemaVersion: readEnv("AI_SCENARIO_SCHEMA_VERSION", "1"),
      contextVersion: SCENARIO_WORK_PACK_CONTEXT_VERSION,
      cacheScope: "scenario_generation",
      sourceFile: "lib/ai-scenario-generation/*",
      promptPreview:
        "Scenario generator; company/job context, approved evaluation plan ve scenario taxonomy inputlarını kullanır.",
      schemaPreview:
        "ScenarioSuggestion normalized JSON; candidate task, measured skills, support signals ve AI metadata alanları.",
      warnings: [],
    },
    {
      scope: "scenario_work_pack",
      label: "Scenario Work Pack",
      description:
        "Seçili senaryo için candidate-visible artifacts ve admin-only evaluator pack üretir.",
      model: readModel("SCENARIO_CASE_MODEL", readModel("AI_SCENARIO_MODEL", "gpt-4.1")),
      defaultModel: "gpt-4.1",
      promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
      schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
      contextVersion: `${SCENARIO_WORK_PACK_VERSION} / ${SCENARIO_WORK_PACK_PROMPT_VERSION}`,
      cacheScope: "scenario_work_pack",
      sourceFile: "lib/scenario-work-pack-ai.ts",
      promptPreview:
        "AI work pack builder; selected scenario, role capability profile, artifact plan ve validator repair feedback'i kullanır.",
      schemaPreview:
        `Artifact generator ${AI_ARTIFACT_GENERATOR_VERSION}; validator ${AI_WORK_PACK_VALIDATOR_VERSION}; candidate pack ve evaluator pack ayrıdır.`,
      warnings: [],
    },
    {
      scope: "candidate_evaluation",
      label: "Candidate Evaluation",
      description:
        "Aday cevaplarını teknik senaryo, ownership, İngilizce ve kanıt katmanlarıyla değerlendirir.",
      model: readModel("NEDA_HUMAN_REPORT_AI_MODEL", "gpt-4.1-mini"),
      defaultModel: "gpt-4.1-mini",
      promptVersion: "NEDA_HUMAN_REPORT_AI_PROMPT_VERSION",
      schemaVersion: "NEDA_HUMAN_REPORT_AI_SCHEMA_VERSION",
      cacheScope: "neda_human_report",
      sourceFile: "lib/neda-human-report/ai-narrative/*",
      promptPreview:
        "Human report narrative generator; evaluation JSON, rubric debug ve candidate evidence snapshot'larını kullanır.",
      schemaPreview:
        "NedaHumanReportAiCache output JSON; secret env değerleri ve API keyler gösterilmez.",
      warnings: [],
    },
  ];
}

function readModel(envName: string, fallback: string) {
  return readEnv(envName, fallback);
}

function readEnv(envName: string, fallback: string) {
  const value = process.env[envName]?.trim();
  return value && !isSecretLike(value) ? value : fallback;
}

function isSecretLike(value: string) {
  return /^sk-|api[_-]?key|secret|token/i.test(value);
}
