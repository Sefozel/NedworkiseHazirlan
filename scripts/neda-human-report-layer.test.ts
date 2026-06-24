import assert from "node:assert/strict";
import {
  generateNedaHumanReport,
  selectNarrativeLens,
} from "../lib/neda-human-report/generator";
import {
  actionConsistencyNote,
  dedupeHumanReportItems,
  formatHumanReportForCompanyDisplay,
} from "../lib/neda-human-report/display";
import { positiveSignalsSectionTitle } from "../components/company/report/human-report-section";
import type { NedaHumanReportInput } from "../lib/neda-human-report/types";

function baseInput(
  overrides: Partial<NedaHumanReportInput> = {}
): NedaHumanReportInput {
  return {
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    overallFit: 75,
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

function allText(value: unknown) {
  return JSON.stringify(value);
}

function assertNoForbiddenLanguage(text: string) {
  assert.doesNotMatch(
    text,
    /kesinlikle|kanıtlandı|başarısız|yetersiz|zayıf aday|AI kullanmış olabilir|şüpheli|riskli kişi|güvenilmez|senior değil/i
  );
}

function assertStrongSeniorFullstackSaas() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "HIGH",
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 8,
        overallAnswerClass: "long_strong",
        followUpSeverity: "soft",
      },
      strongSignals: [
        "source of truth ve permission contract açık",
        "rollback ve reconciliation production planına bağlanıyor",
        "audit/correlation id ile izlenebilirlik kuruyor",
      ],
    })
  );

  assert.ok(
    ["strong_consistent", "strong_but_verify"].includes(
      report.primaryNarrativeLens
    )
  );
  assert.ok(
    ["very_strong_candidate", "priority_candidate"].includes(
      report.finalRecommendation.listPriority
    )
  );
  assert.ok(
    ["interview_now", "verify_in_interview"].includes(
      report.finalRecommendation.interviewAction
    )
  );
  assert.match(report.humanSummary, /source of truth|permission|rollback/i);
  assert.match(report.voiceInterviewContext, /source of truth|permission|rollback/i);
  assertNoForbiddenLanguage(allText(report));
}

function assertWeakMixedGeneric() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 57,
      segment: "C",
      evidenceConfidence: "LOW",
      weakMixedGenericCapApplied: true,
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        hardTechnicalAnchorCount: 1,
        overallAnswerClass: "short_generic",
        followUpSeverity: "required",
        scoreCapReason: "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP",
      },
      strongSignals: [
        "frontend/backend etkisini birlikte düşünmeye çalışıyor",
      ],
      weakSignals: [
        "Source of truth, rollback ve reconciliation somutlaşmıyor",
      ],
    })
  );

  assert.ok(
    ["general_awareness_limited_depth", "low_fit"].includes(
      report.primaryNarrativeLens
    )
  );
  assert.ok(
    ["verify_in_interview", "request_more_evidence", "hold"].includes(
      report.finalRecommendation.interviewAction
    )
  );
  assert.match(report.humanSummary, /teknik kanıt|karar derinliği/i);
  assert.doesNotMatch(allText(report), /güçlü senior|Kısa ama nokta atışı teknik sinyal/i);
  assertNoForbiddenLanguage(allText(report));
}

function assertLongGeneric() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 57,
      segment: "C",
      evidenceConfidence: "LOW",
      longGenericCapApplied: true,
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        hardTechnicalAnchorCount: 0,
        overallAnswerClass: "long_generic",
        longButGenericDetected: true,
        followUpSeverity: "required",
      },
      strongSignals: ["yapıcı review dili kuruyor"],
      weakSignals: ["Teknik kanıt yoğunluğu sınırlı"],
    })
  );

  assert.equal(report.primaryNarrativeLens, "long_but_low_evidence");
  assert.match(report.humanSummary, /uzun.*teknik kanıt yoğunluğu sınırlı/i);
  assert.doesNotMatch(report.humanSummary, /kapsamlı teknik kanıt/i);
  assertNoForbiddenLanguage(allText(report));
}

