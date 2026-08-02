import assert from "node:assert/strict";

import {
  WORK_PACK_REPAIR_PATCH_VERSION,
  applyWorkPackRepairPatch,
  buildWorkPackRepairIssueFingerprint,
  buildWorkPackRepairPatchIssuedContract,
  buildWorkPackRepairPatchJsonSchema,
  evaluateWorkPackRepairPatchProgress,
  validateWorkPackRepairPatch,
} from "../lib/work-pack-repair-patch";
import {
  buildConcreteLogicalEvidenceChoices,
  type ConcreteLogicalEvidenceChoice,
} from "../lib/logical-evidence-identifier-contract";

const OLD_EVALUATOR_REF = Object.freeze({
  artifactId: "art_4",
  fieldId: "$visibleColumnId",
});
const OLD_FINDING_REF = Object.freeze({
  artifactId: "art_4",
  fieldId: "{{column}}",
});

function tableChoices() {
  return buildConcreteLogicalEvidenceChoices({
    artifactId: "art_4",
    artifactType: "data_table",
    projectedFields: [
      { fieldId: "run_id", semanticType: "observed_table_cell" },
      { fieldId: "environment", semanticType: "observed_table_cell" },
      { fieldId: "api_dock", semanticType: "observed_table_cell" },
      { fieldId: "ws_dock", semanticType: "observed_table_cell" },
      { fieldId: "ui_dock", semanticType: "observed_table_cell" },
      { fieldId: "result", semanticType: "observed_table_cell" },
      { fieldId: "$visibleColumnId", semanticType: "observed_table_cell" },
    ],
  });
}

function issuedContract(
  choices: readonly ConcreteLogicalEvidenceChoice[] = tableChoices()
) {
  return buildWorkPackRepairPatchIssuedContract({
    evaluatorEvidenceReplacements: [
      {
        questionId: "q_1",
        criterionId: "q1_c1",
        oldRef: OLD_EVALUATOR_REF,
        allowedReplacementChoices: choices,
      },
    ],
    expectedFindingEvidenceReplacements: [
      {
        expectedFindingId: "find_1",
        oldRef: OLD_FINDING_REF,
        allowedReplacementChoices: choices,
      },
    ],
  });
}

function providerPatch(input?: {
  evaluatorReplacementRefKeys?: readonly string[];
  findingReplacementRefKeys?: readonly string[];
}) {
  return {
    version: WORK_PACK_REPAIR_PATCH_VERSION,
    evaluatorEvidenceReplacements: [
      {
        questionId: "q_1",
        criterionId: "q1_c1",
        oldRefKey: "art_4:$visibleColumnId",
        replacementRefKeys: [
          ...(input?.evaluatorReplacementRefKeys ?? [
            "art_4:ui_dock",
            "art_4:result",
          ]),
        ],
      },
    ],
    expectedFindingEvidenceReplacements: [
      {
        expectedFindingId: "find_1",
        oldRefKey: "art_4:{{column}}",
        replacementRefKeys: [
          ...(input?.findingReplacementRefKeys ?? ["art_4:result"]),
        ],
      },
    ],
  };
}

