import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  MAX_INLINE_TEXT_PREVIEW_CHARS,
  MAX_INLINE_TEXT_PREVIEW_LINES,
  candidateArtifactDownloadDescriptor,
  candidateArtifactInlineText,
  candidateArtifactMaterialLabel,
  isCandidateArtifactDownloadFirst,
} from "../lib/candidate-artifact-download";
import {
  ScenarioArtifactCard,
  dataPackMaterialReferences,
} from "../components/candidate/dynamic-scenario-application";
import {
  artifactDocumentContent,
  candidateVisibleArtifacts,
} from "../lib/candidate-artifact-presentation-model";
import {
  scenarioArtifactSchema,
  type ScenarioArtifact,
} from "../lib/scenario-work-pack";
import type {
  CandidateAnswerSectionDto,
  CandidateArtifactDto,
  CandidateScenarioWorkPackDto,
} from "../lib/candidate-scenario-package.types";

const CASE_HASH = "a".repeat(64);

const STATE_CARD_NAMES = [
  "Web - Talep alındı",
  "Mobil - Talep alındı",
  "Web - Evrak bekleniyor",
  "Mobil - Evrak bekleniyor",
  "Web - Sonuçlandı",
  "Mobil - Sonuçlandı",
] as const;

const STATE_CARDS = STATE_CARD_NAMES.map((stateName, index) => ({
  stateName,
  platform: stateName.startsWith("Web") ? "Web" : "Mobil",
  currentBehavior: `${stateName} için mevcut davranış ${index + 1}`,
  issue: `${stateName} için gözlenen tutarsızlık ${index + 1}`,
  userImpact: `${stateName} için gözlenen kullanıcı etkisi ${index + 1}`,
  designDecisionNeeded: `${stateName} için açık tasarım kararı ${index + 1}`,
}));

function artifact(
  overrides: Partial<ScenarioArtifact> & Pick<ScenarioArtifact, "type" | "content">
): ScenarioArtifact & CandidateArtifactDto {
  const { type, content, ...rest } = overrides;
  return {
    id: "artifact-1",
    type,
    subtype: "example",
    title: "Örnek materyal",
    description: "Adayın kullanacağı sentetik materyal.",
    content,
    languageOrFormat: "application/json",
    downloadable: true,
    candidateVisible: true,
    sourceCaseHash: CASE_HASH,
    ...rest,
  } as ScenarioArtifact & CandidateArtifactDto;
}

function candidateArtifact(source: ScenarioArtifact): CandidateArtifactDto {
  assert.equal(source.candidateVisible, true);
  return {
    id: source.id,
    type: source.type,
    subtype: source.subtype,
    title: source.title,
    description: source.description,
    ...(source.fileName ? { fileName: source.fileName } : {}),
    content: source.content,
    languageOrFormat: source.languageOrFormat,
    downloadable: source.downloadable === true,
    candidateVisible: true,
  };
}

function candidatePack(
  artifacts: ScenarioArtifact[],
  answerSections: CandidateAnswerSectionDto[] = []
): CandidateScenarioWorkPackDto {
  return {
    durationMinutes: 30,
    title: "Candidate work pack",
    description: "Candidate-visible test pack",
    syntheticDataNotice: "Synthetic test data",
    candidateBrief: {
      problem: "Synthetic candidate problem",
      task: "Inspect the candidate materials.",
      expectedDeliverables: ["Evidence-based answer"],
    },
    artifacts: artifacts
      .filter((item) => item.candidateVisible === true)
      .map(candidateArtifact),
    answerSections,
    ownershipPrompts: [],
  };
}

