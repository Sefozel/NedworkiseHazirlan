import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  buildCandidateScenarioWorkPackDto,
} from "../lib/candidate-scenario-package";
import { candidateArtifactDownloadDescriptor } from "../lib/candidate-artifact-download";
import type { EvaluationApproachSnapshot } from "../lib/evaluation-approach-material-contract";
import {
  ROLE_CAPABILITY_TAXONOMY_VERSION,
  SCENARIO_WORK_PACK_VERSION,
  type ScenarioArtifact,
  type ScenarioWorkPackV1,
} from "../lib/scenario-work-pack";

const LEGACY_MAVI_CASE_HASH =
  "f708379f8ac4b94b0cdb73a77948aef49061e7dbbe61156cd51f5ffe308812c2";
const LEGACY_MAVI_PACK_HASH =
  "a318e76ace3fbf4d72251a92e16909f0ca163280fe19136c45e806bd1b6d032a";

const FORBIDDEN_SENTINELS = [
  "__FORBIDDEN_ISSUE__",
  "__FORBIDDEN_USER_IMPACT__",
  "__FORBIDDEN_SEVERITY__",
  "__FORBIDDEN_PROPOSED_FIX__",
  "__FORBIDDEN_DESIGN_DECISION__",
  "__FORBIDDEN_REUSE_RULE__",
  "__FORBIDDEN_TRADEOFF__",
  "__FORBIDDEN_EXPECTED_FINDING__",
] as const;

const CODE_REVIEW_APPROACH: EvaluationApproachSnapshot = {
  id: "code_review",
  label: "Code review",
  taskClass: "review_critique_validate",
  expectedMaterialKinds: ["source_code"],
  materialContractVersion: "evaluation-approach-material-contract-v1",
};

function artifact(
  id: string,
  type: ScenarioArtifact["type"],
  content: unknown,
  overrides: Partial<ScenarioArtifact> = {}
): ScenarioArtifact {
  return {
    id,
    type,
    subtype: `legacy-mavi-${type}`,
    title: `MaviLiman ${id} materyali`,
    description: `${id} için adayın inceleyeceği mevcut durum materyali.`,
    content,
    languageOrFormat: "application/json",
    downloadable: true,
    candidateVisible: true,
    sourceCaseHash: LEGACY_MAVI_CASE_HASH,
    ...overrides,
  };
}

