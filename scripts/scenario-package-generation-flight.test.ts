import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import {
  basename,
  dirname,
  isAbsolute,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { prisma as sharedPrisma } from "../lib/prisma";
import {
  flushAiDebugPayloadEventWrites,
  listAiDebugPayloadEventsByAttempt,
  recordAiDebugPayloadEvent,
  recordScenarioPackageFailureDebugEvent,
  recordScenarioPackageGenerationFlightDebugEvent,
} from "../lib/ai-debug-payloads";
import { candidateArtifactDownloadDescriptor } from "../lib/candidate-artifact-download";
import {
  CANDIDATE_EVIDENCE_BUDGET_VERSION,
  resolveCandidateEvidenceDifficultyFromScenarioVariant,
} from "../lib/candidate-evidence-budget";
import { CANDIDATE_EVIDENCE_REDUNDANCY_VERSION } from "../lib/candidate-evidence-plan";
import { buildCandidateScenarioWorkPackDto } from "../lib/candidate-scenario-package";
import { WORK_PACK_REPAIR_PATCH_VERSION } from "../lib/work-pack-repair-patch";
import {
  buildGenerationContractExecutionBinding,
  buildGenerationContractSnapshot,
} from "../lib/generation-contract-snapshot";
import { persistImmutableGenerationContractSnapshot } from "../lib/generation-contract-snapshot-db";
import { TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION } from "../lib/evaluator-provenance";
import {
  ScenarioPackageGenerationInProgressError,
  ScenarioPackageGenerationOwnershipLostError,
  ScenarioPackageGenerationWaitAbortedError,
  claimScenarioPackageGenerationFlight,
  failScenarioPackageGenerationFlight,
  handoffScenarioPackageGenerationFlightToStaging,
  heartbeatScenarioPackageGenerationFlight,
  startScenarioPackageGenerationFlightHeartbeat,
  waitForScenarioPackageGenerationFlight,
  type GenerationFlightClock,
  type ScenarioPackageGenerationFlightTiming,
} from "../lib/scenario-package-generation-flight-db";
import { scenarioPackageGenerationInProgressHttpResult } from "../lib/scenario-package-generation-flight-http";
import { createCanonicalScenarioPackageStaging } from "../lib/scenario-package-staging-db";
import {
  buildEvaluationApproachSnapshot,
  materialContractForEvaluationApproach,
} from "../lib/evaluation-approach-material-contract";
import {
  SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION,
  SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  buildScenarioPackageGenerationFlightIdentity,
  buildScenarioPackagePreparedOutput,
  buildScenarioPackageStagingIdentity,
  buildSelectedScenarioInputHash,
  isScenarioPackageStagingError,
  type ScenarioPackagePreparedFields,
  type ScenarioPackageStagingIdentity,
} from "../lib/scenario-package-staging";
import {
  createScenarioPackagePreparationService,
  generationContractDebugMetadata,
  isScenarioPackageTransactionError,
} from "../lib/scenario-packages-db";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  AI_WORK_PACK_VALIDATOR_VERSION,
  applyAiWorkPackQuestionEvidenceClosure,
  canonicalizeAiWorkPackLogicalEvidence,
  compileAiWorkPackOutput,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  resolveCandidateEvidenceBudgetForWorkPack,
  resolveScenarioWorkPackContractVersions,
  resolveWorkPackGenerationExecutionIdentity,
  type AiWorkPackOutput,
  type GeneratedScenarioDataPackResult,
  type WorkPackGenerationContractContext,
} from "../lib/scenario-work-pack-ai";
import { ARTIFACT_PLANNER_VERSION } from "../lib/scenario-work-pack";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";
import {
  MAVI_QA_INVALID_EVIDENCE_REFS,
  buildMaviLimanQaP21Fixture,
} from "./candidate-evidence-maviliman-p21-fixtures";

const runId = `codex_flight_${Date.now().toString(36)}_${randomUUID()
  .slice(0, 8)
  .replace(/-/g, "")}`;
const companyId = `${runId}_company`;
const liveDatabasePath = resolve(process.cwd(), "prisma/dev.db");
const scenarioBriefJson = JSON.stringify({
  measuredSkillAreas: ["LLM output evaluation"],
});
const codeReviewScenarioBriefJson = JSON.stringify({
  measuredSkillAreas: [
    "Responsive and accessible UI behavior",
    "Frontend state management",
    "Frontend testing",
  ],
});
const maviP21ScenarioBriefJson = JSON.stringify({
  measuredSkillAreas: buildMaviLimanQaP21Fixture().input.measuredSkillAreas,
});

function canonicalRepairSource(
  input: Parameters<typeof applyAiWorkPackQuestionEvidenceClosure>[0],
  output: AiWorkPackOutput
) {
  return applyAiWorkPackQuestionEvidenceClosure(
    input,
    canonicalizeAiWorkPackLogicalEvidence(input, output).workPack
  ).workPack;
}

type WorkPackRequestOptions = Parameters<
  NonNullable<
    Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
  >
>[0];

function repairInstructionsFor(options: WorkPackRequestOptions) {
  return [
    ...(options.repairInstructions ?? []),
    ...(options.repairFragmentContract?.repairInstructions ?? []),
  ];
}

function issueOwnedRepairResponse(
  options: WorkPackRequestOptions,
  repaired: AiWorkPackOutput
): unknown {
  const patchContract = options.repairPatchContract;
  const fragmentContract = options.repairFragmentContract;
  if (!patchContract) return repaired;
  const select = <T extends { id: string }>(
    values: readonly T[],
    ids: readonly string[]
  ) => {
    const selected = new Set(ids);
    return values.filter((value) => selected.has(value.id));
  };
  const allowedFromRefs = (
    refs: readonly { artifactId: string; fieldId: string }[],
    allowed: readonly string[]
  ) => {
    const requested = refs
      .map((ref) => `${ref.artifactId}:${ref.fieldId}`)
      .filter((refKey) => allowed.includes(refKey));
    assert.ok(
      requested.length > 0,
      "repair fixture must explicitly choose a server-issued pointer replacement"
    );
    return requested;
  };
  const pointerRepair = {
    version: WORK_PACK_REPAIR_PATCH_VERSION,
    evaluatorEvidenceReplacements:
      patchContract.evaluatorEvidenceReplacements.map((replacement) => {
        const criterion = repaired.questions
          .find((question) => question.id === replacement.questionId)
          ?.rubricCriteria.find(
            (candidate) => candidate.id === replacement.criterionId
          );
        return {
          questionId: replacement.questionId,
          criterionId: replacement.criterionId,
          oldRefKey: replacement.oldRefKey,
          replacementRefKeys: allowedFromRefs(
            criterion?.evidenceRefs ?? [],
            replacement.allowedReplacementRefKeys
          ),
        };
      }),
    expectedFindingEvidenceReplacements:
      patchContract.expectedFindingEvidenceReplacements.map((replacement) => {
        const finding = repaired.expectedFindings.find(
          (candidate) => candidate.id === replacement.expectedFindingId
        );
        return {
          expectedFindingId: replacement.expectedFindingId,
          oldRefKey: replacement.oldRefKey,
          replacementRefKeys: allowedFromRefs(
            finding?.requiredEvidenceRefs ?? [],
            replacement.allowedReplacementRefKeys
          ),
        };
      }),
  };
  if (!fragmentContract) return pointerRepair;
  return {
    ...pointerRepair,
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

function withIssuedPointerRepairChoices(
  options: WorkPackRequestOptions,
  repaired: AiWorkPackOutput
): AiWorkPackOutput {
  const patchContract = options.repairPatchContract;
  if (!patchContract) return repaired;
  const parseRefKey = (refKey: string) => {
    const separator = refKey.indexOf(":");
    assert.ok(separator > 0 && separator < refKey.length - 1);
    return {
      artifactId: refKey.slice(0, separator),
      fieldId: refKey.slice(separator + 1),
    };
  };
  const replaceRefs = (
    refs: readonly { artifactId: string; fieldId: string }[],
    replacements: readonly {
      oldRefKey: string;
      allowedReplacementRefKeys: readonly string[];
    }[]
  ) => {
    let next = [...refs];
    for (const replacement of replacements) {
      const selected = replacement.allowedReplacementRefKeys[0];
      assert.ok(selected);
      next = [
        ...next.filter(
          (ref) => `${ref.artifactId}:${ref.fieldId}` !== replacement.oldRefKey
        ),
        parseRefKey(selected),
      ];
    }
    return next.filter(
      (ref, index, values) =>
        values.findIndex(
          (candidate) =>
            candidate.artifactId === ref.artifactId &&
            candidate.fieldId === ref.fieldId
        ) === index
    );
  };
  return {
    ...repaired,
    questions: repaired.questions.map((question) => ({
      ...question,
      rubricCriteria: question.rubricCriteria.map((criterion) => {
        const replacements =
          patchContract.evaluatorEvidenceReplacements.filter(
            (replacement) =>
              replacement.questionId === question.id &&
              replacement.criterionId === criterion.id
          );
        return replacements.length
          ? {
              ...criterion,
              evidenceRefs: replaceRefs(criterion.evidenceRefs, replacements),
            }
          : criterion;
      }),
    })),
    expectedFindings: repaired.expectedFindings.map((finding) => {
      const replacements =
        patchContract.expectedFindingEvidenceReplacements.filter(
          (replacement) =>
            replacement.expectedFindingId === finding.id
        );
      return replacements.length
        ? {
            ...finding,
            requiredEvidenceRefs: replaceRefs(
              finding.requiredEvidenceRefs,
              replacements
            ),
          }
        : finding;
    }),
  };
}

function maviP21TypedRelocationRepair(
  initial: AiWorkPackOutput,
  corrected: AiWorkPackOutput
) {
  const byId = (output: AiWorkPackOutput, id: string) => {
    const artifact = output.artifacts.find((candidate) => candidate.id === id);
    assert.ok(artifact);
    return artifact;
  };
  const api = byId(initial, "art-1");
  const logs = byId(initial, "art-2");
  const source = byId(initial, "art-3");
  const runs = byId(initial, "art-4");
  const facts = [
    api.content.context,
    ...logs.content.notes,
    logs.content.context,
    ...source.content.notes,
    source.content.component,
    source.content.screenName,
    source.content.context,
    ...runs.content.notes,
    runs.content.context,
  ].filter(
    (value): value is string =>
      typeof value === "string" && value.trim().length > 0
  );
  return {
    ...corrected,
    artifacts: corrected.artifacts.map((artifact) =>
      artifact.id !== "art-2"
        ? artifact
        : {
            ...artifact,
            content: artifactContent({
              ...artifact.content,
              logLines: [
                ...artifact.content.logLines,
                ...facts.map((message, index) => ({
                  timestamp: null,
                  level: "INFO",
                  message,
                  correlationId: `typed-relocation-${index + 1}`,
                })),
              ],
            }),
          }
    ),
  };
}

const codeReviewEvaluationApproach = buildEvaluationApproachSnapshot("code_review");
if (!codeReviewEvaluationApproach) {
  throw new Error("code_review evaluation approach fixture is unavailable");
}
const codeReviewMaterialContract = materialContractForEvaluationApproach(
  codeReviewEvaluationApproach
);
if (!codeReviewMaterialContract) {
  throw new Error("code_review material contract fixture is unavailable");
}

const scenario = {
  title: "Unsupported delivery claim review",
  scenarioType: "Response evaluation scenario",
  difficulty: "Medium",
  duration: 35,
  companyContext: "AI chatbot evaluation context",
  problemContext:
    "The chatbot promises a delivery date without any supporting source.",
  reportedProblems: ["The response contains an unsupported claim."],
  candidateTask:
    "Identify the unsupported claim, cite evidence, and recommend a safe correction.",
  answerFields: ["issue_category", "evidence_quote_or_turn_reference"],
  measuredSkills: ["LLM output evaluation"],
  testedSkills: ["AI chatbot response evaluation"],
  expectedStrongSignals: [
    "The candidate ties each finding to visible evidence.",
  ],
  weakSignals: ["The candidate does not cite the problematic response."],
  followUps: ["What additional context would you request?"],
  rubricProfile: "ai-evaluation-response-quality-mid-v1",
};

const codeReviewScenario = {
  title: "MaviLiman masaüstü ve tablet operasyon akışı kod incelemesi",
  scenarioType: "Özellik geliştirme",
  difficulty: "Medium",
  duration: 75,
  companyContext:
    "MaviLiman uses React, TypeScript, Next.js, REST API and Playwright for desktop and tablet port-operation workflows.",
  problemContext:
    "The current critical-update component behaves inconsistently across desktop and tablet state transitions.",
  reportedProblems: [
    "Operators observe inconsistent active-state feedback after a critical update is selected.",
  ],
  candidateTask:
    "Masaüstü ve tablet operasyon akışındaki tutarsızlıkları mevcut frontend implementation üzerinden incelemek.",
  answerFields: [
    "code_evidence",
    "risk_or_user_impact",
    "recommended_change",
    "validation_step",
  ],
  measuredSkills: [
    "Responsive and accessible UI behavior",
    "Frontend state management",
    "Frontend testing",
  ],
  testedSkills: ["React", "TypeScript", "Next.js", "REST API", "Playwright"],
  expectedStrongSignals: [
    "The candidate cites the current source implementation before recommending a change.",
  ],
  weakSignals: ["The candidate proposes a rewrite without referencing current code."],
  followUps: ["Which focused test would distinguish the competing explanations?"],
  rubricProfile: "frontend-code-review-mid-v1",
};

const meaningfulCurrentSourceCode = `type Props = { updates: string[]; activeId?: string };
const generationContractVersion = "candidate-domain-contract-v1";
const contractIdentity = { kind: "candidate-domain-example" };
const configuration = {
  sourceIdentities: ["candidate-input"],
  conflicts: ["candidate-visible-example"],
};
const documentSample = '{"conflicts":["candidate-visible-example"]}';
export function CriticalUpdateList({ updates, activeId }: Props) {
  const selected = updates.find((id) => id === activeId);
  return <button onClick={() => selected && console.log(selected)}>
    {selected ?? generationContractVersion ?? contractIdentity.kind ??
      configuration.sourceIdentities[0] ?? documentSample}
  </button>;
}`;
const p14FakeManualSourceRef = "manual_override_not_in_server_ledger";
const p14ContradictorySignal =
  "Aday API endpoint ve error validation davranisini candidate-visible artifact kanitiyla dogru olarak aciklar.";

type SuggestionFixture = Awaited<ReturnType<typeof createSuggestion>>;

class MutableClock implements GenerationFlightClock {
  private value: number;

  constructor(value: Date | number) {
    this.value = value instanceof Date ? value.getTime() : value;
  }

  now() {
    return new Date(this.value);
  }

  advance(durationMs: number) {
    this.value += durationMs;
  }

  set(value: Date | number) {
    this.value = value instanceof Date ? value.getTime() : value;
  }
}

function deferred<T = void>() {
  let resolvePromise!: (value: T | PromiseLike<T>) => void;
  let rejectPromise!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });
  return { promise, resolve: resolvePromise, reject: rejectPromise };
}

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return String(hash >>> 0);
}

function candidateEvidenceIdentityFields(
  input: ReturnType<typeof buildAiWorkPackTestInput>
) {
  const budget = resolveCandidateEvidenceBudgetForWorkPack(input);
  return {
    evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
    evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
    evidenceBudgetProfileId: budget.profileId,
    ...resolveScenarioWorkPackContractVersions(),
  };
}

function dataPackInput(jobAnalysisId: string, suggestion: SuggestionFixture) {
  return buildAiWorkPackTestInput({
    jobAnalysisId,
    selectedScenarioId: suggestion.id,
    selectedScenarioTitle: scenario.title,
    scenarioDifficulty:
      resolveCandidateEvidenceDifficultyFromScenarioVariant(
        suggestion.variant
      ),
    assessmentDurationMinutes: scenario.duration,
    requiredQuestionCount: scenario.answerFields.length,
    generationKey: suggestion.generationKey,
    roleFamily: "AI Evaluation",
    scenarioType: scenario.scenarioType,
    jobTitle: "AI Chatbot Tester",
    companyContext: scenario.companyContext,
    problemContext: scenario.problemContext,
    candidateTask: scenario.candidateTask,
    reportedProblems: scenario.reportedProblems,
    seniority: "Mid",
    measuredSkillAreas: scenario.measuredSkills,
    testedSkills: scenario.testedSkills,
    supportingSkills: [],
    evaluationApproach: null,
    selectedScenarioSnapshot: {
      evaluationTaskClass: null,
      taskClass: null,
      evaluationApproach: null,
    },
    materialContract: null,
    selectedScenarioApprovedEvaluationPlanHash: null,
    approvedJobContextHash: hashText(scenarioBriefJson),
    approvedEvaluationPlanHash: null,
  });
}

function codeReviewDataPackInput(
  jobAnalysisId: string,
  suggestion: SuggestionFixture
) {
  return buildAiWorkPackTestInput({
    jobAnalysisId,
    selectedScenarioId: suggestion.id,
    selectedScenarioTitle: codeReviewScenario.title,
    scenarioDifficulty:
      resolveCandidateEvidenceDifficultyFromScenarioVariant(
        suggestion.variant
      ),
    assessmentDurationMinutes: codeReviewScenario.duration,
    requiredQuestionCount: codeReviewScenario.answerFields.length,
    generationKey: suggestion.generationKey,
    roleFamily: "Frontend",
    scenarioType: codeReviewScenario.scenarioType,
    jobTitle: "Mid Frontend Developer",
    companyContext: codeReviewScenario.companyContext,
    problemContext: codeReviewScenario.problemContext,
    candidateTask: codeReviewScenario.candidateTask,
    reportedProblems: codeReviewScenario.reportedProblems,
    seniority: "Mid",
    measuredSkillAreas: codeReviewScenario.measuredSkills,
    testedSkills: codeReviewScenario.testedSkills,
    supportingSkills: [],
    evaluationApproach: codeReviewEvaluationApproach,
    selectedScenarioSnapshot: {
      evaluationTaskClass: null,
      taskClass: null,
      evaluationApproach: codeReviewEvaluationApproach,
    },
    materialContract: codeReviewMaterialContract,
    selectedScenarioApprovedEvaluationPlanHash: null,
    approvedEvaluationPlanHash: null,
    approvedJobContextHash: hashText(codeReviewScenarioBriefJson),
  });
}

function maviP21DataPackInput(
  jobAnalysisId: string,
  suggestion: SuggestionFixture
) {
  const { input } = buildMaviLimanQaP21Fixture();
  return {
    ...input,
    jobAnalysisId,
    selectedScenarioId: suggestion.id,
    selectedScenarioTitle: suggestion.title,
    scenarioDifficulty:
      resolveCandidateEvidenceDifficultyFromScenarioVariant(
        suggestion.variant
      ),
    assessmentDurationMinutes: suggestion.estimatedDurationMinutes,
    requiredQuestionCount: JSON.parse(suggestion.answerFieldsJson).length,
    generationKey: suggestion.generationKey,
    selectedScenarioApprovedEvaluationPlanHash: null,
    approvedEvaluationPlanHash: null,
    approvedJobContextHash: hashText(maviP21ScenarioBriefJson),
  };
}

function codeReviewStagingIdentity(
  jobAnalysisId: string,
  suggestion: SuggestionFixture
): ScenarioPackageStagingIdentity {
  const input = codeReviewDataPackInput(jobAnalysisId, suggestion);
  return buildScenarioPackageStagingIdentity({
    jobAnalysisId,
    selectedScenarioId: suggestion.id,
    selectedScenarioGenerationKey: suggestion.generationKey,
    selectedScenarioInputHash: buildSelectedScenarioInputHash(input),
    approvedJobContextHash: input.approvedJobContextHash ?? null,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash ?? null,
    evaluationApproachId: input.evaluationApproach?.id ?? null,
    materialContractVersion: input.materialContract?.version ?? null,
    ...candidateEvidenceIdentityFields(input),
  });
}

