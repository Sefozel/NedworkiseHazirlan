import assert from "node:assert/strict";
import {
  buildDecisionBadges,
  buildQuestionCards,
  formatFirstVerificationPoint,
} from "../components/company/report/candidate-report-redesign";
import type { NedaHumanReportLayerOutput } from "../lib/neda-human-report/types";
import type { CandidateApplication } from "../types";

function candidate(
  overrides: Partial<CandidateApplication> = {}
): CandidateApplication {
  return {
    id: "emir-kaya-novaretail",
    fullName: "Emir Kaya",
    email: "emir@example.com",
    experienceLevel: "Mid",
    appliedAt: "2026-05-20T10:00:00.000Z",
    selectedSkills: [],
    supportingSkills: [],
    candidateSkillProfile: {
      displayedCoreSkillOptions: [{ id: "api", label: "API entegrasyonu" }],
      displayedSupportingSkillOptions: [
        { id: "queue", label: "Queue / event akışı" },
      ],
      selectedCoreSkillOptionIds: ["api"],
      selectedSupportingSkillOptionIds: ["queue"],
      testedSkills: ["REST API", "PostgreSQL", "Debugging", "Data consistency"],
      selectedMappedTestedSkills: ["REST API", "Debugging", "Data consistency"],
      coreSkillMatchRatio: 0.75,
      coreSkillMatchScore: 75,
      coreSkillScoreImpact: 3,
      testedSkillMatchRatio: 0.75,
      requiredSkillMatchScore: 75,
      selectedSupportingSkills: ["Queue / event akışı"],
      supportingSkills: ["Queue / event akışı"],
      supportingSkillsScored: false,
    },
    scenarioPackage: {
      title: "NovaRetail abonelik state tutarsızlığı",
      companyContext: "NovaRetail e-commerce subscription backend",
      problemContext:
        "Payment transaction başarılı görünüyor ancak subscription state eski kalıyor ve operasyon paneli farklı response dönüyor.",
      reportedProblems: [
        "Ödeme başarılı ama abonelik/paket state'i eski kalıyor.",
      ],
      candidateTask:
        "Payment transaction, subscription state, API response ve log akışı arasında karar ver.",
      jobAnalysis: {
        companyName: "NovaRetail",
        jobTitle: "Mid Backend Developer",
        roleFamily: "Backend",
        seniority: "Mid",
        sector: "E-commerce",
        productType: "Subscription commerce",
      },
    },
    scenario: {
      problemAnalysis: "",
      debuggingApproach: "",
      proposedSolution: "",
    },
    dynamicScenarioAnswers: [],
    dynamicFollowUpAnswers: [],
    technicalFollowUp: {
      aiUsage: "Evet, taslak için AI kullandım.",
    },
    githubProject: {
      repoUrl: "internal-project-evidence://not-public",
    },
    motivation: "",
    workStyleAnswers: {},
    status: "evaluated",
    evaluation: {
      segment: "B",
      overallFit: 79,
      evidenceConfidence: "MEDIUM",
      summary:
        "Aday payment transaction, subscription state ve operasyon response ilişkisini fark ediyor.",
      strengths: [],
      risks: [
        "Doğru kaynak kararı ve production risk görüşmede netleşmeli.",
      ],
      interviewQuestions: [
        "Hangi kaydı doğru kabul edersin?",
        "Hangi log/API/DB kanıtı karar verdirir?",
        "Hangi teknik kanıt karar verdirir?",
      ],
      skillAreaScores: {},
      nedaCandidateCommentShort: "",
      nedaCandidateCommentDetailed: "",
      seniorityExplanation: "",
      seniorityInterviewCheckpoints: [],
      scoreBreakdown: {
        technicalScenarioScore: 91,
        skillConsistencyScore: 86,
        githubEvidenceScore: 55,
        motivationScore: 70,
        workStyleScore: 78,
        ownershipScore: 0,
      },
      ownershipSummary: "Ownership doğrudan ölçülmedi.",
      showAiUsageToCompany: true,
      miniVerificationRequired: true,
      miniVerificationPriority: "MEDIUM",
      miniVerificationReason:
        "Bu problemi doğrulamak için hangi iki teknik kanıtın karar verici olduğu netleşmeli.",
      miniVerificationQuestions: [
        "Bu problemi doğrulamak için hangi iki teknik kanıtı kullanırsın?",
      ],
      miniVerificationStatus: "NOT_INVITED",
      miniVerificationResult: "NOT_ASSESSED",
      evaluationSource: "DRAFT_HELPER",
    },
    ...overrides,
  } as unknown as CandidateApplication;
}