function capturedWorkPack() {
  return {
    version: "captured-live-fixture-v1",
    candidateBrief: Object.freeze({
      title: "Rıhtım değişikliği akışında kalıcı doğrulama tasarımı",
      instructions: "API, WebSocket ve UI gözlemlerini karşılaştırın.",
    }),
    durationMinutes: 45,
    role: "Mid QA / Test Automation Engineer",
    sector: "maritime",
    taskClass: "diagnose_investigate",
    artifacts: Object.freeze([
      Object.freeze({ id: "art_1", type: "api_contract", content: {} }),
      Object.freeze({ id: "art_2", type: "logs", content: {} }),
      Object.freeze({ id: "art_3", type: "source_code", content: {} }),
      Object.freeze({ id: "art_4", type: "data_table", content: {} }),
      Object.freeze({ id: "art_5", type: "state_cards", content: {} }),
    ]),
    questions: [
      {
        id: "q_1",
        text: "Koşular arasındaki farkların kök nedenini açıklayın.",
        artifactIds: Object.freeze(["art_1", "art_2", "art_4"]),
        rubricCriteria: [
          {
            id: "q1_c1",
            text: "API, WebSocket ve UI sinyallerini karşılaştırır.",
            evidenceRefs: [
              { artifactId: "art_2", fieldId: "message" },
              { ...OLD_EVALUATOR_REF },
              { artifactId: "art_1", fieldId: "path" },
            ],
            signals: Object.freeze(["cross-channel comparison"]),
          },
          {
            id: "q1_c2",
            text: "Ürün davranışını test davranışından ayırır.",
            evidenceRefs: [
              { artifactId: "art_3", fieldId: "code" },
            ],
          },
        ],
      },
      {
        id: "q_2",
        text: "Kalıcı doğrulama yaklaşımını tasarlayın.",
        artifactIds: Object.freeze(["art_1", "art_3"]),
        rubricCriteria: [
          {
            id: "q2_c1",
            text: "Doğrulama katmanlarını gerekçelendirir.",
            evidenceRefs: [
              { artifactId: "art_1", fieldId: "requestSchema" },
            ],
          },
        ],
      },
    ],
    expectedFindings: [
      {
        id: "find_1",
        text: "UI görünürlüğü ile sonuç arasındaki ilişkiyi bulur.",
        requiredEvidenceRefs: [
          { ...OLD_FINDING_REF },
          { artifactId: "art_2", fieldId: "correlationId" },
        ],
      },
      {
        id: "find_2",
        text: "API sözleşmesi ile otomasyonu bağlar.",
        requiredEvidenceRefs: [
          { artifactId: "art_1", fieldId: "method" },
        ],
      },
    ],
  };
}

function testIssuedContractAndDynamicSchema() {
  const choices = tableChoices();
  assert.deepEqual(
    choices.map((choice) => choice.refKey),
    [
      "art_4:run_id",
      "art_4:environment",
      "art_4:api_dock",
      "art_4:ws_dock",
      "art_4:ui_dock",
      "art_4:result",
    ]
  );

  const contract = issuedContract(choices);
  assert.deepEqual(
    contract.evaluatorEvidenceReplacements[0].allowedReplacementRefKeys,
    choices.map((choice) => choice.refKey)
  );

  const schema = buildWorkPackRepairPatchJsonSchema(contract) as {
    additionalProperties: boolean;
    properties: {
      evaluatorEvidenceReplacements: {
        minItems: number;
        maxItems: number;
        items: {
          additionalProperties: boolean;
          properties: {
            questionId: { enum: string[] };
            criterionId: { enum: string[] };
            oldRefKey: { enum: string[] };
            replacementRefKeys: {
              items: { enum: string[] };
            };
          };
        };
      };
    };
  };
  const evaluatorSchema = schema.properties.evaluatorEvidenceReplacements;
  assert.equal(schema.additionalProperties, false);
  assert.equal(evaluatorSchema.minItems, 1);
  assert.equal(evaluatorSchema.maxItems, 1);
  assert.equal(evaluatorSchema.items.additionalProperties, false);
  assert.deepEqual(evaluatorSchema.items.properties.questionId.enum, ["q_1"]);
  assert.deepEqual(evaluatorSchema.items.properties.criterionId.enum, ["q1_c1"]);
  assert.deepEqual(evaluatorSchema.items.properties.oldRefKey.enum, [
    "art_4:$visibleColumnId",
  ]);
  assert.deepEqual(
    evaluatorSchema.items.properties.replacementRefKeys.items.enum,
    choices.map((choice) => choice.refKey)
  );
  assert.equal(
    evaluatorSchema.items.properties.replacementRefKeys.items.enum.includes(
      "art_4:$visibleColumnId"
    ),
    false
  );
  assert.equal(
    evaluatorSchema.items.properties.replacementRefKeys.items.enum.includes(
      "art_4:not_a_column"
    ),
    false
  );

  const mutableChoice = {
    ...choices[0],
    sourcePaths: [...choices[0].sourcePaths],
  };
  const snapshottedContract = buildWorkPackRepairPatchIssuedContract({
    evaluatorEvidenceReplacements: [
      {
        questionId: "q_snapshot",
        criterionId: "c_snapshot",
        oldRef: OLD_EVALUATOR_REF,
        allowedReplacementChoices: [mutableChoice],
      },
    ],
  });
  mutableChoice.artifactId = "provider_mutation";
  mutableChoice.fieldId = "provider_mutation";
  mutableChoice.refKey = "provider_mutation:provider_mutation";
  mutableChoice.sourcePaths.push("provider_mutation");
  assert.deepEqual(
    snapshottedContract.evaluatorEvidenceReplacements[0]
      .allowedReplacementChoices[0],
    choices[0]
  );
}