function codeReviewAiOutput({
  sourceCode,
}: {
  sourceCode?: string;
} = {}): AiWorkPackOutput {
  const base = buildFlightAiWorkPackOutput();
  const sourceArtifactId = "art_current_frontend_source";
  const sourceArtifact: AiWorkPackOutput["artifacts"][number] = {
    id: sourceArtifactId,
    type: "source_code",
    assessmentRole: "current_state_evidence",
    subtype: "current_react_component",
    title: "Current critical-update React component",
    candidateDescription:
      "The current synthetic React and TypeScript implementation supplied for review.",
    mimeType: "text/typescript",
    fileName: "CriticalUpdateList.tsx",
    content: artifactContent({
      language: "typescript",
      code: sourceCode ?? "",
      notes: [],
    }),
    referencedEntityIds: [],
    referencedFieldIds: ["updates", "activeId"],
    referencedMetricIds: [],
    referencedRuleIds: [],
  };
  const includesSourceArtifact = sourceCode !== undefined;
  const removedArtifactIds = new Set(
    includesSourceArtifact
      ? ["art_db_schema", "art_ui_states"]
      : ["art_db_schema"]
  );
  return {
    ...base,
    packageTitle: "Frontend critical-update code review",
    scenarioFormat: "code_review",
    durationMinutes: codeReviewScenario.duration,
    candidateBrief: {
      problem: codeReviewScenario.problemContext,
      task: codeReviewScenario.candidateTask,
      expectedDeliverables: [
        "Evidence-backed code review findings",
        "Focused change recommendations without a completed patch",
        "Validation and regression-test steps",
      ],
    },
    artifacts: [
      ...base.artifacts.filter(
        (artifact) => !removedArtifactIds.has(artifact.id)
      ),
      ...(includesSourceArtifact ? [sourceArtifact] : []),
    ],
    questions: base.questions.map((question) => {
      if (question.id === "q_api_design") {
        return {
          ...question,
          referencedArtifactIds: question.referencedArtifactIds.filter(
            (artifactId) => artifactId !== "art_db_schema"
          ),
        };
      }
      return question.id === "q_ui_flow" && includesSourceArtifact
        ? {
            ...question,
            title: "Review the current frontend implementation",
            phase: "analysis" as const,
            prompt:
              "Review the current source implementation and cite code evidence for each risk and recommendation.",
            responseMode: "code_and_explanation" as const,
            requiredParts: [
              "code evidence",
              "risk or user impact",
              "recommended change",
              "validation step",
            ],
            referencedArtifactIds: [sourceArtifactId],
            rubricCriteria: question.rubricCriteria.map((criterion) => ({
              ...criterion,
              evidenceRefs: [
                { artifactId: sourceArtifactId, fieldId: "code" },
              ],
            })),
          }
        : question;
    }),
    ownershipPrompts: base.ownershipPrompts.map((prompt) => ({
      ...prompt,
      relevantArtifactIds: prompt.relevantArtifactIds
        .filter((artifactId) => artifactId !== "art_db_schema")
        .map((artifactId) =>
          includesSourceArtifact && artifactId === "art_ui_states"
            ? sourceArtifactId
            : artifactId
        ),
    })),
  };
}

