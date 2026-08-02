import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FocusedQuestionModal,
  ScenarioDataPackSection,
  buildQuestionPlaceholder,
  composeStructuredAnswer,
  isEditableKeyboardTarget,
  parseStructuredAnswer,
  reportMissingCandidateQuestionMaterials,
  resolveCandidateQuestionMaterials,
  responseModeParts,
  shouldHandleCandidateModalShortcut,
} from "../components/candidate/dynamic-scenario-application";
import type {
  CandidateAnswerSectionDto,
  CandidateArtifactDto,
  CandidateScenarioWorkPackDto,
} from "../lib/candidate-scenario-package.types";

const REPORTED_SENTINEL = "CANDIDATE_REPORTED_OBSERVATION_SENTINEL";
const PUBLIC_FACT_SENTINEL = "CANDIDATE_PUBLIC_FACT_SENTINEL";
const EXPECTED_API_SURFACE_LABEL =
  "Etkilenecek kod veya API yüzeyleri";

function artifact(
  id: string,
  type: CandidateArtifactDto["type"],
  title: string,
  description: string,
  content: unknown,
  evidenceTier: CandidateArtifactDto["evidenceTier"] = "core"
): CandidateArtifactDto {
  return {
    id,
    type,
    subtype: `${type}_fixture`,
    title,
    description,
    fileName: `${id}.json`,
    languageOrFormat: "application/json",
    downloadable: true,
    candidateVisible: true,
    evidenceTier,
    content,
  };
}

function section(
  id: string,
  title: string,
  responseMode: CandidateAnswerSectionDto["responseMode"],
  expectedResponseParts: string[],
  relevantArtifactIds: string[]
): CandidateAnswerSectionDto {
  return {
    id,
    title,
    prompt: `${title} için kanıta dayalı yanıt ver.`,
    responseMode,
    expectedResponseParts,
    relevantArtifactIds,
    required: true,
    estimatedMinutes: 10,
  };
}

const artifacts = [
  artifact(
    "art-01-repro",
    "repro_observation",
    "Yeniden üretim gözlemleri",
    "Tarafsız yeniden üretim kayıtları.",
    {
      kind: "repro_observation",
      reproObservations: [
        {
          observationId: "obs-1",
          steps: ["İsteği gönder."],
          observedBehavior: "Yanıt kaydedildi.",
        },
      ],
    }
  ),
  artifact(
    "art-02-logs",
    "observability",
    "Uygulama logları",
    "Tarafsız servis logları.",
    {
      kind: "logs",
      logLines: [
        {
          timestamp: "2026-07-24T08:00:00Z",
          level: "info",
          message: "request completed",
          correlationId: "trace-1",
        },
      ],
    }
  ),
  artifact(
    "art-03-source",
    "code",
    "Kaynak kodu",
    "İlgili kaynak kod kesiti.",
    {
      code: "export function processRequest() { return true; }",
      fileName: "process-request.ts",
    }
  ),
  artifact(
    "art-04-snapshots",
    "data",
    "Durum snapshotları",
    "Tarafsız durum örnekleri.",
    {
      kind: "table",
      columns: [{ name: "state" }],
      rows: [{ state: "READY" }],
    }
  ),
  artifact(
    "art-05-api",
    "api",
    "API sözleşmesi",
    "",
    {
      method: "POST",
      path: "/api/requests",
      request: { requestId: "req-1" },
      successResponse: { accepted: true },
    },
    "supporting"
  ),
] satisfies CandidateArtifactDto[];

