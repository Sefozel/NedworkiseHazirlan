import assert from "node:assert/strict";
import {
  buildEvidenceToVerify,
  buildCandidateReportViewHref,
  buildTechnicalOpenPoints,
  buildTechnicalStrongSignals,
  buildTechnicalWeakSignals,
  buildQuestionCards,
  formatFirstVerificationPoint,
} from "../components/company/report/candidate-report-redesign";
import { formatHumanReportForCompanyDisplay } from "../lib/neda-human-report/display";
import {
  sanitizeRoleSafeQuestionStrings,
  containsFrontendForbiddenDomainTerm,
} from "../lib/neda-human-report/role-safe-interview-pack";
import type { CandidateApplication, Evaluation } from "../types";
import type { NedaHumanReportLayerOutput } from "../lib/neda-human-report/types";

const forbiddenPatterns = [
  /Log\/API\/DB/i,
  /log\/API\/DB/i,
  /(?:^|[^A-Za-z])DB(?:[^A-Za-z]|$)/i,
  /DB kayd[ıi]/i,
  /payment callback/i,
  /duplicate callback/i,
  /retry\/idempotency/i,
  /\bidempotency\b/i,
  /reconciliation/i,
  /\bSQL\b/i,
  /raw event table/i,
  /event table/i,
  /event kayıtları/i,
  /tablo çıktısı/i,
  /hangi kay[ıi]t doğru kaynak/i,
  /hangi kayd[ıi] doğru kaynak/i,
  /DB kayd[ıi]/i,
  /dashboard metri[ğg]i/i,
  /mobile app response/i,
  /mobil uygulama response'?u/i,
  /operation panel response/i,
  /operasyon paneli/i,
  /Senior Teknik Liderlik Analizi/i,
];

const frontendCandidate = makeFrontendCandidate();
const frontendReport = formatHumanReportForCompanyDisplay(makeFrontendReport(), {
  jobTitle: "Junior frontend developer",
  roleFamily: "Frontend",
  seniority: "Junior",
  sector: "EdTech / HRTech",
  scenarioTitle: "Başvuru Listesi Paneli – API Response ve Loading/Error State Analizi",
  scenarioType: "Kod okuma",
  candidateTask:
    "React/TypeScript kodunda loading, error state ve API response işleme tutarsızlıklarını bul.",
  testedSkills: ["API response handling", "Form handling", "React"],
  measuredSkillAreas: ["API ve veri akışı", "Kod okuma ve debugging"],
  candidateAnswers: frontendCandidate.dynamicScenarioAnswers?.map((answer) => answer.value),
});
const cards = buildQuestionCards(frontendReport, frontendCandidate);
const interviewPackText = cards
  .map((card) => `${card.category} ${card.text} ${card.reason} ${card.signals.join(" ")}`)
  .join("\n");
const storedQuestionCount =
  frontendReport.interviewQuestionSet!.primaryQuestions.length +
  frontendReport.interviewQuestionSet!.deepDiveQuestions.length;
const firstVerification = formatFirstVerificationPoint(
  frontendReport,
  frontendCandidate
);
const reportFacingText = [
  frontendReport.humanSummary,
  frontendReport.thinkingStyle,
  ...frontendReport.positiveSignals,
  ...frontendReport.mainRisks,
  frontendReport.firstVerificationPoint,
  ...frontendReport.recommendedInterviewQuestions,
  ...frontendReport.interviewQuestionSet!.primaryQuestions.flatMap((card) => [
    card.category,
    card.question,
    card.why,
    card.signal,
  ]),
  ...frontendReport.interviewQuestionSet!.deepDiveQuestions.flatMap((card) => [
    card.category,
    card.question,
    card.why,
    card.signal,
  ]),
  ...buildTechnicalStrongSignals(frontendCandidate, frontendReport),
  ...buildTechnicalWeakSignals(frontendCandidate, frontendReport),
  ...buildTechnicalOpenPoints(frontendCandidate, frontendReport),
  ...buildEvidenceToVerify(frontendCandidate, frontendReport),
  interviewPackText,
  firstVerification,
].join("\n");

for (const pattern of forbiddenPatterns) {
  assert.ok(
    !pattern.test(interviewPackText),
    `frontend interview pack should not contain forbidden term: ${pattern}`
  );
  assert.ok(
    !pattern.test(firstVerification),
    `frontend first verification should not contain forbidden term: ${pattern}`
  );
  assert.ok(
    !pattern.test(reportFacingText),
    `frontend report-facing text should not contain forbidden term: ${pattern}`
  );
}

