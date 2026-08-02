import assert from "node:assert/strict";
import {
  EVALUATOR_INTEGRITY_VERSION,
  buildCandidateEvidenceIndex,
  resolveCandidateEvidenceRef,
  stableDedupeEvaluatorStrings,
  validateEvaluatorEvidenceContract,
  validateExpectedFindingEvidence,
  validateQuestionRubricEvidence,
  validateQuestionRubricSpecificity,
  validateRubricCriterionSignals,
  type CandidateEvidenceIndexInput,
  type EvaluatorIntegrityIssue,
  type EvaluatorQuestionRubric,
  type EvaluatorRubricCriterion,
} from "../lib/evaluator-integrity";

function issueCodes(value: { issues: readonly EvaluatorIntegrityIssue[] }) {
  return value.issues.map((issue) => issue.code);
}

function criterion(
  overrides: Partial<EvaluatorRubricCriterion> = {}
): EvaluatorRubricCriterion {
  return {
    id: "C1",
    capabilityId: "accessibility",
    evidenceRefs: [{ artifactId: "A_SCREEN", fieldId: "visibleElements" }],
    strongSignal:
      "Aday farklı accessibility kanallarını birlikte değerlendirir.",
    weakSignal:
      "Aday genel bir erişilebilirlik yorumu yapar fakat artifact kanıtı göstermez.",
    disqualifyingError:
      "Aday yalnızca renk farkına dayanarak kesin erişilebilirlik sonucuna varır.",
    ...overrides,
  };
}

function testStableEvaluatorStringDedupe() {
  assert.equal(EVALUATOR_INTEGRITY_VERSION, "evaluator-integrity-v1");
  assert.deepEqual(
    stableDedupeEvaluatorStrings([
      "  Kanıtla doğrula. ",
      "kanıtla doğrula!",
      "Farklı hipotez kabul edilir",
      "farklı   hipotez kabul edilir.",
      "Başka ve semantik olarak farklı bir alternatif",
    ]),
    [
      "Kanıtla doğrula.",
      "Farklı hipotez kabul edilir",
      "Başka ve semantik olarak farklı bir alternatif",
    ]
  );
}

function testGenericFieldsArrayNeverCreatesEvidence() {
  const index = buildCandidateEvidenceIndex({
    artifacts: [
      {
        id: "A_GENERIC",
        type: "screen_mock",
        content: {
          fields: ["fabricated_field"],
          visibleElements: ["Observed berth label"],
        },
      },
    ],
  });
  const fields = index.artifactsById.get("A_GENERIC")?.projectedFieldIds;
  assert.equal(fields?.has("fields"), false);
  assert.equal(fields?.has("visibleElements"), true);
}