function withP14CandidateFieldLeak(
  output: AiWorkPackOutput
): AiWorkPackOutput {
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
              description: "The evaluator-only answer expected from the candidate.",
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
                        index === 0 ? hiddenFinding : "Corrected result ready.",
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

function withP14CombinedEvaluatorDefects(
  output: AiWorkPackOutput
): AiWorkPackOutput {
  return {
    ...output,
    businessRules: output.businessRules.map((rule, index) =>
      index === 0
        ? {
            ...rule,
            sourceType: "manual_override",
            sourceRefIds: [p14FakeManualSourceRef],
          }
        : rule
    ),
    questions: output.questions.map((question) =>
      question.id === "q_api_design"
        ? {
            ...question,
            rubricCriteria: [
              {
                ...question.rubricCriteria[0],
                evidenceRefs: [
                  { artifactId: "art_api_contract", fieldId: "trigger" },
                ],
                strongSignal: p14ContradictorySignal,
                disqualifyingError: p14ContradictorySignal,
              },
            ],
          }
        : question
    ),
  };
}

function codeReviewAiOutputWithP14CombinedDefects(): AiWorkPackOutput {
  return withP14CombinedEvaluatorDefects(
    withP14CandidateFieldLeak(codeReviewAiOutput())
  );
}

function codeReviewAiOutputWithCandidateAnswerLeak(): AiWorkPackOutput {
  const base = codeReviewAiOutput({
    sourceCode: meaningfulCurrentSourceCode,
  });
  const leakedArtifactId = "art_current_state_with_answer";
  return {
    ...base,
    artifacts: [
      ...base.artifacts,
      {
        id: leakedArtifactId,
        type: "state_cards",
        assessmentRole: "current_state_evidence",
        subtype: "current_responsive_state",
        title: "Current responsive active state",
        candidateDescription:
          "Observed desktop and tablet behavior after selecting a critical update.",
        mimeType: "application/json",
        fileName: "current-responsive-state.json",
        content: artifactContent({
          stateCards: [
            {
              stateName: "Critical update selected",
              platform: "Desktop and tablet",
              currentBehavior:
                "The selected update remains visible after the button is activated.",
              issue:
                "The active-state implementation is inconsistent and should be replaced with a shared selected-state hook.",
              userImpact: null,
              designDecisionNeeded: null,
            },
          ],
        }),
        referencedEntityIds: [],
        referencedFieldIds: ["activeId"],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
    ],
    questions: base.questions.map((question) =>
      question.id === "q_ui_flow"
        ? {
            ...question,
            referencedArtifactIds: [
              ...question.referencedArtifactIds,
              leakedArtifactId,
            ],
          }
        : question
    ),
  };
}

function compiledSourceCodeArtifact(value: unknown) {
  assert.ok(value && typeof value === "object");
  const artifacts = (value as { artifacts?: unknown }).artifacts;
  assert.ok(Array.isArray(artifacts));
  const artifact = artifacts.find(
    (candidate) =>
      candidate &&
      typeof candidate === "object" &&
      (candidate as { id?: unknown }).id === "art_current_frontend_source"
  ) as
    | {
        type?: unknown;
        candidateVisible?: unknown;
        content?: { kind?: unknown; language?: unknown; code?: unknown };
      }
    | undefined;
  assert.ok(artifact, "compiled code-review source artifact is missing");
  assert.equal(artifact.type, "code");
  assert.equal(artifact.candidateVisible, true);
  assert.equal(artifact.content?.kind, "source_file");
  assert.equal(artifact.content?.language, "typescript");
  assert.equal(artifact.content?.code, meaningfulCurrentSourceCode);
  return artifact;
}

function assertRequiredSectionReferencesSource(value: unknown) {
  assert.ok(value && typeof value === "object");
  const answerSections = (value as { answerSections?: unknown }).answerSections;
  assert.ok(Array.isArray(answerSections));
  assert.ok(
    answerSections.some(
      (section) =>
        section &&
        typeof section === "object" &&
        (section as { required?: unknown }).required === true &&
        Array.isArray(
          (section as { relevantArtifactIds?: unknown }).relevantArtifactIds
        ) &&
        (
          section as { relevantArtifactIds: unknown[] }
        ).relevantArtifactIds.includes("art_current_frontend_source")
    ),
    "a required answer section must reference the repaired source artifact"
  );
}

const observedStateCardStates = [
  {
    state: "Web - Talep alındı",
    behavior: "Talep özeti web zaman çizelgesinde görünüyor.",
    trigger: "Web formu gönderildiğinde",
  },
  {
    state: "Mobil - Talep alındı",
    behavior: "Talep özeti mobil durum ekranında görünüyor.",
    trigger: "Mobil form gönderildiğinde",
  },
  {
    state: "Web - Evrak bekleniyor",
    behavior: "Eksik evrak bilgisi web zaman çizelgesinde gösteriliyor.",
    trigger: "Evrak kontrolü eksik sonuçlandığında",
  },
  {
    state: "Mobil - Evrak bekleniyor",
    behavior: "Eksik evrak bilgisi mobil durum ekranında gösteriliyor.",
    trigger: "Evrak kontrolü eksik sonuçlandığında",
  },
  {
    state: "Web - Sonuçlandı",
    behavior: "Tamamlanan talep web geçmişinde sonuçlandı olarak görünüyor.",
    trigger: "İnceleme tamamlandığında",
  },
  {
    state: "Mobil - Sonuçlandı",
    behavior: "Tamamlanan talep mobil geçmişte sonuçlandı olarak görünüyor.",
    trigger: "İnceleme tamamlandığında",
  },
];

const canonicalStateCards = observedStateCardStates.map((state) => ({
  stateName: state.state,
  platform: state.state.startsWith("Web") ? "Web" : "Mobil",
  currentBehavior: `${state.behavior} Tetikleyici: ${state.trigger}.`,
  issue: null,
  userImpact: null,
  designDecisionNeeded: null,
}));

function buildFlightAiWorkPackOutput(
  overrides: Partial<AiWorkPackOutput> = {}
): AiWorkPackOutput {
  const output = buildValidAiWorkPackOutput(overrides);
  return {
    ...output,
    artifacts: output.artifacts
      .filter((artifact) => artifact.id !== "art_db_schema")
      .map((artifact) =>
        artifact.type === "api_contract"
          ? {
              ...artifact,
              content: artifactContent({
                ...artifact.content,
                notes: [],
              }),
            }
          : artifact
      ),
    questions: output.questions.map((question) =>
      question.id === "q_api_design"
        ? {
            ...question,
            referencedArtifactIds: question.referencedArtifactIds.filter(
              (artifactId) => artifactId !== "art_db_schema"
            ),
          }
        : question
    ),
  };
}

function stateCardsAiOutput({
  misrouted,
}: {
  misrouted: boolean;
}): AiWorkPackOutput {
  const base = buildFlightAiWorkPackOutput();
  return {
    ...base,
    artifacts: [
      ...base.artifacts.filter((artifact) => artifact.id !== "art_ui_states"),
      {
        id: "A2",
        type: "state_cards",
        assessmentRole: "current_state_evidence",
        subtype: "platform_state_comparison",
        title: "Web ve mobil durum kartları karşılaştırması",
        candidateDescription:
          "Web ve mobilde gözlenen mevcut durumların karşılaştırması.",
        mimeType: "application/json",
        fileName: "platform-state-cards.json",
        content: artifactContent({
          states: misrouted ? observedStateCardStates : [],
          stateCards: misrouted ? [] : canonicalStateCards,
        }),
        referencedEntityIds: [],
        referencedFieldIds: ["currentBehavior"],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
    ],
    questions: base.questions.map((question) =>
      question.id === "q_ui_flow"
        ? {
            ...question,
            referencedArtifactIds: ["A2"],
            rubricCriteria: question.rubricCriteria.map((criterion) => ({
              ...criterion,
              evidenceRefs: [
                { artifactId: "A2", fieldId: "currentBehavior" },
              ],
            })),
          }
        : question
    ),
    ownershipPrompts: base.ownershipPrompts.map((prompt) => ({
      ...prompt,
      relevantArtifactIds: prompt.relevantArtifactIds.map((artifactId) =>
        artifactId === "art_ui_states" ? "A2" : artifactId
      ),
    })),
  };
}

function compiledStateCards(value: unknown) {
  assert.ok(value && typeof value === "object");
  const artifacts = (value as { artifacts?: unknown }).artifacts;
  assert.ok(Array.isArray(artifacts));
  const artifact = artifacts.find(
    (candidate) =>
      candidate &&
      typeof candidate === "object" &&
      (candidate as { id?: unknown }).id === "A2"
  ) as { content?: unknown } | undefined;
  assert.ok(artifact, "compiled state_cards artifact A2 is missing");
  assert.ok(artifact.content && typeof artifact.content === "object");
  const content = artifact.content as { kind?: unknown; cards?: unknown };
  assert.equal(content.kind, "state_cards");
  assert.ok(Array.isArray(content.cards));
  return content.cards;
}

function generatedDataPack({
  jobAnalysisId,
  suggestion,
  outputOverrides = {},
}: {
  jobAnalysisId: string;
  suggestion: SuggestionFixture;
  outputOverrides?: Partial<AiWorkPackOutput>;
}): GeneratedScenarioDataPackResult {
  const input = dataPackInput(jobAnalysisId, suggestion);
  const contractVersions = resolveScenarioWorkPackContractVersions();
  const built = compileAiWorkPackOutput(
    input,
    buildFlightAiWorkPackOutput(outputOverrides)
  );
  assert.equal(built.validation.ok, true, built.validation.errors.join("; "));
  const evidenceBudget = resolveCandidateEvidenceBudgetForWorkPack(input);
  const actualCoreArtifactCount = built.publicPack.artifacts.filter(
    (artifact) => artifact.evidenceTier !== "supporting"
  ).length;
  const actualSupportingArtifactCount = built.publicPack.artifacts.filter(
    (artifact) => artifact.evidenceTier === "supporting"
  ).length;
  return {
    ...built,
    generationMetadata: {
      source: "AI_GENERATED",
      model: "fixture-work-pack-model",
      promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
      schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
      artifactGeneratorVersion: AI_ARTIFACT_GENERATOR_VERSION,
      validatorVersion: AI_WORK_PACK_VALIDATOR_VERSION,
      candidateArtifactPolicyVersion:
        contractVersions.candidateArtifactPolicyVersion,
      candidateArtifactEvidenceContractVersion:
        contractVersions.candidateArtifactEvidenceContractVersion,
      logicalEvidenceIdentifierContractVersion:
        contractVersions.logicalEvidenceIdentifierContractVersion,
      workPackRepairPatchVersion:
        contractVersions.workPackRepairPatchVersion,
      questionEvidenceClosureVersion:
        contractVersions.questionEvidenceClosureVersion,
      cacheStatus: "not_used",
      cacheDisabled: true,
      cacheDisabledReason: "test_fixture",
      repairCount: 0,
      validationReport: built.validation,
      evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
      evidenceRedundancyVersion: CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
      evidenceBudgetProfile: evidenceBudget.profileId,
      targetCoreArtifactCount: evidenceBudget.targetCoreArtifacts,
      maximumCandidateArtifactCount:
        evidenceBudget.maximumCandidateVisibleArtifacts,
      actualCoreArtifactCount,
      actualSupportingArtifactCount,
      initialCandidateArtifactCount: built.publicPack.artifacts.length,
      finalCandidateArtifactCount: built.publicPack.artifacts.length,
      requiredEvidenceModalities: [
        ...evidenceBudget.requiredEvidenceModalities,
      ],
      legacyEvidenceBudgetMode: false,
      debugEventIds: [],
    },
  };
}

function stagingIdentity(
  jobAnalysisId: string,
  suggestion: SuggestionFixture,
  generationContractContext: WorkPackGenerationContractContext
): ScenarioPackageStagingIdentity {
  const input = dataPackInput(jobAnalysisId, suggestion);
  return buildScenarioPackageStagingIdentity({
    jobAnalysisId,
    selectedScenarioId: suggestion.id,
    selectedScenarioGenerationKey: suggestion.generationKey,
    selectedScenarioInputHash: buildSelectedScenarioInputHash(input),
    approvedJobContextHash: input.approvedJobContextHash ?? null,
    approvedEvaluationPlanHash: input.approvedEvaluationPlanHash ?? null,
    generationContractSnapshotHash:
      generationContractContext.snapshot.contractIdentity.snapshotHash,
    generationExecutionIdentityHash:
      generationContractContext.executionIdentity.hash,
    ...candidateEvidenceIdentityFields(input),
  });
}

function buildFlightGenerationContractContext(
  jobAnalysisId: string,
  suggestion: SuggestionFixture,
  workPackAttemptId: string = randomUUID()
): WorkPackGenerationContractContext {
  const input = dataPackInput(jobAnalysisId, suggestion);
  const snapshot = buildGenerationContractSnapshot({
    currentSourceIdentities: {
      jobAnalysisId,
      companyProfileId: companyId,
    },
    currentJobFacts: {
      jobTitle: input.jobTitle,
      rawRoleFamily: input.roleFamily,
      seniority: input.seniority ?? "Mid",
      sector: null,
      companyContext: input.companyContext,
    },
    approvedEvaluationPlanJson: null,
    selectedScenarioFacts: {
      selectedScenarioId: suggestion.id,
      generationKey: suggestion.generationKey,
      selectedScenarioInputHash: buildSelectedScenarioInputHash(input),
      aiMetadataJson: suggestion.aiMetadataJson,
      title: suggestion.title,
      variant: suggestion.variant,
      scenarioType: suggestion.scenarioType,
      problemContext: suggestion.problemContext,
      candidateTask: suggestion.candidateTask,
      companyContext: suggestion.companyContext,
      reportedProblems: input.reportedProblems ?? [],
      measuredSkillAreas: input.measuredSkillAreas,
      testedSkills: input.testedSkills,
      supportingSkills: input.supportingSkills,
      difficulty: suggestion.difficulty,
      estimatedDurationMinutes: suggestion.estimatedDurationMinutes,
      answerFields: JSON.parse(suggestion.answerFieldsJson) as string[],
      historicalJobFacts: null,
    },
    trustedEvaluatorSourceLedger: [],
    policyBindings: {
      scenarioWorkPackVersion: "scenario-work-pack-flight-fixture-v1",
      scenarioWorkPackEvaluationVersion:
        "scenario-work-pack-evaluation-flight-fixture-v1",
      scenarioCaseSpecVersion: "scenario-case-flight-fixture-v1",
      evaluatorContractVersion: "evaluator-flight-fixture-v1",
      evaluationFrameworkVersion: "evaluation-framework-flight-fixture-v1",
      approvedEvaluationPlanSchemaVersion:
        "approved-plan-flight-fixture-v1",
      evaluationApproachMaterialContractVersion:
        "material-contract-flight-fixture-v1",
      candidateEvidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
      candidateEvidenceRedundancyVersion:
        CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
      trustedEvaluatorSourceLedgerVersion:
        TRUSTED_EVALUATOR_SOURCE_LEDGER_VERSION,
      roleCapabilityTaxonomyVersion: "role-taxonomy-flight-fixture-v1",
      assessmentWorkModeResolverVersion:
        "work-mode-flight-fixture-v1",
      responseModeContractVersion: "response-mode-flight-fixture-v1",
      metricContractVersion: "metric-contract-flight-fixture-v1",
      stagingPayloadVersion: SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
    },
    deterministicDerivations: {
      evaluationApproach: {
        status: "UNRESOLVED",
        resolverVersion: "evaluation-approach-flight-fixture-v1",
        source: "UNRESOLVED",
        id: null,
        taskClass: null,
      },
      materialContract: {
        status: "UNRESOLVED",
        version: "material-contract-flight-fixture-v1",
        approachId: null,
      },
      canonicalRole: {
        status: "UNRESOLVED",
        resolverVersion: "role-resolver-flight-fixture-v1",
        canonicalRoleFamilyId: null,
        source: "UNRESOLVED",
      },
      taskClass: {
        status: "UNRESOLVED",
        resolverVersion: "task-class-resolver-flight-fixture-v1",
        taskClass: null,
        source: "UNRESOLVED",
      },
      candidateEvidenceDifficulty: {
        status: "RESOLVED",
        resolverVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
        source: "SELECTED_SCENARIO_VARIANT",
        value: resolveCandidateEvidenceDifficultyFromScenarioVariant(
          suggestion.variant
        ) ?? "balanced",
      },
    },
    securityAndVisibilityBindings: {
      candidateArtifactPolicyVersion:
        "candidate-artifact-policy-flight-fixture-v1",
      candidateArtifactEvidenceContractVersion:
        "candidate-artifact-evidence-flight-fixture-v1",
      candidateArtifactSemanticGateVersion:
        "candidate-artifact-semantic-gate-flight-fixture-v1",
      logicalEvidenceIdentifierContractVersion:
        "logical-evidence-identifier-flight-fixture-v1",
      logicalEvidenceCanonicalizerVersion:
        "logical-evidence-canonicalizer-flight-fixture-v1",
      questionEvidenceClosureVersion:
        "question-evidence-closure-flight-fixture-v1",
      evaluatorIntegrityVersion: "evaluator-integrity-flight-fixture-v1",
      repairPatchVersion: WORK_PACK_REPAIR_PATCH_VERSION,
      downloadEligibilityPolicyVersion:
        "download-eligibility-flight-fixture-v1",
    },
  });
  const executionIdentity = resolveWorkPackGenerationExecutionIdentity({
    AI_SCENARIO_PROVIDER: "disabled",
    NODE_ENV: "test",
  });
  const binding = buildGenerationContractExecutionBinding({
    snapshotHash: snapshot.contractIdentity.snapshotHash,
    executionIdentityHash: executionIdentity.hash,
  });
  return Object.freeze({
    snapshot,
    executionIdentity,
    binding,
    workPackAttemptId,
  });
}

function preparedFields(
  jobAnalysisId: string,
  suggestion: SuggestionFixture,
  identity: ScenarioPackageStagingIdentity
): ScenarioPackagePreparedFields {
  return {
    jobAnalysisId,
    sourceScenarioSuggestionId: suggestion.id,
    selectedScenarioGenerationKey: suggestion.generationKey,
    selectedScenarioInputHash: identity.selectedScenarioInputHash,
    title: scenario.title,
    variant: suggestion.variant,
    scenarioMode: "STANDARD_SCENARIO",
    scenarioType: scenario.scenarioType,
    difficulty: scenario.difficulty,
    estimatedDurationMinutes: scenario.duration,
    companyContext: scenario.companyContext,
    problemContext: scenario.problemContext,
    reportedProblemJson: JSON.stringify(scenario.reportedProblems),
    candidateTask: scenario.candidateTask,
    answerFieldsJson: JSON.stringify(scenario.answerFields),
    measuredSkillAreasJson: JSON.stringify(scenario.measuredSkills),
    testedSkillsJson: JSON.stringify(scenario.testedSkills),
    supportingSkillsJson: "[]",
    expectedStrongSignalsJson: JSON.stringify(scenario.expectedStrongSignals),
    weakSignalsJson: JSON.stringify(scenario.weakSignals),
    followUpQuestionsJson: JSON.stringify(scenario.followUps),
    rubricProfile: scenario.rubricProfile,
    companyExplanation: "Generation flight integration fixture",
    seniorReviewCaseJson: null,
    candidatePreview: {
      scenarioContext: scenario.companyContext,
      problemContext: scenario.problemContext,
      candidateTask: scenario.candidateTask,
    },
    companyEvidence: {
      measuredSkillAreas: scenario.measuredSkills,
      testedSkills: scenario.testedSkills,
    },
  };
}

function packageFixture({
  jobAnalysisId,
  suggestion,
  outputOverrides,
  generationContractContext = buildFlightGenerationContractContext(
    jobAnalysisId,
    suggestion
  ),
}: {
  jobAnalysisId: string;
  suggestion: SuggestionFixture;
  outputOverrides?: Partial<AiWorkPackOutput>;
  generationContractContext?: WorkPackGenerationContractContext;
}) {
  const identity = stagingIdentity(
    jobAnalysisId,
    suggestion,
    generationContractContext
  );
  const dataPack = generatedDataPack({
    jobAnalysisId,
    suggestion,
    outputOverrides,
  });
  return {
    identity,
    flightIdentity: buildScenarioPackageGenerationFlightIdentity(identity),
    dataPack,
    prepared: buildScenarioPackagePreparedOutput({
      identity,
      generationContract: generationContractContext,
      packageFields: preparedFields(jobAnalysisId, suggestion, identity),
      dataPackBuild: dataPack,
    }),
    generationContractContext,
  };
}

async function createJobAnalysis(client: PrismaClient, id: string) {
  return client.jobAnalysis.create({
    data: {
      id,
      companyProfileId: companyId,
      jobTitle: "AI Chatbot Tester",
      roleFamily: "AI Evaluation",
      seniority: "Mid",
      jobPostText: "AI chatbot response evaluation role",
      firstMonthResponsibilities: "Evaluate AI chatbot responses.",
      successDefinition: "Structured evidence-based feedback.",
      techStack: "[]",
      mustHaveSkills: JSON.stringify(["AI chatbot response evaluation"]),
      niceToHaveSkills: "[]",
      criticalSkillAreas: JSON.stringify(scenario.measuredSkills),
      evaluationPriorities: "[]",
      analysisDepth: "STANDARD",
      candidateTimeLimit: "45 minutes",
      scenarioPreference: "AI workflow evaluation",
      analysisOutputJson: JSON.stringify({
        recommendedScenarioType: scenario.scenarioType,
      }),
      scenarioBriefJson,
      draftInputJson: "{}",
    },
  });
}

async function createSuggestion({
  client,
  id,
  jobAnalysisId,
  variant = "BALANCED",
}: {
  client: PrismaClient;
  id: string;
  jobAnalysisId: string;
  variant?: string;
}) {
  return client.scenarioSuggestion.create({
    data: {
      id,
      jobAnalysisId,
      variant,
      scenarioMode: "STANDARD_SCENARIO",
      title: scenario.title,
      scenarioType: scenario.scenarioType,
      difficulty: scenario.difficulty,
      estimatedDurationMinutes: scenario.duration,
      companyContext: scenario.companyContext,
      problemContext: scenario.problemContext,
      reportedProblemJson: JSON.stringify(scenario.reportedProblems),
      candidateTask: scenario.candidateTask,
      answerFieldsJson: JSON.stringify(scenario.answerFields),
      measuredSkillAreasJson: JSON.stringify(scenario.measuredSkills),
      testedSkillsJson: JSON.stringify(scenario.testedSkills),
      supportingSkillsJson: "[]",
      expectedStrongSignalsJson: JSON.stringify(scenario.expectedStrongSignals),
      weakSignalsJson: JSON.stringify(scenario.weakSignals),
      followUpQuestionsJson: JSON.stringify(scenario.followUps),
      rubricProfile: scenario.rubricProfile,
      companyExplanation: "Generation flight integration fixture",
      source: "AI",
      generationKey: `${jobAnalysisId}:${variant}`,
    },
  });
}

async function createFixture(client: PrismaClient, label: string) {
  const jobAnalysisId = `${runId}_${label}_job`;
  await createJobAnalysis(client, jobAnalysisId);
  const suggestion = await createSuggestion({
    client,
    id: `${runId}_${label}_suggestion`,
    jobAnalysisId,
  });
  const fixture = {
    jobAnalysisId,
    suggestion,
    ...packageFixture({ jobAnalysisId, suggestion }),
  };
  await persistImmutableGenerationContractSnapshot({
    snapshot: fixture.generationContractContext.snapshot,
    client,
  });
  return fixture;
}

async function createCodeReviewFixture(client: PrismaClient, label: string) {
  const jobAnalysisId = `${runId}_${label}_job`;
  await createJobAnalysis(client, jobAnalysisId);
  await client.jobAnalysis.update({
    where: { id: jobAnalysisId },
    data: {
      jobTitle: "Mid Frontend Developer",
      roleFamily: "Frontend",
      seniority: "Mid",
      jobPostText:
        "Build and review React, TypeScript and Next.js operational flows backed by REST APIs and Playwright tests.",
      firstMonthResponsibilities:
        "Review current responsive UI behavior and add focused tests.",
      successDefinition:
        "Evidence-backed code changes preserve desktop and tablet behavior.",
      techStack: JSON.stringify([
        "React",
        "TypeScript",
        "Next.js",
        "REST API",
        "Playwright",
      ]),
      mustHaveSkills: JSON.stringify(codeReviewScenario.testedSkills),
      criticalSkillAreas: JSON.stringify(codeReviewScenario.measuredSkills),
      candidateTimeLimit: "75 minutes",
      scenarioPreference: "Code review",
      analysisOutputJson: JSON.stringify({
        recommendedScenarioType: codeReviewScenario.scenarioType,
      }),
      scenarioBriefJson: codeReviewScenarioBriefJson,
    },
  });
  const createdSuggestion = await createSuggestion({
    client,
    id: `${runId}_${label}_suggestion`,
    jobAnalysisId,
  });
  const suggestion = await client.scenarioSuggestion.update({
    where: { id: createdSuggestion.id },
    data: {
      title: codeReviewScenario.title,
      scenarioType: codeReviewScenario.scenarioType,
      difficulty: codeReviewScenario.difficulty,
      estimatedDurationMinutes: codeReviewScenario.duration,
      companyContext: codeReviewScenario.companyContext,
      problemContext: codeReviewScenario.problemContext,
      reportedProblemJson: JSON.stringify(codeReviewScenario.reportedProblems),
      candidateTask: codeReviewScenario.candidateTask,
      answerFieldsJson: JSON.stringify(codeReviewScenario.answerFields),
      measuredSkillAreasJson: JSON.stringify(codeReviewScenario.measuredSkills),
      testedSkillsJson: JSON.stringify(codeReviewScenario.testedSkills),
      supportingSkillsJson: "[]",
      expectedStrongSignalsJson: JSON.stringify(
        codeReviewScenario.expectedStrongSignals
      ),
      weakSignalsJson: JSON.stringify(codeReviewScenario.weakSignals),
      followUpQuestionsJson: JSON.stringify(codeReviewScenario.followUps),
      rubricProfile: codeReviewScenario.rubricProfile,
      companyExplanation: "Synthetic Frontend code-review flight fixture",
      aiMetadataJson: JSON.stringify({
        evaluationApproach: codeReviewEvaluationApproach,
        approvedEvaluationPlanHash: null,
      }),
    },
  });
  const identity = codeReviewStagingIdentity(jobAnalysisId, suggestion);
  return {
    jobAnalysisId,
    suggestion,
    identity,
    flightIdentity: buildScenarioPackageGenerationFlightIdentity(identity),
  };
}

async function createMaviP21Fixture(client: PrismaClient, label: string) {
  const captured = buildMaviLimanQaP21Fixture();
  const { input, corrected } = captured;
  const selectedScenarioSnapshot = input.selectedScenarioSnapshot as {
    evaluationTaskClass?: unknown;
    taskClass?: unknown;
  };
  const jobAnalysisId = `${runId}_${label}_job`;
  await createJobAnalysis(client, jobAnalysisId);
  await client.jobAnalysis.update({
    where: { id: jobAnalysisId },
    data: {
      jobTitle: input.jobTitle,
      roleFamily: input.roleFamily,
      seniority: input.seniority ?? "Mid",
      jobPostText:
        "MaviLiman QA automation role for synthetic API, log, Playwright and observed run evidence.",
      firstMonthResponsibilities:
        "Investigate responsive operation-state failures using typed evidence.",
      successDefinition:
        "Separate contract schema from observed values and support every conclusion with candidate-visible evidence.",
      techStack: JSON.stringify(input.testedSkills),
      mustHaveSkills: JSON.stringify(input.testedSkills),
      niceToHaveSkills: JSON.stringify(input.supportingSkills),
      criticalSkillAreas: JSON.stringify(input.measuredSkillAreas),
      candidateTimeLimit: `${input.assessmentDurationMinutes} minutes`,
      scenarioPreference: "QA investigation",
      analysisOutputJson: JSON.stringify({
        recommendedScenarioType: input.scenarioType,
      }),
      scenarioBriefJson: maviP21ScenarioBriefJson,
    },
  });
  const createdSuggestion = await createSuggestion({
    client,
    id: `${runId}_${label}_suggestion`,
    jobAnalysisId,
    variant: "DIFFERENTIATING",
  });
  const suggestion = await client.scenarioSuggestion.update({
    where: { id: createdSuggestion.id },
    data: {
      title: input.selectedScenarioTitle,
      scenarioType: input.scenarioType,
      difficulty: "Medium",
      estimatedDurationMinutes: input.assessmentDurationMinutes ?? 45,
      companyContext: input.companyContext,
      problemContext: input.problemContext,
      reportedProblemJson: JSON.stringify(input.reportedProblems),
      candidateTask: input.candidateTask,
      answerFieldsJson: JSON.stringify(
        corrected.questions.map((question) => question.id)
      ),
      measuredSkillAreasJson: JSON.stringify(input.measuredSkillAreas),
      testedSkillsJson: JSON.stringify(input.testedSkills),
      supportingSkillsJson: JSON.stringify(input.supportingSkills),
      expectedStrongSignalsJson: JSON.stringify(
        corrected.hiddenEvaluator.strongSignals
      ),
      weakSignalsJson: JSON.stringify(corrected.hiddenEvaluator.weakSignals),
      followUpQuestionsJson: JSON.stringify(
        corrected.ownershipPrompts.map((prompt) => prompt.prompt)
      ),
      rubricProfile: "maviliman-qa-evidence-semantics-mid-v1",
      companyExplanation: "Captured MaviLiman P2.1 QA flight fixture",
      aiMetadataJson: JSON.stringify({
        evaluationApproach: input.evaluationApproach,
        evaluationTaskClass:
          selectedScenarioSnapshot.evaluationTaskClass ?? null,
        taskClass: selectedScenarioSnapshot.taskClass ?? null,
        approvedEvaluationPlanHash: null,
      }),
    },
  });
  return {
    jobAnalysisId,
    suggestion,
    captured,
  };
}

function quietHeartbeatDelay() {
  return new Promise<void>(() => undefined);
}

const quietSuccessTelemetry = async () => undefined;
const quietFlightTelemetry = async () => null;

function findBoundFlight(client: PrismaClient, jobAnalysisId: string) {
  return client.scenarioPackageGenerationFlight.findFirstOrThrow({
    where: {
      jobAnalysisId,
      generationContractSnapshotHash: { not: null },
    },
  });
}

function findBoundStaging(client: PrismaClient, jobAnalysisId: string) {
  return client.scenarioPackageStaging.findFirstOrThrow({
    where: {
      jobAnalysisId,
      generationContractSnapshotHash: { not: null },
    },
  });
}

function countBoundStaging(client: PrismaClient, jobAnalysisId: string) {
  return client.scenarioPackageStaging.count({
    where: {
      jobAnalysisId,
      generationContractSnapshotHash: { not: null },
    },
  });
}

function quoteSqlLiteral(value: string) {
  return value.replace(/'/g, "''");
}

function triggerName(label: string) {
  return `${runId}_${label}`.replace(/[^A-Za-z0-9_]/g, "_");
}

async function installAbortTrigger(
  client: PrismaClient,
  name: string,
  sql: string,
  message: string
) {
  await client.$executeRawUnsafe(`
    CREATE TRIGGER "${name}"
    ${sql}
    BEGIN
      SELECT RAISE(ABORT, '${quoteSqlLiteral(message)}');
    END
  `);
}

async function dropTrigger(client: PrismaClient, name: string) {
  await client.$executeRawUnsafe(`DROP TRIGGER IF EXISTS "${name}"`);
}

async function completeFlightForClaimTest({
  client,
  flightId,
  stagingId,
  prepared,
}: {
  client: PrismaClient;
  flightId: string;
  stagingId: string;
  prepared: ReturnType<typeof packageFixture>["prepared"];
}) {
  return client.$transaction(async (tx) => {
    const fields = prepared.packageFields;
    assert.ok(prepared.generationContract);
    const scenarioPackage = await tx.scenarioPackage.create({
      data: {
        jobAnalysisId: fields.jobAnalysisId,
        sourceScenarioSuggestionId: fields.sourceScenarioSuggestionId,
        generationLineageMode: "SNAPSHOT_BOUND",
        generationContractVersion:
          prepared.generationContract.snapshot.contractIdentity.version,
        generationContractSemanticHash:
          prepared.generationContract.snapshot.contractIdentity.semanticHash,
        generationContractSnapshotHash:
          prepared.generationContract.snapshot.contractIdentity.snapshotHash,
        generationExecutionIdentityHash:
          prepared.generationContract.executionIdentity.hash,
        workPackAttemptId: prepared.generationContract.workPackAttemptId,
        status: "READY",
        title: fields.title,
        variant: fields.variant,
        scenarioMode: fields.scenarioMode,
        scenarioType: fields.scenarioType,
        difficulty: fields.difficulty,
        estimatedDurationMinutes: fields.estimatedDurationMinutes,
        companyContext: fields.companyContext,
        problemContext: fields.problemContext,
        reportedProblemJson: fields.reportedProblemJson,
        candidateTask: fields.candidateTask,
        answerFieldsJson: fields.answerFieldsJson,
        measuredSkillAreasJson: fields.measuredSkillAreasJson,
        testedSkillsJson: fields.testedSkillsJson,
        supportingSkillsJson: fields.supportingSkillsJson,
        expectedStrongSignalsJson: fields.expectedStrongSignalsJson,
        weakSignalsJson: fields.weakSignalsJson,
        followUpQuestionsJson: fields.followUpQuestionsJson,
        rubricProfile: fields.rubricProfile,
        companyExplanation: fields.companyExplanation,
        seniorReviewCaseJson: fields.seniorReviewCaseJson,
        candidatePreviewJson: JSON.stringify(fields.candidatePreview),
        companyEvidenceJson: JSON.stringify(fields.companyEvidence),
        scenarioDataPackJson: JSON.stringify(prepared.publicPack),
        scenarioDataPackHash: prepared.publicPack.packHash,
        scenarioDataPackSource: prepared.generationMetadata.source,
      },
    });
    await tx.scenarioPackageStaging.update({
      where: { id: stagingId },
      data: {
        status: "COMMITTED",
        committedScenarioPackageId: scenarioPackage.id,
        committedAt: new Date(),
      },
    });
    await tx.scenarioPackageGenerationFlight.update({
      where: { id: flightId },
      data: {
        status: "COMPLETED",
        scenarioPackageId: scenarioPackage.id,
        completedAt: new Date(),
      },
    });
    return scenarioPackage;
  });
}

function testIdentityFingerprint() {
  const base = {
    jobAnalysisId: "job-a",
    selectedScenarioId: "scenario-a",
    selectedScenarioGenerationKey: "generation-a",
    selectedScenarioInputHash: "input-hash-0000000000000000",
    approvedJobContextHash: "job-hash-a",
    approvedEvaluationPlanHash: "plan-hash-a",
    promptVersion: "prompt-a",
    schemaVersion: "schema-a",
    compilerVersion: "compiler-a",
    plannerVersion: ARTIFACT_PLANNER_VERSION,
    candidateArtifactPolicyVersion: "candidate-policy-a",
    candidateArtifactEvidenceContractVersion: "candidate-contract-a",
  };
  const staging = buildScenarioPackageStagingIdentity(base);
  const first = buildScenarioPackageGenerationFlightIdentity(staging);
  const same = buildScenarioPackageGenerationFlightIdentity(
    buildScenarioPackageStagingIdentity({ ...base })
  );
  assert.equal(first.flightKey, same.flightKey);
  assert.equal(first.stagingKey, staging.stagingKey);
  assert.equal(
    first.inputFingerprint,
    staging.stagingKey.slice("scenario-package-staging:".length)
  );
  assert.equal(
    first.flightKey,
    `${SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION}:${first.inputFingerprint}`
  );

  const mutations = [
    { jobAnalysisId: "job-b" },
    { selectedScenarioId: "scenario-b" },
    { selectedScenarioGenerationKey: "generation-b" },
    { selectedScenarioInputHash: "input-hash-1111111111111111" },
    { approvedJobContextHash: "job-hash-b" },
    { approvedEvaluationPlanHash: "plan-hash-b" },
    { promptVersion: "prompt-b" },
    { schemaVersion: "schema-b" },
    { compilerVersion: "compiler-b" },
    { plannerVersion: "planner-b" },
    { candidateArtifactPolicyVersion: "candidate-policy-b" },
    { candidateArtifactEvidenceContractVersion: "candidate-contract-b" },
    {
      logicalEvidenceIdentifierContractVersion:
        "logical-evidence-identifier-contract-v2",
    },
    { workPackRepairPatchVersion: "work-pack-repair-patch-v2" },
    { evaluatorVersion: "scenario-work-pack-evaluation-v2" },
    { trustedSourceLedgerIdentity: "trusted-ledger-b" },
    { stagingPayloadVersion: "prepared-output-v2" },
  ];
  for (const mutation of mutations) {
    const changedStaging = buildScenarioPackageStagingIdentity({
      ...base,
      ...mutation,
    });
    const changed = buildScenarioPackageGenerationFlightIdentity(changedStaging);
    assert.notEqual(changed.flightKey, first.flightKey);
    assert.notEqual(changed.stagingKey, first.stagingKey);
  }
  const currentCompilerStaging = buildScenarioPackageStagingIdentity({
    ...base,
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    compilerVersion: AI_ARTIFACT_GENERATOR_VERSION,
  });
  const currentCompiler = buildScenarioPackageGenerationFlightIdentity(
    currentCompilerStaging
  );
  const legacyV7Compiler = buildScenarioPackageGenerationFlightIdentity(
    buildScenarioPackageStagingIdentity({
      ...base,
      promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
      schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
      compilerVersion: "ai-artifact-generator-v7",
    })
  );
  const legacyPlanner = buildScenarioPackageGenerationFlightIdentity(
    buildScenarioPackageStagingIdentity({
      ...base,
      promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
      schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
      compilerVersion: AI_ARTIFACT_GENERATOR_VERSION,
      plannerVersion: "artifact-planner-v3",
    })
  );
  assert.equal(currentCompilerStaging.compilerVersion, "ai-artifact-generator-v12");
  assert.equal(currentCompilerStaging.plannerVersion, "artifact-planner-v5");
  const currentContracts = resolveScenarioWorkPackContractVersions();
  assert.equal(
    currentCompilerStaging.logicalEvidenceIdentifierContractVersion,
    currentContracts.logicalEvidenceIdentifierContractVersion
  );
  assert.equal(
    currentCompilerStaging.workPackRepairPatchVersion,
    currentContracts.workPackRepairPatchVersion
  );
  assert.notEqual(currentCompiler.stagingKey, legacyV7Compiler.stagingKey);
  assert.notEqual(currentCompiler.flightKey, legacyV7Compiler.flightKey);
  assert.notEqual(currentCompiler.stagingKey, legacyPlanner.stagingKey);
  assert.notEqual(currentCompiler.flightKey, legacyPlanner.flightKey);
  assert.notEqual(
    buildScenarioPackageGenerationFlightIdentity(staging, "flight-v2").flightKey,
    first.flightKey
  );
}

async function testClaimStateMachine(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "claim_states");
  const clock = new MutableClock(Date.UTC(2020, 0, 1));
  const first = await claimScenarioPackageGenerationFlight({
    client: clientA,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(first.role, "leader");
  if (first.role !== "leader") return;
  assert.equal(first.flight.attemptNumber, 1);
  assert.equal(first.leaseTakeover, false);

  clock.advance(50);
  const liveFollowerContext = buildFlightGenerationContractContext(
    fixture.jobAnalysisId,
    fixture.suggestion,
    `${runId}-claim-live-follower-attempt`
  );
  const live = await claimScenarioPackageGenerationFlight({
    client: clientB,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: liveFollowerContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(live.role, "follower");
  assert.equal(
    live.flight.workPackAttemptId,
    fixture.generationContractContext.workPackAttemptId
  );

  clock.advance(51);
  const takeoverContext = buildFlightGenerationContractContext(
    fixture.jobAnalysisId,
    fixture.suggestion,
    `${runId}-claim-takeover-attempt`
  );
  const takeover = await claimScenarioPackageGenerationFlight({
    client: clientB,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: takeoverContext,
    explicitRequest: false,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(takeover.role, "leader");
  if (takeover.role !== "leader") return;
  assert.equal(takeover.leaseTakeover, true);
  assert.equal(takeover.flight.attemptNumber, 2);
  assert.notEqual(takeover.ownerToken, first.ownerToken);
  assert.equal(
    takeover.flight.workPackAttemptId,
    takeoverContext.workPackAttemptId
  );
  assert.notEqual(
    takeover.flight.workPackAttemptId,
    fixture.generationContractContext.workPackAttemptId
  );

  clock.advance(5);
  const failed = await failScenarioPackageGenerationFlight({
    client: clientB,
    flightId: takeover.flight.id,
    ownerToken: takeover.ownerToken,
    code: "SYNTHETIC_FAILURE",
    phase: "generation",
    safeMessage: "controlled\nmessage\twithout raw output",
    clock,
  });
  assert.equal(failed.count, 1);
  const failedRow = await clientA.scenarioPackageGenerationFlight.findUniqueOrThrow({
    where: { id: takeover.flight.id },
  });
  assert.equal(failedRow.status, "FAILED");
  assert.equal(failedRow.ownerToken, null);
  assert.equal(failedRow.leaseExpiresAt, null);
  assert.equal(failedRow.lastErrorMessage, "controlled message without raw output");

  const passiveFailed = await claimScenarioPackageGenerationFlight({
    client: clientA,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: false,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(passiveFailed.role, "follower");

  const reclaimContext = buildFlightGenerationContractContext(
    fixture.jobAnalysisId,
    fixture.suggestion,
    `${runId}-claim-reclaim-attempt`
  );
  const reclaimed = await claimScenarioPackageGenerationFlight({
    client: clientA,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: reclaimContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(reclaimed.role, "leader");
  if (reclaimed.role !== "leader") return;
  assert.equal(reclaimed.flight.attemptNumber, 3);
  assert.equal(reclaimed.leaseTakeover, false);
  assert.equal(
    reclaimed.flight.workPackAttemptId,
    reclaimContext.workPackAttemptId
  );
  assert.notEqual(
    reclaimed.flight.workPackAttemptId,
    takeoverContext.workPackAttemptId
  );
  const reclaimFixture = packageFixture({
    jobAnalysisId: fixture.jobAnalysisId,
    suggestion: fixture.suggestion,
    generationContractContext: reclaimContext,
  });

  const handoff = await handoffScenarioPackageGenerationFlightToStaging({
    client: clientA,
    flightId: reclaimed.flight.id,
    flightKey: reclaimed.flight.flightKey,
    ownerToken: reclaimed.ownerToken,
    identity: reclaimFixture.identity,
    prepared: reclaimFixture.prepared,
    clock,
  });
  assert.equal(handoff.flight.status, "STAGED");
  assert.equal(handoff.flight.ownerToken, null);
  assert.equal(handoff.flight.leaseExpiresAt, null);

  const staged = await claimScenarioPackageGenerationFlight({
    client: clientB,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(staged.role, "staged");
  if (staged.role === "staged") {
    assert.equal(staged.stagingId, handoff.staging.id);
  }

  const scenarioPackage = await completeFlightForClaimTest({
    client: clientA,
    flightId: handoff.flight.id,
    stagingId: handoff.staging.id,
    prepared: reclaimFixture.prepared,
  });
  const completed = await claimScenarioPackageGenerationFlight({
    client: clientB,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(completed.role, "completed");
  if (completed.role === "completed") {
    assert.equal(completed.scenarioPackageId, scenarioPackage.id);
  }
}

async function testConcurrentExpiredLeaseTakeoverAndStaleOwnerHandoff(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "concurrent_takeover");
  const clock = new MutableClock(Date.UTC(2020, 6, 1));
  const staleOwner = await claimScenarioPackageGenerationFlight({
    client: clientA,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 50,
  });
  assert.equal(staleOwner.role, "leader");
  if (staleOwner.role !== "leader") return;
  clock.advance(51);
  const takeoverContexts = [
    buildFlightGenerationContractContext(
      fixture.jobAnalysisId,
      fixture.suggestion,
      `${runId}-concurrent-takeover-a`
    ),
    buildFlightGenerationContractContext(
      fixture.jobAnalysisId,
      fixture.suggestion,
      `${runId}-concurrent-takeover-b`
    ),
  ] as const;

  const firstReady = deferred();
  const secondReady = deferred();
  const releaseClaims = deferred();
  const gatedTakeoverClaim = async (
    client: PrismaClient,
    markReady: () => void,
    generationContractContext: WorkPackGenerationContractContext
  ) => {
    markReady();
    await releaseClaims.promise;
    return claimScenarioPackageGenerationFlight({
      client,
      identity: fixture.flightIdentity,
      jobAnalysisId: fixture.jobAnalysisId,
      scenarioSuggestionId: fixture.suggestion.id,
      generationContractContext,
      explicitRequest: false,
      clock,
      leaseDurationMs: 100,
    });
  };
  const firstClaimPromise = gatedTakeoverClaim(
    clientA,
    () => firstReady.resolve(),
    takeoverContexts[0]
  );
  const secondClaimPromise = gatedTakeoverClaim(
    clientB,
    () => secondReady.resolve(),
    takeoverContexts[1]
  );
  await Promise.all([firstReady.promise, secondReady.promise]);
  releaseClaims.resolve();
  const claims = await Promise.all([firstClaimPromise, secondClaimPromise]);

  assert.equal(
    claims.filter((claim) => claim.role === "leader").length,
    1,
    "exactly one expired-lease claimant must win the conditional takeover"
  );
  assert.equal(
    claims.filter((claim) => claim.role === "follower").length,
    1,
    "the losing expired-lease claimant must reconcile as a follower"
  );
  const takeoverIndex = claims.findIndex((claim) => claim.role === "leader");
  const takeover = claims[takeoverIndex];
  assert.ok(takeover && takeover.role === "leader");
  const takeoverClient = takeoverIndex === 0 ? clientA : clientB;
  assert.equal(takeover.leaseTakeover, true);
  assert.equal(takeover.flight.attemptNumber, 2);
  assert.notEqual(takeover.ownerToken, staleOwner.ownerToken);
  const takeoverContext = takeoverContexts[takeoverIndex]!;
  assert.equal(
    takeover.flight.workPackAttemptId,
    takeoverContext.workPackAttemptId
  );
  assert.notEqual(
    takeover.flight.workPackAttemptId,
    staleOwner.flight.workPackAttemptId
  );

  await assert.rejects(
    () =>
      handoffScenarioPackageGenerationFlightToStaging({
        client: clientA,
        flightId: staleOwner.flight.id,
        flightKey: staleOwner.flight.flightKey,
        ownerToken: staleOwner.ownerToken,
        identity: fixture.identity,
        prepared: fixture.prepared,
        clock,
      }),
    (error) => error instanceof ScenarioPackageGenerationOwnershipLostError
  );
  assert.equal(
    await clientA.scenarioPackageStaging.count({
      where: { stagingKey: fixture.identity.stagingKey },
    }),
    0,
    "the stale owner must not create canonical staging after takeover"
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0,
    "the stale owner must not create a final package after takeover"
  );

  const takeoverFixture = packageFixture({
    jobAnalysisId: fixture.jobAnalysisId,
    suggestion: fixture.suggestion,
    generationContractContext: takeoverContext,
  });
  const handoff = await handoffScenarioPackageGenerationFlightToStaging({
    client: takeoverClient,
    flightId: takeover.flight.id,
    flightKey: takeover.flight.flightKey,
    ownerToken: takeover.ownerToken,
    identity: takeoverFixture.identity,
    prepared: takeoverFixture.prepared,
    clock,
  });
  assert.equal(handoff.created, true);
  assert.equal(handoff.flight.status, "STAGED");
  assert.equal(handoff.staging.stagingKey, fixture.identity.stagingKey);
  assert.equal(
    handoff.staging.packHash,
    takeoverFixture.prepared.publicPack.packHash
  );
  assert.equal(
    await clientA.scenarioPackageStaging.count({
      where: { stagingKey: fixture.identity.stagingKey },
    }),
    1
  );

  const scenarioPackage = await completeFlightForClaimTest({
    client: takeoverClient,
    flightId: takeover.flight.id,
    stagingId: handoff.staging.id,
    prepared: takeoverFixture.prepared,
  });
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    1
  );
  const completedFlight =
    await clientA.scenarioPackageGenerationFlight.findUniqueOrThrow({
      where: { id: takeover.flight.id },
    });
  assert.equal(completedFlight.status, "COMPLETED");
  assert.equal(completedFlight.scenarioPackageId, scenarioPackage.id);
}

async function testHeartbeatAndDrain(client: PrismaClient) {
  const fixture = await createFixture(client, "heartbeat_db");
  const clock = new MutableClock(Date.UTC(2031, 0, 1));
  const claim = await claimScenarioPackageGenerationFlight({
    client,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(claim.role, "leader");
  if (claim.role !== "leader") return;

  clock.advance(40);
  const heartbeat = await heartbeatScenarioPackageGenerationFlight({
    client,
    flightId: claim.flight.id,
    ownerToken: claim.ownerToken,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(heartbeat.count, 1);
  const refreshed = await client.scenarioPackageGenerationFlight.findUniqueOrThrow({
    where: { id: claim.flight.id },
  });
  assert.equal(refreshed.heartbeatAt.getTime(), clock.now().getTime());
  assert.equal(refreshed.leaseExpiresAt?.getTime(), clock.now().getTime() + 100);

  const wrongOwner = await heartbeatScenarioPackageGenerationFlight({
    client,
    flightId: claim.flight.id,
    ownerToken: "wrong-owner-token",
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(wrongOwner.count, 0);
  clock.advance(101);
  const expired = await heartbeatScenarioPackageGenerationFlight({
    client,
    flightId: claim.flight.id,
    ownerToken: claim.ownerToken,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(expired.count, 0);

  const enteredFirst = deferred();
  const releaseFirst = deferred();
  const enteredSecond = deferred();
  const releaseSecond = deferred();
  const firstHeartbeat = deferred();
  const secondHeartbeat = deferred();
  const errors: unknown[] = [];
  let delayCalls = 0;
  let heartbeatCalls = 0;
  const resilient = startScenarioPackageGenerationFlightHeartbeat({
    intervalMs: 10,
    leaseDurationMs: 100,
    delay: async () => {
      delayCalls += 1;
      if (delayCalls === 1) {
        enteredFirst.resolve();
        await releaseFirst.promise;
      } else if (delayCalls === 2) {
        enteredSecond.resolve();
        await releaseSecond.promise;
      } else {
        await new Promise<void>(() => undefined);
      }
    },
    heartbeat: async () => {
      heartbeatCalls += 1;
      if (heartbeatCalls === 1) {
        firstHeartbeat.resolve();
        throw new Error("controlled heartbeat failure");
      }
      secondHeartbeat.resolve();
      return { count: 1 };
    },
    onError: (error) => errors.push(error),
  });
  await enteredFirst.promise;
  releaseFirst.resolve();
  await firstHeartbeat.promise;
  await enteredSecond.promise;
  releaseSecond.resolve();
  await secondHeartbeat.promise;
  await resilient.stopAndDrain();
  assert.equal(heartbeatCalls, 2);
  assert.equal(errors.length, 1);
  assert.equal(resilient.ownershipLost, false);

  const enteredLost = deferred();
  const releaseLost = deferred();
  const ownershipLost = deferred();
  const lost = startScenarioPackageGenerationFlightHeartbeat({
    intervalMs: 10,
    leaseDurationMs: 100,
    delay: async () => {
      enteredLost.resolve();
      await releaseLost.promise;
    },
    heartbeat: async () => ({ count: 0 }),
    onOwnershipLost: () => ownershipLost.resolve(),
  });
  await enteredLost.promise;
  releaseLost.resolve();
  await ownershipLost.promise;
  assert.equal(lost.ownershipLost, true);
  await lost.stopAndDrain();

  const enteredDrain = deferred();
  let drainedHeartbeatCalls = 0;
  const drained = startScenarioPackageGenerationFlightHeartbeat({
    intervalMs: 10,
    leaseDurationMs: 100,
    delay: async () => {
      enteredDrain.resolve();
      await new Promise<void>(() => undefined);
    },
    heartbeat: async () => {
      drainedHeartbeatCalls += 1;
      return { count: 1 };
    },
  });
  await enteredDrain.promise;
  await drained.stopAndDrain();
  assert.equal(drainedHeartbeatCalls, 0);
}

async function testAtomicHandoff(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "handoff_atomic");
  const clock = new MutableClock(Date.UTC(2032, 0, 1));
  const claim = await claimScenarioPackageGenerationFlight({
    client: clientA,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(claim.role, "leader");
  if (claim.role !== "leader") return;

  const rollbackTrigger = triggerName("handoff_rollback");
  await installAbortTrigger(
    clientA,
    rollbackTrigger,
    `BEFORE UPDATE OF "status" ON "ScenarioPackageGenerationFlight"
     WHEN OLD."id" = '${quoteSqlLiteral(claim.flight.id)}'
       AND NEW."status" = 'STAGED'`,
    "controlled handoff transition failure"
  );
  try {
    await assert.rejects(() =>
      handoffScenarioPackageGenerationFlightToStaging({
        client: clientA,
        flightId: claim.flight.id,
        flightKey: claim.flight.flightKey,
        ownerToken: claim.ownerToken,
        identity: fixture.identity,
        prepared: fixture.prepared,
        clock,
      })
    );
  } finally {
    await dropTrigger(clientA, rollbackTrigger);
  }
  assert.equal(
    await clientA.scenarioPackageStaging.count({
      where: { stagingKey: fixture.identity.stagingKey },
    }),
    0
  );
  assert.equal(
    (
      await clientA.scenarioPackageGenerationFlight.findUniqueOrThrow({
        where: { id: claim.flight.id },
      })
    ).status,
    "RUNNING"
  );

  clock.advance(101);
  await assert.rejects(
    () =>
      handoffScenarioPackageGenerationFlightToStaging({
        client: clientA,
        flightId: claim.flight.id,
        flightKey: claim.flight.flightKey,
        ownerToken: claim.ownerToken,
        identity: fixture.identity,
        prepared: fixture.prepared,
        clock,
      }),
    (error) => error instanceof ScenarioPackageGenerationOwnershipLostError
  );
  assert.equal(
    await clientA.scenarioPackageStaging.count({
      where: { stagingKey: fixture.identity.stagingKey },
    }),
    0,
    "stale output must roll back instead of becoming canonical staging"
  );

  const takeover = await claimScenarioPackageGenerationFlight({
    client: clientB,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: false,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(takeover.role, "leader");
  if (takeover.role !== "leader") return;

  const alternate = packageFixture({
    jobAnalysisId: fixture.jobAnalysisId,
    suggestion: fixture.suggestion,
    outputOverrides: { packageTitle: "Canonical concurrent winner" },
    generationContractContext: fixture.generationContractContext,
  });
  assert.notEqual(
    alternate.prepared.publicPack.packHash,
    fixture.prepared.publicPack.packHash
  );
  const canonical = await createCanonicalScenarioPackageStaging({
    identity: alternate.identity,
    prepared: alternate.prepared,
    client: clientA,
  });
  assert.equal(canonical.created, true);
  const handedOff = await handoffScenarioPackageGenerationFlightToStaging({
    client: clientB,
    flightId: takeover.flight.id,
    flightKey: takeover.flight.flightKey,
    ownerToken: takeover.ownerToken,
    identity: fixture.identity,
    prepared: fixture.prepared,
    clock,
  });
  assert.equal(handedOff.created, false);
  assert.equal(handedOff.staging.id, canonical.row.id);
  assert.equal(
    handedOff.staging.packHash,
    alternate.prepared.publicPack.packHash,
    "a unique staging winner must never be overwritten"
  );
  assert.equal(
    handedOff.staging.preparedPackageJson,
    JSON.stringify(alternate.prepared)
  );

  const corrupt = await createFixture(clientA, "handoff_conflict");
  const corruptClaim = await claimScenarioPackageGenerationFlight({
    client: clientA,
    identity: corrupt.flightIdentity,
    jobAnalysisId: corrupt.jobAnalysisId,
    scenarioSuggestionId: corrupt.suggestion.id,
    generationContractContext: corrupt.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 100,
  });
  assert.equal(corruptClaim.role, "leader");
  if (corruptClaim.role !== "leader") return;
  const corruptCanonical = await createCanonicalScenarioPackageStaging({
    identity: corrupt.identity,
    prepared: corrupt.prepared,
    client: clientA,
  });
  await assert.rejects(
    () =>
      clientA.scenarioPackageStaging.update({
        where: { id: corruptCanonical.row.id },
        data: { packHash: "corrupt-pack-hash-0000000000000000" },
      }),
    /GENERATION_CONTRACT_STAGING_PAYLOAD_IMMUTABLE|Foreign key constraint failed/
  );
  const immutableCanonical =
    await handoffScenarioPackageGenerationFlightToStaging({
      client: clientA,
      flightId: corruptClaim.flight.id,
      flightKey: corruptClaim.flight.flightKey,
      ownerToken: corruptClaim.ownerToken,
      identity: corrupt.identity,
      prepared: corrupt.prepared,
      clock,
    });
  assert.equal(immutableCanonical.created, false);
  assert.equal(
    (
      await clientA.scenarioPackageGenerationFlight.findUniqueOrThrow({
        where: { id: corruptClaim.flight.id },
      })
    ).status,
    "STAGED"
  );
}

async function testFollowerWait(client: PrismaClient) {
  const fixture = await createFixture(client, "follower_timeout");
  const clock = new MutableClock(Date.UTC(2033, 0, 1));
  const claim = await claimScenarioPackageGenerationFlight({
    client,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 1_000,
  });
  assert.equal(claim.role, "leader");
  if (claim.role !== "leader") return;
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 30,
    pollIntervalMs: 10,
  };
  let polls = 0;
  await assert.rejects(
    () =>
      waitForScenarioPackageGenerationFlight({
        client,
        identity: fixture.flightIdentity,
        jobAnalysisId: fixture.jobAnalysisId,
        scenarioSuggestionId: fixture.suggestion.id,
        generationContractContext: fixture.generationContractContext,
        findMatchingScenarioPackageId: async () => {
          polls += 1;
          return null;
        },
        findMatchingReusableStagingId: async () => null,
        clock,
        timing,
        allowTakeover: false,
        delay: async (durationMs) => clock.advance(durationMs),
      }),
    (error) => {
      assert.ok(error instanceof ScenarioPackageGenerationInProgressError);
      assert.equal(error.code, "SCENARIO_PACKAGE_GENERATION_IN_PROGRESS");
      assert.equal(error.phase, "generation");
      assert.equal(error.retryMode, "wait_for_existing_generation");
      assert.equal(error.retryable, true);
      assert.equal(error.waitDurationMs, 30);
      return true;
    }
  );
  assert.equal(polls, 4);

  const abortFixture = await createFixture(client, "follower_abort");
  const abortClock = new MutableClock(Date.UTC(2033, 0, 2));
  await claimScenarioPackageGenerationFlight({
    client,
    identity: abortFixture.flightIdentity,
    jobAnalysisId: abortFixture.jobAnalysisId,
    scenarioSuggestionId: abortFixture.suggestion.id,
    generationContractContext: abortFixture.generationContractContext,
    explicitRequest: true,
    clock: abortClock,
    leaseDurationMs: 1_000,
  });
  const controller = new AbortController();
  await assert.rejects(
    () =>
      waitForScenarioPackageGenerationFlight({
        client,
        identity: abortFixture.flightIdentity,
        jobAnalysisId: abortFixture.jobAnalysisId,
        scenarioSuggestionId: abortFixture.suggestion.id,
        generationContractContext: abortFixture.generationContractContext,
        findMatchingScenarioPackageId: async () => null,
        findMatchingReusableStagingId: async () => null,
        signal: controller.signal,
        clock: abortClock,
        timing,
        allowTakeover: false,
        delay: async () => {
          controller.abort();
          const error = new Error("The operation was aborted");
          error.name = "AbortError";
          throw error;
        },
      }),
    (error) => error instanceof ScenarioPackageGenerationWaitAbortedError
  );

  const failedFixture = await createFixture(client, "follower_failed");
  const failedClock = new MutableClock(Date.UTC(2033, 0, 3));
  const failedClaim = await claimScenarioPackageGenerationFlight({
    client,
    identity: failedFixture.flightIdentity,
    jobAnalysisId: failedFixture.jobAnalysisId,
    scenarioSuggestionId: failedFixture.suggestion.id,
    generationContractContext: failedFixture.generationContractContext,
    explicitRequest: true,
    clock: failedClock,
    leaseDurationMs: 1_000,
  });
  assert.equal(failedClaim.role, "leader");
  if (failedClaim.role !== "leader") return;
  failedClock.advance(1);
  await failScenarioPackageGenerationFlight({
    client,
    flightId: failedClaim.flight.id,
    ownerToken: failedClaim.ownerToken,
    code: "CONTROLLED_GENERATION_FAILURE",
    phase: "validation",
    safeMessage: "controlled failure",
    clock: failedClock,
  });
  const failedWait = await waitForScenarioPackageGenerationFlight({
    client,
    identity: failedFixture.flightIdentity,
    jobAnalysisId: failedFixture.jobAnalysisId,
    scenarioSuggestionId: failedFixture.suggestion.id,
    generationContractContext: failedFixture.generationContractContext,
    findMatchingScenarioPackageId: async () => null,
    findMatchingReusableStagingId: async () => null,
    clock: failedClock,
    timing,
    delay: async () => assert.fail("FAILED flight must not poll or regenerate"),
  });
  assert.deepEqual(failedWait, {
    kind: "failed",
    attemptNumber: 1,
    workPackAttemptId:
      failedFixture.generationContractContext.workPackAttemptId,
    code: "CONTROLLED_GENERATION_FAILURE",
    phase: "validation",
    safeMessage: "controlled failure",
  });
}

async function testFinalTransactionRollback(client: PrismaClient) {
  const fixture = await createFixture(client, "final_rollback");
  const clock = new MutableClock(Date.UTC(2034, 0, 1));
  const finalTrigger = triggerName("flight_complete_rollback");
  await installAbortTrigger(
    client,
    finalTrigger,
    `BEFORE UPDATE OF "status" ON "ScenarioPackageGenerationFlight"
     WHEN OLD."jobAnalysisId" = '${quoteSqlLiteral(fixture.jobAnalysisId)}'
       AND NEW."status" = 'COMPLETED'`,
    "controlled generation flight completion failure"
  );
  const service = createScenarioPackagePreparationService(client);
  let generatorCalls = 0;
  try {
    await assert.rejects(
      () =>
        service.prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
          dataPackBuilder: async () => {
            generatorCalls += 1;
            return fixture.dataPack;
          },
          generationFlightClock: clock,
          successTelemetryRecorder: quietSuccessTelemetry,
          flightTelemetryRecorder: quietFlightTelemetry,
        }),
      (error) => {
        if (!isScenarioPackageTransactionError(error)) return false;
        assert.equal(
          error.transactionStage,
          "scenario_package_generation_flight_complete"
        );
        assert.equal(error.preparedOutputDurable, true);
        return true;
      }
    );
  } finally {
    await dropTrigger(client, finalTrigger);
  }
  assert.equal(generatorCalls, 1);
  assert.equal(
    await client.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
  const rolledBackStaging =
    await client.scenarioPackageStaging.findFirstOrThrow({
    where: {
      jobAnalysisId: fixture.jobAnalysisId,
      generationContractSnapshotHash: { not: null },
    },
  });
  assert.equal(rolledBackStaging.status, "VALIDATED");
  assert.equal(rolledBackStaging.committedScenarioPackageId, null);
  const rolledBackFlight =
    await client.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    });
  assert.equal(rolledBackFlight.status, "STAGED");
  assert.equal(rolledBackFlight.scenarioPackageId, null);

  const completed = await service.prepareReadyScenarioPackageForSuggestion(
    fixture.suggestion.id,
    {
      dataPackBuilder: async () => {
        generatorCalls += 1;
        return fixture.dataPack;
      },
      generationFlightClock: clock,
      successTelemetryRecorder: quietSuccessTelemetry,
      flightTelemetryRecorder: quietFlightTelemetry,
    }
  );
  assert.equal(generatorCalls, 1);
  const completedFlight =
    await client.scenarioPackageGenerationFlight.findUniqueOrThrow({
      where: { id: rolledBackFlight.id },
    });
  assert.equal(completedFlight.status, "COMPLETED");
  assert.equal(completedFlight.scenarioPackageId, completed.id);
}

async function testCrossClientSingleFlight(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "cross_client_same_key");
  const clock = new MutableClock(Date.UTC(2035, 0, 1));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const generatorEntered = deferred();
  const generatorRelease = deferred();
  const followerEntered = deferred();
  const followerRelease = deferred();
  let generatorCalls = 0;
  const telemetry: Array<Record<string, unknown>> = [];
  const successTelemetry: Array<Record<string, unknown>> = [];
  let injectedTelemetryFailure = false;
  const captureFlightTelemetry = async (event: Record<string, unknown>) => {
    telemetry.push(event);
    if (
      !injectedTelemetryFailure &&
      event.stage === "scenario_package_generation_flight_claimed"
    ) {
      injectedTelemetryFailure = true;
      throw new Error("controlled flight telemetry failure");
    }
    return null;
  };
  const captureSuccessTelemetry = async (event: Record<string, unknown>) => {
    successTelemetry.push(event);
  };
  const serviceA = createScenarioPackagePreparationService(clientA);
  const serviceB = createScenarioPackagePreparationService(clientB);
  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: captureSuccessTelemetry,
    flightTelemetryRecorder: captureFlightTelemetry,
  };

  const leaderPromise = serviceA.prepareReadyScenarioPackageForSuggestion(
    fixture.suggestion.id,
    {
      ...sharedOptions,
      dataPackBuilder: async () => {
        generatorCalls += 1;
        generatorEntered.resolve();
        await generatorRelease.promise;
        return fixture.dataPack;
      },
    }
  );
  await generatorEntered.promise;

  const followerPromise = serviceB.prepareReadyScenarioPackageForSuggestion(
    fixture.suggestion.id,
    {
      ...sharedOptions,
      dataPackBuilder: async () => {
        generatorCalls += 1;
        throw new Error("follower must never generate");
      },
      followerDelay: async () => {
        followerEntered.resolve();
        await followerRelease.promise;
      },
    }
  );
  await followerEntered.promise;
  generatorRelease.resolve();
  const leader = await leaderPromise;
  followerRelease.resolve();
  const follower = await followerPromise;

  assert.equal(generatorCalls, 1);
  assert.equal(follower.id, leader.id);
  assert.equal(
    await clientA.scenarioPackageStaging.count({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    }),
    1
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    1
  );
  const row = await clientA.scenarioPackage.findUniqueOrThrow({
    where: { id: leader.id },
  });
  const staging = await clientA.scenarioPackageStaging.findFirstOrThrow({
    where: {
      jobAnalysisId: fixture.jobAnalysisId,
      generationContractSnapshotHash: { not: null },
    },
  });
  assert.equal(row.scenarioDataPackHash, staging.packHash);
  assert.equal(row.scenarioDataPackHash, fixture.prepared.publicPack.packHash);
  const flight =
    await clientA.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    });
  assert.equal(flight.status, "COMPLETED");
  assert.equal(flight.attemptNumber, 1);
  assert.equal(flight.scenarioPackageId, leader.id);
  const stages = telemetry.map((event) => event.stage);
  assert.ok(stages.includes("scenario_package_generation_flight_claimed"));
  assert.ok(stages.includes("scenario_package_generation_flight_joined"));
  assert.ok(stages.includes("scenario_package_generation_flight_staged"));
  assert.ok(stages.includes("scenario_package_generation_flight_completed"));
  assert.equal(injectedTelemetryFailure, true);
  assert.doesNotMatch(
    JSON.stringify(telemetry),
    /ownerToken|preparedPackageJson|evaluatorPack|responseRaw/i
  );
  const followerSuccess = successTelemetry.find(
    (event) => event.singleFlightRole === "follower"
  );
  assert.ok(followerSuccess);
  assert.equal(followerSuccess.joinedExistingFlight, true);
  assert.equal(followerSuccess.generatedOutputSource, "single_flight_join");
  assert.equal(followerSuccess.reusedGeneratedOutput, true);
  assert.equal(followerSuccess.cacheStatus, "not_used");
  assert.doesNotMatch(JSON.stringify(successTelemetry), /ownerToken/i);
}

async function testCrossClientSingleFlightStateCardRepair(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "state_cards_repair_join");
  const clock = new MutableClock(Date.UTC(2035, 3, 1));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const initialRequestEntered = deferred();
  const releaseInitialRequest = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const misrouted = stateCardsAiOutput({ misrouted: true });
  const repaired = stateCardsAiOutput({ misrouted: false });
  const generationEnv = {
    NODE_ENV: "test",
    AI_SCENARIO_PROVIDER: "openai",
    OPENAI_API_KEY: "test-key",
  } satisfies Partial<NodeJS.ProcessEnv>;
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let leaderGenerationCalls = 0;
  let leaderRepairCalls = 0;
  let followerDelayCalls = 0;
  let leaderBoundCount = 0;
  let leaderContext: WorkPackGenerationContractContext | undefined;
  const observedProviderContexts: WorkPackGenerationContractContext[] = [];
  let generatedResult: GeneratedScenarioDataPackResult | undefined;

  const requestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    assert.ok(leaderContext);
    assert.equal(options.generationContractContext, leaderContext);
    observedProviderContexts.push(options.generationContractContext);
    if (!options.repairSourceOutput) {
      leaderGenerationCalls += 1;
      assert.equal(options.repairSourceOutput, undefined);
      initialRequestEntered.resolve();
      await releaseInitialRequest.promise;
      return { ok: true as const, output: misrouted, rawOutput: misrouted };
    }

    leaderRepairCalls += 1;
    assert.equal(leaderGenerationCalls, 1);
    assert.equal(leaderRepairCalls, 1, "repair must be bounded to one call");
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /Artifact A2 has type state_cards/
    );
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /Expected field: content\.stateCards/
    );
    assert.match(repairInstructionsFor(options).join("\n"), /states=6, stateCards=0/);
    assert.deepEqual(
      options.repairSourceOutput,
      canonicalRepairSource(options.input, misrouted)
    );
    const repairOutput = issueOwnedRepairResponse(options, repaired);
    return {
      ok: true as const,
      output: repairOutput,
      rawOutput: repairOutput,
    };
  };

  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    generationEnv,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };
  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    onGenerationContractBound: (context) => {
      leaderBoundCount += 1;
      leaderContext = context;
    },
    dataPackBuilder: async (_selected, context, input) => {
      leaderBuilderCalls += 1;
      assert.equal(context, leaderContext);
      generatedResult = await generateScenarioDataPack({
        input,
        env: generationEnv,
        cacheEnabled: false,
        requestWorkPack,
        generationContractContext: context,
      });
      return generatedResult;
    },
  });
  await initialRequestEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      throw new Error("joined follower must not generate or repair");
    },
    followerDelay: async () => {
      followerDelayCalls += 1;
      assert.equal(followerDelayCalls, 1);
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseInitialRequest.resolve();
  const leader = await leaderPromise;
  releaseFollowerPoll.resolve();
  const follower = await followerPromise;

  assert.equal(leaderBuilderCalls, 1);
  assert.equal(leaderBoundCount, 1);
  assert.ok(leaderContext);
  assert.equal(observedProviderContexts.length, 2);
  for (const context of observedProviderContexts) {
    assert.equal(context, leaderContext);
  }
  assert.equal(followerBuilderCalls, 0);
  assert.equal(leaderGenerationCalls, 1);
  assert.equal(leaderRepairCalls, 1);
  assert.equal(follower.id, leader.id);
  assert.ok(generatedResult);
  assert.equal(
    generatedResult.generationMetadata.workPackAttemptId,
    leaderContext.workPackAttemptId
  );
  assert.equal(
    generatedResult.generationMetadata.generationContractSnapshotHash,
    leaderContext.snapshot.contractIdentity.snapshotHash
  );
  assert.equal(
    generatedResult.generationMetadata.generationExecutionIdentityHash,
    leaderContext.executionIdentity.hash
  );
  assert.equal(generatedResult.generationMetadata.repairCount, 1);
  assert.equal(canonicalStateCards.length, 6);
  assert.equal(compiledStateCards(generatedResult.publicPack).length, 6);

  const [staging, row, stagingCount, packageCount, flight] = await Promise.all([
    clientA.scenarioPackageStaging.findFirstOrThrow({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    }),
    clientA.scenarioPackage.findUniqueOrThrow({ where: { id: leader.id } }),
    clientA.scenarioPackageStaging.count({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    }),
    clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    clientA.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    }),
  ]);
  const stagedPayload = JSON.parse(staging.preparedPackageJson) as {
    publicPack: unknown;
    generationMetadata: { repairCount?: unknown };
  };
  const finalStoredPack = JSON.parse(row.scenarioDataPackJson ?? "null");
  assert.equal(compiledStateCards(stagedPayload.publicPack).length, 6);
  assert.equal(compiledStateCards(finalStoredPack).length, 6);
  assert.equal(compiledStateCards(leader.scenarioDataPack).length, 6);
  assert.equal(stagedPayload.generationMetadata.repairCount, 1);
  assert.equal(stagingCount, 1);
  assert.equal(packageCount, 1);
  assert.equal(flight.status, "COMPLETED");
  assert.equal(flight.attemptNumber, 1);
  assert.equal(flight.scenarioPackageId, leader.id);
  assert.equal(staging.caseHash, generatedResult.publicPack.caseHash);
  assert.equal(staging.packHash, generatedResult.publicPack.packHash);
  assert.equal(row.scenarioDataPackHash, generatedResult.publicPack.packHash);
  assert.equal(
    (finalStoredPack as { caseHash?: unknown }).caseHash,
    generatedResult.publicPack.caseHash
  );
  assert.equal(
    (leader.scenarioDataPack as { packHash?: unknown } | undefined)?.packHash,
    generatedResult.publicPack.packHash
  );
}

async function testCrossClientSingleFlightCodeReviewMaterialRepair(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createCodeReviewFixture(
    clientA,
    "code_review_material_repair_join"
  );
  const clock = new MutableClock(Date.UTC(2035, 5, 1));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const initialRequestEntered = deferred();
  const releaseInitialRequest = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const missingSource = withP14CombinedEvaluatorDefects(
    withP14CandidateFieldLeak(
      codeReviewAiOutput({ sourceCode: "return null;" })
    )
  );
  const repairCandidate = codeReviewAiOutput({
    sourceCode: meaningfulCurrentSourceCode,
  });
  const repairedSource: AiWorkPackOutput = {
    ...repairCandidate,
    durationMinutes: 15,
    candidateBrief: {
      ...repairCandidate.candidateBrief,
      task: "Untrusted repair rewrite that must not replace the approved task.",
    },
    questions: repairCandidate.questions.map((question) => ({
      ...question,
      title: `Untrusted rewrite: ${question.title}`,
      prompt: `Untrusted rewrite: ${question.prompt}`,
      requiredParts: ["Untrusted rewritten response requirement."],
      measuredCapabilityIds: ["untrusted_rewritten_capability"],
    })),
    businessRules: repairCandidate.businessRules.map((rule) => ({
      ...rule,
      description: `Untrusted rewrite: ${rule.description}`,
    })),
    expectedFindings: repairCandidate.expectedFindings.map((finding) => ({
      ...finding,
      description: `Untrusted rewrite: ${finding.description}`,
    })),
  };
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let generationCalls = 0;
  let repairCalls = 0;
  let generatedResult: GeneratedScenarioDataPackResult | undefined;

  const requestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    assert.equal(options.input.evaluationApproach?.id, "code_review");
    assert.equal(options.input.materialContract?.approachId, "code_review");
    if (!options.repairSourceOutput) {
      generationCalls += 1;
      assert.equal(options.repairSourceOutput, undefined);
      initialRequestEntered.resolve();
      await releaseInitialRequest.promise;
      return {
        ok: true as const,
        output: missingSource,
        rawOutput: missingSource,
      };
    }

    repairCalls += 1;
    assert.equal(repairCalls, 1, "code-review repair must be bounded to one call");
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL/
    );
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
    );
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /EVALUATOR_EVIDENCE_FIELD_NOT_FOUND/
    );
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /EVALUATOR_RUBRIC_DUPLICATE_SIGNAL/
    );
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /EVALUATOR_RUBRIC_CONTRADICTION/
    );
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /BUSINESS_RULE_SOURCE_REFERENCE_INVALID/
    );
    assert.match(repairInstructionsFor(options).join("\n"), /at least 80 trimmed characters/);
    assert.deepEqual(
      options.repairSourceOutput,
      canonicalRepairSource(options.input, missingSource)
    );
    const repairOutput = issueOwnedRepairResponse(options, repairedSource);
    return {
      ok: true as const,
      output: repairOutput,
      rawOutput: repairOutput,
    };
  };
  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };

  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      leaderBuilderCalls += 1;
      generatedResult = await generateScenarioDataPack({
        input: codeReviewDataPackInput(
          fixture.jobAnalysisId,
          fixture.suggestion
        ),
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack,
      });
      return generatedResult;
    },
  });
  await initialRequestEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      throw new Error("joined code-review follower must not generate or repair");
    },
    followerDelay: async () => {
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseInitialRequest.resolve();
  const leader = await leaderPromise;
  releaseFollowerPoll.resolve();
  const follower = await followerPromise;

  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.equal(generationCalls, 1);
  assert.equal(repairCalls, 1);
  assert.equal(follower.id, leader.id);
  assert.ok(generatedResult);
  assert.equal(generatedResult.generationMetadata.repairCount, 1);
  assert.equal(generatedResult.generationMetadata.repairApplied, true);
  assert.equal(
    generatedResult.generationMetadata.repairType,
    "CONSTRAINED_SHARED_ISSUE_OWNED_PATCH"
  );
  const originalValidationErrors =
    generatedResult.generationMetadata.originalValidationErrors?.join("\n") ??
    "";
  assert.match(
    originalValidationErrors,
    /CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL/
  );
  assert.match(
    originalValidationErrors,
    /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
  );
  assert.match(originalValidationErrors, /EVALUATOR_EVIDENCE_FIELD_NOT_FOUND/);
  assert.match(originalValidationErrors, /EVALUATOR_RUBRIC_CONTRADICTION/);
  assert.match(
    originalValidationErrors,
    /BUSINESS_RULE_SOURCE_REFERENCE_INVALID/
  );
  assert.equal(
    generatedResult.generationMetadata.evaluationApproachId,
    "code_review"
  );
  assert.equal(
    generatedResult.generationMetadata.materialContractVersion,
    "evaluation-approach-material-contract-v1"
  );
  assert.deepEqual(generatedResult.generationMetadata.requiredMaterialTypes, [
    "source_code",
  ]);
  assert.equal(generatedResult.generationMetadata.materialContractSatisfied, true);
  assert.equal(generatedResult.generationMetadata.sourceCodeArtifactCount, 1);
  assert.equal(generatedResult.generationMetadata.actualCoreArtifactCount, 4);
  assert.equal(
    generatedResult.generationMetadata.actualSupportingArtifactCount,
    0
  );
  assert.equal(generatedResult.publicPack.artifacts.length, 4);
  assert.equal(
    generatedResult.publicPack.artifacts.every(
      (artifact) => artifact.evidenceTier === "core"
    ),
    true
  );
  assert.equal(
    generatedResult.caseSpec.artifactPlan.every(
      (entry) => entry.evidenceTier === "core"
    ),
    true
  );
  assert.equal(
    generatedResult.generationMetadata.requiredQuestionReferenceCount,
    1
  );
  assert.equal(generatedResult.publicPack.durationMinutes, missingSource.durationMinutes);
  assert.equal(
    generatedResult.publicPack.candidateBrief.task,
    missingSource.candidateBrief.task
  );
  assert.equal(
    generatedResult.caseSpec.businessContext,
    codeReviewScenario.companyContext
  );
  assert.deepEqual(
    generatedResult.publicPack.answerSections.map((section) => section.title),
    missingSource.questions.slice(0, 5).map((question) => question.title)
  );
  assert.deepEqual(
    generatedResult.evaluatorPack.businessRules?.map(
      (rule) => rule.description
    ),
    missingSource.businessRules.map((rule) => rule.description)
  );
  assert.deepEqual(
    generatedResult.evaluatorPack.expectedFindings,
    missingSource.expectedFindings.map((finding) => ({
      id: finding.id,
      description: finding.description,
      derivationMode: finding.derivationMode,
      requiredEvidenceRefs: finding.requiredEvidenceRefs,
      requiredRuleIds: finding.requiredRuleIds,
      candidateVisible: false,
    }))
  );
  const cleanQ2 = repairCandidate.questions.find(
    (question) => question.id === "q_api_design"
  );
  const repairedQ2 = generatedResult.evaluatorPack.answerSectionRubric.find(
    (rubric) => rubric.answerSectionId === "q_api_design"
  );
  assert.ok(cleanQ2);
  assert.ok(repairedQ2);
  assert.deepEqual(repairedQ2.criteria, cleanQ2.rubricCriteria);
  assert.equal(
    repairedQ2.criteria.some(
      (criterion) =>
        criterion.capabilityId === "untrusted_rewritten_capability"
    ),
    false
  );
  const repairedRule = generatedResult.evaluatorPack.businessRules?.[0];
  assert.ok(repairedRule);
  assert.equal(repairedRule.sourceType, "ai_proposed");
  assert.deepEqual(repairedRule.sourceRefIds, []);
  assert.equal(repairedRule.description, missingSource.businessRules[0].description);
  assert.equal(
    generatedResult.caseSpec.selectedScenarioSnapshot.scenarioType,
    "Özellik geliştirme"
  );
  assert.equal(
    (
      generatedResult.caseSpec.selectedScenarioSnapshot.evaluationApproach as {
        id?: unknown;
      }
    )?.id,
    "code_review"
  );
  compiledSourceCodeArtifact(generatedResult.publicPack);
  assertRequiredSectionReferencesSource(generatedResult.publicPack);
  const candidateWorkPack = buildCandidateScenarioWorkPackDto(
    generatedResult.publicPack
  );
  const candidateSource = candidateWorkPack.artifacts.find(
    (artifact) => artifact.id === "art_current_frontend_source"
  );
  assert.ok(candidateSource, "candidate DTO must retain the current source input");
  assert.equal(
    candidateWorkPack.artifacts.filter((artifact) => artifact.type === "code")
      .length,
    1
  );
  assert.equal(
    candidateWorkPack.artifacts.every(
      (artifact) => artifact.evidenceTier === "core"
    ),
    true
  );
  assert.equal(candidateSource.type, "code");
  assert.equal(candidateSource.candidateVisible, true);
  assert.equal(candidateSource.downloadable, true);
  assert.doesNotMatch(
    JSON.stringify(candidateWorkPack),
    /evaluationApproach|materialContract|evaluationTaskClass/
  );
  assert.doesNotMatch(
    JSON.stringify(candidateWorkPack),
    /"(?:name|columnId|id)":"recommendation"/
  );
  assert.doesNotMatch(JSON.stringify(candidateWorkPack), /Untrusted rewrite/);
  const download = candidateArtifactDownloadDescriptor(candidateSource);
  assert.ok(download, "candidate source artifact must be downloadable");
  assert.equal(download.fileName, "criticalupdatelist.tsx");
  assert.equal(download.content, meaningfulCurrentSourceCode);

  const [staging, row, stagingCount, packageCount, flight] = await Promise.all([
    clientA.scenarioPackageStaging.findFirstOrThrow({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    }),
    clientA.scenarioPackage.findUniqueOrThrow({ where: { id: leader.id } }),
    clientA.scenarioPackageStaging.count({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    }),
    clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    clientA.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
      },
    }),
  ]);
  const stagedPayload = JSON.parse(staging.preparedPackageJson) as {
    identity: {
      evaluationApproachId?: unknown;
      materialContractVersion?: unknown;
    };
    caseSpec: {
      selectedScenarioSnapshot?: {
        evaluationApproach?: { id?: unknown };
        scenarioType?: unknown;
      };
    };
    publicPack: unknown;
    evaluatorPack: {
      answerSectionRubric?: Array<{
        answerSectionId?: unknown;
        criteria?: unknown;
      }>;
      businessRules?: Array<{
        sourceType?: unknown;
        sourceRefIds?: unknown;
        description?: unknown;
      }>;
    };
    generationMetadata: {
      repairCount?: unknown;
      repairApplied?: unknown;
      repairType?: unknown;
      originalValidationErrors?: unknown;
    };
  };
  const finalStoredPack = JSON.parse(row.scenarioDataPackJson ?? "null");
  const finalStoredEvaluation = JSON.parse(
    row.scenarioDataPackEvaluationJson ?? "null"
  ) as {
    answerSectionRubric?: Array<{
      answerSectionId?: unknown;
      criteria?: unknown;
    }>;
    businessRules?: Array<{
      sourceType?: unknown;
      sourceRefIds?: unknown;
      description?: unknown;
    }>;
    generationMetadata?: {
      repairCount?: unknown;
      repairApplied?: unknown;
      repairType?: unknown;
      originalValidationErrors?: unknown;
    };
  };
  compiledSourceCodeArtifact(stagedPayload.publicPack);
  compiledSourceCodeArtifact(finalStoredPack);
  compiledSourceCodeArtifact(leader.scenarioDataPack);
  assertRequiredSectionReferencesSource(stagedPayload.publicPack);
  assertRequiredSectionReferencesSource(finalStoredPack);
  assert.doesNotMatch(
    JSON.stringify(stagedPayload.publicPack),
    /"(?:name|columnId|id)":"recommendation"/
  );
  assert.doesNotMatch(
    JSON.stringify(finalStoredPack),
    /"(?:name|columnId|id)":"recommendation"/
  );
  assert.doesNotMatch(JSON.stringify(finalStoredPack), /Untrusted rewrite/);
  assert.equal(stagedPayload.identity.evaluationApproachId, "code_review");
  assert.equal(
    stagedPayload.identity.materialContractVersion,
    "evaluation-approach-material-contract-v1"
  );
  assert.equal(
    stagedPayload.caseSpec.selectedScenarioSnapshot?.evaluationApproach?.id,
    "code_review"
  );
  assert.equal(
    stagedPayload.caseSpec.selectedScenarioSnapshot?.scenarioType,
    "Özellik geliştirme"
  );
  assert.equal(stagedPayload.generationMetadata.repairCount, 1);
  assert.equal(stagedPayload.generationMetadata.repairApplied, true);
  assert.equal(
    stagedPayload.generationMetadata.repairType,
    "CONSTRAINED_SHARED_ISSUE_OWNED_PATCH"
  );
  assert.equal(finalStoredEvaluation.generationMetadata?.repairCount, 1);
  assert.equal(finalStoredEvaluation.generationMetadata?.repairApplied, true);
  assert.equal(
    finalStoredEvaluation.generationMetadata?.repairType,
    "CONSTRAINED_SHARED_ISSUE_OWNED_PATCH"
  );
  for (const issueCode of [
    "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL",
    "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND",
    "EVALUATOR_RUBRIC_CONTRADICTION",
    "BUSINESS_RULE_SOURCE_REFERENCE_INVALID",
  ]) {
    assert.match(
      JSON.stringify(stagedPayload.generationMetadata.originalValidationErrors),
      new RegExp(issueCode)
    );
    assert.match(
      JSON.stringify(
        finalStoredEvaluation.generationMetadata?.originalValidationErrors
      ),
      new RegExp(issueCode)
    );
  }
  assert.match(
    JSON.stringify(stagedPayload.generationMetadata.originalValidationErrors),
    /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
  );
  assert.match(
    JSON.stringify(
      finalStoredEvaluation.generationMetadata?.originalValidationErrors
    ),
    /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
  );
  const stagedQ2 = stagedPayload.evaluatorPack.answerSectionRubric?.find(
    (rubric) => rubric.answerSectionId === "q_api_design"
  );
  const storedQ2 = finalStoredEvaluation.answerSectionRubric?.find(
    (rubric) => rubric.answerSectionId === "q_api_design"
  );
  assert.deepEqual(stagedQ2?.criteria, cleanQ2.rubricCriteria);
  assert.deepEqual(storedQ2?.criteria, cleanQ2.rubricCriteria);
  assert.equal(
    stagedPayload.evaluatorPack.businessRules?.[0]?.sourceType,
    "ai_proposed"
  );
  assert.deepEqual(
    stagedPayload.evaluatorPack.businessRules?.[0]?.sourceRefIds,
    []
  );
  assert.equal(finalStoredEvaluation.businessRules?.[0]?.sourceType, "ai_proposed");
  assert.deepEqual(finalStoredEvaluation.businessRules?.[0]?.sourceRefIds, []);
  assert.equal(
    finalStoredEvaluation.businessRules?.[0]?.description,
    missingSource.businessRules[0].description
  );
  assert.equal(stagingCount, 1);
  assert.equal(packageCount, 1);
  assert.equal(flight.status, "COMPLETED");
  assert.equal(flight.attemptNumber, 1);
  assert.equal(flight.scenarioPackageId, leader.id);
  assert.equal(staging.caseHash, generatedResult.publicPack.caseHash);
  assert.equal(staging.packHash, generatedResult.publicPack.packHash);
  assert.equal(row.scenarioDataPackHash, generatedResult.publicPack.packHash);
  assert.equal(
    (finalStoredPack as { caseHash?: unknown }).caseHash,
    generatedResult.publicPack.caseHash
  );
  assert.equal(
    (finalStoredPack as { packHash?: unknown }).packHash,
    generatedResult.publicPack.packHash
  );
}