function assertLogJsonlDescriptor() {
  const logArtifact = artifact({
    id: "art4",
    type: "observability",
    subtype: "service-logs",
    title: "Kısa servis logları",
    fileName: "../../service-logs.json.json",
    content: {
      kind: "logs",
      documentSections: [],
      annotations: ["Evaluator annotation must not be exported"],
      expectedFindings: ["Hidden finding must not be exported"],
      logLines: Array.from({ length: 4 }, (_, index) => ({
        timestamp: `2026-02-10T09:14:1${index}Z`,
        level: index === 3 ? "warn" : "info",
        message: `log-${index + 1}`,
        correlationId: `cor-${index + 1}`,
      })),
    },
  });
  const descriptor = candidateArtifactDownloadDescriptor(logArtifact);
  assert.ok(descriptor);
  assert.equal(descriptor.fileName, "service-logs.jsonl");
  assert.equal(descriptor.formatLabel, "JSONL");
  assert.equal(descriptor.recordSummary, "4 kayıt");
  assert.equal(isCandidateArtifactDownloadFirst(logArtifact), true);
  assert.equal(candidateArtifactInlineText(logArtifact), null);
  const lines = descriptor.content.trimEnd().split("\n");
  assert.equal(lines.length, 4);
  assert.deepEqual(lines.map((line) => JSON.parse(line).message), [
    "log-1",
    "log-2",
    "log-3",
    "log-4",
  ]);
  assert.doesNotMatch(
    descriptor.content,
    /annotation|expectedFindings|Hidden finding/i
  );
}

function assertPreviousObservabilityShape() {
  const previousArtifact = artifact({
    id: "art-logs",
    type: "observability",
    subtype: "application_trace",
    title: "İzlenebilirlik Örneği",
    fileName: undefined,
    downloadable: undefined,
    content: {
      kind: "logs",
      documentSections: [],
      logLines: [
        {
          timestamp: null,
          level: "info",
          message: "assessment_package.create requested",
          correlationId: "cor-771",
        },
      ],
    },
  });
  const descriptor = candidateArtifactDownloadDescriptor(previousArtifact);
  assert.equal(descriptor, null);
  assert.equal(
    candidateArtifactMaterialLabel(previousArtifact),
    "İzlenebilirlik Örneği"
  );
}