function testServerValidationAndCanonicalOrdering() {
  const contract = issuedContract();
  const validated = validateWorkPackRepairPatch(
    providerPatch({
      evaluatorReplacementRefKeys: [
        "art_4:result",
        "art_4:ui_dock",
        "art_4:result",
      ],
      findingReplacementRefKeys: [
        "art_4:result",
        "art_4:ui_dock",
        "art_4:ui_dock",
      ],
    }),
    contract
  );
  assert.equal(validated.ok, true);
  if (!validated.ok) return;
  assert.deepEqual(
    validated.patch.evaluatorEvidenceReplacements[0].replacementRefKeys,
    ["art_4:ui_dock", "art_4:result"]
  );
  assert.deepEqual(
    validated.patch.expectedFindingEvidenceReplacements[0].replacementRefKeys,
    ["art_4:ui_dock", "art_4:result"]
  );

  const unrelatedMutation = {
    ...providerPatch(),
    candidateBrief: { title: "provider mutation" },
  };
  const unrelatedRejected = validateWorkPackRepairPatch(
    unrelatedMutation,
    contract
  );
  assert.equal(unrelatedRejected.ok, false);
  if (!unrelatedRejected.ok) {
    assert.equal(unrelatedRejected.code, "REPAIR_PATCH_REFERENCE_NOT_ALLOWED");
    assert.equal(unrelatedRejected.reason, "schema_invalid");
  }

  const unlisted = providerPatch({
    evaluatorReplacementRefKeys: ["art_4:not_a_column"],
  });
  const unlistedRejected = validateWorkPackRepairPatch(unlisted, contract);
  assert.equal(unlistedRejected.ok, false);
  if (!unlistedRejected.ok) {
    assert.equal(unlistedRejected.code, "REPAIR_PATCH_REFERENCE_NOT_ALLOWED");
    assert.equal(unlistedRejected.reason, "replacement_not_allowed");
  }

  const wrongTarget = providerPatch();
  wrongTarget.evaluatorEvidenceReplacements[0].criterionId = "q1_c2";
  const wrongTargetRejected = validateWorkPackRepairPatch(
    wrongTarget,
    contract
  );
  assert.equal(wrongTargetRejected.ok, false);
  if (!wrongTargetRejected.ok) {
    assert.equal(wrongTargetRejected.reason, "patch_target_not_issued");
  }

  const missingTarget = providerPatch();
  missingTarget.evaluatorEvidenceReplacements = [];
  const missingTargetRejected = validateWorkPackRepairPatch(
    missingTarget,
    contract
  );
  assert.equal(missingTargetRejected.ok, false);
  if (!missingTargetRejected.ok) {
    assert.equal(missingTargetRejected.reason, "issued_replacement_missing");
  }

  const duplicateTarget = providerPatch();
  duplicateTarget.evaluatorEvidenceReplacements.push({
    ...duplicateTarget.evaluatorEvidenceReplacements[0],
    replacementRefKeys: ["art_4:run_id"],
  });
  const duplicateTargetRejected = validateWorkPackRepairPatch(
    duplicateTarget,
    contract
  );
  assert.equal(duplicateTargetRejected.ok, false);
  if (!duplicateTargetRejected.ok) {
    assert.equal(duplicateTargetRejected.reason, "duplicate_patch_target");
  }
}

