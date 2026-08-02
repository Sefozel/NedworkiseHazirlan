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
      expectedDeliverables: [
        "SQL",
        "metric formula",
        "API response consistency check",
      ],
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
        candidateVisible: false,
        sourceRefIds: [],
      },
    ],
    artifacts: [
      {
        id: "fuel_table",
        type: "data_table",
        assessmentRole: "current_state_evidence",
        subtype: "fuel_consumption_table",
        title: "Yakıt tüketim tablosu",
        candidateDescription: "Araç/yakıt/km verisi.",
        mimeType: "text/csv",
        fileName: "fuel.csv",
        content: artifactContent({
          tableName: "fuel_usage",
          columns: [
            {
              id: "vehicle_id",
              label: "Vehicle ID",
              description: "Synthetic vehicle identifier",
            },
            {
              id: "km_total",
              label: "Distance (km)",
              description: "Raw measured distance for the period",
            },
            {
              id: "fuel_liters",
              label: "Fuel (liters)",
              description: "Raw measured fuel consumed for the period",
            },
          ],
          rows: [
            {
              cells: [
                { columnId: "vehicle_id", cellValue: "VH-001" },
                { columnId: "km_total", cellValue: 100 },
                { columnId: "fuel_liters", cellValue: 20 },
              ],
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
        rubricCriteria: [
          {
            id: "criterion_sql_evidence",
            capabilityId: "data_modeling",
            evidenceRefs: [
              { artifactId: "fuel_table", fieldId: "fuel_liters" },
              { artifactId: "fuel_table", fieldId: "km_total" },
            ],
            strongSignal:
              "Aday metric hesabını fuel_liters ve km_total alanlarındaki candidate-visible değerlere bağlar.",
            weakSignal:
              "Aday genel bir SQL yaklaşımı verir fakat tablo alanlarından kanıt göstermez.",
            disqualifyingError:
              "Aday candidate-visible tabloda bulunmayan değerlerle kesin metric sonucu uydurur.",
          },
        ],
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
        requiredEvidenceRefs: [
          { artifactId: "fuel_table", fieldId: "fuel_liters" },
          { artifactId: "fuel_table", fieldId: "km_total" },
        ],
        requiredRuleIds: ["fuel_threshold"],
        candidateVisible: false,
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

function assertAiEvalBlueprintMetadataOnly(result: Awaited<ReturnType<typeof generateScenarioDataPack>>) {
  assert.equal(result.generationMetadata.assessmentBlueprintMode, "metadata_only");
  assert.equal(result.generationMetadata.assessmentBlueprintIncludedInOpenAiRequest, false);
  assert.equal(result.generationMetadata.assessmentBlueprintInfluencesMaterialSelection, false);
  assert.equal(result.generationMetadata.explicitAiEvaluation, true);
  assert.equal(
    result.generationMetadata.materialRequirementsMode,
    "explicit_ai_evaluation_warnings_only"
  );
  assert.doesNotMatch(
    JSON.stringify(result.publicPack),
    /assessmentBlueprint|assessmentMetadata|rubricUseOnly|influencesWorkPackGeneration/i
  );
}

async function main() {
  // Semantic/domain quality notes are no longer blocking, even if an env still
  // asks for the old strict mode. Structural renderability and candidate-safety
  // remain blocking elsewhere.
  const strictResult = await generateScenarioDataPack({
    input,
    cacheEnabled: false,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      AI_SCENARIO_API_KEY: "test-key",
      AI_SCENARIO_MODEL: "unit-work-pack-model",
      WORK_PACK_VALIDATION_MODE: "strict",
    },
    requestWorkPack: async () => ({
      ok: true,
      output: buildContaminatedOutput(),
      rawOutput: buildContaminatedOutput(),
    }),
  });

  assert.equal(strictResult.generationMetadata.source, "AI_GENERATED");
  assert.equal(
    strictResult.validation.ok,
    true,
    strictResult.validation.errors.join("; ")
  );
  assert.ok(
    strictResult.validation.warnings.length > 0,
    "legacy semantic quality notes should remain visible as warnings"
  );
  assertAiEvalBlueprintMetadataOnly(strictResult);

  const firstSection = strictResult.publicPack.answerSections[0];
  assert.equal(
    firstSection.responseMode,
    "sql_and_findings",
    "AssessmentBlueprint must not override AI-generated responseMode in work-pack generation."
  );
  assert.ok(
    firstSection.expectedResponseParts.includes("SQL/pseudo-SQL"),
    "AssessmentBlueprint must not replace AI-generated expected response parts."
  );
  assert.match(
    strictResult.validation.warnings.join("; "),
    /AI Evaluation|data model|SQL|API|unsupported artifact type/i,
    "Explicit AI Evaluation guard should surface quality/material concerns as warnings."
  );

  // Default mode has the same behavior: AI-generated work pack is accepted
  // unless structural/candidate-safety validation fails.
  const defaultResult = await generateScenarioDataPack({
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
  assert.equal(defaultResult.generationMetadata.source, "AI_GENERATED");
  assert.equal(
    defaultResult.validation.ok,
    true,
    defaultResult.validation.errors.join("; ")
  );
  assert.ok(
    defaultResult.validation.warnings.length > 0,
    "default mode should still surface legacy quality notes as warnings"
  );
  assertAiEvalBlueprintMetadataOnly(defaultResult);

  console.log("ai-evaluation-workpack-alignment tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
