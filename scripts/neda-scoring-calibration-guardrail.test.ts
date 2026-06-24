import assert from "node:assert/strict";
import {
  calculateDynamicWeightedOverallFit,
  createDynamicDraftEvaluationWithDebug,
  segmentForDynamicScore,
} from "../lib/evaluation/dynamic-draft-engine";

const testedSkills = ["REST API", "PostgreSQL", "Debugging", "Data consistency"];

function assertBaranLikeCandidateIsNotA() {
  const result = calculateDynamicWeightedOverallFit({
    technicalScenarioScore: 83,
    skillConsistencyScore: 100,
    githubEvidenceScore: 68,
    motivationScore: 96,
    workStyleScore: 90,
    ownershipBoost: 2,
    candidateSkillMatchBoost: 1,
  });

  assert.equal(result.baseTotalBeforeBoost, 77);
  assert.equal(result.rawOverallFit, 80);
  assert.equal(result.overallFit, 80);
  assert.equal(segmentForDynamicScore(result.overallFit), "B");
  assert.notEqual(segmentForDynamicScore(result.overallFit), "A");
}

function assertEmirLikeStrongButUnverifiedCandidateIsTempered() {
  const result = calculateDynamicWeightedOverallFit({
    technicalScenarioScore: 95,
    skillConsistencyScore: 100,
    githubEvidenceScore: 68,
    motivationScore: 82,
    workStyleScore: 90,
    ownershipBoost: 2,
    candidateSkillMatchBoost: 2,
  });

  assert.ok(result.overallFit >= 82, `overallFit=${result.overallFit}`);
  assert.ok(result.overallFit <= 90, `overallFit=${result.overallFit}`);
  assert.notEqual(result.overallFit, 95);
  assert.equal(segmentForDynamicScore(result.overallFit), "B");
}

function assertGithubHasNoDirectOverallImpact() {
  const lowGithub = calculateDynamicWeightedOverallFit({
    technicalScenarioScore: 84,
    skillConsistencyScore: 88,
    githubEvidenceScore: 0,
    motivationScore: 80,
    workStyleScore: 80,
    ownershipBoost: 0,
    candidateSkillMatchBoost: 0,
  });
  const highGithub = calculateDynamicWeightedOverallFit({
    technicalScenarioScore: 84,
    skillConsistencyScore: 88,
    githubEvidenceScore: 100,
    motivationScore: 80,
    workStyleScore: 80,
    ownershipBoost: 0,
    candidateSkillMatchBoost: 0,
  });

  assert.equal(lowGithub.overallFit, highGithub.overallFit);
}

function assertWorkStyleDoesNotDominateModerateTechnicalScore() {
  const result = calculateDynamicWeightedOverallFit({
    technicalScenarioScore: 70,
    skillConsistencyScore: 100,
    githubEvidenceScore: 100,
    motivationScore: 100,
    workStyleScore: 100,
    ownershipBoost: 0,
    candidateSkillMatchBoost: 0,
  });

  assert.equal(result.overallFit, 69);
  assert.notEqual(segmentForDynamicScore(result.overallFit), "A");
}

function assertTrueStrongCandidateCanStillReachA() {
  const result = calculateDynamicWeightedOverallFit({
    technicalScenarioScore: 98,
    skillConsistencyScore: 100,
    githubEvidenceScore: 0,
    motivationScore: 95,
    workStyleScore: 95,
    ownershipBoost: 2,
    candidateSkillMatchBoost: 2,
  });

  assert.ok(result.overallFit >= 90, `overallFit=${result.overallFit}`);
  assert.equal(segmentForDynamicScore(result.overallFit), "A");
}

