import assert from "node:assert/strict";
import {
  applyAiWorkPackEvaluatorIntegrityRepair,
  applyAiWorkPackQuestionEvidenceClosure,
  buildAiWorkPackRepairPatchPrompt,
  buildAiWorkPackRepairResponseJsonSchema,
  canonicalizeAiWorkPackLogicalEvidence,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  validateAiWorkPackEvaluatorIntegrity,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  buildEvaluationApproachSnapshot,
  materialContractForEvaluationApproach,
} from "../lib/evaluation-approach-material-contract";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "../lib/work-pack-repair-patch";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

const CURRENT_SOURCE_ID = "art_current_source";
const FAKE_MANUAL_SOURCE_REF = "manual_override_not_in_server_ledger";
const MEANINGFUL_CURRENT_SOURCE = [
  "export function buildUsageSummary(rows: UsageRow[]) {",
  "  const reviewRows = rows.filter((row) => row.status === 'needs_review');",
  "  return { total: rows.length, reviewCount: reviewRows.length };",
  "}",
].join("\n");

function codeReviewInput(): ScenarioDataPackBuildInput {
  const evaluationApproach = buildEvaluationApproachSnapshot("code_review");
  assert.ok(evaluationApproach);
  return buildAiWorkPackTestInput({
    roleFamily: "Frontend Engineering",
    jobTitle: "Frontend Developer",
    scenarioType: "existing_implementation_review",
    companyContext:
      "Havacilik sektorundeki operasyon ekibi mevcut kullanim panelini inceliyor.",
    problemContext:
      "Mevcut panel bazi inceleme durumlarini beklenen ozetle tutarli gostermiyor.",
    candidateTask:
      "Mevcut TypeScript uygulamasini inceleyip davranisi ve dogrulama adimlarini aciklayin.",
    measuredSkillAreas: [
      "Frontend implementation review",
      "Evidence-based debugging",
    ],
    testedSkills: ["TypeScript", "React", "Code review"],
    evaluationApproach,
    materialContract: materialContractForEvaluationApproach(evaluationApproach),
    trustedEvaluatorSourceLedger: [],
  });
}

function withCurrentSource(
  output: AiWorkPackOutput,
  sourceCode: string
): AiWorkPackOutput {
  const template = output.artifacts[0];
  const existingSource = output.artifacts.find(
    (artifact) => artifact.id === CURRENT_SOURCE_ID
  );
  const sourceArtifact: AiWorkPackOutput["artifacts"][number] = {
    ...template,
    id: CURRENT_SOURCE_ID,
    type: "source_code",
    assessmentRole: "existing_artifact_to_review",
    subtype: "existing_usage_summary",
    title: "Mevcut kullanim ozet servisi",
    candidateDescription:
      "Adayin davranisini inceleyecegi mevcut TypeScript uygulamasi.",
    mimeType: "text/typescript",
    fileName: "usage-summary.ts",
    content: artifactContent({
      language: "typescript",
      code: sourceCode,
      notes: [],
    }),
    referencedEntityIds: [],
    referencedFieldIds: ["code"],
    referencedMetricIds: [],
    referencedRuleIds: [],
  };
  return {
    ...output,
    artifacts: existingSource
      ? output.artifacts.map((artifact) =>
          artifact.id === CURRENT_SOURCE_ID ? sourceArtifact : artifact
        )
      : [
          ...output.artifacts.filter(
            (artifact) => artifact.id !== "art_db_schema"
          ),
          sourceArtifact,
        ],
    questions: output.questions.map((question, index) => {
      const retainedReferences = question.referencedArtifactIds.filter(
        (artifactId) => artifactId !== "art_db_schema"
      );
      return index === 0
        ? {
            ...question,
            title: "Mevcut kaynak kodu inceleyin",
            prompt:
              "Mevcut TypeScript kaynak kodunu inceleyin ve gozlenen davranisi candidate-visible kanitla dogrulayin.",
            requiredParts: [
              "current implementation review",
              "behavior validation",
            ],
            referencedArtifactIds: Array.from(
              new Set([...retainedReferences, CURRENT_SOURCE_ID])
            ),
          }
        : { ...question, referencedArtifactIds: retainedReferences };
    }),
  };
}

