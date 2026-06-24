import assert from "node:assert/strict";
import { createSeniorReviewDraftEvaluationWithDebug } from "../lib/evaluation/senior-review-engine";

type SeniorFixtureOptions = {
  scenarioAnswers: Array<{ label: string; value: string }>;
  followUpAnswers: Array<{ question: string; answer: string }>;
  projectNote: string;
  motivation: string;
  workStyleAnswers?: Record<string, number>;
};

function makeFullstackSaasCandidate(options: SeniorFixtureOptions) {
  return {
    id: "senior-fullstack-saas-fixture",
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageId: "pkg-fullstack-saas-senior",
    jobAnalysisId: "job-fullstack-saas-senior",
    selectedSkills: ["REST API", "React", "Yetkilendirme", "Veri modelleme"],
    supportingSkills: ["Feature flags", "Migration", "Observability"],
    scenarioPackage: {
      id: "pkg-fullstack-saas-senior",
      scenarioMode: "SENIOR_REVIEW_SIMULATION",
      title: "Feature flag, billing plan ve API permission çözümünü review etme",
      scenarioType: "Senior Teknik Liderlik Simülasyonu",
      rubricProfile: "senior-fullstack-review-state-consistency-v1",
      testedSkills: ["REST API", "React", "Yetkilendirme", "Veri modelleme"],
      measuredSkillAreas: ["Problem framing", "Teknik teşhis", "Production risk ve reliability"],
      seniorReviewCase: {
        knownIssuesForEvaluator: [
          "billing plan source of truth eksik",
          "permission contract ve rollback planı eksik",
        ],
      },
      jobAnalysis: {
        id: "job-fullstack-saas-senior",
        companyName: "CoreOps",
        jobTitle: "Senior Fullstack Developer",
        roleFamily: "Fullstack",
        seniority: "Senior",
        sector: "SaaS",
      },
    },
    dynamicScenarioAnswers: options.scenarioAnswers,
    dynamicFollowUpAnswers: options.followUpAnswers,
    motivation: options.motivation,
    workStyleAnswers:
      options.workStyleAnswers ??
      {
        "senior-production-risk": 5,
        "senior-deadline-tradeoff": 5,
        "senior-code-review-priority": 5,
        "senior-architecture-ambiguity": 5,
        "senior-repeated-bug": 5,
        "senior-junior-incomplete-solution": 5,
      },
    githubProject: {
      repoUrl: "",
      note: options.projectNote,
    },
    technicalFollowUp: {
      aiUsage: "AI kullanmadım.",
    },
  } as any;
}

function evaluate(options: SeniorFixtureOptions) {
  const result = createSeniorReviewDraftEvaluationWithDebug(
    makeFullstackSaasCandidate(options)
  );
  return {
    evaluation: result.evaluation,
    debug: result.debugJson as any,
  };
}

function percent(score: number, max: number) {
  return Math.round((score / max) * 100);
}

