import assert from "node:assert/strict";
import { generateScenarioDataPack, type AiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput, ScenarioWorkPackV1 } from "../lib/scenario-work-pack";
import { artifactContent } from "./scenario-work-pack-ai-fixtures";

const input: ScenarioDataPackBuildInput = {
  jobAnalysisId: "job_ai_eval_alignment",
  selectedScenarioId: "scenario_ai_chatbot_tester",
  generationKey: "job_ai_eval_alignment:selected",
  roleFamily: "AI Evaluation",
  scenarioType: "Chatbot conversation issue classification",
  jobTitle: "AI Chatbot Tester",
  companyContext: "AI-assisted customer communication product",
  problemContext:
    "Adaydan chatbot yanıt kalitesi, güvenlik/bias riski ve yapılandırılmış feedback üretmesi bekleniyor.",
  candidateTask:
    "Konuşma akışında hata türünü kanıta göre sınıflandırın ve önerilen düzeltmeyi yazın.",
  reportedProblems: [
    "AI yanıtlarında kesin ve kanıtsız ifadeler görülebiliyor.",
    "Adayın turn referansı ve structured feedback vermesi gerekiyor.",
  ],
  seniority: "Mid",
  measuredSkillAreas: [
    "LLM output evaluation",
    "Failure mode reasoning",
    "Evidence-based feedback",
    "Safety and bias awareness",
  ],
  testedSkills: [
    "Chatbot response review",
    "Conversation annotation",
    "Risk/impact explanation",
    "Recommended fix writing",
  ],
  supportingSkills: ["Technical communication"],
  approvedEvaluationPlanHash: "plan_ai_eval_hash",
  approvedJobContextHash: "job_ai_eval_hash",
};