function withCandidateLeak(output: AiWorkPackOutput): AiWorkPackOutput {
  const hiddenFinding = output.expectedFindings[0].description;
  return {
    ...output,
    artifacts: output.artifacts.map((artifact) => {
      if (artifact.id !== "art_usage_table") return artifact;
      return {
        ...artifact,
        content: artifactContent({
          ...artifact.content,
          columns: [
            ...artifact.content.columns,
            {
              id: "recommendation",
              label: "Recommendation",
              description: "Adayin uretmesi gereken gizli sonuc.",
            },
          ],
          rows: artifact.content.rows.map((row, index) =>
            "cells" in row
              ? {
                  cells: [
                    ...row.cells,
                    {
                      columnId: "recommendation",
                      cellValue:
                        index === 0 ? hiddenFinding : "Duzeltme onerisi hazir.",
                    },
                  ],
                }
              : row
          ),
        }),
        referencedFieldIds: [
          ...artifact.referencedFieldIds,
          "recommendation",
        ],
      };
    }),
  };
}

function withoutCandidateLeak(output: AiWorkPackOutput): AiWorkPackOutput {
  return {
    ...output,
    artifacts: output.artifacts.map((artifact) => {
      if (artifact.id !== "art_usage_table") return artifact;
      return {
        ...artifact,
        content: artifactContent({
          ...artifact.content,
          columns: artifact.content.columns.filter(
            (column) => !("id" in column && column.id === "recommendation")
          ),
          rows: artifact.content.rows.map((row) =>
            "cells" in row
              ? {
                  cells: row.cells.filter(
                    (cell) => cell.columnId !== "recommendation"
                  ),
                }
              : row
          ),
        }),
        referencedFieldIds: artifact.referencedFieldIds.filter(
          (fieldId) => fieldId !== "recommendation"
        ),
      };
    }),
  };
}

function withInvalidEvaluatorContract(
  output: AiWorkPackOutput
): AiWorkPackOutput {
  const contradictorySignal =
    "Aday API endpoint ve error validation davranisini candidate-visible artifact kanitiyla dogru olarak aciklar.";
  return {
    ...output,
    businessRules: output.businessRules.map((rule, index) =>
      index === 0
        ? {
            ...rule,
            sourceType: "manual_override",
            sourceRefIds: [FAKE_MANUAL_SOURCE_REF],
          }
        : rule
    ),
    questions: output.questions.map((question, index) =>
      index === 1
        ? {
            ...question,
            rubricCriteria: [
              {
                ...question.rubricCriteria[0],
                evidenceRefs: [
                  { artifactId: "art_api_contract", fieldId: "trigger" },
                ],
                strongSignal: contradictorySignal,
                disqualifyingError: contradictorySignal,
              },
            ],
          }
        : question
    ),
  };
}

function repairEvaluatorContract(
  output: AiWorkPackOutput
): AiWorkPackOutput {
  const clean = buildValidAiWorkPackOutput();
  const cleanQ2 = clean.questions[1];
  return {
    ...output,
    businessRules: output.businessRules.map((rule, index) =>
      index === 0
        ? { ...rule, sourceType: "ai_proposed", sourceRefIds: [] }
        : rule
    ),
    questions: output.questions.map((question, index) =>
      index === 1
        ? { ...question, rubricCriteria: cleanQ2.rubricCriteria }
        : question
    ),
  };
}

function withUnrelatedModelMutations(
  output: AiWorkPackOutput
): AiWorkPackOutput {
  return {
    ...output,
    packageTitle: "MODEL MUST NOT REPLACE PACKAGE TITLE",
    scenarioFormat: "model_mutated_format",
    durationMinutes: 88,
    candidateBrief: {
      ...output.candidateBrief,
      task: "MODEL MUST NOT REPLACE CANDIDATE TASK",
    },
    businessRules: output.businessRules.map((rule) => ({
      ...rule,
      description: `MODEL MUTATION ${rule.description}`,
    })),
    questions: output.questions.map((question) => ({
      ...question,
      title: `MODEL MUTATION ${question.title}`,
      prompt: `MODEL MUTATION ${question.prompt}`,
      requiredParts: ["MODEL MUTATION required part"],
      measuredCapabilityIds: ["model_mutated_capability"],
    })),
    expectedFindings: output.expectedFindings.map((finding) => ({
      ...finding,
      description: `MODEL MUTATION ${finding.description}`,
    })),
  };
}

