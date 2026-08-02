import assert from "node:assert/strict";
import {
  applyAiWorkPackQuestionEvidenceClosure,
  canonicalizeAiWorkPackLogicalEvidence,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  buildEvaluationApproachSnapshot,
  materialContractForEvaluationApproach,
} from "../lib/evaluation-approach-material-contract";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

const CURRENT_SOURCE_ID = "art_current_source";
const HIDDEN_FINDING =
  "Aday eksik kaydı filtre koşulunun sınır değer davranışıyla ilişkilendirir ve mevcut uygulamanın sonucunu kanıtla doğrular.";
const CANDIDATE_BRIEF_NEAR_COPY =
  "Mevcut uygulamanın sonucunu kanıtla doğrulayan aday, eksik kaydı filtre koşulunun sınır değer davranışıyla ilişkilendirir.";
const MEANINGFUL_CURRENT_SOURCE = [
  "export function pendingShipmentCount(rows: ShipmentRow[]) {",
  "  const pending = rows.filter((row) => row.actualAt === null);",
  "  return { total: rows.length, pending: pending.length };",
  "}",
].join("\n");

function codeReviewInput(): ScenarioDataPackBuildInput {
  const evaluationApproach = buildEvaluationApproachSnapshot("code_review");
  assert.ok(evaluationApproach);
  return buildAiWorkPackTestInput({
    roleFamily: "Frontend",
    jobTitle: "Frontend Developer",
    scenarioType: "existing_implementation_review",
    problemContext:
      "Mevcut sevkiyat paneli bazı bekleyen kayıtları toplam sayıya dahil etmiyor.",
    candidateTask:
      "Mevcut TypeScript uygulamasını inceleyip davranışı ve doğrulama adımlarını açıklayın.",
    testedSkills: ["TypeScript", "React", "Code review"],
    evaluationApproach,
    materialContract: materialContractForEvaluationApproach(evaluationApproach),
  });
}

function withCurrentSource(
  sourceCode: string,
  overrides: Partial<AiWorkPackOutput> = {}
): AiWorkPackOutput {
  const base = buildValidAiWorkPackOutput();
  const template = base.artifacts[0];
  const sourceArtifact: AiWorkPackOutput["artifacts"][number] = {
    ...template,
    id: CURRENT_SOURCE_ID,
    type: "source_code",
    assessmentRole: "existing_artifact_to_review",
    subtype: "existing_implementation",
    title: "Mevcut sevkiyat özet servisi",
    candidateDescription:
      "İncelenecek mevcut TypeScript sevkiyat özet uygulaması.",
    mimeType: "text/typescript",
    fileName: "shipment-summary.ts",
    content: artifactContent({
      language: "typescript",
      code: sourceCode,
      notes: [],
    }),
  };
  const questions = base.questions.map((question, index) =>
    index === 0
      ? {
          ...question,
          title: "Mevcut kaynak kodu inceleyin",
          prompt:
            "Mevcut TypeScript kaynak kod artifactini inceleyin ve davranışını doğrulayın.",
          requiredParts: ["code review", "behavior validation"],
          referencedArtifactIds: [CURRENT_SOURCE_ID],
          rubricCriteria: [
            {
              id: "criterion_current_source_review",
              capabilityId: question.measuredCapabilityIds[0],
              evidenceRefs: [
                { artifactId: CURRENT_SOURCE_ID, fieldId: "code" },
              ],
              strongSignal:
                "Aday mevcut TypeScript davranışını source code satırlarından kanıtla açıklar.",
              weakSignal:
                "Aday genel bir code review yorumu verir fakat mevcut kaynak kanıtını göstermez.",
              disqualifyingError:
                "Aday candidate-visible kaynakla çelişen tamamlanmış düzeltmeyi mevcut davranış gibi sunar.",
            },
          ],
        }
      : {
          ...question,
          referencedArtifactIds: question.referencedArtifactIds.filter(
            (artifactId) => artifactId !== "art_db_schema"
          ),
        }
  );
  return buildValidAiWorkPackOutput({
    ...overrides,
    artifacts: [
      ...base.artifacts.filter((artifact) => artifact.id !== "art_db_schema"),
      sourceArtifact,
    ],
    questions,
    expectedFindings: [
      {
        ...base.expectedFindings[0],
        id: "finding_current_source",
        description: HIDDEN_FINDING,
        requiredEvidenceRefs: [
          { artifactId: CURRENT_SOURCE_ID, fieldId: "code" },
        ],
      },
      ...base.expectedFindings.slice(1),
    ],
  });
}

function withCandidateLeak(output: AiWorkPackOutput): AiWorkPackOutput {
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
              description: "Adayın üretmesi gereken çözüm sonucu.",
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
                        index === 0
                          ? HIDDEN_FINDING
                          : "Düzeltme önerisi hazır.",
                    },
                  ],
                }
              : row
          ),
        }),
        referencedFieldIds: [...artifact.referencedFieldIds, "recommendation"],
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

