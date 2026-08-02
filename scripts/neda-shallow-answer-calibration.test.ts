import assert from "node:assert/strict";
import { runFreshDraftEvaluation } from "@/lib/evaluation/run-draft-evaluation";
import { generateHumanReportFromCandidate } from "@/lib/neda-human-report/generator";
import type { CandidateApplication } from "@/types";

const scenarioPackage = {
  id: "pkg-nedwork-junior-frontend-application-list",
  scenarioMode: "STANDARD_SCENARIO",
  title: "Başvuru Listesi Paneli – API Response ve Loading/Error State Analizi",
  scenarioType: "Junior frontend API response ve loading/error state senaryosu",
  rubricProfile: "junior-frontend-api-loading-state-v1",
  companyContext:
    "NEDWORK İşeHazır firmalara React/TypeScript tabanlı aday ve firma panelleri sunar.",
  problemContext:
    "Firma panelindeki başvuru listesi API response, loading/error state ve frontend state tutarlılığına göre ekrana yansır.",
  reportedProblems: [
    "Yeni başvuru sonrası liste güncel görünmeyebilir.",
    "API response geciktiğinde eski data ekranda kalabilir.",
    "Loading/error state kullanıcı güvenini etkileyebilir.",
  ],
  candidateTask:
    "Firma panelinin başvuru listesini fetch eden React/TypeScript kodunda loading, error state ve API response işleme süreçlerinde tutarsızlık veya UX problemi olabilecek yerleri bul ve kullanıcı/ürün etkisini teknik ifadeyle açıkla.",
  measuredSkillAreas: [
    "Test ve kalite farkındalığı",
    "Teknik iletişim ve karar açıklama",
    "Framework kullanımı",
    "API ve veri akışı",
    "Kod okuma ve debugging",
  ],
  testedSkills: [
    "API response handling",
    "Form handling",
    "React",
    "Component state",
    "Loading/error state",
    "Frontend testing",
  ],
  supportingSkills: ["TypeScript", "UX feedback"],
  expectedStrongSignals: [
    "Aday, API response ile component state ve UI render ayrımını açıklar.",
    "Aday, request ordering veya race condition riskini ayırır.",
    "Aday, stale data, previous data veya cache davranışını netleştirir.",
    "Aday, loading/error/success state test senaryoları önerir.",
    "Aday, kalıcı çözüm için request id, AbortController, stale response guard veya benzer sürdürülebilir yaklaşım önerir.",
  ],
  weakSignals: [
    "Aday sadece API çalışıyor mu diye bakar.",
    "Aday listeyi yenilemeyi kalıcı çözüm gibi sunar.",
    "Aday loading/error mesajını söyler ama state ayrımını netleştirmez.",
    "Aday manuel test dışında spesifik test senaryosu sunmaz.",
    "Aday request ordering, race condition veya stale data riskini ayırmaz.",
  ],
  followUpQuestions: [
    "Eski request yeni state'i ezmesin diye hangi yaklaşımı seçerdin?",
    "API response, component state ve UI render çıktısını hangi sırayla karşılaştırırsın?",
    "Loading/error/success/stale response için hangi frontend testlerini yazardın?",
  ],
  jobAnalysis: {
    id: "job-nedwork-junior-frontend",
    companyName: "Nedwork",
    jobTitle: "Junior frontend developer",
    roleFamily: "Frontend",
    seniority: "Junior",
    sector: "EdTech / HRTech",
    productType: "Candidate and company panels",
  },
};

type AnswerSet = {
  fullName: string;
  dynamicScenarioAnswers: CandidateApplication["dynamicScenarioAnswers"];
  dynamicFollowUpAnswers: CandidateApplication["dynamicFollowUpAnswers"];
  githubProject?: CandidateApplication["githubProject"];
  motivation?: string;
};