function initialCombinedFailure(): AiWorkPackOutput {
  return withInvalidEvaluatorContract(
    withCandidateLeak(
      withCurrentSource(buildValidAiWorkPackOutput(), "// TODO")
    )
  );
}

function validRepairFor(initial: AiWorkPackOutput): AiWorkPackOutput {
  return withUnrelatedModelMutations(
    repairEvaluatorContract(
      withoutCandidateLeak(
        withCurrentSource(initial, MEANINGFUL_CURRENT_SOURCE)
      )
    )
  );
}

type WorkPackRequestOptions = Parameters<
  NonNullable<
    Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
  >
>[0];

function combinedIssueOwnedPatch(
  options: WorkPackRequestOptions,
  repaired: AiWorkPackOutput
) {
  const patchContract = options.repairPatchContract;
  const fragmentContract = options.repairFragmentContract;
  assert.ok(patchContract);
  assert.ok(fragmentContract);
  const select = <T extends { id: string }>(
    values: readonly T[],
    ids: readonly string[]
  ) => {
    const selected = new Set(ids);
    return values.filter((value) => selected.has(value.id));
  };
  return {
    version: WORK_PACK_REPAIR_PATCH_VERSION,
    evaluatorEvidenceReplacements:
      patchContract.evaluatorEvidenceReplacements.map((replacement) => {
        const criterion = repaired.questions
          .find((question) => question.id === replacement.questionId)
          ?.rubricCriteria.find(
            (candidate) => candidate.id === replacement.criterionId
          );
        const requested = (criterion?.evidenceRefs ?? [])
          .map((ref) => `${ref.artifactId}:${ref.fieldId}`)
          .filter((refKey) =>
            replacement.allowedReplacementRefKeys.includes(refKey)
          );
        return {
          questionId: replacement.questionId,
          criterionId: replacement.criterionId,
          oldRefKey: replacement.oldRefKey,
          replacementRefKeys: requested.length
            ? requested
            : [replacement.allowedReplacementRefKeys[0]],
        };
      }),
    expectedFindingEvidenceReplacements:
      patchContract.expectedFindingEvidenceReplacements.map((replacement) => {
        const finding = repaired.expectedFindings.find(
          (candidate) => candidate.id === replacement.expectedFindingId
        );
        const requested = (finding?.requiredEvidenceRefs ?? [])
          .map((ref) => `${ref.artifactId}:${ref.fieldId}`)
          .filter((refKey) =>
            replacement.allowedReplacementRefKeys.includes(refKey)
          );
        return {
          expectedFindingId: replacement.expectedFindingId,
          oldRefKey: replacement.oldRefKey,
          replacementRefKeys: requested.length
            ? requested
            : [replacement.allowedReplacementRefKeys[0]],
        };
      }),
    issueOwnedFragments: {
      artifacts: select(repaired.artifacts, fragmentContract.artifactIds),
      questions: select(repaired.questions, fragmentContract.questionIds),
      businessRules: select(
        repaired.businessRules,
        fragmentContract.businessRuleIds
      ),
      expectedFindings: select(
        repaired.expectedFindings,
        fragmentContract.expectedFindingIds
      ),
      ownershipPrompts: select(
        repaired.ownershipPrompts,
        fragmentContract.ownershipPromptIds
      ),
      hiddenEvaluator: fragmentContract.includeHiddenEvaluator
        ? repaired.hiddenEvaluator
        : null,
    },
  };
}

