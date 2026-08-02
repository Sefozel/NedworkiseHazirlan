import assert from "node:assert/strict";
import {
  applyAiWorkPackCandidateEvidenceSimplificationRepair,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import type {
  CandidateEvidencePlan,
  CandidateEvidencePlanIssue,
} from "../lib/candidate-evidence-plan";
import {
  artifactContent,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

const SOURCE_ID = "art_required_current_source";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function requiredSourceArtifact(
  template: AiWorkPackOutput["artifacts"][number]
): AiWorkPackOutput["artifacts"][number] {
  return {
    ...template,
    id: SOURCE_ID,
    type: "source_code",
    assessmentRole: "existing_artifact_to_review",
    subtype: "current_react_source",
    title: "Current React source",
    candidateDescription:
      "The current implementation supplied as the required code-review input.",
    mimeType: "text/typescript",
    fileName: "CurrentPanel.tsx",
    content: artifactContent({
      language: "typescript",
      code: [
        "type Props = { activeId?: string };",
        "export function CurrentPanel({ activeId }: Props) {",
        "  return <button aria-expanded={Boolean(activeId)}>{activeId}</button>;",
        "}",
      ].join("\n"),
      notes: ["Current implementation; not a corrected solution."],
    }),
    referencedEntityIds: [],
    referencedFieldIds: ["code", "activeId"],
    referencedMetricIds: [],
    referencedRuleIds: [],
  };
}

function sourcePlan(supportingArtifactIds: string[] = []): CandidateEvidencePlan {
  return {
    redundantArtifactIds: [],
    supportingArtifactIds,
  } as unknown as CandidateEvidencePlan;
}

function missingSourceIssue(): CandidateEvidencePlanIssue {
  return {
    code: "REQUIRED_EVIDENCE_MODALITY_MISSING",
    issueClass: "modality",
    modality: "source_code",
    budgetProfile: "balanced",
    safeMessage: "A server-required evidence modality is missing.",
  };
}

function testRequiredModalityRepairPreservesUnrelatedRawFacts() {
  const source = buildValidAiWorkPackOutput();
  const sourceApi = source.artifacts.find(
    (artifact) => artifact.id === "art_api_contract"
  );
  assert.ok(sourceApi);
  const sourceUiQuestion = source.questions.find(
    (question) => question.id === "q_ui_flow"
  );
  assert.ok(sourceUiQuestion);

  const repaired = clone(source);
  repaired.artifacts = [
    ...repaired.artifacts.filter(
      (artifact) =>
        artifact.id !== "art_ui_states" &&
        artifact.id !== "art_api_contract"
    ),
    requiredSourceArtifact(source.artifacts[0]),
  ];
  repaired.questions = repaired.questions.map((question) =>
    question.id === "q_ui_flow"
      ? {
          ...question,
          title: "MODEL MUST NOT REWRITE QUESTION MEANING",
          prompt: "MODEL MUST NOT REWRITE THE APPROVED TASK",
          referencedArtifactIds: [SOURCE_ID, "art_usage_table"],
          rubricCriteria: question.rubricCriteria.map((criterion) => ({
            ...criterion,
            evidenceRefs: [{ artifactId: SOURCE_ID, fieldId: "code" }],
          })),
        }
      : question
  );

  const constrained = applyAiWorkPackCandidateEvidenceSimplificationRepair(
    source,
    repaired,
    sourcePlan(),
    [missingSourceIssue()]
  ) as AiWorkPackOutput;
  const artifactsById = new Map(
    constrained.artifacts.map((artifact) => [artifact.id, artifact])
  );

  assert.ok(
    artifactsById.has(SOURCE_ID),
    "required-modality repair may add the required current source"
  );
  assert.equal(
    artifactsById.has("art_ui_states"),
    false,
    "the old question evidence may be replaced by the repair-owned required modality"
  );
  assert.deepEqual(
    artifactsById.get("art_api_contract"),
    sourceApi,
    "an artifact outside the explicit question-reference replacement must be restored byte-for-byte"
  );

  const constrainedUiQuestion = constrained.questions.find(
    (question) => question.id === "q_ui_flow"
  );
  assert.ok(constrainedUiQuestion);
  assert.equal(constrainedUiQuestion.title, sourceUiQuestion.title);
  assert.equal(constrainedUiQuestion.prompt, sourceUiQuestion.prompt);
  assert.deepEqual(constrainedUiQuestion.referencedArtifactIds, [
    SOURCE_ID,
    "art_usage_table",
  ]);
}

function testOverflowRepairOnlyDropsServerClassifiedArtifacts() {
  const source = buildValidAiWorkPackOutput();
  const sourceApi = source.artifacts.find(
    (artifact) => artifact.id === "art_api_contract"
  );
  assert.ok(sourceApi);
  const repaired = clone(source);
  repaired.artifacts = repaired.artifacts.filter(
    (artifact) =>
      artifact.id !== "art_ui_states" && artifact.id !== "art_api_contract"
  );

  const constrained = applyAiWorkPackCandidateEvidenceSimplificationRepair(
    source,
    repaired,
    sourcePlan(["art_ui_states"]),
    [
      {
        code: "CANDIDATE_EVIDENCE_BUDGET_EXCEEDED",
        issueClass: "budget",
        count: source.artifacts.length,
        budgetProfile: "balanced",
        safeMessage: "Candidate-visible evidence exceeds the resolved budget.",
      },
    ]
  ) as AiWorkPackOutput;
  const artifactsById = new Map(
    constrained.artifacts.map((artifact) => [artifact.id, artifact])
  );

  assert.equal(
    artifactsById.has("art_ui_states"),
    false,
    "overflow repair may remove a server-classified optional supporting artifact"
  );
  assert.deepEqual(
    artifactsById.get("art_api_contract"),
    sourceApi,
    "overflow is not blanket authority to discard an unrelated core artifact"
  );
}

function testSharedPointerEnvelopeCannotRewriteP2ArtifactFacts() {
  const source = buildValidAiWorkPackOutput();
  const repaired = clone(source);
  repaired.artifacts = repaired.artifacts.map((artifact) =>
    artifact.id === "art_ui_states"
      ? {
          ...artifact,
          title: "PROVIDER MUTATED TITLE",
          candidateDescription: "PROVIDER INVENTED UNIQUE FACTS",
          content: artifactContent({
            ...artifact.content,
            states: [
              {
                state: "provider_invented_state",
                behavior: "provider invented behavior",
                trigger: null,
              },
            ],
          }),
        }
      : artifact
  );
  repaired.questions = repaired.questions.map((question) => ({
    ...question,
    title: `PROVIDER MUTATED ${question.title}`,
    referencedArtifactIds: [],
  }));

  const constrained = applyAiWorkPackCandidateEvidenceSimplificationRepair(
    source,
    repaired,
    sourcePlan(["art_ui_states"]),
    [
      {
        code: "ARTIFACT_SEMANTIC_REDUNDANCY",
        issueClass: "redundancy",
        artifactId: "art_ui_states",
        relatedArtifactId: "art_usage_table",
        budgetProfile: "balanced",
        overlapRatio: 0.95,
        safeMessage: "Two candidate artifacts are semantically redundant.",
      },
    ],
    { constrainedIssueOwnedEnvelope: true }
  ) as AiWorkPackOutput;

  assert.deepEqual(
    constrained,
    source,
    "a shared pointer envelope must not turn a P2 issue into whole-artifact or question rewrite authority"
  );
}

testRequiredModalityRepairPreservesUnrelatedRawFacts();
testOverflowRepairOnlyDropsServerClassifiedArtifacts();
testSharedPointerEnvelopeCannotRewriteP2ArtifactFacts();
console.log("candidate evidence repair containment tests passed");
