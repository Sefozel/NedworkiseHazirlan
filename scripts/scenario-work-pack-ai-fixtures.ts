import type {
  AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";

type AiArtifactContent = AiWorkPackOutput["artifacts"][number]["content"];
type AiArtifactRow = AiArtifactContent["rows"][number];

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

export function artifactRow(overrides: Partial<AiArtifactRow>): AiArtifactRow {
  return {
    id: null,
    asset_id: null,
    entity_id: null,
    label: null,
    month: null,
    category: null,
    status: null,
    notes: null,
    km_total: null,
    distance_km: null,
    fuel_liters: null,
    liters: null,
    liters_per_100_km: null,
    value: null,
    ...overrides,
  };
}

export function buildAiWorkPackTestInput(
  overrides: Partial<ScenarioDataPackBuildInput> = {}
): ScenarioDataPackBuildInput {
  return {
    jobAnalysisId: "job_ai_work_pack",
    selectedScenarioId: "scenario_ai_work_pack",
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
        candidateVisible: true,
      },
    ],
    artifacts: [
      {
        id: "art_usage_table",
        type: "data_table",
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
              name: "asset_id",
              type: "string",
              nullable: false,
              description: "Sentetik araç kaydı kimliği.",
            },
            {
              name: "km_total",
              type: "number",
              nullable: false,
              description: "Ay içindeki toplam kilometre.",
            },
            {
              name: "fuel_liters",
              type: "number",
              nullable: false,
              description: "Ay içindeki toplam yakıt litre bilgisi.",
            },
          ],
          rows: [
            artifactRow({ asset_id: "asset-alpha", km_total: 320, fuel_liters: 50.4 }),
            artifactRow({ asset_id: "asset-beta", km_total: 410, fuel_liters: 52 }),
            artifactRow({ asset_id: "asset-gamma", km_total: 280, fuel_liters: 44.8 }),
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
          notes: [
            "Aday tarih ve asset filtresini validate etmelidir.",
            "Endpoint yalnızca internal panel içindir.",
          ],
        }),
        referencedEntityIds: ["monthly_vehicle_usage"],
        referencedFieldIds: ["month", "assetId"],
        referencedMetricIds: ["liters_per_100_km"],
        referencedRuleIds: ["rule_review_threshold"],
      },
      {
        id: "art_db_schema",
        type: "database_schema",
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
        type: "test_cases",
        subtype: "validation_cases",
        title: "Validasyon testleri",
        candidateDescription:
          "API, metric ve UI state için temel test beklentileri.",
        mimeType: "application/json",
        fileName: "usage-tests.json",
        content: artifactContent({
          requirements: [
            "Geçersiz ay filtresi hata döndürür.",
            "Eşik üstü kayıt needs_review olur.",
            "Boş veri seti UI'da empty state üretir.",
          ],
          testCases: [
            {
              id: "tc_invalid_month",
              input: "month=invalid",
              expected: "INVALID_FILTER",
              notes: null,
            },
            {
              id: "tc_threshold",
              input: "asset-alpha row",
              expected: "asset-alpha needs_review",
              notes: null,
            },
            {
              id: "tc_empty",
              input: "no matching rows",
              expected: "empty state",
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
        requiredArtifactIds: ["art_usage_table"],
        requiredFields: ["km_total", "fuel_liters", "liters_per_100_km"],
        requiredRules: ["rule_review_threshold"],
        candidateVisible: false,
      },
      {
        id: "finding_api_validation",
        description:
          "Aday month ve assetId filtrelerinde validasyon ve kullanıcıya sade hata davranışı önerir.",
        derivationMode: "explain",
        requiredArtifactIds: ["art_api_contract"],
        requiredFields: ["month", "assetId"],
        requiredRules: [],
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