function legacyMaviFixture(): ScenarioWorkPackV1 {
  return {
    version: SCENARIO_WORK_PACK_VERSION,
    kind: "scenario_work_pack",
    caseId: "legacy-maviliman-frontend",
    caseHash: LEGACY_MAVI_CASE_HASH,
    packHash: LEGACY_MAVI_PACK_HASH,
    scenarioFormat: "FEATURE_IMPLEMENTATION",
    durationMinutes: 45,
    title: "MaviLiman frontend implementation çalışma paketi",
    description: "Mid Frontend Developer için mevcut MaviLiman materyalleri.",
    syntheticDataNotice: "Bu çalışma paketindeki tüm veriler sentetiktir.",
    candidateBrief: {
      problem: "Web ve mobil deneyim arasında tutarsızlıklar bulunuyor.",
      task:
        "Mevcut frontend durumunu kanıtlarla değerlendirip teknik ve UI alanlarını önceliklendir.",
      expectedDeliverables: [
        "Kanıta dayalı analiz",
        "Erişilebilirlik risk değerlendirmesi",
        "Teknik ve UI önceliklendirmesi",
      ],
    },
    roleCapabilityProfile: {
      version: ROLE_CAPABILITY_TAXONOMY_VERSION,
      primaryFamilyId: "software_application_engineering",
      secondaryFamilyIds: [],
      specializations: ["frontend"],
      capabilityIds: ["frontend-state-analysis"],
      preferredWorkModes: ["review", "analyze"],
      preferredArtifactTypes: [
        "screen_mock",
        "data",
        "observability",
        "state_cards",
        "component_audit",
      ],
      confidence: 1,
      evidence: [],
    },
    workModes: {
      primary: "review",
      secondary: ["analyze"],
    },
    artifacts: [
      artifact("A1", "screen_mock", {
        kind: "screen_mock",
        device: "desktop",
        screenName: "Talep detay ekranı",
        context: "SAFE_A1_CURRENT_SCREEN_CONTEXT",
        visibleElements: ["SAFE_A1_STATUS_BADGE", "SAFE_A1_ACTION_BUTTON"],
        states: [
          {
            state: "Talep alındı",
            behavior: "SAFE_A1_CURRENT_BEHAVIOR",
            trigger: "SAFE_A1_CURRENT_TRIGGER",
          },
        ],
        annotations: [],
        microcopyNotes: [],
        problems: ["__FORBIDDEN_ISSUE__"],
        accessibilityNotes: ["__FORBIDDEN_USER_IMPACT__"],
        frictionPoints: ["__FORBIDDEN_SEVERITY__"],
        proposedFocusAreas: ["__FORBIDDEN_PROPOSED_FIX__"],
      }),
      artifact("A2", "screen_mock", {
        kind: "screen_mock",
        device: "mobile",
        screenName: "Mobil talep ekranı",
        context: "SAFE_A2_CURRENT_SCREEN_CONTEXT",
        visibleElements: ["SAFE_A2_STATUS_TEXT", "SAFE_A2_ACTION_LINK"],
        states: [
          {
            state: "Evrak bekleniyor",
            behavior: "SAFE_A2_CURRENT_BEHAVIOR",
            trigger: "SAFE_A2_CURRENT_TRIGGER",
          },
        ],
        annotations: [],
        microcopyNotes: [],
        problems: ["__FORBIDDEN_ISSUE__"],
        accessibilityNotes: ["__FORBIDDEN_SEVERITY__"],
        proposedFocusAreas: ["__FORBIDDEN_PROPOSED_FIX__"],
      }),
      artifact("A3", "data", {
        kind: "data_table",
        tableName: "talep_durumlari",
        description: "SAFE_A3_CURRENT_DATASET",
        columns: [
          { id: "requestId", label: "Talep", type: "string" },
          { id: "webStatus", label: "Web durumu", type: "string" },
          { id: "mobileStatus", label: "Mobil durumu", type: "string" },
          {
            id: "visibilityGap",
            label: "Visibility gap",
            type: "string",
          },
        ],
        rows: [
          {
            requestId: "REQ-101",
            webStatus: "Evrak bekleniyor",
            mobileStatus: "Talep alındı",
            visibilityGap: "__FORBIDDEN_SEVERITY__",
          },
          {
            requestId: "REQ-102",
            webStatus: "Sonuçlandı",
            mobileStatus: "Evrak bekleniyor",
            visibilityGap: "Orta",
          },
        ],
        fields: ["requestId", "webStatus", "mobileStatus", "visibilityGap"],
        referencedFieldIds: [
          "requestId",
          "webStatus",
          "mobileStatus",
          "visibilityGap",
        ],
      }),
      artifact("A4", "observability", {
        kind: "logs",
        logLines: [
          {
            timestamp: "2026-02-10T09:14:10Z",
            level: "info",
            message: "SAFE_A4_STATUS_RESPONSE web=WAITING_DOCUMENT",
            correlationId: "mavi-101",
          },
          {
            timestamp: "2026-02-10T09:14:11Z",
            level: "warn",
            message: "SAFE_A4_MOBILE_CACHE response=REQUEST_RECEIVED",
            correlationId: "mavi-101",
          },
        ],
        problems: ["__FORBIDDEN_ISSUE__"],
        proposedFocusAreas: ["__FORBIDDEN_PROPOSED_FIX__"],
        expectedFindings: ["__FORBIDDEN_EXPECTED_FINDING__"],
      }),
      artifact("A5", "state_cards", {
        kind: "state_cards",
        cards: [
          {
            stateName: "Talep alındı",
            platform: "Web",
            currentBehavior: "SAFE_A5_WEB_CURRENT_BEHAVIOR",
            issue: "__FORBIDDEN_ISSUE__",
            userImpact: "__FORBIDDEN_USER_IMPACT__",
            designDecisionNeeded: "__FORBIDDEN_DESIGN_DECISION__",
          },
          {
            stateName: "Talep alındı",
            platform: "Mobil",
            currentBehavior: "SAFE_A5_MOBILE_CURRENT_BEHAVIOR",
            issue: "__FORBIDDEN_ISSUE__",
            userImpact: "__FORBIDDEN_USER_IMPACT__",
            designDecisionNeeded: "__FORBIDDEN_DESIGN_DECISION__",
          },
        ],
      }),
      artifact("A6", "component_audit", {
        kind: "component_audit",
        componentName: "StatusBadge",
        currentVariants: ["SAFE_A6_WEB_VARIANT", "SAFE_A6_MOBILE_VARIANT"],
        inconsistency: "__FORBIDDEN_ISSUE__",
        designSystemDecision: "__FORBIDDEN_DESIGN_DECISION__",
        accessibilityImpact: "__FORBIDDEN_USER_IMPACT__",
        reuseRule: "__FORBIDDEN_REUSE_RULE__",
      }),
      artifact("A7", "accessibility_issue_cards", {
        kind: "accessibility_issue_cards",
        issues: [
          {
            issue: "__FORBIDDEN_ISSUE__",
            affectedScreen: "Talep detay ekranı",
            evidence: "__FORBIDDEN_EXPECTED_FINDING__",
            userImpact: "__FORBIDDEN_USER_IMPACT__",
            proposedFix: "__FORBIDDEN_PROPOSED_FIX__",
            severity: "__FORBIDDEN_SEVERITY__",
          },
        ],
      }),
      artifact("A8", "decision_board", {
        kind: "decision_board",
        decision: "__FORBIDDEN_DESIGN_DECISION__",
        options: ["__FORBIDDEN_PROPOSED_FIX__"],
        tradeOffs: ["__FORBIDDEN_TRADEOFF__"],
        recommendedDirection: "__FORBIDDEN_REUSE_RULE__",
        rationale: "__FORBIDDEN_EXPECTED_FINDING__",
      }),
    ],
    answerSections: [
      {
        id: "Q1",
        title: "Tutarsızlık ve operasyon etkisi",
        phase: "analysis",
        prompt: "Tutarsızlıkları, kanıtı ve operasyon etkisini analiz et.",
        responseMode: "issue_evidence_recommendation",
        expectedResponseParts: ["Sorun", "Kanıt", "Operasyon etkisi"],
        relevantArtifactIds: ["A1", "A2", "A3", "A4", "A5"],
        required: true,
        estimatedMinutes: 15,
      },
      {
        id: "Q2",
        title: "Erişilebilirlik ve component davranışı",
        phase: "analysis",
        prompt:
          "Erişilebilirlik risklerini ve problemli component davranışlarını değerlendir.",
        responseMode: "issue_evidence_recommendation",
        expectedResponseParts: ["Risk", "Öncelik", "Kanıt"],
        relevantArtifactIds: ["A1", "A2", "A5", "A6", "A7"],
        required: true,
        estimatedMinutes: 15,
      },
      {
        id: "Q3",
        title: "Teknik ve UI önceliklendirmesi",
        phase: "recommendation",
        prompt: "Teknik ve UI alanlarını önceliklendir.",
        responseMode: "structured_text",
        expectedResponseParts: ["Öncelik", "Gerekçe", "Uygulanabilirlik"],
        relevantArtifactIds: ["A3", "A4", "A6", "A8"],
        required: true,
        estimatedMinutes: 15,
      },
    ],
    ownershipPrompts: [
      {
        id: "O1",
        title: "Kanıt sahipliği",
        prompt: "Kararlarını hangi mevcut durum kanıtlarına dayandırdığını açıkla.",
        evidenceHint: "Adaya gösterilen ham ve mevcut durum materyallerini kullan.",
        relevantArtifactIds: ["A1", "A3", "A4"],
      },
    ],
    reportedObservations: ["Web ve mobil durumları aynı talepte farklı görünüyor."],
    publicFacts: ["Aday yalnız sentetik materyallerle çalışır."],
    candidateVisibleNotes: ["Her yanıtı ilgili artifact kimliğiyle destekle."],
  };
}