function assertShortButPrecise() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 89,
      segment: "A",
      evidenceConfidence: "MEDIUM",
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 5,
        shortButStrongDetected: true,
        overallAnswerClass: "short_precise",
        followUpSeverity: "soft",
      },
      strongSignals: [
        "source of truth, idempotency ve reconciliation bağlamsal şekilde geçiyor",
      ],
    })
  );

  assert.equal(report.primaryNarrativeLens, "short_but_precise");
  assert.match(report.humanSummary, /Cevap kısa|Kısa yanıt/i);
  assert.doesNotMatch(report.humanSummary, /düşük kanıtlı/i);
  assertNoForbiddenLanguage(allText(report));
}

function assertHiddenPotential() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 46,
      segment: "D",
      evidenceConfidence: "LOW",
      strongSignals: ["event sırası farkındalığı var"],
      weakSignals: ["karar gerekçesi netleşmeli"],
    })
  );

  assert.ok(
    [report.primaryNarrativeLens, report.secondaryNarrativeLens].includes(
      "hidden_potential"
    )
  );
  assert.ok(
    ["worth_reviewing", "reserve_pool", "low_priority"].includes(
      report.finalRecommendation.listPriority
    )
  );
  assert.doesNotMatch(report.humanSummary, /güçlü aday/i);
  assertNoForbiddenLanguage(allText(report));
}

function assertSectorLanguageGuard() {
  const fintech = generateNedaHumanReport(
    baseInput({
      roleFamily: "Backend",
      sector: "Fintech",
      strongSignals: ["subscription state and CRM webhook check"],
    })
  );
  assert.match(allText(fintech), /transaction|ledger|payment callback/i);
  assert.doesNotMatch(allText(fintech), /CRM|subscription/i);

  const logistics = generateNedaHumanReport(
    baseInput({
      roleFamily: "Backend",
      sector: "Logistics",
      strongSignals: ["subscription state and CRM webhook check"],
    })
  );
  assert.match(allText(logistics), /shipment|carrier|ETA|route/i);
  assert.doesNotMatch(allText(logistics), /CRM|subscription|billing plan|permission/i);

  const saas = generateNedaHumanReport(
    baseInput({
      roleFamily: "Fullstack",
      sector: "SaaS",
      strongSignals: ["subscription state and CRM webhook check"],
    })
  );
  assert.match(allText(saas), /billing plan|permission/i);
  assert.doesNotMatch(allText(saas), /CRM webhook/i);
}

function assertOutputCompleteness() {
  const input = baseInput({
    overallFit: 82,
    segment: "B",
    strongSignals: ["API contract kararına temas ediyor"],
    weakSignals: ["rollback gerekçesi görüşmede doğrulanmalı"],
  });
  const lens = selectNarrativeLens(input);
  assert.ok(lens.primaryNarrativeLens);

  const report = generateNedaHumanReport(input);
  assert.ok(report.humanSummary.length > 20);
  assert.ok(report.thinkingStyle.length > 20);
  assert.ok(report.firstVerificationPoint.length > 20);
  assert.ok(report.voiceInterviewContext.length > 20);
  assert.ok(report.segmentReasoning.summary.length > 20);
  assert.ok(report.selectionReasoning.reason.length > 20);
  assert.ok(report.finalRecommendation.reason.length > 20);
  assert.ok(report.recommendedInterviewQuestions.length >= 3);
  assert.ok(report.positiveSignals.length > 0);
  assert.ok(report.mainRisks.length > 0);
  assertNoForbiddenLanguage(allText(report));
}

function assertNoInternalJargonInCompanyDisplay() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "HIGH",
      strongSignals: [
        "bağlamsal senior anchor sinyalleri güçlü",
        "source of truth ve rollback kararı net",
      ],
      weakSignals: ["cap applied sonrası görüşmede doğrulanmalı"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 7,
        overallAnswerClass: "long_strong",
      },
    })
  );
  const display = formatHumanReportForCompanyDisplay(report, {
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
  });
  const text = allText(display);

  assert.doesNotMatch(
    text,
    /narrative lens|anchor|cap applied|evidence density|weak mixed generic|long generic/i
  );
  assert.match(text, /teknik karar sinyali|source of truth/i);
}

