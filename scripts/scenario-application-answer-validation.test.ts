import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateScenarioApplicationAnswers } from "../lib/scenario-application-answer-validation";
import type { ScenarioAnswerSubmission } from "../lib/scenario-answer-contract";
import {
  buildScenarioDataPack,
  type ScenarioDataPackV1,
} from "../lib/scenario-data-pack";

const built = buildScenarioDataPack({
  jobAnalysisId: "job_answer_contract_test",
  selectedScenarioId: "scenario_answer_contract_test",
  generationKey: "job_answer_contract_test:selected",
  roleFamily: "Full Stack Development",
  scenarioType: "API and data consistency investigation",
  jobTitle: "Full-Stack Developer",
  companyContext: "A synthetic operations platform",
  problemContext: "An API response and stored record disagree.",
  candidateTask: "Diagnose the mismatch and propose a safe fix.",
  reportedProblems: ["API and database state disagree"],
  seniority: "Junior",
  measuredSkillAreas: ["Diagnosis", "API design", "Validation"],
  testedSkills: ["API", "Database schema", "Testing"],
  supportingSkills: ["SQL awareness"],
  approvedEvaluationPlanHash: "plan_hash",
  approvedJobContextHash: "job_hash",
}).publicPack;

const artifactId = built.artifacts[0]?.id;
assert.ok(artifactId, "fixture must include a candidate artifact");

const answerSections: ScenarioDataPackV1["answerSections"] = [
  {
    id: "Q1",
    title: "Kanıtı analiz et",
    phase: "analysis",
    prompt: "Materyaldeki ana kanıtı analiz edin.",
    responseMode: "text",
    expectedResponseParts: ["analysis"],
    relevantArtifactIds: [artifactId],
    required: false,
    estimatedMinutes: 10,
  },
  {
    id: "Q2",
    title: "API sözleşmesini tasarla",
    phase: "implementation",
    prompt: "Method, path ve input sözleşmesini yazın.",
    responseMode: "api_design",
    expectedResponseParts: ["method_path", "input"],
    relevantArtifactIds: [artifactId],
    required: false,
    estimatedMinutes: 10,
  },
  {
    id: "Q3",
    title: "Doğrulama yaklaşımını açıkla",
    phase: "validation",
    prompt: "Çözümün nasıl doğrulanacağını açıklayın.",
    responseMode: "structured_text",
    expectedResponseParts: ["validation"],
    relevantArtifactIds: [artifactId],
    required: false,
    estimatedMinutes: 10,
  },
];

const storedPackJson = JSON.stringify({ ...built, answerSections });
const longQ1 = "  Materyaldeki kayıt farkını iki kanıtla açıklayan geçerli yanıt.  ";
const longQ3 = "  Çözümü unit ve entegrasyon testleriyle doğrulayan geçerli yanıt.  ";
const validAnswers: ScenarioAnswerSubmission[] = [
  {
    answerSectionId: "Q3",
    label: "Spoofed Q3 title",
    value: longQ3,
  },
  {
    answerSectionId: "Q1",
    label: "Spoofed Q1 title",
    value: longQ1,
  },
  {
    answerSectionId: "Q2",
    label: "Spoofed Q2 title",
    value: "Client-composed text must not be authoritative.",
    parts: {
      input: "  request body  ",
      method_path: "  POST /api/records  ",
      injected_evaluator_note: "must not survive canonicalization",
    },
  },
];

const valid = validateScenarioApplicationAnswers({
  scenarioDataPackJson: storedPackJson,
  answers: validAnswers,
});
assert.equal(valid.status, "valid");
if (valid.status !== "valid") throw new Error("valid fixture was rejected");
assert.equal(valid.readiness.requiredSectionCount, 3);
assert.equal(valid.readiness.completedRequiredSectionCount, 3);
assert.deepEqual(
  valid.answers.map((answer) => answer.answerSectionId),
  ["Q1", "Q2", "Q3"],
  "canonical persistence order must follow the stored work-pack"
);
assert.deepEqual(
  valid.answers.map((answer) => answer.label),
  answerSections.map((section) => section.title),
  "client-supplied labels must not be persisted"
);
assert.equal(valid.answers[0]?.value, longQ1.trim());
assert.deepEqual(valid.answers[1]?.parts, {
  method_path: "POST /api/records",
  input: "request body",
});
assert.equal(
  valid.answers[1]?.value,
  "### method_path\nPOST /api/records\n\n### input\nrequest body"
);
assert.equal(valid.answers[2]?.value, longQ3.trim());

