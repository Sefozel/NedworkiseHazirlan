import assert from "node:assert/strict";
import {
  AI_SCENARIO_CONTEXT_VERSION,
  buildAiScenarioCacheIdentity,
  buildAiScenarioInputSnapshot,
} from "../lib/ai-scenario-generation/generator";
import { getAiScenarioGenerationConfig } from "../lib/ai-scenario-generation/env";
import {
  buildPublishedJobPresentation,
  normalizeSuccessExpectation,
  splitPresentationList,
} from "../lib/published-job-presentation";
import { candidateFacingScenarioDisplay } from "../lib/public-jobs";
import { resolveEnglishAssessmentMode } from "../lib/english-role-fit";
import type { SavedJobAnalysis } from "../lib/job-analysis-db";
import {
  approveEvaluationPlanDraft,
  buildManualEvaluationPlanDraft,
} from "../lib/evaluation-framework/plan";
import { buildEvaluationPlanInput } from "../lib/evaluation-framework/input";
import type { ApprovedEvaluationPlan } from "../lib/evaluation-framework/types";
import { buildScenarioWorkPack } from "../lib/scenario-work-pack";
import { buildAiWorkPackTestInput } from "./scenario-work-pack-ai-fixtures";

function main() {
  const row = vertigoPresentationRow();
  const presentation = buildPublishedJobPresentation(row);

  assert.equal(presentation.accountContext.companyName, "nedwork");
  assert.equal(presentation.displayCompanyName, "Vertigo Games");
  assert.equal(presentation.postingContext.companyName, "Vertigo Games");
  assert.equal(presentation.postingContext.sector, "Gaming");
  assert.equal(presentation.postingContext.productType, "mobile games");
  assert.equal(presentation.practicalInfo.location, "Istanbul, Levent");
  assert.equal(presentation.practicalInfo.workModelLabel, "Ofisten / On-site");
  assert.equal(presentation.evaluation.durationMinutes, 45);
  assert.equal(presentation.evaluation.durationLabel, "45 dakika");
  assert.equal(presentation.evaluation.englishAssessmentMode, "report_only");
  assert.equal(
    presentation.realJobProblem,
    "Son oyun içi etkinlikte oyuncuların katılım oranı ve satın alma davranışlarında beklenen artış görülmedi."
  );
  assert.equal(
    presentation.role.successExpectation,
    "Analyze player engagement and turn data-driven insights into Product decisions."
  );
  assert.deepEqual(presentation.role.responsibilities, [
    "Provide data-driven insights to Product",
    "Evaluate feature and in-game event effectiveness",
    "Coordinate cross-functional collaboration",
    "Own end-to-end analysis for an on-site role",
  ]);
  const displayCompany: string = presentation.displayCompanyName;
  assert.notEqual(displayCompany, "nedwork");

  assert.deepEqual(
    splitPresentationList(
      "- Provide data-driven insights to Product\n- Evaluate feature and in-game event effectiveness\n- cross-functional collaboration\n1. full-time ownership\n2) part-time handoff"
    ),
    [
      "Provide data-driven insights to Product",
      "Evaluate feature and in-game event effectiveness",
      "cross-functional collaboration",
      "full-time ownership",
      "part-time handoff",
    ]
  );
  assert.equal(
    normalizeSuccessExpectation("Aday Analyze player engagement."),
    "Analyze player engagement."
  );
  assert.equal(
    resolveEnglishAssessmentMode({
      enabled: true,
      scoreImpact: "REPORT_ONLY",
      voiceInterviewLanguageMode: "TURKISH",
    }),
    "report_only"
  );
  assert.equal(
    resolveEnglishAssessmentMode({
      enabled: true,
      scoreImpact: "OVERALL_5",
      voiceInterviewLanguageMode: "TURKISH_PLUS_ONE_ENGLISH",
    }),
    "active"
  );
  assert.equal(resolveEnglishAssessmentMode({ enabled: false }), "disabled");
  assert.deepEqual(
    candidateFacingScenarioDisplay({
      scenarioFormat: "internal_tool_implementation",
      scenarioType: "Uçtan uca implementation",
    }),
    {
      categoryLabel: "Teknik senaryo",
      detailLabel: "İç operasyon paneli geliştirme",
    }
  );
  assert.deepEqual(
    candidateFacingScenarioDisplay({
      scenarioFormat: "customer_support_troubleshooting",
      scenarioType: "Customer ticket escalation",
    }),
    {
      categoryLabel: "Teknik destek vakası",
      detailLabel: "Müşteri / destek vakası incelemesi",
    }
  );

  const snapshot = buildAiScenarioInputSnapshot(
    savedAnalysisFromPresentation(presentation),
    []
  );
  assert.equal(snapshot.contextVersion, AI_SCENARIO_CONTEXT_VERSION);
  assert.equal(snapshot.companyName, "Vertigo Games");
  assert.equal(snapshot.sector, "Gaming");
  assert.equal(snapshot.productType, "mobile games");
  assert.equal(snapshot.realBusinessProblems, presentation.realJobProblem);

  const config = getAiScenarioGenerationConfig({
    AI_SCENARIO_PROVIDER: "openai",
    AI_SCENARIO_API_KEY: "test-key",
    AI_SCENARIO_MODEL: "unit-model",
  });
  const identity = buildAiScenarioCacheIdentity({
    inputSnapshot: snapshot,
    analysis: savedAnalysisFromPresentation(presentation),
    config,
  });
  assert.ok(
    identity.payloadHash,
    "Scenario cache identity should include the presentation-context payload."
  );
  assert.ok(
    JSON.stringify(snapshot).includes(AI_SCENARIO_CONTEXT_VERSION),
    "Scenario generation snapshot must carry the context version."
  );

  const accountFallback = buildPublishedJobPresentation({
    ...row,
    scenarioBriefJson: "{}",
    draftInputJson: "{}",
    aiJobAnalysisDraftJson: null,
    scenarioPackage: null,
  });
  assert.equal(accountFallback.displayCompanyName, "nedwork");
  assert.equal(accountFallback.postingContext.source, "account_fallback");

  const finalWorkPack = durationWorkPack(75, [25, 20, 20]);
  const legacyStalePackage = buildPublishedJobPresentation({
    ...row,
    scenarioPackage: {
      ...row.scenarioPackage,
      estimatedDurationMinutes: 32,
      scenarioDataPackJson: JSON.stringify(finalWorkPack),
    },
  });
  assert.equal(legacyStalePackage.evaluation.durationMinutes, 75);
  assert.equal(legacyStalePackage.selectedScenario?.durationMinutes, 75);

  const legacyUnderDurationPack = {
    ...durationWorkPack(60, [20, 20, 20]),
    durationMinutes: 50,
  };
  const floorPresentation = buildPublishedJobPresentation({
    ...row,
    scenarioPackage: {
      ...row.scenarioPackage,
      estimatedDurationMinutes: 32,
      scenarioDataPackJson: JSON.stringify(legacyUnderDurationPack),
    },
  });
  assert.equal(floorPresentation.evaluation.durationMinutes, 60);
  assert.equal(floorPresentation.selectedScenario?.durationMinutes, 60);

  const planFallback = buildPublishedJobPresentation({
    ...row,
    scenarioPackage: {
      ...row.scenarioPackage,
      estimatedDurationMinutes: 32,
      scenarioDataPackJson: null,
    },
  });
  assert.equal(planFallback.evaluation.durationMinutes, 45);

  const candidateLimitFallback = buildPublishedJobPresentation({
    ...row,
    approvedEvaluationPlanJson: null,
    candidateTimeLimit: "45 dakika",
    scenarioPackage: {
      ...row.scenarioPackage,
      estimatedDurationMinutes: 32,
      scenarioDataPackJson: null,
    },
  });
  assert.equal(candidateLimitFallback.evaluation.durationMinutes, 45);

  const suggestionEstimateIsNotFallback = buildPublishedJobPresentation({
    ...row,
    approvedEvaluationPlanJson: null,
    candidateTimeLimit: "Belirlenmedi",
    scenarioPackage: {
      ...row.scenarioPackage,
      estimatedDurationMinutes: 32,
      scenarioDataPackJson: null,
    },
  });
  assert.equal(suggestionEstimateIsNotFallback.evaluation.durationMinutes, null);

  console.log("published-job-presentation-consistency.test.ts PASS");
}

