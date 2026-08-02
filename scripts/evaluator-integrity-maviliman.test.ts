import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import {
  adaptLegacyEvaluatorV2ForRead,
  buildSectionScopedEvaluatorInput,
  executeSectionScopedEvaluation,
  type EvaluatorExecutionBoundaryError,
} from "../lib/evaluator-execution-boundary";
import type { TrustedEvaluatorSourceLedger } from "../lib/evaluator-provenance";
import {
  canonicalizeAiWorkPackLogicalEvidence,
  compileAiWorkPackOutput,
  validateAiWorkPackEvaluatorIntegrity,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  artifactContent,
  artifactRow,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

const STORED_MAVI_PACKAGE_ID = "cmrqjuih6000il0docqjfyv5d";
const STORED_MAVI_CASE_HASH =
  "f708379f8ac4b94b0cdb73a77948aef49061e7dbbe61156cd51f5ffe308812c2";
const STORED_MAVI_PACK_HASH =
  "a318e76ace3fbf4d72251a92e16909f0ca163280fe19136c45e806bd1b6d032a";
const TRUSTED_SOURCE_ID = "MAVI-COMPANY-EVENT-TIMESTAMP";
const TRUSTED_SOURCE_STATEMENT =
  "Event timestamp alanı platformlar arası operasyon güncellemelerinin sırasını doğrulamak için kullanılır.";

type ReadOnlySqliteDatabase = {
  prepare: (sql: string) => {
    get: (...params: unknown[]) => unknown;
  };
  close: () => void;
};

const { DatabaseSync } = createRequire(
  resolve(process.cwd(), "package.json")
)("node:sqlite") as {
  DatabaseSync: new (
    path: string,
    options: { readOnly: true }
  ) => ReadOnlySqliteDatabase;
};

const TRUSTED_LEDGER: TrustedEvaluatorSourceLedger = [
  {
    id: TRUSTED_SOURCE_ID,
    sourceType: "company_provided",
    sourcePath: "company.requirements.operation-update-order",
    statement: TRUSTED_SOURCE_STATEMENT,
  },
];

type StoredMaviRow = {
  scenarioDataPackEvaluationJson: string;
  scenarioDataPackHash: string;
  scenarioDataPackJson: string;
  scenarioDataPackVersion: string;
};

function buildMaviArtifacts(): AiWorkPackOutput["artifacts"] {
  const base = buildValidAiWorkPackOutput().artifacts;
  const artifact = (id: string) => {
    const match = base.find((candidate) => candidate.id === id);
    assert.ok(match, `missing central fixture artifact ${id}`);
    return match;
  };

  return [
    {
      ...artifact("art_usage_table"),
      title: "MaviLiman platform durum kayıtları",
      candidateDescription:
        "Aynı sentetik operasyon kaydının masaüstü ve tablet durum alanları.",
      fileName: "maviliman-platform-statuses.json",
      content: artifactContent({
        tableName: "operation_platform_statuses",
        columns: [
          {
            id: "operation_id",
            label: "Operation ID",
            description: "Sentetik operasyon kaydı kimliği.",
          },
          {
            id: "desktop_status",
            label: "Masaüstü durumu",
            description: "Masaüstünde gösterilen ham durum değeri.",
          },
          {
            id: "tablet_status",
            label: "Tablet durumu",
            description: "Tablette gösterilen ham durum değeri.",
          },
          {
            id: "event_timestamp",
            label: "Event timestamp",
            description: "Sentetik durum olayının zaman alanı.",
          },
        ],
        rows: [
          artifactRow({
            operation_id: "OP-1842",
            desktop_status: "BERTH_CHANGED",
            tablet_status: "ARRIVAL_PENDING",
            event_timestamp: "2026-07-18T10:14:08Z",
          }),
          artifactRow({
            operation_id: "OP-1851",
            desktop_status: "DELAYED",
            tablet_status: "DELAYED",
            event_timestamp: "2026-07-18T10:16:03Z",
          }),
        ],
      }),
      referencedEntityIds: ["operation_platform_statuses"],
      referencedFieldIds: [
        "operation_id",
        "desktop_status",
        "tablet_status",
        "event_timestamp",
      ],
      referencedMetricIds: [],
      referencedRuleIds: ["rule_event_timestamp"],
    },
    {
      ...artifact("art_api_contract"),
      title: "MaviLiman operasyon durumu API sözleşmesi",
      candidateDescription:
        "Platform durumlarının okunduğu mevcut sentetik endpoint sözleşmesi.",
      fileName: "maviliman-operation-api.json",
      content: artifactContent({
        method: "GET",
        path: "/api/operations/status-updates",
        query: ["operationId", "platform"],
        requestSchema:
          "Query: operationId required string, platform desktop|tablet.",
        successResponseSchema:
          "200 body: { operationId, platform, status, eventTimestamp }",
        errorResponseSchema:
          "400 body: { code: 'INVALID_PLATFORM', message: string }",
        notes: [],
      }),
      referencedEntityIds: ["operation_status_update"],
      referencedFieldIds: [
        "operationId",
        "platform",
        "status",
        "eventTimestamp",
      ],
      referencedMetricIds: [],
      referencedRuleIds: ["rule_event_timestamp"],
    },
    {
      ...artifact("art_db_schema"),
      title: "MaviLiman operasyon güncelleme veri modeli",
      candidateDescription:
        "Operasyon ve platform güncellemeleri için mevcut sentetik ilişkisel model.",
      fileName: "maviliman-operation-schema.json",
      content: artifactContent({
        tables: [
          {
            name: "operations",
            description: "Sentetik operasyon kaydı.",
            columns: ["id", "ship_code"],
          },
          {
            name: "operation_status_updates",
            description: "Platform durum güncellemeleri.",
            columns: [
              "operation_id",
              "platform",
              "status",
              "event_timestamp",
            ],
          },
        ],
        relationships: ["operation_status_updates.operation_id -> operations.id"],
      }),
      referencedEntityIds: ["operations", "operation_status_updates"],
      referencedFieldIds: [
        "operation_id",
        "platform",
        "status",
        "event_timestamp",
      ],
      referencedMetricIds: [],
      referencedRuleIds: ["rule_event_timestamp"],
    },
    {
      ...artifact("art_ui_states"),
      title: "MaviLiman responsive durum matrisi",
      candidateDescription:
        "Masaüstü ve tablette gözlenen mevcut operasyon kartı davranışları.",
      fileName: "maviliman-responsive-states.json",
      content: artifactContent({
        component: "OperationStatusCard",
        fields: ["operationId", "status", "eventTimestamp"],
        states: [
          {
            state: "desktop_updated",
            behavior: "Durum rozeti ve event timestamp birlikte görünür.",
            trigger: "platform=desktop",
          },
          {
            state: "tablet_collapsed",
            behavior: "Durum metni görünür, ayrıntı alanı kapalıdır.",
            trigger: "platform=tablet",
          },
          {
            state: "keyboard_focus",
            behavior: "Kart başlığı odak alır ve durum metni okunur.",
            trigger: "keyboard navigation",
          },
        ],
      }),
      referencedEntityIds: ["OperationStatusCard"],
      referencedFieldIds: ["operationId", "status", "eventTimestamp"],
      referencedMetricIds: [],
      referencedRuleIds: [],
    },
    {
      ...artifact("art_test_cases"),
      title: "MaviLiman frontend doğrulama örnekleri",
      candidateDescription:
        "Responsive durum ve API eşleşmesi için mevcut sentetik test girdileri.",
      fileName: "maviliman-frontend-checks.json",
      content: artifactContent({
        requirements: [
          "Aynı operationId iki platformda karşılaştırılır.",
          "Klavye odağında durum metni okunur.",
          "Event timestamp sıralaması doğrulanır.",
        ],
        testCases: [
          {
            id: "tc_cross_platform_status",
            input: "operationId=OP-1842",
            expected: "desktop ve tablet status değerleri birlikte raporlanır",
            notes: null,
          },
          {
            id: "tc_keyboard_status",
            input: "keyboard focus on OperationStatusCard",
            expected: "durum metni erişilebilir isimle okunur",
            notes: null,
          },
          {
            id: "tc_event_order",
            input: "two eventTimestamp values",
            expected: "güncellemeler timestamp sırasına göre karşılaştırılır",
            notes: null,
          },
        ],
      }),
      referencedEntityIds: ["OperationStatusCard", "operation_status_update"],
      referencedFieldIds: ["operationId", "status", "eventTimestamp"],
      referencedMetricIds: [],
      referencedRuleIds: ["rule_event_timestamp"],
    },
  ];
}

function buildMaviV3Fixture() {
  const input = buildAiWorkPackTestInput({
    jobAnalysisId: "job_maviliman_frontend_v3",
    selectedScenarioId: "scenario_maviliman_frontend_v3",
    selectedScenarioTitle:
      "Masaüstü ve tablet operasyon akışında kritik güncelleme tutarlılığı",
    generationKey: "job_maviliman_frontend_v3:selected",
    roleFamily: "Frontend Development",
    scenarioType: "Responsive frontend akışı incelemesi",
    jobTitle: "Mid Frontend Developer",
    companyContext:
      "MaviLiman Teknolojileri sentetik liman operasyon arayüzleri geliştirir.",
    problemContext:
      "Aynı operasyon durumları masaüstü ve tablet ekranlarında farklı görünüyor.",
    candidateTask:
      "Mevcut frontend materyallerini inceleyip platform tutarlılığı, erişilebilirlik ve doğrulama önceliklerini kanıtla.",
    reportedProblems: [
      "Kritik operasyon güncellemeleri platformlar arasında farklı görünüyor.",
    ],
    seniority: "Mid",
    measuredSkillAreas: [
      "Responsive ve erişilebilirlik",
      "UI component davranışı",
      "Frontend doğrulama",
    ],
    testedSkills: [
      "Responsive Design",
      "Accessibility",
      "State Management",
      "Frontend Testing",
    ],
    supportingSkills: ["API Response Handling", "Design Systems"],
    trustedEvaluatorSourceLedger: TRUSTED_LEDGER,
  });

  const output = buildValidAiWorkPackOutput({
    packageTitle: "MaviLiman frontend evaluator-integrity çalışma paketi",
    scenarioFormat: "responsive_frontend_review",
    durationMinutes: 45,
    syntheticDataNotice:
      "Bu paketteki tüm liman operasyon kayıtları sentetiktir.",
    candidateBrief: {
      problem:
        "Aynı sentetik operasyon kaydı masaüstü ve tablette farklı durum davranışı gösteriyor.",
      task:
        "Platform tutarlılığını, erişilebilirlik davranışını ve ilk doğrulama adımlarını candidate-visible materyalle değerlendir.",
      expectedDeliverables: [
        "Platform durum karşılaştırması",
        "Responsive erişilebilirlik değerlendirmesi",
        "Önceliklendirilmiş frontend doğrulama planı",
      ],
    },
    businessRules: [
      {
        id: "rule_event_timestamp",
        description: TRUSTED_SOURCE_STATEMENT,
        sourceType: "manual_override",
        value: true,
        unit: null,
        scope: "cross_platform_update_order",
        rationale:
          "Provider etiketi güvenilir değildir; canonical kaynak yalnız sunucu ledger kaydıdır.",
        candidateVisible: false,
        sourceRefIds: [TRUSTED_SOURCE_ID],
      },
    ],
    artifacts: buildMaviArtifacts(),
    questions: [
      {
        id: "Q1",
        title: "Platform durum tutarlılığı",
        phase: "analysis",
        prompt:
          "Aynı operasyon kaydındaki masaüstü ve tablet durumlarını ham kayıtlarla karşılaştır.",
        responseMode: "issue_evidence_recommendation",
        requiredParts: ["durum farkı", "kayıt kanıtı", "operasyon etkisi"],
        required: true,
        estimatedMinutes: 15,
        referencedArtifactIds: ["art_usage_table", "art_api_contract"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["platform_state_consistency"],
        rubricCriteria: [
          {
            id: "Q1-platform-state-evidence",
            capabilityId: "platform_state_consistency",
            evidenceRefs: [
              { artifactId: "art_usage_table", fieldId: "desktop_status" },
              { artifactId: "art_usage_table", fieldId: "tablet_status" },
            ],
            strongSignal:
              "Aday desktop_status ve tablet_status değerlerini aynı operation_id üzerinden karşılaştırarak durum ayrımını açıklar.",
            weakSignal:
              "Aday platform ekranlarını genel düzeyde yorumlar ancak kayıt alanlarını bağlamaz.",
            disqualifyingError:
              "Aday materyalde olmayan üretim olayı sonucunu doğrulanmış gerçek olarak sunar.",
          },
        ],
      },
      {
        id: "Q2",
        title: "Responsive erişilebilirlik davranışı",
        phase: "analysis",
        prompt:
          "Mevcut responsive state ve veri modeli kanıtlarıyla erişilebilirlik davranışını değerlendir.",
        responseMode: "diagnosis_and_recommendation",
        requiredParts: ["davranış", "erişilebilirlik kanıtı", "risk"],
        required: true,
        estimatedMinutes: 15,
        referencedArtifactIds: ["art_ui_states", "art_db_schema"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["responsive_accessibility"],
        rubricCriteria: [
          {
            id: "Q2-responsive-accessibility-evidence",
            capabilityId: "responsive_accessibility",
            evidenceRefs: [
              { artifactId: "art_ui_states", fieldId: "states" },
              { artifactId: "art_db_schema", fieldId: "tables" },
            ],
            strongSignal:
              "Aday responsive states kaydındaki davranışı veri modeliyle ilişkilendirerek erişilebilirlik doğrulaması türetir.",
            weakSignal:
              "Aday yalnız görsel tercihten söz eder ve mevcut state kaydını kullanmaz.",
            disqualifyingError:
              "Aday yardımcı teknoloji testi çalıştırılmış gibi kesin sonuç raporlar.",
          },
        ],
      },
      {
        id: "Q3",
        title: "Frontend doğrulama önceliği",
        phase: "validation",
        prompt:
          "Verilen test girdileriyle ilk frontend doğrulama adımlarını önceliklendir.",
        responseMode: "test_plan",
        requiredParts: ["öncelik", "test girdisi", "başarı koşulu"],
        required: true,
        estimatedMinutes: 15,
        referencedArtifactIds: ["art_test_cases", "art_usage_table"],
        referencedEvidenceIds: ["rule_event_timestamp"],
        measuredCapabilityIds: ["frontend_validation_prioritization"],
        rubricCriteria: [
          {
            id: "Q3-frontend-validation-evidence",
            capabilityId: "frontend_validation_prioritization",
            evidenceRefs: [
              { artifactId: "art_test_cases", fieldId: "testCases" },
              { artifactId: "art_usage_table", fieldId: "event_timestamp" },
            ],
            strongSignal:
              "Aday testCases örneklerini event_timestamp kanıtıyla ilişkilendirip ilk doğrulama adımını gerekçelendirir.",
            weakSignal:
              "Aday test başlıklarını sıralar fakat sağlanan girdilerle öncelik kurmaz.",
            disqualifyingError:
              "Aday çalıştırılmamış kontrolleri başarılı sonuçlanmış gibi raporlar.",
          },
        ],
      },
    ],
    ownershipPrompts: [
      {
        id: "MAVI-O1",
        title: "Platform kanıtı",
        prompt: "İlk kararını değiştiren candidate-visible kaydı açıkla.",
        evidenceHint:
          "Platform durum tablosu, responsive state matrisi veya test girdisini kullan.",
        relevantArtifactIds: [
          "art_usage_table",
          "art_ui_states",
          "art_test_cases",
        ],
      },
    ],
    expectedFindings: [
      {
        id: "finding_cross_platform_status",
        description:
          "Aday aynı operation_id için masaüstü ve tablet durum alanlarını karşılaştırır.",
        derivationMode: "diagnose",
        requiredEvidenceRefs: [
          { artifactId: "art_usage_table", fieldId: "desktop_status" },
          { artifactId: "art_usage_table", fieldId: "tablet_status" },
        ],
        requiredRuleIds: [],
        candidateVisible: false,
      },
      {
        id: "finding_event_order_validation",
        description:
          "Aday güncelleme sırasını test girdisi ve event timestamp alanıyla doğrular.",
        derivationMode: "validate",
        requiredEvidenceRefs: [
          { artifactId: "art_test_cases", fieldId: "testCases" },
          { artifactId: "art_usage_table", fieldId: "event_timestamp" },
        ],
        requiredRuleIds: ["rule_event_timestamp"],
        candidateVisible: false,
      },
    ],
    hiddenEvaluator: {
      strongSignals: [
        "Kayıt kimliğini platform değerleri arasında izleyerek gözlenen farkı kanıtlar.",
        "Responsive davranışı mevcut state girdisi üzerinden sınırlar.",
        "Doğrulama sırasını sağlanan test örnekleriyle gerekçelendirir.",
      ],
      weakSignals: [
        "Kanıt alanı göstermeden yalnız stil tercihi sunar.",
        "Test girdilerini kullanmadan genel kontrol listesi yazar.",
      ],
      disqualifyingErrors: [
        "Candidate-visible pakette bulunmayan üretim sonucu uydurur.",
      ],
    },
    allowedAssumptions: [
      "Platform kayıtları yalnızca sentetik değerlendirme verisidir.",
      "platform kayıtları yalnızca sentetik değerlendirme verisidir!",
      "Aday kanıtlı farklı bir doğrulama sırası seçebilir.",
    ],
    forbiddenConcepts: [
      "Gerçek gemi kimliği",
      "Gizli evaluator rubric",
      "Üretimde doğrulanmış test sonucu",
    ],
  });

  return { input, output };
}

function assertNewGenerationMaviV3() {
  const { input, output } = buildMaviV3Fixture();
  const integrity = validateAiWorkPackEvaluatorIntegrity(input, output);
  assert.equal(
    integrity.ok,
    true,
    integrity.issues.map((issue) => issue.code).join(", ")
  );
  assert.equal(integrity.provenanceCanonicalizedCount, 1);
  assert.equal(integrity.provenanceDemotedToAiProposedCount, 0);

  const built = compileAiWorkPackOutput(input, output, {
    semanticValidationMode: "strict",
  });
  assert.equal(built.publicPack.version, "scenario-work-pack-v2");
  assert.equal(
    built.evaluatorPack.version,
    "scenario-work-pack-evaluation-v3"
  );
  assert.equal(
    built.evaluatorPack.evaluatorContractVersion,
    "evaluator-integrity-v1"
  );
  assert.equal(built.validation.ok, true);
  assert.equal(built.publicPack.caseId, built.evaluatorPack.caseId);
  assert.equal(built.publicPack.caseHash, built.evaluatorPack.caseHash);
  assert.equal(
    built.publicPack.packHash,
    built.evaluatorPack.candidatePackHash
  );

  assert.deepEqual(
    built.evaluatorPack.acceptableAlternatives,
    [
      "Platform kayıtları yalnızca sentetik değerlendirme verisidir.",
      "Aday kanıtlı farklı bir doğrulama sırası seçebilir.",
    ],
    "alternatives must use stable punctuation/case-insensitive dedupe"
  );

  const questionsById = new Map(
    output.questions.map((question) => [question.id, question])
  );
  const rubricById = new Map(
    built.evaluatorPack.answerSectionRubric.map((rubric) => [
      rubric.answerSectionId,
      rubric,
    ])
  );
  assert.deepEqual([...rubricById.keys()], ["Q1", "Q2", "Q3"]);
  assert.equal(
    new Set(
      [...rubricById.values()].map((rubric) =>
        JSON.stringify(rubric.criteria)
      )
    ).size,
    3,
    "Q1/Q2/Q3 criteria must be question-specific"
  );

  const evidenceMapByArtifactId = new Map(
    built.evaluatorPack.artifactEvidenceMap.map((entry) => [
      entry.artifactId,
      entry,
    ])
  );
  for (const sectionId of ["Q1", "Q2", "Q3"] as const) {
    const question = questionsById.get(sectionId);
    const rubric = rubricById.get(sectionId);
    assert.ok(question && rubric);
    assert.equal(rubric.criteria.length, 1);
    const criterion = rubric.criteria[0];
    assert.ok(question.measuredCapabilityIds.includes(criterion.capabilityId));
    for (const ref of criterion.evidenceRefs) {
      assert.ok(question.referencedArtifactIds.includes(ref.artifactId));
      assert.doesNotMatch(
        ref.fieldId.toLocaleLowerCase("tr-TR"),
        /(^|\.)trigger($|\.)/,
        `${sectionId} must not score against a trigger field`
      );
      const mapEntry = evidenceMapByArtifactId.get(ref.artifactId);
      assert.ok(mapEntry);
      assert.ok(mapEntry.visibleFieldIds.includes(ref.fieldId));
      assert.ok(mapEntry.answerSectionIds.includes(sectionId));
    }

    const sectionInput = buildSectionScopedEvaluatorInput({
      evaluatorPack: built.evaluatorPack,
      candidatePack: built.publicPack,
      candidateAnswer: {
        answerSectionId: sectionId,
        candidatePackHash: built.publicPack.packHash,
        value: `${sectionId} candidate answer`,
      },
    });
    assert.equal(sectionInput.answerSectionId, sectionId);
    assert.deepEqual(sectionInput.sectionRubric, rubric);
    assert.deepEqual(
      new Set(sectionInput.evidenceMap.map((entry) => entry.artifactId)),
      new Set(criterion.evidenceRefs.map((ref) => ref.artifactId))
    );
    assert.doesNotMatch(
      JSON.stringify(sectionInput),
      /Kayıt kimliğini platform değerleri|Candidate-visible pakette bulunmayan/
    );
  }

  const canonicalRule = (built.evaluatorPack.businessRules ?? [])[0];
  assert.ok(canonicalRule);
  assert.equal(canonicalRule.sourceType, "company_provided");
  assert.deepEqual(canonicalRule.sourceRefIds, [TRUSTED_SOURCE_ID]);
  assert.equal(canonicalRule.candidateVisible, false);
  const canonicalExpectedFindings = canonicalizeAiWorkPackLogicalEvidence(
    input,
    output
  ).workPack.expectedFindings;
  assert.deepEqual(
    built.evaluatorPack.expectedFindings.map((finding) => ({
      id: finding.id,
      derivationMode: finding.derivationMode,
      requiredEvidenceRefs: finding.requiredEvidenceRefs,
      requiredRuleIds: finding.requiredRuleIds,
    })),
    canonicalExpectedFindings.map((finding) => ({
      id: finding.id,
      derivationMode: finding.derivationMode,
      requiredEvidenceRefs: finding.requiredEvidenceRefs,
      requiredRuleIds: finding.requiredRuleIds,
    }))
  );

  const candidateJson = JSON.stringify(built.publicPack);
  assert.doesNotMatch(candidateJson, /rubricCriteria|answerSectionRubric/);
  assert.doesNotMatch(candidateJson, new RegExp(TRUSTED_SOURCE_ID));
  assert.doesNotMatch(candidateJson, /rule_event_timestamp/);
  assert.doesNotMatch(
    candidateJson,
    /Kayıt kimliğini platform değerleri|Candidate-visible pakette bulunmayan/
  );
}

function fallbackLegacyFixture(): StoredMaviRow {
  const candidatePack = {
    version: "scenario-work-pack-v2",
    caseId: "legacy-maviliman-fallback",
    caseHash: STORED_MAVI_CASE_HASH,
    packHash: STORED_MAVI_PACK_HASH,
    artifacts: [{ id: "A1", candidateVisible: true }],
    answerSections: [{ id: "Q1", relevantArtifactIds: ["A1"] }],
  };
  return {
    scenarioDataPackEvaluationJson: JSON.stringify({
      version: "scenario-work-pack-evaluation-v2",
      caseId: candidatePack.caseId,
      caseHash: candidatePack.caseHash,
      candidatePackHash: candidatePack.packHash,
      acceptableAlternatives: [
        "Masaüstü ve tablet aynı operasyon verisini göstermelidir",
        "Masaüstü ve tablet aynı operasyon verisini göstermelidir!",
      ],
      keyEvidenceBehaviors: [
        "Aday ekranlar arası durum farkını kayıt kanıtıyla açıklar.",
      ],
      failureModes: [
        "Aday ekranlar arası durum farkını kayıt kanıtıyla açıklar.",
      ],
      answerSectionRubric: [
        {
          answerSectionId: "Q1",
          strongSignals: ["Aday kayıt kanıtı kullanır."],
          weakSignals: ["Aday genel yorum yapar."],
        },
      ],
    }),
    scenarioDataPackHash: STORED_MAVI_PACK_HASH,
    scenarioDataPackJson: JSON.stringify(candidatePack),
    scenarioDataPackVersion: "scenario-work-pack-v2",
  };
}

function loadStoredMaviReadOnly() {
  const dbPath = resolve(process.cwd(), "prisma/dev.db");
  if (!existsSync(dbPath)) {
    return {
      dbPath: null,
      beforeStat: null,
      row: fallbackLegacyFixture(),
    };
  }

  const beforeStat = statSync(dbPath);
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const row = db
      .prepare(
        `SELECT scenarioDataPackEvaluationJson,
                scenarioDataPackHash,
                scenarioDataPackJson,
                scenarioDataPackVersion
           FROM ScenarioPackage
          WHERE id = ?`
      )
      .get(STORED_MAVI_PACKAGE_ID) as StoredMaviRow | undefined;
    assert.ok(row, `stored MaviLiman row ${STORED_MAVI_PACKAGE_ID} is missing`);
    return { dbPath, beforeStat, row };
  } finally {
    db.close();
  }
}

async function assertLegacyMaviReadOnlySafety() {
  const loaded = loadStoredMaviReadOnly();
  const originalEvaluation = JSON.parse(
    loaded.row.scenarioDataPackEvaluationJson
  ) as Record<string, unknown>;
  const beforeEvaluation = structuredClone(originalEvaluation);
  const candidatePack = JSON.parse(
    loaded.row.scenarioDataPackJson
  ) as Record<string, unknown>;

  assert.equal(
    originalEvaluation.version,
    "scenario-work-pack-evaluation-v2"
  );
  assert.equal(
    loaded.row.scenarioDataPackVersion,
    "scenario-work-pack-v2"
  );
  assert.equal(loaded.row.scenarioDataPackHash, STORED_MAVI_PACK_HASH);
  assert.equal(candidatePack.caseHash, STORED_MAVI_CASE_HASH);
  assert.equal(candidatePack.packHash, STORED_MAVI_PACK_HASH);

  const readiness = adaptLegacyEvaluatorV2ForRead(originalEvaluation);
  assert.deepEqual(
    originalEvaluation,
    beforeEvaluation,
    "legacy read adapter must not mutate stored evaluator JSON"
  );
  assert.equal(readiness.evaluatorIntegrityMode, "legacy_global_rubric");
  assert.equal(readiness.evaluatorReady, false);
  assert.equal(readiness.reason, "EVALUATOR_LEGACY_CONTRACT_UNSAFE");
  assert.equal(readiness.questionSpecificRubrics, null);
  assert.deepEqual(readiness.scoringBlock, {
    code: "EVALUATOR_CONTRACT_UNAVAILABLE",
    requiredAction: "REGENERATE_SCENARIO_PACKAGE",
  });
  assert.ok(readiness.duplicateAlternativesRemoved >= 1);
  assert.ok(
    readiness.integrityIssueCodes.includes("EVALUATOR_RUBRIC_CONTRADICTION"),
    "legacy global rubric contradiction must remain visible and non-scorable"
  );
  assert.equal(
    new Set(
      (readiness.readOnlyEvaluatorPack.acceptableAlternatives as string[]).map(
        (value) =>
          value
            .toLocaleLowerCase("tr-TR")
            .replace(/[^a-z0-9çğıöşü]+/gi, " ")
            .trim()
      )
    ).size,
    (readiness.readOnlyEvaluatorPack.acceptableAlternatives as string[]).length
  );
  const legacyRubrics = readiness.readOnlyEvaluatorPack
    .answerSectionRubric as Array<Record<string, unknown>>;
  assert.ok(Array.isArray(legacyRubrics));
  assert.ok(
    legacyRubrics.every((rubric) => !("criteria" in rubric)),
    "read adapter must never fabricate question-specific criteria"
  );

  let providerCalls = 0;
  await assert.rejects(
    () =>
      executeSectionScopedEvaluation({
        evaluatorPack: readiness.readOnlyEvaluatorPack,
        candidatePack,
        candidateAnswer: {
          answerSectionId: "Q1",
          candidatePackHash: STORED_MAVI_PACK_HASH,
          value: "legacy answer must not be scored",
        },
        evaluate: () => {
          providerCalls += 1;
          return { scored: true };
        },
      }),
    (error: unknown) => {
      const boundaryError = error as EvaluatorExecutionBoundaryError;
      assert.equal(boundaryError.code, "EVALUATOR_CONTRACT_UNAVAILABLE");
      assert.equal(boundaryError.requiredAction, "REGENERATE_SCENARIO_PACKAGE");
      return true;
    }
  );
  assert.equal(providerCalls, 0, "unsafe legacy scoring must fail closed");

  if (loaded.dbPath && loaded.beforeStat) {
    assert.equal(readiness.duplicateAlternativesRemoved, 3);
    assert.equal(readiness.contradictionCount, 1);
    assert.equal(
      (readiness.readOnlyEvaluatorPack.acceptableAlternatives as string[])
        .length,
      3
    );
    const afterStat = statSync(loaded.dbPath);
    assert.equal(afterStat.ino, loaded.beforeStat.ino);
    assert.equal(afterStat.size, loaded.beforeStat.size);
    assert.equal(afterStat.mtimeMs, loaded.beforeStat.mtimeMs);

    const verifyDb = new DatabaseSync(loaded.dbPath, { readOnly: true });
    try {
      const after = verifyDb
        .prepare(
          "SELECT scenarioDataPackHash, scenarioDataPackEvaluationJson FROM ScenarioPackage WHERE id = ?"
        )
        .get(STORED_MAVI_PACKAGE_ID) as
        | {
            scenarioDataPackHash: string;
            scenarioDataPackEvaluationJson: string;
          }
        | undefined;
      assert.ok(after);
      assert.equal(after.scenarioDataPackHash, STORED_MAVI_PACK_HASH);
      assert.equal(
        after.scenarioDataPackEvaluationJson,
        loaded.row.scenarioDataPackEvaluationJson
      );
    } finally {
      verifyDb.close();
    }
  }
}

async function main() {
  assertNewGenerationMaviV3();
  await assertLegacyMaviReadOnlySafety();
  console.log("evaluator integrity MaviLiman tests passed");
}

void main();
