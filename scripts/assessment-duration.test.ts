import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assessmentDurationWarningMessage,
  requiredAnswerSectionTotalMinutes,
  resolveEffectiveAssessmentDuration,
} from "../lib/assessment-duration";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  compileAiWorkPackOutput,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import { buildScenarioPackageStagingIdentity } from "../lib/scenario-package-staging";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";
import {
  ARTIFACT_PLANNER_VERSION,
  validateScenarioDataPack,
} from "../lib/scenario-work-pack";

const underWarning =
  "WORK_PACK_DURATION_BELOW_REQUIRED_QUESTION_TOTAL" as const;
const highWarning =
  "WORK_PACK_DURATION_UNUSUALLY_ABOVE_REQUIRED_QUESTION_TOTAL" as const;

function sections(
  minutes: number[],
  required: boolean[] = minutes.map(() => true)
) {
  return minutes.map((estimatedMinutes, index) => ({
    required: required[index],
    estimatedMinutes,
  }));
}

function assertResolutionPolicy() {
  const normal = resolveEffectiveAssessmentDuration({
    workPack: { durationMinutes: 75, answerSections: sections([25, 20, 20]) },
  });
  assert.equal(normal.durationMinutes, 75);
  assert.equal(normal.source, "work_pack");
  assert.equal(normal.requiredQuestionTotalMinutes, 65);
  assert.equal(normal.differenceMinutes, 10);
  assert.deepEqual(normal.warnings, []);

  const below = resolveEffectiveAssessmentDuration({
    workPack: { durationMinutes: 50, answerSections: sections([20, 20, 20]) },
  });
  assert.equal(below.durationMinutes, 60);
  assert.equal(below.source, "question_total_floor");
  assert.equal(below.differenceMinutes, -10);
  assert.deepEqual(below.warnings, [underWarning]);

  const boundary = resolveEffectiveAssessmentDuration({
    workPack: { durationMinutes: 85, answerSections: sections([20, 20, 20]) },
  });
  assert.equal(boundary.durationMinutes, 85);
  assert.equal(boundary.differenceMinutes, 25);
  assert.deepEqual(boundary.warnings, []);

  const above = resolveEffectiveAssessmentDuration({
    workPack: { durationMinutes: 86, answerSections: sections([20, 20, 20]) },
  });
  assert.equal(above.durationMinutes, 86);
  assert.equal(above.differenceMinutes, 26);
  assert.deepEqual(above.warnings, [highWarning]);

  const missingAiDuration = resolveEffectiveAssessmentDuration({
    workPack: {
      durationMinutes: Number.NaN,
      answerSections: sections([20, 20, 20]),
    },
  });
  assert.equal(missingAiDuration.durationMinutes, 60);
  assert.equal(missingAiDuration.source, "question_total_floor");

  const noSections = resolveEffectiveAssessmentDuration({
    workPack: { durationMinutes: 75, answerSections: [] },
  });
  assert.equal(noSections.durationMinutes, 75);
  assert.equal(noSections.source, "work_pack");
  assert.equal(noSections.requiredQuestionTotalMinutes, null);

  assert.equal(
    requiredAnswerSectionTotalMinutes(
      sections([20, 40], [true, false])
    ),
    20,
    "optional sections must not contribute to the hard floor"
  );
  assert.equal(
    requiredAnswerSectionTotalMinutes([
      { estimatedMinutes: 15 },
      { estimatedMinutes: 20 },
      { estimatedMinutes: Number.POSITIVE_INFINITY },
      { estimatedMinutes: 0 },
      { estimatedMinutes: "10" },
    ]),
    35,
    "legacy packages with no explicit required section should sum valid sections"
  );

  const approvedPlan = resolveEffectiveAssessmentDuration({
    approvedEvaluationPlanDurationMinutes: 75,
    candidateTimeLimitMinutes: 45,
  });
  assert.equal(approvedPlan.durationMinutes, 75);
  assert.equal(approvedPlan.source, "approved_evaluation_plan");

  const candidateLimit = resolveEffectiveAssessmentDuration({
    candidateTimeLimitMinutes: 45,
  });
  assert.equal(candidateLimit.durationMinutes, 45);
  assert.equal(candidateLimit.source, "candidate_time_limit");

  const suggestionOnly = resolveEffectiveAssessmentDuration({});
  assert.equal(suggestionOnly.durationMinutes, null);
  assert.equal(suggestionOnly.source, "none");
}

function questionsWithMinutes(
  minutes: number[],
  required = true
): AiWorkPackOutput["questions"] {
  const base = buildValidAiWorkPackOutput().questions;
  return minutes.map((estimatedMinutes, index) => ({
    ...base[index % base.length],
    id: `duration_question_${index + 1}`,
    title: `Duration question ${index + 1}`,
    required,
    estimatedMinutes,
  }));
}

function compile(
  durationMinutes: number,
  questionMinutes: number[],
  required = true
) {
  const output = buildValidAiWorkPackOutput({
    durationMinutes,
    questions: questionsWithMinutes(questionMinutes, required),
  });
  return compileAiWorkPackOutput(
    buildAiWorkPackTestInput(),
    {
      ...output,
      artifacts: output.artifacts.filter(
        (artifact) => artifact.id !== "art_test_cases"
      ),
      ownershipPrompts: output.ownershipPrompts.map((prompt) => ({
        ...prompt,
        relevantArtifactIds: prompt.relevantArtifactIds.filter(
          (artifactId) => artifactId !== "art_test_cases"
        ),
      })),
    }
  );
}