function sourceCodeFixture(): ScenarioWorkPackV1 {
  const fixture = legacyMaviFixture();
  const sourceCode = [
    "export function StatusBadge({ status }: { status: string }) {",
    "  const label = status === 'WAITING_DOCUMENT' ? 'Evrak bekleniyor' : status;",
    "  return <span data-status={status}>{label}</span>;",
    "}",
  ].join("\n");
  return {
    ...fixture,
    caseId: "maviliman-source-code-safe-fixture",
    candidateBrief: {
      problem: "Mevcut StatusBadge source code davranışı doğrulanmalıdır.",
      task: "Mevcut source code artifact'ini inceleyin ve doğrulayın.",
      expectedDeliverables: ["Kanıta dayalı code review"],
    },
    artifacts: [
      artifact(
        "SRC1",
        "code",
        {
          kind: "source_code",
          fileName: "StatusBadge.tsx",
          language: "typescript",
          code: sourceCode,
        },
        {
          subtype: "source_code",
          title: "Mevcut StatusBadge source code",
          description: "Adayın review edeceği mevcut source code girdisi.",
          fileName: "StatusBadge.tsx",
          languageOrFormat: "text/typescript",
        }
      ),
    ],
    answerSections: [
      {
        id: "SRC-Q1",
        title: "Mevcut source code review",
        phase: "analysis",
        prompt:
          "SRC1 mevcut source code artifact'ini inceleyin ve davranışını doğrulayın.",
        responseMode: "code_and_explanation",
        expectedResponseParts: ["Review bulgusu", "Kanıt", "Doğrulama"],
        relevantArtifactIds: ["SRC1"],
        required: true,
        estimatedMinutes: 45,
      },
    ],
    ownershipPrompts: [
      {
        id: "SRC-O1",
        title: "Source code kanıtı",
        prompt: "Review kararını source code satırlarıyla destekle.",
        evidenceHint: "SRC1 içindeki mevcut kodu kullan.",
        relevantArtifactIds: ["SRC1"],
      },
    ],
  };
}

