import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileAiWorkPackOutput, type AiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import {
  artifactContent,
  buildAiWorkPackTestInput,
} from "./scenario-work-pack-ai-fixtures";
import { checkDomainLeakage } from "../lib/work-sample/domain-leakage-guard";
import { extractWorkActivity } from "../lib/work-sample/work-activity-extractor";

function telecomInput() {
  return buildAiWorkPackTestInput({
    jobAnalysisId: "job_telecom_gis_frontend",
    selectedScenarioId: "scenario_telecom_gis_frontend",
    generationKey: "job_telecom_gis_frontend:selected",
    roleFamily: "Frontend",
    scenarioType: "internal_tool_implementation",
    jobTitle: "Senior Frontend Developer",
    companyContext:
      "Telekomünikasyon mobil şebeke mühendislik verileri, CBS/harita ekranları, 2D/3D arazi profilleri ve gerçek zamanlı dashboard.",
    problemContext:
      "Baz istasyonu, ölçüm noktası, KPI metriği ve terrain profile grafikleri yoğun viewport içinde performans sorunu yaratıyor.",
    candidateTask:
      "TypeScript frontend data model, map/chart synchronization, WebGL/Web Worker strategy ve layer state kararlarını açıklayın.",
    measuredSkillAreas: [
      "Geospatial frontend engineering",
      "Data visualization",
      "Performance architecture",
    ],
    testedSkills: [
      "React",
      "Vue",
      "TypeScript",
      "Mapbox",
      "Cesium",
      "Leaflet",
      "OpenLayers",
      "WebGL",
      "Web Workers",
      "D3.js",
      "Recharts",
    ],
    supportingSkills: ["Accessibility", "Chart.js", "large datasets"],
    seniority: "Senior",
  });
}

