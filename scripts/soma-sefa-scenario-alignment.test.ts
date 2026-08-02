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
        rubricCriteria: [
          {
            id: "criterion_api_summary_contract",
            capabilityId: "rest_api_design",
            evidenceRefs: [
              { artifactId: "art_api_contract", fieldId: "path" },
              { artifactId: "art_api_contract", fieldId: "query" },
            ],
            strongSignal:
              "Aday mevcut endpoint yolu ve query alanlarına dayanarak özet sözleşmesini ve validasyonu açıklar.",
            weakSignal:
              "Aday genel bir REST önerisi verir fakat mevcut endpoint ve filtre alanlarına bağlamaz.",
            disqualifyingError:
              "Aday materyalde bulunmayan endpoint davranışlarını doğrulanmış sözleşme olarak sunar.",
          },
        ],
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
        rubricCriteria: [
          {
            id: "criterion_ui_state_feedback",
            capabilityId: "frontend_state",
            evidenceRefs: [
              { artifactId: "art_ui_states", fieldId: "states" },
              { artifactId: "art_ui_states", fieldId: "fields" },
            ],
            strongSignal:
              "Aday mevcut state kayıtlarını veri alanlarıyla ilişkilendirerek loading, empty, review ve error davranışlarını gerekçelendirir.",
            weakSignal:
              "Aday state adlarını sıralar fakat veri bağını ve kullanıcı geri bildirimini açıklamaz.",
            disqualifyingError:
              "Aday gözlemlenmemiş UI sonuçlarını uygulanmış ürün davranışı olarak raporlar.",
          },
        ],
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
        rubricCriteria: [
          {
            id: "criterion_api_error_behavior",
            capabilityId: "rest_api_design",
            evidenceRefs: [
              {
                artifactId: "art_api_contract",
                fieldId: "query",
              },
            ],
            strongSignal:
              "Aday mevcut hata response şemasından tutarlı error ve validation davranışı türetir.",
            weakSignal:
              "Aday hata kodlarını anar fakat response şemasının davranış sınırlarını açıklamaz.",
            disqualifyingError:
              "Aday sözleşmede yer almayan hata yanıtlarını üretimde doğrulanmış gerçekler olarak sunar.",
          },
        ],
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
        rubricCriteria: [
          {
            id: "criterion_minimum_test_plan",
            capabilityId: "test_thinking",
            evidenceRefs: [
              { artifactId: "art_test_cases", fieldId: "testCases" },
              { artifactId: "art_test_cases", fieldId: "requirements" },
            ],
            strongSignal:
              "Aday mevcut test case ve gereksinimlerden metric, API ve UI sınır durumlarını kapsayan plan türetir.",
            weakSignal:
              "Aday genel test türlerini sıralar fakat mevcut case girdileriyle beklenen sonuçları bağlamaz.",
            disqualifyingError:
              "Aday yürütülmemiş testleri başarılı entegrasyon kanıtı olarak raporlar.",
          },
        ],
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
      "Aylık araç tüketim özetini tasarlama",
      "Filtrelenebilir tablo davranışı",
      "Endpoint hata davranışını ayrıca açıkla",
      "Doğrulama kuralları ve test planı",
    ]
  );
  assert.deepEqual(
    sectionSummary.map((section) => section.responseMode),
    ["api_design", "ui_decision", "api_design", "test_plan"]
  );
  assert.deepEqual(
    sectionSummary.map((section) => section.expectedResponseParts),
    output.questions.map((question) => question.requiredParts),
    "authoritative AI question parts must not be replaced by deterministic defaults"
  );

  assert.deepEqual(
    result.evaluatorPack.answerSectionRubric,
    output.questions.map((question) => ({
      answerSectionId: question.id,
      measuredCapabilityIds: question.measuredCapabilityIds,
      criteria: question.rubricCriteria,
    })),
    "each evaluator section must preserve only its authoritative question rubric"
  );
  assert.equal(
    new Set(
      result.evaluatorPack.answerSectionRubric.map((section) =>
        JSON.stringify(section.criteria)
      )
    ).size,
    output.questions.length,
    "question-specific rubric criteria must not be globally duplicated"
  );
  for (const section of result.evaluatorPack.answerSectionRubric) {
    const question = output.questions.find(
      (candidate) => candidate.id === section.answerSectionId
    );
    assert.ok(question);
    for (const rubricCriterion of section.criteria) {
      assert.ok(question.measuredCapabilityIds.includes(rubricCriterion.capabilityId));
      assert.ok(
        rubricCriterion.evidenceRefs.every((ref) =>
          question.referencedArtifactIds.includes(ref.artifactId)
        )
      );
    }
  }

  const publicText = JSON.stringify(result.publicPack);
  assert.doesNotMatch(
    publicText,
    /AI tarafından|AI-generated|fallback|cache|schemaVersion|deterministik validator|role-aware|generation metadata/i
  );
  assert.doesNotMatch(publicText, /rubricCriteria|answerSectionRubric/);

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
  assert.deepEqual(
    Array.from(new Set(measurementIds)),
    input.measuredSkillAreas.slice(0, 4),
    "artifact plans must preserve the stable approved measurement-area prefix"
  );
  assert.doesNotMatch(
    measurementIds.join(" "),
    /github|excel|csv|harita|rota|tracking|AI_GENERATED|schemaVersion/i
  );
  assert.ok(!measurementIds.includes("validation_quality"));

  console.log("soma-sefa-scenario-alignment tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
