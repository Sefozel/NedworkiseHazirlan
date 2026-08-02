import assert from "node:assert/strict";
import {
  ASSESSMENT_WORK_MODE_IDS,
  resolveAssessmentTaskClass,
  resolveAssessmentWorkModes,
  type AssessmentWorkModeId,
  type AssessmentWorkModeResolverInput,
} from "../lib/assessment-work-mode-resolver";

function main() {
  assertApproachIdPrecedence();
  assertTaskClassPrecedence();
  assertWeightedEvidencePrecedence();
  assertQuestionPhaseTieBreakingAndFallback();
  assertWeakScenarioThenSkillsThenFallback();
  assertStableUniqueSecondaries();
  assertRequestedRegressionMatrix();
  assertCanonicalTaskClassPrecedence();

  console.log("assessment work-mode precedence tests passed");
}

function assertCanonicalTaskClassPrecedence() {
  assert.deepEqual(
    resolveAssessmentTaskClass({
      evaluationApproach: {
        id: "code_review",
        taskClass: "review_critique_validate",
      },
      selectedScenarioSnapshot: { taskClass: "diagnose_investigate" },
      candidateTask: "Yeni bileşeni uygulayın.",
    }),
    {
      taskClass: "review_critique_validate",
      source: "approved_evaluation_approach",
    }
  );
  assert.deepEqual(
    resolveAssessmentTaskClass({
      selectedScenarioSnapshot: { taskClass: "transform_edit" },
      candidateTask: "Kök nedeni teşhis edin.",
    }),
    {
      taskClass: "transform_edit",
      source: "selected_scenario_snapshot",
    }
  );
  assert.deepEqual(
    resolveAssessmentTaskClass({
      candidateTask: "Hatanın kök nedenini teşhis edin.",
    }),
    {
      taskClass: "diagnose_investigate",
      source: "shared_work_mode_resolver",
    }
  );
  assert.deepEqual(
    resolveAssessmentTaskClass({
      candidateTask: "Rewrite the supplied material.",
    }),
    {
      taskClass: "transform_edit",
      source: "legacy_inference",
    }
  );
}

function assertApproachIdPrecedence() {
  const expectedPrimaryByApproach: Record<string, AssessmentWorkModeId> = {
    code_review: "review",
    debugging_root_cause: "diagnose",
    feature_design: "design",
    end_to_end_implementation: "implement",
    sql_data_analysis: "analyze",
    data_quality_pipeline_case: "diagnose",
    test_design_automation: "test",
    ai_llm_workflow_evaluation: "review",
    system_design_tradeoff: "design",
    incident_reliability_analysis: "diagnose",
    security_threat_assessment: "review",
    integration_implementation_troubleshooting: "diagnose",
    product_technical_case: "design",
    live_followup_validation: "review",
  };

  for (const [id, expectedPrimary] of Object.entries(
    expectedPrimaryByApproach
  )) {
    const resolved = resolveAssessmentWorkModes({
      evaluationApproach: {
        id,
        taskClass: "transform_edit",
      },
      candidateTask:
        "Debug, implement, review, design, analyze and validate the current system.",
      expectedDeliverables: ["Test plan", "Implementation patch"],
      questionPhases: ["validation", "implementation"],
      scenarioFormat: "feature_implementation",
      scenarioType: "test and debugging",
      packageTitle: "Design review package",
      testedSkills: ["Testing", "Debugging", "Implementation"],
    });
    assert.equal(resolved.primary, expectedPrimary, id);
  }

  const maviInput: AssessmentWorkModeResolverInput = {
    evaluationApproach: {
      id: "code_review",
      taskClass: "review_critique_validate",
    },
    candidateTask:
      "Mevcut React source code uygulamasını inceleyip riskleri, düzeltmeleri ve test stratejisini açıklayın.",
    expectedDeliverables: [
      "Önerilen implementation patch",
      "Validation ve test planı",
    ],
    questionPhases: ["analysis", "validation"],
    scenarioFormat: "FEATURE_IMPLEMENTATION",
    scenarioType: "Özellik geliştirme",
    packageTitle: "MaviLiman frontend implementation çalışma paketi",
    measuredSkillAreas: ["UI component behavior", "State management"],
    testedSkills: ["React", "TypeScript", "Code review"],
    supportingSkills: ["Accessibility", "Testing Library"],
  };
  assert.deepEqual(resolveAssessmentWorkModes(maviInput), {
    primary: "review",
    secondary: ["analyze", "diagnose"],
  });
}