function assertPreservedContract(
  generated: Awaited<ReturnType<typeof generateScenarioDataPack>>,
  input: ScenarioDataPackBuildInput,
  source: AiWorkPackOutput
) {
  const selectedSnapshot = generated.caseSpec.selectedScenarioSnapshot;
  assert.equal(selectedSnapshot.roleFamily, input.roleFamily);
  assert.equal(selectedSnapshot.jobTitle, input.jobTitle);
  assert.equal(selectedSnapshot.scenarioType, input.scenarioType);
  assert.equal(selectedSnapshot.companyContext, input.companyContext);
  assert.equal(generated.caseSpec.businessContext, input.companyContext);
  assert.equal(generated.publicPack.durationMinutes, source.durationMinutes);
  assert.equal(generated.publicPack.title, source.packageTitle);
  assert.equal(
    generated.publicPack.candidateBrief.task,
    source.candidateBrief.task
  );
  assert.equal(generated.caseSpec.candidateGoal, source.candidateBrief.task);

  const sourceQuestions = new Map(
    source.questions.map((question) => [question.id, question])
  );
  for (const section of generated.publicPack.answerSections) {
    const sourceQuestion = sourceQuestions.get(section.id);
    assert.ok(sourceQuestion);
    assert.equal(section.title, sourceQuestion.title);
    assert.equal(section.prompt, sourceQuestion.prompt);
    assert.deepEqual(section.expectedResponseParts, sourceQuestion.requiredParts);
  }
  for (const sectionRubric of generated.evaluatorPack.answerSectionRubric) {
    const sourceQuestion = sourceQuestions.get(sectionRubric.answerSectionId);
    assert.ok(sourceQuestion);
    assert.deepEqual(
      sectionRubric.criteria.map((criterion) => criterion.capabilityId),
      sourceQuestion.rubricCriteria.map((criterion) => criterion.capabilityId)
    );
    assert.equal(
      sectionRubric.criteria.some(
        (criterion) => criterion.capabilityId === "model_mutated_capability"
      ),
      false
    );
  }
}

async function allBoundariesShareExactlyOneRepair() {
  const input = codeReviewInput();
  const inputSnapshot = structuredClone(input);
  const initial = initialCombinedFailure();
  const repaired = validRepairFor(initial);
  const calls: Array<{
    repairInstructions?: string[];
    repairSourceOutput?: AiWorkPackOutput;
    repairPatchContract?: WorkPackRequestOptions["repairPatchContract"];
    repairFragmentContract?: WorkPackRequestOptions["repairFragmentContract"];
  }> = [];

  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      calls.push({
        repairInstructions: options.repairInstructions,
        repairSourceOutput: options.repairSourceOutput,
        repairPatchContract: options.repairPatchContract,
        repairFragmentContract: options.repairFragmentContract,
      });
      if (options.repairPatchContract && options.repairFragmentContract) {
        const schema = buildAiWorkPackRepairResponseJsonSchema(
          options.repairPatchContract,
          options.repairFragmentContract
        ) as {
          required: string[];
          properties: Record<string, unknown>;
        };
        assert.ok(schema.required.includes("issueOwnedFragments"));
        assert.equal("candidateBrief" in schema.properties, false);
        assert.equal("durationMinutes" in schema.properties, false);
        const prompt = buildAiWorkPackRepairPatchPrompt(
          options.repairSourceOutput as AiWorkPackOutput,
          options.repairPatchContract,
          options.repairFragmentContract
        );
        assert.match(
          prompt[0]?.content ?? "",
          /complete Work-pack ifadesi legacy'dir/
        );
      }
      const output =
        calls.length === 1
          ? initial
          : combinedIssueOwnedPatch(options, repaired);
      return { ok: true as const, output, rawOutput: output };
    },
  });

  assert.equal(calls.length, 2, "initial generation plus one repair only");
  assert.equal(calls[0]?.repairInstructions, undefined);
  assert.deepEqual(
    calls[1]?.repairSourceOutput,
    applyAiWorkPackQuestionEvidenceClosure(
      input,
      canonicalizeAiWorkPackLogicalEvidence(input, initial).workPack
    ).workPack
  );
  assert.ok(calls[1]?.repairPatchContract);
  assert.ok(calls[1]?.repairFragmentContract);
  const instructions =
    calls[1]?.repairFragmentContract?.repairInstructions.join("\n") ?? "";
  assert.match(instructions, /CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL/);
  assert.match(
    instructions,
    /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
  );
  assert.match(instructions, /EVALUATOR_EVIDENCE_FIELD_NOT_FOUND/);
  assert.match(instructions, /EVALUATOR_RUBRIC_DUPLICATE_SIGNAL/);
  assert.match(instructions, /EVALUATOR_RUBRIC_CONTRADICTION/);
  assert.match(instructions, /BUSINESS_RULE_SOURCE_REFERENCE_INVALID/);
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(
    generated.generationMetadata.repairType,
    "CONSTRAINED_SHARED_ISSUE_OWNED_PATCH"
  );
  assert.equal(generated.generationMetadata.repairApplied, true);

  assertPreservedContract(generated, input, initial);
  assert.deepEqual(input, inputSnapshot, "generation must not mutate trusted input");
  const sourceArtifact = generated.publicPack.artifacts.find(
    (artifact) => artifact.id === CURRENT_SOURCE_ID
  );
  assert.ok(sourceArtifact);
  assert.match(JSON.stringify(sourceArtifact.content), /buildUsageSummary/);
  assert.doesNotMatch(JSON.stringify(generated.publicPack), /recommendation/i);
  assert.doesNotMatch(JSON.stringify(generated.publicPack), /MODEL MUTATION/);

  const q2Rubric = generated.evaluatorPack.answerSectionRubric.find(
    (rubric) => rubric.answerSectionId === initial.questions[1].id
  );
  assert.ok(q2Rubric);
  assert.deepEqual(
    q2Rubric.criteria,
    buildValidAiWorkPackOutput().questions[1].rubricCriteria
  );
  const evaluatorRule = generated.evaluatorPack.businessRules?.[0];
  assert.ok(evaluatorRule);
  assert.equal(evaluatorRule.sourceType, "ai_proposed");
  assert.deepEqual(evaluatorRule.sourceRefIds, []);
  assert.equal(
    evaluatorRule.description,
    initial.businessRules[0].description,
    "repair may demote provenance but may not rewrite rule meaning"
  );
}