function assertStrongSummaryNaturalLanguage() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 88,
      segment: "B",
      evidenceConfidence: "MEDIUM",
      strongSignals: [
        "cevap uzunluğundan bağımsız olarak bağlamsal teknik karar sinyalleri güçlü",
        "permission state, feature flag ve kullanıcı etkisini birlikte ele alıyor",
      ],
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 5,
        followUpSeverity: "soft",
      },
    })
  );
  const display = formatHumanReportForCompanyDisplay(report, {
    roleFamily: "Full-stack",
    sector: "SaaS",
    seniority: "Senior",
  });

  assert.match(display.humanSummary, /Senior Fullstack rolü/i);
  assert.doesNotMatch(display.humanSummary, /SaaS\s*\/\s*Full[-\s]?stack\s*\/\s*Senior/i);
  assert.doesNotMatch(display.humanSummary, /bağlamsal teknik karar sinyalleri güçlü/i);
  assert.match(display.humanSummary, /anlamlı teknik karar sinyalleri|permission state/i);
}

function assertDuplicateRemoval() {
  const items = dedupeHumanReportItems([
    "Feedback öğretici; ancak sonraki adım netleşmeli.",
    " feedback öğretici ancak sonraki adım netleşmeli ",
    "Source of truth görüşmede doğrulanmalı.",
    "Source of truth görüşmede doğrulanmalı",
  ]);
  assert.deepEqual(items, [
    "Feedback öğretici; ancak sonraki adım netleşmeli.",
    "Source of truth görüşmede doğrulanmalı.",
  ]);
}

function assertStrongSaasRiskPriorityAndCopy() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "HIGH",
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 8,
        overallAnswerClass: "long_strong",
      },
      strongSignals: [
        "permission state, feature flag ve billing plan ilişkisini birlikte ele alıyor",
      ],
      weakSignals: [
        "Feedback öğretici; ancak junior/mid geliştiricinin sonraki adımı daha somut tarif edilmeli.",
        "Source of truth kararının gerçek proje örneğiyle doğrulanması gerekir.",
        "Rollback ve reconciliation koşulu görüşmede açılmalı.",
        "Feedback öğretici; ancak junior/mid geliştiricinin sonraki adımı daha somut tarif edilmeli",
      ],
    })
  );
  const display = formatHumanReportForCompanyDisplay(report, {
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
  });

  assert.match(display.mainRisks[0], /source of truth|doğru kabul/i);
  assert.match(display.mainRisks[1], /rollback|reconciliation|geri alma|tutarsızlığı düzeltme/i);
  assert.equal(
    display.mainRisks.filter((risk) => /Feedback öğretici/i.test(risk)).length,
    1
  );
  assert.match(display.humanSummary, /Senior Fullstack rolü|permission state/i);
}

function assertDisplayPoolComparisonAndSummaryTightening() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 83,
      segment: "B",
      strongSignals: ["API response ve DB state ilişkisini açıklıyor"],
    })
  );
  const display = formatHumanReportForCompanyDisplay(
    {
      ...report,
      humanSummary: [
        "Aday, Backend rolü için güçlü teknik sinyaller göstermektedir.",
        "API response ve DB state ilişkisini mevcut cevaplarda açıklıyor.",
        "Diğer adaylara kıyasla daha değerli görünmektedir.",
        "Görüşmede source of truth kararı doğrulanmalıdır.",
        "Bu cümle üst özet için gereğinden fazla uzundur.",
      ].join(" "),
      selectionReasoning: {
        ...report.selectionReasoning,
        reason:
          "Benzer puandaki adaylara kıyasla shortlist için değerli görünür.",
      },
    },
    { roleFamily: "Backend", sector: "SaaS", seniority: "Senior" }
  );
  const text = allText(display);

  assert.doesNotMatch(text, /benzer puandaki adaylara kıyasla|diğer adaylara kıyasla/i);
  assert.doesNotMatch(display.humanSummary, /göstermektedir/i);
  assert.ok(display.humanSummary.split(/[.!?]+/).filter(Boolean).length <= 4);
  assert.match(display.selectionReasoning.reason, /mevcut yazılı cevap kanıtlarına göre/i);
}

function assertAbstractPositiveSignalFiltered() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 78,
      segment: "B",
      strongSignals: ["rol bağlamıyla uyumlu teknik kararlar güçlü şekilde mevcut"],
    })
  );
  const display = formatHumanReportForCompanyDisplay(
    {
      ...report,
      positiveSignals: [
        "Rol bağlamıyla uyumlu teknik kararlar güçlü şekilde mevcut.",
      ],
    },
    { roleFamily: "Fullstack", sector: "SaaS", seniority: "Senior" }
  );

  assert.doesNotMatch(allText(display.positiveSignals), /güçlü şekilde mevcut/i);
  assert.match(allText(display.positiveSignals), /permission state|API yanıtı|teknik kanıt/i);
}