const q1 = section(
  "Q1",
  "Sorunları çerçevele",
  "diagnosis_and_recommendation",
  ["Bulgu", "Kanıt"],
  ["art-01-repro", "art-02-logs", "art-03-source", "art-04-snapshots"]
);
const q2 = section(
  "Q2",
  "Çözüm yaklaşımını tasarla",
  "diagnosis_and_recommendation",
  ["Bulgu", "Gerekçe", "Öneri", EXPECTED_API_SURFACE_LABEL],
  ["art-02-logs", "art-03-source", "art-05-api"]
);
const q3 = section(
  "Q3",
  "Doğrulama planını açıkla",
  "structured_text",
  ["Test yaklaşımı", "Başarı sinyalleri", "Riskler ve açık sorular"],
  ["art-02-logs", "art-03-source", "art-04-snapshots", "art-05-api"]
);
const q4 = section(
  "Q4",
  "Kararını özetle",
  "structured_text",
  ["Karar özeti"],
  [
    "art-01-repro",
    "art-02-logs",
    "art-03-source",
    "art-04-snapshots",
    "art-05-api",
  ]
);

const dataPack: CandidateScenarioWorkPackDto & { publicFacts: string[] } = {
  durationMinutes: 40,
  title: "Shipday offline Candidate UI fixture",
  description: "Yalnız renderer testi için kullanılan offline paket.",
  syntheticDataNotice: "Tüm veriler sentetiktir.",
  candidateBrief: {
    problem: "CANDIDATE_BRIEF_PROBLEM_SENTINEL",
    task: "CANDIDATE_BRIEF_TASK_SENTINEL",
    expectedDeliverables: ["CANDIDATE_EXPECTED_DELIVERABLE_SENTINEL"],
  },
  artifacts,
  answerSections: [q1, q2, q3, q4],
  ownershipPrompts: [],
  reportedObservations: [REPORTED_SENTINEL],
  publicFacts: [PUBLIC_FACT_SENTINEL],
};

const scenarioBrief = {
  problem: dataPack.candidateBrief.problem,
  symptoms: [REPORTED_SENTINEL, PUBLIC_FACT_SENTINEL],
  task: [
    dataPack.candidateBrief.task,
    `Beklenen çıktı: ${dataPack.candidateBrief.expectedDeliverables.join(", ")}`,
  ].join(" "),
};

function renderQuestion(
  answerSection: CandidateAnswerSectionDto,
  workPack: CandidateScenarioWorkPackDto = dataPack
) {
  return renderToStaticMarkup(
    createElement(FocusedQuestionModal, {
      fieldCount: workPack.answerSections.length,
      index: workPack.answerSections.indexOf(answerSection),
      label: answerSection.title,
      value: "",
      warning: "",
      scenarioBrief,
      dataPack: workPack,
      onChange: () => undefined,
      onTouched: () => undefined,
      onClose: () => undefined,
      onNext: () => undefined,
      hasNext: answerSection !== q4,
    })
  );
}

function textareaMarkup(markup: string) {
  return Array.from(
    markup.matchAll(/<textarea\b[^>]*>[\s\S]*?<\/textarea>/g),
    (match) => match[0]
  ).join("\n");
}

const workPackMarkup = renderToStaticMarkup(
  createElement(ScenarioDataPackSection, { dataPack })
);
assert.match(workPackMarkup, /Problem/);
assert.match(workPackMarkup, /CANDIDATE_BRIEF_PROBLEM_SENTINEL/);
assert.match(workPackMarkup, /Görev/);
assert.match(workPackMarkup, /CANDIDATE_BRIEF_TASK_SENTINEL/);
assert.match(workPackMarkup, /Beklenen çıktı/);
assert.match(workPackMarkup, /CANDIDATE_EXPECTED_DELIVERABLE_SENTINEL/);
assert.match(workPackMarkup, /Çalışma materyalleri/);
assert.match(workPackMarkup, /Ek destekleyici materyal \(1\)/);
for (const artifactTitle of artifacts.map((item) => item.title)) {
  assert.match(workPackMarkup, new RegExp(artifactTitle));
}
assert.equal(Array.from(workPackMarkup.matchAll(/>İndir</g)).length, artifacts.length);
assert.doesNotMatch(workPackMarkup, /raporlanan belirtiler/i);
assert.doesNotMatch(workPackMarkup, new RegExp(REPORTED_SENTINEL));
assert.doesNotMatch(workPackMarkup, new RegExp(PUBLIC_FACT_SENTINEL));
assert.deepEqual(dataPack.reportedObservations, [REPORTED_SENTINEL]);
assert.deepEqual(dataPack.publicFacts, [PUBLIC_FACT_SENTINEL]);