function assertWeakMixedGenericIsCapped() {
  const { evaluation, debug } = evaluate({
    scenarioAnswers: [
      {
        label: "Çözümde doğru bulduğun noktalar",
        value:
          "Çözüm genel olarak doğru bir noktaya temas ediyor. Plan değişiminden sonra frontend ve backend tarafında bazı değerlerin güncellenmesi gerektiğini fark etmesi olumlu. Cache temizliği de bu tarz problemlerde işe yarayabilecek pratik bir adımdır.",
      },
      {
        label: "Eksik veya riskli gördüğün noktalar",
        value:
          "Eksik taraf, problemin sadece cache temizliğiyle tamamen çözülüp çözülmeyeceğinin net olmaması. Böyle durumlarda frontend, backend ve veritabanı tarafı birlikte kontrol edilmelidir. Ayrıca farklı kullanıcı senaryolarında aynı hatanın tekrar oluşup oluşmayacağı test edilmelidir.",
      },
      {
        label: "Production’a almadan önce ne isterdin?",
        value:
          "Production’a almadan önce çözümün test ortamında denenmesini isterdim. Plan değişikliği yapılan birkaç kullanıcı üzerinde frontend ekranı ve backend cevabı kontrol edilmeli. Eğer hata tekrar etmiyorsa çözüm kontrollü şekilde production’a alınabilir.",
      },
      {
        label: "Junior/Mid geliştiriciye nasıl feedback verirdin?",
        value:
          "Çözümün iyi bir başlangıç olduğunu söylerdim. Ancak sadece ilk akla gelen çözümü uygulamak yerine sistemi daha geniş düşünmesi gerektiğini belirtirdim. Frontend ve backend tarafındaki etkileri birlikte değerlendirmesini ve çözümünü daha net açıklamasını isterdim.",
      },
      {
        label: "Kalıcı çözüm veya ekip standardı önerin nedir?",
        value:
          "Benzer hataların tekrar yaşanmaması için ekip içinde daha dikkatli review ve test süreçleri oluşturulmalı. Plan değişikliği gibi konularda frontend ve backend ekiplerinin birlikte kontrol yapması gerekir. Böylece sistem daha güvenilir hale gelir.",
      },
    ],
    followUpAnswers: [
      {
        question: "Bu feedback’i canlı code review’da nasıl ifade ederdin?",
        answer:
          "Önce çözümün mantıklı bir başlangıç olduğunu söylerdim. Sonra bu tarz problemlerde sadece cache tarafına değil, sistemin tamamına bakılması gerektiğini anlatırdım. Amacım geliştiricinin daha bütünsel düşünmesini sağlamak olurdu.",
      },
      {
        question:
          "Junior/Mid geliştiricinin öğrenmesi için hangi örneği veya kanıtı kullanırdın?",
        answer:
          "Benzer bir kullanıcıda plan değişikliği yaptıktan sonra ekranın ve backend cevabının aynı sonucu gösterip göstermediğine bakardım. Eğer farklılık varsa bunun nedenini birlikte inceleyerek problemi daha iyi anlamasını sağlardım.",
      },
      {
        question:
          "Deadline baskısı varsa hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?",
        answer:
          "Deadline varsa önce kullanıcıyı etkileyen sorunu hızlıca azaltacak güvenli bir çözüm seçerdim. Daha sonra kalıcı çözüm için ekip içinde ayrıca plan yapılmasını isterdim. Öncelik, sistemi çalışır halde tutmak olurdu.",
      },
      {
        question:
          "Bu problemi tekrar yaşamamak için ekip standardı olarak ne değiştirirdin?",
        answer:
          "Plan değişikliklerinde daha düzenli test yapılmasını ve frontend-backend kontrollerinin birlikte yürütülmesini önerirdim. Review sürecinde bu tarz etkilerin daha dikkatli incelenmesi gerekir.",
      },
    ],
    projectNote:
      "Daha önce farklı sistemlerde frontend ve backend tarafında veri tutarlılığı problemlerini inceleme fırsatım oldu. Genel olarak bu tarz durumlarda sistemin farklı parçalarını birlikte kontrol etmeye ve ekip içinde doğru iletişim kurmaya önem veririm.",
    motivation:
      "Bu rol benim için uygun çünkü frontend ve backend tarafını birlikte düşünmeyi seviyorum. Teknik problemlerde ekiplerle birlikte çalışarak daha düzenli ve güvenilir çözümler üretmek istiyorum.",
  });

  const calibration = debug.shortAnswerCalibration;
  const breakdown = debug.scoreBreakdown.seniorScoreBreakdown;
  const strongSignals = debug.detectedSignals.strongSignals as string[];

  assert.ok(evaluation.overallFit <= 60, `overallFit=${evaluation.overallFit}`);
  assert.ok(evaluation.overallFit >= 40, `overallFit=${evaluation.overallFit}`);
  assert.ok(["C", "D"].includes(evaluation.segment));
  assert.equal(evaluation.evidenceConfidence, "LOW");
  assert.ok(debug.scoreBreakdown.dynamicTechnicalScenarioScore <= 60);
  assert.equal(debug.scoreCapsApplied, true);
  assert.ok(
    debug.capsApplied.some((cap: any) =>
      String(cap.reason).includes("WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP")
    )
  );
  assert.equal(calibration.evidenceDensityOverall, "low");
  assert.equal(calibration.shortAnswerRisk, true);
  assert.equal(calibration.followUpSeverity, "required");
  assert.equal(calibration.scoreCapsApplied, true);
  assert.equal(calibration.shortButStrongDetected, false);
  assert.ok(calibration.hardTechnicalAnchorCount <= 2);
  assert.ok(percent(breakdown.problemFraming.score, breakdown.problemFraming.max) <= 55);
  assert.ok(percent(breakdown.technicalDiagnosis.score, breakdown.technicalDiagnosis.max) <= 50);
  assert.ok(percent(breakdown.architectureTradeoff.score, breakdown.architectureTradeoff.max) <= 45);
  assert.ok(percent(breakdown.productionRiskReliability.score, breakdown.productionRiskReliability.max) <= 45);
  assert.ok(percent(breakdown.reviewFeedbackQuality.score, breakdown.reviewFeedbackQuality.max) <= 60);
  assert.ok(percent(breakdown.teamEnablementStandards.score, breakdown.teamEnablementStandards.max) <= 50);
  assert.ok(percent(breakdown.communicationClarity.score, breakdown.communicationClarity.max) <= 65);
  assert.equal(
    strongSignals.some((signal) =>
      /Kısa ama nokta atışı|Hemen görüşülmeli|güçlü senior sinyal/i.test(signal)
    ),
    false
  );
  assert.ok(debug.scoreBreakdown.workStyleScore >= 80);
  assert.ok(debug.scoreBreakdown.workStyleScore <= 90);
  assert.ok(debug.scoreBreakdown.ownershipScore >= 90);
}