function assertExactLegacyMaviReadTimeProjection() {
  const storedFixture = legacyMaviFixture();
  const before = structuredClone(storedFixture);
  const dto = buildCandidateScenarioWorkPackDto(storedFixture, {
    evaluationApproach: CODE_REVIEW_APPROACH,
    evaluationTaskClass: "review_critique_validate",
    candidateTask: storedFixture.candidateBrief.task,
    scenarioType: "Özellik geliştirme",
  });

  assert.deepEqual(
    storedFixture,
    before,
    "read-time projection must not mutate or rewrite the stored legacy package"
  );
  assert.equal(storedFixture.caseHash, LEGACY_MAVI_CASE_HASH);
  assert.equal(storedFixture.packHash, LEGACY_MAVI_PACK_HASH);
  assert.deepEqual(
    dto.artifacts.map((item) => item.id),
    ["A1", "A2", "A3", "A4", "A5", "A6"]
  );
  assert.deepEqual(
    dto.answerSections.map((section) => [
      section.id,
      section.relevantArtifactIds,
    ]),
    [
      ["Q1", ["A1", "A2", "A3", "A4", "A5"]],
      ["Q2", ["A1", "A2", "A5", "A6"]],
      ["Q3", ["A3", "A4", "A6"]],
    ]
  );
  for (const section of dto.answerSections) {
    assert.ok(
      section.relevantArtifactIds.length > 0,
      `${section.id} must retain candidate-visible evidence`
    );
  }

  const serializedDto = JSON.stringify(dto);
  for (const sentinel of FORBIDDEN_SENTINELS) {
    assert.doesNotMatch(serializedDto, new RegExp(sentinel));
  }
  assert.match(serializedDto, /SAFE_A1_CURRENT_SCREEN_CONTEXT/);
  assert.match(serializedDto, /SAFE_A3_CURRENT_DATASET/);
  assert.match(serializedDto, /SAFE_A4_STATUS_RESPONSE/);
  assert.match(serializedDto, /SAFE_A5_WEB_CURRENT_BEHAVIOR/);
  assert.match(serializedDto, /SAFE_A6_WEB_VARIANT/);

  const a3 = dto.artifacts.find((item) => item.id === "A3");
  const a5 = dto.artifacts.find((item) => item.id === "A5");
  const a6 = dto.artifacts.find((item) => item.id === "A6");
  assert.ok(a3 && a5 && a6);
  assert.deepEqual(
    (a3.content as { columns: Array<{ id: string }> }).columns.map(
      (column) => column.id
    ),
    ["requestId", "webStatus", "mobileStatus"]
  );
  assert.equal(JSON.stringify(a3.content).includes("visibilityGap"), false);
  assert.deepEqual(a5.content, {
    kind: "state_cards",
    cards: [
      {
        stateName: "Talep alındı",
        platform: "Web",
        currentBehavior: "SAFE_A5_WEB_CURRENT_BEHAVIOR",
      },
      {
        stateName: "Talep alındı",
        platform: "Mobil",
        currentBehavior: "SAFE_A5_MOBILE_CURRENT_BEHAVIOR",
      },
    ],
  });
  assert.deepEqual(a6.content, {
    kind: "component_audit",
    componentName: "StatusBadge",
    currentVariants: ["SAFE_A6_WEB_VARIANT", "SAFE_A6_MOBILE_VARIANT"],
  });

  const descriptors = dto.artifacts.map((item) => {
    const descriptor = candidateArtifactDownloadDescriptor(item);
    assert.ok(descriptor, `${item.id} projected content should be downloadable`);
    return descriptor;
  });
  const serializedDownloads = JSON.stringify(descriptors);
  for (const sentinel of FORBIDDEN_SENTINELS) {
    assert.doesNotMatch(serializedDownloads, new RegExp(sentinel));
  }
  assert.equal(serializedDownloads.includes("visibilityGap"), false);
  assert.match(serializedDownloads, /SAFE_A4_STATUS_RESPONSE/);

  assertProjectedCardsRenderWithoutAnswerHeadings(dto.artifacts);
}

