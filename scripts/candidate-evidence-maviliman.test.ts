import assert from "node:assert/strict";
import { resolveAssessmentTaskClass } from "../lib/assessment-work-mode-resolver";
import {
  applyAiWorkPackQuestionEvidenceClosure,
  canonicalizeAiWorkPackLogicalEvidence,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  resolveCandidateEvidenceBudgetForWorkPack,
  validateAiWorkPackCandidateArtifactBoundary,
  validateAiWorkPackCandidateEvidence,
  validateAiWorkPackEvaluationApproachMaterial,
  validateAiWorkPackEvaluatorIntegrity,
  validateAiWorkPackPrimaryContent,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  buildEvaluationApproachSnapshot,
  materialContractForEvaluationApproach,
} from "../lib/evaluation-approach-material-contract";
import {
  validateScenarioWorkPack,
  type ScenarioDataPackBuildInput,
} from "../lib/scenario-work-pack";
import {
  artifactContent,
  artifactRow,
  buildAiWorkPackTestInput,
} from "./scenario-work-pack-ai-fixtures";

const SOURCE_ID = "MAVI_01_CURRENT_SOURCE";
const DESKTOP_ID = "MAVI_RAW_DESKTOP";
const TABLET_ID = "MAVI_RAW_TABLET";
const PAIRED_RENDER_ID = "MAVI_02_PAIRED_RENDER";
const TRACE_ID = "MAVI_03_RAW_TRACE";
const FAILING_TEST_ID = "MAVI_04_FAILING_TEST";
const TABLE_ID = "MAVI_05_OPERATION_TABLE";
const STATE_SUMMARY_ID = "MAVI_06_STATE_SUMMARY";
const COMPONENT_SUMMARY_ID = "MAVI_07_COMPONENT_SUMMARY";

const EXPECTED_FINAL_ARTIFACT_IDS = [
  SOURCE_ID,
  PAIRED_RENDER_ID,
  TRACE_ID,
  FAILING_TEST_ID,
] as const;

type AiArtifact = AiWorkPackOutput["artifacts"][number];
type AiQuestion = AiWorkPackOutput["questions"][number];