function assertStrongFullstackSaasStillPasses() {
  const { evaluation, debug } = evaluate({
    scenarioAnswers: [
      {
        label: "Çözümde doğru bulduğun noktalar",
        value:
          "Junior çözüm feature flag ve cache tarafındaki semptomu fark ediyor; bu iyi başlangıç. Ancak asıl karar billing plan source of truth ile API permission contract arasında kurulmalı. Bu farkı review’da özellikle ayırırdım: UI flag yalnızca görünen katman, permission kararını hangi backend contract’ın garanti ettiği ayrıca kanıtlanmalı.",
      },
      {
        label: "Eksik veya riskli gördüğün noktalar",
        value:
          "Billing plan canonical source of truth olmalı; feature flag yalnızca projection. API permission endpoint contract plan state ile uyumlu değilse affected tenant/user listesi çıkarılmalı, audit/correlation id ile hangi request eski permission döndürdü izlenmeli.",
      },
      {
        label: "Production’a almadan önce ne isterdin?",
        value:
          "Migration compatibility ve rollback planı isterdim. Partial rollout sırasında permission mismatch alert’i, observability dashboard’u ve reconciliation job ile eski plan/permission kayıtlarını onarmayı doğrulardım.",
      },
      {
        label: "Junior/Mid geliştiriciye nasıl feedback verirdin?",
        value:
          "Cache temizliği semptomu azaltabilir derdim; sonra ona source of truth, permission contract ve rollback kanıtlarını birlikte göstermesini isterdim. Guiding question olarak: hangi sistem plan kararının sahibi ve hangi contract bunu garanti ediyor? Ayrıca PR’da hangi tenant’ın etkilendiğini, hangi audit trace ile bunu kanıtladığını ve rollback sırasında kullanıcıya ne görüneceğini yazmasını isterdim.",
      },
      {
        label: "Kalıcı çözüm veya ekip standardı önerin nedir?",
        value:
          "Plan değişikliği PR checklist’ine API permission contract testi, idempotent plan update, audit/correlation id, rollout/rollback kontrolü ve reconciliation alarmı eklerdim.",
      },
    ],
    followUpAnswers: [
      {
        question: "Bu feedback’i canlı code review’da nasıl ifade ederdin?",
        answer:
          "Önce doğru başlangıcı söyler, sonra source of truth ve permission contract kanıtlarını sorardım. Böylece junior sadece fix değil karar modeli öğrenir.",
      },
      {
        question:
          "Junior/Mid geliştiricinin öğrenmesi için hangi örneği veya kanıtı kullanırdın?",
        answer:
          "Aynı tenant için billing plan event’i, permission endpoint response’u ve audit/correlation id trace’ini yan yana gösterirdim.",
      },
      {
        question:
          "Deadline baskısı varsa hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?",
        answer:
          "Hızlı fix cache/flag invalidation olabilir ama rollout guard, rollback ve reconciliation planı olmadan kalıcı çözüm diye kapatmazdım.",
      },
      {
        question:
          "Bu problemi tekrar yaşamamak için ekip standardı olarak ne değiştirirdin?",
        answer:
          "Billing/permission değişiklikleri için contract test, affected tenant listesi, observability alert ve PR checklist standardı eklerdim.",
      },
    ],
    projectNote:
      "Feature flag migration, permission contract, rollback, audit/correlation id, reconciliation and rollout guardrail work in SaaS systems.",
    motivation:
      "Senior full-stack rollerinde plan, permission, API contract ve migration risklerini ekip standardına dönüştürmek istiyorum.",
  });

  const calibration = debug.shortAnswerCalibration;

  assert.ok(evaluation.overallFit >= 85, `overallFit=${evaluation.overallFit}`);
  assert.ok(["A", "B"].includes(evaluation.segment));
  assert.equal(debug.scoreCapsApplied, false);
  assert.equal(calibration.evidenceDensityOverall, "high");
  assert.equal(calibration.overallAnswerClass, "long_strong");
  assert.ok(calibration.hardTechnicalAnchorCount >= 3);
}

assertWeakMixedGenericIsCapped();
assertStrongFullstackSaasStillPasses();

console.log("senior-review-weak-mixed-generic-cap.test.ts passed");