assert.equal(
  storedQuestionCount,
  8,
  "stored/display interview question set should preserve eight questions"
);
assert.equal(
  cards.length,
  8,
  "frontend role-safe interview pack should preserve target eight questions"
);
assert.equal(
  new Set(cards.map((card) => card.text)).size,
  cards.length,
  "duplicate rewrites should be completed with distinct frontend-safe fallback questions"
);
assert.equal(
  cards.slice(0, 8).length,
  cards.length,
  "rendered technical pack count and badge count should share the same source"
);
assert.match(reportFacingText, /API response/i);
assert.match(reportFacingText, /browser network|network response/i);
assert.match(reportFacingText, /frontend state|component state/i);
assert.match(reportFacingText, /loading\/error|Loading, error/i);
assert.match(reportFacingText, /stale data|eski request|request sırası/i);
assert.match(reportFacingText, /UI render|UI state|UI/i);
assert.match(reportFacingText, /frontend test|test|doğrula/i);
assert.match(firstVerification, /API response|component state|UI render/i);

assert.equal(
  buildCandidateReportViewHref("/admin/applications/app_frontend", "technical"),
  "/admin/applications/app_frontend?view=technical"
);
assert.equal(
  buildCandidateReportViewHref(
    "/company/jobs/job_frontend/applications/app_frontend",
    "technical"
  ),
  "/company/jobs/job_frontend/applications/app_frontend?view=technical"
);

const backendQuestions = [
  "Payment callback tekrar gelirse transaction state ve SQL kaydını idempotency ile nasıl korursun?",
];
const backendSanitized = sanitizeRoleSafeQuestionStrings(backendQuestions, {
  roleFamily: "Backend",
  seniority: "Senior",
  sector: "FinTech",
  scenarioTitle: "Payment callback retry analizi",
  scenarioType: "Backend debugging",
  testedSkills: ["Node.js", "PostgreSQL", "Idempotency"],
  candidateAnswers: ["SQL ve idempotency key ile duplicate callback riskini yönetirim."],
});
assert.deepEqual(
  backendSanitized,
  backendQuestions,
  "backend/data contexts should keep legitimate SQL/payment/idempotency vocabulary"
);

assert.ok(
  containsFrontendForbiddenDomainTerm(backendQuestions[0]),
  "test fixture should exercise forbidden detector without making it global"
);

console.log("NEDA role-safe interview pack tests passed.");

function makeFrontendCandidate(): CandidateApplication {
  return {
    id: "app_frontend",
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageId: "scenario_frontend",
    jobAnalysisId: "job_frontend",
    companyProfileId: "company_nedwork",
    scenarioPackage: {
      id: "scenario_frontend",
      title: "Başvuru Listesi Paneli – API Response ve Loading/Error State Analizi",
      scenarioType: "Kod okuma",
      companyContext: "Nedwork EdTech / HRTech",
      problemContext:
        "React/TypeScript firma panelinde başvuru listesinin API response ve loading/error state davranışı inceleniyor.",
      candidateTask:
        "Başvuru listesini fetch eden React/TypeScript kodunda loading, error state ve API response işleme tutarsızlıklarını bul.",
      measuredSkillAreas: [
        "Test ve kalite farkındalığı",
        "Teknik iletişim",
        "Framework kullanımı",
        "API ve veri akışı",
        "Kod okuma ve debugging",
      ],
      testedSkills: [
        "API response handling",
        "Form handling",
        "React",
        "Technical communication",
      ],
      jobAnalysis: {
        companyName: "Nedwork",
        jobTitle: "Junior frontend developer",
        roleFamily: "Frontend",
        sector: "EdTech / HRTech",
        seniority: "Junior",
      },
    },
    dynamicScenarioAnswers: [
      {
        question: "Problem analizi",
        value:
          "API response geç dönerse eski data ekranda kalabilir; loading/error state ve frontend state tutarlılığı kullanıcı güvenini etkiler.",
      },
      {
        question: "Debugging yaklaşımı",
        value:
          "Browser network response, request timestamp, component state ve render koşullarını karşılaştırırım. Eski request yeni state'i ezmemeli.",
      },
      {
        question: "Test planı",
        value:
          "Loading, error, empty state, stale data ve component remount senaryolarını frontend testleriyle doğrularım.",
      },
    ],
    dynamicFollowUpAnswers: [],
    englishQuestionSet: [],
    englishAnswers: [],
    fullName: "Frontend Aday",
    email: "frontend@example.com",
    phone: "5551112233",
    experienceLevel: "Junior",
    appliedAt: "2026-06-17T00:00:00.000Z",
    selectedSkills: [],
    supportingSkills: [],
    scenario: {
      problemAnalysis: "",
      debuggingApproach: "",
      proposedSolution: "",
    },
    technicalFollowUp: {},
    githubProject: {},
    motivation: "",
    status: "evaluated",
    evaluation: makeEvaluation(),
  } as unknown as CandidateApplication;
}