async function testCrossClientSingleFlightCodeReviewMaterialRepairFailure(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createCodeReviewFixture(
    clientA,
    "code_review_material_repair_failure"
  );
  const clock = new MutableClock(Date.UTC(2035, 5, 15));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const initialRequestEntered = deferred();
  const releaseInitialRequest = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const missingSource = codeReviewAiOutput();
  const trivialSource = codeReviewAiOutput({ sourceCode: "return null;" });
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let generationCalls = 0;
  let repairCalls = 0;

  const requestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (!options.repairSourceOutput) {
      generationCalls += 1;
      initialRequestEntered.resolve();
      await releaseInitialRequest.promise;
      return {
        ok: true as const,
        output: missingSource,
        rawOutput: missingSource,
      };
    }
    repairCalls += 1;
    assert.equal(repairCalls, 1, "failed code-review repair must not retry again");
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /CODE_REVIEW_SOURCE_CODE_MISSING/
    );
    assert.deepEqual(
      options.repairSourceOutput,
      canonicalRepairSource(options.input, missingSource)
    );
    const repairOutput = issueOwnedRepairResponse(
      options,
      withIssuedPointerRepairChoices(options, trivialSource)
    );
    return {
      ok: true as const,
      output: repairOutput,
      rawOutput: repairOutput,
    };
  };
  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };

  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      leaderBuilderCalls += 1;
      return generateScenarioDataPack({
        input: codeReviewDataPackInput(
          fixture.jobAnalysisId,
          fixture.suggestion
        ),
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack,
      });
    },
  });
  await initialRequestEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      throw new Error("failed joined code-review follower must not generate");
    },
    followerDelay: async () => {
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseInitialRequest.resolve();
  await assert.rejects(leaderPromise, (error) => {
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.phase, "validation");
    assert.equal(error.retryable, false);
    assert.equal(error.attempts, 2);
    assert.match(
      error.reasons.join("\n"),
      /CODE_REVIEW_SOURCE_CODE_(?:MISSING|NOT_MEANINGFUL)/
    );
    return true;
  });
  const failedFlight = await findBoundFlight(
    clientA,
    fixture.jobAnalysisId
  );
  assert.equal(failedFlight.status, "FAILED");
  assert.equal(failedFlight.attemptNumber, 1);
  assert.equal(failedFlight.lastErrorCode, "WORK_PACK_GENERATION_FAILED");
  assert.equal(failedFlight.lastErrorPhase, "validation");
  assert.equal(failedFlight.ownerToken, null);
  assert.equal(failedFlight.leaseExpiresAt, null);

  releaseFollowerPoll.resolve();
  await assert.rejects(followerPromise, (error) => {
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.phase, "validation");
    assert.equal(error.retryable, false);
    assert.equal(error.attempts, 1);
    return true;
  });
  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.equal(generationCalls, 1);
  assert.equal(repairCalls, 1);
  assert.equal(
    await clientA.scenarioPackageStaging.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
}