function candidate(input: AnswerSet): CandidateApplication {
  return {
    id: input.fullName.toLocaleLowerCase("tr-TR").replace(/\s+/g, "-"),
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageId: scenarioPackage.id,
    jobAnalysisId: scenarioPackage.jobAnalysis.id,
    fullName: input.fullName,
    email: `${input.fullName.toLocaleLowerCase("tr-TR").replace(/\s+/g, ".")}@example.com`,
    experienceLevel: "Junior",
    appliedAt: new Date("2026-06-17T00:00:00.000Z").toISOString(),
    selectedSkills: [
      "React",
      "Component state",
      "API response handling",
      "Loading/error state",
      "Frontend testing",
    ],
    supportingSkills: ["TypeScript"],
    candidateSkillProfile: {
      testedSkills: [...scenarioPackage.testedSkills],
      selectedCoreSkillOptionIds: [
        "react_component_state",
        "api_response_handling",
        "loading_error_state",
        "frontend_testing",
      ],
      selectedSupportingSkillOptionIds: ["typescript_basics"],
      selectedMappedTestedSkills: [
        "React",
        "Component state",
        "API response handling",
        "Loading/error state",
        "Frontend testing",
      ],
      selectedTestedSkills: [
        "React",
        "Component state",
        "API response handling",
        "Loading/error state",
        "Frontend testing",
      ],
      coreSkillMatchRatio: 0.83,
      coreSkillMatchScore: 83,
      coreSkillScoreImpact: 2,
      testedSkillMatchRatio: 0.83,
      requiredSkillMatchScore: 83,
      selectedSupportingSkills: ["TypeScript"],
      supportingSkills: ["TypeScript", "UX feedback"],
      supportingSkillsScored: false,
      scoreImpact: 2,
    },
    scenarioPackage,
    dynamicScenarioAnswers: input.dynamicScenarioAnswers,
    dynamicFollowUpAnswers: input.dynamicFollowUpAnswers,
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
      aiUsage: "Hayır, AI kullanmadım.",
    },
    githubProject: input.githubProject ?? { repoUrl: "", note: "" },
    motivation:
      input.motivation ??
      "Frontend tarafında kullanıcıya güven veren, anlaşılır ve güncel arayüzler geliştirmek istiyorum.",
    workStyleAnswers: {
      "ws-ambiguity": 4,
      "ws-debug": 4,
      "ws-review": 3,
      "ws-learning": 4,
      "ws-deadline": 3,
      "ws-alignment": 4,
    },
    status: "submitted",
    evaluation: {} as CandidateApplication["evaluation"],
  } as CandidateApplication;
}

function evaluate(input: AnswerSet) {
  const app = candidate(input);
  const result = runFreshDraftEvaluation(app, {
    allowLegacyGenericEvaluationForTest: true,
  });
  const withEvaluation = {
    ...app,
    evaluation: result.evaluation,
  } satisfies CandidateApplication;
  const report = generateHumanReportFromCandidate(
    withEvaluation,
    result.debugJson
  );
  return {
    app: withEvaluation,
    result,
    report,
    technical: result.evaluation.scoreBreakdown.technicalScenarioScore ?? 0,
    skill: result.evaluation.scoreBreakdown.skillConsistencyScore ?? 0,
    overall: result.evaluation.overallFit,
    segment: result.evaluation.segment,
    evidenceConfidence: result.evaluation.evidenceConfidence,
  };
}

const canDemir = evaluate({
  fullName: "Can Demir",
  dynamicScenarioAnswers: [
    {
      label: "Problem analizi",
      value:
        "Firma panelinde başvuru listesi güncellenmiyorsa önce API çalışıyor mu bakarım. API response geliyor mu, liste ekranda yenileniyor mu kontrol ederim. Kullanıcı yeni başvuruyu göremezse karışır. Loading gösterilmezse kullanıcı beklediğini anlamaz. Error olursa hata mesajı gösterilmelidir.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "Önce network tabda API isteğine bakarım, sonra component içinde state güncelleniyor mu kontrol ederim. Component açılınca tekrar API isteği atarım. Listeyi manuel test ederim ve başvuru geldikten sonra tekrar yenilerim. Loading ve error durumları doğru mu diye bakarım.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "Başvuru geldikten sonra listeyi tekrar fetch ederim. Loading state gösteririm, error mesajı eklerim ve tekrar dene butonu koyarım. Component mount olduğunda API isteği atarım. Manuel test ile listenin yenilendiğini kontrol ederim.",
    },
  ],
  dynamicFollowUpAnswers: [
    {
      question: "API gecikirse liste state'ini nasıl yönetirsin?",
      answer:
        "Loading gösteririm, API bitince listeyi yenilerim ve hata olursa error mesajı gösteririm.",
    },
  ],
  motivation:
    "Frontend tarafında kullanıcı arayüzlerini geliştirmek istiyorum. Kullanıcıların listeyi güncel görmesi önemlidir. React component yapısı ve API response konularında gelişmek istiyorum.",
});

const elifKaya = evaluate({
  fullName: "Elif Kaya",
  dynamicScenarioAnswers: [
    {
      label: "Problem analizi",
      value:
        "Bunu yalnız liste yenileme problemi olarak değil, API response, browser network response, component state ve UI render çıktısının farklı zamanlarda güncellenmesi olarak okurum. Eski request geç dönerse yeni liste state'ini ezebilir; cache/previous data davranışı kullanıcıya stale data gösterebilir.",
    },
    {
      label: "Debugging / inceleme yaklaşımı",
      value:
        "Önce browser network response ve request timestamp/order bilgisini karşılaştırırım. Sonra component state, cache/query key ve UI render koşullarının aynı başvuru listesini gösterip göstermediğine bakarım. Component remount olduğunda previous data nasıl taşınıyor ve loading/error/success state ayrımı korunuyor mu doğrularım.",
    },
    {
      label: "Önerilen çözüm",
      value:
        "Refetch tek başına yeterli değil; request id veya AbortController ile geç dönen response'u discard ederim, query key/cache invalidation kararını netleştiririm ve loading, error, success, stale response ve remount senaryoları için frontend regression/component testleri yazarım. Kullanıcıya listenin güncelliğini açık feedback ile gösteririm.",
    },
  ],
  dynamicFollowUpAnswers: [
    {
      question: "API gecikirse liste state'ini nasıl yönetirsin?",
      answer:
        "Pending request boyunca loading/disabled UI gösteririm; eski response geç gelirse request id guard ile state'i ezmesine izin vermem.",
    },
  ],
  githubProject: {
    repoUrl: "https://github.com/example/nedwork-application-list",
    note: "React/TypeScript başvuru listesi, loading/error state ve stale response guard örneği.",
  },
});