function testIssueOwnedAtomicMergeAndStableOutput() {
  const contract = issuedContract();
  const source = capturedWorkPack();
  const patchA = providerPatch({
    evaluatorReplacementRefKeys: ["art_4:result", "art_4:ui_dock"],
    findingReplacementRefKeys: ["art_4:result", "art_4:ui_dock"],
  });
  const patchB = providerPatch({
    evaluatorReplacementRefKeys: [
      "art_4:ui_dock",
      "art_4:result",
      "art_4:ui_dock",
    ],
    findingReplacementRefKeys: ["art_4:ui_dock", "art_4:result"],
  });
  const appliedA = applyWorkPackRepairPatch({
    workPack: source,
    contract,
    patch: patchA,
  });
  const appliedB = applyWorkPackRepairPatch({
    workPack: source,
    contract,
    patch: patchB,
  });
  assert.equal(appliedA.ok, true);
  assert.equal(appliedB.ok, true);
  if (!appliedA.ok || !appliedB.ok) return;

  assert.equal(JSON.stringify(appliedA.workPack), JSON.stringify(appliedB.workPack));
  assert.equal(appliedA.appliedReplacementCount, 2);
  assert.equal(appliedA.changedReferenceOwnerCount, 2);
  assert.deepEqual(
    appliedA.workPack.questions[0].rubricCriteria[0].evidenceRefs,
    [
      { artifactId: "art_2", fieldId: "message" },
      { artifactId: "art_4", fieldId: "ui_dock" },
      { artifactId: "art_4", fieldId: "result" },
      { artifactId: "art_1", fieldId: "path" },
    ]
  );
  assert.deepEqual(
    appliedA.workPack.expectedFindings[0].requiredEvidenceRefs,
    [
      { artifactId: "art_4", fieldId: "ui_dock" },
      { artifactId: "art_4", fieldId: "result" },
      { artifactId: "art_2", fieldId: "correlationId" },
    ]
  );

  assert.strictEqual(appliedA.workPack.candidateBrief, source.candidateBrief);
  assert.strictEqual(appliedA.workPack.artifacts, source.artifacts);
  assert.strictEqual(appliedA.workPack.questions[1], source.questions[1]);
  assert.strictEqual(
    appliedA.workPack.questions[0].rubricCriteria[1],
    source.questions[0].rubricCriteria[1]
  );
  assert.strictEqual(
    appliedA.workPack.expectedFindings[1],
    source.expectedFindings[1]
  );
  assert.equal(appliedA.workPack.durationMinutes, 45);
  assert.equal(appliedA.workPack.role, source.role);
  assert.equal(appliedA.workPack.sector, source.sector);
  assert.equal(appliedA.workPack.taskClass, source.taskClass);
  assert.equal(JSON.stringify(appliedA.workPack).includes("$visibleColumnId"), false);
  assert.equal(JSON.stringify(appliedA.workPack).includes("{{column}}"), false);

  const rejected = applyWorkPackRepairPatch({
    workPack: source,
    contract,
    patch: { ...patchA, durationMinutes: 90 },
  });
  assert.equal(rejected.ok, false);
  if (!rejected.ok) {
    assert.equal(rejected.code, "REPAIR_PATCH_REFERENCE_NOT_ALLOWED");
    assert.equal(rejected.reason, "schema_invalid");
    assert.strictEqual(rejected.workPack, source);
  }
}