function testRubricContradictionMatrix() {
  const exact = validateRubricCriterionSignals(
    criterion({
      strongSignal: "Aday yalnız renk üzerinden değerlendirme yapmaz.",
      disqualifyingError: "Aday yalnız renk üzerinden değerlendirme yapmaz!",
    })
  );
  assert.ok(issueCodes(exact).includes("EVALUATOR_RUBRIC_DUPLICATE_SIGNAL"));
  assert.ok(issueCodes(exact).includes("EVALUATOR_RUBRIC_CONTRADICTION"));

  const reorderedHighOverlap = validateRubricCriterionSignals(
    criterion({
      strongSignal:
        "Aday correlation ID timestamp artifact evidence ile state geçişini açıklar.",
      disqualifyingError:
        "Aday state geçişini timestamp correlation ID ve artifact evidence ile açıklar.",
    })
  );
  assert.ok(
    issueCodes(reorderedHighOverlap).includes(
      "EVALUATOR_RUBRIC_CONTRADICTION"
    )
  );

  const validOpposite = validateRubricCriterionSignals(
    criterion({
      strongSignal:
        "Aday farklı accessibility kanallarını birlikte değerlendirir.",
      disqualifyingError: "Aday yalnızca renk farkına dayanır.",
    })
  );
  assert.equal(validOpposite.ok, true);

  const validWeak = validateRubricCriterionSignals(
    criterion({
      strongSignal: "Aday artifact kanıtı gösterir.",
      weakSignal:
        "Aday genel yorum yapar fakat artifact kanıtı göstermez.",
      disqualifyingError:
        "Aday candidate-visible materyalle çelişen tamamlanmış çözüm sonucu uydurur.",
    })
  );
  assert.equal(validWeak.ok, true);

  const punctuationDuplicate = validateRubricCriterionSignals(
    criterion({
      strongSignal: "Aday artifact kanıtı gösterir.",
      weakSignal: " aday artifact kanıtı gösterir! ",
    })
  );
  assert.ok(
    punctuationDuplicate.issues.some(
      (issue) =>
        issue.code === "EVALUATOR_RUBRIC_DUPLICATE_SIGNAL" &&
        issue.signalPair === "strong_weak"
    )
  );

  const doubleNegativeSamePositive = validateRubricCriterionSignals(
    criterion({
      strongSignal:
        "Erişilebilirlik riskini yalnız renk üzerinden okumaması.",
      disqualifyingError:
        "Erişilebilirlik riskini yalnızca renk ile sınırlı görmemek.",
    })
  );
  assert.ok(
    issueCodes(doubleNegativeSamePositive).includes(
      "EVALUATOR_DISQUALIFIER_POLARITY_INVALID"
    )
  );
  assert.ok(
    issueCodes(doubleNegativeSamePositive).includes(
      "EVALUATOR_RUBRIC_CONTRADICTION"
    )
  );

  const negatedRewardedBehavior = validateRubricCriterionSignals(
    criterion({
      strongSignal: "Aday artifact kanıtı gösterir.",
      disqualifyingError: "Aday artifact kanıtı göstermez.",
    })
  );
  assert.ok(
    issueCodes(negatedRewardedBehavior).includes(
      "EVALUATOR_DISQUALIFIER_POLARITY_INVALID"
    )
  );

  const sharedDomainDifferentBehavior = validateRubricCriterionSignals(
    criterion({
      strongSignal:
        "Aday erişilebilirlik kanıtını artifact referansıyla doğrular.",
      disqualifyingError:
        "Aday hazır olmayan erişilebilirlik test sonucunu çalıştırılmış gibi sunar.",
    })
  );
  assert.equal(sharedDomainDifferentBehavior.ok, true);
}

function candidateProjectionFixture(): CandidateEvidenceIndexInput {
  return {
    artifacts: [
      {
        id: "A_SCREEN",
        type: "screen_mock",
        candidateVisible: true,
        content: {
          kind: "screen_mock",
          screenName: "Operations",
          visibleElements: ["Status: DELAYED", "aria-expanded=false"],
        },
      },
      {
        id: "A_TABLE",
        type: "data_table",
        candidateVisible: true,
        content: {
          kind: "table",
          tableName: "operations",
          columns: [
            { id: "timestamp", label: "Timestamp" },
            { id: "status", label: "Status" },
          ],
          rows: [
            {
              cells: [
                { columnId: "timestamp", cellValue: "10:14:08" },
                { columnId: "status", cellValue: "DELAYED" },
              ],
            },
          ],
        },
      },
      {
        id: "A_SOURCE",
        type: "source_code",
        candidateVisible: true,
        content: {
          kind: "source_code",
          language: "typescript",
          code: "export const status = current.status;",
        },
      },
      {
        id: "A_STATE",
        type: "state_cards",
        candidateVisible: true,
        content: {
          kind: "state_cards",
          stateCards: [
            {
              stateName: "Refresh",
              platform: "tablet",
              currentBehavior: "Panel remains closed after refresh.",
            },
          ],
        },
      },
      {
        id: "A_HIDDEN",
        type: "logs",
        candidateVisible: false,
        content: {
          kind: "logs",
          logLines: [{ message: "hidden trace", trigger: "refresh" }],
        },
      },
    ],
    questions: [
      {
        id: "Q_STATE",
        referencedArtifactIds: ["A_STATE", "A_TABLE"],
      },
      {
        id: "Q_SOURCE",
        referencedArtifactIds: ["A_SOURCE"],
      },
      {
        id: "Q_SCREEN",
        referencedArtifactIds: ["A_SCREEN"],
      },
    ],
  };
}

function validQuestion(
  overrides: Partial<EvaluatorQuestionRubric> = {}
): EvaluatorQuestionRubric {
  return {
    answerSectionId: "Q_STATE",
    measuredCapabilityIds: ["state_management"],
    referencedArtifactIds: ["A_STATE", "A_TABLE"],
    criteria: [
      criterion({
        id: "C_STATE",
        capabilityId: "state_management",
        evidenceRefs: [
          { artifactId: "A_STATE", fieldId: "currentBehavior" },
        ],
        strongSignal:
          "Aday mevcut state davranışını artifact timestamp bağlamıyla açıklar.",
        weakSignal: "Aday state adını tekrarlar fakat davranışı kanıtlamaz.",
        disqualifyingError:
          "Aday candidate evidence ile çelişen post-fix state sonucu uydurur.",
      }),
    ],
    ...overrides,
  };
}