function assertSegmentReasoningDisplayIsCompact() {
  const report = generateNedaHumanReport(baseInput({ overallFit: 91, segment: "A" }));
  const display = formatHumanReportForCompanyDisplay(
    {
      ...report,
      segmentReasoning: {
        ...report.segmentReasoning,
        supportingEvidence: [
          "Source of truth kararı var.",
          "Source of truth kararı var",
          "Rollback kararı var.",
          "Reconciliation kararı var.",
          "Audit kararı var.",
        ],
        limitingFactors: [
          "Feedback öğretici; ancak sonraki adım netleşmeli.",
          "Feedback öğretici ancak sonraki adım netleşmeli",
          "Production örneği görüşmede doğrulanmalı.",
          "GitHub katkısı teyit edilmeli.",
        ],
      },
    },
    { roleFamily: "Fullstack", sector: "SaaS", seniority: "Senior" }
  );

  assert.ok(display.segmentReasoning.supportingEvidence.length <= 3);
  assert.ok(display.segmentReasoning.limitingFactors.length <= 3);
  assert.doesNotMatch(allText(display.segmentReasoning), /anchor|narrative lens|evidence density/i);
}

function assertVerificationAndVoiceCopyNatural() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "HIGH",
      strongSignals: ["source of truth ve rollback kararını kuruyor"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 6,
      },
    })
  );
  const display = formatHumanReportForCompanyDisplay(report, {
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
  });

  assert.match(display.firstVerificationPoint, /İlk doğrulama/i);
  assert.match(display.firstVerificationPoint, /hangi kaydın veya servisin doğru kabul edileceği/i);
  assert.match(display.voiceInterviewContext, /Sesli doğrulamada ilk soru/i);
  assert.doesNotMatch(display.voiceInterviewContext, /rubrik|lens|anchor|ana teknik karar sözlüde açtırılmalı/i);
}

function assertHeaderActionConsistency() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "MEDIUM",
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 5,
      },
    })
  );
  const display = formatHumanReportForCompanyDisplay(report, {
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
  });
  const note = actionConsistencyNote(display);

  assert.equal(report.segmentReasoning.segment, display.segmentReasoning.segment);
  assert.doesNotMatch(note, /Hemen görüşülmeli/i);
  assert.match(note, /yazılı teknik performansı|görüşme aksiyonu/i);
}

function assertSelectionReasoningNoFakePoolComparison() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 82,
      segment: "B",
      strongSignals: ["API contract kararına temas ediyor"],
    })
  );
  const display = formatHumanReportForCompanyDisplay(report, {
    roleFamily: "Backend",
    sector: "SaaS",
    seniority: "Mid",
  });

  assert.doesNotMatch(display.selectionReasoning.reason, /Benzer puan bandındaki adaylara göre/i);
  assert.equal(display.selectionReasoning.comparedToCandidatePool, undefined);
  assert.match(display.selectionReasoning.reason, /Mevcut yazılı cevap kanıtlarına göre/i);
}

function assertDisplayImmutability() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "MEDIUM",
    })
  );
  const display = formatHumanReportForCompanyDisplay(report, {
    roleFamily: "Fullstack",
    sector: "SaaS",
    seniority: "Senior",
  });

  assert.equal(display.segmentReasoning.segment, report.segmentReasoning.segment);
  assert.equal(
    display.finalRecommendation.listPriority,
    report.finalRecommendation.listPriority
  );
  assert.equal(
    display.finalRecommendation.interviewAction,
    report.finalRecommendation.interviewAction
  );
}