async function testCrossClientSingleFlightP14CombinedRepairFailure(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createCodeReviewFixture(
    clientA,
    "p14_combined_repair_failure"
  );
  const clock = new MutableClock(Date.UTC(2035, 5, 16));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const initialRequestEntered = deferred();
  const releaseInitialRequest = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const combinedDefects = codeReviewAiOutputWithP14CombinedDefects();
  const evaluatorStillInvalid = withP14CombinedEvaluatorDefects(
    codeReviewAiOutput({ sourceCode: meaningfulCurrentSourceCode })
  );
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let leaderGenerationCalls = 0;
  let leaderRepairCalls = 0;
  let followerGenerationCalls = 0;
  let followerRepairCalls = 0;

  const leaderRequestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (!options.repairSourceOutput) {
      leaderGenerationCalls += 1;
      assert.equal(options.repairSourceOutput, undefined);
      initialRequestEntered.resolve();
      await releaseInitialRequest.promise;
      return {
        ok: true as const,
        output: combinedDefects,
        rawOutput: combinedDefects,
      };
    }

    leaderRepairCalls += 1;
    assert.equal(leaderGenerationCalls, 1);
    assert.equal(
      leaderRepairCalls,
      1,
      "P1.4 evaluator repair must be bounded to one call"
    );
    const instructions = repairInstructionsFor(options).join("\n");
    assert.match(instructions, /CODE_REVIEW_SOURCE_CODE_MISSING/);
    assert.match(
      instructions,
      /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|HIDDEN_FINDING_OVERLAP)/
    );
    assert.match(instructions, /EVALUATOR_EVIDENCE_FIELD_NOT_FOUND/);
    assert.match(instructions, /EVALUATOR_RUBRIC_CONTRADICTION/);
    assert.match(instructions, /BUSINESS_RULE_SOURCE_REFERENCE_INVALID/);
    assert.deepEqual(
      options.repairSourceOutput,
      canonicalRepairSource(options.input, combinedDefects)
    );
    const repairOutput = issueOwnedRepairResponse(
      options,
      withIssuedPointerRepairChoices(options, evaluatorStillInvalid)
    );
    return {
      ok: true as const,
      output: repairOutput,
      rawOutput: repairOutput,
    };
  };

  const followerRequestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (options.repairSourceOutput) {
      followerRepairCalls += 1;
    } else {
      followerGenerationCalls += 1;
    }
    throw new Error("joined P1.4 follower must not call the provider");
  };

  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };
  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      leaderBuilderCalls += 1;
      return generateScenarioDataPack({
        input: codeReviewDataPackInput(
          fixture.jobAnalysisId,
          fixture.suggestion
        ),
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: leaderRequestWorkPack,
      });
    },
  });
  await initialRequestEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      return generateScenarioDataPack({
        input: codeReviewDataPackInput(
          fixture.jobAnalysisId,
          fixture.suggestion
        ),
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: followerRequestWorkPack,
      });
    },
    followerDelay: async () => {
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseInitialRequest.resolve();
  await assert.rejects(leaderPromise, (error) => {
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.phase, "validation");
    assert.equal(error.retryable, false);
    assert.equal(error.attempts, 2);
    const reasons = error.reasons.join("\n");
    assert.doesNotMatch(reasons, /EVALUATOR_EVIDENCE_FIELD_NOT_FOUND/);
    assert.match(reasons, /CODE_REVIEW_SOURCE_CODE_MISSING/);
    assert.match(reasons, /EVALUATOR_RUBRIC_CONTRADICTION/);
    assert.match(reasons, /BUSINESS_RULE_SOURCE_REFERENCE_INVALID/);
    return true;
  });
  const failedFlight = await findBoundFlight(
    clientA,
    fixture.jobAnalysisId
  );
  assert.equal(failedFlight.status, "FAILED");
  assert.equal(failedFlight.attemptNumber, 1);
  assert.equal(failedFlight.lastErrorCode, "WORK_PACK_GENERATION_FAILED");
  assert.equal(failedFlight.lastErrorPhase, "validation");
  assert.equal(
    failedFlight.lastErrorMessage,
    "Scenario Work-pack generation failed before durable staging."
  );
  assert.equal(failedFlight.ownerToken, null);
  assert.equal(failedFlight.leaseExpiresAt, null);

  releaseFollowerPoll.resolve();
  await assert.rejects(followerPromise, (error) => {
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.phase, "validation");
    assert.equal(error.retryable, false);
    assert.equal(error.attempts, 1);
    return true;
  });

  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.equal(leaderGenerationCalls, 1);
  assert.equal(leaderRepairCalls, 1);
  assert.equal(leaderGenerationCalls + leaderRepairCalls, 2);
  assert.equal(followerGenerationCalls, 0);
  assert.equal(followerRepairCalls, 0);
  assert.equal(
    await countBoundStaging(clientA, fixture.jobAnalysisId),
    0
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
}