function maviInput(): ScenarioDataPackBuildInput {
  const evaluationApproach = buildEvaluationApproachSnapshot("code_review");
  assert.ok(evaluationApproach);
  return buildAiWorkPackTestInput({
    jobAnalysisId: "job_maviliman_p2_exact",
    selectedScenarioId: "scenario_maviliman_p2_exact",
    selectedScenarioTitle: "Özellik geliştirme",
    scenarioDifficulty: "Orta",
    assessmentDurationMinutes: 75,
    requiredQuestionCount: 3,
    generationKey: "job_maviliman_p2_exact:selected",
    roleFamily: "Frontend",
    scenarioType: "Özellik geliştirme",
    jobTitle: "Mid Frontend Developer",
    companyContext:
      "MaviLiman sentetik liman operasyon ekranlarını React, TypeScript ve Playwright ile geliştirir.",
    problemContext:
      "Aynı sentetik operasyon kaydı masaüstü ve tablet görünümünde farklı güncel durum değerleri gösteriyor.",
    candidateTask:
      "Mevcut React/TypeScript uygulamasını ve ham teknik kanıtları inceleyip davranışı, kanıt sınırını ve doğrulama sırasını açıklayın.",
    reportedProblems: [
      "OP-1842 masaüstü ve tablet görünümünde farklı durum değerleri gösteriyor.",
      "Responsive doğrulama testi mevcut gözlemde başarısız oluyor.",
    ],
    seniority: "Mid",
    measuredSkillAreas: [
      "React ve TypeScript code review",
      "Responsive UI evidence analysis",
      "API ve state trace diagnosis",
      "Frontend validation prioritization",
    ],
    testedSkills: ["React", "TypeScript", "Code review", "Playwright"],
    supportingSkills: ["Accessibility", "Technical communication"],
    evaluationApproach,
    selectedScenarioSnapshot: {
      evaluationTaskClass: "review_critique_validate",
      presentation: "Özellik geliştirme",
    },
    materialContract: materialContractForEvaluationApproach(
      evaluationApproach
    ),
    approvedEvaluationPlanHash: "mavi_p2_plan_hash",
    approvedJobContextHash: "mavi_p2_job_hash",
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
  referencedEntityIds?: string[];
  referencedFieldIds?: string[];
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
    referencedEntityIds: input.referencedEntityIds ?? ["operation_OP_1842"],
    referencedFieldIds: input.referencedFieldIds ?? [],
    referencedMetricIds: [],
    referencedRuleIds: [],
  };
}

function currentSourceArtifact(): AiArtifact {
  return artifact({
    id: SOURCE_ID,
    type: "source_code",
    assessmentRole: "existing_artifact_to_review",
    subtype: "current_react_typescript",
    title: "Mevcut OperationStatusCard TSX",
    candidateDescription:
      "İncelenecek mevcut React/TypeScript operasyon durum kartı uygulaması.",
    mimeType: "text/typescript",
    fileName: "OperationStatusCard.tsx",
    content: artifactContent({
      language: "typescript",
      code: [
        "type Props = { operationId: string; desktopStatus: string; tabletStatus: string; viewport: 'desktop' | 'tablet' };",
        "export function OperationStatusCard(props: Props) {",
        "  const visibleStatus = props.viewport === 'tablet' ? props.tabletStatus : props.desktopStatus;",
        "  return <button data-operation-id={props.operationId} aria-expanded={false}>{visibleStatus}</button>;",
        "}",
      ].join("\n"),
      notes: [],
    }),
    referencedFieldIds: ["language", "code"],
  });
}

function screenArtifact(input: {
  id: string;
  device: string;
  fileName: string;
  visibleElements: string[];
}): AiArtifact {
  return artifact({
    id: input.id,
    type: "screen_mock",
    assessmentRole: "current_state_evidence",
    subtype: "current_responsive_render",
    title: `${input.device} güncel operasyon görünümü`,
    candidateDescription:
      "OP-1842 için sentetik viewport, DOM, ARIA ve durum değerlerinin güncel yakalaması.",
    fileName: input.fileName,
    content: artifactContent({
      device: input.device,
      screenName: "Operation status detail",
      context: "2026-07-18T10:14:08Z anındaki sentetik güncel render.",
      visibleElements: input.visibleElements,
      annotations: [],
      problems: [],
      accessibilityNotes: [],
      microcopyNotes: [],
    }),
    referencedFieldIds: [
      "device",
      "screenName",
      "context",
      "visibleElements",
    ],
  });
}

function desktopArtifact(): AiArtifact {
  return screenArtifact({
    id: DESKTOP_ID,
    device: "desktop",
    fileName: "maviliman-desktop-render.json",
    visibleElements: [
      "viewport=1440x900",
      "operationId=OP-1842",
      "statusBadge=BERTH_CHANGED",
      "eventTimestamp=2026-07-18T10:14:08Z",
      "aria-expanded=false",
      "detailsRegion=visible",
    ],
  });
}

function tabletArtifact(): AiArtifact {
  return screenArtifact({
    id: TABLET_ID,
    device: "tablet",
    fileName: "maviliman-tablet-render.json",
    visibleElements: [
      "viewport=768x1024",
      "operationId=OP-1842",
      "statusBadge=ARRIVAL_PENDING",
      "eventTimestamp=2026-07-18T10:14:08Z",
      "aria-expanded=false",
      "detailsRegion=clipped-after-620px",
    ],
  });
}

function pairedRenderArtifact(): AiArtifact {
  return screenArtifact({
    id: PAIRED_RENDER_ID,
    device: "desktop/tablet",
    fileName: "maviliman-paired-responsive-render.json",
    visibleElements: [
      "desktop viewport=1440x900 operationId=OP-1842 statusBadge=BERTH_CHANGED eventTimestamp=2026-07-18T10:14:08Z aria-expanded=false detailsRegion=visible",
      "tablet viewport=768x1024 operationId=OP-1842 statusBadge=ARRIVAL_PENDING eventTimestamp=2026-07-18T10:14:08Z aria-expanded=false detailsRegion=clipped-after-620px",
    ],
  });
}

function rawTraceArtifact(): AiArtifact {
  return artifact({
    id: TRACE_ID,
    type: "logs",
    assessmentRole: "raw_failure_evidence",
    subtype: "api_state_event_trace",
    title: "Ham API, state ve event trace",
    candidateDescription:
      "OP-1842 için sentetik request, response, store transition ve event sırası.",
    fileName: "maviliman-operation-trace.json",
    content: artifactContent({
      logLines: [
        {
          timestamp: "2026-07-18T10:14:08.101Z",
          level: "INFO",
          message:
            "GET /api/operations/OP-1842/status?platform=desktop -> 200 status=BERTH_CHANGED eventTimestamp=2026-07-18T10:14:08Z",
          correlationId: "CORR-DESKTOP-1842",
        },
        {
          timestamp: "2026-07-18T10:14:08.219Z",
          level: "INFO",
          message:
            "GET /api/operations/OP-1842/status?platform=tablet -> 200 status=ARRIVAL_PENDING eventTimestamp=2026-07-18T10:14:08Z",
          correlationId: "CORR-TABLET-1842",
        },
        {
          timestamp: "2026-07-18T10:14:08.225Z",
          level: "DEBUG",
          message:
            "event=STATUS_RECEIVED operationId=OP-1842 stateBefore=LOADING stateAfter=READY platform=tablet",
          correlationId: "CORR-TABLET-1842",
        },
      ],
    }),
    referencedFieldIds: [
      "logLines",
      "timestamp",
      "message",
      "correlationId",
    ],
  });
}

function failingTestArtifact(): AiArtifact {
  return artifact({
    id: FAILING_TEST_ID,
    type: "repro_observation",
    assessmentRole: "raw_failure_evidence",
    subtype: "failing_responsive_validation",
    title: "Başarısız responsive doğrulama kanıtı",
    candidateDescription:
      "OP-1842 için çalıştırılmış sentetik failing assertion girdisi ve gözlenen değerler.",
    fileName: "OperationStatusCard.spec.json",
    content: artifactContent({
      reproObservations: [
        {
          observationId: "responsive-status-OP-1842",
          input:
            "desktop=BERTH_CHANGED, tablet=ARRIVAL_PENDING, eventTimestamp=2026-07-18T10:14:08Z",
          steps: [
            "Masaüstü ve tablet viewportlarını aynı eventTimestamp ile render et.",
            "Her görünümdeki durum rozetini ham API status değeriyle karşılaştır.",
          ],
          observedBehavior:
            "Masaüstü rozeti BERTH_CHANGED, tablet rozeti ARRIVAL_PENDING değerini gösterdi ve assertion OperationStatusCard.spec.tsx:48 üzerinde başarısız oldu.",
          environment: "sentetik desktop ve tablet viewportları",
          expectedBehavior:
            "Her viewport kendi API status değerini ve aynı eventTimestamp değerini görünür DOM içinde taşır.",
          sourceRef: "OperationStatusCard.spec.tsx:48",
          notes:
            "Observed assertion failure at OperationStatusCard.spec.tsx:48; desktop badge BERTH_CHANGED, tablet badge ARRIVAL_PENDING.",
        },
      ],
    }),
    referencedFieldIds: ["reproObservations", "observedBehavior"],
  });
}

function operationTableArtifact(): AiArtifact {
  return artifact({
    id: TABLE_ID,
    type: "data_table",
    assessmentRole: "current_state_evidence",
    subtype: "platform_status_rows",
    title: "Platform durum satırları",
    candidateDescription:
      "Render ve trace içindeki aynı sentetik OP-1842 değerlerinin satır görünümü.",
    fileName: "maviliman-platform-statuses.json",
    content: artifactContent({
      tableName: "operation_platform_statuses",
      columns: [
        { id: "operation_id", label: "Operation ID", description: "Sentetik kayıt kimliği." },
        { id: "platform", label: "Platform", description: "Render platformu." },
        { id: "status", label: "Status", description: "Ham API durum değeri." },
        { id: "event_timestamp", label: "Event timestamp", description: "Ham olay zamanı." },
      ],
      rows: [
        artifactRow({
          operation_id: "OP-1842",
          platform: "desktop",
          status: "BERTH_CHANGED",
          event_timestamp: "2026-07-18T10:14:08Z",
        }),
        artifactRow({
          operation_id: "OP-1842",
          platform: "tablet",
          status: "ARRIVAL_PENDING",
          event_timestamp: "2026-07-18T10:14:08Z",
        }),
      ],
    }),
    referencedFieldIds: [
      "operation_id",
      "platform",
      "status",
      "event_timestamp",
    ],
  });
}

function stateSummaryArtifact(): AiArtifact {
  return artifact({
    id: STATE_SUMMARY_ID,
    type: "state_cards",
    assessmentRole: "current_state_evidence",
    subtype: "platform_state_summary",
    title: "Platform state kartları",
    candidateDescription:
      "Aynı güncel render değerlerinin state-card biçimindeki sentetik kaydı.",
    fileName: "maviliman-state-cards.json",
    content: artifactContent({
      states: [],
      stateCards: [
        {
          stateName: "OP-1842 desktop",
          platform: "desktop",
          currentBehavior:
            "statusBadge=BERTH_CHANGED eventTimestamp=2026-07-18T10:14:08Z aria-expanded=false",
          issue: null,
          userImpact: null,
          designDecisionNeeded: null,
        },
        {
          stateName: "OP-1842 tablet",
          platform: "tablet",
          currentBehavior:
            "statusBadge=ARRIVAL_PENDING eventTimestamp=2026-07-18T10:14:08Z aria-expanded=false",
          issue: null,
          userImpact: null,
          designDecisionNeeded: null,
        },
      ],
    }),
    referencedFieldIds: ["stateCards", "stateName", "currentBehavior"],
  });
}

function componentSummaryArtifact(): AiArtifact {
  return artifact({
    id: COMPONENT_SUMMARY_ID,
    type: "component_audit",
    assessmentRole: "current_state_evidence",
    subtype: "current_component_variants",
    title: "OperationStatusCard current variants",
    candidateDescription:
      "Aynı güncel DOM ve status değerlerinin component-variant biçimindeki sentetik kaydı.",
    fileName: "maviliman-component-variants.json",
    content: artifactContent({
      componentAudits: [
        {
          componentName: "OperationStatusCard",
          currentVariants: [
            "desktop OP-1842 BERTH_CHANGED aria-expanded=false",
            "tablet OP-1842 ARRIVAL_PENDING aria-expanded=false",
          ],
          inconsistency: null,
          designSystemDecision: null,
          accessibilityImpact: null,
          reuseRule: null,
        },
      ],
    }),
    referencedFieldIds: ["componentName", "currentVariants"],
  });
}

function question(input: {
  id: "Q1" | "Q2" | "Q3";
  title: string;
  phase: AiQuestion["phase"];
  prompt: string;
  responseMode: AiQuestion["responseMode"];
  requiredParts: string[];
  estimatedMinutes: number;
  measuredCapabilityId: string;
  criterionId: string;
  evidenceRefs: Array<{ artifactId: string; fieldId: string }>;
  referencedArtifactIds: string[];
  strongSignal: string;
  weakSignal: string;
  disqualifyingError: string;
}): AiQuestion {
  return {
    id: input.id,
    title: input.title,
    phase: input.phase,
    prompt: input.prompt,
    responseMode: input.responseMode,
    requiredParts: input.requiredParts,
    required: true,
    estimatedMinutes: input.estimatedMinutes,
    referencedArtifactIds: input.referencedArtifactIds,
    referencedEvidenceIds: [],
    measuredCapabilityIds: [input.measuredCapabilityId],
    rubricCriteria: [
      {
        id: input.criterionId,
        capabilityId: input.measuredCapabilityId,
        evidenceRefs: input.evidenceRefs,
        strongSignal: input.strongSignal,
        weakSignal: input.weakSignal,
        disqualifyingError: input.disqualifyingError,
      },
    ],
  };
}

function questions(mode: "initial" | "repaired"): AiWorkPackOutput["questions"] {
  const repaired = mode === "repaired";
  return [
    question({
      id: "Q1",
      title: "Mevcut TSX ve render incelemesi",
      phase: "analysis",
      prompt:
        "Mevcut OperationStatusCard TSX artifactini ve güncel render kanıtını review edin; status ile ARIA davranışını kanıt alanlarıyla açıklayın.",
      responseMode: "code_and_explanation",
      requiredParts: ["kaynak satırı", "render kanıtı", "davranış açıklaması"],
      estimatedMinutes: 25,
      measuredCapabilityId: "frontend_code_review",
      criterionId: "Q1-current-source-review",
      referencedArtifactIds: repaired
        ? [SOURCE_ID, PAIRED_RENDER_ID]
        : [
            SOURCE_ID,
            DESKTOP_ID,
            TABLET_ID,
            STATE_SUMMARY_ID,
            COMPONENT_SUMMARY_ID,
          ],
      evidenceRefs: repaired
        ? [
            { artifactId: SOURCE_ID, fieldId: "code" },
            { artifactId: PAIRED_RENDER_ID, fieldId: "visibleElements" },
          ]
        : [
            { artifactId: SOURCE_ID, fieldId: "code" },
            { artifactId: DESKTOP_ID, fieldId: "visibleElements" },
          ],
      strongSignal:
        "Aday TSX status seçimini ve ARIA değerini kaynak satırı ile render alanına bağlar.",
      weakSignal:
        "Aday yalnız genel frontend yorumu verir ve mevcut kaynak satırını kullanmaz.",
      disqualifyingError:
        "Aday yeni bir uygulamayı candidate-visible TSX kodunun mevcut davranışı gibi sunar.",
    }),
    question({
      id: "Q2",
      title: "Platform kanıtı ve event sırası",
      phase: "diagnosis",
      prompt:
        "OP-1842 masaüstü ve tablet gözlemlerini ham API/state/event trace ile karşılaştırıp hangi sonucun doğrudan kanıtlandığını açıklayın.",
      responseMode: "diagnosis_and_recommendation",
      requiredParts: ["platform karşılaştırması", "trace referansı", "kanıt sınırı"],
      estimatedMinutes: 25,
      measuredCapabilityId: "responsive_trace_diagnosis",
      criterionId: "Q2-platform-trace-evidence",
      referencedArtifactIds: repaired
        ? [PAIRED_RENDER_ID, TRACE_ID]
        : [
            DESKTOP_ID,
            TABLET_ID,
            TRACE_ID,
            TABLE_ID,
            STATE_SUMMARY_ID,
            COMPONENT_SUMMARY_ID,
          ],
      evidenceRefs: repaired
        ? [
            { artifactId: PAIRED_RENDER_ID, fieldId: "visibleElements" },
            { artifactId: TRACE_ID, fieldId: "message" },
          ]
        : [
            { artifactId: TRACE_ID, fieldId: "message" },
            { artifactId: TABLE_ID, fieldId: "status" },
          ],
      strongSignal:
        "Aday platform değerlerini correlation ID ve event timestamp sırasıyla sınırlar.",
      weakSignal:
        "Aday ham trace satırını göstermeden kesin teknik sonuç bildirir.",
      disqualifyingError:
        "Aday uydurma bir zaman damgasını platform durum sırası kanıtı olarak kullanır.",
    }),
    question({
      id: "Q3",
      title: "Frontend doğrulama sırası",
      phase: "validation",
      prompt:
        "Failing test, render ve trace girdileriyle ilk frontend doğrulama adımlarını ve gözlenebilir başarı koşullarını önceliklendirin.",
      responseMode: "test_plan",
      requiredParts: ["ilk doğrulama", "failing assertion", "başarı koşulu"],
      estimatedMinutes: 25,
      measuredCapabilityId: "frontend_validation_prioritization",
      criterionId: "Q3-failing-test-evidence",
      referencedArtifactIds: repaired
        ? [PAIRED_RENDER_ID, TRACE_ID, FAILING_TEST_ID]
        : [
            DESKTOP_ID,
            TABLET_ID,
            TRACE_ID,
            FAILING_TEST_ID,
            TABLE_ID,
            STATE_SUMMARY_ID,
          ],
      evidenceRefs: repaired
        ? [
            { artifactId: FAILING_TEST_ID, fieldId: "observedBehavior" },
            { artifactId: TRACE_ID, fieldId: "message" },
          ]
        : [
            { artifactId: FAILING_TEST_ID, fieldId: "observedBehavior" },
            { artifactId: TRACE_ID, fieldId: "message" },
          ],
      strongSignal:
        "Aday failing assertion girdisini ham trace ile ilişkilendirip doğrulama sırasını gerekçelendirir.",
      weakSignal:
        "Aday mevcut failing test girdisini kullanmadan genel test başlıkları sıralar.",
      disqualifyingError:
        "Aday sentetik failing test girdisini başarılı çalışma sonucu olarak raporlar.",
    }),
  ];
}

function expectedFindings(
  mode: "initial" | "repaired"
): AiWorkPackOutput["expectedFindings"] {
  const repaired = mode === "repaired";
  return [
    {
      id: "F1-source-render-grounding",
      description:
        "Değerlendirme, adayın implementasyon okumasını görünür kaynak ve render alanlarıyla temellendirmesini bekler.",
      derivationMode: "explain",
      requiredEvidenceRefs: repaired
        ? [
            { artifactId: SOURCE_ID, fieldId: "code" },
            { artifactId: PAIRED_RENDER_ID, fieldId: "visibleElements" },
          ]
        : [
            { artifactId: SOURCE_ID, fieldId: "code" },
            { artifactId: DESKTOP_ID, fieldId: "visibleElements" },
          ],
      requiredRuleIds: [],
      candidateVisible: false,
    },
    {
      id: "F2-trace-validation-grounding",
      description:
        "Değerlendirme, teknik iddiaların görünür alan kimlikleri ve yeniden kontrol sırasıyla temellendirilmesini bekler.",
      derivationMode: "validate",
      requiredEvidenceRefs: [
        { artifactId: TRACE_ID, fieldId: "message" },
        { artifactId: FAILING_TEST_ID, fieldId: "observedBehavior" },
      ],
      requiredRuleIds: [],
      candidateVisible: false,
    },
  ];
}

function workPack(mode: "initial" | "repaired"): AiWorkPackOutput {
  const repaired = mode === "repaired";
  return {
    packageTitle: "MaviLiman frontend code-review çalışma paketi",
    scenarioFormat: "Özellik geliştirme",
    durationMinutes: 75,
    syntheticDataNotice:
      "Bu çalışma paketindeki şirket, operasyon, kod, render ve event verileri sentetiktir.",
    candidateBrief: {
      problem:
        "OP-1842 aynı zaman damgasında masaüstü ve tablet görünümünde farklı durum değerleri gösteriyor.",
      task:
        "Mevcut TSX uygulamasını ve ham teknik kanıtları inceleyip davranışı, kanıt sınırını ve doğrulama sırasını açıklayın.",
      expectedDeliverables: [
        "Kaynak kod ve render incelemesi",
        "Platform evidence karşılaştırması",
        "Öncelikli frontend doğrulama planı",
      ],
    },
    businessRules: [],
    artifacts: repaired
      ? [
          currentSourceArtifact(),
          pairedRenderArtifact(),
          rawTraceArtifact(),
          failingTestArtifact(),
        ]
      : [
          currentSourceArtifact(),
          desktopArtifact(),
          tabletArtifact(),
          rawTraceArtifact(),
          failingTestArtifact(),
          operationTableArtifact(),
          stateSummaryArtifact(),
          componentSummaryArtifact(),
        ],
    questions: questions(mode),
    ownershipPrompts: [
      {
        id: "MAVI-O1",
        title: "Kararı değiştiren kanıt",
        prompt:
          "İlk yorumunu değiştirecek candidate-visible artifact ve alan kimliğini belirtin.",
        evidenceHint:
          "Kaynak, render, trace veya failing test içindeki doğrudan alanı kullanın.",
        relevantArtifactIds: repaired
          ? [...EXPECTED_FINAL_ARTIFACT_IDS]
          : [
              SOURCE_ID,
              DESKTOP_ID,
              TABLET_ID,
              TRACE_ID,
              FAILING_TEST_ID,
              TABLE_ID,
              STATE_SUMMARY_ID,
              COMPONENT_SUMMARY_ID,
            ],
      },
    ],
    expectedFindings: expectedFindings(mode),
    hiddenEvaluator: {
      strongSignals: [
        "Aday kaynak, render ve trace referanslarını aynı iddia içinde ayırt eder.",
        "Aday doğrulama sırasını gözlenebilir assertion girdileriyle gerekçelendirir.",
      ],
      weakSignals: [
        "Aday yalnız artifact başlıklarını tekrarlar ve alan kanıtı sunmaz.",
        "Aday platform gözlemlerini retest adımına bağlamaz.",
      ],
      disqualifyingErrors: [
        "Aday candidate-visible pakette bulunmayan üretim sonucunu kesin gerçek olarak sunar.",
      ],
    },
    allowedAssumptions: [
      "OP-1842 ve bütün teknik kayıtlar yalnız sentetik değerlendirme verisidir.",
    ],
    forbiddenConcepts: [
      "Gerçek liman operasyon kaydı",
      "Gizli evaluator rubric",
      "Üretimde doğrulanmış root cause",
    ],
  };
}

function assertAuthoritativeBudget(input: ScenarioDataPackBuildInput) {
  const taskClass = resolveAssessmentTaskClass({
    evaluationApproach: input.evaluationApproach,
    selectedScenarioSnapshot: input.selectedScenarioSnapshot,
    candidateTask: input.candidateTask,
    scenarioType: input.scenarioType,
    packageTitle: input.selectedScenarioTitle,
    measuredSkillAreas: input.measuredSkillAreas,
    testedSkills: input.testedSkills,
    supportingSkills: input.supportingSkills,
  });
  assert.equal(taskClass.taskClass, "review_critique_validate");

  const budget = resolveCandidateEvidenceBudgetForWorkPack(input);
  assert.equal(budget.profileId, "balanced");
  assert.equal(budget.targetCoreArtifacts, 4);
  assert.equal(budget.maximumCoreArtifacts, 4);
  assert.equal(budget.maximumCandidateVisibleArtifacts, 4);
  assert.deepEqual(budget.requiredEvidenceModalities, ["source_code"]);
}

function assertInitialFailsOnlyAtP2(
  input: ScenarioDataPackBuildInput,
  initial: AiWorkPackOutput
) {
  assert.equal(initial.artifacts.length, 8);
  assert.equal(validateAiWorkPackPrimaryContent(initial).ok, true);
  const material = validateAiWorkPackEvaluationApproachMaterial(input, initial);
  assert.equal(
    material.ok,
    true,
    material.issues.map((issue) => issue.code).join(", ")
  );
  const boundary = validateAiWorkPackCandidateArtifactBoundary(input, initial);
  assert.equal(
    boundary.ok,
    true,
    JSON.stringify(boundary.issues, null, 2)
  );
  assert.equal(boundary.projection.artifacts.length, 8);
  const evaluator = validateAiWorkPackEvaluatorIntegrity(
    input,
    initial,
    boundary.projection
  );
  assert.equal(
    evaluator.ok,
    true,
    evaluator.issues.map((issue) => issue.code).join(", ")
  );

  const evidence = validateAiWorkPackCandidateEvidence(
    input,
    initial,
    boundary.projection
  );
  assert.equal(evidence.ok, false);
  const codes = new Set(evidence.issues.map((issue) => issue.code));
  assert.ok(codes.has("CANDIDATE_EVIDENCE_BUDGET_EXCEEDED"));
  assert.ok(codes.has("CANDIDATE_EVIDENCE_ABSOLUTE_MAX_EXCEEDED"));
  assert.ok(
    codes.has("ARTIFACT_SEMANTIC_REDUNDANCY"),
    "the repeated MaviLiman summary shapes must be detected semantically"
  );
}

function assertRepairedProviderOutputIsExactlyValid(
  input: ScenarioDataPackBuildInput,
  repaired: AiWorkPackOutput
) {
  const material = validateAiWorkPackEvaluationApproachMaterial(input, repaired);
  assert.equal(
    material.ok,
    true,
    material.issues.map((issue) => issue.code).join(", ")
  );
  const boundary = validateAiWorkPackCandidateArtifactBoundary(input, repaired);
  assert.equal(boundary.ok, true, JSON.stringify(boundary.issues, null, 2));
  const evaluator = validateAiWorkPackEvaluatorIntegrity(
    input,
    repaired,
    boundary.projection
  );
  assert.equal(evaluator.ok, true, JSON.stringify(evaluator.issues, null, 2));
  const evidence = validateAiWorkPackCandidateEvidence(
    input,
    repaired,
    boundary.projection
  );
  assert.equal(evidence.ok, true, JSON.stringify(evidence.issues, null, 2));
  assert.deepEqual(evidence.plan.coreArtifactIds, [
    ...EXPECTED_FINAL_ARTIFACT_IDS,
  ]);
  assert.deepEqual(evidence.plan.supportingArtifactIds, []);
  assert.deepEqual(evidence.plan.redundantArtifactIds, []);
}

function assertEvaluatorRefsRemainValid(
  generated: Awaited<ReturnType<typeof generateScenarioDataPack>>,
  input: ScenarioDataPackBuildInput
) {
  const validation = validateScenarioWorkPack(
    generated.publicPack,
    generated.evaluatorPack,
    {
      evaluationApproach: input.evaluationApproach,
      materialContract: input.materialContract,
      trustedEvaluatorSourceLedger: [],
    }
  );
  assert.equal(validation.ok, true, validation.errors.join("; "));

  const sectionsById = new Map(
    generated.publicPack.answerSections.map((section) => [section.id, section])
  );
  const visibleFieldsByArtifactId = new Map(
    generated.evaluatorPack.artifactEvidenceMap.map((entry) => [
      entry.artifactId,
      new Set(entry.visibleFieldIds),
    ])
  );
  for (const rubric of generated.evaluatorPack.answerSectionRubric) {
    const section = sectionsById.get(rubric.answerSectionId);
    assert.ok(section);
    for (const criterion of rubric.criteria) {
      for (const ref of criterion.evidenceRefs) {
        assert.ok(section.relevantArtifactIds.includes(ref.artifactId));
        assert.ok(visibleFieldsByArtifactId.get(ref.artifactId)?.has(ref.fieldId));
      }
    }
  }
  for (const finding of generated.evaluatorPack.expectedFindings) {
    for (const ref of finding.requiredEvidenceRefs) {
      assert.ok(visibleFieldsByArtifactId.get(ref.artifactId)?.has(ref.fieldId));
    }
  }
}

async function exactMaviLimanUsesOneSharedSimplificationRepair() {
  const input = maviInput();
  const initial = workPack("initial");
  const repaired = workPack("repaired");
  assertAuthoritativeBudget(input);
  assertInitialFailsOnlyAtP2(input, initial);
  assertRepairedProviderOutputIsExactlyValid(input, repaired);

  const calls: Array<{
    repairInstructions?: string[];
    repairSourceOutput?: AiWorkPackOutput;
  }> = [];
  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
      WORK_PACK_VALIDATION_MODE: "strict",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      calls.push({
        repairInstructions: options.repairInstructions,
        repairSourceOutput: options.repairSourceOutput,
      });
      const output = calls.length === 1 ? initial : repaired;
      return { ok: true as const, output, rawOutput: output };
    },
  });

  assert.equal(calls.length, 2, "one generation plus one shared repair");
  assert.equal(calls[0]?.repairInstructions, undefined);
  assert.deepEqual(
    calls[1]?.repairSourceOutput,
    applyAiWorkPackQuestionEvidenceClosure(
      input,
      canonicalizeAiWorkPackLogicalEvidence(input, initial).workPack
    ).workPack
  );
  const repairPrompt = calls[1]?.repairInstructions?.join("\n") ?? "";
  assert.match(repairPrompt, /CANDIDATE_EVIDENCE_BUDGET_EXCEEDED/);
  assert.match(repairPrompt, /absolute maximum=6/);
  assert.match(repairPrompt, /Do not mechanically attach an unused artifact/);

  assert.equal(generated.validation.ok, true);
  assert.equal(generated.publicPack.durationMinutes, 75);
  assert.deepEqual(
    generated.publicPack.artifacts.map((artifact) => artifact.id),
    [...EXPECTED_FINAL_ARTIFACT_IDS]
  );
  assert.deepEqual(
    generated.publicPack.artifacts.map((artifact) => artifact.type),
    ["code", "screen_mock", "observability", "repro_observation"]
  );
  assert.ok(
    generated.publicPack.artifacts.every(
      (artifact) => artifact.evidenceTier === "core"
    )
  );
  assert.equal(
    generated.publicPack.artifacts.filter(
      (artifact) => artifact.evidenceTier === "supporting"
    ).length,
    0
  );
  assert.deepEqual(
    generated.caseSpec.artifactPlan.map((entry) => entry.evidenceTier),
    ["core", "core", "core", "core"]
  );
  assert.equal(generated.caseSpec.artifactPlan[0]?.requiredByMaterialContract, true);

  const byId = new Map(
    generated.publicPack.artifacts.map((artifact) => [artifact.id, artifact])
  );
  assert.match(JSON.stringify(byId.get(SOURCE_ID)?.content), /OperationStatusCard/);
  assert.match(JSON.stringify(byId.get(PAIRED_RENDER_ID)?.content), /1440x900/);
  assert.match(JSON.stringify(byId.get(PAIRED_RENDER_ID)?.content), /768x1024/);
  assert.match(JSON.stringify(byId.get(TRACE_ID)?.content), /CORR-DESKTOP-1842/);
  assert.match(JSON.stringify(byId.get(FAILING_TEST_ID)?.content), /assertion failure/i);

  const tierByArtifactId = new Map(
    generated.publicPack.artifacts.map((artifact) => [
      artifact.id,
      artifact.evidenceTier ?? "core",
    ])
  );
  assert.deepEqual(
    generated.publicPack.answerSections.map((section) => section.id),
    ["Q1", "Q2", "Q3"]
  );
  for (const section of generated.publicPack.answerSections) {
    assert.equal(section.required, true);
    assert.ok(section.relevantArtifactIds.length > 0);
    assert.ok(
      section.relevantArtifactIds.every(
        (artifactId) => tierByArtifactId.get(artifactId) === "core"
      ),
      `${section.id} depends on non-core evidence`
    );
  }
  assertEvaluatorRefsRemainValid(generated, input);

  assert.equal(generated.publicPack.caseHash, generated.caseSpec.caseHash);
  assert.equal(generated.evaluatorPack.caseHash, generated.caseSpec.caseHash);
  assert.equal(
    generated.evaluatorPack.candidatePackHash,
    generated.publicPack.packHash
  );
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(
    generated.generationMetadata.repairType,
    "CANDIDATE_EVIDENCE_SIMPLIFICATION"
  );
  assert.equal(generated.generationMetadata.evidenceBudgetProfile, "balanced");
  assert.equal(generated.generationMetadata.initialCandidateArtifactCount, 8);
  assert.equal(generated.generationMetadata.finalCandidateArtifactCount, 4);
  assert.equal(generated.generationMetadata.actualCoreArtifactCount, 4);
  assert.equal(generated.generationMetadata.actualSupportingArtifactCount, 0);
  assert.ok(
    (generated.generationMetadata.semanticRedundancyCount ?? 0) > 0,
    "initial cross-shape summaries must be counted as semantic redundancy"
  );
  assert.ok(
    (generated.generationMetadata.redundantArtifactCount ?? 0) > 0
  );
  assert.equal(generated.generationMetadata.simplificationRepairApplied, true);
}