function makeCandidate(candidateSkillProfile?: Record<string, unknown>) {
  return {
    id: "neda-scoring-calibration-fixture",
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageId: "pkg-novaretail-backend",
    jobAnalysisId: "job-novaretail-mid-backend",
    fullName: "NovaRetail Fixture",
    email: "fixture@example.com",
    experienceLevel: "Mid",
    appliedAt: new Date("2026-06-05T00:00:00.000Z").toISOString(),
    selectedSkills: testedSkills,
    supportingSkills: ["Queue", "Observability"],
    candidateSkillProfile,
    scenarioPackage: {
      id: "pkg-novaretail-backend",
      scenarioMode: "STANDARD_SCENARIO",
      title: "NovaRetail order/payment state tutarsızlığı",
      scenarioType: "Backend debugging senaryosu",
      rubricProfile: "mid-backend-data-consistency-v1",
      companyContext:
        "NovaRetail e-commerce sipariş, payment, inventory, API ve PostgreSQL servisleri birlikte çalışır.",
      problemContext:
        "Payment success görünürken order state pending kalıyor ve inventory movement bazı siparişlerde eksik görünüyor.",
      reportedProblems: [
        "Payment transaction success",
        "Order state pending",
        "Inventory movement missing",
        "Duplicate webhook retry riski",
      ],
      candidateTask:
        "Aynı orderId için payment transaction, API response, PostgreSQL order state ve event log kayıtlarını karşılaştır; kalıcı çözüm öner.",
      measuredSkillAreas: ["Problem framing", "Debugging", "Data consistency"],
      testedSkills,
      supportingSkills: ["Queue", "Observability", "Payment integration"],
      expectedStrongSignals: [
        "payment transaction ile order state karşılaştırılır",
        "event log ve duplicate webhook kontrol edilir",
        "idempotency veya reconciliation önerilir",
      ],
      weakSignals: ["kanıt sırası eksik", "retry/idempotency eksik"],
      followUpQuestions: [],
      jobAnalysis: {
        id: "job-novaretail-mid-backend",
        companyName: "NovaRetail",
        jobTitle: "Mid Backend Developer",
        roleFamily: "Backend",
        seniority: "Mid",
        sector: "E-commerce",
        productType: "Marketplace",
      },
    },
    dynamicScenarioAnswers: [
      {
        label: "Problem analizi",
        value:
          "Ödeme başarılı görünüyor ama order state pending ve inventory movement eksik kalıyorsa aynı orderId ve transactionId ile payment transaction, API response, PostgreSQL order kaydı ve event log kayıtlarını karşılaştırırım. Semptom ile kök neden ayrımı yaparım.",
      },
      {
        label: "Debugging / inceleme yaklaşımı",
        value:
          "Önce payment transaction status ve API response logunu, sonra PostgreSQL order state ve inventory movement kaydını kontrol ederim. Ardından duplicate webhook, retry, queue event gecikmesi ve correlation id üzerinden event ordering riskini incelerim.",
      },
      {
        label: "Önerilen çözüm",
        value:
          "Doğru kaynak olarak payment ve order state kararını netleştirir, idempotency key ile duplicate callback riskini kapatır, retry policy ve reconciliation job eklerim. Kalıcı çözümden önce etkilenen kayıtları kontrollü şekilde düzeltir, monitoring ve alert ile tekrarını doğrularım.",
      },
    ],
    dynamicFollowUpAnswers: [
      {
        question: "Bu çözümde en kritik teknik karar neydi?",
        answer:
          "En kritik karar doğru kaynak kaydı netleştirmek ve duplicate callback geldiğinde aynı event ikinci kez işlenmesin diye idempotency ile guard koymak olur.",
      },
    ],
    scenario: {
      problemAnalysis: "",
      debuggingApproach: "",
      proposedSolution: "",
      codeSnippet: "",
    },
    technicalFollowUp: {
      criticalDecision: "",
      tradeoffChoice: "",
      reproductionPlan: "",
      aiUsage: "Hayır.",
    },
    githubProject: {
      repoUrl: "https://github.com/example/novaretail-api",
      note: "Backend API, payment ve order state örnekleri.",
    },
    motivation:
      "E-commerce backend servislerinde ödeme, sipariş ve stok tutarlılığını güvenilir hale getirmek istiyorum. API, veri modeli ve operasyonel monitoring alanlarında çalışmak istiyorum.",
    workStyleAnswers: {
      "ws-ambiguity": 3,
      "ws-debug": 3,
      "ws-review": 3,
      "ws-learning": 3,
      "ws-deadline": 3,
      "ws-alignment": 3,
    },
    status: "submitted",
    evaluation: {},
  } as any;
}

function assertSupportingSkillsDoNotScore() {
  const baseProfile = {
    testedSkills,
    selectedMappedTestedSkills: ["REST API", "PostgreSQL", "Debugging"],
    coreSkillMatchRatio: 0.75,
    selectedSupportingSkills: [],
    supportingSkillsScored: false,
  };
  const withManySupporting = {
    ...baseProfile,
    selectedSupportingSkills: [
      "Queue / event akışı",
      "Observability",
      "Payment integration",
      "Inventory management",
      "Incident response",
    ],
  };

  const base = createDynamicDraftEvaluationWithDebug(makeCandidate(baseProfile));
  const supporting = createDynamicDraftEvaluationWithDebug(
    makeCandidate(withManySupporting)
  );
  const baseDebug = base.debugJson as any;
  const supportingDebug = supporting.debugJson as any;

  assert.equal(base.evaluation.overallFit, supporting.evaluation.overallFit);
  assert.equal(supportingDebug.candidateSkillProfile.supportingSkillsScored, false);
  assert.equal(supportingDebug.skillContext.supportingSkillsScored, false);
  assert.equal(
    supportingDebug.weightedCalculation.candidateSkillMatch.contribution,
    2
  );
}

function assertSkillConsistencySystemMetadataDoesNotAddPoints() {
  const result = createDynamicDraftEvaluationWithDebug(makeCandidate());
  const skillConsistency = (result.debugJson as any).scoreBreakdown
    .skillConsistency;

  assert.equal(skillConsistency.breakdown.packageSkillAlignment, 0);
  assert.equal(skillConsistency.breakdown.noSupportingSkillBoost, 0);
  assert.equal(
    (result.debugJson as any).weightedCalculation.skillConsistency.weight,
    0.05
  );
}

function assertWeightedCalculationNotes() {
  const result = createDynamicDraftEvaluationWithDebug(makeCandidate());
  const weighted = (result.debugJson as any).weightedCalculation;

  assert.equal(weighted.technicalScenario.weight, 0.7);
  assert.equal(weighted.skillConsistency.weight, 0.05);
  assert.equal(weighted.githubEvidence.weight, 0);
  assert.equal(weighted.githubEvidence.contribution, 0);
  assert.equal(weighted.workStyle.weight, 0.05);
  assert.match(weighted.githubEvidence.note, /not active in v1/i);
  assert.match(weighted.candidateSkillMatch.note, /Supporting skills are not scored/i);
}

assertBaranLikeCandidateIsNotA();
assertEmirLikeStrongButUnverifiedCandidateIsTempered();
assertGithubHasNoDirectOverallImpact();
assertWorkStyleDoesNotDominateModerateTechnicalScore();
assertTrueStrongCandidateCanStillReachA();
assertSupportingSkillsDoNotScore();
assertSkillConsistencySystemMetadataDoesNotAddPoints();
assertWeightedCalculationNotes();

console.log("NEDA scoring calibration guardrail tests passed.");