async function testCrossClientSingleFlightCandidateSafetyRepairFailure(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createCodeReviewFixture(
    clientA,
    "candidate_safety_repair_failure"
  );
  const clock = new MutableClock(Date.UTC(2035, 5, 18));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const initialRequestEntered = deferred();
  const releaseInitialRequest = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const initialLeak = codeReviewAiOutputWithCandidateAnswerLeak();
  const stillLeaking = codeReviewAiOutputWithCandidateAnswerLeak();
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let leaderGenerationCalls = 0;
  let leaderRepairCalls = 0;
  let followerGenerationCalls = 0;
  let followerRepairCalls = 0;

  const leaderRequestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    assert.equal(options.input.evaluationApproach?.id, "code_review");
    if (!options.repairSourceOutput) {
      leaderGenerationCalls += 1;
      assert.equal(options.repairSourceOutput, undefined);
      initialRequestEntered.resolve();
      await releaseInitialRequest.promise;
      return {
        ok: true as const,
        output: initialLeak,
        rawOutput: initialLeak,
      };
    }

    leaderRepairCalls += 1;
    assert.equal(leaderGenerationCalls, 1);
    assert.equal(
      leaderRepairCalls,
      1,
      "candidate-safety repair must be bounded to one call"
    );
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|ANSWER_LEAKAGE)/
    );
    assert.doesNotMatch(
      repairInstructionsFor(options).join("\n"),
      /CODE_REVIEW_SOURCE_CODE_(?:MISSING|NOT_MEANINGFUL)/
    );
    assert.deepEqual(
      options.repairSourceOutput,
      canonicalRepairSource(options.input, initialLeak)
    );
    const repairOutput = issueOwnedRepairResponse(options, stillLeaking);
    return {
      ok: true as const,
      output: repairOutput,
      rawOutput: repairOutput,
    };
  };

  const followerRequestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (options.repairSourceOutput) {
      followerRepairCalls += 1;
    } else {
      followerGenerationCalls += 1;
    }
    throw new Error("joined candidate-safety follower must not call provider");
  };

  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };
  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      leaderBuilderCalls += 1;
      return generateScenarioDataPack({
        input: codeReviewDataPackInput(
          fixture.jobAnalysisId,
          fixture.suggestion
        ),
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: leaderRequestWorkPack,
      });
    },
  });
  await initialRequestEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      return generateScenarioDataPack({
        input: codeReviewDataPackInput(
          fixture.jobAnalysisId,
          fixture.suggestion
        ),
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: followerRequestWorkPack,
      });
    },
    followerDelay: async () => {
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseInitialRequest.resolve();
  await assert.rejects(leaderPromise, (error) => {
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.phase, "validation");
    assert.equal(error.retryable, false);
    assert.equal(error.attempts, 2);
    assert.match(
      error.reasons.join("\n"),
      /CANDIDATE_ARTIFACT_(?:FIELD_NOT_ALLOWED|ANSWER_LEAKAGE)/
    );
    return true;
  });
  const failedFlight = await findBoundFlight(
    clientA,
    fixture.jobAnalysisId
  );
  assert.equal(failedFlight.status, "FAILED");
  assert.equal(failedFlight.attemptNumber, 1);
  assert.equal(failedFlight.lastErrorCode, "WORK_PACK_GENERATION_FAILED");
  assert.equal(failedFlight.lastErrorPhase, "validation");
  assert.equal(failedFlight.ownerToken, null);
  assert.equal(failedFlight.leaseExpiresAt, null);

  releaseFollowerPoll.resolve();
  await assert.rejects(followerPromise, (error) => {
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.phase, "validation");
    assert.equal(error.retryable, false);
    assert.equal(error.attempts, 1);
    return true;
  });

  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.equal(leaderGenerationCalls, 1);
  assert.equal(leaderRepairCalls, 1);
  assert.equal(leaderGenerationCalls + leaderRepairCalls, 2);
  assert.equal(followerGenerationCalls, 0);
  assert.equal(followerRepairCalls, 0);
  assert.equal(
    await countBoundStaging(clientA, fixture.jobAnalysisId),
    0
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
}