async function failedMaviLimanRepairFailsClosedBeforeHashes() {
  const input = maviInput();
  const initial = workPack("initial");
  let calls = 0;
  let generated:
    | Awaited<ReturnType<typeof generateScenarioDataPack>>
    | undefined;
  let observedError: unknown;

  try {
    generated = await generateScenarioDataPack({
      input,
      env: {
        AI_SCENARIO_PROVIDER: "openai",
        OPENAI_API_KEY: "test-key",
        WORK_PACK_VALIDATION_MODE: "strict",
      },
      cacheEnabled: false,
      requestWorkPack: async () => {
        calls += 1;
        return { ok: true as const, output: initial, rawOutput: initial };
      },
    });
  } catch (error) {
    observedError = error;
  }

  assert.equal(generated, undefined, "failed repair must not expose a compiled pack");
  assert.equal(calls, 2, "failed repair must not trigger a third provider call");
  assert.equal(isScenarioWorkPackGenerationFailedError(observedError), true);
  if (!isScenarioWorkPackGenerationFailedError(observedError)) {
    throw observedError;
  }
  assert.equal(observedError.phase, "validation");
  assert.equal(observedError.retryable, false);
  assert.equal(observedError.attempts, 2);
  assert.match(
    observedError.reasons.join("\n"),
    /CANDIDATE_EVIDENCE_(?:BUDGET|ABSOLUTE_MAX)_EXCEEDED/
  );
  assert.equal("caseHash" in observedError, false);
  assert.equal("packHash" in observedError, false);
  assert.doesNotMatch(
    JSON.stringify(observedError),
    /"(?:caseHash|packHash)"/,
    "pre-compile validation failure must not expose compile hashes"
  );
}

async function main() {
  await failedMaviLimanRepairFailsClosedBeforeHashes();
  await exactMaviLimanUsesOneSharedSimplificationRepair();
  console.log("candidate evidence MaviLiman tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