async function stillInvalidRepairFailsClosed() {
  const input = codeReviewInput();
  const initial = initialCombinedFailure();
  const stillInvalid = withUnrelatedModelMutations(
    withoutCandidateLeak(
      withCurrentSource(initial, MEANINGFUL_CURRENT_SOURCE)
    )
  );
  let calls = 0;
  let compiledResult:
    | Awaited<ReturnType<typeof generateScenarioDataPack>>
    | undefined;

  await assert.rejects(
    async () => {
      compiledResult = await generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        allowDeterministicFallback: true,
        requestWorkPack: async (options) => {
          calls += 1;
          const output =
            calls === 1
              ? initial
              : combinedIssueOwnedPatch(options, stillInvalid);
          return { ok: true as const, output, rawOutput: output };
        },
      });
    },
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.phase, "validation");
      assert.equal(error.retryable, false);
      assert.equal(error.attempts, 2);
      assert.doesNotMatch(
        error.reasons.join("\n"),
        /EVALUATOR_EVIDENCE_FIELD_NOT_FOUND/
      );
      assert.match(error.reasons.join("\n"), /EVALUATOR_RUBRIC_CONTRADICTION/);
      assert.match(
        error.reasons.join("\n"),
        /BUSINESS_RULE_SOURCE_REFERENCE_INVALID/
      );
      return true;
    }
  );
  assert.equal(calls, 2, "invalid repair must not trigger a third model call");
  assert.equal(compiledResult, undefined, "invalid repair must not compile");
}