function durationWorkPack(durationMinutes: number, minutes: number[]) {
  const basePack = buildScenarioWorkPack(
    buildAiWorkPackTestInput()
  ).publicPack;
  const questions = minutes.map((estimatedMinutes, index) => ({
    ...basePack.answerSections[index % basePack.answerSections.length],
    id: `presentation_duration_${index + 1}`,
    title: `Presentation duration ${index + 1}`,
    required: true,
    estimatedMinutes,
  }));
  return {
    ...basePack,
    durationMinutes,
    answerSections: questions,
  };
}

function vertigoPresentationRow() {
  const plan = approvedPlan();
  return {
    id: "job_vertigo_data_analyst",
    companyProfileId: "company_nedwork",
    jobTitle: "Data Analyst",
    roleFamily: "Data/Analytics",
    seniority: "Junior+",
    jobPostText:
      "Data Analyst role for mobile game player behavior and product analytics.",
    firstMonthResponsibilities:
      "- Provide data-driven insights to Product\n- Evaluate feature and in-game event effectiveness\n- Coordinate cross-functional collaboration\n- Own end-to-end analysis for an on-site role",
    successDefinition:
      "Aday Analyze player engagement and turn data-driven insights into Product decisions.",
    techStack: JSON.stringify(["SQL", "R", "Python"]),
    mustHaveSkills: JSON.stringify(["SQL", "Player behavior analysis"]),
    niceToHaveSkills: JSON.stringify(["Product communication"]),
    criticalSkillAreas: JSON.stringify(["Veri tabanı / veri modelleme"]),
    evaluationPriorities: JSON.stringify(["Ürün mantığı"]),
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit: "20 dakika",
    scenarioPreference: "Ürün/veri akışı senaryosu",
    englishModuleEnabled: true,
    englishModuleUseCases: JSON.stringify(["Teknik doküman / yazılı iletişim"]),
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    practicalHiringInfoJson: JSON.stringify({
      location: "Istanbul, Levent",
      workModel: "on-site",
      salaryCurrency: "TRY",
      startDateType: "",
      startDate: "",
      onCallExpectation: "",
    }),
    scenarioBriefJson: JSON.stringify({
      companyName: "nedwork",
      sector: "Gaming",
      productType: "mobile games",
      targetUsers: "mobile game product teams",
      roleFamily: "Data/Analytics",
      seniority: "Junior+",
      jobTitle: "Data Analyst",
      candidateTimeLimit: "20 dakika",
      scenarioPreference: "Ürün/veri akışı senaryosu",
      recommendedScenarioType: "Veri / metrik analizi",
      scenarioContext: "Mobile game analytics",
      problemContext: [
        "Provide data-driven insights to Product",
        "Evaluate feature and in-game event effectiveness",
      ],
      measuredSkillAreas: ["Veri tabanı / veri modelleme"],
      testedSkills: ["SQL"],
      supportingSkills: ["Communication"],
      expectedSignals: [],
      followUpDirections: [],
      successDefinition: "Analyze player engagement.",
    }),
    draftInputJson: JSON.stringify({
      companyName: "nedwork",
      sector: "Gaming",
      productType: "mobile games",
      targetUsers: "mobile game product teams",
      realBusinessProblems:
        "Oyuncu davranışı ve etkinlik performansı verilerinden ürün kararı çıkarmak.",
      importContext: {
        importedCompanyName: "Vertigo Games",
        useImportedCompanyContext: true,
      },
    }),
    aiJobAnalysisDraftJson: JSON.stringify({
      schemaVersion: "ai-job-analysis-v2",
      analysisRunId: "vertigo-ai",
      companyContext: {
        postingCompanyName: { value: "Vertigo Games" },
        sector: { value: "gaming" },
        productType: { value: "mobile games" },
      },
    }),
    approvedEvaluationPlanJson: JSON.stringify(plan),
    publicationStatus: "PUBLISHED",
    publishedAt: new Date("2026-06-24T12:00:00.000Z"),
    scenarioPackage: {
      id: "scenario_vertigo_event",
      status: "PUBLISHED",
      title: "Oyun İçi Etkinlik Performansı Analizi",
      scenarioType: "Veri / metrik analizi",
      estimatedDurationMinutes: 45,
      problemContext:
        "Son oyun içi etkinlikte oyuncuların katılım oranı ve satın alma davranışlarında beklenen artış görülmedi.",
      candidateTask:
        "Event ve purchase verilerini inceleyerek hangi kontrolleri yapacağını açıkla.",
      publishedAt: new Date("2026-06-24T12:00:00.000Z"),
    },
    companyProfile: {
      companyName: "nedwork",
      sector: "Other",
      productType: "AI platform",
      targetUsers: "AI teams",
      companyDescription: "nedwork account owner context",
      realBusinessProblems: "nedwork internal context",
    },
  };
}