const q2Markup = renderQuestion(q2);
const q2Textareas = textareaMarkup(q2Markup);
assert.doesNotMatch(q2Markup, /Bu soruyla ilgili materyaller/);
assert.doesNotMatch(q2Markup, /question-related-materials/);
assert.doesNotMatch(q2Markup, />İndir</);
assert.match(q2Markup, /data-testid="answer-close"/);
assert.match(q2Markup, />Kapat<\/button>/);
assert.doesNotMatch(q2Markup, /Taslak olarak kaydet/);
assert.match(q2Markup, new RegExp(`4\\. ${EXPECTED_API_SURFACE_LABEL}`));
assert.doesNotMatch(
  q2Markup,
  /Bu kararın riskini veya kullanıcı etkisini açıkla\./
);
assert.doesNotMatch(q2Markup, /raporlanan belirtiler/i);
assert.doesNotMatch(q2Markup, new RegExp(REPORTED_SENTINEL));
assert.doesNotMatch(q2Markup, new RegExp(PUBLIC_FACT_SENTINEL));
assert.doesNotMatch(q2Textareas, /placeholder="[^"]+"/);
assert.ok(
  Array.from(q2Textareas.matchAll(/<textarea\b/g)).length ===
    q2.expectedResponseParts.length
);
assert.deepEqual(
  responseModeParts(q2).map((part) => [part.label, part.placeholder]),
  q2.expectedResponseParts.map((part) => [part, ""])
);
assert.equal(buildQuestionPlaceholder(), "");

function enterTextOneCharacterAtATime(
  partId: string,
  text: string,
  parts = responseModeParts(q2)
) {
  let serialized = "";
  for (const character of text) {
    const currentValues = parseStructuredAnswer(serialized, parts);
    serialized = composeStructuredAnswer(parts, {
      ...currentValues,
      [partId]: `${currentValues[partId] ?? ""}${character}`,
    });
  }
  return { serialized, values: parseStructuredAnswer(serialized, parts) };
}

const q2Parts = responseModeParts(q2);
for (const part of q2Parts) {
  const typed = enterTextOneCharacterAtATime(part.id, "deneme 123", q2Parts);
  assert.equal(typed.values[part.id], "deneme 123");
}
const whitespaceRichText = " deneme\u00a0123 ";
const whitespaceRichTyped = enterTextOneCharacterAtATime(
  q2Parts[0]!.id,
  whitespaceRichText,
  q2Parts
);
assert.equal(whitespaceRichTyped.values[q2Parts[0]!.id], whitespaceRichText);
const multilinePart = q2Parts[0]!;
const multilineTyped = enterTextOneCharacterAtATime(
  multilinePart.id,
  "deneme 123\nikinci satır",
  q2Parts
);
assert.equal(
  multilineTyped.values[multilinePart.id],
  "deneme 123\nikinci satır"
);
const editedText = `${multilineTyped.values[multilinePart.id]!.slice(0, -1)}x`;
const editedSerialized = composeStructuredAnswer(q2Parts, {
  ...multilineTyped.values,
  [multilinePart.id]: editedText.replace("123", "12"),
});
assert.equal(
  parseStructuredAnswer(editedSerialized, q2Parts)[multilinePart.id],
  "deneme 12\nikinci satıx"
);
const pastedText = "deneme 123 — yapıştırılan metin";
const pastedSerialized = composeStructuredAnswer(q2Parts, {
  [multilinePart.id]: pastedText,
});
assert.equal(
  parseStructuredAnswer(pastedSerialized, q2Parts)[multilinePart.id],
  pastedText
);

