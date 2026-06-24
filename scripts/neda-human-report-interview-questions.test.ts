import assert from "node:assert/strict";
import { generateNedaHumanReport } from "../lib/neda-human-report/generator";
import { formatHumanReportForCompanyDisplay } from "../lib/neda-human-report/display";
import { buildHumanReportAiCacheKey } from "../lib/neda-human-report/ai-narrative/cache-key";
import { buildAiNarrativeInput } from "../lib/neda-human-report/ai-narrative/generator";
import type { NedaHumanReportInput } from "../lib/neda-human-report/types";

function baseInput(
  overrides: Partial<NedaHumanReportInput> = {}
): NedaHumanReportInput {
  return {
    applicationId: "questions-test",
    candidateId: "questions-test",
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    overallFit: 82,
    segment: "B",
    evidenceConfidence: "MEDIUM",
    strongSignals: [],
    weakSignals: [],
    missingSignals: [],
    detectedRisks: [],
    shortAnswerCalibration: {
      evidenceDensityOverall: "medium",
      hardTechnicalAnchorCount: 2,
      followUpSeverity: "soft",
    },
    ...overrides,
  };
}

function display(input: NedaHumanReportInput) {
  const report = generateNedaHumanReport(input);
  return formatHumanReportForCompanyDisplay(report, {
    roleFamily: input.roleFamily,
    sector: input.sector,
    seniority: input.seniority,
  });
}

function assertStrongSeniorFullstackSaasQuestions() {
  const report = display(
    baseInput({
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "HIGH",
      strongSignals: [
        "permission state, feature flag, billing plan ve source of truth ilişkisini kuruyor",
        "rollback ve reconciliation production planına bağlanıyor",
      ],
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 8,
        overallAnswerClass: "long_strong",
      },
    })
  );
  const questions = report.recommendedInterviewQuestions.join(" ");

  assert.match(questions, /permission state|feature flag|billing plan|source of truth/i);
  assert.match(questions, /çeliştiğinde|kararını nasıl savunursun|production|rollback/i);
  assert.doesNotMatch(questions, /CRM webhook|telecom paket/i);
}

function assertTelecomServiceStateDoesNotLeakPayment() {
  const report = display(
    baseInput({
      roleFamily: "Backend",
      sector: "Telecom",
      overallFit: 76,
      segment: "B",
      strongSignals: ["service state, log, API response ve data model ilişkisini kuruyor"],
      weakSignals: ["source of truth kararı görüşmede doğrulanmalı"],
    })
  );
  const questions = report.recommendedInterviewQuestions.join(" ");

  assert.match(questions, /service state|log|API|veri modeli|DB/i);
  assert.doesNotMatch(questions, /CRM|payment|ödeme|subscription|billing plan|permission/i);
}

function assertWeakGenericQuestions() {
  const report = display(
    baseInput({
      overallFit: 57,
      segment: "C",
      evidenceConfidence: "LOW",
      weakMixedGenericCapApplied: true,
      weakSignals: ["genel olarak kontrol edeceğini söylüyor"],
      missingSignals: ["kanıt sırası ve source of truth kararı eksik"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        hardTechnicalAnchorCount: 1,
        followUpSeverity: "required",
      },
    })
  );
  const questions = report.recommendedInterviewQuestions.join(" ");

  assert.match(questions, /ilk iki teknik kanıt|hangi kaydı doğru kabul|log\/API\/DB/i);
  assert.doesNotMatch(questions, /yalnızca.*production.*guardrail/i);
}

function assertLongGenericQuestions() {
  const report = display(
    baseInput({
      overallFit: 57,
      segment: "C",
      evidenceConfidence: "LOW",
      longGenericCapApplied: true,
      weakSignals: ["teknik kanıt yoğunluğu sınırlı"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        longButGenericDetected: true,
        overallAnswerClass: "long_generic",
        followUpSeverity: "required",
      },
    })
  );

  assert.match(report.recommendedInterviewQuestions.join(" "), /gerçek.*proje|incident|log|API|kanıt/i);
}

function assertShortPreciseQuestions() {
  const report = display(
    baseInput({
      overallFit: 88,
      segment: "A",
      evidenceConfidence: "MEDIUM",
      strongSignals: ["idempotency ve retry riskini kısa ama doğru yakalıyor"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 4,
        shortButStrongDetected: true,
        overallAnswerClass: "short_precise",
      },
    })
  );

  assert.match(report.recommendedInterviewQuestions.join(" "), /Kısa cevabında|idempotency|retry|hangi veriyle/i);
}