function approvedPlan(): ApprovedEvaluationPlan {
  const input = buildEvaluationPlanInput({
    approvedJobAnalysisId: "job_vertigo_data_analyst",
    jobTitle: "Data Analyst",
    roleFamily: "Data/Analytics",
    specialization: "gaming analytics",
    seniority: "Junior+",
    sector: "Gaming",
    productType: "mobile games",
    targetUsers: ["mobile game product teams"],
    realJobProblem:
      "Oyuncu davranışı ve etkinlik performansı verilerinden ürün kararı çıkarmak.",
    responsibilities: ["Provide data-driven insights to Product"],
    coreSkills: ["SQL", "R", "Python"],
    supportingSkills: ["Communication"],
    preferredSkills: [],
    evaluationIntent: "differentiate_strong_candidates",
    model: "test-model",
  });
  const draft = buildManualEvaluationPlanDraft({
    input,
    model: "test-model",
    planRunId: "vertigo-plan",
  });
  return {
    ...approveEvaluationPlanDraft({
      draft,
      approvedJobAnalysisId: "job_vertigo_data_analyst",
      approvedBy: "test",
    }),
    durationMinutes: 45,
  };
}

function savedAnalysisFromPresentation(
  presentation: ReturnType<typeof buildPublishedJobPresentation>
): SavedJobAnalysis {
  const plan = approvedPlan();
  return {
    id: "job_vertigo_data_analyst",
    companyProfileId: presentation.accountContext.companyId,
    companyName: presentation.displayCompanyName,
    sector: presentation.postingContext.sector ?? "Gaming",
    productType: presentation.postingContext.productType ?? "mobile games",
    targetUsers: presentation.postingContext.targetUsers.join(", "),
    companyDescription: presentation.postingContext.companyDescription ?? "",
    realBusinessProblems: presentation.realJobProblem ?? "",
    jobTitle: presentation.role.title,
    roleFamily: presentation.role.family,
    seniority: presentation.role.seniority,
    jobPostText: presentation.role.summary,
    firstMonthResponsibilities: presentation.role.responsibilities.join("\n"),
    successDefinition: presentation.role.successExpectation ?? "",
    techStack: ["SQL", "R", "Python"],
    mustHaveSkills: ["SQL", "R", "Python"],
    niceToHaveSkills: [],
    criticalSkillAreas: [],
    evaluationPriorities: [],
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit: presentation.evaluation.durationLabel,
    scenarioPreference: "Ürün/veri akışı senaryosu",
    wantsCustomScenario: false,
    englishModuleEnabled: false,
    englishModuleUseCases: [],
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    analysisOutput: {
      companyContextSummary: "Vertigo Games mobile games analytics.",
      roleFamily: "Data/Analytics",
      seniority: "Junior+",
      criticalSkillAtlasAreas: [],
      recommendedDuration: presentation.evaluation.durationLabel,
      businessProblems: [presentation.realJobProblem ?? ""],
      testedSkillRecommendations: ["SQL"],
      supportingSkillRecommendations: [],
      recommendedScenarioType: "Veri / metrik analizi",
      scenarioBriefText: "Analyze event performance.",
      customScenarioIncluded: false,
    },
    scenarioBrief: null,
    approvedEvaluationPlan: plan,
    aiScenarioGenerationCount: 0,
    publicationStatus: "PUBLISHED",
    draftStep: 4,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
  };
}

main();
