import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildCandidateScenarioAnswerSubmissions,
  responseModeParts,
  scenarioAnswerStatus,
  scenarioAnswerSubmissionBlockMessage,
} from "../components/candidate/dynamic-scenario-application";
import { evaluateScenarioSubmissionReadiness } from "../lib/scenario-answer-contract";
import type { ScenarioDataPackV1 } from "../lib/scenario-data-pack";

type AnswerSection = ScenarioDataPackV1["answerSections"][number];

function section(overrides: Partial<AnswerSection>): AnswerSection {
  return {
    id: "Q1",
    title: "En kritik riskleri teşhis et",
    phase: "diagnosis",
    prompt: "Sayfa çıktısını inceleyerek riskleri listele.",
    responseMode: "issue_evidence_recommendation",
    expectedResponseParts: ["risk", "evidence", "userImpact"],
    relevantArtifactIds: ["A1"],
    required: false,
    estimatedMinutes: 20,
    ...overrides,
  };
}

const q1Parts = responseModeParts(section({}));
assert.deepEqual(
  q1Parts.map((part) => [part.id, part.label]),
  [
    ["risk", "risk"],
    ["evidence", "evidence"],
    ["userImpact", "userImpact"],
  ]
);
assert.ok(q1Parts.every((part) => part.placeholder === ""));

const unknownCamelCaseParts = responseModeParts(
  section({
    responseMode: "diagnosis_and_recommendation",
    expectedResponseParts: ["browserPaintEvidence"],
  })
);
assert.equal(unknownCamelCaseParts.length, 1);
assert.equal(unknownCamelCaseParts[0]?.id, "browserPaintEvidence");
assert.equal(unknownCamelCaseParts[0]?.label, "browserPaintEvidence");
assert.equal(unknownCamelCaseParts[0]?.testId, "answer-text-editor");
assert.equal(unknownCamelCaseParts[0]?.placeholder, "");

const emptyExpectedParts = responseModeParts(
  section({
    responseMode: "unknown_mode" as AnswerSection["responseMode"],
    expectedResponseParts: [],
  })
);
assert.deepEqual(
  emptyExpectedParts.map((part) => [part.id, part.label]),
  [["answer", "Yanıtın"]]
);

const productDesignerSections = [
  section({
    id: "Q1",
    title: "Mevcut tutarsızlıkları çerçeveleme",
    responseMode: "diagnosis_and_recommendation",
    expectedResponseParts: [
      "Temel tutarsızlıkların özeti",
      "Kullanıcı algısına etkiler",
      "Ürün açısından öncelikli problem çerçevesi",
    ],
    required: false,
  }),
  section({
    id: "Q2",
    title: "Tutarlı deneyim kurgusu",
    responseMode: "structured_text",
    expectedResponseParts: [
      "Ortak bilgi hiyerarşisi",
      "Web ve mobil ilkeleri",
      "Durum/aksiyon/süre sunumu",
      "Responsive ve erişilebilirlik notları",
    ],
    required: false,
  }),
  section({
    id: "Q3",
    title: "Doğrulama yaklaşımı",
    responseMode: "test_plan",
    expectedResponseParts: [
      "Test yaklaşımı",
      "Başarı sinyalleri",
      "İzlenecek kullanıcı davranışları",
      "Riskler ve açık sorular",
    ],
    required: false,
  }),
];

const completeTextAnswer =
  "Materyaldeki kanıtı, kullanıcı etkisini ve karar gerekçesini açıkça belirtiyorum.";
const completeProductDesignerAnswers = Object.fromEntries(
  productDesignerSections.map((answerSection) => [
    answerSection.title,
    answerSection.responseMode === "structured_text"
      ? completeTextAnswer
      : responseModeParts(answerSection)
          .map(
            (part) =>
              `### ${part.label}\nBu parça için kanıta dayalı geçerli yanıt.`
          )
          .join("\n\n"),
  ])
);

function productDesignerReadiness(answerCount: number) {
  const answers = Object.fromEntries(
    productDesignerSections
      .slice(0, answerCount)
      .map((answerSection) => [
        answerSection.title,
        completeProductDesignerAnswers[answerSection.title],
      ])
  );
  const submissions = buildCandidateScenarioAnswerSubmissions(
    productDesignerSections,
    answers
  );
  return {
    submissions,
    readiness: evaluateScenarioSubmissionReadiness(
      productDesignerSections,
      submissions
    ),
  };
}