function assertLowFitQuestions() {
  const report = display(
    baseInput({
      overallFit: 34,
      segment: "D",
      evidenceConfidence: "LOW",
      weakSignals: ["teknik kanıt yok"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        hardTechnicalAnchorCount: 0,
      },
    })
  );

  assert.match(report.recommendedInterviewQuestions.join(" "), /ilk hangi|sorunun kaynağını|temel|kanıt/i);
  assert.equal(report.segmentReasoning.segment, "D");
}

function assertCandidateSpecificVariation() {
  const strong = display(baseInput({
    overallFit: 91,
    segment: "A",
    evidenceConfidence: "HIGH",
    strongSignals: ["permission state, feature flag ve billing plan ilişkisini kuruyor"],
    shortAnswerCalibration: { evidenceDensityOverall: "high", hardTechnicalAnchorCount: 8 },
  })).recommendedInterviewQuestions;
  const long = display(baseInput({
    overallFit: 57,
    segment: "C",
    longGenericCapApplied: true,
    shortAnswerCalibration: { evidenceDensityOverall: "low", longButGenericDetected: true },
  })).recommendedInterviewQuestions;
  const weak = display(baseInput({
    overallFit: 55,
    segment: "C",
    evidenceConfidence: "LOW",
    missingSignals: ["kanıt sırası eksik"],
    shortAnswerCalibration: { evidenceDensityOverall: "low" },
  })).recommendedInterviewQuestions;

  assert.notDeepEqual(strong, long);
  assert.notDeepEqual(strong, weak);
  assert.notDeepEqual(long, weak);
}

function assertSameScenarioDifferentCandidatesUseDifferentAnchors() {
  const sharedScenario = {
    title: "NovaRetail ödeme sonrası abonelik state tutarsızlığı",
    scenarioType: "Backend debugging",
    companyContext:
      "NovaRetail e-commerce backend servislerinde payment, subscription ve cache akışları birlikte çalışır.",
    problemContext:
      "Payment success sonrası bazı kullanıcılarda abonelik state'i eski kalıyor.",
    reportedProblems: [
      "Payment success görünüyor",
      "Subscription state eski kalıyor",
      "Operasyon paneli farklı response gösteriyor",
    ],
    candidateTask:
      "Payment transaction, subscription state, cache ve event log kayıtlarını karşılaştır.",
  } as any;

  const emir = generateNedaHumanReport(
    baseInput({
      roleFamily: "Backend",
      sector: "E-commerce",
      scenarioMetadata: sharedScenario,
      strongSignals: [
        "idempotency, retry, cache invalidation ve reconciliation job öneriyor",
      ],
      weakSignals: ["proje katkısı doğrulanmalı"],
      technicalAnswerSnippets: [
        {
          label: "Çözüm",
          value:
            "Payment success sonrası subscription update, cache invalidation ve reconciliation job öneririm. Duplicate callback için idempotency key ve event processing tablosu kullanırım.",
        },
      ],
      followUpAnswerSnippets: [
        {
          label: "Kritik karar",
          value:
            "Aynı event ikinci kez işlenmesin diye transactionId ve eventId ile karar veririm.",
        },
      ],
      githubProjectNote:
        "Payment callback ve order state yönetimi olan bir backend API projesi yaptım.",
    })
  );

  const baran = generateNedaHumanReport(
    baseInput({
      roleFamily: "Backend",
      sector: "E-commerce",
      scenarioMetadata: sharedScenario,
      strongSignals: ["cache ve endpoint response farkını kontrol ediyor"],
      missingSignals: [
        "idempotency/reconciliation/data model derinliği sınırlı",
      ],
      technicalAnswerSnippets: [
        {
          label: "Debugging",
          value:
            "Cache ve endpoint response farkını kontrol ederim. Loglara bakarım ve userId/packageId/paymentStatus alanlarını incelerim.",
        },
      ],
      followUpAnswerSnippets: [
        {
          label: "Kritik alanlar",
          value:
            "userId, packageId, paymentStatus ve updatedAt alanları kritik olur.",
        },
      ],
    })
  );

  const emirPrimary = emir.interviewQuestionSet!.primaryQuestions;
  const baranPrimary = baran.interviewQuestionSet!.primaryQuestions;
  const emirQuestions = emirPrimary.map((question) => question.question);
  const baranQuestions = baranPrimary.map((question) => question.question);
  const overlap = emirQuestions.filter((question) => baranQuestions.includes(question));
  const baranAnchorTypes = baranPrimary.map((question) => question.anchorType);
  const baranCacheAnchorCount = baranPrimary.filter((question) =>
    /cache.*endpoint.*response|endpoint response fark/i.test(question.anchor ?? question.question)
  ).length;

  assert.equal(emirPrimary.length, 3);
  assert.equal(baranPrimary.length, 3);
  assert.ok(overlap.length <= 1, `overlap=${overlap.join(" | ")}`);
  assert.notDeepEqual(emirQuestions, baranQuestions);
  assert.match(emirQuestions.join(" "), /idempotency|Duplicate callback|reconciliation/i);
  assert.match(baranQuestions.join(" "), /cache|endpoint|userId|paymentStatus/i);
  assert.equal(new Set(baranAnchorTypes).size, baranAnchorTypes.length);
  assert.ok(
    baranCacheAnchorCount <= 1,
    `cache anchor repeated ${baranCacheAnchorCount} times`
  );
  assert.ok(baranPrimary.some((question) => question.anchorType === "follow_up"));
  assert.ok(
    baranPrimary.some((question) =>
      /kalıcı|reconciliation|monitoring|test|idempotency|tekrar işleme/i.test(
        `${question.question} ${question.why}`
      )
    )
  );
  assert.ok(
    emirPrimary.every((question) => question.anchor || question.source !== "scenario_fallback")
  );
  assert.ok(
    baranPrimary.every((question) => question.anchor || question.source !== "scenario_fallback")
  );
}

