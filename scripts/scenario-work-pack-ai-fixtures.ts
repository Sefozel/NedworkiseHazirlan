import type {
  AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";

type AiArtifactContent = AiWorkPackOutput["artifacts"][number]["content"];
type AiArtifactRow = AiArtifactContent["rows"][number];
type ArtifactCellValue = string | number | boolean | null;

export function artifactContent(
  overrides: Partial<AiArtifactContent> = {}
): AiArtifactContent {
  return {
    tableName: null,
    columns: [],
    rows: [],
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
    reproObservations: [],
    existingTestCases: [],
    documentSections: [],
    configurationEntries: [],
    logLines: [],
    architectureComponents: [],
    timelineEvents: [],
    aiMlExamples: [],
    device: null,
    screenName: null,
    context: null,
    visibleElements: [],
    annotations: [],
    problems: [],
    accessibilityNotes: [],
    microcopyNotes: [],
    layoutBlocks: [],
    hierarchyNotes: [],
    frictionPoints: [],
    proposedFocusAreas: [],
    flowSteps: [],
    flowEdges: [],
    branchStates: [],
    breakpoints: [],
    platformDifferences: [],
    stateCards: [],
    componentAudits: [],
    accessibilityIssues: [],
    decisionBoards: [],
    ...overrides,
  };
}

export function artifactRow(
  values: Record<string, ArtifactCellValue>
): AiArtifactRow {
  return {
    cells: Object.entries(values).map(([columnId, cellValue]) => ({
      columnId,
      cellValue,
    })),
  };
}

export function buildAiWorkPackTestInput(
  overrides: Partial<ScenarioDataPackBuildInput> = {}
): ScenarioDataPackBuildInput {
  return {
    jobAnalysisId: "job_ai_work_pack",
    selectedScenarioId: "scenario_ai_work_pack",
    scenarioDifficulty: "deep",
    assessmentDurationMinutes: 45,
    requiredQuestionCount: 4,
    generationKey: "job_ai_work_pack:selected",
    roleFamily: "Full Stack Development",
    scenarioType: "internal_tool_implementation",
    jobTitle: "Junior Full Stack Developer",
    companyContext:
      "Internal operations team needs a fleet usage panel for vehicle fuel and kilometer follow-up.",
    problemContext:
      "Operations users cannot see which vehicles need review after monthly fuel and kilometer updates.",
    candidateTask:
      "Design the API, database query, UI states and validation approach for an internal operations panel.",
    reportedProblems: [
      "Monthly vehicle usage data needs a reliable review status.",
      "Operations users need a clear UI flow before exporting a summary.",
    ],
    seniority: "Junior+",
    measuredSkillAreas: [
      "Full-stack implementation",
      "REST API design",
      "Relational data access",
      "Validation",
      "UI state handling",
    ],
    testedSkills: [
      "React",
      "Node.js",
      "REST API",
      "SQL",
      "Validation",
      "Testing",
    ],
    supportingSkills: ["Performance awareness", "Technical communication"],
    approvedEvaluationPlanHash: "plan_hash_ai_work_pack",
    approvedJobContextHash: "job_hash_ai_work_pack",
    ...overrides,
  };
}

export function buildValidAiWorkPackOutput(
  overrides: Partial<AiWorkPackOutput> = {}
): AiWorkPackOutput {
  const output: AiWorkPackOutput = {
    packageTitle: "Araç kullanım inceleme paneli çalışma paketi",
    scenarioFormat: "internal_tool_implementation",
    durationMinutes: 45,
    syntheticDataNotice:
      "Bu çalışma paketindeki tüm araç, rota ve kullanım verileri sentetiktir.",
    candidateBrief: {
      problem:
        "Operasyon ekibi aylık araç kullanım verilerinden hangi kayıtların gözden geçirilmesi gerektiğini tutarlı biçimde göremiyor.",
      task:
        "Adaydan API, veri erişimi, UI durumları ve validasyon yaklaşımını kanıta dayalı şekilde tasarlaması beklenir.",
      expectedDeliverables: [
        "REST API sözleşmesi ve hata davranışı",
        "SQL/veri erişimi yaklaşımı",
        "React panel state kararları",
        "Temel test planı",
      ],
    },
    businessRules: [
      {
        id: "rule_review_threshold",
        description:
          "liters_per_100_km değeri 14.5 L/100 km üzerinde olan sentetik kayıtlar gözden geçirme durumuna alınır.",
        sourceType: "ai_proposed",
        value: 14.5,
        unit: "L/100 km",
        scope: "monthly_vehicle_usage",
        rationale:
          "Bu eşik yalnızca senaryo çözümü için üretilmiş sentetik bir iş kuralıdır.",
        candidateVisible: false,
        sourceRefIds: [],
      },
    ],
    artifacts: [
      {
        id: "art_usage_table",
        type: "data_table",
        assessmentRole: "current_state_evidence",
        subtype: "monthly_vehicle_usage",
        title: "Aylık araç kullanım verisi",
        candidateDescription:
          "Adayın tüketim metriğini hesaplayacağı sentetik aylık kullanım tablosu.",
        mimeType: "application/json",
        fileName: "monthly-vehicle-usage.json",
        content: artifactContent({
          tableName: "monthly_vehicle_usage",
          columns: [
            {
              id: "asset_id",
              label: "Asset ID",
              description: "Sentetik araç kaydı kimliği.",
            },
            {
              id: "km_total",
              label: "Toplam kilometre",
              description: "Ay içindeki toplam kilometre.",
            },
            {
              id: "fuel_liters",
              label: "Yakıt litresi",
              description: "Ay içindeki toplam yakıt litre bilgisi.",
            },
            {
              id: "liters_per_100_km",
              label: "100 km başına litre",
              description: "Sentetik tüketim metriği.",
            },
            {
              id: "status",
              label: "Durum",
              description: "Sentetik gözden geçirme durumu.",
            },
          ],
          rows: [
            artifactRow({
              asset_id: "asset-alpha",
              km_total: 320,
              fuel_liters: 50.4,
              liters_per_100_km: 15.8,
              status: "needs_review",
            }),
            artifactRow({
              asset_id: "asset-beta",
              km_total: 410,
              fuel_liters: 52,
              liters_per_100_km: 12.7,
              status: "ok",
            }),
            artifactRow({
              asset_id: "asset-gamma",
              km_total: 280,
              fuel_liters: 44.8,
              liters_per_100_km: 16,
              status: "needs_review",
            }),
          ],
        }),
        referencedEntityIds: ["monthly_vehicle_usage"],
        referencedFieldIds: ["km_total", "fuel_liters", "liters_per_100_km"],
        referencedMetricIds: ["liters_per_100_km"],
        referencedRuleIds: ["rule_review_threshold"],
      },
      {
        id: "art_api_contract",
        type: "api_contract",
        assessmentRole: "current_state_evidence",
        subtype: "rest_summary_endpoint",
        title: "Kullanım özeti API sözleşmesi",
        candidateDescription:
          "Panelin tüketim özetini okuyacağı REST sözleşmesi ve hata davranışı.",
        mimeType: "application/json",
        fileName: "usage-summary-api.json",
        content: artifactContent({
          method: "GET",
          path: "/api/operations/usage-summary",
          query: ["month", "assetId"],
          requestSchema: "Query: month=YYYY-MM, assetId optional string.",
          successResponseSchema:
            "200 body: { rows: monthly usage rows with review status, summary: counts by status }",
          errorResponseSchema:
            "400 body: { code: 'INVALID_FILTER', message: 'month veya assetId filtreleri geçersiz.' }",
          notes: [],
        }),
        referencedEntityIds: ["monthly_vehicle_usage"],
        referencedFieldIds: ["month", "assetId"],
        referencedMetricIds: ["liters_per_100_km"],
        referencedRuleIds: ["rule_review_threshold"],
      },
      {
        id: "art_db_schema",
        type: "database_schema",
        assessmentRole: "current_state_evidence",
        subtype: "relational_schema",
        title: "İlişkisel veri modeli",
        candidateDescription:
          "Aylık kullanım kayıtları için minimum ilişkisel tablo taslağı.",
        mimeType: "application/json",
        fileName: "usage-schema.json",
        content: artifactContent({
          tables: [
            {
              name: "assets",
              description: "Sentetik araç varlık tablosu.",
              columns: ["id", "code", "department"],
            },
            {
              name: "monthly_usage",
              description: "Sentetik aylık kullanım ölçümleri.",
              columns: ["asset_id", "month", "km_total", "fuel_liters"],
            },
          ],
          relationships: ["monthly_usage.asset_id -> assets.id"],
        }),
        referencedEntityIds: ["assets", "monthly_usage"],
        referencedFieldIds: ["asset_id", "month", "km_total", "fuel_liters"],
        referencedMetricIds: ["liters_per_100_km"],
        referencedRuleIds: ["rule_review_threshold"],
      },
      {
        id: "art_ui_states",
        type: "ui_state_matrix",
        assessmentRole: "current_state_evidence",
        subtype: "react_panel_states",
        title: "Panel durum matrisi",
        candidateDescription:
          "React panelinde loading, empty, error ve review durumlarının nasıl ayrılacağını gösterir.",
        mimeType: "application/json",
        fileName: "usage-panel-states.json",
        content: artifactContent({
          component: "UsageReviewPanel",
          fields: ["month", "assetId", "status"],
          states: [
            { state: "loading", behavior: "skeleton göster", trigger: null },
            {
              state: "empty",
              behavior: "filtreleri gözden geçirme mesajı göster",
              trigger: null,
            },
            {
              state: "review",
              behavior: "needs_review kayıtlarını vurgula",
              trigger: "status = needs_review",
            },
            {
              state: "error",
              behavior: "API hata kodunu kullanıcıya sadeleştir",
              trigger: "INVALID_FILTER",
            },
          ],
        }),
        referencedEntityIds: ["monthly_vehicle_usage"],
        referencedFieldIds: ["status", "month"],
        referencedMetricIds: ["liters_per_100_km"],
        referencedRuleIds: ["rule_review_threshold"],
      },
      {
        id: "art_test_cases",
        type: "repro_observation",
        assessmentRole: "raw_failure_evidence",
        subtype: "validation_cases",
        title: "Validasyon testleri",
        candidateDescription:
          "API, metric ve UI state sorunlarını yeniden üretmek için factual gözlemler.",
        mimeType: "application/json",
        fileName: "usage-tests.json",
        content: artifactContent({
          reproObservations: [
            {
              observationId: "repro_invalid_month",
              input: "month=invalid",
              steps: ["Open the usage panel.", "Submit month=invalid."],
              observedBehavior: "The API returns INVALID_FILTER.",
              environment: "Synthetic staging",
              expectedBehavior: "Invalid month input should produce a stable validation response.",
              sourceRef: "art_api_contract",
              notes: null,
            },
            {
              observationId: "repro_threshold",
              input: "asset-alpha row",
              steps: ["Load asset-alpha.", "Open the usage summary."],
              observedBehavior: "asset-alpha is marked needs_review.",
              environment: "Synthetic staging",
              expectedBehavior: "The same row should retain a consistent review state.",
              sourceRef: "art_usage_table",
              notes: null,
            },
            {
              observationId: "repro_empty",
              input: "no matching rows",
              steps: ["Choose a filter with no matching rows."],
              observedBehavior: "The panel shows the empty state.",
              environment: "Synthetic staging",
              expectedBehavior: "No matching rows should be represented consistently.",
              sourceRef: "art_ui_states",
              notes: null,
            },
          ],
        }),
        referencedEntityIds: ["monthly_vehicle_usage"],
        referencedFieldIds: ["month", "status"],
        referencedMetricIds: ["liters_per_100_km"],
        referencedRuleIds: ["rule_review_threshold"],
      },
    ],
    questions: [
      {
        id: "q_data_reasoning",
        title: "Tüketim metriği ve gözden geçirme kararı",
        phase: "analysis",
        prompt:
          "Tablodaki raw alanlardan liters_per_100_km değerini nasıl hesaplayacağını ve hangi kayıtların gözden geçirilmesi gerektiğini açıkla.",
        responseMode: "sql_and_findings",
        requiredParts: ["metric formula", "review rows", "edge cases"],
        required: true,
        estimatedMinutes: 10,
        referencedArtifactIds: ["art_usage_table"],
        referencedEvidenceIds: ["rule_review_threshold"],
        measuredCapabilityIds: ["metric_consistency", "data_validation"],
        rubricCriteria: [
          {
            id: "criterion_data_metric",
            capabilityId: "metric_consistency",
            evidenceRefs: [
              { artifactId: "art_usage_table", fieldId: "fuel_liters" },
              { artifactId: "art_usage_table", fieldId: "km_total" },
            ],
            strongSignal:
              "Aday tüketim hesabını tablodaki fuel_liters ve km_total değerleriyle gösterir.",
            weakSignal:
              "Aday metriği söyler fakat tablodaki alanlarla hesabı ilişkilendirmez.",
            disqualifyingError:
              "Aday candidate-visible tabloda bulunmayan değerlerle kesin hesap sonucu üretir.",
          },
        ],
      },
      {
        id: "q_api_design",
        title: "API ve hata davranışı",
        phase: "implementation",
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
            id: "criterion_api_contract",
            capabilityId: "rest_api_design",
            evidenceRefs: [
              { artifactId: "art_api_contract", fieldId: "path" },
              { artifactId: "art_api_contract", fieldId: "query" },
            ],
            strongSignal:
              "Aday endpoint yolunu ve mevcut request sözleşmesini kullanarak doğrulama sınırını açıklar.",
            weakSignal:
              "Aday genel bir API önerir fakat mevcut endpoint sözleşmesine bağlamaz.",
            disqualifyingError:
              "Aday materyalde olmayan endpoint veya response alanlarını gerçekmiş gibi sunar.",
          },
        ],
      },
      {
        id: "q_ui_flow",
        title: "React panel davranışı",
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
            id: "criterion_ui_state",
            capabilityId: "frontend_state",
            evidenceRefs: [
              { artifactId: "art_ui_states", fieldId: "states" },
              { artifactId: "art_usage_table", fieldId: "status" },
            ],
            strongSignal:
              "Aday mevcut state kayıtlarını status alanıyla ilişkilendirerek UI davranışını gerekçelendirir.",
            weakSignal:
              "Aday state adlarını sıralar fakat veri bağını açıklamaz.",
            disqualifyingError:
              "Aday candidate evidence ile çelişen tamamlanmış UI davranışı uydurur.",
          },
        ],
      },
      {
        id: "q_tests",
        title: "Test planı",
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
            id: "criterion_test_plan",
            capabilityId: "test_thinking",
            evidenceRefs: [
              { artifactId: "art_test_cases", fieldId: "observedBehavior" },
            ],
            strongSignal:
              "Aday mevcut test case kayıtlarından sınır durumları türetir.",
            weakSignal:
              "Aday genel test başlıkları verir fakat mevcut case kayıtlarını kullanmaz.",
            disqualifyingError:
              "Aday çalıştırılmamış testleri başarılı sonuçlanmış gibi raporlar.",
          },
        ],
      },
    ],
    ownershipPrompts: [
      {
        id: "own_tradeoff",
        title: "Ürünleştirme kararı",
        prompt:
          "Bu paneli ilk sürümde güvenli ve anlaşılır tutmak için hangi trade-off'ları seçersin?",
        evidenceHint:
          "Cevap API sözleşmesi, state matrisi ve test case artifactlerine bağlanmalı.",
        relevantArtifactIds: ["art_api_contract", "art_ui_states", "art_test_cases"],
      },
    ],
    expectedFindings: [
      {
        id: "finding_threshold",
        description:
          "Aday liters_per_100_km değerini fuel_liters / km_total * 100 formülüyle türetir ve 14.5 üzerini needs_review olarak işaretler.",
        derivationMode: "calculate",
        requiredEvidenceRefs: [
          { artifactId: "art_usage_table", fieldId: "km_total" },
          { artifactId: "art_usage_table", fieldId: "fuel_liters" },
          { artifactId: "art_usage_table", fieldId: "liters_per_100_km" },
        ],
        requiredRuleIds: ["rule_review_threshold"],
        candidateVisible: false,
      },
      {
        id: "finding_api_validation",
        description:
          "Aday month ve assetId filtrelerinde validasyon ve kullanıcıya sade hata davranışı önerir.",
        derivationMode: "explain",
        requiredEvidenceRefs: [
          { artifactId: "art_api_contract", fieldId: "query" },
        ],
        requiredRuleIds: [],
        candidateVisible: false,
      },
    ],
    hiddenEvaluator: {
      strongSignals: [
        "Metric hesaplamasını raw alanlara dayandırır.",
        "API, DB ve UI kararlarını aynı field isimleriyle bağlar.",
        "Edge-case ve hata davranışını test planına taşır.",
      ],
      weakSignals: [
        "Yalnızca UI önerir, veri ve API sözleşmesini kullanmaz.",
        "Eşiği ve metric formülünü kanıtsız varsayar.",
      ],
      disqualifyingErrors: [
        "Candidate-visible artifactlerde olmayan veri veya endpoint uydurur.",
      ],
    },
    allowedAssumptions: [
      "Eşik değeri senaryo için AI tarafından önerilmiş sentetik business rule'dur.",
      "Asset kayıtları gerçek araç plakası veya müşteri verisi değildir.",
    ],
    forbiddenConcepts: [
      "Satın alma funnel analitiği",
      "Gerçek müşteri kimliği",
      "Gizli değerlendirme anahtarı",
    ],
  };
  return {
    ...output,
    ...overrides,
  };
}
