import assert from "node:assert/strict";
import { createSeniorReviewDraftEvaluationWithDebug } from "../lib/evaluation/senior-review-engine";

type SeniorFixtureOptions = {
  scenarioAnswers: Array<{ label: string; value: string }>;
  followUpAnswers?: Array<{ question: string; answer: string }>;
  projectNote?: string;
  motivation?: string;
};

function makeSeniorCandidate(options: SeniorFixtureOptions) {
  return {
    id: "senior-review-calibration-fixture",
    applicationSource: "READY_SCENARIO_PACKAGE",
    scenarioPackageId: "pkg-senior-review",
    jobAnalysisId: "job-senior-backend",
    selectedSkills: ["REST API", "PostgreSQL", "Debugging"],
    supportingSkills: [],
    scenarioPackage: {
      id: "pkg-senior-review",
      scenarioMode: "SENIOR_REVIEW_SIMULATION",
      title: "Junior backend çözüm incelemesi",
      scenarioType: "Senior Teknik Liderlik Simülasyonu",
      rubricProfile: "senior-backend-review-data-consistency-v1",
      testedSkills: ["REST API", "PostgreSQL", "Debugging"],
      measuredSkillAreas: ["Problem framing", "Teknik teşhis"],
      seniorReviewCase: {
        knownIssuesForEvaluator: [
          "source of truth eksik",
          "idempotency/retry/reconciliation eksik",
        ],
      },
      jobAnalysis: {
        id: "job-senior-backend",
        companyName: "TelcoNet",
        jobTitle: "Senior Backend Developer",
        roleFamily: "Backend",
        seniority: "Senior",
        sector: "Telecom",
      },
    },
    dynamicScenarioAnswers: options.scenarioAnswers,
    dynamicFollowUpAnswers: options.followUpAnswers ?? [],
    motivation:
      options.motivation ??
      "Backend sistemlerinin güvenilir çalışması ve ekip içinde doğru teknik kararların alınması benim için önemli.",
    workStyleAnswers: {
      "senior-production-risk": 3,
      "senior-deadline-tradeoff": 3,
      "senior-code-review-priority": 3,
      "senior-architecture-ambiguity": 3,
      "senior-repeated-bug": 3,
      "senior-junior-incomplete-solution": 3,
    },
    githubProject: {
      repoUrl: "",
      note:
        options.projectNote ??
        "Daha önce backend sistemlerinde hata inceleme, servisler arası iletişim ve teknik değerlendirme süreçlerinde yer aldım.",
    },
    technicalFollowUp: {
      aiUsage: "Hayır, AI kullanmadım.",
    },
  } as any;
}

function percent(score: number, max: number) {
  return Math.round((score / max) * 100);
}

function evaluate(options: SeniorFixtureOptions) {
  const result = createSeniorReviewDraftEvaluationWithDebug(
    makeSeniorCandidate(options)
  );
  return {
    evaluation: result.evaluation,
    debug: result.debugJson as any,
  };
}