function testExactOldReferenceMatchingAndNoProgress() {
  const contract = issuedContract();
  const missing = capturedWorkPack();
  missing.questions[0].rubricCriteria[0].evidenceRefs[1] = {
    artifactId: "art_4",
    fieldId: "run_id",
  };
  const missingResult = applyWorkPackRepairPatch({
    workPack: missing,
    contract,
    patch: providerPatch(),
  });
  assert.equal(missingResult.ok, false);
  if (!missingResult.ok) {
    assert.equal(missingResult.code, "REPAIR_PATCH_REFERENCE_NOT_ALLOWED");
    assert.equal(missingResult.reason, "old_reference_not_found");
    assert.strictEqual(missingResult.workPack, missing);
  }

  const ambiguous = capturedWorkPack();
  ambiguous.questions[0].rubricCriteria[0].evidenceRefs.push({
    ...OLD_EVALUATOR_REF,
  });
  const ambiguousResult = applyWorkPackRepairPatch({
    workPack: ambiguous,
    contract,
    patch: providerPatch(),
  });
  assert.equal(ambiguousResult.ok, false);
  if (!ambiguousResult.ok) {
    assert.equal(ambiguousResult.code, "REPAIR_PATCH_REFERENCE_NOT_ALLOWED");
    assert.equal(ambiguousResult.reason, "old_reference_ambiguous");
    assert.strictEqual(ambiguousResult.workPack, ambiguous);
  }

  const choices = tableChoices();
  const noProgressContract = buildWorkPackRepairPatchIssuedContract({
    evaluatorEvidenceReplacements: [
      {
        questionId: "q_same",
        criterionId: "c_same",
        oldRef: { artifactId: "art_4", fieldId: "result" },
        allowedReplacementChoices: choices,
      },
    ],
  });
  const noProgressWorkPack = {
    questions: [
      {
        id: "q_same",
        rubricCriteria: [
          {
            id: "c_same",
            evidenceRefs: [{ artifactId: "art_4", fieldId: "result" }],
          },
        ],
      },
    ],
    expectedFindings: [],
  };
  const noProgressResult = applyWorkPackRepairPatch({
    workPack: noProgressWorkPack,
    contract: noProgressContract,
    patch: {
      version: WORK_PACK_REPAIR_PATCH_VERSION,
      evaluatorEvidenceReplacements: [
        {
          questionId: "q_same",
          criterionId: "c_same",
          oldRefKey: "art_4:result",
          replacementRefKeys: ["art_4:result"],
        },
      ],
      expectedFindingEvidenceReplacements: [],
    },
  });
  assert.equal(noProgressResult.ok, false);
  if (!noProgressResult.ok) {
    assert.equal(noProgressResult.code, "REPAIR_PATCH_NO_PROGRESS");
    assert.equal(noProgressResult.reason, "old_reference_retained");
    assert.strictEqual(noProgressResult.workPack, noProgressWorkPack);
  }
}

function testIssuedContractRejectsForgedOrEmptyChoices() {
  const choices = tableChoices();
  assert.throws(
    () =>
      buildWorkPackRepairPatchIssuedContract({
        evaluatorEvidenceReplacements: [
          {
            questionId: "q_1",
            criterionId: "q1_c1",
            oldRef: OLD_EVALUATOR_REF,
            allowedReplacementChoices: [
              { ...choices[0], refKey: "art_4:forged" },
            ],
          },
        ],
      }),
    /refKey does not match/u
  );
  assert.throws(
    () =>
      buildWorkPackRepairPatchIssuedContract({
        evaluatorEvidenceReplacements: [
          {
            questionId: "q_1",
            criterionId: "q1_c1",
            oldRef: OLD_EVALUATOR_REF,
            allowedReplacementChoices: [],
          },
        ],
      }),
    /at least one concrete replacement/u
  );
  assert.throws(
    () =>
      buildWorkPackRepairPatchIssuedContract({
        evaluatorEvidenceReplacements: [
          {
            questionId: "q_1",
            criterionId: "q1_c1",
            oldRef: OLD_EVALUATOR_REF,
            oldRefKey: "art_4:different",
            allowedReplacementChoices: choices,
          },
        ],
      }),
    /oldRefKey does not match/u
  );
}