function exactEvaluatorSiblingOwnershipTest() {
  const input = buildAiWorkPackTestInput();
  const valid = buildValidAiWorkPackOutput();

  const packageDuplicate = structuredClone(valid);
  packageDuplicate.hiddenEvaluator.weakSignals = [
    packageDuplicate.hiddenEvaluator.strongSignals[0],
    ...packageDuplicate.hiddenEvaluator.weakSignals,
  ];
  const packageIssues = validateAiWorkPackEvaluatorIntegrity(
    input,
    packageDuplicate
  ).issues.filter(
    (issue) =>
      !("answerSectionId" in issue && issue.answerSectionId) &&
      "criterionId" in issue &&
      issue.criterionId?.startsWith("package_evaluator_guidance")
  );
  assert.ok(packageIssues.length > 0);
  const packageProposal = structuredClone(packageDuplicate);
  packageProposal.hiddenEvaluator = {
    strongSignals: ["MODEL REWROTE EVERY STRONG SIGNAL"],
    weakSignals: ["MODEL REWROTE EVERY WEAK SIGNAL"],
    disqualifyingErrors: ["MODEL REWROTE EVERY DISQUALIFIER"],
  };
  const packageMerged = applyAiWorkPackEvaluatorIntegrityRepair(
    packageDuplicate,
    packageProposal,
    packageIssues
  ) as AiWorkPackOutput;
  assert.deepEqual(
    packageMerged.hiddenEvaluator,
    packageDuplicate.hiddenEvaluator,
    "ambiguous package guidance repair must preserve the whole source object and fail closed"
  );

  const criterionDuplicate = structuredClone(valid);
  const sourceCriterion = criterionDuplicate.questions[0].rubricCriteria[0];
  sourceCriterion.weakSignal = sourceCriterion.strongSignal;
  const criterionIssues = validateAiWorkPackEvaluatorIntegrity(
    input,
    criterionDuplicate
  ).issues.filter(
    (issue) =>
      "answerSectionId" in issue &&
      issue.answerSectionId === criterionDuplicate.questions[0].id &&
      "criterionId" in issue &&
      issue.criterionId?.split("/").includes(sourceCriterion.id)
  );
  assert.ok(criterionIssues.length > 0);
  const criterionProposal = structuredClone(criterionDuplicate);
  const proposedCriterion =
    criterionProposal.questions[0].rubricCriteria[0];
  proposedCriterion.strongSignal = "Repaired strong signal";
  proposedCriterion.weakSignal = "Repaired weak signal";
  proposedCriterion.disqualifyingError = "MODEL MUTATED UNRELATED DISQUALIFIER";
  const criterionMerged = applyAiWorkPackEvaluatorIntegrityRepair(
    criterionDuplicate,
    criterionProposal,
    criterionIssues
  ) as AiWorkPackOutput;
  assert.equal(
    criterionMerged.questions[0].rubricCriteria[0].disqualifyingError,
    sourceCriterion.disqualifyingError,
    "a strong/weak issue may not rewrite the disqualifying sibling"
  );

  const missingRule = structuredClone(valid);
  missingRule.businessRules.push({
    ...missingRule.businessRules[0],
    id: "rule_unrelated",
    description: "Unrelated valid rule",
  });
  const sourceFinding = missingRule.expectedFindings[0];
  sourceFinding.requiredRuleIds = [
    "rule_review_threshold",
    "rule_missing_from_contract",
  ];
  const findingIssues = validateAiWorkPackEvaluatorIntegrity(
    input,
    missingRule
  ).issues.filter(
    (issue) =>
      "expectedFindingId" in issue &&
      issue.expectedFindingId === sourceFinding.id &&
      /business rule/iu.test(issue.safeMessage)
  );
  assert.ok(findingIssues.length > 0);
  const findingProposal = structuredClone(missingRule);
  findingProposal.expectedFindings[0].requiredRuleIds = ["rule_unrelated"];
  findingProposal.expectedFindings[0].requiredEvidenceRefs = [
    { artifactId: "art_api_contract", fieldId: "path" },
  ];
  const findingMerged = applyAiWorkPackEvaluatorIntegrityRepair(
    missingRule,
    findingProposal,
    findingIssues
  ) as AiWorkPackOutput;
  assert.deepEqual(
    findingMerged.expectedFindings[0].requiredRuleIds,
    ["rule_review_threshold"],
    "missing rule repair must filter only unavailable IDs and preserve valid source siblings"
  );
  assert.deepEqual(
    findingMerged.expectedFindings[0].requiredEvidenceRefs,
    sourceFinding.requiredEvidenceRefs,
    "a missing-rule issue may not rewrite evidence siblings"
  );
}

async function main() {
  exactEvaluatorSiblingOwnershipTest();
  await allBoundariesShareExactlyOneRepair();
  await stillInvalidRepairFailsClosed();
  console.log("evaluator-integrity-shared-repair tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