function assertQuestionSetMetadataAndDiversity() {
  const report = generateNedaHumanReport(
    baseInput({
      roleFamily: "Backend",
      sector: "E-commerce",
      scenarioMetadata: {
        title: "Payment success sonrası order state tutarsızlığı",
        problemContext:
          "Payment transaction success ama order state pending ve inventory movement eksik.",
      } as any,
      strongSignals: ["payment transaction, order state ve event log karşılaştırıyor"],
      missingSignals: ["source of truth ve production guardrail görüşmede açılmalı"],
      technicalAnswerSnippets: [
        {
          label: "Problem analizi",
          value:
            "Payment transaction success, order state ve event log kayıtlarını karşılaştırırım.",
        },
      ],
      githubProjectNote: "CRUD ağırlıklı REST API projesinde order endpointleri geliştirdim.",
      aiUsageDeclared: true,
      aiUsageExplanation: "Evet, taslak için AI desteği aldım.",
    })
  );
  const set = report.interviewQuestionSet!;
  const categories = set.primaryQuestions.map((question) => question.category);
  const anchorTypes = set.primaryQuestions.map((question) => question.anchorType);
  const primaryText = set.primaryQuestions.map((question) => question.question).join(" ");
  const deepText = set.deepDiveQuestions.map((question) => question.question).join(" ");
  const deepAnchorCounts = set.deepDiveQuestions.reduce<Record<string, number>>(
    (counts, question) => {
      const key = question.anchorType ?? question.source;
      counts[key] = (counts[key] ?? 0) + 1;
      return counts;
    },
    {}
  );

  assert.equal(set.primaryQuestions.length, 3);
  assert.equal(set.deepDiveQuestions.length, 5);
  assert.equal(new Set(categories).size, categories.length);
  assert.equal(new Set(anchorTypes).size, anchorTypes.length);
  assert.ok(
    Object.values(deepAnchorCounts).every((count) => count <= 2),
    JSON.stringify(deepAnchorCounts)
  );
  assert.ok(categories.some((category) => /Doğru kaynak/.test(category)));
  assert.ok(
    categories.some((category) =>
      /Production|Reconciliation|Test/.test(category)
    )
  );
  assert.doesNotMatch(primaryText, /^(Bu problem|Bu çözüm|Bu karar|Bu senaryo)/i);
  assert.match(deepText, /GitHub|proje|REST API|endpoint/i);
  assert.match(deepText, /AI desteği|AI/i);
  assert.doesNotMatch(set.primaryQuestions[0].question, /AI desteği/i);
}