const legacyApiSection = section(
  "Q-LEGACY-API",
  "API tasarımı",
  "api_design",
  [],
  []
);
const legacyApiParts = responseModeParts(legacyApiSection);
assert.ok(legacyApiParts.some((part) => part.singleLine));
assert.ok(legacyApiParts.some((part) => !part.singleLine));
for (const part of legacyApiParts) {
  const typed = enterTextOneCharacterAtATime(
    part.id,
    "metin boşluklu",
    legacyApiParts
  );
  assert.equal(typed.values[part.id], "metin boşluklu");
}

function keyboardTarget(match: boolean, viaParent = false): EventTarget {
  const closest = () => (match ? ({} as Element) : null);
  return (viaParent ? { parentElement: { closest } } : { closest }) as unknown as EventTarget;
}

const editableTarget = keyboardTarget(true);
const contentEditableDescendant = keyboardTarget(true, true);
const buttonTarget = keyboardTarget(false);
assert.equal(isEditableKeyboardTarget(null), false);
assert.equal(isEditableKeyboardTarget({} as EventTarget), false);
assert.equal(isEditableKeyboardTarget(editableTarget), true);
assert.equal(isEditableKeyboardTarget(contentEditableDescendant), true);
for (const key of [" ", "Enter", "Backspace", "Delete", "a", "ı"]) {
  assert.equal(shouldHandleCandidateModalShortcut(key, editableTarget), false);
}
assert.equal(shouldHandleCandidateModalShortcut(" ", buttonTarget), true);
assert.equal(shouldHandleCandidateModalShortcut(" ", null), true);
assert.equal(shouldHandleCandidateModalShortcut("Escape", editableTarget), true);

const q3Markup = renderQuestion(q3);
const q3Textarea = textareaMarkup(q3Markup);
assert.equal(Array.from(q3Textarea.matchAll(/<textarea\b/g)).length, 1);
assert.doesNotMatch(q3Textarea, new RegExp(q3.prompt));
for (const expectedPart of q3.expectedResponseParts) {
  assert.doesNotMatch(q3Textarea, new RegExp(expectedPart));
}
for (const artifactTitle of artifacts.map((item) => item.title)) {
  assert.doesNotMatch(q3Textarea, new RegExp(artifactTitle));
}
assert.doesNotMatch(q3Textarea, /placeholder="[^"]+"/);
assert.match(q3Textarea, /></);
const q3TextWithSpaces = "deneme 123\nikinci satır";
const q3WithSpacesMarkup = renderToStaticMarkup(
  createElement(FocusedQuestionModal, {
    fieldCount: dataPack.answerSections.length,
    index: dataPack.answerSections.indexOf(q3),
    label: q3.title,
    value: q3TextWithSpaces,
    warning: "",
    scenarioBrief,
    dataPack,
    onChange: () => undefined,
    onTouched: () => undefined,
    onClose: () => undefined,
    onNext: () => undefined,
    hasNext: true,
  })
);
assert.match(q3WithSpacesMarkup, /deneme 123\nikinci satır/);

const q2Resolution = resolveCandidateQuestionMaterials(q2, dataPack);
assert.deepEqual(
  q2Resolution.artifacts.map((item) => item.id),
  ["art-02-logs", "art-03-source", "art-05-api"]
);
assert.equal(q2Resolution.missingArtifactCount, 0);
for (const title of ["Uygulama logları", "Kaynak kodu", "API sözleşmesi"]) {
  assert.doesNotMatch(q2Markup, new RegExp(title));
}

const expectedShipdayMatrix = new Map([
  [q1, ["art-01-repro", "art-02-logs", "art-03-source", "art-04-snapshots"]],
  [q2, ["art-02-logs", "art-03-source", "art-05-api"]],
  [q3, ["art-02-logs", "art-03-source", "art-04-snapshots", "art-05-api"]],
  [
    q4,
    [
      "art-01-repro",
      "art-02-logs",
      "art-03-source",
      "art-04-snapshots",
      "art-05-api",
    ],
  ],
]);
for (const [answerSection, expectedIds] of expectedShipdayMatrix) {
  assert.deepEqual(
    resolveCandidateQuestionMaterials(answerSection, dataPack).artifacts.map(
      (item) => item.id
    ),
    expectedIds
  );
}