function testStrictIssueProgressGate() {
  const targetedIssue = {
    issueCode: "EVALUATOR_EVIDENCE_PLACEHOLDER_ID",
    questionId: "q_1",
    criterionId: "q1_c1",
    artifactId: "art_4",
    fieldId: "$visibleColumnId",
    severity: "fatal" as const,
  };
  const unrelatedIssue = {
    issueCode: "CANDIDATE_FILLER_PATH",
    artifactId: "art_5",
    fieldId: "device",
    severity: "warning" as const,
  };
  const targetedFingerprint = buildWorkPackRepairIssueFingerprint(targetedIssue);
  assert.equal(
    targetedFingerprint,
    JSON.stringify([
      "EVALUATOR_EVIDENCE_PLACEHOLDER_ID",
      "q_1",
      "q1_c1",
      "",
      "art_4",
      "$visibleColumnId",
    ])
  );

  const progress = evaluateWorkPackRepairPatchProgress({
    before: [targetedIssue, unrelatedIssue],
    after: [unrelatedIssue],
    targetedFingerprints: [targetedFingerprint],
  });
  assert.deepEqual(progress, {
    ok: true,
    progress: "PARTIAL",
    beforeIssueCount: 2,
    afterIssueCount: 1,
    resolvedIssueCount: 1,
    remainingIssueCount: 1,
    introducedIssueCount: 0,
    resolvedFingerprints: [targetedFingerprint],
    remainingFingerprints: [
      buildWorkPackRepairIssueFingerprint(unrelatedIssue),
    ],
    introducedFingerprints: [],
  });

  const retained = evaluateWorkPackRepairPatchProgress({
    before: [targetedIssue, unrelatedIssue],
    after: [targetedIssue, unrelatedIssue],
    targetedFingerprints: [targetedFingerprint],
  });
  assert.equal(retained.ok, false);
  if (!retained.ok) {
    assert.equal(retained.code, "REPAIR_PATCH_NO_PROGRESS");
    assert.equal(retained.reason, "no_original_issue_resolved");
    assert.equal(retained.progress, "NONE");
  }

  const newFatalIssue = {
    issueCode: "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND",
    expectedFindingId: "find_2",
    artifactId: "art_3",
    fieldId: "missing",
    severity: "fatal" as const,
  };
  const newFatal = evaluateWorkPackRepairPatchProgress({
    before: [targetedIssue, unrelatedIssue],
    after: [unrelatedIssue, newFatalIssue],
    targetedFingerprints: [targetedFingerprint],
  });
  assert.equal(newFatal.ok, false);
  if (!newFatal.ok) {
    assert.equal(newFatal.reason, "introduced_hard_blocker");
  }

  const lowerSeverityReplacementIssue = {
    issueCode: "NEW_WARNING",
    artifactId: "art_3",
    fieldId: "code",
    severity: "warning" as const,
  };
  const sameIssueCount = evaluateWorkPackRepairPatchProgress({
    before: [targetedIssue, unrelatedIssue],
    after: [unrelatedIssue, lowerSeverityReplacementIssue],
    targetedFingerprints: [targetedFingerprint],
  });
  assert.equal(sameIssueCount.ok, true);
  if (sameIssueCount.ok) {
    assert.equal(sameIssueCount.progress, "PARTIAL");
    assert.equal(sameIssueCount.resolvedIssueCount, 1);
    assert.equal(sameIssueCount.remainingIssueCount, 1);
    assert.equal(sameIssueCount.introducedIssueCount, 1);
  }
}

testIssuedContractAndDynamicSchema();
testServerValidationAndCanonicalOrdering();
testIssueOwnedAtomicMergeAndStableOutput();
testExactOldReferenceMatchingAndNoProgress();
testIssuedContractRejectsForgedOrEmptyChoices();
testStrictIssueProgressGate();

console.log("work-pack repair patch tests passed");