function assertProjectedCardsRenderWithoutAnswerHeadings(
  artifacts: ReturnType<typeof buildCandidateScenarioWorkPackDto>["artifacts"]
) {
  // The projector must run under the `react-server` condition, while the card is
  // a Client Component. Render it in a normal-condition child process so this
  // regression still exercises the real renderer without weakening that boundary.
  const encodedArtifacts = Buffer.from(JSON.stringify(artifacts)).toString(
    "base64"
  );
  const renderer = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "--eval",
      [
        'import { createElement } from "react";',
        'import { renderToStaticMarkup } from "react-dom/server";',
        'import { ScenarioArtifactCard } from "./components/candidate/dynamic-scenario-application.tsx";',
        "const artifacts = JSON.parse(Buffer.from(process.argv.at(-1), 'base64').toString('utf8'));",
        "process.stdout.write(artifacts.map((artifact) => renderToStaticMarkup(createElement(ScenarioArtifactCard, { artifact }))).join(''));",
      ].join("\n"),
      encodedArtifacts,
    ],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      env: { ...process.env, NODE_OPTIONS: "" },
    }
  );
  assert.equal(renderer.status, 0, renderer.stderr);
  const markup = renderer.stdout;
  for (const sentinel of FORBIDDEN_SENTINELS) {
    assert.doesNotMatch(markup, new RegExp(sentinel));
  }
  for (const omittedHeading of [
    "Sorunlar",
    "Erişilebilirlik",
    "Tutarsızlık",
    "Tasarım sistemi kararı",
    "Erişilebilirlik etkisi",
    "Yeniden kullanım kuralı",
    "Trade-off",
    "Önerilen yön",
  ]) {
    assert.equal(
      markup.includes(omittedHeading),
      false,
      `renderer emitted an empty answer heading: ${omittedHeading}`
    );
  }
  assert.match(markup, /SAFE_A1_CURRENT_SCREEN_CONTEXT/);
  assert.match(markup, /SAFE_A5_WEB_CURRENT_BEHAVIOR/);
  assert.match(markup, /SAFE_A6_WEB_VARIANT/);
}

function assertSafeSourceCodeInvariant() {
  const fixture = sourceCodeFixture();
  const dto = buildCandidateScenarioWorkPackDto(fixture, {
    evaluationApproach: CODE_REVIEW_APPROACH,
    evaluationTaskClass: "review_critique_validate",
    candidateTask: fixture.candidateBrief.task,
    scenarioType: "Özellik geliştirme",
  });
  assert.deepEqual(dto.artifacts.map((item) => item.id), ["SRC1"]);
  assert.deepEqual(dto.answerSections[0]?.relevantArtifactIds, ["SRC1"]);
  const source = dto.artifacts[0];
  assert.ok(source);
  const expectedCode = (
    fixture.artifacts[0]?.content as { code: string }
  ).code;
  assert.equal((source.content as { code: string }).code, expectedCode);
  const descriptor = candidateArtifactDownloadDescriptor(source);
  assert.ok(descriptor);
  assert.equal(descriptor.fileName, "statusbadge.tsx");
  assert.equal(descriptor.content, expectedCode);
}

function main() {
  assertExactLegacyMaviReadTimeProjection();
  assertSafeSourceCodeInvariant();
  console.log("candidate artifact boundary MaviLiman tests passed");
}

main();