function withCandidateBriefNearCopy(output: AiWorkPackOutput): AiWorkPackOutput {
  return {
    ...output,
    candidateBrief: {
      ...output.candidateBrief,
      problem: CANDIDATE_BRIEF_NEAR_COPY,
    },
  };
}

function withoutCandidateBriefNearCopy(
  output: AiWorkPackOutput
): AiWorkPackOutput {
  return {
    ...output,
    candidateBrief: {
      ...output.candidateBrief,
      problem:
        "Sevkiyat panelinde bekleyen kayıt sayısı ile ham kayıt listesi arasında gözlenen bir fark vardır.",
    },
  };
}

function withUnrelatedModelMutations(output: AiWorkPackOutput): AiWorkPackOutput {
  return {
    ...output,
    packageTitle: "MODEL MUST NOT REPLACE PACKAGE TITLE",
    durationMinutes: 88,
    candidateBrief: {
      ...output.candidateBrief,
      task: "MODEL MUST NOT REPLACE CANDIDATE TASK",
    },
    questions: output.questions.map((question) => ({
      ...question,
      title: `MODEL MUTATION ${question.title}`,
      prompt: `MODEL MUTATION ${question.prompt}`,
    })),
    expectedFindings: output.expectedFindings.map((finding) => ({
      ...finding,
      description: `MODEL MUTATION ${finding.description}`,
    })),
    hiddenEvaluator: {
      strongSignals: ["MODEL MUTATION strong signal"],
      weakSignals: ["MODEL MUTATION weak signal"],
      disqualifyingErrors: ["MODEL MUTATION disqualifying error"],
    },
  };
}

function questionTextById(output: AiWorkPackOutput) {
  return new Map(
    output.questions.map((question) => [
      question.id,
      { title: question.title, prompt: question.prompt },
    ])
  );
}

function assertUnrelatedSourcePreserved(
  generated: Awaited<ReturnType<typeof generateScenarioDataPack>>,
  source: AiWorkPackOutput
) {
  assert.equal(generated.publicPack.durationMinutes, source.durationMinutes);
  assert.equal(generated.publicPack.title, source.packageTitle);
  assert.equal(generated.publicPack.candidateBrief.task, source.candidateBrief.task);
  const sourceQuestionText = questionTextById(source);
  for (const section of generated.publicPack.answerSections) {
    assert.deepEqual(
      { title: section.title, prompt: section.prompt },
      sourceQuestionText.get(section.id),
      `repair changed unrelated question text for ${section.id}`
    );
  }
  assert.deepEqual(
    generated.evaluatorPack.expectedFindings,
    source.expectedFindings.map((finding) => ({
      id: finding.id,
      description: finding.description,
      derivationMode: finding.derivationMode,
      requiredEvidenceRefs: finding.requiredEvidenceRefs,
      requiredRuleIds: finding.requiredRuleIds,
      candidateVisible: false,
    }))
  );
  assert.deepEqual(
    generated.evaluatorPack.answerSectionRubric[0]?.criteria,
    source.questions[0].rubricCriteria
  );
}

function assertCandidatePackSafe(
  generated: Awaited<ReturnType<typeof generateScenarioDataPack>>
) {
  const publicJson = JSON.stringify(generated.publicPack);
  assert.doesNotMatch(publicJson, /recommendation/i);
  assert.doesNotMatch(publicJson, new RegExp(HIDDEN_FINDING, "i"));
  assert.doesNotMatch(publicJson, /assessmentRole/);
  const source = generated.publicPack.artifacts.find(
    (artifact) => artifact.id === CURRENT_SOURCE_ID
  );
  assert.ok(source, "the repaired candidate pack must retain current source");
  assert.match(JSON.stringify(source.content), /pendingShipmentCount/);
}

async function validMaterialAndLeakShareOneBoundedRepair() {
  const input = codeReviewInput();
  const initial = withCandidateLeak(withCurrentSource(MEANINGFUL_CURRENT_SOURCE));
  const repaired = withUnrelatedModelMutations(withoutCandidateLeak(initial));
  const calls: Array<{
    repairInstructions?: string[];
    repairSourceOutput?: AiWorkPackOutput;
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
      });
      return calls.length === 1
        ? { ok: true as const, output: initial, rawOutput: initial }
        : { ok: true as const, output: repaired, rawOutput: repaired };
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
  assert.match(
    calls[1]?.repairInstructions?.join("\n") ?? "",
    /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
  );
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(
    generated.generationMetadata.repairType,
    "CANDIDATE_ARTIFACT_BOUNDARY"
  );
  assertUnrelatedSourcePreserved(generated, initial);
  assertCandidatePackSafe(generated);
}