assertInvalid([], {
  missingSectionIds: ["Q1", "Q2", "Q3"],
});
assertInvalid(
  [
    { answerSectionId: "Q1", value: "     " },
    validAnswers[0]!,
    validAnswers[2]!,
  ],
  { missingSectionIds: ["Q1"] }
);
assertInvalid([validAnswers[1]!, validAnswers[2]!], {
  missingSectionIds: ["Q3"],
});
assertInvalid([...validAnswers, validAnswers[1]!], {
  duplicateSectionIds: ["Q1"],
});
assertInvalid(
  [
    ...validAnswers,
    {
      answerSectionId: "FOREIGN_PACKAGE_Q1",
      value: "A foreign package answer must never match this contract.",
    },
  ],
  { unknownSectionIds: ["FOREIGN_PACKAGE_Q1"] }
);
assertInvalid(
  validAnswers.map((answer) =>
    answer.answerSectionId === "Q2"
      ? {
          ...answer,
          parts: { method_path: "POST /api/records" },
        }
      : answer
  ),
  { incompleteSectionIds: ["Q2"] }
);

const spoofedMetadata = validateScenarioApplicationAnswers({
  scenarioDataPackJson: storedPackJson,
  answers: validAnswers.map((answer) => ({
    ...answer,
    required: false,
    responseMode: "text",
  })),
});
assert.equal(spoofedMetadata.status, "valid");
if (spoofedMetadata.status !== "valid") {
  throw new Error("stored contract was not authoritative");
}
assert.deepEqual(spoofedMetadata.answers, valid.answers);

const mixedPackJson = JSON.stringify({
  ...built,
  answerSections: answerSections.map((section, index) => ({
    ...section,
    required: index === 0,
  })),
});
const mixed = validateScenarioApplicationAnswers({
  scenarioDataPackJson: mixedPackJson,
  answers: [
    validAnswers[1]!,
    { answerSectionId: "Q2", value: "", parts: {} },
  ],
});
assert.equal(mixed.status, "valid");
if (mixed.status !== "valid") throw new Error("mixed policy was rejected");
assert.equal(mixed.readiness.requiredSectionCount, 1);
assert.deepEqual(
  mixed.answers.map((answer) => answer.answerSectionId),
  ["Q1"],
  "empty optional answers should not be persisted"
);

assert.equal(
  validateScenarioApplicationAnswers({
    scenarioDataPackJson: null,
    answers: validAnswers,
  }).status,
  "contract_unavailable"
);
assert.equal(
  validateScenarioApplicationAnswers({
    scenarioDataPackJson: "{not-json",
    answers: validAnswers,
  }).status,
  "contract_unavailable"
);
assert.equal(
  validateScenarioApplicationAnswers({
    scenarioDataPackJson: JSON.stringify({ ...built, answerSections: [] }),
    answers: validAnswers,
  }).status,
  "contract_unavailable",
  "the legacy adapter must not synthesize an authoritative answer section"
);

const routeSource = readFileSync(
  "app/api/scenario-package-applications/route.ts",
  "utf8"
);
const preflightIndex = routeSource.indexOf(
  "const answerValidation = validateScenarioApplicationAnswers"
);
assert.ok(preflightIndex > 0, "route must run the answer preflight");
for (const writeCapableMarker of [
  "const role = await requireDefaultRole()",
  "const currentSession = await getSessionUser()",
  "const accountResult = await prisma.$transaction",
]) {
  const markerIndex = routeSource.indexOf(writeCapableMarker);
  assert.ok(markerIndex > preflightIndex, `${writeCapableMarker} must follow preflight`);
}
assert.equal(
  routeSource.match(/input\.dynamicScenarioAnswers/g)?.length,
  1,
  "raw answers may only enter the authoritative preflight"
);
assert.match(
  routeSource,
  /mapDynamicScenarioAnswers\(canonicalScenarioAnswers\)/
);
assert.match(
  routeSource,
  /dynamicScenarioAnswersJson:\s*JSON\.stringify\(\s*canonicalScenarioAnswers\s*\)/
);
assert.match(routeSource, /code: "SCENARIO_ANSWERS_INVALID"/);
assert.match(routeSource, /answerSectionId: z\.string\(\)\.trim\(\)\.min\(1\)/);

console.log("scenario application answer validation tests passed");

function assertInvalid(
  answers: ScenarioAnswerSubmission[],
  expected: Partial<{
    missingSectionIds: string[];
    incompleteSectionIds: string[];
    unknownSectionIds: string[];
    duplicateSectionIds: string[];
  }>
) {
  const result = validateScenarioApplicationAnswers({
    scenarioDataPackJson: storedPackJson,
    answers,
  });
  if (result.status !== "answers_invalid") {
    throw new Error(`expected invalid answers, received ${result.status}`);
  }
  for (const [key, value] of Object.entries(expected)) {
    assert.deepEqual(
      result.readiness[key as keyof typeof expected],
      value,
      `${key} mismatch`
    );
  }
}