async function testCrossClientSingleFlightMaviP21RepairSuccess(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createMaviP21Fixture(
    clientA,
    "mavi_p21_repair_success"
  );
  const clock = new MutableClock(Date.UTC(2035, 6, 1));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const initialRequestEntered = deferred();
  const releaseInitialRequest = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const { initial, corrected } = fixture.captured;
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let leaderGenerationCalls = 0;
  let leaderRepairCalls = 0;
  let followerGenerationCalls = 0;
  let followerRepairCalls = 0;
  let generatedResult: GeneratedScenarioDataPackResult | undefined;

  const leaderRequestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (!options.repairSourceOutput) {
      leaderGenerationCalls += 1;
      assert.equal(options.repairSourceOutput, undefined);
      initialRequestEntered.resolve();
      await releaseInitialRequest.promise;
      return { ok: true as const, output: initial, rawOutput: initial };
    }

    leaderRepairCalls += 1;
    assert.equal(leaderGenerationCalls, 1);
    assert.equal(
      leaderRepairCalls,
      1,
      "the captured P2.1 output must use at most one shared repair"
    );
    const instructions = repairInstructionsFor(options).join("\n");
    assert.match(instructions, /ARTIFACT_DECLARED_SAMPLE_DATA_MISSING/);
    assert.match(instructions, /EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH/);
    for (const reference of MAVI_QA_INVALID_EVIDENCE_REFS) {
      assert.match(instructions, new RegExp(reference.artifactId));
      assert.match(instructions, new RegExp(reference.fieldId));
    }
    assert.deepEqual(
      options.repairSourceOutput,
      canonicalRepairSource(options.input, initial)
    );
    const repairOutput = issueOwnedRepairResponse(
      options,
      maviP21TypedRelocationRepair(initial, corrected)
    );
    return {
      ok: true as const,
      output: repairOutput,
      rawOutput: repairOutput,
    };
  };
  const followerRequestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (options.repairSourceOutput) followerRepairCalls += 1;
    else followerGenerationCalls += 1;
    throw new Error("joined P2.1 follower must not call the provider");
  };
  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };
  const dataPackInput = maviP21DataPackInput(
    fixture.jobAnalysisId,
    fixture.suggestion
  );
  const budget = resolveCandidateEvidenceBudgetForWorkPack(dataPackInput);
  assert.equal(budget.profileId, "discriminating");
  assert.equal(budget.maximumCandidateVisibleArtifacts, 5);

  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      leaderBuilderCalls += 1;
      generatedResult = await generateScenarioDataPack({
        input: dataPackInput,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: leaderRequestWorkPack,
      });
      return generatedResult;
    },
  });
  await initialRequestEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      return generateScenarioDataPack({
        input: dataPackInput,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: followerRequestWorkPack,
      });
    },
    followerDelay: async () => {
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseInitialRequest.resolve();
  const leader = await leaderPromise;
  releaseFollowerPoll.resolve();
  const follower = await followerPromise;

  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.equal(leaderGenerationCalls, 1);
  assert.equal(leaderRepairCalls, 1);
  assert.equal(followerGenerationCalls, 0);
  assert.equal(followerRepairCalls, 0);
  assert.equal(follower.id, leader.id);
  assert.ok(generatedResult);
  assert.equal(generatedResult.generationMetadata.repairCount, 1);
  assert.equal(generatedResult.generationMetadata.repairApplied, true);
  assert.equal(generatedResult.publicPack.durationMinutes, 45);
  assert.equal(generatedResult.publicPack.answerSections.length, 4);
  assert.equal(generatedResult.publicPack.artifacts.length, 4);
  assert.equal(generatedResult.generationMetadata.actualCoreArtifactCount, 4);
  assert.equal(
    generatedResult.generationMetadata.actualSupportingArtifactCount,
    0
  );

  const [staging, row, stagingCount, packageCount, flight] = await Promise.all([
    clientA.scenarioPackageStaging.findFirstOrThrow({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    clientA.scenarioPackage.findUniqueOrThrow({ where: { id: leader.id } }),
    clientA.scenarioPackageStaging.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    clientA.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: { scenarioSuggestionId: fixture.suggestion.id },
    }),
  ]);
  const stagedPayload = JSON.parse(staging.preparedPackageJson) as {
    identity: {
      candidateArtifactPolicyVersion?: unknown;
      candidateArtifactEvidenceContractVersion?: unknown;
      logicalEvidenceIdentifierContractVersion?: unknown;
      workPackRepairPatchVersion?: unknown;
    };
    publicPack: { caseHash?: unknown; packHash?: unknown };
    generationMetadata: {
      repairCount?: unknown;
      repairApplied?: unknown;
      candidateArtifactPolicyVersion?: unknown;
      candidateArtifactEvidenceContractVersion?: unknown;
      logicalEvidenceIdentifierContractVersion?: unknown;
      workPackRepairPatchVersion?: unknown;
    };
  };
  const storedPack = JSON.parse(row.scenarioDataPackJson ?? "null") as {
    caseHash?: unknown;
    packHash?: unknown;
  };
  assert.equal(stagingCount, 1);
  assert.equal(packageCount, 1);
  assert.equal(flight.status, "COMPLETED");
  assert.equal(flight.attemptNumber, 1);
  assert.equal(flight.scenarioPackageId, leader.id);
  assert.equal(flight.stagingKey, staging.stagingKey);
  assert.equal(stagedPayload.generationMetadata.repairCount, 1);
  assert.equal(stagedPayload.generationMetadata.repairApplied, true);
  const contractVersions = resolveScenarioWorkPackContractVersions();
  assert.equal(
    stagedPayload.identity.candidateArtifactPolicyVersion,
    contractVersions.candidateArtifactPolicyVersion
  );
  assert.equal(
    stagedPayload.identity.candidateArtifactEvidenceContractVersion,
    contractVersions.candidateArtifactEvidenceContractVersion
  );
  assert.equal(
    stagedPayload.identity.logicalEvidenceIdentifierContractVersion,
    contractVersions.logicalEvidenceIdentifierContractVersion
  );
  assert.equal(
    stagedPayload.identity.workPackRepairPatchVersion,
    contractVersions.workPackRepairPatchVersion
  );
  assert.equal(
    stagedPayload.generationMetadata.candidateArtifactPolicyVersion,
    contractVersions.candidateArtifactPolicyVersion
  );
  assert.equal(
    stagedPayload.generationMetadata.candidateArtifactEvidenceContractVersion,
    contractVersions.candidateArtifactEvidenceContractVersion
  );
  assert.equal(
    stagedPayload.generationMetadata.logicalEvidenceIdentifierContractVersion,
    contractVersions.logicalEvidenceIdentifierContractVersion
  );
  assert.equal(
    stagedPayload.generationMetadata.workPackRepairPatchVersion,
    contractVersions.workPackRepairPatchVersion
  );
  assert.equal(staging.caseHash, generatedResult.publicPack.caseHash);
  assert.equal(staging.packHash, generatedResult.publicPack.packHash);
  assert.equal(row.scenarioDataPackHash, generatedResult.publicPack.packHash);
  assert.equal(stagedPayload.publicPack.caseHash, storedPack.caseHash);
  assert.equal(stagedPayload.publicPack.packHash, storedPack.packHash);
  assert.equal(storedPack.caseHash, generatedResult.publicPack.caseHash);
  assert.equal(storedPack.packHash, generatedResult.publicPack.packHash);
}

async function testCrossClientSingleFlightMaviP21RepairFailure(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createMaviP21Fixture(
    clientA,
    "mavi_p21_repair_failure"
  );
  const clock = new MutableClock(Date.UTC(2035, 6, 2));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const initialRequestEntered = deferred();
  const releaseInitialRequest = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const { initial } = fixture.captured;
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let leaderGenerationCalls = 0;
  let leaderRepairCalls = 0;
  let followerGenerationCalls = 0;
  let followerRepairCalls = 0;

  const leaderRequestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (!options.repairSourceOutput) {
      leaderGenerationCalls += 1;
      initialRequestEntered.resolve();
      await releaseInitialRequest.promise;
      return { ok: true as const, output: initial, rawOutput: initial };
    }
    leaderRepairCalls += 1;
    assert.equal(
      leaderRepairCalls,
      1,
      "invalid P2.1 repair must not start a second repair loop"
    );
    const instructions = repairInstructionsFor(options).join("\n");
    assert.match(instructions, /ARTIFACT_DECLARED_SAMPLE_DATA_MISSING/);
    assert.match(instructions, /EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH/);
    assert.deepEqual(
      options.repairSourceOutput,
      canonicalRepairSource(options.input, initial)
    );
    const repairOutput = issueOwnedRepairResponse(
      options,
      withIssuedPointerRepairChoices(options, initial)
    );
    return {
      ok: true as const,
      output: repairOutput,
      rawOutput: repairOutput,
    };
  };
  const followerRequestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (options.repairSourceOutput) followerRepairCalls += 1;
    else followerGenerationCalls += 1;
    throw new Error("failed P2.1 follower must not call the provider");
  };
  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };
  const dataPackInput = maviP21DataPackInput(
    fixture.jobAnalysisId,
    fixture.suggestion
  );

  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      leaderBuilderCalls += 1;
      return generateScenarioDataPack({
        input: dataPackInput,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: leaderRequestWorkPack,
      });
    },
  });
  await initialRequestEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      return generateScenarioDataPack({
        input: dataPackInput,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: followerRequestWorkPack,
      });
    },
    followerDelay: async () => {
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseInitialRequest.resolve();
  await assert.rejects(leaderPromise, (error) => {
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.phase, "validation");
    assert.equal(error.retryable, false);
    assert.equal(error.attempts, 2);
    const reasons = error.reasons.join("\n");
    assert.match(reasons, /ARTIFACT_DECLARED_SAMPLE_DATA_MISSING/);
    assert.doesNotMatch(
      reasons,
      /EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH/
    );
    return true;
  });
  const failedFlight =
    await clientA.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: { scenarioSuggestionId: fixture.suggestion.id },
    });
  assert.equal(failedFlight.status, "FAILED");
  assert.equal(failedFlight.attemptNumber, 1);
  assert.equal(failedFlight.lastErrorCode, "WORK_PACK_GENERATION_FAILED");
  assert.equal(failedFlight.lastErrorPhase, "validation");
  assert.equal(failedFlight.ownerToken, null);
  assert.equal(failedFlight.leaseExpiresAt, null);

  releaseFollowerPoll.resolve();
  await assert.rejects(followerPromise, (error) => {
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.phase, "validation");
    assert.equal(error.retryable, false);
    return true;
  });
  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.equal(leaderGenerationCalls, 1);
  assert.equal(leaderRepairCalls, 1);
  assert.equal(leaderGenerationCalls + leaderRepairCalls, 2);
  assert.equal(followerGenerationCalls, 0);
  assert.equal(followerRepairCalls, 0);
  assert.equal(
    await clientA.scenarioPackageStaging.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
}

async function testCodeReviewMaterialRepairPersistenceOnlyRetry(
  client: PrismaClient
) {
  const fixture = await createCodeReviewFixture(
    client,
    "code_review_material_persistence_retry"
  );
  const clock = new MutableClock(Date.UTC(2035, 5, 20));
  const missingSource = codeReviewAiOutput({ sourceCode: "return null;" });
  const repairedSource = codeReviewAiOutput({
    sourceCode: meaningfulCurrentSourceCode,
  });
  let builderCalls = 0;
  let providerCalls = 0;
  const requestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    providerCalls += 1;
    if (!options.repairSourceOutput) {
      return {
        ok: true as const,
        output: missingSource,
        rawOutput: missingSource,
      };
    }
    assert.equal(providerCalls, 2);
    assert.match(
      repairInstructionsFor(options).join("\n"),
      /CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL/
    );
    assert.deepEqual(
      options.repairSourceOutput,
      canonicalRepairSource(options.input, missingSource)
    );
    const repairOutput = issueOwnedRepairResponse(options, repairedSource);
    return {
      ok: true as const,
      output: repairOutput,
      rawOutput: repairOutput,
    };
  };
  const sharedOptions = {
    generationFlightClock: clock,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };
  const trigger = triggerName("code_review_repaired_package_insert");
  await installAbortTrigger(
    client,
    trigger,
    `BEFORE INSERT ON "ScenarioPackage"
     WHEN NEW."jobAnalysisId" = '${quoteSqlLiteral(fixture.jobAnalysisId)}'`,
    "controlled repaired code-review package persistence failure"
  );
  try {
    await assert.rejects(
      () =>
        createScenarioPackagePreparationService(
          client
        ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
          ...sharedOptions,
          dataPackBuilder: async () => {
            builderCalls += 1;
            return generateScenarioDataPack({
              input: codeReviewDataPackInput(
                fixture.jobAnalysisId,
                fixture.suggestion
              ),
              env: {
                AI_SCENARIO_PROVIDER: "openai",
                OPENAI_API_KEY: "test-key",
              },
              cacheEnabled: false,
              requestWorkPack,
            });
          },
        }),
      (error) => {
        if (!isScenarioPackageTransactionError(error)) return false;
        assert.equal(error.transactionStage, "scenario_package_create");
        assert.equal(error.preparedOutputDurable, true);
        assert.equal(error.packHash !== undefined, true);
        return true;
      }
    );
  } finally {
    await dropTrigger(client, trigger);
  }
  assert.equal(builderCalls, 1);
  assert.equal(providerCalls, 2);
  const stagingBeforeRetry =
    await findBoundStaging(client, fixture.jobAnalysisId);
  assert.equal(stagingBeforeRetry.status, "VALIDATED");
  const durablePreparedJson = stagingBeforeRetry.preparedPackageJson;
  const durablePrepared = JSON.parse(durablePreparedJson) as {
    publicPack: unknown;
    generationMetadata: { repairCount?: unknown };
  };
  compiledSourceCodeArtifact(durablePrepared.publicPack);
  assertRequiredSectionReferencesSource(durablePrepared.publicPack);
  assert.equal(durablePrepared.generationMetadata.repairCount, 1);
  const stagedFlight =
    await findBoundFlight(client, fixture.jobAnalysisId);
  assert.equal(stagedFlight.status, "STAGED");
  assert.equal(stagedFlight.scenarioPackageId, null);

  const completed = await createScenarioPackagePreparationService(
    client
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      builderCalls += 1;
      throw new Error("persistence-only retry must not regenerate repaired code");
    },
  });
  assert.equal(builderCalls, 1);
  assert.equal(providerCalls, 2);
  const [stagingAfterRetry, completedFlight, packageCount] = await Promise.all([
    client.scenarioPackageStaging.findUniqueOrThrow({
      where: { id: stagingBeforeRetry.id },
    }),
    findBoundFlight(client, fixture.jobAnalysisId),
    client.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
  ]);
  assert.equal(stagingAfterRetry.status, "COMMITTED");
  assert.equal(stagingAfterRetry.preparedPackageJson, durablePreparedJson);
  assert.equal(stagingAfterRetry.committedScenarioPackageId, completed.id);
  assert.equal(completedFlight.status, "COMPLETED");
  assert.equal(completedFlight.scenarioPackageId, completed.id);
  assert.equal(packageCount, 1);
  assert.equal(completed.scenarioDataPackHash, stagingBeforeRetry.packHash);
  compiledSourceCodeArtifact(completed.scenarioDataPack);
  assertRequiredSectionReferencesSource(completed.scenarioDataPack);
}

async function testJoinedFollowerObservesGenerationFailure(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "joined_failure");
  const clock = new MutableClock(Date.UTC(2035, 6, 1));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const leaderEntered = deferred();
  const releaseLeader = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const controlledFailure = new Error("controlled generator failure");
  let leaderGeneratorCalls = 0;
  let followerGeneratorCalls = 0;
  let followerDelayCalls = 0;
  let leaderContext: WorkPackGenerationContractContext | undefined;
  let followerContext: WorkPackGenerationContractContext | undefined;
  let followerFailureAttemptId: string | undefined;
  const telemetry: Array<Record<string, unknown>> = [];
  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: async (event: Record<string, unknown>) => {
      telemetry.push(event);
      return null;
    },
  };

  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    onGenerationContractBound: (context) => {
      leaderContext = context;
    },
    dataPackBuilder: async () => {
      leaderGeneratorCalls += 1;
      leaderEntered.resolve();
      await releaseLeader.promise;
      throw controlledFailure;
    },
  });
  await leaderEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    onGenerationContractBound: (context) => {
      followerContext = context;
    },
    dataPackBuilder: async () => {
      followerGeneratorCalls += 1;
      throw new Error("joined follower must not regenerate after leader failure");
    },
    followerDelay: async () => {
      followerDelayCalls += 1;
      assert.equal(
        followerDelayCalls,
        1,
        "the joined follower should observe FAILED on its first resumed poll"
      );
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseLeader.resolve();
  await assert.rejects(leaderPromise, (error) => error === controlledFailure);
  const failedFlight = await findBoundFlight(
    clientA,
    fixture.jobAnalysisId
  );
  assert.equal(failedFlight.status, "FAILED");
  assert.equal(failedFlight.attemptNumber, 1);
  assert.equal(failedFlight.ownerToken, null);
  assert.equal(failedFlight.leaseExpiresAt, null);
  assert.equal(failedFlight.lastErrorCode, "SCENARIO_PACKAGE_GENERATION_FAILED");
  assert.equal(failedFlight.lastErrorPhase, "generation");
  assert.ok(leaderContext);
  assert.ok(followerContext);
  assert.notEqual(
    leaderContext.workPackAttemptId,
    followerContext.workPackAttemptId
  );
  assert.equal(
    failedFlight.workPackAttemptId,
    leaderContext.workPackAttemptId
  );

  releaseFollowerPoll.resolve();
  await assert.rejects(followerPromise, (error) => {
    assert.ok(error instanceof Error);
    assert.notEqual(error, controlledFailure);
    assert.match(error.message, /scenario work pack generation failed:/i);
    assert.equal((error as { phase?: unknown }).phase, "generation");
    followerFailureAttemptId = (error as { workPackAttemptId?: string })
      .workPackAttemptId;
    return true;
  });
  assert.equal(
    followerFailureAttemptId,
    leaderContext.workPackAttemptId
  );
  assert.equal(leaderGeneratorCalls, 1);
  assert.equal(followerGeneratorCalls, 0);
  assert.ok(
    telemetry.some(
      (event) =>
        event.stage === "scenario_package_generation_flight_joined" &&
        event.role === "follower" &&
        event.workPackAttemptId === leaderContext?.workPackAttemptId
    )
  );
  assert.ok(
    telemetry.some(
      (event) =>
        event.stage === "scenario_package_generation_flight_failed" &&
        event.workPackAttemptId === leaderContext?.workPackAttemptId
    )
  );
  assert.equal(
    await countBoundStaging(clientA, fixture.jobAnalysisId),
    0
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
}

async function testCrossClientSingleFlightStateCardRepairFailure(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "state_cards_repair_failure");
  const clock = new MutableClock(Date.UTC(2035, 9, 1));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const initialRequestEntered = deferred();
  const releaseInitialRequest = deferred();
  const followerWaiting = deferred();
  const releaseFollowerPoll = deferred();
  const misrouted = stateCardsAiOutput({ misrouted: true });
  let leaderBuilderCalls = 0;
  let followerBuilderCalls = 0;
  let leaderGenerationCalls = 0;
  let leaderRepairCalls = 0;
  let followerDelayCalls = 0;
  let leaderContext: WorkPackGenerationContractContext | undefined;
  let followerContext: WorkPackGenerationContractContext | undefined;
  let leaderFailure: unknown;
  let followerFailure: unknown;
  const telemetry: Array<Record<string, unknown>> = [];
  const generationEnv = {
    AI_SCENARIO_PROVIDER: "openai",
    OPENAI_API_KEY: "test-key",
    ENABLE_AI_DEBUG_PAYLOADS: "true",
    NODE_ENV: "test",
  } as const;

  const requestWorkPack = async (
    options: Parameters<
      NonNullable<
        Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]
      >
    >[0]
  ) => {
    if (!options.repairSourceOutput) {
      leaderGenerationCalls += 1;
      initialRequestEntered.resolve();
      await releaseInitialRequest.promise;
    } else {
      leaderRepairCalls += 1;
      assert.equal(leaderRepairCalls, 1, "failed repair must not retry again");
      assert.match(
        repairInstructionsFor(options).join("\n"),
        /STATE_CARDS_MISROUTED_TO_STATES/
      );
    }
    const output = options.repairSourceOutput
      ? issueOwnedRepairResponse(options, misrouted)
      : misrouted;
    const debugEvent = recordAiDebugPayloadEvent(
      {
        stage: "work_pack_generation",
        provider: "openai",
        status: "success",
        jobAnalysisId: options.input.jobAnalysisId,
        scenarioSuggestionId: options.input.selectedScenarioId,
        generationKey: options.input.generationKey,
        model: options.model,
        normalizedOutput: output,
        metadata: {
          source: options.repairSourceOutput
            ? "STATIC_REPAIR_PROVIDER_RESPONSE"
            : "STATIC_INITIAL_PROVIDER_RESPONSE",
          retryAttempt: options.repairSourceOutput ? 1 : 0,
          ...generationContractDebugMetadata(
            options.generationContractContext
          ),
        },
      },
      generationEnv as NodeJS.ProcessEnv
    );
    return {
      ok: true as const,
      output,
      rawOutput: output,
      debugEventIds: debugEvent ? [debugEvent.id] : [],
      generationEventId: debugEvent?.id,
    };
  };

  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    generationEnv,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: async (
      event: Parameters<
        typeof recordScenarioPackageGenerationFlightDebugEvent
      >[0]
    ) => {
      telemetry.push(event);
      return recordScenarioPackageGenerationFlightDebugEvent(event);
    },
  };
  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    onGenerationContractBound: (context) => {
      leaderContext = context;
    },
    dataPackBuilder: async (
      _selected,
      generationContractContext,
      input
    ) => {
      leaderBuilderCalls += 1;
      return generateScenarioDataPack({
        input,
        env: generationEnv,
        cacheEnabled: false,
        requestWorkPack,
        generationContractContext,
      });
    },
  });
  await initialRequestEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    onGenerationContractBound: (context) => {
      followerContext = context;
    },
    dataPackBuilder: async () => {
      followerBuilderCalls += 1;
      throw new Error("failed joined follower must not generate or repair");
    },
    followerDelay: async () => {
      followerDelayCalls += 1;
      assert.equal(followerDelayCalls, 1);
      followerWaiting.resolve();
      await releaseFollowerPoll.promise;
    },
  });
  await followerWaiting.promise;

  releaseInitialRequest.resolve();
  await assert.rejects(leaderPromise, (error) => {
    leaderFailure = error;
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(error.retryable, false);
    assert.match(
      error.reasons.join("\n"),
      /STATE_CARDS_CANONICAL_CONTENT_MISSING|STATE_CARDS_MISROUTED_TO_STATES/
    );
    return true;
  });

  const failedFlight = await findBoundFlight(
    clientA,
    fixture.jobAnalysisId
  );
  assert.equal(failedFlight.status, "FAILED");
  assert.equal(failedFlight.attemptNumber, 1);
  assert.equal(failedFlight.lastErrorCode, "WORK_PACK_GENERATION_FAILED");
  assert.equal(failedFlight.lastErrorPhase, "validation");
  assert.ok(leaderContext);
  assert.ok(followerContext);
  assert.notEqual(
    leaderContext.workPackAttemptId,
    followerContext.workPackAttemptId
  );
  assert.equal(
    failedFlight.workPackAttemptId,
    leaderContext.workPackAttemptId
  );
  assert.equal(
    (leaderFailure as { workPackAttemptId?: unknown }).workPackAttemptId,
    leaderContext.workPackAttemptId
  );

  releaseFollowerPoll.resolve();
  await assert.rejects(followerPromise, (error) => {
    followerFailure = error;
    assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
    if (!isScenarioWorkPackGenerationFailedError(error)) return false;
    assert.equal(
      error.workPackAttemptId,
      leaderContext?.workPackAttemptId
    );
    return true;
  });
  await recordScenarioPackageFailureDebugEvent({
    ...generationContractDebugMetadata(followerContext),
    workPackAttemptId: (
      followerFailure as { workPackAttemptId?: string }
    ).workPackAttemptId,
    stage: "scenario_suggestion_select_route_failed",
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationKey: fixture.suggestion.generationKey,
    selectedScenarioTitle: fixture.suggestion.title,
    route: "scenario-suggestions/[id]/select",
    error: followerFailure,
    workPackBuilt: false,
    finalCandidatePackageBuilt: false,
    validationPassed: false,
    metadata: {
      source: "STATIC_FOLLOWER_ROUTE_FAILURE",
    },
  });
  await flushAiDebugPayloadEventWrites();
  const authoritativeAttemptId = leaderContext.workPackAttemptId;
  const exactEvents = await listAiDebugPayloadEventsByAttempt({
    workPackAttemptId: authoritativeAttemptId,
    limit: 100,
  });
  assert.ok(exactEvents.length >= 6);
  assert.ok(
    exactEvents.every(
      (event) =>
        event.metadata?.workPackAttemptId === authoritativeAttemptId &&
        event.metadata.generationContractSemanticHash ===
          leaderContext?.snapshot.contractIdentity.semanticHash &&
        event.metadata.generationContractSnapshotHash ===
          leaderContext?.snapshot.contractIdentity.snapshotHash &&
        event.metadata.generationExecutionIdentityHash ===
          leaderContext?.executionIdentity.hash
    )
  );
  assert.ok(
    exactEvents.some(
      (event) =>
        event.provider === "openai" &&
        event.metadata?.source === "STATIC_INITIAL_PROVIDER_RESPONSE" &&
        event.metadata.retryAttempt === 0
    )
  );
  assert.ok(
    exactEvents.some(
      (event) =>
        event.provider === "openai" &&
        event.metadata?.source === "STATIC_REPAIR_PROVIDER_RESPONSE" &&
        event.metadata.retryAttempt === 1
    )
  );
  assert.ok(
    exactEvents.some(
      (event) =>
        event.stage === "scenario_package_generation_flight_joined" &&
        event.metadata?.role === "follower"
    )
  );
  assert.ok(
    exactEvents.some(
      (event) =>
        event.stage === "scenario_package_generation_flight_failed"
    )
  );
  assert.ok(
    exactEvents.some(
      (event) =>
        event.stage === "scenario_suggestion_select_route_failed" &&
        event.metadata?.source === "STATIC_FOLLOWER_ROUTE_FAILURE"
    )
  );
  assert.ok(
    exactEvents.some(
      (event) =>
        event.stage === "work_pack_generation" &&
        event.status === "failed" &&
        Boolean(
          (
            event.systemOutput?.uiFieldValues as
              | { workPackDiagnosticsCompanyView?: unknown }
              | undefined
          )?.workPackDiagnosticsCompanyView
        )
    ),
    "final company diagnostics must remain isolated to the leader attempt"
  );
  assert.deepEqual(
    await listAiDebugPayloadEventsByAttempt({
      workPackAttemptId: followerContext.workPackAttemptId,
      limit: 100,
    }),
    [],
    "follower-local identity must not become authoritative work-pack lineage"
  );
  assert.ok(
    telemetry.some(
      (event) =>
        event.stage === "scenario_package_generation_flight_joined" &&
        event.workPackAttemptId === authoritativeAttemptId
    )
  );
  assert.ok(
    telemetry.some(
      (event) =>
        event.stage === "scenario_package_generation_flight_failed" &&
        event.workPackAttemptId === authoritativeAttemptId
    )
  );
  assert.equal(leaderBuilderCalls, 1);
  assert.equal(followerBuilderCalls, 0);
  assert.equal(leaderGenerationCalls, 1);
  assert.equal(leaderRepairCalls, 1);
  assert.equal(
    await countBoundStaging(clientA, fixture.jobAnalysisId),
    0
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    0
  );
}