const emptyAnswer = evaluate({
  fullName: "Boş Cevap",
  dynamicScenarioAnswers: [
    { label: "Problem analizi", value: "" },
    { label: "Debugging / inceleme yaklaşımı", value: "" },
    { label: "Önerilen çözüm", value: "" },
  ],
  dynamicFollowUpAnswers: [],
  motivation: "Frontend rolüyle ilgileniyorum.",
});

assert.ok(
  canDemir.technical <= 64,
  `Can Demir shallow technical score should be capped at <=64, got ${canDemir.technical}`
);
assert.ok(
  canDemir.skill < 80,
  `Can Demir selected/tested skills should not inflate skill score to strong band, got ${canDemir.skill}`
);
assert.ok(
  canDemir.segment === "C" || canDemir.segment === "D",
  `Can Demir should stay C/D, got ${canDemir.segment}`
);
assert.notEqual(canDemir.evidenceConfidence, "HIGH");
assert.notEqual(canDemir.report.finalRecommendation.listPriority, "priority_candidate");
assert.notEqual(canDemir.report.finalRecommendation.listPriority, "very_strong_candidate");
assert.notEqual(canDemir.report.finalRecommendation.interviewAction, "interview_now");

assert.ok(
  elifKaya.technical > canDemir.technical,
  `Elif technical ${elifKaya.technical} should exceed Can ${canDemir.technical}`
);
assert.ok(
  elifKaya.overall > canDemir.overall,
  `Elif overall ${elifKaya.overall} should exceed Can ${canDemir.overall}`
);
assert.ok(
  elifKaya.technical >= 78,
  `Elif stronger frontend answer should keep meaningful technical signal, got ${elifKaya.technical}`
);
assert.notEqual(elifKaya.report.finalRecommendation.listPriority, "low_priority");

assert.ok(
  canDemir.technical > emptyAnswer.technical,
  `Can technical ${canDemir.technical} should exceed empty ${emptyAnswer.technical}`
);
assert.ok(
  canDemir.overall > emptyAnswer.overall,
  `Can overall ${canDemir.overall} should exceed empty ${emptyAnswer.overall}`
);
assert.equal(emptyAnswer.evidenceConfidence, "LOW");
assert.equal(emptyAnswer.segment, "D");

assert.ok(
  elifKaya.overall > canDemir.overall && canDemir.overall > emptyAnswer.overall,
  `Expected relative ordering Elif > Can > Empty, got ${elifKaya.overall} > ${canDemir.overall} > ${emptyAnswer.overall}`
);

const questionCount =
  (elifKaya.report.interviewQuestionSet?.primaryQuestions.length ?? 0) +
  (elifKaya.report.interviewQuestionSet?.deepDiveQuestions.length ?? 0);
assert.ok(questionCount >= 8, `Technical interview pack should keep 8 questions, got ${questionCount}`);

console.log(
  JSON.stringify(
    {
      canDemir: {
        technical: canDemir.technical,
        skill: canDemir.skill,
        overall: canDemir.overall,
        segment: canDemir.segment,
        evidenceConfidence: canDemir.evidenceConfidence,
        listPriority: canDemir.report.finalRecommendation.listPriority,
        interviewAction: canDemir.report.finalRecommendation.interviewAction,
      },
      elifKaya: {
        technical: elifKaya.technical,
        skill: elifKaya.skill,
        overall: elifKaya.overall,
        segment: elifKaya.segment,
        evidenceConfidence: elifKaya.evidenceConfidence,
        listPriority: elifKaya.report.finalRecommendation.listPriority,
        interviewAction: elifKaya.report.finalRecommendation.interviewAction,
      },
      emptyAnswer: {
        technical: emptyAnswer.technical,
        skill: emptyAnswer.skill,
        overall: emptyAnswer.overall,
        segment: emptyAnswer.segment,
        evidenceConfidence: emptyAnswer.evidenceConfidence,
      },
      interviewQuestionCount: questionCount,
    },
    null,
    2
  )
);

console.log("neda-shallow-answer-calibration tests passed");