function testCandidateProjectedEvidenceMatrix() {
  const index = buildCandidateEvidenceIndex(candidateProjectionFixture());

  assert.equal(
    resolveCandidateEvidenceRef(index, {
      artifactId: "A_STATE",
      fieldId: "currentBehavior",
    }).ok,
    true,
    "projected state currentBehavior is valid"
  );
  assert.equal(
    resolveCandidateEvidenceRef(index, {
      artifactId: "A_SOURCE",
      fieldId: "code",
    }).ok,
    true,
    "projected source code body is valid"
  );

  for (const ref of [
    { artifactId: "A_STATE", fieldId: "trigger" },
    { artifactId: "A_STATE", fieldId: "userImpact" },
    { artifactId: "A_TABLE", fieldId: "severity" },
  ]) {
    const resolution = resolveCandidateEvidenceRef(index, ref);
    assert.equal(resolution.ok, false);
    if (!resolution.ok) {
      assert.equal(resolution.issue.code, "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND");
    }
  }

  const hidden = resolveCandidateEvidenceRef(index, {
    artifactId: "A_HIDDEN",
    fieldId: "trigger",
  });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) {
    assert.equal(
      hidden.issue.code,
      "EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE"
    );
  }

  const valid = validateQuestionRubricEvidence({
    index,
    question: validQuestion(),
  });
  assert.equal(valid.ok, true);

  const notReferenced = validateQuestionRubricEvidence({
    index,
    question: validQuestion({
      criteria: [
        criterion({
          id: "C_WRONG_LINK",
          capabilityId: "state_management",
          evidenceRefs: [{ artifactId: "A_SOURCE", fieldId: "code" }],
        }),
      ],
    }),
  });
  assert.ok(
    issueCodes(notReferenced).includes(
      "EVALUATOR_EVIDENCE_NOT_REFERENCED_BY_QUESTION"
    )
  );

  const capabilityMismatch = validateQuestionRubricEvidence({
    index,
    question: validQuestion({
      criteria: [
        criterion({
          id: "C_CAPABILITY",
          capabilityId: "accessibility",
          evidenceRefs: [
            { artifactId: "A_STATE", fieldId: "currentBehavior" },
          ],
        }),
      ],
    }),
  });
  assert.ok(
    issueCodes(capabilityMismatch).includes(
      "EVALUATOR_RUBRIC_CAPABILITY_MISMATCH"
    )
  );

  const validFinding = validateExpectedFindingEvidence({
    index,
    expectedFinding: {
      id: "F_VALID",
      requiredEvidenceRefs: [
        { artifactId: "A_TABLE", fieldId: "status" },
        { artifactId: "A_SOURCE", fieldId: "code" },
      ],
    },
  });
  assert.equal(validFinding.ok, true);

  const unsupportedFinding = validateExpectedFindingEvidence({
    index,
    expectedFinding: {
      id: "F_TRIGGER",
      requiredEvidenceRefs: [
        { artifactId: "A_STATE", fieldId: "trigger" },
      ],
    },
  });
  assert.ok(
    issueCodes(unsupportedFinding).includes(
      "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND"
    )
  );
  assert.ok(
    issueCodes(unsupportedFinding).includes(
      "EVALUATOR_EXPECTED_FINDING_UNSUPPORTED"
    )
  );
}