function report(
  overrides: Partial<NedaHumanReportLayerOutput> = {}
): NedaHumanReportLayerOutput {
  return {
    primaryNarrativeLens: "strong_but_verify",
    humanSummary:
      "Aday payment transaction, subscription state ve operasyon paneli response ilişkisini birlikte ele alıyor.",
    thinkingStyle: "",
    positiveSignals: ["Veri tutarsızlığını fark ediyor."],
    mainRisks: ["Doğru kaynak kararı görüşmede netleşmeli."],
    firstVerificationPoint:
      "Bu problemi doğrulamak için hangi iki teknik kanıtın karar verici olduğunu adaydan açık şekilde duymak görüşmede öncelikli olacaktır.",
    recommendedInterviewQuestions: [
      "Hangi kaydı doğru kabul edersin?",
      "Hangi log/API/DB kanıtı karar verdirir?",
      "Hangi teknik kanıt karar verdirir?",
    ],
    voiceInterviewContext: "Doğru kaynak ve production risk açılmalı.",
    doNotOverclaim: [],
    segmentReasoning: {
      segment: "B",
      summary: "",
      supportingEvidence: [],
      limitingFactors: [],
      interpretation: "",
    },
    selectionReasoning: {
      reason: "",
    },
    finalRecommendationReasoning: "",
    finalRecommendation: {
      listPriority: "priority_candidate",
      interviewAction: "verify_in_interview",
      reason: "",
      primaryDrivers: [],
      limitingFactors: [],
      suggestedNextAction: "",
    },
    ...overrides,
  };
}

function assertFirstVerificationIsContextual() {
  const text = formatFirstVerificationPoint(report(), candidate());
  assert.doesNotMatch(text, /^Bu problem/i);
  assert.match(text, /Ödeme|abonelik|subscription|payment/i);
  assert.match(text, /doğru kaynak/i);

  const actionLikeText = formatFirstVerificationPoint(
    report({
      firstVerificationPoint:
        "Liste önceliği Öncelikli Aday olarak belirlendi; sıradaki aksiyon Görüşmede Doğrula. Bazı production ve trade-off kararları görüşmede netleşmeli.",
    }),
    candidate()
  );
  assert.doesNotMatch(actionLikeText, /^Liste önceliği/i);
  assert.match(actionLikeText, /Ödeme|abonelik|subscription|payment/i);

  const mixedActionText = formatFirstVerificationPoint(
    report({
      firstVerificationPoint:
        "Ödeme başarılı ama abonelik state’i eski kaldığında hangi kaydın doğru kaynak olduğu doğrulanmalı. İncelenmeye değer. Liste önceliği Öncelikli Aday olarak belirlendi.",
    }),
    candidate()
  );
  assert.doesNotMatch(mixedActionText, /Liste önceliği|İncelenmeye değer/i);
  assert.match(mixedActionText, /abonelik state/i);
}

function assertQuestionCategoriesAreDiverse() {
  const questions = buildQuestionCards(report(), candidate());
  assert.equal(questions.length, 3);
  assert.equal(new Set(questions.map((question) => question.category)).size, 3);
  assert.ok(questions.some((question) => question.category === "Doğru kaynak"));
  assert.ok(questions.some((question) => question.category === "Production risk"));
  assert.ok(
    questions.some(
      (question) =>
        question.category === "Reconciliation" ||
        question.category === "Test / kalite"
    )
  );
}

function assertDecisionBadgesExplainRisk() {
  const badges = buildDecisionBadges(report(), candidate(), 91);
  const labels = badges.map((badge) => badge.label);
  assert.ok(labels.length <= 7);
  assert.ok(labels.includes("Teknik kanıt güçlü"));
  assert.ok(labels.includes("Orta güven"));
  assert.ok(labels.includes("Proje katkısı doğrulanmalı"));
  assert.ok(labels.includes("Doğru kaynak sorulmalı"));
  assert.ok(labels.includes("Ana yetenek uyumu güçlü"));
  assert.ok(labels.includes("AI kullanımı beyan edildi"));
}

function assertMissingDataDoesNotCrash() {
  const minimalCandidate = candidate({
    scenarioPackage: undefined,
    candidateSkillProfile: undefined,
    technicalFollowUp: {},
    githubProject: { repoUrl: "" },
  } as Partial<CandidateApplication>);

  assert.doesNotThrow(() => buildQuestionCards(null, minimalCandidate));
  assert.doesNotThrow(() =>
    formatFirstVerificationPoint(null, minimalCandidate)
  );
  assert.doesNotThrow(() => buildDecisionBadges(null, minimalCandidate, 57));
}

assertFirstVerificationIsContextual();
assertQuestionCategoriesAreDiverse();
assertDecisionBadgesExplainRisk();
assertMissingDataDoesNotCrash();

console.log("neda-candidate-report-polish tests passed");