function assertDisplaySectorGuardStillWorks() {
  const fintech = formatHumanReportForCompanyDisplay(
    generateNedaHumanReport(
      baseInput({
        roleFamily: "Backend",
        sector: "Fintech",
        strongSignals: ["subscription state and CRM webhook check"],
      })
    ),
    { roleFamily: "Backend", sector: "Fintech", seniority: "Senior" }
  );
  assert.doesNotMatch(allText(fintech), /CRM|subscription/i);

  const logistics = formatHumanReportForCompanyDisplay(
    generateNedaHumanReport(
      baseInput({
        roleFamily: "Backend",
        sector: "Logistics",
        strongSignals: ["subscription state and CRM webhook check"],
      })
    ),
    { roleFamily: "Backend", sector: "Logistics", seniority: "Mid" }
  );
  assert.doesNotMatch(allText(logistics), /CRM|subscription|billing plan|permission/i);
}

function assertLowSegmentFinalRecommendationGuardrail() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 45,
      segment: "D",
      evidenceConfidence: "LOW",
      strongSignals: [],
      weakSignals: ["Genel kontrol ve test ortamında deneme dışında kanıt yok"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        hardTechnicalAnchorCount: 0,
        followUpSeverity: "required",
      },
    })
  );

  assert.ok(
    ["low_priority", "reserve_pool"].includes(
      report.finalRecommendation.listPriority
    )
  );
  assert.ok(
    ["hold", "request_more_evidence"].includes(
      report.finalRecommendation.interviewAction
    )
  );
  assert.notEqual(report.finalRecommendation.listPriority, "worth_reviewing");
  assert.notEqual(report.finalRecommendation.interviewAction, "verify_in_interview");
  assert.notEqual(report.finalRecommendation.interviewAction, "interview_now");
}

function assertLowSegmentSmallTechnicalTouch() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 45,
      segment: "D",
      evidenceConfidence: "LOW",
      strongSignals: ["Log ve API kontrolüne temas ediyor"],
      weakSignals: ["Servis state ve karar kanıtı açıklanmıyor"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        hardTechnicalAnchorCount: 1,
        followUpSeverity: "required",
      },
    })
  );

  assert.ok(
    ["reserve_pool", "low_priority"].includes(
      report.finalRecommendation.listPriority
    )
  );
  assert.ok(
    ["request_more_evidence", "hold"].includes(
      report.finalRecommendation.interviewAction
    )
  );
  assert.match(report.finalRecommendation.reason, /teknik kanıt|rol beklentisi/i);
}

function assertWeakGenericCGuardrail() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 57,
      segment: "C",
      evidenceConfidence: "LOW",
      weakMixedGenericCapApplied: true,
      strongSignals: [],
      weakSignals: ["Kontrol etme ve test etme dışında somut teknik kanıt yok"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        hardTechnicalAnchorCount: 0,
        followUpSeverity: "required",
        scoreCapReason: "WEAK_MIXED_GENERIC_LOW_EVIDENCE_CAP",
      },
    })
  );

  assert.equal(report.finalRecommendation.listPriority, "reserve_pool");
  assert.equal(report.finalRecommendation.interviewAction, "request_more_evidence");
  assert.doesNotMatch(allText(report), /güçlü aday|güçlü senior/i);
}

function assertLongGenericCGuardrail() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 57,
      segment: "C",
      evidenceConfidence: "LOW",
      longGenericCapApplied: true,
      strongSignals: ["yapıcı review dili kuruyor"],
      weakSignals: ["Teknik kanıt yoğunluğu sınırlı"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "low",
        hardTechnicalAnchorCount: 0,
        overallAnswerClass: "long_generic",
        longButGenericDetected: true,
        followUpSeverity: "required",
      },
    })
  );

  assert.equal(report.primaryNarrativeLens, "long_but_low_evidence");
  assert.equal(report.finalRecommendation.listPriority, "reserve_pool");
  assert.equal(report.finalRecommendation.interviewAction, "request_more_evidence");
}

function assertShortPreciseCAllowed() {
  const report = generateNedaHumanReport(
    baseInput({
      overallFit: 57,
      segment: "C",
      evidenceConfidence: "MEDIUM",
      strongSignals: ["source of truth kararına kısa ama doğru temas ediyor"],
      weakSignals: ["rollback koşulu açılmalı"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 3,
        shortButStrongDetected: true,
        overallAnswerClass: "short_precise",
        followUpSeverity: "soft",
      },
    })
  );

  assert.equal(report.primaryNarrativeLens, "short_but_precise");
  assert.equal(report.finalRecommendation.listPriority, "worth_reviewing");
  assert.equal(report.finalRecommendation.interviewAction, "verify_in_interview");
  assert.notEqual(report.finalRecommendation.listPriority, "low_priority");
}