function makeEvaluation(): Evaluation {
  return {
    overallFit: 79,
    segment: "B",
    evidenceConfidence: "MEDIUM",
    summary:
      "Aday frontend state, API response, loading/error state ve stale data riskini rol bağlamında açıklıyor.",
    strengths: ["API response ve frontend state ilişkisini açıklıyor."],
    risks: [
      "Payment callback ve SQL üzerinden doğrulama sorulmalı.",
      "Senior Teknik Liderlik Analizi eksik.",
      "Retry/idempotency kontrolü sınırlı.",
      "Debugging yaklaşımında mobil uygulama response'u ile operasyon paneli response'unu karşılaştıracağını söylüyorsun.",
    ],
    interviewQuestions: [
      "Duplicate callback geldiğinde aynı event'in ikinci kez işlenmediğini SQL ve raw event table ile nasıl kanıtlarsın?",
      "Dashboard metriği ile DB kaydı farklıysa reconciliation akışını nasıl kurarsın?",
    ],
    miniVerificationQuestions: [],
    scoreBreakdown: {
      technicalScenarioScore: 83,
    },
    skillAreaScores: {},
    miniVerificationRequired: false,
    nedaCandidateCommentShort: "",
    nedaCandidateCommentDetailed: "",
  } as unknown as Evaluation;
}

function makeFrontendReport(): NedaHumanReportLayerOutput {
  return {
    primaryNarrativeLens: "strong_but_verify",
    humanSummary:
      "Aday frontend state ve API response ilişkisini iyi yakalıyor; Log/API/DB kanıtlarına değiniyor.",
    thinkingStyle: "Rol bağlamında teknik düşünme gösteriyor.",
    positiveSignals: [
      "Frontend state ve loading/error ayrımı güçlü.",
      "Log/API/DB kanıtlarına değiniyor.",
    ],
    mainRisks: [
      "SQL ve DB kaydı ile doğrulama konuşulmalı.",
      "Retry/idempotency kontrolü sınırlı.",
      "endpoint/log/tablo çıktısıyla gösterebilirsin?",
    ],
    firstVerificationPoint:
      "Payment callback tekrar gelirse raw event table ve DB kaydıyla reconciliation nasıl yapılır?",
    recommendedInterviewQuestions: [
      "Payment callback veya duplicate callback retry geldiğinde idempotency kontrolünü nasıl garanti edersin?",
      "SQL ve raw event table üzerinden hangi kaydı doğru kabul edersin?",
    ],
    interviewQuestionSet: {
      primaryQuestions: [
        {
          id: "bad-1",
          category: "Doğru kaynak / kayıt kararı",
          question:
            "Dashboard metriği ile raw event table farklı sonuç verdiğinde SQL üzerinden hangi kaydı doğru kabul edersin?",
          why: "DB kaydı ve reconciliation kontrolü doğrulanmalı.",
          signal: "SQL / DB kaydı",
          source: "technical_answer",
        },
        {
          id: "bad-2",
          category: "Production risk / guardrail",
          question:
            "Duplicate callback veya retry geldiğinde idempotency riskini nasıl kapatırsın?",
          why: "Payment callback tekrar işlenmemeli.",
          signal: "Retry/idempotency",
          source: "technical_answer",
        },
        {
          id: "bad-3",
          category: "Doğru kaynak / kayıt kararı",
          question:
            "Log/API/DB kayıtlarından hangisini hangi sırayla karşılaştırırsın?",
          why: "Hangi kaydı doğru kaynak kabul edeceği doğrulanmalı.",
          signal: "Log/API/DB",
          source: "technical_answer",
        },
        {
          id: "bad-4",
          category: "Production risk / guardrail",
          question:
            "Retry/idempotency kontrolü sınırlıysa duplicate callback riskini nasıl kapatırsın?",
          why: "Retry/idempotency kontrolü sınırlı.",
          signal: "Retry/idempotency",
          source: "technical_answer",
        },
      ],
      deepDiveQuestions: [
        {
          id: "bad-5",
          category: "Reconciliation / kalıcı doğrulama",
          question:
            "Reconciliation job ve operation panel response ile bu hatanın tekrar etmediğini nasıl kanıtlarsın?",
          why: "Reconciliation ve operation panel response kontrolü doğrulanmalı.",
          signal: "Reconciliation",
          source: "scenario_fallback",
        },
        {
          id: "bad-6",
          category: "Test / kalite kanıtı",
          question:
            "endpoint/log/tablo çıktısıyla gösterebilir misin?",
          why: "Tablo çıktısı üzerinden doğrulama bekleniyor.",
          signal: "endpoint/log/tablo çıktısı",
          source: "scenario_fallback",
        },
        {
          id: "bad-7",
          category: "Doğru kaynak / kayıt kararı",
          question:
            "Mobil uygulama response'u ile operasyon paneli response'unu karşılaştıracağını söylüyorsun; hangi kayıt doğru kaynak?",
          why: "Mobile app response ve operation panel response karşılaştırması netleşmeli.",
          signal: "operation panel response",
          source: "scenario_fallback",
        },
        {
          id: "bad-8",
          category: "Reconciliation / kalıcı doğrulama",
          question:
            "Raw event table, SQL ve DB kaydıyla reconciliation sonucunu nasıl kanıtlarsın?",
          why: "SQL / DB kaydı / raw event table kanıtı isteniyor.",
          signal: "SQL / DB kaydı",
          source: "scenario_fallback",
        },
      ],
    },
    voiceInterviewContext: "",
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
      limitingFactors: ["mobile app response ve operation panel response karşılaştırması belirsiz."],
      suggestedNextAction: "",
    },
  };
}