async function missingSourceAndLeakUseSameRepairCall() {
  const input = codeReviewInput();
  const initial = withCandidateLeak(withCurrentSource("// TODO"));
  const repaired = withUnrelatedModelMutations(
    withoutCandidateLeak(withCurrentSource(MEANINGFUL_CURRENT_SOURCE))
  );
  const calls: Array<{
    repairInstructions?: string[];
    repairSourceOutput?: AiWorkPackOutput;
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
      });
      return calls.length === 1
        ? { ok: true as const, output: initial, rawOutput: initial }
        : { ok: true as const, output: repaired, rawOutput: repaired };
    },
  });

  assert.equal(calls.length, 2, "both defects must share the only repair call");
  assert.deepEqual(
    calls[1]?.repairSourceOutput,
    applyAiWorkPackQuestionEvidenceClosure(
      input,
      canonicalizeAiWorkPackLogicalEvidence(input, initial).workPack
    ).workPack
  );
  const instructions = calls[1]?.repairInstructions?.join("\n") ?? "";
  assert.match(instructions, /CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL/);
  assert.match(
    instructions,
    /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
  );
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(
    generated.generationMetadata.repairType,
    "SHARED_MATERIAL_CANDIDATE_EVIDENCE_AND_EVALUATOR_INTEGRITY"
  );
  assertUnrelatedSourcePreserved(generated, initial);
  assertCandidatePackSafe(generated);
}

async function leakingRepairFailsClosedWithoutAnotherCall() {
  const input = codeReviewInput();
  const initial = withCandidateLeak(withCurrentSource(MEANINGFUL_CURRENT_SOURCE));
  const stillLeaking = withUnrelatedModelMutations(initial);
  let calls = 0;

  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        allowDeterministicFallback: true,
        requestWorkPack: async () => {
          calls += 1;
          const output = calls === 1 ? initial : stillLeaking;
          return { ok: true as const, output, rawOutput: output };
        },
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.phase, "validation");
      assert.equal(error.retryable, false);
      assert.equal(error.attempts, 2);
      assert.match(
        error.reasons.join("\n"),
        /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
      );
      return true;
    }
  );
  assert.equal(calls, 2, "a leaking repair must not trigger another model call");
}

async function candidateBriefNearCopyUsesOnlyBoundedRepair() {
  const input = codeReviewInput();
  const initial = withCandidateBriefNearCopy(
    withCurrentSource(MEANINGFUL_CURRENT_SOURCE)
  );
  const repaired = withUnrelatedModelMutations(
    withoutCandidateBriefNearCopy(initial)
  );
  const calls: Array<{ repairInstructions?: string[] }> = [];

  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      calls.push({ repairInstructions: options.repairInstructions });
      const output = calls.length === 1 ? initial : repaired;
      return { ok: true as const, output, rawOutput: output };
    },
  });

  assert.equal(calls.length, 2, "candidateBrief leak gets one repair call");
  assert.match(
    calls[1]?.repairInstructions?.join("\n") ?? "",
    /candidateBrief\.problem/
  );
  assert.equal(
    generated.publicPack.candidateBrief.problem,
    repaired.candidateBrief.problem
  );
  assert.equal(
    generated.publicPack.candidateBrief.task,
    initial.candidateBrief.task,
    "unaffected candidate task must stay source-owned"
  );
  assert.doesNotMatch(
    JSON.stringify(generated.publicPack),
    /Mevcut uygulamanın sonucunu kanıtla doğrulayan aday/
  );
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(
    generated.generationMetadata.repairType,
    "CANDIDATE_ARTIFACT_BOUNDARY"
  );
}

async function candidateBriefNearCopyRepairFailsClosed() {
  const input = codeReviewInput();
  const initial = withCandidateBriefNearCopy(
    withCurrentSource(MEANINGFUL_CURRENT_SOURCE)
  );
  let calls = 0;

  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: async () => {
          calls += 1;
          return { ok: true as const, output: initial, rawOutput: initial };
        },
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.phase, "validation");
      assert.equal(error.retryable, false);
      assert.equal(error.attempts, 2);
      assert.match(error.reasons.join("\n"), /candidateBrief\.problem/);
      assert.doesNotMatch(error.reasons.join("\n"), /sonucunu kanıtla/);
      return true;
    }
  );
  assert.equal(calls, 2, "unsafe repair cannot trigger a third model call");
}

function withUniqueSourceFillerFact(
  output: AiWorkPackOutput,
  fact = "Observed runtime: berthId=B-99 updatedAt=2026-07-20T12:01:00Z"
) {
  return {
    ...output,
    artifacts: output.artifacts.map((artifact) =>
      artifact.id === CURRENT_SOURCE_ID
        ? {
            ...artifact,
            content: artifactContent({
              ...artifact.content,
              context: fact,
            }),
          }
        : artifact
    ),
  };
}