function assertTaskClassPrecedence() {
  const expectedPrimaryByTaskClass: Record<string, AssessmentWorkModeId> = {
    review_critique_validate: "review",
    diagnose_investigate: "diagnose",
    design_implement: "design",
    transform_edit: "implement",
  };

  for (const [taskClass, expectedPrimary] of Object.entries(
    expectedPrimaryByTaskClass
  )) {
    const resolved = resolveAssessmentWorkModes({
      evaluationApproach: { id: "future_approach", taskClass },
      candidateTask: "Write tests and validate the implementation.",
      questionPhases: ["validation"],
      scenarioFormat: "test_validation",
    });
    assert.equal(resolved.primary, expectedPrimary, taskClass);
  }
}

function assertWeightedEvidencePrecedence() {
  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Review the existing proposal and explain the risks.",
      expectedDeliverables: ["Review findings"],
      questionPhases: ["implementation"],
      scenarioFormat: "feature_implementation",
      testedSkills: ["Test automation"],
    }).primary,
    "review",
    "candidate output semantics must outrank phases, scenario labels and skills"
  );

  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Review the existing proposal.",
      questionPhases: ["implementation", "implementation"],
      scenarioFormat: "feature_implementation",
      scenarioType: "Feature implementation",
      packageTitle: "Implementation package",
      testedSkills: Array.from({ length: 20 }, (_, index) =>
        `Implementation skill ${index}`
      ),
    }).primary,
    "review",
    "lower-precedence evidence volume must not override candidate-task semantics"
  );

  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Work with the supplied material.",
      expectedDeliverables: ["Test plan", "Regression test coverage"],
      questionPhases: ["analysis"],
      scenarioFormat: "design_case",
    }).primary,
    "test",
    "deliverables are a strong candidate-output signal"
  );

  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Review and implement the selected change.",
      expectedDeliverables: [],
      questionPhases: ["implementation"],
    }).primary,
    "implement",
    "structured phases break otherwise equal candidate-text scores"
  );
}

function assertQuestionPhaseTieBreakingAndFallback() {
  const cases: Array<[string, AssessmentWorkModeId]> = [
    ["diagnosis", "diagnose"],
    ["analysis", "analyze"],
    ["implementation", "implement"],
    ["validation", "test"],
    ["recommendation", "communicate_explain"],
  ];
  for (const [phase, expectedPrimary] of cases) {
    assert.equal(
      resolveAssessmentWorkModes({
        candidateTask: "Use the supplied material.",
        questionPhases: [phase],
      }).primary,
      expectedPrimary,
      phase
    );
  }

  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Analyze and test the evidence.",
      questionPhases: ["validation", "validation", "analysis"],
    }).primary,
    "test",
    "phase frequency deterministically breaks a candidate-text tie"
  );
}

function assertWeakScenarioThenSkillsThenFallback() {
  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Complete the requested work.",
      scenarioType: "API feature implementation",
      testedSkills: ["SQL analysis"],
    }).primary,
    "implement"
  );
  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Complete the requested work.",
      testedSkills: ["SQL analysis"],
    }).primary,
    "analyze"
  );
  assert.equal(resolveAssessmentWorkModes({}).primary, "analyze");

  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Write an explanation of the current situation.",
    }).primary,
    "communicate_explain",
    "the word explanation must not trigger the old unbounded /plan/ design match"
  );
}