function assertDocumentPolicy() {
  const shortDocument = artifact({
    type: "document",
    subtype: "meeting-note",
    title: "Kısa toplantı notu",
    fileName: "meeting-note.txt",
    content: {
      documentSections: [
        { heading: "Karar", body: "Kısa ve aday tarafından okunabilir not." },
      ],
    },
  });
  const shortDescriptor = candidateArtifactDownloadDescriptor(shortDocument);
  assert.ok(shortDescriptor);
  assert.equal(shortDescriptor.fileName, "meeting-note.md");
  assert.equal(shortDescriptor.recordSummary, "1 bölüm");
  assert.match(candidateArtifactInlineText(shortDocument) ?? "", /## Karar/);

  const longDocument = artifact({
    type: "document",
    subtype: "long-brief",
    content: { text: "x".repeat(MAX_INLINE_TEXT_PREVIEW_CHARS + 1) },
  });
  assert.ok(candidateArtifactDownloadDescriptor(longDocument));
  assert.equal(candidateArtifactInlineText(longDocument), null);

  const tooManyLines = artifact({
    type: "document",
    subtype: "meeting-note",
    content: {
      text: Array.from(
        { length: MAX_INLINE_TEXT_PREVIEW_LINES + 1 },
        (_, index) => `Satır ${index + 1}`
      ).join("\n"),
    },
  });
  assert.equal(candidateArtifactInlineText(tooManyLines), null);

  const emptyDocument = artifact({
    type: "document",
    content: { documentSections: [] },
  });
  const whitespaceDocument = artifact({
    type: "document",
    content: { documentSections: [{ heading: "Boş", body: "   " }] },
  });
  assert.equal(artifactDocumentContent(candidateArtifact(emptyDocument)), null);
  assert.equal(
    artifactDocumentContent(candidateArtifact(whitespaceDocument)),
    null
  );
}

function assertTableCsvDescriptor() {
  const tableArtifact = artifact({
    type: "data",
    title: "API istekleri ve kayıtları",
    fileName: "api-requests-and-records.json",
    content: {
      kind: "table",
      columns: [{ name: "id" }, { name: "message" }, { name: "optional" }],
      rows: [
        { id: 2, message: "ikinci, kayıt", optional: null },
        { id: 1, message: "ilk kayıt", optional: "değer" },
      ],
      businessRules: ["must not export"],
      annotations: ["must not export"],
    },
  });
  const descriptor = candidateArtifactDownloadDescriptor(tableArtifact);
  assert.ok(descriptor);
  assert.equal(descriptor.fileName, "api-requests-and-records.csv");
  assert.equal(descriptor.recordSummary, "2 satır × 3 kolon");
  assert.equal(
    descriptor.content,
    '\uFEFFid,message,optional\r\n2,"ikinci, kayıt",\r\n1,ilk kayıt,değer\r\n'
  );
  assert.doesNotMatch(descriptor.content, /businessRules|annotations|must not export/);
}

function assertApiAndDatabaseDescriptors() {
  const apiArtifact = artifact({
    type: "api",
    fileName: "create-work-pack-api.md",
    content: {
      method: "POST",
      path: "/api/v1/work-packs",
      query: ["dryRun"],
      request: { schema: "{ applicationId: string }" },
      successResponse: { schema: "{ id: string }" },
      errorResponse: { schema: "{ error: string }" },
      notes: ["Sentetik sözleşme"],
      hiddenEvaluator: { answer: "secret" },
    },
  });
  const apiDescriptor = candidateArtifactDownloadDescriptor(apiArtifact);
  assert.ok(apiDescriptor);
  assert.equal(apiDescriptor.fileName, "create-work-pack-api.json");
  assert.equal(apiDescriptor.recordSummary, "POST /api/v1/work-packs");
  const apiJson = JSON.parse(apiDescriptor.content);
  assert.equal(apiJson.method, "POST");
  assert.equal(apiJson.path, "/api/v1/work-packs");
  assert.equal(apiJson.hiddenEvaluator, undefined);

  const databaseArtifact = artifact({
    type: "database",
    fileName: "relational-schema.sql",
    content: {
      tables: [{ name: "applications", columns: ["id", "tenant_id"] }],
      relationships: ["applications.tenant_id -> tenants.id"],
      annotations: ["do not export"],
    },
  });
  const databaseDescriptor = candidateArtifactDownloadDescriptor(databaseArtifact);
  assert.ok(databaseDescriptor);
  assert.equal(databaseDescriptor.fileName, "relational-schema.json");
  assert.equal(databaseDescriptor.recordSummary, "1 tablo");
  const databaseJson = JSON.parse(databaseDescriptor.content);
  assert.equal(databaseJson.tables.length, 1);
  assert.equal(databaseJson.annotations, undefined);

  const sqlArtifact = artifact({
    type: "database",
    fileName: "schema.json",
    languageOrFormat: "SQL",
    content: { language: "sql", code: "CREATE TABLE example (id TEXT);" },
  });
  const sqlDescriptor = candidateArtifactDownloadDescriptor(sqlArtifact);
  assert.ok(sqlDescriptor);
  assert.equal(sqlDescriptor.fileName, "schema.sql");
  assert.equal(sqlDescriptor.content, "CREATE TABLE example (id TEXT);");
}

function assertSourceCodeAndVisibility() {
  const code = "export const answer = 42;\n";
  const sourceArtifact = artifact({
    type: "code",
    fileName: "service.js",
    languageOrFormat: "text/typescript",
    content: { language: "typescript", code },
  });
  const descriptor = candidateArtifactDownloadDescriptor(sourceArtifact);
  assert.ok(descriptor);
  assert.equal(descriptor.fileName, "service.ts");
  assert.equal(descriptor.content, code);

  const hiddenArtifact = artifact({
    type: "document",
    candidateVisible: false,
    content: { text: "Gizli içerik" },
  });
  assert.equal(candidateArtifactDownloadDescriptor(hiddenArtifact), null);
}

function assertStructuredTechnicalDescriptors() {
  const testArtifact = artifact({
    type: "testing",
    subtype: "test-case-collection",
    content: {
      requirements: ["Geçersiz tenant reddedilir"],
      testCases: [{ id: "TC-1", input: "tenant-b", expected: "rejected" }],
      annotations: ["do not export"],
    },
  });
  const testDescriptor = candidateArtifactDownloadDescriptor(testArtifact);
  assert.ok(testDescriptor);
  assert.equal(testDescriptor.fileName, "ornek-materyal.json");
  const testJson = JSON.parse(testDescriptor.content);
  assert.equal(testJson.testCases.length, 1);
  assert.equal(testJson.annotations, undefined);

  const architectureArtifact = artifact({
    type: "architecture",
    subtype: "service-map",
    content: {
      architectureComponents: [
        { name: "API", responsibility: "Create", dependencies: ["DB"] },
      ],
      hiddenEvaluator: ["do not export"],
    },
  });
  const architectureJson = JSON.parse(
    candidateArtifactDownloadDescriptor(architectureArtifact)?.content ?? "{}"
  );
  assert.equal(architectureJson.architectureComponents.length, 1);
  assert.equal(architectureJson.hiddenEvaluator, undefined);

  const incidentArtifact = artifact({
    type: "observability",
    subtype: "incident-timeline",
    content: {
      kind: "incident_timeline",
      timelineEvents: [{ time: "10:00", event: "timeout", impact: "retry" }],
      documentSections: [],
    },
  });
  const incidentDescriptor = candidateArtifactDownloadDescriptor(incidentArtifact);
  assert.ok(incidentDescriptor);
  assert.equal(incidentDescriptor.formatLabel, "JSON");
  assert.equal(JSON.parse(incidentDescriptor.content).timelineEvents.length, 1);

  const configurationArtifact = artifact({
    type: "infrastructure",
    subtype: "worker-config",
    fileName: "worker.yaml",
    content: {
      configurationEntries: [
        { key: "RETRY_LIMIT", value: "3", description: "Retry count" },
      ],
    },
  });
  const configurationDescriptor = candidateArtifactDownloadDescriptor(
    configurationArtifact
  );
  assert.ok(configurationDescriptor);
  assert.equal(configurationDescriptor.fileName, "worker.json");
  assert.equal(
    JSON.parse(configurationDescriptor.content).configurationEntries.length,
    1
  );
}

function assertCanonicalStateCardsRenderAndDownload() {
  const stateCardsArtifact = artifact({
    id: "A2",
    type: "state_cards",
    subtype: "platform_state_comparison",
    title: "Web ve mobil durum kartları karşılaştırması",
    fileName: undefined,
    content: {
      kind: "state_cards",
      cards: STATE_CARDS,
    },
  });

  const descriptor = candidateArtifactDownloadDescriptor(stateCardsArtifact);
  assert.ok(descriptor);
  assert.equal(
    descriptor.fileName,
    "web-ve-mobil-durum-kartlari-karsilastirmasi.json"
  );
  assert.equal(descriptor.formatLabel, "JSON");
  assert.equal(descriptor.recordSummary, "6 kayıt");
  const downloadedPayload = JSON.parse(descriptor.content);
  assert.deepEqual(downloadedPayload, { cards: STATE_CARDS });
  assert.equal(
    JSON.stringify(descriptor).includes("sourceCaseHash"),
    false,
    "download descriptor must not expose sourceCaseHash"
  );
  assert.equal(
    JSON.stringify(descriptor).includes(CASE_HASH),
    false,
    "download descriptor must not expose the source hash value"
  );
  assert.deepEqual(
    downloadedPayload.cards.map((card: { stateName: string }) => card.stateName),
    STATE_CARD_NAMES
  );

  const markup = renderToStaticMarkup(
    createElement(ScenarioArtifactCard, {
      artifact: candidateArtifact(stateCardsArtifact),
    })
  );
  assert.equal(
    markup.match(/data-testid="candidate-state-card"/g)?.length ?? 0,
    6
  );
  for (const [index, card] of STATE_CARDS.entries()) {
    assert.ok(markup.includes(card.stateName));
    assert.ok(markup.includes(card.platform));
    assert.ok(markup.includes(card.currentBehavior));
    assert.ok(markup.includes(card.issue));
    assert.ok(markup.includes(card.userImpact));
    assert.ok(markup.includes(card.designDecisionNeeded));
    assert.equal(downloadedPayload.cards[index]?.stateName, card.stateName);
  }

  const legacyEmptyArtifact = artifact({
    id: "A2-empty",
    type: "state_cards",
    subtype: "platform_state_comparison",
    title: "Boş durum kartları",
    content: {
      kind: "state_cards",
      cards: [],
      stateCards: STATE_CARDS,
      states: STATE_CARDS.map((card) => ({
        state: card.stateName,
        behavior: card.currentBehavior,
        trigger: card.issue,
      })),
    },
  });
  assert.equal(candidateArtifactDownloadDescriptor(legacyEmptyArtifact), null);
  const emptyMarkup = renderToStaticMarkup(
    createElement(ScenarioArtifactCard, {
      artifact: candidateArtifact(legacyEmptyArtifact),
    })
  );
  assert.equal(
    emptyMarkup.match(/data-testid="candidate-state-card"/g)?.length ?? 0,
    0
  );
  for (const stateName of STATE_CARD_NAMES) {
    assert.equal(emptyMarkup.includes(stateName), false);
  }
}

function assertRelevantMaterialVisibility() {
  const visibleArtifact = artifact({
    id: "visible",
    type: "observability",
    subtype: "service-logs",
    title: "Kısa servis logları",
    fileName: "service-logs.json",
    content: {
      logLines: [
        {
          timestamp: null,
          level: "info",
          message: "visible log",
          correlationId: null,
        },
      ],
    },
  });
  const hiddenArtifact = artifact({
    id: "hidden",
    type: "document",
    title: "Evaluator answer",
    candidateVisible: false,
    content: { text: "hidden" },
  });
  const section = {
    id: "Q1",
    title: "Teşhis",
    prompt: "Logları incele.",
    responseMode: "text",
    expectedResponseParts: ["answer"],
    relevantArtifactIds: ["visible", "hidden", "missing"],
    required: true,
    estimatedMinutes: 10,
  } satisfies CandidateAnswerSectionDto;
  const dataPack = candidatePack([visibleArtifact, hiddenArtifact], [section]);
  assert.deepEqual(dataPackMaterialReferences(section, dataPack), [
    "Kısa servis logları — service-logs.jsonl",
  ]);
}

function assertCandidateArtifactVisibilityContract() {
  const tableContent = (rowCount: number, columnCount: number) => ({
    kind: "table",
    columns: Array.from({ length: columnCount }, (_, index) => ({
      name: `column_${index + 1}`,
    })),
    rows: Array.from({ length: rowCount }, (_, rowIndex) =>
      Object.fromEntries(
        Array.from({ length: columnCount }, (_, columnIndex) => [
          `column_${columnIndex + 1}`,
          `row_${rowIndex + 1}_value_${columnIndex + 1}`,
        ])
      )
    ),
  });
  const artifacts = [
    artifact({
      id: "art_01",
      type: "data",
      subtype: "observability_metrics_snapshot",
      title: "Son 14 gün: akış bazlı kalite, gecikme ve maliyet özeti",
      fileName: "flow_metrics_snapshot.json",
      content: tableContent(2, 3),
    }),
    artifact({
      id: "art_02",
      type: "observability",
      subtype: "llm_request_trace",
      title: "Örnek üretim istekleri ve yanıt izleri",
      fileName: "request_traces.json",
      content: {
        logLines: [
          {
            timestamp: null,
            level: "info",
            message: "request completed",
            correlationId: "trace-1",
          },
        ],
      },
    }),
    artifact({
      id: "art_03",
      type: "document",
      subtype: "release_note_and_prompt_change_log",
      title: "Prompt ve model değişiklik günlüğü",
      fileName: "release_notes.txt",
      languageOrFormat: "text/plain",
      content: {
        documentSections: [
          { heading: "Sürüm notu", body: "Prompt sürümü p4 olarak güncellendi." },
        ],
      },
    }),
    artifact({
      id: "art_04",
      type: "data",
      subtype: "evaluation_sample_set",
      title: "Değerlendirme örnekleri: üretim çıktısı, etiket ve gözlenen tutarsızlık",
      description: "Evaluation ve assessment için candidate-visible örnekler.",
      fileName: "evaluation_samples.json",
      languageOrFormat: "application/json",
      content: tableContent(5, 8),
    }),
  ];
  const dataPack = candidatePack(artifacts);

  assert.deepEqual(
    candidateVisibleArtifacts(dataPack).map((item) => item.id),
    ["art_01", "art_02", "art_03", "art_04"]
  );
  assert.equal(new Set(candidateVisibleArtifacts(dataPack).map((item) => item.id)).size, 4);

  const section = (
    id: string,
    relevantArtifactIds: string[]
  ): CandidateAnswerSectionDto => ({
    id,
    title: id,
    prompt: "Materyalleri incele.",
    responseMode: "structured_text",
    expectedResponseParts: ["finding"],
    relevantArtifactIds,
    required: true,
    estimatedMinutes: 10,
  });
  assert.equal(
    dataPackMaterialReferences(
      section("q1", ["art_01", "art_02", "art_03", "art_04"]),
      dataPack
    ).length,
    4
  );
  assert.equal(
    dataPackMaterialReferences(section("q2", ["art_01", "art_02", "art_04"]), dataPack)
      .length,
    3
  );
  assert.equal(
    dataPackMaterialReferences(
      section("q3", ["art_01", "art_02", "art_03", "art_04"]),
      dataPack
    ).length,
    4
  );

  const hiddenArtifact = artifact({
    id: "hidden",
    type: "document",
    subtype: "brief",
    title: "Nötr materyal",
    candidateVisible: false,
    content: { text: "hidden" },
  });
  const nonDownloadableArtifact = artifact({
    id: "non-downloadable",
    type: "document",
    subtype: "assessment_rubric",
    title: "Rubric assessment değerlendirme özeti",
    downloadable: false,
    candidateVisible: true,
    content: { text: "candidate input" },
  });
  const contractPack = {
    ...candidatePack([hiddenArtifact, nonDownloadableArtifact]),
  };
  assert.deepEqual(
    candidateVisibleArtifacts(contractPack).map((item) => item.id),
    ["non-downloadable"]
  );
  const contractReferences = dataPackMaterialReferences(
    section("visibility", ["hidden", "non-downloadable", "missing"]),
    contractPack
  );
  assert.equal(contractReferences.length, 1);
  assert.match(contractReferences[0], /^Rubric assessment değerlendirme özeti/);
  assert.equal(
    candidateArtifactDownloadDescriptor(nonDownloadableArtifact),
    null,
    "downloadable=false must be authoritative"
  );
  const nonDownloadableMarkup = renderToStaticMarkup(
    createElement(ScenarioArtifactCard, {
      artifact: candidateArtifact(nonDownloadableArtifact),
    })
  );
  assert.match(nonDownloadableMarkup, /candidate input/);
  assert.doesNotMatch(nonDownloadableMarkup, /dosyasını indir|>İndir</);

  const art04Descriptor = candidateArtifactDownloadDescriptor(artifacts[3]);
  assert.ok(art04Descriptor);
  assert.equal(art04Descriptor.fileName, "evaluation-samples.csv");
  assert.equal(art04Descriptor.formatLabel, "CSV");
  assert.equal(art04Descriptor.recordSummary, "5 satır × 8 kolon");
}

function assertLegacySchemaCompatibility() {
  const legacyArtifact = {
    id: "legacy-artifact",
    type: "document",
    subtype: "brief",
    title: "Legacy brief",
    description: "Legacy package artifact",
    content: { text: "Legacy content" },
    languageOrFormat: "text/plain",
    candidateVisible: true,
    sourceCaseHash: CASE_HASH,
  };
  const parsed = scenarioArtifactSchema.safeParse(legacyArtifact);
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  assert.equal(parsed.data.fileName, undefined);
  assert.equal(parsed.data.downloadable, undefined);
  assert.equal(
    candidateArtifactDownloadDescriptor({
      ...parsed.data,
      downloadable: false,
      candidateVisible: true,
    } as CandidateArtifactDto),
    null
  );
}

assertLogJsonlDescriptor();
assertPreviousObservabilityShape();
assertDocumentPolicy();
assertTableCsvDescriptor();
assertApiAndDatabaseDescriptors();
assertSourceCodeAndVisibility();
assertStructuredTechnicalDescriptors();
assertCanonicalStateCardsRenderAndDownload();
assertRelevantMaterialVisibility();
assertCandidateArtifactVisibilityContract();
assertLegacySchemaCompatibility();

console.log("candidate-artifact-download tests passed");