async function uniqueFillerFactRequiresDemonstrableRelocation() {
  const input = codeReviewInput();
  const initial = withUniqueSourceFillerFact(
    withCurrentSource(MEANINGFUL_CURRENT_SOURCE)
  );
  const repaired = structuredClone(initial);
  repaired.artifacts = repaired.artifacts.map((artifact) =>
    artifact.id === CURRENT_SOURCE_ID
      ? {
          ...artifact,
          content: artifactContent({
            ...artifact.content,
            context: null,
            code: `${artifact.content.code}\n// Observed runtime: berthId=B-99 updatedAt=2026-07-20T12:01:00Z`,
          }),
        }
      : artifact
  );
  let calls = 0;
  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    requestWorkPack: async () => {
      calls += 1;
      const output = calls === 1 ? initial : repaired;
      return { ok: true as const, output, rawOutput: output };
    },
  });
  assert.equal(calls, 2);
  const source = generated.publicPack.artifacts.find(
    (artifact) => artifact.id === CURRENT_SOURCE_ID
  );
  assert.ok(source);
  const sourceJson = JSON.stringify(source.content);
  assert.match(sourceJson, /pendingShipmentCount/);
  assert.match(sourceJson, /berthId=B-99/);
  assert.doesNotMatch(sourceJson, /"context"/);

  const deletionOnlyRepair = structuredClone(initial);
  deletionOnlyRepair.artifacts = deletionOnlyRepair.artifacts.map((artifact) =>
    artifact.id === CURRENT_SOURCE_ID
      ? {
          ...artifact,
          content: artifactContent({ ...artifact.content, context: null }),
        }
      : artifact
  );
  calls = 0;
  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: async () => {
          calls += 1;
          const output = calls === 1 ? initial : deletionOnlyRepair;
          return { ok: true as const, output, rawOutput: output };
        },
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.phase, "validation");
      assert.equal(error.attempts, 2);
      assert.match(error.reasons.join("\n"), /requires typed relocation/);
      return true;
    }
  );
  assert.equal(calls, 2, "unproven deletion must fail without a third call");

  const ordinaryInitial = withUniqueSourceFillerFact(
    withCurrentSource(MEANINGFUL_CURRENT_SOURCE),
    "UI remains stale after the dock switch completes"
  );
  const ordinaryDeletion = structuredClone(ordinaryInitial);
  ordinaryDeletion.artifacts = ordinaryDeletion.artifacts.map((artifact) =>
    artifact.id === CURRENT_SOURCE_ID
      ? {
          ...artifact,
          content: artifactContent({ ...artifact.content, context: null }),
        }
      : artifact
  );
  calls = 0;
  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: async () => {
          calls += 1;
          const output = calls === 1 ? ordinaryInitial : ordinaryDeletion;
          return { ok: true as const, output, rawOutput: output };
        },
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.phase, "validation");
      assert.equal(error.attempts, 2);
      assert.match(error.reasons.join("\n"), /requires typed relocation/);
      return true;
    }
  );
  assert.equal(
    calls,
    2,
    "ordinary unique string deletion must also fail without a third call"
  );

  const shortFactInitial = withUniqueSourceFillerFact(
    withCurrentSource(MEANINGFUL_CURRENT_SOURCE),
    "red"
  );
  const substringOnlyRepair = structuredClone(shortFactInitial);
  substringOnlyRepair.artifacts = substringOnlyRepair.artifacts.map(
    (artifact) =>
      artifact.id === CURRENT_SOURCE_ID
        ? {
            ...artifact,
            content: artifactContent({
              ...artifact.content,
              context: null,
              code: `${artifact.content.code}\n// preferred outcome`,
            }),
          }
        : artifact
  );
  calls = 0;
  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: async () => {
          calls += 1;
          const output =
            calls === 1 ? shortFactInitial : substringOnlyRepair;
          return { ok: true as const, output, rawOutput: output };
        },
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.phase, "validation");
      assert.match(error.reasons.join("\n"), /requires typed relocation/);
      return true;
    }
  );
  assert.equal(
    calls,
    2,
    "a short fact may not be proven by a substring inside another token"
  );
}

async function main() {
  await validMaterialAndLeakShareOneBoundedRepair();
  await missingSourceAndLeakUseSameRepairCall();
  await leakingRepairFailsClosedWithoutAnotherCall();
  await candidateBriefNearCopyUsesOnlyBoundedRepair();
  await candidateBriefNearCopyRepairFailsClosed();
  await uniqueFillerFactRequiresDemonstrableRelocation();
  console.log("candidate-artifact-shared-repair tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
