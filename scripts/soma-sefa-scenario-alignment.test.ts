import assert from "node:assert/strict";
import { generateScenarioDataPack } from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

async function main() {
  const input = buildAiWorkPackTestInput({
    jobAnalysisId: "job_soma_sefa_alignment",
    selectedScenarioId: "scenario_soma_sefa_alignment",
    generationKey: "job_soma_sefa_alignment:selected",
    roleFamily: "Full Stack Development",
    scenarioType: "internal_tool_implementation",
    jobTitle: "Junior Full-Stack Developer",
    companyContext:
      "Soma Sefa Taşımacılık iç operasyon ekibi araç yakıt ve kilometre takibi için panel kullanacak.",
    problemContext:
      "Operasyon ekibi aylık araç bazlı yakıt tüketimini, km bilgisini ve hatalı kayıtları tek panelden izlemek istiyor.",
    candidateTask:
      "Adaydan veri modeli, REST API, panel davranışı, validasyon ve temel test yaklaşımını tasarlaması beklenir.",
    measuredSkillAreas: [
      "Full-stack feature implementation",
      "REST API design",
      "Relational data modeling",
      "React panel behavior",
      "Validation and testing",
      "GitHub profile",
      "R",
      "Excel/CSV",
      "Harita/rota takibi",
      "AI_GENERATED fallback schemaVersion validator prompt model",
    ],
    testedSkills: [
      "React",
      "Node.js",
      "REST API",
      "SQL",
      "Validation",
      "Testing",
      "GitHub profile",
      "R",
      "Excel/CSV",
      "Harita/rota takibi",
    ],
    supportingSkills: [
      "Performance awareness",
      "Technical communication",
      "Excel/CSV",
      "R",
    ],
  });
  const output = buildValidAiWorkPackOutput({
    questions: [
      {
        id: "q_api_design",
        title: "Aylık araç tüketim özetini tasarlama",
        phase: "analysis",
        prompt:
          "Özet endpoint için request/response ve validasyon yaklaşımını tasarla.",
        responseMode: "api_design",
        requiredParts: ["endpoint contract", "validation", "error handling"],
        required: true,
        estimatedMinutes: 10,
        referencedArtifactIds: ["art_api_contract", "art_db_schema"],
        referencedEvidenceIds: ["rule_review_threshold"],
        measuredCapabilityIds: ["rest_api_design", "error_handling"],
      },
      {
        id: "q_ui_flow",
        title: "Filtrelenebilir tablo davranışı",
        phase: "implementation",
        prompt:
          "React panelinde loading, empty, review ve error state'leri için kararlarını açıkla.",
        responseMode: "ui_decision",
        requiredParts: ["state handling", "user feedback", "data binding"],
        required: true,
        estimatedMinutes: 10,
        referencedArtifactIds: ["art_ui_states", "art_usage_table"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["frontend_state", "user_feedback"],
      },
      {
        id: "q_api_duplicate",
        title: "Endpoint hata davranışını ayrıca açıkla",
        phase: "implementation",
        prompt:
          "Aynı API sözleşmesi için error response ve validation davranışını tekrar açıkla.",
        responseMode: "api_design",
        requiredParts: ["endpoint contract", "error handling"],
        required: true,
        estimatedMinutes: 7,
        referencedArtifactIds: ["art_api_contract"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["rest_api_design"],
      },
      {
        id: "q_tests",
        title: "Doğrulama kuralları ve test planı",
        phase: "validation",
        prompt:
          "Metric, API validation ve UI state için minimum test planını yaz.",
        responseMode: "test_plan",
        requiredParts: ["unit tests", "integration tests", "edge cases"],
        required: true,
        estimatedMinutes: 8,
        referencedArtifactIds: ["art_test_cases", "art_api_contract"],
        referencedEvidenceIds: ["rule_review_threshold"],
        measuredCapabilityIds: ["test_thinking"],
      },
    ],
  });

  const result = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
      SCENARIO_CASE_MODEL: "test-model",
    },
    cacheEnabled: false,
    requestWorkPack: async () => ({
      ok: true,
      output,
      rawOutput: output,
      tokenUsage: { total_tokens: 1 },
    }),
  });

  assert.equal(result.generationMetadata.source, "AI_GENERATED");
  assert.equal(result.generationMetadata.fallbackReason, undefined);
  assert.equal(result.validation.ok, true, result.validation.errors.join("\n"));

  const sectionSummary = result.publicPack.answerSections.map((section) => ({
    title: section.title,
    responseMode: section.responseMode,
    expectedResponseParts: section.expectedResponseParts,
  }));
  assert.deepEqual(
    sectionSummary.map((section) => section.title),
    [
      "Veri modeli ve tüketim metriğini kur",
      "API sözleşmesi ve hata davranışını tasarla",
      "Panel/tablo davranışını ve filtreleri açıkla",
      "Doğrulama, test ve operasyon önerisini yaz",
    ]
  );
  assert.deepEqual(
    sectionSummary.map((section) => section.responseMode),
    ["sql_and_findings", "api_design", "ui_decision", "test_plan"]
  );
  assert.ok(
    sectionSummary[1]?.expectedResponseParts.includes("endpoint/method"),
    "API section must ask for endpoint/method because the UI renders API fields"
  );
  assert.ok(
    sectionSummary[2]?.expectedResponseParts.includes("filters"),
    "UI section must ask for filters because the UI renders UI decision fields"
  );
  assert.ok(
    sectionSummary[3]?.expectedResponseParts.includes("test case"),
    "Test section must ask for test cases because the UI renders test-plan fields"
  );

  const publicText = JSON.stringify(result.publicPack);
  assert.doesNotMatch(
    publicText,
    /AI tarafından|AI-generated|fallback|cache|schemaVersion|deterministik validator|role-aware|generation metadata/i
  );

  const capabilityIds = result.publicPack.roleCapabilityProfile.capabilityIds.join(" ");
  assert.equal(
    result.publicPack.roleCapabilityProfile.primaryFamilyId,
    "software_application_engineering"
  );
  assert.doesNotMatch(capabilityIds, /github|git_hub|excel|csv|route|rota|harita|tracking/);
  assert.doesNotMatch(capabilityIds, /\br\b|r_programming/);
  assert.doesNotMatch(
    result.publicPack.roleCapabilityProfile.preferredArtifactTypes.join(" "),
    /ai_ml/
  );

  const measurementIds = result.caseSpec.artifactPlan.flatMap(
    (item) => item.supportedMeasurementAreaIds
  );
  assert.ok(measurementIds.includes("data_validation_quality"));
  assert.ok(!measurementIds.includes("validation_quality"));

  console.log("soma-sefa-scenario-alignment tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