function assertStableUniqueSecondaries() {
  const input: AssessmentWorkModeResolverInput = {
    candidateTask: "Debug and diagnose the failing test.",
    expectedDeliverables: ["Test result", "Root cause analysis"],
    questionPhases: ["diagnosis", "analysis", "validation", "analysis"],
    scenarioType: "Debugging case",
    testedSkills: ["Debugging", "Testing"],
  };
  const original = structuredClone(input);
  const first = resolveAssessmentWorkModes(input);
  const second = resolveAssessmentWorkModes(input);

  assert.deepEqual(second, first);
  assert.deepEqual(input, original, "resolver must not mutate its input");
  assert.equal(new Set(first.secondary).size, first.secondary.length);
  assert.equal(first.secondary.includes(first.primary), false);
  assert.ok(first.secondary.length <= 2);
  for (const mode of [first.primary, ...first.secondary]) {
    assert.ok(
      (ASSESSMENT_WORK_MODE_IDS as readonly string[]).includes(mode),
      `unsupported work mode ${mode}`
    );
  }
}

function assertRequestedRegressionMatrix() {
  const codeReview = {
    id: "code_review",
    taskClass: "review_critique_validate",
  };
  assert.equal(
    resolveAssessmentWorkModes({
      evaluationApproach: codeReview,
      scenarioType: "Özellik geliştirme",
      candidateTask: "Yeni özelliği geliştirin.",
    }).primary,
    "review",
    "case 15: code_review outranks feature presentation"
  );
  assert.equal(
    resolveAssessmentWorkModes({
      evaluationApproach: codeReview,
      scenarioType: "Mevcut akışı geliştir",
      candidateTask: "Uygulamayı inceleyin.",
    }).primary,
    "review",
    "case 16: develop wording cannot override code_review"
  );
  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Mevcut kodu inceleyip riskleri değerlendirin",
    }).primary,
    "review",
    "case 17"
  );
  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Hatanın kök nedenini teşhis edin",
    }).primary,
    "diagnose",
    "case 18"
  );
  assert.equal(
    resolveAssessmentWorkModes({
      candidateTask: "Yeni bileşeni uygulayın ve kodlayın",
    }).primary,
    "implement",
    "case 19"
  );
  assert.equal(
    resolveAssessmentWorkModes({
      evaluationApproach: {
        id: "feature_design",
        taskClass: "design_implement",
      },
      candidateTask: "Yeni akışı tasarlayın",
    }).primary,
    "design",
    "case 20"
  );
  assert.equal(
    resolveAssessmentWorkModes({
      evaluationApproach: {
        id: "test_design_automation",
        taskClass: "design_implement",
      },
      candidateTask: "Testleri tasarlayın ve doğrulayın",
    }).primary,
    "test",
    "case 21"
  );
  assert.equal(
    resolveAssessmentWorkModes({
      evaluationApproach: codeReview,
      candidateTask: "Mevcut kodu inceleyin ve yeni sürümü geliştirin",
    }).primary,
    "review",
    "case 22"
  );
  const conflict = {
    candidateTask: "Mevcut akışı inceleyin ve ardından geliştirin",
  };
  const first = resolveAssessmentWorkModes(conflict);
  assert.equal(first.primary, "review", "case 23 weighted tie order");
  assert.equal(first.secondary.includes(first.primary), false, "case 24");
  assert.equal(new Set(first.secondary).size, first.secondary.length, "case 25");
  assert.deepEqual(resolveAssessmentWorkModes(conflict), first, "case 25 stable");
  assert.equal(
    resolveAssessmentWorkModes({
      evaluationTaskClass: "review_critique_validate",
      candidateTask: "Yeni bileşeni uygulayın",
    }).primary,
    "review",
    "explicit evaluationTaskClass is authoritative without a full snapshot"
  );
}

main();
