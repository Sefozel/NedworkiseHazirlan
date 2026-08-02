import type { AiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import {
  buildEvaluationApproachSnapshot,
  materialContractForEvaluationApproach,
} from "../lib/evaluation-approach-material-contract";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import {
  artifactContent,
  artifactRow,
  buildAiWorkPackTestInput,
} from "./scenario-work-pack-ai-fixtures";

/** IDs are preserved from the captured 2026-07-20 production-shaped output. */
export const MAVI_QA_API_CONTRACT_ID = "art-1";
export const MAVI_QA_RUNTIME_LOG_ID = "art-2";
export const MAVI_QA_PLAYWRIGHT_SOURCE_ID = "art-3";
export const MAVI_QA_RUN_RESULTS_ID = "art-4";

export const MAVI_QA_ARTIFACT_IDS = [
  MAVI_QA_API_CONTRACT_ID,
  MAVI_QA_RUNTIME_LOG_ID,
  MAVI_QA_PLAYWRIGHT_SOURCE_ID,
  MAVI_QA_RUN_RESULTS_ID,
] as const;

export const MAVI_QA_RAW_ARTIFACT_TYPES = [
  "api_contract",
  "logs",
  "source_code",
  "data_table",
] as const;

export const MAVI_QA_INVALID_EVIDENCE_REFS = [
  { artifactId: MAVI_QA_API_CONTRACT_ID, fieldId: "berthId" },
  { artifactId: MAVI_QA_API_CONTRACT_ID, fieldId: "updatedAt" },
  { artifactId: MAVI_QA_API_CONTRACT_ID, fieldId: "updatedAt" },
  { artifactId: MAVI_QA_API_CONTRACT_ID, fieldId: "berthId" },
] as const;

export const MAVI_QA_CORRECTED_EVIDENCE_REFS = [
  { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "wsBerthId" },
  { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "timestamp" },
  { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "timestamp" },
  { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "apiBerthId" },
] as const;

/**
 * Exact v1 failures persisted after the live provider's single repair. These
 * are forensic expectations from the captured failed generation event, not a
 * second production policy registry.
 */
export const MAVI_QA_CAPTURED_FINAL_FIELD_POLICY_ISSUES = [
  { artifactId: MAVI_QA_API_CONTRACT_ID, fieldPath: "notes.0" },
  { artifactId: MAVI_QA_API_CONTRACT_ID, fieldPath: "fields" },
  { artifactId: MAVI_QA_API_CONTRACT_ID, fieldPath: "context" },
  { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldPath: "notes" },
  { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldPath: "fields" },
  { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldPath: "context" },
  { artifactId: MAVI_QA_PLAYWRIGHT_SOURCE_ID, fieldPath: "fields" },
  { artifactId: MAVI_QA_PLAYWRIGHT_SOURCE_ID, fieldPath: "context" },
] as const;

type AiArtifact = AiWorkPackOutput["artifacts"][number];
type AiQuestion = AiWorkPackOutput["questions"][number];

function evaluationApproach() {
  const snapshot = buildEvaluationApproachSnapshot("debugging_root_cause");
  if (!snapshot) {
    throw new Error(
      "The canonical debugging_root_cause evaluation approach is unavailable."
    );
  }
  return snapshot;
}

export function buildMaviLimanQaP21Input(): ScenarioDataPackBuildInput {
  const approach = evaluationApproach();
  return buildAiWorkPackTestInput({
    jobAnalysisId: "cmrtdoid20002l0oxqqq7ztc8",
    selectedScenarioId: "cmrtdpkmd000al0ixr1yz0vqs",
    selectedScenarioTitle:
      "Rıhtım değişikliği akışında kalıcı doğrulama tasarımı",
    scenarioDifficulty: "discriminating",
    assessmentDurationMinutes: 45,
    requiredQuestionCount: 4,
    generationKey:
      "scenario-ai:cmrtdoid20002l0oxqqq7ztc8:5893c040eb82cbe0:v2",
    roleFamily: "QA/Test Automation",
    scenarioType: "Debugging / root cause",
    jobTitle: "Mid QA / Test Automation Engineer",
    companyContext:
      "MaviLiman Teknolojileri; liman operasyon otomasyonu ve denizcilik yazılımları üreten bir B2B SaaS şirketi. Ürünleri gerçek zamanlı liman takip sistemi, operasyon paneli ve saha uygulamasından oluşuyor.",
    problemContext:
      "Gece operasyonlarında yapılan rıhtım ataması değişikliğinde sistem sırasıyla REST API, WebSocket ve web arayüzünü güncelliyor. Bazı koşullarda Playwright testi önceki rıhtımı görüyor; bazı koşullarda güncel değer geliyor. Ekip, yalnızca bekleme süresini artırarak testi geçirmeye çalışmış ama CI flakiness sürmüş durumda.",
    candidateTask:
      "Mevcut davranışlardan yola çıkarak, hatanın en az riskli biçimde nasıl izole edileceğini, hangi kanıtların ürün davranışı ile test davranışını ayıracağını ve kalıcı doğrulama yaklaşımını nasıl tasarlayacağınızı açıklayın.",
    reportedProblems: [
      "Gece vardiyalarında gemi rıhtım ataması değiştiğinde API ve WebSocket akışları güncel bilgiyi yayınlıyor ancak Playwright testleri bazen eski rıhtım değerini görüyor.",
      "Aynı test senaryosu geliştirici makinesinde çoğunlukla geçerken CI ortamında aralıklı biçimde başarısız oluyor.",
    ],
    seniority: "Mid",
    measuredSkillAreas: [
      "Problem çerçeveleme",
      "Kanıta dayalı akıl yürütme",
      "Doğrulama kalitesi",
      "Kod okuma ve debugging",
      "Veri akışı ve entegrasyon",
    ],
    testedSkills: [
      "Test Automation",
      "API Testing",
      "Debugging",
      "Test Design",
      "CI/CD",
    ],
    supportingSkills: ["SQL", "Performance Testing", "Accessibility Testing"],
    evaluationApproach: approach,
    selectedScenarioSnapshot: {
      evaluationTaskClass: "diagnose_investigate",
      presentation:
        "Rıhtım değişikliği akışında kalıcı doğrulama tasarımı",
    },
    materialContract: materialContractForEvaluationApproach(approach),
    approvedEvaluationPlanHash:
      "e3b88dfeecceeb42f5b5d6b208031468741b2337861e26239452d17a8c0f21ad",
    approvedJobContextHash: "mavi_qa_p21_captured_job_hash",
  });
}

function artifact(input: {
  id: string;
  type: AiArtifact["type"];
  assessmentRole: AiArtifact["assessmentRole"];
  subtype: string;
  title: string;
  candidateDescription: string;
  mimeType?: string;
  fileName: string;
  content: AiArtifact["content"];
  referencedFieldIds: string[];
}): AiArtifact {
  return {
    id: input.id,
    type: input.type,
    assessmentRole: input.assessmentRole,
    subtype: input.subtype,
    title: input.title,
    candidateDescription: input.candidateDescription,
    mimeType: input.mimeType ?? "application/json",
    fileName: input.fileName,
    content: input.content,
    referencedEntityIds: ["operation_OP_7712"],
    referencedFieldIds: input.referencedFieldIds,
    referencedMetricIds: [],
    referencedRuleIds: [],
  };
}

type MaviLimanQaFixtureMode = "initial" | "captured_failed_repair" | "corrected";

function apiContractArtifact(mode: MaviLimanQaFixtureMode): AiArtifact {
  const invalid = mode !== "corrected";
  return artifact({
    id: MAVI_QA_API_CONTRACT_ID,
    type: "api_contract",
    assessmentRole: "current_state_evidence",
    subtype: invalid ? "rest_response_sample" : "rest_schema_contract",
    title: invalid
      ? "Rıhtım ataması için mevcut REST yanıt örnekleri"
      : "Rıhtım ataması REST endpoint şema sözleşmesi",
    candidateDescription: invalid
      ? "Rıhtım atamasını okuyan REST uç noktasından alınmış üç ardışık örnek yanıt. Aynı gemi ve aynı operasyon penceresi için değerler farklı zamanlarda kaydedilmiştir."
      : "Endpoint yöntemi, yolu ve şema tanımlarıdır; gözlenmiş çalışma değerleri ayrı gözlem tablosunda tutulur.",
    fileName: invalid
      ? "berth-assignment-rest-samples.json"
      : "berth-assignment-rest-schema.json",
    content: artifactContent({
      method: "GET",
      path: "/api/v1/operations/berth-assignment",
      query: ["operationId", "vesselId"],
      requestSchema: "{ operationId: string, vesselId: string }",
      successResponseSchema:
        "{ operationId: string, vesselId: string, berthId: string, updatedAt: string }",
      errorResponseSchema:
        "{ error: { code: string, message: string } }",
      notes: invalid
        ? [
            "Bu örnekler mevcut gözlemi temsil eder; çözüm veya düzeltme içermez.",
            "Yanıtlar aynı operasyon akışı içinde, farklı zaman damgalarında alınmıştır.",
          ]
        : [],
      fields: invalid
        ? ["operationId", "vesselId", "berthId", "updatedAt"]
        : [],
      context: invalid
        ? "Mevcut sistemde aynı operasyon için ardışık GET çağrıları farklı rıhtım değerleri döndürebiliyor."
        : null,
    }),
    referencedFieldIds: [
      "method",
      "path",
      "requestSchema",
      "successResponseSchema",
      "errorResponseSchema",
    ],
  });
}

function runtimeLogArtifact(mode: MaviLimanQaFixtureMode): AiArtifact {
  const invalid = mode !== "corrected";
  return artifact({
    id: MAVI_QA_RUNTIME_LOG_ID,
    type: "logs",
    assessmentRole: "raw_failure_evidence",
    subtype: "websocket_event_sequence",
    title: "WebSocket olay sırası ve istemci gözlemi",
    candidateDescription:
      "Aynı rıhtım değişikliği için iki test çalıştırmasından alınmış olay kayıtları. Birinde olay sırası beklenenden farklı görünmektedir.",
    fileName: "websocket-event-sequence.json",
    content: artifactContent({
      logLines: [
        {
          timestamp: "2026-03-18T01:12:05.120Z",
          level: "INFO",
          message: "WS connect established for operationId=OP-1842",
          correlationId: "run-41a",
        },
        {
          timestamp: "2026-03-18T01:12:05.388Z",
          level: "INFO",
          message: "event=BerthAssignmentUpdated payload.berthId=B-17 source=api version=24",
          correlationId: "run-41a",
        },
        {
          timestamp: "2026-03-18T01:12:05.391Z",
          level: "INFO",
          message: "event=OperationViewRendered berthId=B-12 from cache=true",
          correlationId: "run-41a",
        },
        {
          timestamp: "2026-03-18T01:12:05.802Z",
          level: "INFO",
          message: "event=BerthAssignmentUpdated payload.berthId=B-17 source=api version=24",
          correlationId: "run-41b",
        },
        {
          timestamp: "2026-03-18T01:12:05.806Z",
          level: "INFO",
          message: "event=OperationViewRendered berthId=B-17 from cache=false",
          correlationId: "run-41b",
        },
      ],
      notes: invalid
        ? [
            "Kayıtlar gerçek sistemden türetilmiş sentetik örneklerdir.",
            "Olaylar, test ve uygulama tarafında ayrı zamanlarda gözlemlenmiştir.",
          ]
        : [],
      fields: invalid
        ? ["timestamp", "level", "message", "correlationId"]
        : [],
      context: invalid
        ? "Aynı güncelleme için istemci bazen önbellekteki değeri önce gösteriyor."
        : null,
    }),
    referencedFieldIds: ["timestamp", "message", "correlationId"],
  });
}

function playwrightSourceArtifact(mode: MaviLimanQaFixtureMode): AiArtifact {
  const invalid = mode !== "corrected";
  const preRepair = mode === "initial";
  return artifact({
    id: MAVI_QA_PLAYWRIGHT_SOURCE_ID,
    type: "source_code",
    assessmentRole: "current_state_evidence",
    subtype: "playwright_spec",
    title: "Aralıklı başarısız olan Playwright kontrolü",
    candidateDescription:
      "Rıhtım atamasını doğrulayan mevcut test kodu. Bekleme ve görünürlük kontrolleri içeriyor; test akışı CI'de aralıklı olarak geçmiyor.",
    mimeType: "text/typescript",
    fileName: "berth-assignment.spec.ts",
    content: artifactContent({
      language: "typescript",
      code: [
        "import { test, expect } from '@playwright/test';",
        "",
        "test('berth assignment updates in UI', async ({ page }) => {",
        "  await page.goto('/operations/OP-1842');",
        "  await page.getByTestId('berth-assignment').waitFor({ state: 'visible' });",
        "",
        "  await expect(page.getByTestId('berth-assignment')).toContainText('B-17', {",
        "    timeout: 12000,",
        "  });",
        "",
        "  await page.waitForTimeout(2000);",
        "  await expect(page.getByTestId('berth-assignment')).toContainText('B-17');",
        "});",
      ].join("\n"),
      notes: invalid
        ? [
            "Test, kullanıcı arayüzünde metin görünümünü esas alıyor.",
            "Bekleme süresi artırılmış ancak kararlılık sorunu sürüyor.",
          ]
        : [],
      fields: invalid ? ["code"] : [],
      context: invalid
        ? "CI'de aralıklı olarak önce eski rıhtım değerini okuyor."
        : null,
      component: preRepair ? "Playwright test" : null,
      screenName: preRepair ? "operations detail" : null,
    }),
    referencedFieldIds: ["code"],
  });
}

function runResultsArtifact(mode: MaviLimanQaFixtureMode): AiArtifact {
  const invalid = mode !== "corrected";
  return artifact({
    id: MAVI_QA_RUN_RESULTS_ID,
    type: "data_table",
    assessmentRole: "supporting_context",
    subtype: "run_observation_matrix",
    title: "Çalıştırma bazlı gözlem özeti",
    candidateDescription:
      "Farklı ortamlarda aynı senaryonun kısa gözlem özeti. Tablo, hangi koşullarda eski veya güncel rıhtım değerinin görüldüğünü gösterir.",
    fileName: "run-observation-matrix.json",
    content: artifactContent({
      tableName: "run_observations",
      columns: [
        { id: "runId", label: "runId", description: "Çalıştırma kimliği" },
        { id: "environment", label: "environment", description: "Çalıştırma ortamı" },
        { id: "apiBerthId", label: "apiBerthId", description: "REST API yanıtındaki rıhtım değeri" },
        { id: "wsBerthId", label: "wsBerthId", description: "WebSocket olayında görülen rıhtım değeri" },
        { id: "uiBerthId", label: "uiBerthId", description: "Arayüzde gözlenen rıhtım değeri" },
        { id: "cacheState", label: "cacheState", description: "İstemci tarafı önbellek gözlemi" },
      ],
      rows: [
        artifactRow({
          runId: "run-41a",
          environment: "CI",
          apiBerthId: "B-17",
          wsBerthId: "B-17",
          uiBerthId: "B-12",
          cacheState: "stale",
        }),
        artifactRow({
          runId: "run-41b",
          environment: "CI",
          apiBerthId: "B-17",
          wsBerthId: "B-17",
          uiBerthId: "B-17",
          cacheState: "miss",
        }),
        artifactRow({
          runId: "run-41c",
          environment: "local",
          apiBerthId: "B-17",
          wsBerthId: "B-17",
          uiBerthId: "B-17",
          cacheState: "miss",
        }),
      ],
      notes: invalid
        ? [
            "Tablo, ortamlar arası gözlem farklarını kompakt şekilde özetler.",
            "Tüm satırlar aynı operasyon ve aynı rıhtım değişikliği akışına aittir.",
          ]
        : [],
      fields: invalid
        ? [
            "runId",
            "environment",
            "apiBerthId",
            "wsBerthId",
            "uiBerthId",
            "cacheState",
          ]
        : [],
      context: invalid
        ? "CI ve local davranışları aynı değil; UI değeri bazen gecikmeli veya önbellekten geliyor."
        : null,
    }),
    referencedFieldIds: [
      "runId",
      "environment",
      "apiBerthId",
      "wsBerthId",
      "uiBerthId",
      "cacheState",
    ],
  });
}

function questions(mode: MaviLimanQaFixtureMode): AiQuestion[] {
  const changedRefs = mode !== "corrected"
    ? MAVI_QA_INVALID_EVIDENCE_REFS
    : MAVI_QA_CORRECTED_EVIDENCE_REFS;
  return [
    {
      id: "q1",
      title: "Kanıtı ayırma ve kök neden adayları",
      phase: "diagnosis",
      prompt:
        "Mevcut kanıtlara bakarak, bu flakiness'i en az riskli şekilde nasıl izole edersiniz? Ürün davranışı ile test davranışını ayırmak için hangi gözlemleri toplarsınız ve kök neden adaylarını nasıl sıralarsınız?",
      responseMode: "diagnosis_and_recommendation",
      requiredParts: [
        "İzolasyon yaklaşımı",
        "Ürün/test ayrımı için kanıtlar",
        "Öncelikli kök neden adayları",
      ],
      required: true,
      estimatedMinutes: 12,
      referencedArtifactIds: [...MAVI_QA_ARTIFACT_IDS],
      referencedEvidenceIds: [],
      measuredCapabilityIds: [
        "problem_framing",
        "evidence_reasoning",
        "debugging",
      ],
      rubricCriteria: [
        {
          id: "q1r1",
          capabilityId: "problem_framing",
          evidenceRefs: [
            { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "cacheState" },
            { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "message" },
          ],
          strongSignal:
            "Aday, sorunu zamanlama, cache ve olay sırası eksenlerinde parçalayıp sınırları net çizer.",
          weakSignal:
            "Aday yalnızca genel olarak 'bekleme artırma' ya da 'stabilizasyon' der.",
          disqualifyingError:
            "Aday tek bir belirsiz sebep seçip diğer olasılıkları kanıtsız dışlar.",
        },
        {
          id: "q1r2",
          capabilityId: "evidence_reasoning",
          evidenceRefs: [
            changedRefs[0],
            { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "uiBerthId" },
            { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "apiBerthId" },
          ],
          strongSignal:
            "Aday, API ve UI gözlemleri arasındaki farkı veriyle ayırır ve bunları aynı köke bağlamaz.",
          weakSignal: "Aday yalnızca UI sonucuna odaklanır.",
          disqualifyingError:
            "Aday kanıtı kullanmadan kesin kök neden ilan eder.",
        },
        {
          id: "q1r3",
          capabilityId: "debugging",
          evidenceRefs: [
            { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "timestamp" },
            { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "correlationId" },
          ],
          strongSignal:
            "Aday, yeniden üretim ve korelasyon için çalıştırma bazlı gözlem planı önerir.",
          weakSignal:
            "Aday ortam farklarını veya tekrar edilebilirliği ele almaz.",
          disqualifyingError:
            "Aday kanıt toplamadan doğrudan kod değişikliği önerir.",
        },
      ],
    },
    {
      id: "q2",
      title: "Test davranışını ürün davranışından ayırma",
      phase: "analysis",
      prompt:
        "Hangi kanıtlar testin kendisinin kırılganlığını, hangileri ürün tarafındaki veri akışı gecikmesini gösterir? Bu ayrımı destekleyen spesifik veri noktalarını açıklayın.",
      responseMode: "issue_evidence_recommendation",
      requiredParts: [
        "Test kaynaklı sinyaller",
        "Ürün kaynaklı sinyaller",
        "Ayrım için veri noktaları",
      ],
      required: true,
      estimatedMinutes: 10,
      referencedArtifactIds: [...MAVI_QA_ARTIFACT_IDS],
      referencedEvidenceIds: [],
      measuredCapabilityIds: ["evidence_reasoning", "data_flow"],
      rubricCriteria: [
        {
          id: "q2r1",
          capabilityId: "evidence_reasoning",
          evidenceRefs: [
            { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "message" },
            { artifactId: MAVI_QA_PLAYWRIGHT_SOURCE_ID, fieldId: "code" },
          ],
          strongSignal:
            "Aday, test kodundaki metin bazlı bekleme ile olay sırası tutarsızlığını ilişkilendirir.",
          weakSignal:
            "Aday kanıtları ayırmadan genel flakiness dili kullanır.",
          disqualifyingError:
            "Aday test kodunu incelemeden ürünün hatalı olduğunu kesinler.",
        },
        {
          id: "q2r2",
          capabilityId: "data_flow",
          evidenceRefs: [
            changedRefs[1],
            { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "cacheState" },
          ],
          strongSignal:
            "Aday, güncelleme zamanlaması ve cache durumu üzerinden veri akışındaki geçişi açıklar.",
          weakSignal:
            "Aday veri akışı yerine yalnızca ekran metnini tartışır.",
          disqualifyingError: "Aday cache ve veri akışını göz ardı eder.",
        },
      ],
    },
    {
      id: "q3",
      title: "Kalıcı doğrulama yaklaşımı",
      phase: "implementation",
      prompt:
        "Bu senaryo için sabit bekleme artışına dayanmayan, kalıcı bir doğrulama yaklaşımı nasıl tasarlarsınız? Yaklaşımın hangi sinyale dayanacağını ve neden daha güvenilir olacağını açıklayın.",
      responseMode: "test_plan",
      requiredParts: [
        "Doğrulama sinyali",
        "Bekleme yerine tercih edilen mekanizma",
        "Neden daha güvenilir olduğu",
      ],
      required: true,
      estimatedMinutes: 12,
      referencedArtifactIds: [
        MAVI_QA_RUNTIME_LOG_ID,
        MAVI_QA_PLAYWRIGHT_SOURCE_ID,
        MAVI_QA_RUN_RESULTS_ID,
      ],
      referencedEvidenceIds: [],
      measuredCapabilityIds: ["test_design", "ci_cd", "verification_quality"],
      rubricCriteria: [
        {
          id: "q3r1",
          capabilityId: "test_design",
          evidenceRefs: [
            { artifactId: MAVI_QA_PLAYWRIGHT_SOURCE_ID, fieldId: "code" },
            { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "uiBerthId" },
          ],
          strongSignal:
            "Aday, kullanıcı metni yerine daha kararlı bir doğrulama sinyali tanımlar.",
          weakSignal:
            "Aday mevcut expect çağrısını küçük değişiklikle bırakır.",
          disqualifyingError:
            "Aday çözümü yalnızca daha uzun timeout'a indirger.",
        },
        {
          id: "q3r2",
          capabilityId: "verification_quality",
          evidenceRefs: [
            { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "message" },
            changedRefs[2],
          ],
          strongSignal:
            "Aday, doğrulamanın olay ve veri sırası ile uyumlu olması gerektiğini belirtir.",
          weakSignal: "Aday yalnızca testin tekrar denenmesini önerir.",
          disqualifyingError:
            "Aday doğrulama sinyali olmadan ekran okumasına güvenmeyi yeterli sayar.",
        },
        {
          id: "q3r3",
          capabilityId: "ci_cd",
          evidenceRefs: [
            { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "environment" },
            { artifactId: MAVI_QA_PLAYWRIGHT_SOURCE_ID, fieldId: "code" },
          ],
          strongSignal:
            "Aday, CI ve local farkını dikkate alan bir kararlılık stratejisi sunar.",
          weakSignal: "Aday ortam farkını değerlendirmez.",
          disqualifyingError:
            "Aday CI problemini lokal davranışla tamamen aynı varsayar.",
        },
      ],
    },
    {
      id: "q4",
      title: "Doğrulama ve regresyon planı",
      phase: "validation",
      prompt:
        "Önerdiğiniz yaklaşımın çalıştığını ve yanlış pozitif/yanlış negatif üretmediğini nasıl doğrularsınız? Kısa bir regresyon planı ve kabul ölçütleri verin.",
      responseMode: "structured_text",
      requiredParts: [
        "Doğrulama adımları",
        "Regresyon kapsamı",
        "Kabul ölçütleri",
      ],
      required: true,
      estimatedMinutes: 11,
      referencedArtifactIds: [...MAVI_QA_ARTIFACT_IDS],
      referencedEvidenceIds: [],
      measuredCapabilityIds: ["validation_quality", "problem_framing"],
      rubricCriteria: [
        {
          id: "q4r1",
          capabilityId: "validation_quality",
          evidenceRefs: [
            { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "runId" },
            { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "correlationId" },
          ],
          strongSignal:
            "Aday, yeniden üretilebilirlik ve çoklu çalıştırma doğrulamasını planlar.",
          weakSignal: "Aday tek çalıştırma ile sonuçlandırır.",
          disqualifyingError:
            "Aday doğrulama olmadan kalıcı düzeltme ilan eder.",
        },
        {
          id: "q4r2",
          capabilityId: "problem_framing",
          evidenceRefs: [
            changedRefs[3],
            { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "cacheState" },
          ],
          strongSignal:
            "Aday, yanlış pozitif ve yanlış negatif ayrımını veri kaynaklarıyla eşler.",
          weakSignal: "Aday kabul ölçütlerini belirsiz bırakır.",
          disqualifyingError:
            "Aday ölçütleri sadece 'test geçti' ifadesine indirger.",
        },
      ],
    },
  ];
}

function expectedFindings(): AiWorkPackOutput["expectedFindings"] {
  return [
    {
      id: "ef-1",
      description:
        "Aralıklı başarısızlık, API ve WebSocket güncel veri üretse bile UI'nın kısa süreli eski cache değerini göstermesiyle ilişkili olabilir.",
      derivationMode: "diagnose",
      requiredEvidenceRefs: [
        { artifactId: MAVI_QA_RUNTIME_LOG_ID, fieldId: "message" },
        { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "cacheState" },
        { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "uiBerthId" },
      ],
      requiredRuleIds: ["br-1", "br-3"],
      candidateVisible: false,
    },
    {
      id: "ef-2",
      description:
        "Mevcut Playwright kontrolü, sabit bekleme ve metin tabanlı doğrulamaya dayandığı için zamanlama değişimlerine hassas olabilir.",
      derivationMode: "validate",
      requiredEvidenceRefs: [
        { artifactId: MAVI_QA_PLAYWRIGHT_SOURCE_ID, fieldId: "code" },
        { artifactId: MAVI_QA_RUN_RESULTS_ID, fieldId: "environment" },
      ],
      requiredRuleIds: ["br-2"],
      candidateVisible: false,
    },
  ];
}

function output(mode: MaviLimanQaFixtureMode): AiWorkPackOutput {
  return {
    packageTitle: "Rıhtım değişikliği akışında kalıcı doğrulama tasarımı",
    scenarioFormat: "Debugging / root cause",
    durationMinutes: 45,
    syntheticDataNotice:
      "Bu çalışma paketindeki operasyon, API, log ve test verilerinin tamamı sentetiktir.",
    candidateBrief: {
      problem:
        "Gece operasyonlarında yapılan bir rıhtım ataması değişikliğinde, aynı akış bazen güncel rıhtım bilgisini gösterirken bazen önceki değeri gösteriyor. REST API, WebSocket ve web arayüzü aynı değişiklikten etkileniyor; CI ortamında testler aralıklı başarısız oluyor.",
      task:
        "Mevcut davranışlardan yola çıkarak, hatanın en az riskli biçimde nasıl izole edileceğini, hangi kanıtların ürün davranışı ile test davranışını ayıracağını ve kalıcı doğrulama yaklaşımını nasıl tasarlayacağınızı açıklayın.",
      expectedDeliverables: [
        "Kök neden adaylarını önceliklendirilmiş şekilde ayıran bir analiz",
        "Ürün davranışı ile test davranışını ayıracak kanıt listesi",
        "Kalıcı doğrulama yaklaşımı ve doğrulama adımları",
      ],
    },
    businessRules: [
      {
        id: "br-1",
        description:
          "Rıhtım ataması değişikliği aynı işlem içinde REST API güncellemesi, WebSocket yayını ve web arayüzü yansıtmasını tetikler.",
        sourceType: "ai_proposed",
        value: true,
        unit: null,
        scope: "scenario",
        rationale:
          "Senaryo bağlamındaki akışın çok katmanlı güncelleme içermesi, adayın veri akışı ve zamanlama etkilerini ayırabilmesini gerektirir.",
        candidateVisible: false,
        sourceRefIds: [],
      },
      {
        id: "br-2",
        description:
          "CI ortamındaki başarısızlık aralıklıdır ve sabit bekleme süresini artırmak tek başına çözüm değildir.",
        sourceType: "ai_proposed",
        value: true,
        unit: null,
        scope: "scenario",
        rationale:
          "Adayın test-tasarımı ile ürün davranışını ayırmasını zorunlu kılar; yalnız zaman artırma önerisini yeterli kılmaz.",
        candidateVisible: false,
        sourceRefIds: [],
      },
      {
        id: "br-3",
        description:
          "Kanıtlar API yanıtı, WebSocket olay sırası, istemci cache durumu ve ekran güncelleme anı arasında tutarsızlık olabileceğini gösterir.",
        sourceType: "ai_proposed",
        value: true,
        unit: null,
        scope: "scenario",
        rationale:
          "Adayın odaklanması gereken gözlemsel eksenleri sınırlar ve kök neden analizi için veri kaynaklarını belirler.",
        candidateVisible: false,
        sourceRefIds: [],
      },
      {
        id: "br-4",
        description:
          "Çözüm, güncel değer doğrulamasında ürün davranışı ile test davranışını birbirinden ayıran kanıt temelli bir yaklaşım içermelidir.",
        sourceType: "ai_proposed",
        value: true,
        unit: null,
        scope: "scenario",
        rationale:
          "Bu yaklaşım senaryo görevini tanımlar; adayın test güvenilirliği ve izole etme mantığını göstermesi beklenir.",
        candidateVisible: false,
        sourceRefIds: [],
      },
    ],
    artifacts: [
      apiContractArtifact(mode),
      runtimeLogArtifact(mode),
      playwrightSourceArtifact(mode),
      runResultsArtifact(mode),
    ],
    questions: questions(mode),
    ownershipPrompts: [
      {
        id: "op-1",
        title: "Öncelikli inceleme alanı",
        prompt:
          "Bu akışta önce hangi veri kaynağını ve hangi zamanlama ilişkisini incelersiniz?",
        evidenceHint:
          "API, WebSocket ve UI gözlemlerinin birlikte okunması beklenir.",
        relevantArtifactIds: [
          MAVI_QA_API_CONTRACT_ID,
          MAVI_QA_RUNTIME_LOG_ID,
          MAVI_QA_RUN_RESULTS_ID,
        ],
      },
      {
        id: "op-2",
        title: "Test güvenilirliği sinyali",
        prompt:
          "Test kodundaki hangi parça, kararlılık problemi olasılığını düşündürür?",
        evidenceHint:
          "Bekleme ve UI metin kontrolü birlikte değerlendirilmelidir.",
        relevantArtifactIds: [
          MAVI_QA_PLAYWRIGHT_SOURCE_ID,
          MAVI_QA_RUN_RESULTS_ID,
        ],
      },
    ],
    expectedFindings: expectedFindings(),
    hiddenEvaluator: {
      strongSignals: [
        "Aday, ürün ve test davranışını ayırmak için çoklu kaynak korelasyonu kurar.",
        "Aday, sabit timeout yerine daha dayanıklı doğrulama sinyali önerir.",
        "Aday, CI/local farkını ve cache etkisini birlikte değerlendirir.",
      ],
      weakSignals: [
        "Aday yalnızca timeout uzatmayı tekrarlar.",
        "Aday tek bir kanıta dayanır.",
        "Aday önerisini doğrulama planı olmadan bırakır.",
      ],
      disqualifyingErrors: [
        "Aday kök neden kanıtı olmadan kesin sonuç yazar.",
        "Aday mevcut test kodunu incelemeden çözüm tarif eder.",
        "Aday doğrulamayı yalnızca bekleme süresi artırımıyla sınırlar.",
      ],
    },
    allowedAssumptions: [
      "CI ve local ortamlar arasında zamanlama farkı olabilir.",
      "WebSocket olayları ile UI güncellemesi arasında kısa bir gecikme olabilir.",
      "İstemci cache'i bazı çalıştırmalarda eski değeri kısa süre gösterebilir.",
    ],
    forbiddenConcepts: [
      "Gerçek müşteri adı",
      "Gerçek URL",
      "Gerçek kimlik bilgisi",
      "Üretim sırrı",
      "Tam çözüm kodu",
      "Post-fix başarı logları",
      "Hazır kabul testi",
    ],
  };
}

export function buildMaviLimanQaP21Fixture() {
  return {
    input: buildMaviLimanQaP21Input(),
    initial: output("initial"),
    capturedFailedRepair: output("captured_failed_repair"),
    corrected: output("corrected"),
  };
}