function assertCompilerPolicy() {
  const below = compile(50, [20, 20, 20]);
  assert.equal(below.publicPack.durationMinutes, 60);
  assert.equal(below.caseSpec.durationMinutes, 60);
  assert.ok(
    below.validation.warnings.includes(
      assessmentDurationWarningMessage(underWarning)
    )
  );

  const normal = compile(75, [25, 20, 20]);
  assert.equal(normal.publicPack.durationMinutes, 75);
  assert.doesNotMatch(
    normal.validation.warnings.join("\n"),
    /required answer-section total|Answer sections estimate 65 minutes/
  );

  const boundary = compile(85, [20, 20, 20]);
  assert.equal(boundary.publicPack.durationMinutes, 85);
  assert.equal(
    boundary.validation.warnings.includes(
      assessmentDurationWarningMessage(highWarning)
    ),
    false
  );

  const high = compile(86, [20, 20, 20]);
  assert.equal(high.publicPack.durationMinutes, 86);
  assert.ok(
    high.validation.warnings.includes(
      assessmentDurationWarningMessage(highWarning)
    )
  );

  const highUnclamped = compile(90, [20, 20, 20]);
  assert.equal(highUnclamped.publicPack.durationMinutes, 90);

  const repeated = compile(50, [20, 20, 20]);
  assert.equal(repeated.publicPack.durationMinutes, 60);
  assert.equal(repeated.publicPack.packHash, below.publicPack.packHash);
  assert.equal(repeated.caseSpec.caseHash, below.caseSpec.caseHash);

  const rawOptional = compile(75, [20, 25, 15], false);
  assert.deepEqual(
    rawOptional.publicPack.answerSections.map((section) => section.required),
    [true, true, true],
    "AI core questions must be required by compiler policy"
  );
  assert.equal(rawOptional.publicPack.durationMinutes, 75);
  assert.equal(
    resolveEffectiveAssessmentDuration({ workPack: rawOptional.publicPack })
      .requiredQuestionTotalMinutes,
    60
  );

  const rawOptionalBelowFloor = compile(50, [20, 25, 15], false);
  assert.equal(rawOptionalBelowFloor.publicPack.durationMinutes, 60);
  assert.equal(rawOptionalBelowFloor.caseSpec.durationMinutes, 60);

  const explicitlyRequired = compile(75, [20, 25, 15], true);
  assert.equal(
    rawOptional.publicPack.packHash,
    explicitlyRequired.publicPack.packHash,
    "raw AI required booleans must not affect the normalized pack hash"
  );
  assert.equal(rawOptional.caseSpec.caseHash, explicitlyRequired.caseSpec.caseHash);

  const noRequiredPack = {
    ...rawOptional.publicPack,
    answerSections: rawOptional.publicPack.answerSections.map((section) => ({
      ...section,
      required: false,
    })),
  };
  const noRequiredValidation = validateScenarioDataPack(noRequiredPack);
  assert.equal(noRequiredValidation.ok, false);
  assert.ok(
    noRequiredValidation.errors.includes(
      "Scenario work pack must include at least one required answer section."
    )
  );

  assert.equal(AI_ARTIFACT_GENERATOR_VERSION, "ai-artifact-generator-v12");
  assert.equal(
    AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    "ai-scenario-work-pack-schema-v6"
  );
  assert.equal(AI_SCENARIO_WORK_PACK_PROMPT_VERSION, "ai-scenario-work-pack-v11");
  assert.equal(ARTIFACT_PLANNER_VERSION, "artifact-planner-v5");

  const identityBase = {
    jobAnalysisId: "duration-job",
    selectedScenarioId: "duration-scenario",
    selectedScenarioGenerationKey: "duration-generation",
    selectedScenarioInputHash: "duration-input-hash-000000000000",
    approvedJobContextHash: null,
    approvedEvaluationPlanHash: null,
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    plannerVersion: ARTIFACT_PLANNER_VERSION,
  };
  const previous = buildScenarioPackageStagingIdentity({
    ...identityBase,
    compilerVersion: "ai-artifact-generator-v6",
  });
  const current = buildScenarioPackageStagingIdentity({
    ...identityBase,
    compilerVersion: AI_ARTIFACT_GENERATOR_VERSION,
  });
  assert.notEqual(current.stagingKey, previous.stagingKey);
}

function assertPresentationConsumersUseCanonicalDuration() {
  const candidateSource = readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  assert.match(candidateSource, /resolveEffectiveAssessmentDuration/);
  assert.doesNotMatch(
    candidateSource,
    /value=\{`\$\{scenarioPackage\.estimatedDurationMinutes\}/
  );

  const companyMapperSource = readFileSync("lib/company-jobs-db.ts", "utf8");
  assert.match(
    companyMapperSource,
    /presentation\.selectedScenario\?\.durationMinutes/
  );

  const publishedSource = readFileSync(
    "lib/published-job-presentation.ts",
    "utf8"
  );
  assert.match(publishedSource, /resolveEffectiveAssessmentDuration/);
  assert.doesNotMatch(
    publishedSource,
    /durationMinutes:\s*row\.scenarioPackage\.estimatedDurationMinutes/
  );

  const suggestionSource = readFileSync(
    "components/company/job-analysis/scenario-suggestions-section.tsx",
    "utf8"
  );
  assert.doesNotMatch(
    suggestionSource,
    /\{suggestion\.estimatedDurationMinutes\}\s*dk/
  );
}

assertResolutionPolicy();
assertCompilerPolicy();
assertPresentationConsumersUseCanonicalDuration();
console.log("assessment-duration.test.ts PASS");