function assertLongGenericCap() {
  const { evaluation, debug } = evaluate({
    scenarioAnswers: [
      {
        label: "Çözümde doğru bulduğun noktalar",
        value:
          "Genel olarak çözüm doğru bir yöne temas ediyor. Ödeme sonrası abonelik bilgisinin güncellenmesi ve CRM tarafının bilgilendirilmesi gerektiğini düşünmesi olumlu. Bu tarz problemlerde sistemler arası iletişimin doğru kurulması önemlidir ve geliştiricinin problemi fark etmiş olması iyi bir başlangıçtır.",
      },
      {
        label: "Eksik veya riskli gördüğün noktalar",
        value:
          "Bu tarz problemlerde eksik veya riskli noktalar olabilir. Öncelikle sistemin genel akışı dikkatli şekilde incelenmeli, hangi tarafta hata oluştuğu anlaşılmalı ve ilgili ekiplerle birlikte çözüm planlanmalıdır. CRM, mobil uygulama ve ödeme tarafındaki süreçlerin uyumlu çalışması gerekir. Bu nedenle aceleyle karar vermek yerine problemi bütünsel değerlendirmek daha doğru olur.",
      },
      {
        label: "Production’a almadan önce ne isterdin?",
        value:
          "Production’a almadan önce çözümün test ortamında yeterince kontrol edilmesini isterdim. Farklı senaryolarda davranışına bakar, hata oluşturabilecek noktaların gözden geçirildiğinden emin olurdum. Kullanıcı deneyimini bozmayacak, operasyon ekibini zor durumda bırakmayacak ve ileride benzer sorunlara neden olmayacak bir yapı kurulması gerekir.",
      },
      {
        label: "Junior/Mid geliştiriciye nasıl feedback verirdin?",
        value:
          "Geliştiriciye çözümün iyi bir başlangıç olduğunu ama daha dikkatli düşünmesi gerektiğini söylerdim. Böyle durumlarda sadece problemi hızlı çözmeye değil, sistemin tamamına etkisini anlamaya çalışması önemlidir. Daha detaylı kontrol yapmasını, farklı ihtimalleri değerlendirmesini ve çözümünü daha net gerekçelendirmesini isterdim.",
      },
      {
        label: "Kalıcı çözüm veya ekip standardı önerin nedir?",
        value:
          "Kalıcı çözüm için ekip içinde daha düzenli kontrol süreçleri oluşturulmalı. Bu tarz hataların tekrar yaşanmaması adına review süreçleri güçlendirilmeli, ilgili ekiplerin daha koordineli çalışması sağlanmalı ve benzer problemlerde izlenecek genel bir standart belirlenmeli. Böylece hem teknik kalite hem de operasyonel güvenilirlik artar.",
      },
    ],
    followUpAnswers: [
      {
        question: "Bu feedback’i canlı code review’da nasıl ifade ederdin?",
        answer:
          "Canlı code review’da önce geliştiricinin problemi fark etmesini olumlu karşılardım. Sonra çözümün daha dikkatli düşünülmesi gerektiğini ve sistemin farklı parçalarına etkisinin daha iyi değerlendirilmesi gerektiğini söylerdim. Amacım hatayı göstermekten çok, geliştiricinin daha bütünsel düşünmesini sağlamak olurdu.",
      },
      {
        question:
          "Junior/Mid geliştiricinin öğrenmesi için hangi örneği veya kanıtı kullanırdın?",
        answer:
          "Benzer bir sistem probleminden örnek vererek çözümün sadece görünen hatayı kapatmaması gerektiğini anlatırdım. Loglar, test sonuçları ve kullanıcıya yansıyan davranışlar üzerinden konuyu açıklamaya çalışırdım. Böylece geliştirici problemi daha geniş açıdan değerlendirmeyi öğrenebilir.",
      },
      {
        question:
          "Deadline baskısı varsa hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?",
        answer:
          "Deadline varsa önce sistemi çalışır hale getirecek güvenli bir çözüm düşünürdüm. Ancak bunun kalıcı çözüm olmadığını ekibe açıkça belirtirdim. Sonrasında daha sağlam, sürdürülebilir ve benzer hataları önleyecek çözüm için ayrı bir plan yapılmasını isterdim.",
      },
      {
        question:
          "Bu problemi tekrar yaşamamak için ekip standardı olarak ne değiştirirdin?",
        answer:
          "Ekip içinde bu tarz problemlere karşı daha dikkatli review ve test süreçleri oluştururdum. Geliştiricilerin sadece kendi yazdığı kodu değil, sistemin genel etkisini de düşünmesini sağlayacak bir çalışma standardı belirlerdim. Ayrıca benzer sorunların tekrar etmemesi için ekip içinde düzenli teknik değerlendirme yapılmasını önerirdim.",
      },
      {
        question:
          "Bu cevabı hazırlarken AI kullandın mı? Kullandıysan nasıl destek aldın?",
        answer: "Hayır, AI kullanmadım.",
      },
    ],
    projectNote:
      "Daha önce backend sistemlerinde hata inceleme, servisler arası iletişim ve teknik değerlendirme süreçlerinde yer aldım. Bu tarz problemlerde genel sistem akışını anlamaya, ekip içinde doğru iletişim kurmaya ve kalıcı çözüm üretmeye önem veririm.",
    motivation:
      "Backend sistemlerinin güvenilir çalışması ve ekip içinde doğru teknik kararların alınması benim için önemli. Bu rol, hem teknik değerlendirme hem de ekip standardı oluşturma açısından ilgimi çekiyor. Karmaşık problemlerde daha düzenli ve sürdürülebilir çözümler üretmeyi seviyorum.",
  });

  const calibration = debug.shortAnswerCalibration;
  const breakdown = debug.scoreBreakdown.seniorScoreBreakdown;
  const strongSignals = debug.detectedSignals.strongSignals as string[];

  assert.equal(calibration.enabled, true);
  assert.equal(calibration.overallAnswerClass, "long_generic");
  assert.equal(calibration.longButGenericDetected, true);
  assert.equal(calibration.shortButStrongDetected, false);
  assert.notEqual(calibration.evidenceDensityOverall, "high");
  assert.ok(["low", "medium-low"].includes(calibration.evidenceDensityOverall));
  assert.equal(calibration.followUpSeverity, "required");
  assert.equal(calibration.scoreCapsApplied, true);
  assert.equal(debug.scoreCapsApplied, true);
  assert.ok(
    debug.capsApplied.some((cap: any) =>
      String(cap.reason).includes("LONG_GENERIC")
    )
  );
  assert.ok(evaluation.overallFit <= 60, `overallFit=${evaluation.overallFit}`);
  assert.ok(evaluation.overallFit >= 45, `overallFit=${evaluation.overallFit}`);
  assert.ok(["C", "D"].includes(evaluation.segment));
  assert.ok(debug.scoreBreakdown.dynamicTechnicalScenarioScore <= 60);
  assert.ok(percent(breakdown.problemFraming.score, breakdown.problemFraming.max) <= 65);
  assert.ok(percent(breakdown.technicalDiagnosis.score, breakdown.technicalDiagnosis.max) <= 55);
  assert.ok(percent(breakdown.architectureTradeoff.score, breakdown.architectureTradeoff.max) <= 50);
  assert.ok(percent(breakdown.productionRiskReliability.score, breakdown.productionRiskReliability.max) <= 50);
  assert.ok(percent(breakdown.reviewFeedbackQuality.score, breakdown.reviewFeedbackQuality.max) <= 70);
  assert.ok(percent(breakdown.teamEnablementStandards.score, breakdown.teamEnablementStandards.max) <= 60);
  assert.ok(percent(breakdown.communicationClarity.score, breakdown.communicationClarity.max) <= 75);
  assert.equal(
    strongSignals.some((signal) => /uzunluk skor şişirmemeli/i.test(signal)),
    false
  );
}