function assertBAndARecommendationPreserved() {
  const bReport = generateNedaHumanReport(
    baseInput({
      overallFit: 74,
      segment: "B",
      evidenceConfidence: "MEDIUM",
      roleFamily: "Backend",
      sector: "Telecom",
      strongSignals: ["service state, log, API response ve data model ilişkisini görüyor"],
      weakSignals: ["gerçek incident örneği görüşmede doğrulanmalı"],
      shortAnswerCalibration: {
        evidenceDensityOverall: "medium",
        hardTechnicalAnchorCount: 2,
      },
    })
  );
  assert.ok(
    ["worth_reviewing", "priority_candidate"].includes(
      bReport.finalRecommendation.listPriority
    )
  );
  assert.equal(bReport.finalRecommendation.interviewAction, "verify_in_interview");

  const aReport = generateNedaHumanReport(
    baseInput({
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "HIGH",
      strongSignals: [
        "source of truth, rollback ve reconciliation kararları güçlü",
      ],
      shortAnswerCalibration: {
        evidenceDensityOverall: "high",
        hardTechnicalAnchorCount: 8,
      },
    })
  );
  assert.ok(
    ["priority_candidate", "very_strong_candidate"].includes(
      aReport.finalRecommendation.listPriority
    )
  );
  assert.ok(
    ["interview_now", "verify_in_interview"].includes(
      aReport.finalRecommendation.interviewAction
    )
  );
}

function assertLowSegmentDisplayHeadingAndCopy() {
  const lowReport = formatHumanReportForCompanyDisplay(
    generateNedaHumanReport(
      baseInput({
        overallFit: 45,
        segment: "D",
        evidenceConfidence: "LOW",
        strongSignals: [],
        weakSignals: ["Genel kontrol dışında somut teknik kanıt yok"],
        shortAnswerCalibration: {
          evidenceDensityOverall: "low",
          hardTechnicalAnchorCount: 0,
          followUpSeverity: "required",
        },
      })
    ),
    { roleFamily: "Backend", sector: "Telecom", seniority: "Senior" }
  );
  const strongReport = formatHumanReportForCompanyDisplay(
    generateNedaHumanReport(
      baseInput({
        overallFit: 91,
        segment: "A",
        evidenceConfidence: "HIGH",
        strongSignals: ["source of truth ve rollback kararı net"],
      })
    ),
    { roleFamily: "Fullstack", sector: "SaaS", seniority: "Senior" }
  );

  assert.equal(
    positiveSignalsSectionTitle(lowReport),
    "Görülen Sınırlı Sinyaller"
  );
  assert.equal(positiveSignalsSectionTitle(strongReport), "Olumlu Sinyaller");
  assert.doesNotMatch(allText(lowReport), /Aday tamamen elenmemeli|tamamen elenmemeli/i);
  assert.match(
    allText(lowReport),
    /öncelikli görüşme adayı olarak önerilmez|önceliği düşük|ek teknik kanıt/i
  );
}

assertStrongSeniorFullstackSaas();
assertWeakMixedGeneric();
assertLongGeneric();
assertShortButPrecise();
assertHiddenPotential();
assertSectorLanguageGuard();
assertOutputCompleteness();
assertNoInternalJargonInCompanyDisplay();
assertStrongSummaryNaturalLanguage();
assertDuplicateRemoval();
assertStrongSaasRiskPriorityAndCopy();
assertDisplayPoolComparisonAndSummaryTightening();
assertAbstractPositiveSignalFiltered();
assertSegmentReasoningDisplayIsCompact();
assertVerificationAndVoiceCopyNatural();
assertHeaderActionConsistency();
assertSelectionReasoningNoFakePoolComparison();
assertDisplaySectorGuardStillWorks();
assertDisplayImmutability();
assertLowSegmentFinalRecommendationGuardrail();
assertLowSegmentSmallTechnicalTouch();
assertWeakGenericCGuardrail();
assertLongGenericCGuardrail();
assertShortPreciseCAllowed();
assertBAndARecommendationPreserved();
assertLowSegmentDisplayHeadingAndCopy();

console.log("NEDA Human Report Layer tests passed");