for (const [answerCount, expectedCompleted, expectedReady] of [
  [0, 0, false],
  [1, 1, false],
  [2, 2, false],
  [3, 3, true],
] as const) {
  const { submissions, readiness } = productDesignerReadiness(answerCount);
  assert.equal(readiness.requiredSectionCount, 3);
  assert.equal(readiness.completedRequiredSectionCount, expectedCompleted);
  assert.equal(readiness.ready, expectedReady);
  if (!expectedReady) {
    assert.equal(
      scenarioAnswerSubmissionBlockMessage(readiness),
      `Değerlendirmeyi göndermek için ${3 - expectedCompleted} zorunlu bölüm daha tamamlanmalı.`
    );
  }
  assert.deepEqual(
    submissions.map((answer) => answer.answerSectionId),
    ["Q1", "Q2", "Q3"]
  );
  assert.ok(submissions.every((answer) => answer.parts !== undefined));
}

const whitespaceSubmissions = buildCandidateScenarioAnswerSubmissions(
  productDesignerSections,
  Object.fromEntries(
    productDesignerSections.map((answerSection) => [answerSection.title, "    "])
  )
);
const whitespaceReadiness = evaluateScenarioSubmissionReadiness(
  productDesignerSections,
  whitespaceSubmissions
);
assert.equal(whitespaceReadiness.completedRequiredSectionCount, 0);
assert.equal(whitespaceReadiness.ready, false);

const progressBeforeModalVisit = productDesignerReadiness(0).readiness;
const touchedFields = { [productDesignerSections[0]!.title]: true };
assert.equal(touchedFields[productDesignerSections[0]!.title], true);
const progressAfterModalVisit = productDesignerReadiness(0).readiness;
assert.equal(
  progressAfterModalVisit.completedRequiredSectionCount,
  progressBeforeModalVisit.completedRequiredSectionCount
);

assert.equal(
  scenarioAnswerStatus("", productDesignerSections[0]),
  "Cevaplanmadı"
);
assert.equal(
  scenarioAnswerStatus("Kısa taslak", productDesignerSections[0]),
  "Taslak var"
);
assert.equal(
  scenarioAnswerStatus(
    completeProductDesignerAnswers[productDesignerSections[0]!.title]!,
    productDesignerSections[0]
  ),
  "Tamamlandı"
);

const structuredSection = section({
  id: "Q-STRUCTURED",
  title: "Kanıtlı risk analizi",
  responseMode: "diagnosis_and_recommendation",
  expectedResponseParts: ["risk", "evidence", "userImpact"],
  required: true,
});
const [structuredSubmission] = buildCandidateScenarioAnswerSubmissions(
  [structuredSection],
  {
    [structuredSection.title]:
      "### risk\nKritik state kaybı\n\n### evidence\nAltı kayıt boş görünüyor\n\n### userImpact\nAday materyali inceleyemiyor",
  }
);
assert.equal(structuredSubmission?.answerSectionId, "Q-STRUCTURED");
assert.equal(structuredSubmission?.label, structuredSection.title);
assert.deepEqual(structuredSubmission?.parts, {
  risk: "Kritik state kaybı",
  evidence: "Altı kayıt boş görünüyor",
  userImpact: "Aday materyali inceleyemiyor",
});

const candidateSource = readFileSync(
  "components/candidate/dynamic-scenario-application.tsx",
  "utf8"
);
const submitStart = candidateSource.indexOf("const submit = async () => {");
const submitEnd = candidateSource.indexOf("\n  return (", submitStart);
const submitSource = candidateSource.slice(submitStart, submitEnd);
assert.ok(submitStart >= 0 && submitEnd > submitStart);
assert.ok(
  submitSource.indexOf("if (!scenarioSubmissionReadiness.ready)") <
    submitSource.indexOf('fetch("/api/scenario-package-applications"')
);
assert.match(
  submitSource,
  /if \(!scenarioSubmissionReadiness\.ready\)[\s\S]*?state: "error"[\s\S]*?return;/
);
assert.match(submitSource, /dynamicScenarioAnswers: scenarioAnswerSubmissions/);

const openQuestionStart = candidateSource.indexOf(
  "const openQuestion = (label: string) => {"
);
const closeQuestionStart = candidateSource.indexOf(
  "const closeQuestion = () => {",
  openQuestionStart
);
const openQuestionSource = candidateSource.slice(
  openQuestionStart,
  closeQuestionStart
);
assert.match(openQuestionSource, /setActiveField\(label\)/);
assert.match(openQuestionSource, /setModalField\(label\)/);
assert.doesNotMatch(openQuestionSource, /onAnswer/);

console.log("candidate-answer-field-render tests passed");