function testQuestionSpecificity() {
  const q1 = validQuestion({
    answerSectionId: "Q_SCREEN",
    measuredCapabilityIds: ["responsive_design"],
    referencedArtifactIds: ["A_SCREEN"],
    criteria: [
      criterion({
        id: "C_SCREEN",
        capabilityId: "responsive_design",
        evidenceRefs: [
          { artifactId: "A_SCREEN", fieldId: "visibleElements" },
        ],
      }),
    ],
  });
  const q2 = validQuestion({
    answerSectionId: "Q_SOURCE",
    measuredCapabilityIds: ["frontend_testing"],
    referencedArtifactIds: ["A_SOURCE"],
    criteria: [
      criterion({
        id: "C_SOURCE",
        capabilityId: "frontend_testing",
        evidenceRefs: [{ artifactId: "A_SOURCE", fieldId: "code" }],
        strongSignal: "Aday mevcut kaynak davranışını test hipotezine bağlar.",
      }),
    ],
  });
  const q3 = validQuestion();
  assert.equal(validateQuestionRubricSpecificity([q1, q2, q3]).ok, true);

  const globalCriterion = criterion({
    id: "GLOBAL",
    capabilityId: "shared_capability",
    evidenceRefs: [{ artifactId: "A_SCREEN", fieldId: "visibleElements" }],
  });
  const copied = validateQuestionRubricSpecificity(
    ["Q1", "Q2", "Q3"].map((answerSectionId) => ({
      answerSectionId,
      measuredCapabilityIds: ["shared_capability"],
      referencedArtifactIds: ["A_SCREEN"],
      criteria: [globalCriterion],
    }))
  );
  assert.equal(copied.ok, false);
  assert.equal(
    copied.issues.filter(
      (issue) => issue.code === "EVALUATOR_RUBRIC_NOT_QUESTION_SPECIFIC"
    ).length,
    3
  );
}

function testCombinedEvidenceContract() {
  const index = buildCandidateEvidenceIndex(candidateProjectionFixture());
  const result = validateEvaluatorEvidenceContract({
    index,
    questions: [
      validQuestion(),
      validQuestion({
        answerSectionId: "Q_SOURCE",
        measuredCapabilityIds: ["source_review"],
        referencedArtifactIds: ["A_SOURCE"],
        criteria: [
          criterion({
            id: "C_SOURCE",
            capabilityId: "source_review",
            evidenceRefs: [{ artifactId: "A_SOURCE", fieldId: "code" }],
            strongSignal:
              "Aday mevcut source code davranışını gözlemlenebilir kanıtla açıklar.",
          }),
        ],
      }),
    ],
    expectedFindings: [
      {
        id: "F_INVALID",
        requiredEvidenceRefs: [
          { artifactId: "A_STATE", fieldId: "userImpact" },
        ],
      },
    ],
  });
  assert.equal(result.ok, false);
  assert.ok(
    issueCodes(result).includes("EVALUATOR_EXPECTED_FINDING_UNSUPPORTED")
  );
  assert.doesNotMatch(JSON.stringify(result.issues), /Panel remains closed/);

  const duplicateCriterionId = validateEvaluatorEvidenceContract({
    index,
    questions: [
      validQuestion({
        criteria: [criterion({ id: "PACKAGE_DUPLICATE" })],
      }),
      validQuestion({
        answerSectionId: "Q_SOURCE",
        measuredCapabilityIds: ["source_review"],
        referencedArtifactIds: ["A_SOURCE"],
        criteria: [
          criterion({
            id: "PACKAGE_DUPLICATE",
            capabilityId: "source_review",
            evidenceRefs: [{ artifactId: "A_SOURCE", fieldId: "code" }],
            strongSignal:
              "Aday mevcut source code davranışını test edilebilir bir hipoteze bağlar.",
          }),
        ],
      }),
    ],
    expectedFindings: [],
  });
  assert.ok(
    issueCodes(duplicateCriterionId).includes(
      "EVALUATOR_RUBRIC_CRITERION_ID_DUPLICATE"
    )
  );

  const crossCriterionContradiction = validateEvaluatorEvidenceContract({
    index,
    questions: [
      validQuestion(),
      validQuestion({
        answerSectionId: "Q_SOURCE",
        measuredCapabilityIds: ["source_review"],
        referencedArtifactIds: ["A_SOURCE"],
        criteria: [
          criterion({
            id: "C_CROSS_SECTION_FAILURE",
            capabilityId: "source_review",
            evidenceRefs: [{ artifactId: "A_SOURCE", fieldId: "code" }],
            strongSignal:
              "Aday source code davranışını test edilebilir hipoteze bağlar.",
            disqualifyingError: validQuestion().criteria[0].strongSignal,
          }),
        ],
      }),
    ],
    expectedFindings: [],
  });
  assert.ok(
    issueCodes(crossCriterionContradiction).includes(
      "EVALUATOR_RUBRIC_CONTRADICTION"
    )
  );
}

testStableEvaluatorStringDedupe();
testGenericFieldsArrayNeverCreatesEvidence();
testRubricContradictionMatrix();
testCandidateProjectedEvidenceMatrix();
testQuestionSpecificity();
testCombinedEvidenceContract();

console.log("evaluator integrity tests passed");