function assertShortStrongStillPasses() {
  const { evaluation, debug } = evaluate({
    scenarioAnswers: [
      {
        label: "Eksik veya riskli gördüğün noktalar",
        value:
          "CRM webhook’u tek başına yeterli garanti değil. Subscription service source of truth olmalı; payment success event’i idempotent işlenmeli, CRM timeout/retry durumları audit log ve reconciliation ile izlenmeli.",
      },
      {
        label: "Junior/Mid geliştiriciye nasıl feedback verirdin?",
        value:
          "İyi başlangıcı kabul eder, sonra subscription source of truth, payment event idempotency, CRM retry/audit log ve reconciliation kanıtlarını birlikte kontrol etmesini isterdim.",
      },
    ],
    projectNote:
      "Incident, service state, event flow, data model, rollback, reconciliation, team guardrail and audit/correlation work.",
  });

  assert.equal(debug.shortAnswerCalibration.overallAnswerClass, "short_precise");
  assert.equal(debug.shortAnswerCalibration.shortButStrongDetected, true);
  assert.equal(debug.shortAnswerCalibration.evidenceDensityOverall, "high");
  assert.equal(debug.shortAnswerCalibration.scoreCapsApplied, false);
  assert.ok(evaluation.overallFit >= 70);
}

function assertShortGenericStillCapped() {
  const { evaluation, debug } = evaluate({
    scenarioAnswers: [
      {
        label: "Eksik veya riskli gördüğün noktalar",
        value: "Loglara bakarım, hatayı bulup CRM tarafını düzeltirim.",
      },
      {
        label: "Production’a almadan önce ne isterdin?",
        value:
          "Test ortamında kontrol eder, loglarda hata olmadığını görürsem production’a alırım.",
      },
      {
        label: "Junior/Mid geliştiriciye nasıl feedback verirdin?",
        value:
          "Çözüm iyi ama daha dikkatli kontrol etmesi gerektiğini söylerdim.",
      },
    ],
  });

  assert.equal(debug.shortAnswerCalibration.shortAnswerRisk, true);
  assert.equal(debug.shortAnswerCalibration.followUpSeverity, "required");
  assert.equal(debug.shortAnswerCalibration.scoreCapsApplied, true);
  assert.ok(evaluation.overallFit <= 60);
}

assertLongGenericCap();
assertShortStrongStillPasses();
assertShortGenericStillCapped();

console.log("senior-review-long-generic-calibration.test.ts passed");