function telecomOutput(overrides: Partial<AiWorkPackOutput> = {}): AiWorkPackOutput {
  const output: AiWorkPackOutput = {
    packageTitle: "Telekom harita dashboard çalışma paketi",
    scenarioFormat: "internal_tool_implementation",
    durationMinutes: 75,
    syntheticDataNotice:
      "Bu çalışma paketindeki baz istasyonu, ölçüm noktası ve arazi profili verileri sentetiktir.",
    candidateBrief: {
      problem:
        "Saha ve network ekipleri yoğun ölçüm noktalarını 2D/3D harita, terrain profile grafiği ve KPI filtreleriyle aynı ekranda incelemek istiyor.",
      task:
        "Adaydan frontend data contract, layer state, map-chart sync ve performance strategy kararlarını materyallere dayanarak açıklaması beklenir.",
      expectedDeliverables: [
        "Harita/layer state kararları",
        "Geospatial data contract ve TypeScript normalization yaklaşımı",
        "WebGL/Web Worker performance ve test metrikleri",
      ],
    },
    businessRules: [],
    artifacts: [
      {
        id: "map_screen",
        type: "screen_mock",
        assessmentRole: "current_state_evidence",
        subtype: "network_map_dashboard",
        title: "2D/3D network harita ekranı",
        candidateDescription:
          "Layer list, 2D/3D toggle, baz istasyonu markerları, ölçüm noktaları ve terrain profile panelini gösteren sentetik ekran.",
        mimeType: "application/json",
        fileName: "network-map-screen.json",
        content: artifactContent({
          device: "desktop",
          screenName: "NetworkMapDashboard",
          context: "Telekom geospatial frontend dashboard",
          visibleElements: [
            "Layer list",
            "2D/3D toggle",
            "Base station markers",
            "Measurement points",
            "Terrain profile panel",
            "KPI filters",
          ],
          annotations: ["Dense viewport requires clustering or LOD."],
          problems: [],
          accessibilityNotes: [],
        }),
        referencedEntityIds: ["baseStations", "measurementPoints"],
        referencedFieldIds: ["lat", "lng", "rsrp", "sinr", "throughputMbps"],
        referencedMetricIds: ["renderLatencyMs"],
        referencedRuleIds: [],
      },
      {
        id: "map_flow",
        type: "flow_map",
        assessmentRole: "current_state_evidence",
        subtype: "map_chart_interaction_flow",
        title: "Harita-grafik etkileşim akışı",
        candidateDescription:
          "Baz istasyonu seçimi, measurement point hover/select, terrain profile graph sync, zoom/viewport ve stale data davranışını gösterir.",
        mimeType: "application/json",
        fileName: "map-flow.json",
        content: artifactContent({
          flowSteps: [
            "Zaman aralığı ve KPI filtresi seçilir",
            "Baz istasyonu marker'ı seçilir",
            "Measurement point hover ile grafik highlight olur",
            "Terrain profile segment'i haritada senkronize edilir",
            "Zoom/viewport değişiminde dense viewport stratejisi devreye girer",
          ],
          flowEdges: ["partial response -> warning", "stale response -> refresh hint"],
          branchStates: ["loading", "partial", "stale", "dense viewport", "error"],
        }),
        referencedEntityIds: ["baseStations", "terrainProfile"],
        referencedFieldIds: ["timestamp", "elevation", "distance"],
        referencedMetricIds: ["interactionLatencyMs"],
        referencedRuleIds: [],
      },
      {
        id: "geospatial_sample_data",
        type: "data_table",
        assessmentRole: "current_state_evidence",
        subtype: "network_measurements_json",
        title: "Geospatial sample data JSON",
        candidateDescription:
          "baseStations, measurementPoints, terrainProfile, mapLayers ve KPI alanlarını temsil eden sentetik JSON materyali.",
        mimeType: "application/json",
        fileName: "network-measurements.json",
        content: artifactContent({
          tableName: "network_measurements",
          columns: [
            { id: "lat", label: "Latitude", description: null },
            { id: "lng", label: "Longitude", description: null },
            { id: "rsrp", label: "RSRP KPI", description: null },
            { id: "sinr", label: "SINR KPI", description: null },
            { id: "throughputMbps", label: "Throughput", description: null },
          ],
          rows: [
            {
              cells: [
                { columnId: "lat", cellValue: 41.02 },
                { columnId: "lng", cellValue: 29.01 },
                { columnId: "rsrp", cellValue: -91 },
                { columnId: "sinr", cellValue: 12 },
                { columnId: "throughputMbps", cellValue: 48 },
              ],
            },
          ],
          notes: [],
        }),
        referencedEntityIds: ["baseStations", "measurementPoints", "terrainProfile", "mapLayers"],
        referencedFieldIds: ["lat", "lng", "elevation", "distance", "rsrp", "sinr", "throughputMbps"],
        referencedMetricIds: ["renderLatencyMs"],
        referencedRuleIds: [],
      },
      {
        id: "network_api_contract",
        type: "api_contract",
        assessmentRole: "current_state_evidence",
        subtype: "frontend_data_response_contract",
        title: "Frontend geospatial response contract",
        candidateDescription:
          "Frontend adapter'ın tüketeceği network map layers, terrain profile ve network measurements response contract.",
        mimeType: "application/json",
        fileName: "network-api-contract.json",
        content: artifactContent({
          method: "GET",
          path: "/api/network-map/layers",
          query: ["timeRange", "viewport", "layerType", "baseStationId", "kpi"],
          requestSchema: "Query: timeRange, viewport bounds, layerType, baseStationId optional, kpi.",
          successResponseSchema:
            "{ baseStations, measurementPoints, terrainProfile, mapLayers, partial, stale, timestamp }",
          errorResponseSchema:
            "{ code: 'INVALID_VIEWPORT' | 'PARTIAL_DATA' | 'STALE_RESPONSE', message }",
          notes: [],
        }),
        referencedEntityIds: ["mapLayers", "terrainProfile", "measurementPoints"],
        referencedFieldIds: ["viewport", "layerType", "timestamp"],
        referencedMetricIds: ["renderLatencyMs"],
        referencedRuleIds: [],
      },
      {
        id: "layer_state_matrix",
        type: "ui_state_matrix",
        assessmentRole: "current_state_evidence",
        subtype: "map_layer_state_matrix",
        title: "Layer/state matrix",
        candidateDescription:
          "idle, loading, partial, success, empty, error, stale, recalculating ve dense viewport state kararları.",
        mimeType: "application/json",
        fileName: "layer-state-matrix.json",
        content: artifactContent({
          component: "NetworkMapDashboard",
          fields: ["timeRange", "viewport", "layerType", "selectedBaseStationId", "kpi"],
          states: [
            { state: "loading", behavior: "Katman skeleton ve progress göster", trigger: null },
            { state: "partial", behavior: "Kısmi veri uyarısı göster", trigger: "partial=true" },
            { state: "stale", behavior: "Yenileme önerisi göster", trigger: "stale=true" },
            { state: "dense viewport", behavior: "Cluster/LOD moduna geç", trigger: "pointCount threshold" },
          ],
        }),
        referencedEntityIds: ["mapLayers"],
        referencedFieldIds: ["viewport", "layerType"],
        referencedMetricIds: ["interactionLatencyMs"],
        referencedRuleIds: [],
      },
      {
        id: "frontend_adapter_ts",
        type: "source_code",
        assessmentRole: "current_state_evidence",
        subtype: "frontend_typescript_adapter",
        title: "Frontend adapter TypeScript pseudo-code",
        candidateDescription:
          "Mevcut TypeScript adapter fonksiyonlarını ve dönüş tiplerini içerir.",
        mimeType: "text/typescript",
        fileName: "network-layer-adapter.ts",
        content: artifactContent({
          language: "TypeScript",
          code:
            "type NetworkLayerResponse = { baseStations: unknown[]; measurementPoints: unknown[]; terrainProfile: unknown[]; partial?: boolean; stale?: boolean };\nfunction normalizeNetworkLayerResponse(response: NetworkLayerResponse) { return response; }\nfunction shouldUseWorker(pointCount: number) { return pointCount > 5000; }",
          notes: [],
        }),
        referencedEntityIds: ["baseStations", "measurementPoints", "terrainProfile"],
        referencedFieldIds: ["lat", "lng", "timestamp"],
        referencedMetricIds: ["renderLatencyMs", "fps"],
        referencedRuleIds: [],
      },
      {
        id: "performance_constraints",
        type: "repro_observation",
        assessmentRole: "current_state_evidence",
        subtype: "frontend_performance_constraints",
        title: "Performance constraint card",
        candidateDescription:
          "Büyük measurement point seti, Web Worker preprocessing, WebGL layer, clustering/LOD/decimation, viewport filtering ve render latency/FPS testleri.",
        mimeType: "application/json",
        fileName: "performance-constraints.json",
        content: artifactContent({
          reproObservations: [
            {
              observationId: "tc_dense_viewport",
              input: "10000 measurement points in viewport",
              steps: [
                "Load 10000 measurement points into the active viewport.",
                "Observe preprocessing mode, WebGL layer behavior and frame rate.",
              ],
              observedBehavior:
                "Dense viewport preprocessing runs on the main thread and interaction latency rises.",
              environment: "frontend performance harness",
              expectedBehavior:
                "worker preprocessing enabled and FPS remains acceptable",
              sourceRef: "synthetic-performance-run",
              notes: "interaction latency is tracked",
            },
          ],
        }),
        referencedEntityIds: ["measurementPoints"],
        referencedFieldIds: ["viewport"],
        referencedMetricIds: ["renderLatencyMs", "fps", "interactionLatencyMs"],
        referencedRuleIds: [],
      },
    ],
    questions: [
      {
        id: "q_map_layer_state_flow",
        title: "Harita paneli, katman state'i ve kullanıcı akışını tasarla",
        phase: "implementation",
        prompt:
          "2D/3D harita dashboardunda layer visibility, seçili baz istasyonu ve ölçüm noktası ile loading, partial, stale ve error durumlarını açıklayın.",
        responseMode: "ui_decision",
        requiredParts: ["katman state'i", "seçili öğe davranışı", "2D/3D geçiş", "erişilebilirlik"],
        required: true,
        estimatedMinutes: 20,
        referencedArtifactIds: ["map_screen", "map_flow", "layer_state_matrix"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["frontend_state"],
        rubricCriteria: [
          {
            id: "criterion_frontend_state",
            capabilityId: "frontend_state",
            evidenceRefs: [{ artifactId: "layer_state_matrix", fieldId: "states" }],
            strongSignal:
              "Layer state matrixindeki loading, partial, stale ve dense viewport durumlarını harita etkileşim kararlarına bağlar.",
            weakSignal: "Harita durumlarını listeler ancak state matrix kanıtıyla gerekçelendirmez.",
            disqualifyingError: "Materyalde olmayan bir harita durumu veya kullanıcı akışı uydurur.",
          },
        ],
      },
      {
        id: "q_geospatial_data_contract_normalization",
        title: "Geospatial veri contract'ı ve frontend normalization yaklaşımını yaz",
        phase: "analysis",
        prompt:
          "Network measurement, terrain profile ve map layer response contract'ını TypeScript modeli, koordinat validation ve duplicate ölçüm noktası davranışıyla açıklayın.",
        responseMode: "api_design",
        requiredParts: ["TypeScript data model", "normalization rule", "coordinate validation", "partial/stale handling"],
        required: true,
        estimatedMinutes: 20,
        referencedArtifactIds: ["geospatial_sample_data", "network_api_contract", "frontend_adapter_ts"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["frontend_data_contract"],
        rubricCriteria: [
          {
            id: "criterion_frontend_data_contract",
            capabilityId: "frontend_data_contract",
            evidenceRefs: [{ artifactId: "geospatial_sample_data", fieldId: "lat" }],
            strongSignal:
              "Örnek latitude alanını kullanarak koordinat doğrulama, duplicate ölçüm ve TypeScript normalization kararlarını açıklar.",
            weakSignal: "Genel bir veri modeli önerir ancak örnek koordinat alanına bağlamaz.",
            disqualifyingError: "Materyalde bulunmayan alanları contract'ın zorunlu parçası olarak sunar.",
          },
        ],
      },
      {
        id: "q_frontend_performance_test_strategy",
        title: "Performans mimarisi ve test stratejisini öner",
        phase: "validation",
        prompt:
          "Büyük ölçüm noktası setlerinde Web Worker preprocessing, WebGL layer, clustering, LOD ve render latency/FPS metrikleriyle test stratejisini açıklayın.",
        responseMode: "test_plan",
        requiredParts: ["performance bottleneck", "Web Worker/WebGL strategy", "metrics", "test cases"],
        required: true,
        estimatedMinutes: 25,
        referencedArtifactIds: ["performance_constraints", "frontend_adapter_ts", "geospatial_sample_data"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["performance_testing"],
        rubricCriteria: [
          {
            id: "criterion_performance_testing",
            capabilityId: "performance_testing",
            evidenceRefs: [
              { artifactId: "performance_constraints", fieldId: "steps" },
              {
                artifactId: "performance_constraints",
                fieldId: "observedBehavior",
              },
            ],
            strongSignal:
              "Performance gereksinimleri ve test vakasını kullanarak Web Worker/WebGL kararlarını ölçülebilir latency ve FPS doğrulamasına bağlar.",
            weakSignal: "Optimizasyon tekniklerini sıralar ancak verilen test vakası ve metriklerle doğrulamaz.",
            disqualifyingError: "Materyaldeki performans eşiklerini veya beklenen test davranışını tersine çevirir.",
          },
        ],
      },
    ],
    ownershipPrompts: [
      {
        id: "own_perf_tradeoff",
        title: "Frontend performans trade-off'u",
        prompt:
          "Hangi durumda Web Worker, WebGL layer veya clustering/LOD/decimation tercih edersiniz?",
        evidenceHint: "Kararı harita, contract ve performance materyallerine bağlayın.",
        relevantArtifactIds: ["performance_constraints", "frontend_adapter_ts"],
      },
    ],
    expectedFindings: [
      {
        id: "finding_worker_threshold",
        description:
          "Aday dense viewport durumunda Web Worker preprocessing ve WebGL layer stratejisini render latency/FPS metriğine bağlar.",
        derivationMode: "explain",
        requiredEvidenceRefs: [
          { artifactId: "performance_constraints", fieldId: "steps" },
          {
            artifactId: "performance_constraints",
            fieldId: "observedBehavior",
          },
        ],
        requiredRuleIds: [],
        candidateVisible: false,
      },
    ],
    hiddenEvaluator: {
      strongSignals: [
        "Aday frontend state, data contract ve performance kararlarını materyal kanıtına bağlar.",
        "Aday map/chart synchronization ve stale/partial data davranışını açıklar.",
      ],
      weakSignals: ["Aday yalnızca UX yorumu yapar.", "Aday geospatial data contract'ı kullanmaz."],
      disqualifyingErrors: ["Aday bankacılık veya yakıt domaini uydurur."],
    },
    allowedAssumptions: ["Veriler sentetiktir."],
    forbiddenConcepts: ["IBAN", "OTP", "yakıt tüketimi"],
  };
  const budgetedOutput: AiWorkPackOutput = {
    ...output,
    artifacts: output.artifacts.filter(
      (artifact) => artifact.id !== "map_screen" && artifact.id !== "map_flow"
    ),
    questions: output.questions.map((question) => ({
      ...question,
      referencedArtifactIds: question.referencedArtifactIds.filter(
        (artifactId) => artifactId !== "map_screen" && artifactId !== "map_flow"
      ),
    })),
  };
  return { ...budgetedOutput, ...overrides };
}

function main() {
  const compiled = compileAiWorkPackOutput(telecomInput(), telecomOutput());
  const text = JSON.stringify(compiled.publicPack);
  assert.equal(compiled.validation.ok, true, compiled.validation.errors.join("; "));
  assert.equal(compiled.publicPack.answerSections.length, 3);
  assert.match(text, /harita|map|GIS|geospatial|baz istasyonu|base station|measurement point|ölçüm|arazi profili|terrain|2D\/3D|WebGL|Web Worker|render latency|viewport|cluster|LOD|decimation/i);
  assert.doesNotMatch(text, /Transfer Flow|IBAN|OTP|para transferi|negatif yakıt|yüksek tüketim|fuel_liters|vehicle_id|liters_per_100|araç filtresi|düşük km|sıfır km/i);
  assert.deepEqual(
    compiled.publicPack.answerSections.map((section) => section.id),
    [
      "q_map_layer_state_flow",
      "q_geospatial_data_contract_normalization",
      "q_frontend_performance_test_strategy",
    ]
  );

  const leaky = compileAiWorkPackOutput(telecomInput(), {
    ...telecomOutput(),
    artifacts: telecomOutput().artifacts.map((artifact, index) =>
      index === 0
        ? {
            ...artifact,
            candidateDescription:
              "Yanlış placeholder: negatif yakıt, yüksek tüketim ve araç filtresi.",
          }
        : artifact
    ),
  });
  assert.equal(leaky.validation.ok, true);
  assert.match(
    leaky.validation.warnings.join("; "),
    /Telecom\/GIS frontend candidate-visible domain leakage/
  );

  const fleetExtraction = extractWorkActivity(
    buildAiWorkPackTestInput({
      roleFamily: "Full Stack Development",
      jobTitle: "Fleet Operations Full Stack Developer",
      companyContext: "Logistics fleet operations",
      problemContext: "Araç yakıt tüketimi ve km raporu takip ediliyor.",
      candidateTask: "Yakıt, araç ve kilometre verisini analiz et.",
      testedSkills: ["React", "API", "SQL"],
    })
  );
  const fleetLeakage = checkDomainLeakage({
    extraction: fleetExtraction,
    text: "Araç filtresi, yakıt, litre, düşük km ve yüksek tüketim bu fleet senaryosunun gerçek domainidir.",
  });
  assert.equal(fleetLeakage.ok, true, fleetLeakage.blockingIssues.join("; "));

  const bankingExtraction = extractWorkActivity(
    buildAiWorkPackTestInput({
      roleFamily: "UX/UI Design",
      jobTitle: "UX Designer",
      companyContext: "Digital banking mobile transfer product",
      problemContext: "IBAN, OTP ve para transferi onay ekranı değerlendiriliyor.",
      candidateTask: "Transfer flow UX kararlarını değerlendir.",
      testedSkills: ["Figma", "User flow"],
    })
  );
  const bankingLeakage = checkDomainLeakage({
    extraction: bankingExtraction,
    text: "IBAN, OTP ve para transferi gerçek digital banking bağlamıdır.",
  });
  assert.equal(bankingLeakage.ok, true, bankingLeakage.blockingIssues.join("; "));

  const seniorExtraction = extractWorkActivity(
    buildAiWorkPackTestInput({
      roleFamily: "Frontend",
      jobTitle: "Frontend Developer",
      companyContext: "GIS dashboard",
      problemContext:
        "En az 5 yıl deneyim, uzman, TypeScript ileri düzey, D3 derin tecrübe, WebGL ve Web Workers ile büyük veri performans optimizasyonu.",
      candidateTask: "Geospatial frontend performance yaklaşımını tasarla.",
      testedSkills: ["TypeScript", "D3", "WebGL", "Web Workers"],
      seniority: "",
    })
  );
  assert.match(seniorExtraction.seniority, /Senior|Mid-Senior/i);
  assert.equal(seniorExtraction.roleFamily, "FRONTEND_ENGINEERING");

  const midExtraction = extractWorkActivity(
    buildAiWorkPackTestInput({
      roleFamily: "Frontend",
      jobTitle: "Frontend Developer",
      problemContext: "Minimum 2 years React UI development experience.",
      candidateTask: "Build common UI states.",
      testedSkills: ["React", "CSS"],
      seniority: "",
    })
  );
  assert.match(midExtraction.seniority, /Junior\+\/Mid|Mid/i);

  const candidateSource = readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  assert.doesNotMatch(candidateSource, /label:\s*"Loading"/);
  assert.doesNotMatch(candidateSource, /label:\s*"Empty"/);
  assert.doesNotMatch(candidateSource, /label:\s*"Success"/);
  assert.doesNotMatch(candidateSource, /label:\s*"Error"/);
  assert.doesNotMatch(candidateSource, /label:\s*"User action"/);
  assert.doesNotMatch(candidateSource, /label:\s*"Rationale"/);
  assert.match(candidateSource, /Yükleniyor durumu/);
  assert.match(candidateSource, /friendlyArtifactFormatLabel/);

  const progressSource = readFileSync(
    "components/company/job-analysis/scenario-suggestions-section.tsx",
    "utf8"
  );
  assert.match(
    progressSource,
    /NEDA seçilen senaryo için çalışma paketini hazırlıyor/
  );
  assert.match(progressSource, /scope=\{selectingId \? "scenario_work_pack"/);

  console.log("scenario-work-pack-domain-quality tests passed");
}

main();