function buildContaminatedOutput(): AiWorkPackOutput {
  return {
    packageTitle: "Veri modeli ve tüketim metriği analizi",
    scenarioFormat: "sql_data_model",
    durationMinutes: 30,
    syntheticDataNotice: "Synthetic data.",
    candidateBrief: {
      problem: "Backend report API ve DB kayıtları arasında fark var.",
      task: "SQL/pseudo-SQL ile tüketim metriğini kurun.",
      expectedDeliverables: ["SQL", "metric formula", "API validation"],
    },
    businessRules: [
      {
        id: "fuel_threshold",
        description: "17 L/100 km üzeri kayıtlar incelenir.",
        sourceType: "ai_proposed",
        value: 17,
        unit: "L/100 km",
        scope: "fleet",
        rationale: "Metric consistency",
        candidateVisible: true,
      },
    ],
    artifacts: [
      {
        id: "fuel_table",
        type: "data_table",
        subtype: "fuel_consumption_table",
        title: "Yakıt tüketim tablosu",
        candidateDescription: "Araç/yakıt/km verisi.",
        mimeType: "text/csv",
        fileName: "fuel.csv",
        content: artifactContent({
          tableName: "fuel_usage",
          columns: [
            {
              name: "vehicle_id",
              type: "string",
              nullable: false,
              description: "Vehicle id",
            },
          ],
          rows: [
            {
              id: "row_1",
              asset_id: "VH-001",
              entity_id: "VH-001",
              label: "vehicle",
              month: "2026-06",
              category: "fuel",
              status: null,
              notes: "review",
              km_total: 100,
              distance_km: 100,
              fuel_liters: 20,
              liters: 20,
              liters_per_100_km: 20,
              value: 20,
            },
          ],
          language: null,
          code: "",
          notes: [],
          method: null,
          path: null,
          query: [],
          requestSchema: null,
          successResponseSchema: null,
          errorResponseSchema: null,
          tables: [],
          relationships: [],
          component: null,
          states: [],
          fields: [],
          requirements: [],
          testCases: [],
          documentSections: [],
          configurationEntries: [],
          logLines: [],
          architectureComponents: [],
          timelineEvents: [],
          aiMlExamples: [],
        }),
        referencedEntityIds: ["vehicle"],
        referencedFieldIds: ["fuel_liters", "km_total"],
        referencedMetricIds: ["liters_per_100_km"],
        referencedRuleIds: ["fuel_threshold"],
      },
    ],
    questions: [
      {
        id: "q_sql",
        title: "Veri modeli ve tüketim metriğini kur",
        phase: "diagnosis",
        prompt: "SQL/pseudo-SQL ile DB kayıtlarını inceleyin.",
        responseMode: "sql_and_findings",
        requiredParts: ["SQL/pseudo-SQL", "metric formula", "gerekçe"],
        required: true,
        estimatedMinutes: 12,
        referencedArtifactIds: ["fuel_table"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["data_modeling"],
      },
    ],
    ownershipPrompts: [
      {
        id: "own_sql",
        title: "SQL kanıtı",
        prompt: "DB kaydını kanıt gösterin.",
        evidenceHint: "SQL row id",
        relevantArtifactIds: ["fuel_table"],
      },
    ],
    expectedFindings: [
      {
        id: "finding_fuel",
        description: "Fuel metric threshold exceeded.",
        derivationMode: "calculate",
        requiredArtifactIds: ["fuel_table"],
        requiredFields: ["fuel_liters", "km_total"],
        requiredRules: ["fuel_threshold"],
        candidateVisible: true,
      },
    ],
    hiddenEvaluator: {
      strongSignals: ["SQL uses DB fields", "API validation"],
      weakSignals: ["No production readiness"],
      disqualifyingErrors: ["No metric formula"],
    },
    allowedAssumptions: ["DB rows are synthetic"],
    forbiddenConcepts: [],
  };
}

function assertNoForbiddenAiEvalLeak(pack: ScenarioWorkPackV1) {
  const serialized = JSON.stringify(pack);
  assert.doesNotMatch(
    serialized,
    /\bsql\b|pseudo-?sql|api contract|api sözleşmesi|database schema|backend service|system architecture|production readiness|fuel_liters|km_total|liters_per_100_km|vehicle_id|yakıt|yakit|araç|arac|kilometre/i
  );
  for (const section of pack.answerSections) {
    assert.ok(
      [
        "issue_evidence_recommendation",
        "conversation_annotation",
        "response_quality_review",
        "safety_bias_review",
        "prompt_rewrite_with_rationale",
        "rubric_review",
        "structured_text",
      ].includes(section.responseMode),
      `unexpected response mode ${section.responseMode}`
    );
    for (const part of [
      "evidence_quote_or_turn_reference",
      "rationale",
      "recommended_fix",
    ]) {
      assert.ok(
        section.expectedResponseParts.includes(part),
        `${section.id} missing ${part}`
      );
    }
  }
  assert.ok(
    pack.artifacts.some((artifact) => artifact.type === "ai_ml"),
    "missing ai_ml material"
  );
  assert.ok(
    pack.artifacts.some((artifact) => artifact.type === "document"),
    "missing document/rubric material"
  );
}

async function main() {
  const result = await generateScenarioDataPack({
    input,
    cacheEnabled: false,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      AI_SCENARIO_API_KEY: "test-key",
      AI_SCENARIO_MODEL: "unit-work-pack-model",
    },
    requestWorkPack: async () => ({
      ok: true,
      output: buildContaminatedOutput(),
      rawOutput: buildContaminatedOutput(),
    }),
  });

  assert.equal(result.generationMetadata.source, "DETERMINISTIC_FALLBACK");
  assert.match(
    result.generationMetadata.fallbackReason ?? "",
    /AI Evaluation|forbidden|sql|data/i
  );
  assert.equal(result.validation.ok, true, result.validation.errors.join("; "));
  assertNoForbiddenAiEvalLeak(result.publicPack);
  assert.doesNotMatch(JSON.stringify(result.evaluatorPack), /\bsql\b|api contract|db kayıt|fuel/i);

  const firstSection = result.publicPack.answerSections[0];
  assert.equal(firstSection.responseMode, "conversation_annotation");
  assert.ok(
    firstSection.expectedResponseParts.includes("issue_category"),
    "AI Evaluation answer fields should include issue category"
  );
  assert.match(JSON.stringify(result.publicPack), /Turn|turn|chatbot|Yanıt|konuşma/i);

  console.log("ai-evaluation-workpack-alignment tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
