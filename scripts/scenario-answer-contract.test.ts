import assert from "node:assert/strict";
import {
  canonicalizeScenarioAnswer,
  evaluateScenarioSubmissionReadiness,
  hasScenarioAnswerContent,
  resolveEffectiveRequiredSections,
  scenarioAnswerPartId,
  validateScenarioAnswerSection,
  type ScenarioAnswerContractSection,
  type ScenarioAnswerSubmission,
} from "../lib/scenario-answer-contract";

function section(
  id: string,
  required: boolean | undefined,
  responseMode = "structured_text",
  expectedResponseParts: string[] = ["analysis"]
): ScenarioAnswerContractSection {
  return {
    id,
    title: `Section ${id}`,
    responseMode,
    expectedResponseParts,
    ...(required === undefined ? {} : { required }),
  };
}

function textAnswer(id: string, value: string): ScenarioAnswerSubmission {
  return { answerSectionId: id, value };
}

const allFalse = [
  section("Q1", false),
  section("Q2", false),
  section("Q3", false),
];
const allFalsePolicy = resolveEffectiveRequiredSections(allFalse);
assert.equal(allFalsePolicy.requiredSections.length, 3);
assert.ok(
  allFalsePolicy.sections.every(
    (item) =>
      item.effectiveRequired &&
      item.requiredSource === "legacy_no_required_sections"
  )
);

const allMissing = [
  section("Q1", undefined),
  section("Q2", undefined),
  section("Q3", undefined),
];
assert.equal(resolveEffectiveRequiredSections(allMissing).requiredSections.length, 3);

const mixed = [section("Q1", true), section("Q2", false), section("Q3", false)];
const mixedPolicy = resolveEffectiveRequiredSections(mixed);
assert.deepEqual(
  mixedPolicy.requiredSections.map((item) => item.sectionId),
  ["Q1"]
);
assert.equal(mixedPolicy.sections[1]?.effectiveRequired, false);

assert.equal(hasScenarioAnswerContent(textAnswer("Q1", "     ")), false);
assert.deepEqual(
  validateScenarioAnswerSection(section("Q1", true), textAnswer("Q1", "short")),
  {
    hasContent: true,
    complete: false,
    requirementSatisfied: false,
    missingPartIds: [],
    errors: ["SCENARIO_ANSWER_TEXT_TOO_SHORT"],
  }
);
const longText = "A".repeat(30);
assert.equal(
  validateScenarioAnswerSection(
    section("Q1", true),
    textAnswer("Q1", longText)
  ).complete,
  true
);

const structured = section(
  "Q1",
  true,
  "diagnosis_and_recommendation",
  ["risk", "user impact", "recommendation"]
);
assert.equal(scenarioAnswerPartId("user impact", 1), "user_impact");
const partialStructured: ScenarioAnswerSubmission = {
  answerSectionId: "Q1",
  value: "candidate draft",
  parts: { risk: "R1", user_impact: "U1" },
};
assert.deepEqual(
  validateScenarioAnswerSection(structured, partialStructured).missingPartIds,
  ["recommendation"]
);
const completeStructured: ScenarioAnswerSubmission = {
  ...partialStructured,
  parts: { risk: "R1", user_impact: "U1", recommendation: "F1" },
};
assert.equal(
  validateScenarioAnswerSection(structured, completeStructured).complete,
  true
);

const optionalEmpty = validateScenarioAnswerSection(
  section("Q2", false),
  textAnswer("Q2", ""),
  { effectiveRequired: false }
);
assert.equal(optionalEmpty.hasContent, false);
assert.equal(optionalEmpty.complete, false);
assert.equal(optionalEmpty.requirementSatisfied, true);

const mixedWithOptionalDraft = evaluateScenarioSubmissionReadiness(mixed, [
  textAnswer("Q1", longText),
  textAnswer("Q2", "draft"),
]);
assert.equal(mixedWithOptionalDraft.ready, true);
assert.deepEqual(mixedWithOptionalDraft.incompleteSectionIds, []);

const emptyReadiness = evaluateScenarioSubmissionReadiness(allFalse, []);
assert.equal(emptyReadiness.ready, false);
assert.equal(emptyReadiness.requiredSectionCount, 3);
assert.equal(emptyReadiness.completedRequiredSectionCount, 0);
assert.deepEqual(emptyReadiness.missingSectionIds, ["Q1", "Q2", "Q3"]);

const q1Readiness = evaluateScenarioSubmissionReadiness(allFalse, [
  textAnswer("Q1", longText),
]);
assert.equal(q1Readiness.completedRequiredSectionCount, 1);
assert.equal(q1Readiness.ready, false);

const completeReadiness = evaluateScenarioSubmissionReadiness(
  allFalse,
  allFalse.map((item) => textAnswer(item.id, longText))
);
assert.equal(completeReadiness.completedRequiredSectionCount, 3);
assert.equal(completeReadiness.ready, true);

const hostileReadiness = evaluateScenarioSubmissionReadiness(allFalse, [
  textAnswer("Q1", longText),
  textAnswer("Q1", longText),
  textAnswer("FOREIGN", longText),
]);
assert.deepEqual(hostileReadiness.duplicateSectionIds, ["Q1"]);
assert.deepEqual(hostileReadiness.unknownSectionIds, ["FOREIGN"]);
assert.equal(hostileReadiness.ready, false);

const duplicateContract = resolveEffectiveRequiredSections([
  section("Q1", true),
  section("Q1", true),
]);
assert.equal(duplicateContract.valid, false);
assert.deepEqual(duplicateContract.duplicateSectionIds, ["Q1"]);

const canonical = canonicalizeScenarioAnswer(structured, completeStructured);
assert.equal(canonical.answerSectionId, "Q1");
assert.equal(canonical.label, "Section Q1");
assert.match(canonical.value, /### risk\nR1/);
assert.match(canonical.value, /### user impact\nU1/);
assert.deepEqual(canonical.parts, completeStructured.parts);

console.log("scenario-answer-contract tests passed");