async function testFollowerAbortDoesNotCancelLeader(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "follower_abort_service");
  const clock = new MutableClock(Date.UTC(2035, 7, 1));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const leaderEntered = deferred();
  const releaseLeader = deferred();
  const followerWaiting = deferred();
  const followerController = new AbortController();
  let leaderGeneratorCalls = 0;
  let followerGeneratorCalls = 0;
  let leaderSettled = false;
  const sharedOptions = {
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  };

  const leaderPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    dataPackBuilder: async () => {
      leaderGeneratorCalls += 1;
      leaderEntered.resolve();
      await releaseLeader.promise;
      return fixture.dataPack;
    },
  });
  void leaderPromise.then(
    () => {
      leaderSettled = true;
    },
    () => {
      leaderSettled = true;
    }
  );
  await leaderEntered.promise;

  const followerPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    ...sharedOptions,
    requestSignal: followerController.signal,
    dataPackBuilder: async () => {
      followerGeneratorCalls += 1;
      throw new Error("aborted follower must not generate");
    },
    followerDelay: async (_durationMs, signal) => {
      followerWaiting.resolve();
      await new Promise<void>((_resolve, reject) => {
        const rejectWithAbort = () => {
          const error = new Error("The operation was aborted");
          error.name = "AbortError";
          reject(error);
        };
        if (signal?.aborted) {
          rejectWithAbort();
          return;
        }
        signal?.addEventListener("abort", rejectWithAbort, { once: true });
      });
    },
  });
  await followerWaiting.promise;

  followerController.abort();
  await assert.rejects(
    followerPromise,
    (error) => error instanceof ScenarioPackageGenerationWaitAbortedError
  );
  assert.equal(followerGeneratorCalls, 0);
  assert.equal(
    leaderSettled,
    false,
    "aborting the follower request must leave controlled leader generation pending"
  );
  const runningFlight =
    await findBoundFlight(clientA, fixture.jobAnalysisId);
  assert.equal(runningFlight.status, "RUNNING");
  assert.equal(runningFlight.attemptNumber, 1);
  assert.ok(runningFlight.ownerToken);

  releaseLeader.resolve();
  const completed = await leaderPromise;
  assert.equal(leaderGeneratorCalls, 1);
  assert.equal(leaderSettled, true);
  const completedFlight =
    await clientA.scenarioPackageGenerationFlight.findUniqueOrThrow({
      where: { id: runningFlight.id },
    });
  assert.equal(completedFlight.status, "COMPLETED");
  assert.equal(completedFlight.scenarioPackageId, completed.id);
  assert.equal(
    await countBoundStaging(clientA, fixture.jobAnalysisId),
    1
  );
  assert.equal(
    await clientA.scenarioPackage.count({
      where: { jobAnalysisId: fixture.jobAnalysisId },
    }),
    1
  );
}

async function testDifferentKeysGenerateIndependently(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const first = await createFixture(clientA, "different_key_a");
  const second = await createFixture(clientA, "different_key_b");
  assert.notEqual(first.flightIdentity.flightKey, second.flightIdentity.flightKey);
  const clock = new MutableClock(Date.UTC(2036, 0, 1));
  const timing: ScenarioPackageGenerationFlightTiming = {
    leaseDurationMs: 1_000,
    heartbeatIntervalMs: 100,
    followerWaitTimeoutMs: 500,
    pollIntervalMs: 10,
  };
  const firstEntered = deferred();
  const secondEntered = deferred();
  const firstRelease = deferred();
  const secondRelease = deferred();
  let generatorCalls = 0;
  const firstPromise = createScenarioPackagePreparationService(
    clientA
  ).prepareReadyScenarioPackageForSuggestion(first.suggestion.id, {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      firstEntered.resolve();
      await firstRelease.promise;
      return first.dataPack;
    },
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  });
  await firstEntered.promise;
  const secondPromise = createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(second.suggestion.id, {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      secondEntered.resolve();
      await secondRelease.promise;
      return second.dataPack;
    },
    generationFlightClock: clock,
    generationFlightTiming: timing,
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: quietFlightTelemetry,
  });
  await secondEntered.promise;
  firstRelease.resolve();
  secondRelease.resolve();
  await Promise.all([firstPromise, secondPromise]);
  assert.equal(generatorCalls, 2);
  assert.equal(
    await clientA.scenarioPackageGenerationFlight.count({
      where: {
        jobAnalysisId: {
          in: [first.jobAnalysisId, second.jobAnalysisId],
        },
        generationContractSnapshotHash: { not: null },
        status: "COMPLETED",
      },
    }),
    2
  );
}

async function testStaleOwnerServiceTakeover(
  clientA: PrismaClient,
  clientB: PrismaClient
) {
  const fixture = await createFixture(clientA, "service_takeover");
  const clock = new MutableClock(Date.UTC(2037, 0, 1));
  const stale = await claimScenarioPackageGenerationFlight({
    client: clientA,
    identity: fixture.flightIdentity,
    jobAnalysisId: fixture.jobAnalysisId,
    scenarioSuggestionId: fixture.suggestion.id,
    generationContractContext: fixture.generationContractContext,
    explicitRequest: true,
    clock,
    leaseDurationMs: 50,
  });
  assert.equal(stale.role, "leader");
  clock.advance(51);
  let generatorCalls = 0;
  const telemetry: Array<Record<string, unknown>> = [];
  const result = await createScenarioPackagePreparationService(
    clientB
  ).prepareReadyScenarioPackageForSuggestion(fixture.suggestion.id, {
    dataPackBuilder: async () => {
      generatorCalls += 1;
      return fixture.dataPack;
    },
    generationFlightClock: clock,
    generationFlightTiming: {
      leaseDurationMs: 100,
      heartbeatIntervalMs: 20,
      followerWaitTimeoutMs: 80,
      pollIntervalMs: 10,
    },
    heartbeatDelay: quietHeartbeatDelay,
    successTelemetryRecorder: quietSuccessTelemetry,
    flightTelemetryRecorder: async (event) => {
      telemetry.push(event as unknown as Record<string, unknown>);
      return null;
    },
  });
  assert.equal(generatorCalls, 1);
  const flight =
    await clientA.scenarioPackageGenerationFlight.findFirstOrThrow({
      where: {
        jobAnalysisId: fixture.jobAnalysisId,
        generationContractSnapshotHash: { not: null },
        status: "COMPLETED",
      },
    });
  assert.equal(flight.status, "COMPLETED");
  assert.equal(flight.attemptNumber, 1);
  assert.equal(flight.scenarioPackageId, result.id);
  assert.ok(
    telemetry.some(
      (event) =>
        event.stage === "scenario_package_generation_flight_claimed" &&
        event.leaseTakeover === false &&
        event.attemptNumber === 1 &&
        event.flightId === flight.id &&
        event.flightKey === flight.flightKey
    )
  );
  assert.notEqual(
    flight.flightKey,
    fixture.flightIdentity.flightKey,
    "A flight bound to another exact snapshot must not be taken over."
  );
  assert.equal(
    (
      await clientA.scenarioPackageGenerationFlight.findUniqueOrThrow({
        where: { flightKey: fixture.flightIdentity.flightKey },
      })
    ).status,
    "RUNNING"
  );
  assert.doesNotMatch(JSON.stringify(telemetry), /ownerToken/i);
}

function testSourceInvariants() {
  const inProgress = scenarioPackageGenerationInProgressHttpResult();
  assert.equal(inProgress.status, 409);
  assert.equal(inProgress.headers["Retry-After"], "5");
  assert.deepEqual(inProgress.body, {
    ok: false,
    error: "SCENARIO_PACKAGE_GENERATION_IN_PROGRESS",
    code: "SCENARIO_PACKAGE_GENERATION_IN_PROGRESS",
    phase: "generation",
    retryMode: "wait_for_existing_generation",
    retryable: true,
  });
  const flightSource = readFileSync(
    "lib/scenario-package-generation-flight-db.ts",
    "utf8"
  );
  assert.doesNotMatch(flightSource, /\.upsert\s*\(/);
  const waitStart = flightSource.indexOf(
    "export async function waitForScenarioPackageGenerationFlight"
  );
  const waitEnd = flightSource.indexOf(
    "export function assertScenarioPackageGenerationFlightTiming",
    waitStart
  );
  assert.ok(waitStart >= 0 && waitEnd > waitStart);
  assert.doesNotMatch(flightSource.slice(waitStart, waitEnd), /\$transaction/);
  assert.match(
    flightSource,
    /status: "RUNNING",\s*leaseExpiresAt: \{ gt: now \}/
  );
  assert.match(flightSource, /heartbeatIntervalMs < timing\.leaseDurationMs|heartbeatIntervalMs >= timing\.leaseDurationMs/);

  const telemetrySource = readFileSync("lib/ai-debug-payloads.ts", "utf8");
  const telemetryStart = telemetrySource.indexOf(
    "export async function recordScenarioPackageGenerationFlightDebugEvent"
  );
  const telemetryEnd = telemetrySource.indexOf(
    "export async function recordScenarioPackageStagingDebugEvent",
    telemetryStart
  );
  assert.ok(telemetryStart >= 0 && telemetryEnd > telemetryStart);
  assert.doesNotMatch(
    telemetrySource.slice(telemetryStart, telemetryEnd),
    /ownerToken/
  );
  const routeSource = readFileSync(
    "app/api/scenario-suggestions/[id]/select/route.ts",
    "utf8"
  );
  assert.doesNotMatch(routeSource, /ownerToken/);
  assert.match(
    routeSource,
    /const authoritativeWorkPackAttemptId =[\s\S]*error\.workPackAttemptId[\s\S]*generationContractContext\?\.workPackAttemptId/
  );
  assert.match(
    routeSource,
    /workPackAttemptId: authoritativeWorkPackAttemptId/
  );
  assert.match(
    routeSource,
    /listAiDebugPayloadEventsByAttempt\(\{\s*workPackAttemptId: authoritativeWorkPackAttemptId/
  );
}

type DatabaseSafetySnapshot = {
  databasePath: string;
  live: ReturnType<typeof snapshotFile>;
};

function assertSafeTemporaryDatabase(): DatabaseSafetySnapshot {
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL is required for generation flight tests");
  const parsed = new URL(databaseUrl);
  assert.equal(parsed.protocol, "file:", "only SQLite file: URLs are allowed");
  assert.ok(
    parsed.hostname === "" || parsed.hostname === "localhost",
    "remote file URL hosts are not allowed"
  );
  const rawPath = fileURLToPath(parsed);
  assert.ok(
    rawPath.startsWith(sep),
    "generation flight tests require an absolute SQLite path"
  );
  const databasePath = existsSync(rawPath)
    ? realpathSync(rawPath)
    : resolve(realpathSync(dirname(rawPath)), basename(rawPath));
  const temporaryRoots = [tmpdir(), "/tmp", "/private/tmp"]
    .filter((value, index, values) => values.indexOf(value) === index)
    .filter((value) => existsSync(value))
    .map((value) => realpathSync(value));
  assert.ok(
    temporaryRoots.some((root) => isWithin(databasePath, root)),
    `generation flight tests refuse non-temporary database ${databasePath}`
  );
  assert.notEqual(
    databasePath,
    existsSync(liveDatabasePath)
      ? realpathSync(liveDatabasePath)
      : liveDatabasePath,
    "generation flight tests refuse prisma/dev.db"
  );
  assert.doesNotMatch(databasePath, /(?:^|\/)prisma\/dev\.db$/);
  return { databasePath, live: snapshotFile(liveDatabasePath) };
}

function isWithin(candidate: string, root: string) {
  const path = relative(root, candidate);
  return (
    path === "" ||
    (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path))
  );
}

function snapshotFile(path: string) {
  if (!existsSync(path)) return { exists: false as const };
  const stat = statSync(path, { bigint: true });
  return {
    exists: true as const,
    mtimeNs: stat.mtimeNs.toString(),
    size: stat.size.toString(),
    ino: stat.ino.toString(),
  };
}

function assertLiveDatabaseUnchanged(snapshot: DatabaseSafetySnapshot) {
  assert.deepEqual(
    snapshotFile(liveDatabasePath),
    snapshot.live,
    "prisma/dev.db changed while generation flight tests were running"
  );
}

async function main() {
  const safety = assertSafeTemporaryDatabase();
  const dataSource = { db: { url: process.env.DATABASE_URL! } };
  const clientA = new PrismaClient({ datasources: dataSource });
  const clientB = new PrismaClient({ datasources: dataSource });
  process.env.ENABLE_AI_DEBUG_PAYLOADS = "true";

  try {
    await clientA.companyProfile.create({
      data: {
        id: companyId,
        companyName: runId,
        sector: "AI / ML",
        productType: "AI chatbot evaluation",
        targetUsers: "AI research teams",
        companyDescription: "Synthetic generation flight test company",
        realBusinessProblems: "AI response quality evaluation",
      },
    });

    const focus = process.env.SCENARIO_PACKAGE_GENERATION_FLIGHT_TEST_FOCUS;
    if (focus === "p21_maviliman") {
      await testCrossClientSingleFlightMaviP21RepairSuccess(clientA, clientB);
      await testCrossClientSingleFlightMaviP21RepairFailure(clientA, clientB);
    } else if (focus === "state_card_repair") {
      await testCrossClientSingleFlightStateCardRepair(clientA, clientB);
    } else if (focus === "candidate_safety") {
      await testCrossClientSingleFlightCandidateSafetyRepairFailure(
        clientA,
        clientB
      );
    } else if (focus === "code_review_material") {
      await testCrossClientSingleFlightCodeReviewMaterialRepair(clientA, clientB);
      await testCrossClientSingleFlightCodeReviewMaterialRepairFailure(
        clientA,
        clientB
      );
      await testCrossClientSingleFlightP14CombinedRepairFailure(
        clientA,
        clientB
      );
      await testCodeReviewMaterialRepairPersistenceOnlyRetry(clientA);
    } else if (focus === "failed_follower") {
      await testJoinedFollowerObservesGenerationFailure(clientA, clientB);
      await testCrossClientSingleFlightStateCardRepairFailure(clientA, clientB);
    } else {
      testIdentityFingerprint();
      testSourceInvariants();
      await testClaimStateMachine(clientA, clientB);
      await testConcurrentExpiredLeaseTakeoverAndStaleOwnerHandoff(
        clientA,
        clientB
      );
      await testHeartbeatAndDrain(clientA);
      await testAtomicHandoff(clientA, clientB);
      await testFollowerWait(clientA);
      await testFinalTransactionRollback(clientA);
      await testCrossClientSingleFlight(clientA, clientB);
      await testCrossClientSingleFlightStateCardRepair(clientA, clientB);
      await testCrossClientSingleFlightCodeReviewMaterialRepair(clientA, clientB);
      await testCrossClientSingleFlightCodeReviewMaterialRepairFailure(
        clientA,
        clientB
      );
      await testCrossClientSingleFlightP14CombinedRepairFailure(
        clientA,
        clientB
      );
      await testCrossClientSingleFlightCandidateSafetyRepairFailure(
        clientA,
        clientB
      );
      await testCrossClientSingleFlightMaviP21RepairSuccess(clientA, clientB);
      await testCrossClientSingleFlightMaviP21RepairFailure(clientA, clientB);
      await testCodeReviewMaterialRepairPersistenceOnlyRetry(clientA);
      await testJoinedFollowerObservesGenerationFailure(clientA, clientB);
      await testCrossClientSingleFlightStateCardRepairFailure(clientA, clientB);
      await testFollowerAbortDoesNotCancelLeader(clientA, clientB);
      await testDifferentKeysGenerateIndependently(clientA, clientB);
      await testStaleOwnerServiceTakeover(clientA, clientB);
    }

    assert.equal(
      SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
      "scenario-package-prepared-output-v3"
    );
    assert.equal(
      SCENARIO_PACKAGE_GENERATION_FLIGHT_VERSION,
      "scenario-package-generation-flight-v3"
    );
    assert.equal(AI_ARTIFACT_GENERATOR_VERSION, "ai-artifact-generator-v12");
    assert.equal(
      AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
      "ai-scenario-work-pack-v11"
    );
    assert.equal(
      AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
      "ai-scenario-work-pack-schema-v6"
    );
    console.log("scenario-package-generation-flight tests passed");
  } finally {
    await Promise.allSettled([
      clientA.$disconnect(),
      clientB.$disconnect(),
      sharedPrisma.$disconnect(),
    ]);
    assertLiveDatabaseUnchanged(safety);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