const missingSection = section(
  "Q-MISSING",
  "Eksik materyal güvenliği",
  "structured_text",
  ["Yanıt"],
  ["art-02-logs", "missing-artifact"]
);
const missingResolution = resolveCandidateQuestionMaterials(
  missingSection,
  dataPack
);
assert.deepEqual(
  missingResolution.artifacts.map((item) => item.id),
  ["art-02-logs"]
);
assert.equal(missingResolution.missingArtifactCount, 1);
let diagnostic:
  | { message: string; context: Record<string, unknown> }
  | undefined;
reportMissingCandidateQuestionMaterials(
  missingSection.id,
  missingResolution.missingArtifactCount,
  (message, context) => {
    diagnostic = { message, context };
  }
);
assert.ok(diagnostic);
assert.equal(diagnostic.context.missingArtifactCount, 1);
assert.doesNotMatch(JSON.stringify(diagnostic), /missing-artifact/);
const missingPack = {
  ...dataPack,
  answerSections: [missingSection],
};
const missingMarkup = renderQuestion(missingSection, missingPack);
assert.doesNotMatch(
  missingMarkup,
  /Uygulama logları|Kaynak kodu|API sözleşmesi|Durum snapshotları/
);
assert.doesNotMatch(missingMarkup, /question-related-materials|>İndir</);
assert.doesNotMatch(missingMarkup, /missing-artifact/);

const candidateSource = readFileSync(
  "components/candidate/dynamic-scenario-application.tsx",
  "utf8"
);
assert.doesNotMatch(candidateSource, /raporlanan belirtiler/i);
const scenarioStepSource = candidateSource.slice(
  candidateSource.indexOf("function ScenarioStep({"),
  candidateSource.indexOf("export type CandidateScenarioBrief =")
);
assert.match(
  scenarioStepSource,
  /const openQuestion = \(label: string\) => \{[\s\S]*setActiveField\(label\);[\s\S]*setModalField\(label\);/
);
assert.match(scenarioStepSource, /textFields\.map\(\(label, index\) =>/);
assert.match(scenarioStepSource, /onClick=\{\(\) => openQuestion\(label\)\}/);
assert.match(
  scenarioStepSource,
  /onChange=\{\(value\) => onAnswer\(modalField, value\)\}/
);
assert.match(scenarioStepSource, /onClose=\{closeQuestion\}/);
const closeQuestionSource = scenarioStepSource.slice(
  scenarioStepSource.indexOf("const closeQuestion = () => {"),
  scenarioStepSource.indexOf("const goToNextQuestion = () => {")
);
assert.match(closeQuestionSource, /setModalField\(null\)/);
assert.doesNotMatch(closeQuestionSource, /onAnswer|submit|progress/i);
const focusedQuestionModalSource = candidateSource.slice(
  candidateSource.indexOf("export function FocusedQuestionModal({"),
  candidateSource.indexOf("function ResponseModeEditor({")
);
assert.doesNotMatch(focusedQuestionModalSource, /preventDefault|stopPropagation/);
assert.match(
  focusedQuestionModalSource,
  /onClick=\{onClose\}[\s\S]*data-testid="answer-close"[\s\S]*>\s*Kapat\s*<\/Button>/
);
assert.doesNotMatch(
  focusedQuestionModalSource,
  /Bu soruyla ilgili materyaller|question-related-materials|ScenarioArtifactCard|Taslak olarak kaydet/
);
assert.doesNotMatch(scenarioStepSource, /lockedAt|lockQuestion|Cevabı kilitle/);
assert.match(
  scenarioStepSource,
  /submissionReadiness\.completedRequiredSectionCount/
);

console.log("candidate-question-ui tests passed");