function assertDataAnalyticsInterviewQuestionsAndVerificationAreRoleAware() {
  const report = generateNedaHumanReport(
    baseInput({
      roleFamily: "Data/Analytics",
      sector: "SaaS",
      seniority: "Junior",
      overallFit: 64,
      segment: "C",
      evidenceConfidence: "MEDIUM",
      scenarioMetadata: {
        title: "Funnel Adımında Anlık Kullanıcı Düşüşünü Araştırma",
        scenarioType: "Junior data product analytics senaryosu",
        companyContext:
          "PulseMetric ürün ekiplerine dashboard, funnel ve event tracking metrikleri sunar.",
        problemContext:
          "Funnel'ın 2. adımında anlık kullanıcı düşüşü dashboard'da görünür; ham event kaynağıyla tutarlılık doğrulanmalıdır.",
        candidateTask:
          "Dashboard metriğini SQL, event adı, segment filtresi ve metrik tanımı üzerinden doğrula.",
      } as any,
      strongSignals: [
        "SQL ile COUNT DISTINCT user_id ve event_name kontrolüne temas ediyor",
        "dashboard metriği ile ham event kaynağını karşılaştırıyor",
      ],
      weakSignals: [
        "metric definition ve segment/duplicate user kontrolü sınırlı",
        "data validation kanıt sırası görüşmede açılmalı",
      ],
      missingSignals: ["event_timestamp sıralaması detaylandırılmalı"],
      technicalAnswerSnippets: [
        {
          label: "Problem analizi",
          value:
            "Funnel ikinci adımındaki düşüş için dashboard sayısını SQL ile COUNT DISTINCT user_id üzerinden kontrol ederim. event_name ve event_date aralığına bakarım.",
        },
        {
          label: "Debugging",
          value:
            "Segment filtresi varsa etkisini incelerim ve ham event tablosu ile dashboard sonucunu karşılaştırırım.",
        },
      ],
      followUpAnswerSnippets: [
        {
          label: "Kritik karar",
          value:
            "Metrik tanımı, zaman aralığı ve event_name kararını netleştirip SQL çıktısını buna göre yorumlarım.",
        },
      ],
      githubProjectNote:
        "Funnel analizi yaptığım bir data dashboard projesinde SQL query çıktıları kullandım.",
      aiUsageDeclared: true,
      aiUsageExplanation: "Taslak kontrolü için AI desteği aldım.",
    })
  );
  const set = report.interviewQuestionSet!;
  const allQuestionText = [
    ...set.primaryQuestions,
    ...set.deepDiveQuestions,
  ].map((question) => `${question.question} ${question.why}`).join(" ");

  assert.equal(set.primaryQuestions.length, 3);
  assert.equal(set.deepDiveQuestions.length, 5);
  assert.match(allQuestionText, /SQL|event|dashboard|funnel|metrik|metric|segment/i);
  assert.doesNotMatch(
    allQuestionText,
    /retry|idempotency|callback|billing|feature flag|permission|yetki/i
  );
  assert.match(
    report.firstVerificationPoint,
    /dashboard|event|funnel|metrik|metric|SQL/i
  );
  assert.doesNotMatch(
    `${report.firstVerificationPoint} ${report.voiceInterviewContext}`,
    /billing|feature flag|permission|yetki/i
  );
}

function assertShortAnswerFallbackIsContextual() {
  const report = generateNedaHumanReport(
    baseInput({
      roleFamily: "Backend",
      sector: "E-commerce",
      scenarioMetadata: {
        title: "Ödeme başarılı ama sipariş state eski",
        problemContext:
          "Payment success görünürken order state pending kalıyor.",
      } as any,
      technicalAnswerSnippets: [{ label: "Kısa cevap", value: "Loglara bakarım." }],
      weakSignals: ["kanıt sırası eksik"],
    })
  );
  const text = report.interviewQuestionSet!.primaryQuestions
    .map((question) => question.question)
    .join(" ");
  assert.doesNotMatch(text, /Bu problemi nasıl doğrularsın|Bu çözümü doğrulamak için hangi test/i);
  assert.match(text, /ödeme|order|sipariş|log|API|DB|state/i);
}

function assertSectorLeakage() {
  const logistics = display(baseInput({
    roleFamily: "Backend",
    sector: "Logistics",
    weakSignals: ["event ordering ve ETA kontrolü eksik"],
  }));
  assert.doesNotMatch(logistics.recommendedInterviewQuestions.join(" "), /billing|permission|CRM/i);

  const fintech = display(baseInput({
    roleFamily: "Backend",
    sector: "Fintech",
    weakSignals: ["duplicate webhook ve ledger reconciliation eksik"],
  }));
  assert.match(fintech.recommendedInterviewQuestions.join(" "), /transaction|ledger|payment callback|idempotent/i);
  assert.doesNotMatch(fintech.recommendedInterviewQuestions.join(" "), /CRM|subscription/i);
}

function assertCacheVersionBump() {
  const input = baseInput();
  const report = generateNedaHumanReport(input);
  const key = buildHumanReportAiCacheKey({
    aiInput: buildAiNarrativeInput(input, report),
    provider: "mock",
    model: "mock-v1",
  });

  assert.match(key.cacheKey, /2026-05-31-v3/);
}

assertStrongSeniorFullstackSaasQuestions();
assertTelecomServiceStateDoesNotLeakPayment();
assertWeakGenericQuestions();
assertLongGenericQuestions();
assertShortPreciseQuestions();
assertLowFitQuestions();
assertCandidateSpecificVariation();
assertSameScenarioDifferentCandidatesUseDifferentAnchors();
assertQuestionSetMetadataAndDiversity();
assertDataAnalyticsInterviewQuestionsAndVerificationAreRoleAware();
assertShortAnswerFallbackIsContextual();
assertSectorLeakage();
assertCacheVersionBump();

console.log("neda-human-report-interview-questions.test.ts passed");
