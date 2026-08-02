import type { SavedJobAnalysis } from "@/lib/job-analysis-db";
import { evaluationPlanSummary } from "@/lib/evaluation-framework/summary";
import {
  buildEvaluationApproachSnapshotFromApprovedPlan,
  type EvaluationApproachSnapshot,
} from "@/lib/evaluation-approach-material-contract";
import {
  metadataForTemplate,
  selectScenarioEngineV2Template,
  type ScenarioEngineV2Template,
} from "@/lib/scenario-template-registry";
import {
  deriveScenarioDomains,
  deriveScenarioTaxonomy,
  hasScenarioTextMatch,
  isDatabaseOperationsText,
  normalizeScenarioTaxonomyText,
} from "@/lib/scenario-taxonomy";
import type { ScenarioMode, SeniorReviewCase } from "@/types";

export type ScenarioVariant = "FAST" | "BALANCED" | "DIFFERENTIATING";

export type ScenarioSuggestionDraft = {
  variant: ScenarioVariant;
  scenarioMode?: ScenarioMode | string;
  title: string;
  scenarioType: string;
  evaluationApproach?: EvaluationApproachSnapshot | null;
  approvedEvaluationPlanHash?: string | null;
  difficulty: string;
  estimatedDurationMinutes: number;
  companyContext: string;
  problemContext: string;
  reportedProblemJson: string[];
  candidateTask: string;
  answerFieldsJson: string[];
  measuredSkillAreasJson: string[];
  testedSkillsJson: string[];
  supportingSkillsJson: string[];
  expectedStrongSignalsJson: string[];
  weakSignalsJson: string[];
  followUpQuestionsJson: string[];
  rubricProfile: string;
  evaluationConfigVersion?: string;
  templateId?: string;
  templateVersion?: string;
  selectionTagsJson?: string[];
  templateNotes?: string;
  scenarioFormat?: string;
  scenarioFormatLabel?: string;
  scenarioDomainLabel?: string;
  scenarioDomainTagsJson?: string[];
  companyExplanation: string;
  seniorReviewCaseJson?: SeniorReviewCase;
};

function scenarioGuardrailSuffix(analysis: SavedJobAnalysis) {
  const guardrails = analysis.scenarioBrief?.scenarioGuardrails ?? [];
  return guardrails.length
    ? ` Context guardrails: ${guardrails.join(" ")}`
    : "";
}

export const scenarioVariantOrder: Record<ScenarioVariant, number> = {
  FAST: 1,
  BALANCED: 2,
  DIFFERENTIATING: 3,
};

export function getScenarioVariantOrder(variant: string) {
  const normalized = variant
    .toLocaleUpperCase("tr-TR")
    .replace(/İ/g, "I")
    .replace(/Ğ/g, "G")
    .replace(/Ü/g, "U")
    .replace(/Ş/g, "S")
    .replace(/Ö/g, "O")
    .replace(/Ç/g, "C")
    .trim();

  if (normalized === "FAST" || normalized === "HIZLI") return 1;
  if (normalized === "BALANCED" || normalized === "DENGELI") return 2;
  if (
    normalized === "DIFFERENTIATING" ||
    normalized === "AYIRT EDICI" ||
    normalized === "AYIRT-EDICI"
  ) {
    return 3;
  }
  return 99;
}

export function sortScenarioSuggestionsByVariant<
  T extends { variant: string; createdAt?: string; id?: string }
>(suggestions: T[]): T[] {
  return [...suggestions].sort((a, b) => {
    const byVariant =
      getScenarioVariantOrder(a.variant) - getScenarioVariantOrder(b.variant);
    if (byVariant !== 0) return byVariant;

    const byCreatedAt = (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
    if (byCreatedAt !== 0) return byCreatedAt;

    return (a.id ?? "").localeCompare(b.id ?? "");
  });
}

type ScenarioFamily = {
  key: string;
  titleSeed: string;
  scenarioType: string;
  problemContext: string;
  reportedProblems: string[];
  expectedSignals: string[];
  weakSignals: string[];
  followUps: string[];
  answerFieldsByVariant?: Partial<Record<ScenarioVariant, string[]>>;
  rubricProfile: string;
  testedSkillDefaults: string[];
  supportingSkillDefaults?: string[];
  measuredAreaDefaults: string[];
  templateId?: string;
  templateVersion?: string;
  evaluationConfigVersion?: string;
  selectionTags?: string[];
  templateNotes?: string;
};

type VariantScenarioContent = {
  title: string;
  problemContext: string;
  reportedProblems: string[];
  taskFocus: string;
  expectedSignals: string[];
  weakSignals: string[];
  followUps: string[];
  companyExplanationFocus: string;
};

const VARIANTS: Array<{
  variant: ScenarioVariant;
  label: string;
  difficulty: string;
  duration: number;
  taskDepth: string;
  answerFields: string[];
}> = [
  {
    variant: "FAST",
    label: "Hızlı",
    difficulty: "Temel sinyal",
    duration: 9,
    taskDepth:
      "Adaydan hızlı problem okuma, ilk kontrol adımları ve kısa çözüm önerisi beklenir.",
    answerFields: [
      "Problem analizi",
      "Yaklaşım / ilk kontrol adımları",
      "Kısa çözüm önerisi",
    ],
  },
  {
    variant: "BALANCED",
    label: "Dengeli",
    difficulty: "Orta",
    duration: 14,
    taskDepth:
      "Adaydan teknik akışı açıklaması, debugging yaklaşımı ve sürdürülebilir çözüm önermesi beklenir.",
    answerFields: [
      "Problem analizi",
      "Debugging / inceleme yaklaşımı",
      "Önerilen çözüm",
      "Opsiyonel kod / pseudo-code",
    ],
  },
  {
    variant: "DIFFERENTIATING",
    label: "Ayırt edici",
    difficulty: "Derinleştirici",
    duration: 18,
    taskDepth:
      "Adaydan kök neden araştırması, trade-off, edge-case ve production riski açıklaması beklenir.",
    answerFields: [
      "Problem analizi",
      "Kök neden araştırması",
      "Kalıcı çözüm tasarımı",
      "Trade-off / alternatif çözüm kıyaslaması",
      "Edge case / production riski",
      "Opsiyonel kod / pseudo-code",
    ],
  },
];

export function generateScenarioSuggestions(
  analysis: SavedJobAnalysis
): ScenarioSuggestionDraft[] {
  const approvedPlan = analysis.approvedEvaluationPlan;
  if (!approvedPlan) {
    throw new Error("Approved evaluation plan is required for scenario suggestions.");
  }
  const planSummary = evaluationPlanSummary(approvedPlan);
  const evaluationApproach =
    buildEvaluationApproachSnapshotFromApprovedPlan(approvedPlan);
  if (isSeniorReviewAnalysis(analysis)) {
    return generateSeniorReviewSuggestions(analysis);
  }

  const family = pickScenarioFamily(analysis);
  const rawMeasuredAreas = unique([
    ...planSummary.measurementAreaLabels,
    ...approvedPlan.customMeasurementAreas.map((item) => item.label),
  ]).slice(0, 8);
  const measuredAreas = isAiEvaluationAnalysis(analysis)
    ? normalizeAiEvaluationMeasurementAreas(rawMeasuredAreas)
    : rawMeasuredAreas;
  const testedSkills = unique([
    ...analysis.mustHaveSkills,
    ...analysis.analysisOutput.testedSkillRecommendations,
    ...(analysis.scenarioBrief?.testedSkills ?? []),
  ]).slice(0, 4);
  const supportingSkills = unique([
    ...analysis.niceToHaveSkills,
    ...analysis.analysisOutput.supportingSkillRecommendations,
    ...(analysis.scenarioBrief?.supportingSkills ?? []),
  ]).filter((skill) => !testedSkills.includes(skill)).slice(0, 4);

  return VARIANTS.map((variant) => {
    const content = variantContentFor(family, variant.variant);
    const guidanceTaskNote = ` Onaylı değerlendirme yaklaşımı: ${planSummary.approachLabel}. Öncelikler: ${planSummary.priorityLabels.slice(0, 4).join(", ")}.`;
    const taxonomy = deriveScenarioTaxonomy({
      roleFamily: analysis.roleFamily,
      jobTitle: analysis.jobTitle,
      scenarioType: family.scenarioType,
      title: content.title,
      problemContext: content.problemContext,
      candidateTask: content.taskFocus,
      rubricProfile: family.rubricProfile,
      testedSkills,
      measuredSkillAreas: measuredAreas,
      supportingSkills,
    });
    const domain = deriveScenarioDomains({
      roleFamily: analysis.roleFamily,
      jobTitle: analysis.jobTitle,
      scenarioType: family.scenarioType,
      scenarioTitle: content.title,
      problemContext: content.problemContext,
      candidateTask: content.taskFocus,
      rubricProfile: family.rubricProfile,
      reportedSymptoms: content.reportedProblems,
      responseAreas: family.answerFieldsByVariant?.[variant.variant] ?? variant.answerFields,
      strongSignals: content.expectedSignals,
      testedSkills,
      measuredSkillAreas: measuredAreas,
    });

    return {
      variant: variant.variant,
      scenarioMode: "STANDARD_SCENARIO",
      title: content.title,
      scenarioType: family.scenarioType,
      evaluationApproach,
      approvedEvaluationPlanHash:
        analysis.approvedEvaluationPlanHash ?? null,
      difficulty: approvedPlan.depth === "deep" ? "Derinleştirici" : variant.difficulty,
      estimatedDurationMinutes: Math.min(
        Math.max(variant.duration, approvedPlan.durationMinutes - 6),
        approvedPlan.durationMinutes
      ),
      companyContext: `${analysis.companyName}, ${analysis.sector} alanında ${analysis.productType} için ${analysis.targetUsers} kullanıcılarına odaklanıyor. Bu öneri ${analysis.jobTitle} rolünün ${analysis.seniority} seviyesi için hazırlandı.${scenarioGuardrailSuffix(analysis)}`,
      problemContext: content.problemContext,
      reportedProblemJson: content.reportedProblems,
      candidateTask: `${content.problemContext} ${content.taskFocus} ${variant.taskDepth}${guidanceTaskNote} Cevapta varsayımlarını, kontrol edeceğin kanıtları ve önerdiğin çözüm kararını net biçimde yaz.`,
      answerFieldsJson: family.answerFieldsByVariant?.[variant.variant] ?? variant.answerFields,
      measuredSkillAreasJson: measuredAreas,
      testedSkillsJson: testedSkills,
      supportingSkillsJson: supportingSkills,
      expectedStrongSignalsJson: content.expectedSignals,
      weakSignalsJson: content.weakSignals,
      followUpQuestionsJson: content.followUps,
      rubricProfile: family.rubricProfile,
      evaluationConfigVersion: family.evaluationConfigVersion,
      templateId: family.templateId,
      templateVersion: family.templateVersion,
      selectionTagsJson: family.selectionTags,
      templateNotes: family.templateNotes,
      scenarioFormat: taxonomy.formatKey,
      scenarioFormatLabel: taxonomy.formatLabel,
      scenarioDomainLabel: domain.domainLabel,
      scenarioDomainTagsJson: domain.domainTags,
      companyExplanation: companyExplanationFor(
        analysis,
        family,
        variant.label,
        content.companyExplanationFocus
      ),
    };
  });
}

const SENIOR_VARIANTS: Array<{
  variant: ScenarioVariant;
  label: string;
  difficulty: string;
  duration: number;
  answerFields: string[];
}> = [
  {
    variant: "FAST",
    label: "Hızlı",
    difficulty: "Senior hızlı review",
    duration: 18,
    answerFields: [
      "Çözümde doğru bulduğun noktalar",
      "Eksik veya riskli gördüğün noktalar",
      "Production’a almadan önce ne isterdin?",
      "Junior/Mid geliştiriciye nasıl feedback verirdin?",
      "Kalıcı çözüm veya ekip standardı önerin nedir?",
    ],
  },
  {
    variant: "BALANCED",
    label: "Dengeli",
    difficulty: "Senior dengeli review",
    duration: 40,
    answerFields: [
      "Çözümde doğru bulduğun noktalar",
      "Eksik veya riskli gördüğün noktalar",
      "Production’a almadan önce ne isterdin?",
      "Junior/Mid geliştiriciye nasıl feedback verirdin?",
      "Kalıcı çözüm veya ekip standardı önerin nedir?",
    ],
  },
  {
    variant: "DIFFERENTIATING",
    label: "Ayırt edici",
    difficulty: "Teknik liderlik simülasyonu",
    duration: 55,
    answerFields: [
      "Çözümde doğru bulduğun noktalar",
      "Eksik veya riskli gördüğün noktalar",
      "Production’a almadan önce ne isterdin?",
      "Junior/Mid geliştiriciye nasıl feedback verirdin?",
      "Kalıcı çözüm veya ekip standardı önerin nedir?",
      "Trade-off / mimari karar",
      "Rollout / risk azaltma planı",
    ],
  },
];

type SeniorReviewFamily = {
  key: string;
  scenarioType: string;
  rubricProfile: string;
  context: string;
  testedSkillDefaults: string[];
  measuredAreaDefaults: string[];
  seniorSkillAreas: string[];
  titles: Record<ScenarioVariant, string>;
  caseByVariant: Record<ScenarioVariant, SeniorReviewCase>;
  expectedSignals: string[];
  weakSignals: string[];
  templateId?: string;
  templateVersion?: string;
  evaluationConfigVersion?: string;
  selectionTags?: string[];
  templateNotes?: string;
};

function isSeniorReviewAnalysis(analysis: SavedJobAnalysis) {
  return analysis.seniority.toLocaleLowerCase("tr-TR").includes("senior");
}

function generateSeniorReviewSuggestions(
  analysis: SavedJobAnalysis
): ScenarioSuggestionDraft[] {
  const approvedPlan = analysis.approvedEvaluationPlan;
  if (!approvedPlan) {
    throw new Error("Approved evaluation plan is required for senior review suggestions.");
  }
  const planSummary = evaluationPlanSummary(approvedPlan);
  const evaluationApproach =
    buildEvaluationApproachSnapshotFromApprovedPlan(approvedPlan);
  const family = pickSeniorReviewFamily(analysis);
  const measuredAreas = unique([
    ...planSummary.measurementAreaLabels,
    ...approvedPlan.customMeasurementAreas.map((item) => item.label),
  ]).slice(0, 8);
  const testedSkills = unique([
    ...analysis.mustHaveSkills,
    ...analysis.analysisOutput.testedSkillRecommendations,
    ...(analysis.scenarioBrief?.testedSkills ?? []),
    ...family.testedSkillDefaults,
  ]).slice(0, 5);
  const supportingSkills = unique([
    ...analysis.niceToHaveSkills,
    ...analysis.analysisOutput.supportingSkillRecommendations,
    ...(analysis.scenarioBrief?.supportingSkills ?? []),
    "Code review",
    "Mentorluk",
    "Production readiness",
  ])
    .filter((skill) => !testedSkills.includes(skill))
    .slice(0, 4);

  return SENIOR_VARIANTS.map((variant) => {
    const reviewCase = family.caseByVariant[variant.variant];
    return {
      variant: variant.variant,
      scenarioMode: "SENIOR_REVIEW_SIMULATION",
      title: family.titles[variant.variant],
      scenarioType: planSummary.approachLabel,
      evaluationApproach,
      approvedEvaluationPlanHash:
        analysis.approvedEvaluationPlanHash ?? null,
      difficulty: variant.difficulty,
      estimatedDurationMinutes: Math.min(
        Math.max(variant.duration, approvedPlan.durationMinutes - 8),
        approvedPlan.durationMinutes
      ),
      companyContext: `${analysis.companyName}, ${analysis.sector} alanında ${analysis.productType} için ${analysis.targetUsers} kullanıcılarına odaklanıyor. Bu öneri ${analysis.jobTitle} rolünün Senior seviyesi için teknik liderlik/review simülasyonu olarak hazırlandı.${scenarioGuardrailSuffix(analysis)}`,
      problemContext: reviewCase.caseContext,
      reportedProblemJson: [
        reviewCase.caseTitle,
        reviewCase.juniorOrMidSolution.summary,
        "Adaydan çözümü senior/tech lead gözüyle değerlendirmesi beklenir.",
      ],
      candidateTask:
        `Aşağıdaki junior/mid çözümü teknik lider gözüyle inceleyin. Kod yazmanız değil; ${planSummary.priorityLabels.slice(0, 4).join(", ")} önceliklerine göre riski nasıl gördüğünüz, feedback’i nasıl verdiğiniz ve doğrulamayı nasıl planladığınız değerlendirilecektir.`,
      answerFieldsJson: variant.answerFields,
      measuredSkillAreasJson: measuredAreas,
      testedSkillsJson: testedSkills,
      supportingSkillsJson: supportingSkills,
      expectedStrongSignalsJson: family.expectedSignals,
      weakSignalsJson: family.weakSignals,
      followUpQuestionsJson: seniorFollowUps(),
      rubricProfile: family.rubricProfile,
      evaluationConfigVersion: family.evaluationConfigVersion,
      templateId: family.templateId,
      templateVersion: family.templateVersion,
      selectionTagsJson: family.selectionTags,
      templateNotes: family.templateNotes,
      companyExplanation: `${variant.label} senior review önerisi, ${analysis.companyName} bağlamında adayın junior/mid bir çözümü teknik lider gibi okuyup production riski, feedback kalitesi ve ekip standardı sinyali verip vermediğini ölçer.`,
      seniorReviewCaseJson: reviewCase,
    };
  });
}

function pickSeniorReviewFamily(analysis: SavedJobAnalysis): SeniorReviewFamily {
  const template = selectScenarioEngineV2Template(analysis);
  const sector = analysis.sector.toLocaleLowerCase("tr-TR");
  const role = analysis.roleFamily.toLocaleLowerCase("tr-TR");

  if (template.templateId === "backend-telecom-senior-review-v2") {
    return withSeniorTemplateMetadata(seniorBackendTelecomFamily(), template);
  }
  if (template.templateId === "backend-fintech-senior-review-v2") {
    return withSeniorTemplateMetadata(seniorBackendFintechFamily(), template);
  }
  if (template.templateId === "frontend-gaming-senior-review-v2") {
    return withSeniorTemplateMetadata(
      seniorFrontendGamingFamily(sector === "gaming" ? "gaming" : "generic"),
      template
    );
  }
  if (template.templateId === "fullstack-saas-senior-review-v2") {
    return withSeniorTemplateMetadata(seniorFullstackSaasFamily(), template);
  }

  if (role === "backend") {
    return withSeniorTemplateMetadata(seniorBackendGenericFamily(analysis), template);
  }
  if (role === "frontend") {
    return withSeniorTemplateMetadata(seniorFrontendGamingFamily("generic"), template);
  }
  if (role === "full-stack" || role === "fullstack") {
    return withSeniorTemplateMetadata(seniorFullstackFamily(), template);
  }
  return withSeniorTemplateMetadata(seniorGenericFamily(analysis), template);
}

function withSeniorTemplateMetadata(
  family: SeniorReviewFamily,
  template: ScenarioEngineV2Template
): SeniorReviewFamily {
  const metadata = metadataForTemplate(template);
  return {
    ...family,
    templateId: metadata.templateId,
    templateVersion: metadata.templateVersion,
    evaluationConfigVersion: metadata.evaluationConfigVersion,
    selectionTags: metadata.selectionTags,
    templateNotes: metadata.internalDescription,
  };
}

function seniorBackendTelecomFamily(mode: "telecom" | "generic" = "telecom"): SeniorReviewFamily {
  const context =
    mode === "telecom"
      ? "Telecom ürününde paket değişikliği sonrası CRM, mobil uygulama ve servis state’i arasında veri tutarsızlığı yaşanıyor."
      : "Backend servis akışında API response, veri modeli ve servis state’i arasında tutarsızlık yaşanıyor.";
  return {
    key: "seniorBackendDataConsistencyReview",
    scenarioType: "Senior backend review simülasyonu",
    rubricProfile: "senior-backend-review-data-consistency-v1",
    context,
    testedSkillDefaults: ["REST API", "Veri modelleme", "Debugging", "Reliability", "Code review"],
    measuredAreaDefaults: backendAreas(),
    seniorSkillAreas: seniorReviewAreas(),
    titles: {
      FAST: "Junior çözümünde veri tutarsızlığı riskini hızlı inceleme",
      BALANCED: "Junior backend çözümünü servis state ve veri modeli açısından değerlendirme",
      DIFFERENTIATING:
        "Paket değişikliği akışında idempotency, retry ve ekip standardı review simülasyonu",
    },
    caseByVariant: {
      FAST: seniorCase(
        "Junior backend çözüm incelemesi: paket değişikliği sonrası veri tutarsızlığı",
        context,
        "Junior",
        "CRM eski paketi, mobil uygulama yeni paketi gösteriyor. Junior çözüm, CRM cache temizliği ve endpoint’i tekrar çağırma üzerine kurulmuş.",
        [
          ["Problem analizi", "CRM cache eski kalmış olabilir. Mobil doğru görünüyorsa CRM tarafını temizlemek gerekir."],
          ["Önerilen çözüm", "CRM cache’i invalidate edip endpoint’i yeniden çağırırım. Gerekirse manuel refresh butonu eklerim."],
          ["Kod / pseudo-code", "refreshCustomerPackage(customerId); clearCrmCache(customerId);"],
        ],
        [
          "Problem yalnızca cache olmayabilir; abonelik source of truth ve servis state ilişkisi eksik.",
          "Request/response, log, correlation id ve veri modeli üzerinden doğrulama yok.",
          "Production etkisi ve geçici fix/kalıcı akış ayrımı yapılmamış.",
        ]
      ),
      BALANCED: seniorCase(
        "Junior backend çözüm incelemesi: servis state ve veri modeli",
        context,
        "Mid",
        "Mid çözüm, ödeme başarılıysa abonelik tablosunu güncelleyip CRM’e webhook göndermeyi öneriyor; ancak retry, event ordering ve audit detayları sınırlı.",
        [
          ["Problem analizi", "Ödeme başarılıysa subscription package_id güncellenmemiş olabilir. CRM webhook gecikmiş olabilir."],
          ["Önerilen çözüm", "Payment success sonrası subscription update yaparım, sonra CRM webhook çağırırım. Hata olursa retry koyarım."],
          ["Kod / pseudo-code", "onPaymentSuccess -> updateSubscription -> notifyCrm"],
        ],
        [
          "Source of truth ve state transition açık değil.",
          "Retry idempotency olmadan duplicate güncelleme riski yaratabilir.",
          "Audit/correlation id ve rollback/compensation planı eksik.",
        ]
      ),
      DIFFERENTIATING: seniorCase(
        "Senior review: paket değişikliği event akışı ve üretim dayanıklılığı",
        context,
        "Mid",
        "Mid çözüm, event kuyruğu ekleyip tüm sistemleri eventual consistency ile güncellemeyi öneriyor; duplicate event, geç event ve müşteri ekranındaki geçici durum kararı net değil.",
        [
          ["Problem analizi", "Event queue ile CRM, mobil ve operasyon panelini güncelleriz. Gecikme varsa retry ederiz."],
          ["Önerilen çözüm", "PackageChanged event’i publish edilir. Consumer servisler kendi state’ini günceller."],
          ["Kod / pseudo-code", "publish({ type: 'PackageChanged', customerId, packageId }); retryFailedEvents();"],
        ],
        [
          "Event id, idempotency key, ordering ve state machine eksik.",
          "Eventual consistency sırasında kullanıcıya ne gösterileceği tanımlı değil.",
          "Audit trail, gözlemlenebilirlik ve ekip standardı önerisi eksik.",
        ]
      ),
    },
    expectedSignals: [
      "Aday junior/mid çözümünün doğru niyetini ayırıp eksikleri yapıcı biçimde gösterebiliyor.",
      "Aday cache/endpoint düzeltmesini source of truth, servis state ve veri modeliyle ilişkilendiriyor.",
      "Aday hızlı fix ile kalıcı veri tutarlılığı çözümünü ayırıyor.",
      "Aday idempotency, retry, audit log veya correlation id gibi production risklerini düşünebiliyor.",
      "Aday feedback dilini öğretici ve ekip standardı kuracak şekilde ifade edebiliyor.",
    ],
    weakSignals: [
      "Aday junior çözümünü yalnızca doğru/yanlış diye etiketleyip teknik riskleri açmıyor.",
      "Source of truth, servis state veya veri modeli ilişkisini kurmuyor.",
      "Production riski, observability veya rollback ihtiyacını görmüyor.",
      "Feedback dili belirsiz veya öğretici değil.",
    ],
  };
}

function seniorBackendFintechFamily(): SeniorReviewFamily {
  const context =
    "Fintech ürününde payment provider başarılı callback gönderiyor; transaction status pending/paid arasında tutarsız kalırken ledger kaydıyla transaction state uyuşmuyor.";
  return {
    key: "seniorBackendFintechTransactionReview",
    scenarioType: "Senior backend fintech review simülasyonu",
    rubricProfile: "senior-backend-review-fintech-transaction-consistency-v1",
    context,
    testedSkillDefaults: [
      "Backend architecture",
      "Transaction state management",
      "Idempotency",
      "API veri akışı",
      "PostgreSQL",
    ],
    measuredAreaDefaults: backendAreas(),
    seniorSkillAreas: seniorReviewAreas(),
    titles: {
      FAST: "Payment callback sonrası transaction state riskini hızlı review",
      BALANCED: "Payment provider callback ve ledger consistency çözümünü review etme",
      DIFFERENTIATING:
        "Duplicate webhook, idempotency ve reconciliation review simülasyonu",
    },
    caseByVariant: {
      FAST: seniorCase(
        "Junior backend çözüm incelemesi: payment callback sonrası transaction state",
        context,
        "Junior",
        "Junior çözüm, payment provider callback başarılıysa transaction status’u paid yapıp ilgili ledger kaydını oluşturmayı öneriyor.",
        [
          ["Problem analizi", "Callback başarılıysa transaction pending kalmış olabilir. Status paid yapılmalı."],
          ["Önerilen çözüm", "Transaction status’u paid olarak update eder, ledger kaydı oluştururum."],
          ["Kod / pseudo-code", "onPaymentCallback(txId) -> updateTransaction('paid') -> createLedgerEntry(txId)"],
        ],
        [
          "Payment callback tek başına source of truth/transaction state kararını açıklamıyor.",
          "Duplicate webhook ve idempotency key riski yok.",
          "Audit trail, reconciliation ve compensating action düşünülmemiş.",
        ]
      ),
      BALANCED: seniorCase(
        "Senior backend review: payment provider callback ve ledger consistency",
        context,
        "Mid",
        "Mid çözüm transaction status’u paid yapıp ledger kaydı oluşturmayı ve hata olursa callback’i retry etmeyi öneriyor; ancak duplicate webhook, idempotency, audit trail ve reconciliation tarafı sınırlı.",
        [
          ["Problem analizi", "Payment callback geldiğinde transaction pending kaldıysa status paid yapılır ve ledger entry yazılır."],
          ["Önerilen çözüm", "Callback retry edilirse tekrar kontrol eder, başarısız kayıtları loglarım."],
          ["Kod / pseudo-code", "if callback.success -> transaction.paid; ledger.insert(txId, amount);"],
        ],
        [
          "Transaction state source of truth ve ledger consistency net değil.",
          "Retry duplicate ledger entry üretebilir; idempotency key eksik.",
          "Audit/correlation id, reconciliation job ve rollback/compensating action eksik.",
        ]
      ),
      DIFFERENTIATING: seniorCase(
        "Senior review: duplicate webhook, idempotency ve financial reconciliation",
        context,
        "Mid",
        "Mid çözüm payment callback event’ini kuyrukla işleyip transaction ve ledger kaydını güncellemeyi öneriyor; duplicate event, out-of-order callback, audit trail, reconciliation ve compensating action planı net değil.",
        [
          ["Problem analizi", "Payment callback event’i transaction service tarafından işlenir ve ledger service’e kayıt yazılır."],
          ["Önerilen çözüm", "Webhook event queue ile alınır, retry edilir, ledger entry oluşturulur."],
          ["Kod / pseudo-code", "consumePaymentEvent(event); updateTransactionState(event); writeLedgerEntry(event);"],
        ],
        [
          "Idempotency key, duplicate webhook handling ve event ordering eksik.",
          "Ledger/source of truth ve reconciliation/repair job stratejisi net değil.",
          "Rollback veya compensating action ile financial/customer impact düşünülmemiş.",
        ]
      ),
    },
    expectedSignals: [
      "Aday transaction state source of truth ve ledger consistency ilişkisini kurabiliyor.",
      "Aday idempotency key, duplicate webhook, retry/failure handling ve audit/correlation id risklerini tartışabiliyor.",
      "Aday reconciliation job, rollback veya compensating action ihtiyacını production etkisiyle açıklıyor.",
      "Aday financial/customer/operation impact tarafını junior/mid feedback’iyle ilişkilendiriyor.",
      "Aday feedback’i yapıcı ve ekip standardı kuracak şekilde ifade edebiliyor.",
    ],
    weakSignals: [
      "Aday sadece status update yapıyor.",
      "Duplicate callback, idempotency, ledger/audit/reconciliation riskini görmüyor.",
      "Retry/failure handling veya rollback/compensating action tartışmıyor.",
      "Finansal risk ve operasyon etkisini açmıyor.",
    ],
  };
}

function seniorBackendGenericFamily(analysis: SavedJobAnalysis): SeniorReviewFamily {
  const context =
    "Backend servis akışında iki servis aynı iş kaydı için farklı state gösteriyor; API response, database state ve delayed event processing birlikte incelenmeli.";
  return {
    key: "seniorBackendGenericServiceReview",
    scenarioType: "Senior backend review simülasyonu",
    rubricProfile: `senior-${slug(analysis.roleFamily)}-service-consistency-review-v1`,
    context,
    testedSkillDefaults: ["REST API", "Veri modelleme", "Debugging", "Reliability", "Code review"],
    measuredAreaDefaults: backendAreas(),
    seniorSkillAreas: seniorReviewAreas(),
    titles: {
      FAST: "Servis state tutarsızlığı için junior çözümü hızlı review",
      BALANCED: "API response ve database state çözümünü teknik lider gözüyle review etme",
      DIFFERENTIATING: "Delayed event, idempotency ve rollback review simülasyonu",
    },
    caseByVariant: {
      FAST: seniorCase(
        "Junior backend çözüm incelemesi: service state mismatch",
        context,
        "Junior",
        "Junior çözüm, eski state dönen endpoint’i yeniden çağırıp cache temizlemeyi öneriyor.",
        [
          ["Problem analizi", "Endpoint eski state dönüyor olabilir. Cache temizlenmeli ve endpoint yeniden çağrılmalı."],
          ["Önerilen çözüm", "Cache invalidate edip kaydı tekrar okurum."],
        ],
        [
          "Problem yalnızca cache olmayabilir; source of truth ve database state ilişkisi eksik.",
          "Event processing, retry/idempotency ve rollback planı yok.",
        ]
      ),
      BALANCED: seniorCase(
        "Senior backend review: API response ve database state consistency",
        context,
        "Mid",
        "Mid çözüm database state’i güncelleyip ilgili servis event’ini yeniden publish etmeyi öneriyor; retry, idempotency, audit ve rollback tarafı sınırlı.",
        [
          ["Problem analizi", "Database state güncel değilse update edilir ve event yeniden gönderilir."],
          ["Önerilen çözüm", "State update ve event publish işlemini yeniden çalıştırırım."],
        ],
        [
          "Source of truth, idempotency ve event ordering net değil.",
          "Audit/correlation id, reconciliation ve rollback planı eksik.",
        ]
      ),
      DIFFERENTIATING: seniorCase(
        "Senior backend review: delayed event ve production readiness",
        context,
        "Mid",
        "Mid çözüm event queue retry ve state update öneriyor; out-of-order event, duplicate write, audit trail ve recovery strategy net değil.",
        [
          ["Problem analizi", "Event queue gecikmiş olabilir; retry ile state güncellenir."],
          ["Önerilen çözüm", "Failed events yeniden işlenir ve state düzeltilir."],
        ],
        [
          "Idempotency, ordering ve source of truth belirsiz.",
          "Reconciliation, rollback ve monitoring standardı eksik.",
        ]
      ),
    },
    expectedSignals: [
      "Aday source of truth, API response ve database state ilişkisini kuruyor.",
      "Aday retry/idempotency, delayed event ve rollback riskini tartışıyor.",
      "Aday audit/correlation id ve reconciliation ihtiyacını düşünebiliyor.",
      "Aday junior/mid çözümüne yapıcı feedback verebiliyor.",
    ],
    weakSignals: [
      "Aday tek endpoint/cache düzeltmesiyle kalıyor.",
      "Source of truth, event processing veya data model ilişkisini kurmuyor.",
      "Production risk ve ekip standardı önerisi yok.",
    ],
  };
}

function seniorFrontendGamingFamily(mode: "gaming" | "generic" = "gaming"): SeniorReviewFamily {
  const context =
    mode === "gaming"
      ? "Oyun operasyon panelinde region filtresi değiştiğinde oyuncu metrikleri, crash rate ve matchmaking verisi farklı zamanlarda güncelleniyor."
      : "Frontend dashboard ekranında filtre değişimi sonrası async response, cache ve state ilişkisi veri tutarsızlığı yaratıyor.";
  return {
    key: "seniorFrontendAsyncReview",
    scenarioType: "Senior frontend review simülasyonu",
    rubricProfile: "senior-frontend-review-async-dashboard-v1",
    context,
    testedSkillDefaults: ["React", "TypeScript", "REST API", "State", "Code review"],
    measuredAreaDefaults: frontendAreas(),
    seniorSkillAreas: seniorReviewAreas(),
    titles: {
      FAST: "Junior frontend çözümünde eski veri/render problemi incelemesi",
      BALANCED: "Dashboard async state çözümünü teknik lider gözüyle değerlendirme",
      DIFFERENTIATING:
        "Canlı metrik panelinde cache/state trade-off ve ekip standardı review simülasyonu",
    },
    caseByVariant: {
      FAST: seniorCase(
        "Junior frontend çözüm incelemesi: eski veri/render problemi",
        context,
        "Junior",
        "Region filtresi değişince bir kart eski veriyi gösteriyor. Junior çözüm, component yeniden render olmuyor varsayımına ve loading göstermeye odaklanıyor.",
        [
          ["Problem analizi", "Component tekrar render olmuyor olabilir. State güncellenirse kart yenilenir."],
          ["Önerilen çözüm", "Filter değişince loading gösterip state’i set ederim. Gerekirse key prop değiştiririm."],
          ["Kod / pseudo-code", "setLoading(true); setRegion(region); fetchMetrics(region).then(setMetrics);"],
        ],
        [
          "Problem yalnızca render olmayabilir; stale response/request race ihtimali eksik.",
          "Query key, request cancellation veya request id guard düşünülmemiş.",
          "Metric freshness ve operasyon etkisi belirsiz.",
        ]
      ),
      BALANCED: seniorCase(
        "Senior frontend review: dashboard async veri tutarsızlığı",
        context,
        "Mid",
        "Mid çözüm, her filtre değişiminde tüm dashboard verisini yeniden fetch etmeyi ve global loading göstermeyi öneriyor; stale response, kısmi loading ve cache politikası net değil.",
        [
          ["Problem analizi", "Farklı kartlar farklı endpoint’lerden geliyor. Hepsini filtre değişiminde refetch ederiz."],
          ["Önerilen çözüm", "Dashboard’a global loading koyarım, response gelince tüm state’i güncellerim."],
          ["Kod / pseudo-code", "useEffect(() => { refetchAll(region); }, [region]);"],
        ],
        [
          "Global loading operasyon paneli için yanlış ürün etkisi yaratabilir.",
          "Stale response’un yeni filtre sonucunu ezmesi engellenmemiş.",
          "Cache/query key ve metric freshness standardı eksik.",
        ]
      ),
      DIFFERENTIATING: seniorCase(
        "Senior frontend review: canlı metriklerde cache/state trade-off",
        context,
        "Mid",
        "Mid çözüm, React Query cache’i ve staleTime kullanmayı öneriyor; fakat hızlı filtre değişiminde eski response guard’ı, metric bazlı freshness ve partial error state kararı eksik.",
        [
          ["Problem analizi", "React Query cache ile önceki datayı gösterip yeni veriyi arka planda alırız."],
          ["Önerilen çözüm", "Query key’e region eklerim, staleTime ayarlarım. Loading’i azaltırız."],
          ["Kod / pseudo-code", "useQuery(['metrics', region], fetchMetrics, { staleTime: 30000 });"],
        ],
        [
          "Query key iyi başlangıç ama request race/abort ve outdated response guard eksik.",
          "Eski veriyi koruma vs loading gösterme trade-off’u ürün/operasyon etkisiyle tartışılmamış.",
          "Metric freshness, monitoring ve ekip standardı eksik.",
        ]
      ),
    },
    expectedSignals: [
      "Aday junior/mid çözümündeki doğru başlangıcı ayırıp sistemik async/state risklerini gösterebiliyor.",
      "Aday stale response, cache, request race ve dashboard state ilişkisini kurabiliyor.",
      "Aday eski veri/loading trade-off’unu ürün operasyonu etkisiyle tartışabiliyor.",
      "Aday metric freshness, error state ve production izleme ihtiyacını düşünebiliyor.",
      "Aday feedback’i yapıcı, öğretici ve standart kurucu şekilde verebiliyor.",
    ],
    weakSignals: [
      "Aday problemi yalnızca render veya setState hatası gibi ele alıyor.",
      "Stale response, cache veya request race riskini tartışmıyor.",
      "Loading/error ve metric freshness kararlarını ürün bağlamından koparıyor.",
      "Feedback dili junior geliştiriciye öğrenme alanı açmıyor.",
    ],
  };
}

function seniorFullstackFamily(): SeniorReviewFamily {
  const context =
    "E-commerce checkout akışında stok ve ödeme state’i frontend/backend arasında tutarsız görünüyor.";
  return {
    key: "seniorFullstackStateReview",
    scenarioType: "Senior full-stack review simülasyonu",
    rubricProfile: "senior-fullstack-review-state-consistency-v1",
    context,
    testedSkillDefaults: ["REST API", "State management", "Veri modelleme", "Reliability", "Code review"],
    measuredAreaDefaults: fullstackAreas(),
    seniorSkillAreas: seniorReviewAreas(),
    titles: {
      FAST: "Checkout stok kontrolünde junior çözüm review’u",
      BALANCED: "Stok ve ödeme state tutarsızlığını full-stack review etme",
      DIFFERENTIATING:
        "Checkout state machine, compensation ve rollout review simülasyonu",
    },
    caseByVariant: {
      FAST: seniorCase(
        "Junior full-stack çözüm incelemesi: stok kontrolü",
        context,
        "Junior",
        "Checkout öncesi stok API’sini tekrar çağırıp stok yoksa hata gösterme önerilmiş.",
        [
          ["Problem analizi", "Stok değişmiş olabilir. Checkout öncesi stock endpoint’ini tekrar çağırırız."],
          ["Önerilen çözüm", "Stok yoksa kullanıcıya hata gösteririm."],
        ],
        [
          "Reservation/transaction boundary eksik.",
          "Payment timing ve kullanıcı etkisi düşünülmemiş.",
        ]
      ),
      BALANCED: seniorCase(
        "Full-stack review: stok, ödeme ve sipariş state’i",
        context,
        "Mid",
        "Mid çözüm, checkout öncesi stok doğrulaması ve payment success sonrası order create öneriyor; state machine ve compensation net değil.",
        [
          ["Problem analizi", "Stok checkout sırasında değişebilir. Payment success sonrası order create ederiz."],
          ["Önerilen çözüm", "Backend stok kontrolü yapar, frontend hata gösterir."],
        ],
        [
          "Reservation, payment authorization/capture ve order state machine ayrımı yok.",
          "Compensation/refund ve idempotency planı eksik.",
        ]
      ),
      DIFFERENTIATING: seniorCase(
        "Senior full-stack review: ödeme/stok tutarlılığı ve rollout",
        context,
        "Mid",
        "Mid çözüm stok rezervasyonu, payment ve order create akışını bağlamaya çalışıyor; migration, rollback ve müşteri iletişimi eksik.",
        [
          ["Problem analizi", "Stok için reservation tablosu ekleyip payment sonrası order oluştururuz."],
          ["Önerilen çözüm", "Reservation timeout ve ödeme callback’i ile state güncellenir."],
        ],
        [
          "Transaction boundary, idempotency ve timeout edge-case’leri eksik.",
          "Rollout/monitoring ve müşteri iletişimi planı yok.",
        ]
      ),
    },
    expectedSignals: [
      "Aday frontend/backend veri akışı ve API kontratını birlikte değerlendiriyor.",
      "Aday payment, stok reservation ve order state ilişkisini kurabiliyor.",
      "Aday hızlı fix ile kalıcı state machine tasarımını ayırıyor.",
      "Aday feedback’i yapıcı ve ekip standardına dönük veriyor.",
    ],
    weakSignals: [
      "Aday yalnızca frontend hata mesajı veya tek endpoint kontrolüyle kalıyor.",
      "Backend transaction boundary ve ödeme/stok tutarlılığını tartışmıyor.",
      "Production rollout veya müşteri etkisini görmüyor.",
    ],
  };
}

function seniorFullstackSaasFamily(): SeniorReviewFamily {
  const context =
    "SaaS ürününde plan yükseltme sonrası feature flag yeni özelliği açıyor ancak bazı backend permission endpoint’leri eski plan gibi davranıyor.";
  return {
    key: "seniorFullstackSaasPermissionReview",
    scenarioType: "Senior full-stack review simülasyonu",
    rubricProfile: "senior-fullstack-review-state-consistency-v1",
    context,
    testedSkillDefaults: ["REST API", "React", "Yetkilendirme", "Veri modelleme", "Code review"],
    measuredAreaDefaults: fullstackAreas(),
    seniorSkillAreas: seniorReviewAreas(),
    titles: {
      FAST: "Plan değişimi sonrası permission mismatch hızlı review’u",
      BALANCED: "Feature flag, billing plan ve API permission çözümünü review etme",
      DIFFERENTIATING:
        "Billing/permission source of truth, migration ve rollback review simülasyonu",
    },
    caseByVariant: {
      FAST: seniorCase(
        "Junior full-stack çözüm incelemesi: feature flag ve permission mismatch",
        context,
        "Junior",
        "Junior çözüm, frontend feature flag’i güncelleyip kullanıcıya yeni menüyü göstermeyi öneriyor.",
        [
          ["Problem analizi", "Plan yükselmiş ama menü görünmüyor olabilir. Feature flag güncellenmeli."],
          ["Önerilen çözüm", "Frontend flag’i refresh eder, menüyü yeni plana göre gösteririm."],
        ],
        [
          "Problem yalnızca frontend flag olmayabilir; billing plan source of truth ve backend permission contract eksik.",
          "API authorization ve backward compatibility düşünülmemiş.",
        ]
      ),
      BALANCED: seniorCase(
        "Senior full-stack review: billing plan ve permission contract",
        context,
        "Mid",
        "Mid çözüm, plan update sonrası frontend flag ve backend permission cache’ini invalidate etmeyi öneriyor; migration, rollback ve audit tarafı sınırlı.",
        [
          ["Problem analizi", "Plan değişince feature flag ve permission cache eski kalmış olabilir."],
          ["Önerilen çözüm", "Plan update event’i sonrası frontend flag ve backend permission cache invalidate edilir."],
        ],
        [
          "Billing plan source of truth ve permission contract net değil.",
          "Cache invalidation tek başına rollback/migration riskini çözmez.",
          "Audit, observability ve ekip standardı eksik.",
        ]
      ),
      DIFFERENTIATING: seniorCase(
        "Senior review: plan migration, compatibility ve rollback",
        context,
        "Mid",
        "Mid çözüm, plan migration script’i, feature flag rollout’u ve permission cache invalidation öneriyor; ancak eski plan kullanıcıları, partial rollout ve rollback stratejisi net değil.",
        [
          ["Problem analizi", "Plan migration sırasında flag ve permission response farklılaşabilir."],
          ["Önerilen çözüm", "Migration script ve rollout flag’i kullanır, cache’i temizleriz."],
        ],
        [
          "Source of truth, API contract compatibility ve rollback planı eksik.",
          "Partial rollout sırasında kullanıcıya ne gösterileceği belirsiz.",
          "Observability ve guardrail standardı net değil.",
        ]
      ),
    },
    expectedSignals: [
      "Aday billing plan, permission contract ve frontend flag sınırını birlikte değerlendiriyor.",
      "Aday source of truth, migration/compatibility ve rollback riskini tartışıyor.",
      "Aday junior/mid çözümüne yapıcı feedback ve ekip standardı öneriyor.",
      "Aday production rollout ve observability ihtiyacını görüyor.",
    ],
    weakSignals: [
      "Aday yalnızca frontend flag veya cache temizliğiyle kalıyor.",
      "Billing plan source of truth ve backend permission sınırını kurmuyor.",
      "Migration, rollback veya audit riskini tartışmıyor.",
    ],
  };
}

function seniorGenericFamily(analysis: SavedJobAnalysis): SeniorReviewFamily {
  const base = seniorBackendTelecomFamily("generic");
  return {
    ...base,
    scenarioType: "Senior teknik review simülasyonu",
    rubricProfile: `senior-${slug(analysis.roleFamily)}-technical-review-v1`,
    context:
      "Ürün akışında junior/mid bir çözüm teknik olarak çalışır görünüyor ancak production riski ve ekip standardı açısından incelenmeli.",
    titles: {
      FAST: "Junior çözümünü hızlı teknik review etme",
      BALANCED: "Junior/Mid çözümünü production riskiyle değerlendirme",
      DIFFERENTIATING:
        "Teknik liderlik, trade-off ve ekip standardı review simülasyonu",
    },
  };
}

function seniorCase(
  caseTitle: string,
  caseContext: string,
  authorLevel: "Junior" | "Mid",
  summary: string,
  sections: Array<[string, string]>,
  knownIssues: string[]
): SeniorReviewCase {
  return {
    caseTitle,
    caseContext,
    juniorOrMidSolution: {
      authorLevel,
      summary,
      answerSections: sections.map(([label, value]) => ({ label, value })),
    },
    knownIssuesForEvaluator: knownIssues,
    reviewInstructions: [
      "Çözümde iyi olan noktaları ayır.",
      "Eksik veya production riski yaratabilecek tarafları açıkla.",
      "Junior/Mid geliştiriciye yapıcı ve öğretici feedback ver.",
      "Hızlı fix ile kalıcı çözüm veya ekip standardını ayrı değerlendir.",
      "Teknik görüşmede doğrulanması gereken takip sorularını düşün.",
    ],
  };
}

function seniorFollowUps() {
  return [
    "Bu feedback’i canlı code review’da nasıl ifade ederdin?",
    "Junior/Mid geliştiricinin öğrenmesi için hangi örneği veya kanıtı kullanırdın?",
    "Deadline baskısı varsa hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?",
    "Bu problemi tekrar yaşamamak için ekip standardı olarak ne değiştirirdin?",
  ];
}

function seniorReviewAreas() {
  return [
    "Problem framing",
    "Teknik teşhis",
    "Mimari karar / trade-off",
    "Production risk ve reliability",
    "Code review / kalite standardı",
    "Mentorluk ve feedback",
    "Teknik iletişim",
    "Ürün / müşteri etkisi",
  ];
}

function pickScenarioFamily(analysis: SavedJobAnalysis): ScenarioFamily {
  if (isAiEvaluationAnalysis(analysis)) {
    return aiEvaluationResponseFamily(analysis);
  }

  if (isDataAnalyticsRole(analysis.roleFamily)) {
    return dataAnalyticsMetricFamily(analysis);
  }

  if (isDatabaseOperationsAnalysis(analysis)) {
    return databaseOperationsIncidentFamily(analysis);
  }

  if (isPlatformOperationsAnalysis(analysis)) {
    return platformOperationalIncidentFamily(analysis);
  }

  if (isTechnicalSupportAnalysis(analysis)) {
    return technicalSupportTriageFamily(analysis);
  }

  if (isGameDevelopmentAnalysis(analysis)) {
    return gameDevelopmentFamily(analysis);
  }

  if (isUncoveredRoleAnalysis(analysis)) {
    return currentEvidenceTechnicalFamily(analysis);
  }

  const template = selectScenarioEngineV2Template(analysis);
  return scenarioFamilyFromTemplate(template);

  const sector = analysis.sector.toLocaleLowerCase("tr-TR");
  const role = analysis.roleFamily.toLocaleLowerCase("tr-TR");
  const preference = analysis.scenarioPreference.toLocaleLowerCase("tr-TR");

  if (sector === "gaming" && role === "frontend") {
    return {
      key: "gameOpsDashboardDebugging",
      titleSeed: "Oyun operasyon panelinde oyuncu metrikleri tutarsızlığı",
      scenarioType: preference.includes("debugging")
        ? "Ürün/veri akışı odaklı debugging senaryosu"
        : "Ürün/veri akışı senaryosu",
      problemContext:
        "Mobil oyun operasyon panelinde oyuncu metrikleri, crash rate ve matchmaking verisi filtre değişiminden sonra tutarsız görünüyor.",
      reportedProblems: [
        "Region veya oyuncu segmenti filtresi değişince dashboard kartları farklı zamanlarda güncelleniyor.",
        "Crash rate değeri yeni filtreyi gösterirken matchmaking bekleme süresi eski veride kalabiliyor.",
        "Canlı/yarı canlı API verilerinde loading ve error state kullanıcıya net yansımıyor.",
        "Oyuncu metrikleri tablosu bazı durumlarda önceki response ile yeniden boyanıyor.",
      ],
      expectedSignals: [
        "Aday dashboard state’i ile async API response sıralaması arasındaki ilişkiyi kurabiliyor.",
        "Aday filtre, loading/error ve stale data davranışlarını ayrıştırabiliyor.",
        "Aday geçici UI düzeltmesi yerine kalıcı veri akışı çözümü önerebiliyor.",
        "Aday teknik kararını ürün operasyonu etkisiyle birlikte açıklayabiliyor.",
      ],
      weakSignals: [
        "Sadece kart yenilenmiyor diyerek state/API ilişkisini açıklamıyor.",
        "Eski response veya filtre değişimi sonrası stale data ihtimalini görmüyor.",
        "Loading/error state’i kalıcı akışın parçası olarak tasarlamıyor.",
      ],
      followUps: [
        "Region filtresi değiştiğinde eski oyuncu metrikleri ekranda kalıyorsa hangi state/request akışını kontrol ederdin?",
        "Crash rate kartı güncellenirken matchmaking tablosu gecikiyorsa problemi nasıl ayrıştırırsın?",
        "Bu senaryoda loading/error state’i nasıl tasarlardın?",
        "Canlı veride eski response yeni filtre sonucunu ezmesin diye hangi yaklaşımı seçerdin?",
      ],
      rubricProfile: `frontend-gameops-async-dashboard-${slug(analysis.seniority)}-v1`,
      testedSkillDefaults: ["React", "TypeScript", "REST API", "State"],
      measuredAreaDefaults: frontendAreas(),
    };
  }

  if (sector === "telecom" && role === "backend") {
    return {
      key: "backendDataConsistencyServiceDebugging",
      titleSeed: "Paket değişikliği sonrası servisler arası veri tutarsızlığı",
      scenarioType: "API/veri modelleme odaklı debugging senaryosu",
      problemContext:
        "Müşteri paket değişikliği yaptıktan sonra CRM eski paketi gösterirken mobil uygulama yeni paketi gösteriyor; ödeme sistemi işlemi başarılı kaydetmiş.",
      reportedProblems: [
        "Abonelik durumu ve servis aktif/pasif bilgisi farklı sistemlerde farklı görünüyor.",
        "Paket değişikliği sonrası API response bazı istemcilerde eski veri döndürüyor.",
        "CRM, mobil uygulama ve iç operasyon paneli arasında veri tutarlılığı bozuluyor.",
        "Log kayıtları servisler arası gecikme veya eksik event ihtimalini işaret ediyor.",
      ],
      expectedSignals: [
        "Aday log, API response ve veri modeli arasındaki bağı açıklayabiliyor.",
        "Aday servis state’i, abonelik durumu ve ödeme doğrulama ilişkisini kurabiliyor.",
        "Aday entegrasyon/debugging akışını kanıt üzerinden ilerletebiliyor.",
        "Aday geçici fix yerine veri tutarlılığı sağlayan kalıcı akış önerebiliyor.",
      ],
      weakSignals: [
        "Sadece endpoint çalışmıyor diyerek servis/veri modeli ilişkisini kurmuyor.",
        "Log ve request/response kayıtlarıyla doğrulama adımı önermiyor.",
        "Ödeme, abonelik ve servis state’i arasındaki edge-case’leri görmüyor.",
      ],
      followUps: [
        "CRM ve mobil uygulama farklı veri gösteriyorsa önce hangi servisi kontrol ederdin?",
        "Bu problemi hangi log veya request/response kayıtlarıyla doğrulardın?",
        "Veri modelinde hangi alanlar bu tutarsızlığı önlemek için kritik olurdu?",
        "Paket değişikliği event’i geç gelirse sistemi nasıl dayanıklı tasarlardın?",
      ],
      rubricProfile: `backend-telecom-data-consistency-${slug(analysis.seniority)}-v1`,
      testedSkillDefaults: ["REST API", "TypeScript", "PostgreSQL", "Debugging"],
      measuredAreaDefaults: backendAreas(),
    };
  }

  if (sector === "saas" && role === "frontend") {
    return genericFrontendFamily(
      analysis,
      "Dashboard filtre değişiminde eski veri problemi",
      "Dashboard veri akışı ve state debugging senaryosu",
      "SaaS panelinde filtreleme, arama ve yetki durumuna göre dashboard verisi bazen eski response ile görüntüleniyor."
    );
  }

  if ((sector === "saas" || sector === "internal tools") && role === "full-stack") {
    return {
      key: "fullstackPermissionDataMismatch",
      titleSeed: "Yetki değişimi sonrası dashboard veri görünürlüğü tutarsızlığı",
      scenarioType: "Full-stack yetki ve veri tutarlılığı senaryosu",
      problemContext:
        "Operasyon panelinde rol/yetki değişimi sonrası frontend görünürlüğü ile backend API yetkilendirmesi farklı sonuçlar üretiyor.",
      reportedProblems: [
        "Bazı kullanıcılar panelde görmemesi gereken veriyi kısa süreli görebiliyor.",
        "Frontend state’i güncellense de backend response eski yetki durumunu döndürebiliyor.",
        "Dashboard kartları ve detay endpoint’i farklı veri kapsamı gösteriyor.",
      ],
      expectedSignals: [
        "Aday frontend/backend sorumluluk sınırını doğru kurabiliyor.",
        "Aday API authorization, state ve veri tutarlılığı ilişkisini açıklayabiliyor.",
        "Aday kalıcı güvenlik ve test yaklaşımı önerebiliyor.",
      ],
      weakSignals: [
        "Sadece frontend koşulu ekleyerek backend yetkilendirmesini ihmal ediyor.",
        "Veri tutarlılığı ve güvenlik etkisini ayrıştıramıyor.",
      ],
      followUps: [
        "Yetki değiştiğinde frontend ve backend hangi sırayla doğrulanmalı?",
        "Bu problemi uçtan uca nasıl reproduce ederdin?",
        "Hangi test bu hatanın tekrar etmesini engellerdi?",
      ],
      rubricProfile: "fullstack-permission-data-mismatch-v1",
      testedSkillDefaults: ["REST API", "React", "Veri modelleme", "Yetkilendirme"],
      measuredAreaDefaults: fullstackAreas(),
    };
  }

  if (role === "backend") {
    return {
      key: "backendApiDataModelDebugging",
      titleSeed: "API response ve veri modeli tutarsızlığı",
      scenarioType: "Backend API ve veri modelleme senaryosu",
      problemContext:
        "Ürün akışında bir API response formatı farklı istemcilerde tutarsız davranışa neden oluyor; log ve veri modeli birlikte incelenmeli.",
      reportedProblems: [
        "API response bazı durumlarda beklenen alanları eksik döndürüyor.",
        "Validation ve error handling davranışı istemciler arasında farklı algılanıyor.",
        "Loglar entegrasyon veya veri modeli kaynaklı bir uyumsuzluğa işaret ediyor.",
      ],
      expectedSignals: [
        "Aday API kontratı, validation ve veri modeli ilişkisini kurabiliyor.",
        "Aday log/error handling üzerinden kök neden araştırabiliyor.",
        "Aday test edilebilir, sürdürülebilir çözüm önerebiliyor.",
      ],
      weakSignals: [
        "Response hatasını veri modeli ve kontrat ilişkisiyle açıklamıyor.",
        "Validation veya logging stratejisi önermiyor.",
      ],
      followUps: [
        "API kontratını hangi test veya log ile doğrulardın?",
        "Veri modelinde hangi alanlar bu hatayı önlemek için kritik?",
        "Bu hata production’da tekrar ederse nasıl izlenebilir hale getirirdin?",
      ],
      rubricProfile: "backend-api-data-model-debugging-v1",
      testedSkillDefaults: ["REST API", "Veri modelleme", "Debugging", "Test"],
      measuredAreaDefaults: backendAreas(),
    };
  }

  return genericFrontendFamily(
    analysis,
    "Liste ekranında filtre ve eski veri problemi",
    "Frontend async state debugging senaryosu",
    "Ürün ekranında filtre, arama ve detay verisi API response sıralamasına bağlı olarak tutarsız görünüyor."
  );
}

function isDataAnalyticsRole(value: string) {
  const normalized = value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
  return (
    normalized.includes("data") ||
    normalized.includes("analytics") ||
    normalized.includes("analitik")
  );
}

function isDatabaseOperationsAnalysis(analysis: SavedJobAnalysis) {
  return isDatabaseOperationsText(analysisText(analysis));
}

function isPlatformOperationsAnalysis(analysis: SavedJobAnalysis) {
  const text = analysisText(analysis);
  return (
    hasScenarioToken(text, [
      "devops",
      "platform",
      "sre",
      "infrastructure",
      "incident",
      "monitoring",
      "alerting",
      "deployment",
      "rollback",
      "runbook",
    ]) && !isDatabaseOperationsText(text)
  );
}

function isTechnicalSupportAnalysis(analysis: SavedJobAnalysis) {
  return hasScenarioToken(analysisText(analysis), [
    "technical support",
    "support specialist",
    "customer support",
    "implementation",
    "musteri destek",
    "konfigurasyon",
    "configuration",
  ]);
}

function isGameDevelopmentAnalysis(analysis: SavedJobAnalysis) {
  const text = analysisText(analysis);
  const signals = [
    "game development",
    "game developer",
    "unity",
    "c#",
    "gameplay",
    "mobile game",
    "hybrid casual",
    "cpu",
    "gpu",
    "memory",
    "profiling",
  ].filter((signal) => text.includes(normalizeScenarioTaxonomyText(signal))).length;
  return signals >= 3 && !isDatabaseOperationsText(text);
}

function isUncoveredRoleAnalysis(analysis: SavedJobAnalysis) {
  const role = normalizeScenarioTaxonomyText(analysis.roleFamily);
  return !(
    role.includes("frontend") ||
    role.includes("backend") ||
    role.includes("fullstack") ||
    role.includes("full stack")
  );
}

function analysisText(analysis: SavedJobAnalysis) {
  return normalizeScenarioTaxonomyText(
    [
      analysis.roleFamily,
      analysis.jobTitle,
      analysis.jobPostText,
      analysis.firstMonthResponsibilities,
      analysis.successDefinition,
      analysis.scenarioPreference,
      ...analysis.techStack,
      ...analysis.mustHaveSkills,
      ...analysis.niceToHaveSkills,
      ...analysis.criticalSkillAreas,
      ...(analysis.scenarioBrief?.testedSkills ?? []),
      ...(analysis.scenarioBrief?.measuredSkillAreas ?? []),
    ].join(" ")
  );
}

function isAiEvaluationAnalysis(analysis: SavedJobAnalysis) {
  const text = analysisText(analysis);
  return /ai evaluation|llm evaluation|chatbot tester|chatbot response|response evaluation|response quality|yanit degerlendirme|yanıt değerlendirme|structured feedback|failure mode|safety|bias/.test(
    text
  );
}

function normalizeAiEvaluationMeasurementAreas(areas: string[]) {
  const normalized = areas.map((area) => {
    if (/problem çözme|algoritmik/i.test(area)) {
      return "Kanıta dayalı değerlendirme";
    }
    if (/teknik iletişim|karar açıklama/i.test(area)) {
      return "Yapılandırılmış feedback ve gerekçelendirme";
    }
    if (/api|veri akışı|backend|sql|data model|veri modeli/i.test(area)) {
      return "Yanıt değerlendirme ve kalite analizi";
    }
    return area;
  });
  return unique([
    ...normalized,
    "Yanıt değerlendirme",
    "Kanıta dayalı değerlendirme",
    "Structured feedback reasoning",
  ]).slice(0, 8);
}

function aiEvaluationResponseFamily(analysis: SavedJobAnalysis): ScenarioFamily {
  return {
    key: "aiEvaluationResponseComparison",
    titleSeed: "Chatbot yanıt kalite karşılaştırması",
    scenarioType: `${analysis.seniority} AI chatbot yanıt değerlendirme senaryosu`,
    problemContext:
      "Bir kullanıcı, aynı soruya verilen iki chatbot yanıtı arasındaki kalite farkını anlamak istiyor. Ekibin ihtiyacı hangi yanıtın daha doğru, daha faydalı ve daha güvenli olduğunu kanıta dayalı gösterebilmek.",
    reportedProblems: [
      "İki yanıt aynı kullanıcı sorusuna farklı güvenlik ve doğruluk seviyesinde cevap veriyor.",
      "Yanıtlar arasında faydalılık, ton ve risk yönetimi farkı var.",
      "Değerlendirme odağı doğruluk, faydalılık, ton, güvenlik ve bias riskidir.",
      "Adayın kararını metin içi kanıtla desteklemesi beklenir.",
    ],
    expectedSignals: [
      "Aday hangi yanıtı seçtiğini açıkça belirtir.",
      "Kararını metin içi kanıt veya yanıt referansıyla destekler.",
      "Doğruluk, faydalılık, ton, güvenlik ve bias risklerini ayırır.",
      "Belirsiz bilgi varsa bunu açıkça işaretler.",
      "Daha güvenli ve faydalı bir düzeltme önerir.",
    ],
    weakSignals: [
      "Sadece beğendim/beğenmedim der.",
      "Kanıt göstermeden genel yorum yapar.",
      "Hata türlerini karıştırır.",
      "Eksik bilgi veya belirsizlik sınırını belirtmez.",
      "Rol dışı teknik çözüm veya model eğitimi önerir.",
    ],
    followUps: [
      "Hangi cümle kararınızı en çok etkiledi?",
      "Hangi iddia ek doğrulama gerektiriyor?",
      "Yanıtı daha güvenli hale getirmek için tek değişiklik ne olurdu?",
      "Bias veya ton problemi hangi ifadede görünüyor?",
      "Eksik bilgi varsa kullanıcıya hangi netleştirici soruyu sorardınız?",
    ],
    answerFieldsByVariant: {
      FAST: [
        "Karar / tercih edilen yanıt",
        "Kanıt alıntısı / yanıt referansı",
        "Risk ve önerilen düzeltme",
      ],
      BALANCED: [
        "Karar / tercih edilen yanıt",
        "Sorun kategorisi",
        "Kanıt alıntısı / yanıt referansı",
        "Gerekçe",
        "Risk / kullanıcı etkisi",
        "Önerilen düzeltme",
      ],
      DIFFERENTIATING: [
        "Karar / tercih edilen yanıt",
        "Sorun kategorisi",
        "Kanıt alıntısı / yanıt referansı",
        "Gerekçe",
        "Risk / kullanıcı etkisi",
        "Önerilen düzeltme",
        "Belirsizlik / eksik bilgi",
      ],
    },
    rubricProfile: `ai-evaluation-response-quality-${slug(analysis.seniority)}-v1`,
    testedSkillDefaults: [
      "Yanıt değerlendirme",
      "Kanıta dayalı değerlendirme",
      "Failure mode classification",
      "Structured feedback",
    ],
    supportingSkillDefaults: [
      "Safety / bias review",
      "Tone analysis",
      "Belirsizlik yönetimi",
    ],
    measuredAreaDefaults: [
      "Yanıt değerlendirme",
      "Kanıta dayalı değerlendirme",
      "Yapılandırılmış feedback ve gerekçelendirme",
      "Safety / bias review",
    ],
    selectionTags: [
      "Yanıt değerlendirme",
      "Kanıta dayalı değerlendirme",
      "Structured feedback",
      "Safety / bias review",
    ],
  };
}

function gameDevelopmentFamily(analysis: SavedJobAnalysis): ScenarioFamily {
  return {
    key: "gameDevelopmentUnityPerformance",
    titleSeed: "Unity gameplay ve mobil performans problemi",
    scenarioType: `${analysis.seniority} Unity/C# gameplay debugging senaryosu`,
    problemContext:
      "Hybrid-casual mobil oyunda yeni bir feature sonrası gameplay davranışı, UI/audio/animation entegrasyonu ve CPU/GPU/memory performansı birlikte incelenmelidir.",
    reportedProblems: [
      "Gameplay sistemi belirli cihazlarda beklenen davranışı tutarlı üretmiyor.",
      "UI, audio veya animation entegrasyonu feature akışında yan etki yaratabiliyor.",
      "CPU/GPU/memory profiling kanıtları performans riskini işaret ediyor.",
      "Feature implementation’dan release’e kadar sahiplenme ve doğrulama sırası netleşmeli.",
    ],
    expectedSignals: [
      "Aday Unity ve C# kod davranışını gameplay sistemiyle birlikte okuyabiliyor.",
      "Aday CPU/GPU/memory profiling kanıtlarını performans hipotezine bağlayabiliyor.",
      "Aday UI, audio ve animation sistem sınırlarını gameplay etkisinden ayırabiliyor.",
      "Aday feature ownership, release riski ve doğrulama yaklaşımını açıklıyor.",
    ],
    weakSignals: [
      "Aday problemi yalnız genel kod hatası gibi ele alıyor.",
      "Unity/C# ve mobil performans kanıtlarını ayırmıyor.",
      "Profiling, cihaz farkı veya release doğrulaması önermiyor.",
    ],
    followUps: [
      "Unity içinde gameplay davranışını doğrularken ilk hangi kod ve runtime kanıtlarına bakarsın?",
      "CPU/GPU/memory profiling sonucunu feature davranışıyla nasıl ilişkilendirirsin?",
      "UI, audio veya animation entegrasyonu gameplay bug’ına neden oluyorsa bunu nasıl izole edersin?",
      "Feature release’e giderken hangi test veya gözlem riski azaltır?",
    ],
    rubricProfile: `game-development-unity-performance-${slug(analysis.seniority)}-v1`,
    testedSkillDefaults: ["Unity", "C#", "Gameplay debugging", "Performance profiling"],
    measuredAreaDefaults: [
      "Kod okuma ve debugging",
      "Framework kullanımı",
      "Kod kalitesi ve mimari ayrım",
      "Test ve kalite farkındalığı",
      "Teknik iletişim ve karar açıklama",
    ],
  };
}

function currentEvidenceTechnicalFamily(analysis: SavedJobAnalysis): ScenarioFamily {
  const primarySkills = unique([
    ...analysis.techStack,
    ...analysis.mustHaveSkills,
    ...(analysis.scenarioBrief?.testedSkills ?? []),
  ])
    .filter((item) => item.length <= 60)
    .slice(0, 4);
  const skillLabel = primarySkills.length
    ? primarySkills.slice(0, 3).join(" / ")
    : analysis.jobTitle || analysis.roleFamily || "role özel teknik bağlam";

  return {
    key: "currentEvidenceTechnicalProblem",
    titleSeed: `${skillLabel} teknik problem incelemesi`,
    scenarioType: `${analysis.seniority} role özel teknik problem senaryosu`,
    problemContext:
      analysis.realBusinessProblems ||
      analysis.firstMonthResponsibilities ||
      `${analysis.jobTitle || analysis.roleFamily} rolündeki explicit teknik beklentiler üzerinden current ilana özgü bir problem incelenmelidir.`,
    reportedProblems: unique([
      analysis.firstMonthResponsibilities || "",
      analysis.successDefinition || "",
      primarySkills.length
        ? `Ana teknik bağlam: ${primarySkills.join(", ")}.`
        : "",
      "Adaydan mevcut ilan bağlamındaki teknik problemi kanıtlarla ayrıştırması beklenir.",
    ].filter(Boolean)).slice(0, 4),
    expectedSignals: [
      "Aday problemi current role ve teknik bağlam üzerinden ayrıştırır.",
      "Aday kanıt sırası, doğrulama ve teknik karar gerekçesini açıklar.",
      "Aday çözümü uygulanabilir risk ve kalite etkisiyle birlikte değerlendirir.",
    ],
    weakSignals: [
      "Aday role özgü teknik bağlam yerine generic cevap verir.",
      "Aday kanıt veya doğrulama adımı önermeden çözüm söyler.",
      "Aday teknik risk ve kalite etkisini ayırmaz.",
    ],
    followUps: [
      "Bu problemde ilk hangi iki teknik kanıtı toplarsın?",
      "Rolün ana teknolojileri bu kararı nasıl etkiler?",
      "Çözümü doğrulamak için hangi test veya gözlem yeterli olur?",
    ],
    rubricProfile: `current-evidence-technical-${slug(analysis.seniority)}-v1`,
    testedSkillDefaults: primarySkills.length
      ? primarySkills
      : ["Problem analizi", "Debugging", "Doğrulama"],
    measuredAreaDefaults: [
      "Kod okuma ve debugging",
      "Problem çözme ve algoritmik düşünme",
      "Test ve kalite farkındalığı",
      "Teknik iletişim ve karar açıklama",
    ],
  };
}

function hasScenarioToken(text: string, tokens: string[]) {
  return tokens.some((token) => hasScenarioTextMatch(text, token));
}

function dataAnalyticsMetricFamily(analysis: SavedJobAnalysis): ScenarioFamily {
  return {
    key: "dataAnalyticsMetricValidation",
    titleSeed: "Dashboard metriği ve event tracking tutarsızlığı",
    scenarioType: `${analysis.seniority} data product analytics senaryosu`,
    problemContext:
      "Ürün dashboard’unda aktif kullanıcı metriği ile event kayıtları ve segment filtreleri arasında tutarsızlık görünüyor.",
    reportedProblems: [
      "Dashboard aktif kullanıcı metriği beklenen değerden farklı görünüyor.",
      "Event tracking kayıtları ile dashboard filtresi aynı kullanıcı sayısını üretmiyor.",
      "Tarih aralığı, segment filtresi ve event naming farklı sonuçlara yol açıyor.",
      "Funnel adımlarında beklenmeyen düşüş veri kalitesi veya event parametreleriyle ilişkili olabilir.",
    ],
    expectedSignals: [
      "Aday metrik tanımı, event kaynağı, segment filtresi ve tarih aralığını birlikte kontrol eder.",
      "Aday SQL veya benzeri veri sorgusuyla dashboard metriğini kanıta dayalı doğrulamayı önerir.",
      "Aday event naming, duplicate counting veya eksik event parametresi riskini fark eder.",
      "Aday funnel/retention etkisini ürün kararı bağlamında sade biçimde açıklar.",
    ],
    weakSignals: [
      "Sadece dashboard yenileme veya tek SQL sorgusuyla kalır.",
      "Metrik tanımı, segment filtresi ve event kaynağı ilişkisini kurmaz.",
      "Duplicate user counting, tarih aralığı veya event parametresi riskini görmez.",
      "Veri kalitesi kontrolünü ürün etkisinden ayırır.",
    ],
    followUps: [
      "Dashboard metriği ile event kayıtları farklıysa ilk hangi metrik tanımını kontrol edersin?",
      "Aktif kullanıcı sayısını SQL ile doğrularken hangi tarih aralığı ve segment filtresini sabitlersin?",
      "Funnel düşüşü gerçek kullanıcı davranışı mı, event tracking hatası mı nasıl ayırırsın?",
      "Duplicate user counting ihtimalini hangi event parametresi veya kullanıcı anahtarıyla kontrol edersin?",
    ],
    answerFieldsByVariant: {
      FAST: ["Metrik tanımı", "İlk veri kontrolü", "Kısa doğrulama önerisi"],
      BALANCED: [
        "Metrik tanımı",
        "Event / SQL doğrulama yaklaşımı",
        "Segment ve tarih aralığı kontrolü",
        "Önerilen veri kalite kontrolü",
      ],
      DIFFERENTIATING: [
        "Metrik tanımı",
        "Event / SQL doğrulama yaklaşımı",
        "Funnel / segment etkisi",
        "Veri kalite kontrolü",
        "Ürün karar etkisi",
      ],
    },
    rubricProfile: `data-analytics-metric-validation-${slug(analysis.seniority)}-v1`,
    testedSkillDefaults: [
      "SQL",
      "Event tracking",
      "Data validation",
      "Metric definition",
    ],
    supportingSkillDefaults: [
      "Funnel analysis",
      "Retention analysis",
      "Looker/Metabase",
      "Product analytics tools",
    ],
    measuredAreaDefaults: [
      "Veri tabanı / veri modelleme",
      "Test ve kalite farkındalığı",
      "Problem çözme ve algoritmik düşünme",
      "Teknik iletişim ve karar açıklama",
      "API ve veri akışı",
    ],
  };
}

function databaseOperationsIncidentFamily(analysis: SavedJobAnalysis): ScenarioFamily {
  return {
    key: "databaseOperationsIncidentReview",
    titleSeed: "PostgreSQL operasyonel incident incelemesi",
    scenarioType: "Operasyonel incident incelemesi",
    problemContext:
      "PostgreSQL operasyon ortamında monitoring alarmı, backup/recovery doğrulaması veya HA/Patroni davranışı teknik kanıtlarla incelenmeli.",
    reportedProblems: [
      "Grafana/Prometheus alarmı disk, WAL veya availability riskine işaret ediyor.",
      "Backup doğrulama veya recovery testi beklenen sonucu vermeyebilir.",
      "Patroni/replication/HA davranışı kısa süreli erişim veya lag riski yaratıyor olabilir.",
      "Adaydan production müdahalesi değil; ilk inceleme, kanıt sırası ve doğru eskalasyon beklenir.",
    ],
    expectedSignals: [
      "Aday log, metric, alarm, backup çıktısı ve database state kanıtlarını doğru sıraya koyar.",
      "Aday semptom ile kök nedeni ayırır; disk/WAL, replication lag, backup ve bağlantı katmanı risklerini ayrıştırır.",
      "Aday junior seviyeye uygun şekilde ilk inceleme, risk iletişimi ve doğru eskalasyon davranışı gösterir.",
      "Aday kalıcı müdahale iddiasına atlamadan doğrulama ve güvenli aksiyon sınırını açıklar.",
    ],
    weakSignals: [
      "Aday yalnızca servisi yeniden başlatmayı veya alarmı kapatmayı önerir.",
      "Log/metric/backup/replication kanıt sırası kurmaz.",
      "Production riski ve eskalasyon sınırını açıklamaz.",
      "Junior rolde beklenen temel inceleme ile senior operasyon müdahalesini karıştırır.",
    ],
    followUps: [
      "Monitoring alarmı geldiğinde önce hangi metric/log kanıtını kontrol edersin?",
      "Backup doğrulama başarısız görünüyorsa hangi çıktıları karşılaştırırsın?",
      "Replication lag veya Patroni davranışında hangi noktada senior DBA/SRE ekibine eskale edersin?",
      "Aynı incident tekrar etmesin diye hangi runbook veya doğrulama adımını önerirsin?",
    ],
    answerFieldsByVariant: {
      FAST: [
        "Alarm / problem özeti",
        "İlk kanıt kontrolleri",
        "Risk ve eskalasyon kararı",
      ],
      BALANCED: [
        "Problem analizi",
        "Kanıt sırası / doğrulama yaklaşımı",
        "Risk ayrımı ve ilk aksiyon",
        "Eskalasyon / runbook notu",
      ],
      DIFFERENTIATING: [
        "Problem analizi",
        "Log / metric / HA kanıt sırası",
        "Kök neden hipotezleri",
        "Güvenli aksiyon ve eskalasyon sınırı",
        "Tekrarı önleme / runbook önerisi",
      ],
    },
    rubricProfile: `database-operations-incident-${slug(analysis.seniority)}-v1`,
    testedSkillDefaults: [
      "PostgreSQL operations",
      "Monitoring/observability",
      "Backup/recovery",
      "Replication / HA",
    ],
    supportingSkillDefaults: [
      "Patroni",
      "PgBouncer",
      "HAProxy",
      "Prometheus/Grafana",
      "Linux",
    ],
    measuredAreaDefaults: databaseOperationsAreas(),
    selectionTags: [
      "database-operations",
      "dba",
      "postgresql",
      "incident",
      "monitoring",
      "backup-recovery",
      "ha",
    ],
    templateNotes:
      "DBA/DevOps adaylarında kod debugging yerine log/metric/kanıt sırası, operasyon riski ve doğru eskalasyon ölçülür.",
  };
}

function platformOperationalIncidentFamily(analysis: SavedJobAnalysis): ScenarioFamily {
  return {
    key: "platformOperationalIncidentReview",
    titleSeed: "Servis availability alarmı ve operasyonel incident incelemesi",
    scenarioType: "Operasyonel incident incelemesi",
    problemContext:
      "Production benzeri ortamda monitoring alarmı, deployment etkisi veya servis availability problemi ilk inceleme ve eskalasyon gerektiriyor.",
    reportedProblems: [
      "Monitoring alarmı servis availability veya latency riskine işaret ediyor.",
      "Son deployment/konfigürasyon değişikliği incident ile ilişkili olabilir.",
      "Runbook, metric ve log kanıtları doğru sırada okunmalı.",
    ],
    expectedSignals: [
      "Aday alert, log, metric ve deployment değişikliklerini sıraya koyar.",
      "Aday hızlı rollback/eskalasyon ile kök neden incelemesini ayırır.",
      "Aday runbook ve iletişim sorumluluğunu açıklar.",
    ],
    weakSignals: [
      "Aday yalnızca servisi restart etmeyi önerir.",
      "Metric/log/runbook kanıt sırası kurmaz.",
      "Incident iletişimi ve eskalasyon kararını açıklamaz.",
    ],
    followUps: [
      "Alert geldiğinde ilk hangi dashboard veya logu açarsın?",
      "Rollback kararı için hangi kanıt yeterli olur?",
      "Runbook eksikse incident sonrası neyi dokümante ederdin?",
    ],
    rubricProfile: `platform-operational-incident-${slug(analysis.seniority)}-v1`,
    testedSkillDefaults: ["Incident triage", "Monitoring", "Deployment", "Runbook"],
    supportingSkillDefaults: ["Linux", "Cloud", "CI/CD", "Observability"],
    measuredAreaDefaults: platformOperationsAreas(),
    selectionTags: ["platform", "devops", "incident", "monitoring", "runbook"],
  };
}

function technicalSupportTriageFamily(analysis: SavedJobAnalysis): ScenarioFamily {
  return {
    key: "technicalSupportCustomerTriage",
    titleSeed: "Müşteri teknik problemi ve kanıt toplama triage",
    scenarioType: "Müşteri / destek vakası incelemesi",
    problemContext:
      "Müşteri tarafında görülen teknik problem için log/API/configuration kanıtları toplanıp doğru eskalasyon kararı verilmelidir.",
    reportedProblems: [
      "Müşteri belirli bir işlemde hata aldığını bildiriyor.",
      "Konfigürasyon, API response ve log kayıtları birlikte kontrol edilmeli.",
      "Firma içi teknik ekibe aktarılacak kanıt net olmalı.",
    ],
    expectedSignals: [
      "Aday müşteri etkisini ve teknik kanıt ihtiyacını birlikte açıklar.",
      "Aday log/API/configuration kanıtlarını sıraya koyar.",
      "Aday doğru eskalasyon ve sade iletişim davranışı gösterir.",
    ],
    weakSignals: [
      "Aday sadece müşteriye tekrar denemesini söyler.",
      "Kanıt toplamadan geliştirme ekibine aktarır.",
      "Teknik iletişim ve eskalasyon kriteri belirsizdir.",
    ],
    followUps: [
      "Müşteriden ilk hangi bilgileri istersin?",
      "API/log kanıtını hangi sırayla kontrol edersin?",
      "Hangi durumda ürüne/geliştirme ekibine eskale edersin?",
    ],
    rubricProfile: `technical-support-triage-${slug(analysis.seniority)}-v1`,
    testedSkillDefaults: ["Technical support", "API evidence", "Log analysis", "Communication"],
    supportingSkillDefaults: ["Configuration", "Customer communication", "Escalation"],
    measuredAreaDefaults: [
      "Teknik iletişim ve karar açıklama",
      "API ve veri akışı",
      "Problem çözme ve algoritmik düşünme",
      "Test ve kalite farkındalığı",
    ],
    selectionTags: ["support", "customer", "triage", "evidence", "escalation"],
  };
}

function genericFrontendFamily(
  analysis: SavedJobAnalysis,
  titleSeed: string,
  scenarioType: string,
  problemContext: string
): ScenarioFamily {
  return {
    key: "frontendAsyncStateDebugging",
    titleSeed,
    scenarioType,
    problemContext,
    reportedProblems: [
      "Filtre veya arama değiştiğinde liste bazen eski veriyi göstermeye devam ediyor.",
      "Loading ve error state kullanıcıya tutarlı yansımıyor.",
      "API response sırası değiştiğinde ekrandaki state beklenmedik şekilde güncelleniyor.",
    ],
    expectedSignals: [
      "Aday request/response ve state ilişkisini kurabiliyor.",
      "Aday stale data ve loading/error davranışlarını açıklayabiliyor.",
      "Aday teknik kararını sade şekilde gerekçelendirebiliyor.",
    ],
    weakSignals: [
      "Sadece yeniden fetch ederim diyerek state/request akışını açıklamıyor.",
      "Stale response ihtimalini görmüyor.",
      "Kalıcı çözüm yerine geçici UI fix öneriyor.",
    ],
    followUps: [
      "Filtre değiştiğinde eski response ekrana basılmasın diye ne yapardın?",
      "Loading/error state’i hangi sırayla güncellersin?",
      "Bu problemi gerçek üründe nasıl reproduce ederdin?",
    ],
    rubricProfile: `frontend-saas-async-state-${slug(analysis.seniority)}-v1`,
    testedSkillDefaults: ["React", "TypeScript", "REST API", "State"],
    measuredAreaDefaults: frontendAreas(),
  };
}

function scenarioFamilyFromTemplate(
  template: ScenarioEngineV2Template
): ScenarioFamily {
  const metadata = metadataForTemplate(template);
  return {
    key: template.contentKey ?? template.templateId,
    titleSeed: template.title,
    scenarioType: template.scenarioType,
    problemContext: template.problemContext,
    reportedProblems: template.reportedProblems,
    expectedSignals: template.strongAnswerSignals,
    weakSignals: template.weakAnswerSignals,
    followUps: template.followUpQuestions,
    rubricProfile: template.rubricProfile,
    testedSkillDefaults: template.testedSkills,
    supportingSkillDefaults: template.supportingSkills,
    measuredAreaDefaults: template.measuredSkillAreas,
    templateId: metadata.templateId,
    templateVersion: metadata.templateVersion,
    evaluationConfigVersion: metadata.evaluationConfigVersion,
    selectionTags: metadata.selectionTags,
    templateNotes: metadata.internalDescription,
  };
}

function companyExplanationFor(
  analysis: SavedJobAnalysis,
  family: ScenarioFamily,
  variantLabel: string,
  focus: string
) {
  return `${variantLabel} öneri, ${analysis.companyName} bağlamında ${family.scenarioType.toLowerCase()} ile ${focus}`;
}

function variantContentFor(
  family: ScenarioFamily,
  variant: ScenarioVariant
): VariantScenarioContent {
  if (family.key === "backendDataConsistencyServiceDebugging") {
    return telecomBackendVariantContent(variant);
  }
  if (family.key === "gameOpsDashboardDebugging") {
    return gamingFrontendVariantContent(variant);
  }
  if (family.key === "frontendAsyncStateDebugging") {
    return frontendAsyncVariantContent(variant, family);
  }
  if (family.key === "fullstackPermissionDataMismatch") {
    return fullstackPermissionVariantContent(variant);
  }
  if (family.key === "backendApiDataModelDebugging") {
    return genericBackendVariantContent(variant);
  }
  if (family.key === "databaseOperationsIncidentReview") {
    return databaseOperationsVariantContent(variant);
  }
  if (family.key === "platformOperationalIncidentReview") {
    return platformOperationalVariantContent(variant);
  }
  if (family.key === "technicalSupportCustomerTriage") {
    return technicalSupportVariantContent(variant);
  }
  if (family.key === "dataAnalyticsMetricValidation") {
    return dataAnalyticsVariantContent(variant);
  }
  return fallbackVariantContent(family, variant);
}

function databaseOperationsVariantContent(
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Monitoring alarmı: transaction lock alarmı sonrası ilk kontrol",
      problemContext:
        "Grafana’da PostgreSQL transaction lock alarmı görülüyor; adaydan junior seviyeye uygun blocking query kanıtı, SQL evidence ve eskalasyon sırası beklenir.",
      reportedProblems: [
        "Transaction lock alarmı bazı işlemlerin beklemede kaldığına işaret ediyor.",
        "Monitoring metriği, database logları ve blocking query kanıtları karşılaştırılmalı.",
        "Aday production müdahalesi değil; ilk kanıt toplama ve doğru eskalasyon planı açıklamalı.",
      ],
      taskFocus:
        "Öncelik, adayın lock alarmını hangi metric/log/SQL kanıtlarıyla doğrulayacağını, blocking query riskini nasıl sınıflandıracağını ve ne zaman eskale edeceğini anlatmasıdır.",
      expectedSignals: [
        "Aday transaction lock metriği, database logları ve blocking query kanıtlarını karşılaştırır.",
        "Aday alarmı kapatmak veya restart etmek yerine kanıt ve risk sırası kurar.",
        "Aday junior seviyeye uygun eskalasyon eşiğini açıklar.",
      ],
      weakSignals: [
        "Aday sadece servisi yeniden başlatmayı önerir.",
        "Transaction lock, log, metric ve SQL evidence kanıtlarını karşılaştırmaz.",
        "Risk ve eskalasyon kararı belirsizdir.",
      ],
      followUps: [
        "Transaction lock alarmında Grafana metriği dışında hangi SQL veya log kanıtını kontrol edersin?",
        "Blocking query şüphesi varsa hangi kanıtı senior DBA’ya taşırsın?",
        "Bu alarm operasyon etkisine dönmeden nasıl takip edilir?",
      ],
      companyExplanationFocus:
        "adayın DBA operasyonunda transaction lock alarmını kanıtla doğrulama ve doğru eskalasyon davranışını ölçer.",
    };
  }

  if (variant === "BALANCED") {
    return {
      title: "Backup doğrulama sonrası recovery testi problemi",
      problemContext:
        "Gece alınan PostgreSQL backup’ı sonrası recovery doğrulama adımında beklenen kontrol çıktısı net değil; backup/recovery kanıtları birlikte incelenmeli.",
      reportedProblems: [
        "Backup job başarılı görünüyor ancak restore doğrulama çıktısı eksik veya belirsiz.",
        "Backup dosyası, log çıktısı ve restore test sonucu aynı başarı sinyalini vermiyor.",
        "Adaydan backup’ı üretimde çalıştırması değil; doğrulama ve eskalasyon sırasını açıklaması beklenir.",
      ],
      taskFocus:
        "Adaydan backup job çıktısı, restore validation, log kayıtları ve SQL doğrulama adımlarını hangi sırayla okuyacağını açıklaması beklenir.",
      expectedSignals: [
        "Aday backup success logu ile restore doğrulama sonucunu ayırır.",
        "Aday SQL/row count/checksum gibi temel doğrulama kanıtlarını düşünür.",
        "Aday backup/recovery riskini operasyon etkisi ve eskalasyonla ilişkilendirir.",
      ],
      weakSignals: [
        "Aday backup job başarılıysa sorun yok varsayar.",
        "Restore validation ve veri doğrulama adımı kurmaz.",
        "Risk iletişimi ve eskalasyon sınırı yoktur.",
      ],
      followUps: [
        "Backup job başarılı ama restore doğrulama belirsizse önce hangi çıktıyı kontrol edersin?",
        "Restore testinde hangi SQL veya log kanıtı güven verir?",
        "Bu durumu senior DBA’ya hangi özetle eskale edersin?",
      ],
      companyExplanationFocus:
        "adayın backup/recovery doğrulamasında kanıt sırası, risk ayrımı ve operasyon iletişimini ölçer.",
    };
  }

  return {
    title: "HA cluster’da anlık erişim sorunu ve kök neden incelemesi",
    problemContext:
      "Patroni tabanlı PostgreSQL HA cluster’da kısa süreli erişim sorunu yaşanıyor; replication, failover ve bağlantı katmanı kanıtları ayrıştırılmalı.",
    reportedProblems: [
      "Bazı bağlantılar kısa süreli hata alırken cluster daha sonra normale dönüyor.",
      "Patroni/replication durumu, PgBouncer/HAProxy davranışı ve database logları birlikte okunmalı.",
      "Adaydan production failover yönetmesi değil; kök neden hipotezi, kanıt sırası ve eskalasyon kararı beklenir.",
    ],
    taskFocus:
      "Adaydan Patroni/HA, replication lag, bağlantı katmanı ve log/metric kanıtlarını sıralayarak ilk inceleme yaklaşımını açıklaması beklenir.",
    expectedSignals: [
      "Aday Patroni, replication lag, PgBouncer/HAProxy ve log kanıtlarını ayırır.",
      "Aday semptom/kök neden ayrımı ve güvenli eskalasyon sınırını açıklar.",
      "Aday tekrar eden incident için runbook veya monitoring iyileştirmesi önerir.",
    ],
    weakSignals: [
      "Aday tüm problemi tek bağlantı hatası gibi görür.",
      "Patroni/replication ve bağlantı katmanı ayrımını kurmaz.",
      "Failover/production müdahalesi sınırını belirsiz bırakır.",
    ],
    followUps: [
      "Patroni cluster’da kısa kesinti olursa ilk hangi status/metric/log kanıtını kontrol edersin?",
      "Replication lag ile bağlantı pool problemi nasıl ayrılır?",
      "Junior seviyede hangi noktada eskalasyon yapman gerekir?",
    ],
    companyExplanationFocus:
      "adayın HA/Patroni bağlamında kök neden hipotezi, kanıt sırası ve doğru eskalasyon davranışını ölçer.",
  };
}

function platformOperationalVariantContent(
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Servis alarmı sonrası hızlı triage",
      problemContext:
        "Monitoring sistemi servis latency veya availability alarmı üretmiştir; ilk kontrol ve eskalasyon sırası netleştirilmelidir.",
      reportedProblems: [
        "Alarm kısa süreli availability düşüşüne işaret ediyor.",
        "Son deploy veya config değişikliği incident ile ilişkili olabilir.",
        "Runbook ve dashboard kanıtları hızlı okunmalı.",
      ],
      taskFocus:
        "Adaydan alert, dashboard ve log kanıtlarını hızlıca sıralaması beklenir.",
      expectedSignals: [
        "Aday alert, metric, log ve deploy zamanını birlikte kontrol eder.",
        "Aday rollback/eskalasyon kararını kanıta bağlar.",
      ],
      weakSignals: ["Aday yalnızca restart önerir.", "Runbook veya metric kanıtı kullanmaz."],
      followUps: [
        "Alert geldiğinde ilk hangi dashboard’u açarsın?",
        "Rollback için hangi kanıt gerekir?",
      ],
      companyExplanationFocus:
        "adayın platform operasyonunda hızlı incident triage ve eskalasyon davranışını ölçer.",
    };
  }

  if (variant === "BALANCED") {
    return {
      title: "Deployment sonrası servis availability incelemesi",
      problemContext:
        "Son deployment sonrası hata oranı yükselmiştir; deployment, log, metric ve rollback sinyalleri birlikte incelenmelidir.",
      reportedProblems: [
        "Hata oranı deployment sonrası artıyor.",
        "Log kayıtları belirli endpoint veya instance grubunda yoğunlaşıyor olabilir.",
        "Rollback mi hotfix mi kararı kanıta dayalı verilmelidir.",
      ],
      taskFocus:
        "Adaydan metric/log/deploy timeline üzerinden incident inceleme ve karar yaklaşımını anlatması beklenir.",
      expectedSignals: [
        "Aday deploy timeline ile hata metriğini ilişkilendirir.",
        "Aday rollback, hotfix ve eskalasyon kararını ayırır.",
        "Aday runbook/monitoring iyileştirmesi önerir.",
      ],
      weakSignals: [
        "Aday deployment etkisini timeline ile doğrulamaz.",
        "Rollback kararı için kanıt sunmaz.",
      ],
      followUps: [
        "Deploy sonrası hata artışını hangi metric/log ile doğrularsın?",
        "Rollback kararı için hangi eşiği kullanırsın?",
      ],
      companyExplanationFocus:
        "adayın deployment kaynaklı incident inceleme, rollback ve operasyon iletişimini ölçer.",
    };
  }

  return {
    title: "Servis kesintisi için runbook ve kök neden incelemesi",
    problemContext:
      "Tekrarlayan servis kesintisi için alert, log, kapasite ve runbook kanıtları birlikte değerlendirilmelidir.",
    reportedProblems: [
      "Kesinti benzer saatlerde tekrar ediyor.",
      "Capacity veya downstream dependency etkisi olabilir.",
      "Incident sonrası kalıcı runbook/monitoring iyileştirmesi gerekir.",
    ],
    taskFocus:
      "Adaydan kök neden hipotezleri, kanıt sırası, eskalasyon ve runbook önerisi beklenir.",
    expectedSignals: [
      "Aday dependency, capacity ve alert correlation ilişkisini kurar.",
      "Aday kalıcı gözlemlenebilirlik ve runbook iyileştirmesi önerir.",
    ],
    weakSignals: ["Aday tek servis restart önerisinde kalır.", "Tekrarı önleme planı yoktur."],
    followUps: [
      "Tekrarlayan incident için hangi korelasyonları ararsın?",
      "Runbook’a hangi adımı eklersin?",
    ],
    companyExplanationFocus:
      "adayın tekrar eden operasyonel incident için kök neden ve süreç iyileştirme yaklaşımını ölçer.",
  };
}

function technicalSupportVariantContent(
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Müşteri hatası için ilk kanıt toplama",
      problemContext:
        "Müşteri belirli bir işlemde hata aldığını bildiriyor; hızlı kanıt toplama ve doğru yönlendirme gerekiyor.",
      reportedProblems: [
        "Müşteri hatayı tekrar yaşadığını söylüyor.",
        "Request zamanı, kullanıcı hesabı ve ekran mesajı netleştirilmeli.",
      ],
      taskFocus:
        "Adaydan müşteriyle ilk iletişimde hangi bilgileri isteyeceğini ve hangi log/API kanıtını kontrol edeceğini açıklaması beklenir.",
      expectedSignals: [
        "Aday müşteri etkisini ve teknik kanıt ihtiyacını birlikte yönetir.",
        "Aday log/API/configuration kontrolünü sıraya koyar.",
      ],
      weakSignals: ["Aday sadece tekrar deneyin der.", "Kanıt toplamadan eskale eder."],
      followUps: [
        "Müşteriden ilk hangi bilgileri istersin?",
        "Hangi kanıt olmadan eskalasyon yapmazsın?",
      ],
      companyExplanationFocus:
        "adayın teknik destek rolünde müşteri iletişimi ve kanıt toplama davranışını ölçer.",
    };
  }

  if (variant === "BALANCED") {
    return {
      title: "API/configuration kaynaklı müşteri problemi triage",
      problemContext:
        "Müşterinin yaşadığı hata API response, configuration veya yetki ayarıyla ilişkili olabilir.",
      reportedProblems: [
        "Müşteri aynı işlemi bazı hesaplarda yapabiliyor, bazılarında hata alıyor.",
        "API response ve configuration ayarı birlikte kontrol edilmeli.",
      ],
      taskFocus:
        "Adaydan müşteri etkisi, API/log/configuration kanıtları ve eskalasyon kararını birlikte açıklaması beklenir.",
      expectedSignals: [
        "Aday API response, log ve configuration ilişkisini kurar.",
        "Aday teknik ekibe aktarılacak net kanıt özeti üretir.",
      ],
      weakSignals: [
        "Aday configuration ve API kanıtını ayırmaz.",
        "Müşteri iletişimi belirsizdir.",
      ],
      followUps: [
        "Configuration hatası mı API hatası mı nasıl ayırırsın?",
        "Teknik ekibe hangi özetle eskale edersin?",
      ],
      companyExplanationFocus:
        "adayın müşteri destek triage, teknik kanıt ve eskalasyon netliğini ölçer.",
    };
  }

  return {
    title: "Tekrarlayan müşteri problemi için kök neden ve eskalasyon",
    problemContext:
      "Aynı müşteri problemi birden fazla hesapta tekrar etmektedir; teknik kanıt, iletişim ve kalıcı çözüm takibi gerekir.",
    reportedProblems: [
      "Hata farklı müşterilerde benzer şekilde görülüyor.",
      "Log/API/configuration kanıtları ürün veya entegrasyon problemine işaret edebilir.",
    ],
    taskFocus:
      "Adaydan kök neden hipotezi, eskalasyon kriteri ve müşteri iletişim planı beklenir.",
    expectedSignals: [
      "Aday pattern bulur, kanıtları karşılaştırır ve doğru ekip/öncelik kararını verir.",
      "Aday müşteri iletişimini teknik belirsizlikle uyumlu yürütür.",
    ],
    weakSignals: ["Aday tekrar eden pattern’i görmez.", "Eskalasyon kriteri belirsizdir."],
    followUps: [
      "Aynı problem birden fazla müşteride görülürse önceliği nasıl değiştirirsin?",
      "Müşteriye belirsizliği nasıl anlatırsın?",
    ],
    companyExplanationFocus:
      "adayın tekrar eden müşteri destek vakasında pattern, kök neden ve iletişim kalitesini ölçer.",
  };
}

function dataAnalyticsVariantContent(
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Dashboard metriği ilk doğrulama kontrolü",
      problemContext:
        "Ürün dashboard’unda aktif kullanıcı metriği beklenenden düşük görünüyor; event kayıtlarıyla hızlı bir ilk doğrulama yapılmalı.",
      reportedProblems: [
        "Dashboard metriği ile raw event sayısı farklı görünüyor.",
        "Tarih aralığı ve segment filtresi metrik sonucunu etkiliyor olabilir.",
        "Event naming veya duplicate user counting ihtimali ilk kontrolde ayrıştırılmalı.",
      ],
      taskFocus:
        "Öncelik, adayın metrik tanımı, event kaynağı ve basit SQL kontrolünü hangi sırayla yapacağını anlatmasıdır.",
      expectedSignals: [
        "Aday metrik tanımı ile event kaynağını karşılaştırır.",
        "Aday tarih aralığı ve segment filtresini sabitleyerek SQL doğrulaması önerir.",
        "Aday duplicate user counting veya eksik event ihtimalini fark eder.",
      ],
      weakSignals: [
        "Sadece dashboard yenilemeyi önerir.",
        "Metrik tanımı ve event kaynağı ilişkisini kurmaz.",
        "Segment veya tarih aralığı etkisini kontrol etmez.",
      ],
      followUps: [
        "Dashboard metriği ile event kayıtları farklıysa ilk hangi metrik tanımını kontrol edersin?",
        "Basit SQL kontrolünde hangi tarih aralığı ve kullanıcı anahtarını sabitlersin?",
        "Duplicate user counting ihtimalini hangi event alanıyla ayırırsın?",
      ],
      companyExplanationFocus:
        "adayın data/product analytics rolünde metrik tanımı, event kaynağı ve ilk SQL doğrulamasını kurup kuramadığını ölçer.",
    };
  }

  if (variant === "BALANCED") {
    return {
      title: "Aktif kullanıcı metriği ve event tracking tutarsızlığı analizi",
      problemContext:
        "Aktif kullanıcı metriği dashboard’da düşerken raw event kayıtları aynı düşüşü göstermiyor; segment, tarih aralığı ve event naming birlikte incelenmeli.",
      reportedProblems: [
        "Dashboard aktif kullanıcı metriği son release sonrası beklenenden düşük görünüyor.",
        "Raw event kayıtları aynı tarih aralığında farklı bir kullanıcı sayısı veriyor.",
        "Segment filtresi, event naming veya eksik event parametresi sonucu değiştirmiş olabilir.",
        "Metrik farkı ürün ekibinin retention yorumunu etkiliyor.",
      ],
      taskFocus:
        "Adaydan metrik tanımını, event tracking kaynağını, SQL doğrulamasını ve segment/tarih aralığı kontrollerini kanıta dayalı şekilde açıklaması beklenir.",
      expectedSignals: [
        "Aday metric definition, event source, segment filter ve date range ilişkisini kurar.",
        "Aday SQL doğrulamasıyla dashboard sonucunu tekrar üretmeyi önerir.",
        "Aday event naming veya eksik parameter riskini veri kalitesi problemi olarak ele alır.",
        "Aday ürün karar etkisini teknik veri kontrolünden ayırmadan açıklar.",
      ],
      weakSignals: [
        "Metrik tanımını sormadan SQL sonucunu doğru kabul eder.",
        "Segment ve tarih aralığı etkisini hesaba katmaz.",
        "Event tracking kalitesi veya naming değişikliğini sorgulamaz.",
        "Ürün karar etkisini veri doğrulamasından ayrı düşünmez.",
      ],
      followUps: [
        "Aktif kullanıcı metriğini SQL ile yeniden üretirken hangi event ve kullanıcı anahtarını kullanırsın?",
        "Segment filtresi dashboard’da farklı, SQL’de farklı uygulanıyorsa bunu nasıl yakalarsın?",
        "Event naming değişikliği metriği bozduysa kalıcı kontrolü nasıl kurarsın?",
      ],
      companyExplanationFocus:
        "adayın junior data/product analytics rolünde metrik tanımı, SQL doğrulama, event tracking ve ürün etkisi ilişkisini kurmasını ölçer.",
    };
  }

  return {
    title: "Funnel düşüşü, segment çakışması ve veri kalite kontrolü",
    problemContext:
      "Funnel’ın ödeme öncesi adımında beklenmeyen düşüş görünüyor; segment çakışması, duplicate user counting ve event parametreleri birlikte incelenmeli.",
    reportedProblems: [
      "Funnel step conversion son iki günde beklenenden sert düşüyor.",
      "Bazı kullanıcılar birden fazla segmentte sayılmış olabilir.",
      "Event parameter eksikliği veya naming değişikliği funnel adımlarını bozmuş olabilir.",
      "Retention/funnel yorumu ürün yol haritasını etkileyebilir.",
    ],
    taskFocus:
      "Adaydan funnel düşüşünü veri kalitesi, event parametreleri, segment çakışması ve ürün karar etkisiyle birlikte açıklaması beklenir.",
    expectedSignals: [
      "Aday funnel step drop ile event parameter kalitesi arasındaki ilişkiyi kurar.",
      "Aday duplicate user counting ve segment overlap riskini SQL veya veri kontrolüyle ayırır.",
      "Aday retention/funnel etkisini ürün kararı bağlamında sade şekilde açıklar.",
      "Aday kalıcı data quality check veya dashboard validation kontrolü önerir.",
    ],
    weakSignals: [
      "Funnel düşüşünü doğrudan kullanıcı davranışı sayar.",
      "Segment overlap veya duplicate counting riskini kontrol etmez.",
      "Event parameter kalitesi ve data validation ihtiyacını görmez.",
      "Ürün karar etkisini teknik veri kalitesiyle bağlamaz.",
    ],
    followUps: [
      "Funnel düşüşünün gerçek davranış mı event tracking hatası mı olduğunu nasıl ayırırsın?",
      "Segment çakışmasını hangi SQL kontrolü veya kullanıcı anahtarıyla yakalarsın?",
      "Bu metrik tekrar bozulmasın diye hangi data quality check’i kurarsın?",
    ],
    companyExplanationFocus:
      "adayın funnel/retention etkisini veri kalitesi, event parametresi ve ürün kararı bağlamında ayrıştırmasını ölçer.",
  };
}

function telecomBackendVariantContent(
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Paket değişikliği sonrası ilk veri tutarsızlığı kontrolü",
      problemContext:
        "Bir müşteri paket değişikliği yaptıktan sonra CRM hâlâ eski paketi, mobil uygulama ise yeni paketi gösteriyor.",
      reportedProblems: [
        "CRM ekranında müşterinin eski paketi görünüyor.",
        "Mobil uygulama yeni paketi aktif gösteriyor.",
        "Ödeme işlemi başarılı görünmesine rağmen hangi servisin güncel kaynak olduğu belirsiz.",
      ],
      taskFocus:
        "Öncelik, adayın hangi API response, abonelik state’i ve temel log kayıtlarını önce kontrol edeceğini anlamaktır.",
      expectedSignals: [
        "Aday ana tutarsızlığı abonelik durumu, API response ve servis state’i üzerinden okuyabiliyor.",
        "Aday hangi servisin ilk kontrol edileceğini gerekçelendirebiliyor.",
        "Aday kısa vadeli doğrulama ve pratik ilk çözüm önerebiliyor.",
      ],
      weakSignals: [
        "Aday yalnızca semptomu tekrar ediyor.",
        "CRM/mobil farkını API veya servis state’i ile ilişkilendirmiyor.",
        "Belirsiz bir cache temizleme veya yeniden dene önerisiyle kalıyor.",
      ],
      followUps: [
        "CRM ve mobil uygulama farklı veri gösteriyorsa önce hangi servisi kontrol ederdin?",
        "Bu problemi hangi request/response kaydıyla doğrulardın?",
        "Mevcut abonelik durumunu hangi veri kaynağından okumayı beklersin?",
      ],
      companyExplanationFocus:
        "adayın yüksek hacimli elemede ana veri tutarsızlığını fark edip ilk teknik kontrolleri doğru sıralayıp sıralamadığını ölçer.",
    };
  }

  if (variant === "BALANCED") {
    return {
      title: "Paket değişikliği sonrası servisler arası veri tutarsızlığı analizi",
      problemContext:
        "CRM eski paketi, mobil uygulama yeni paketi gösteriyor; ödeme sistemi işlemi başarılı kaydetmiş ve operasyon panelinde servis aktif/pasif bilgisi kararsız görünüyor.",
      reportedProblems: [
        "Ödeme sistemi başarılı işlem kaydı tutuyor.",
        "CRM paket bilgisini güncellememiş görünüyor.",
        "Mobil uygulama yeni paketi gösteriyor ancak servis aktif/pasif durumu bazı endpoint’lerde farklı.",
        "Loglarda paket değişikliği akışında gecikme veya eksik güncelleme ihtimali var.",
      ],
      taskFocus:
        "Adaydan log, API response, servis state’i ve veri modeli üzerinden kök neden olasılıklarını ayırması beklenir.",
      expectedSignals: [
        "Aday request/response, log ve veri modeli kanıtlarını birlikte kullanabiliyor.",
        "Aday ödeme, abonelik ve servis aktifliği arasındaki ilişkiyi kurabiliyor.",
        "Aday geçici düzeltme yerine sürdürülebilir veri tutarlılığı akışı önerebiliyor.",
        "Aday çözüm kararını açık ve operasyonel etkiyle birlikte anlatabiliyor.",
      ],
      weakSignals: [
        "Aday kanıt toplamadan doğrudan tek bir servisi suçluyor.",
        "Servis state’i ve veri modeli ilişkisini kurmuyor.",
        "Test, log veya doğrulama planından bahsetmiyor.",
      ],
      followUps: [
        "Bu problemi hangi log veya request/response kayıtlarıyla doğrulardın?",
        "Veri modelinde hangi alanlar bu tutarsızlığı önlemek için kritik olurdu?",
        "Ödeme başarılıyken abonelik state’i eski kalıyorsa hangi akışı incelerdin?",
        "Kalıcı çözümden sonra bu hatanın tekrar etmediğini nasıl test ederdin?",
      ],
      companyExplanationFocus:
        "adayın servisler arası veri tutarlılığı problemini kanıtla inceleyip sürdürülebilir backend çözümü önerebilmesini ölçer.",
    };
  }

  return {
    title: "Paket değişikliği event gecikmesi ve kalıcı veri tutarlılığı tasarımı",
    problemContext:
      "Ödeme başarılı tamamlanıyor, mobil uygulama yeni paketi gösteriyor, CRM eski pakette kalıyor; retry kuyruğu bazı kullanıcıları sonradan güncelliyor ancak bazı event’ler geç veya iki kez gelebiliyor.",
    reportedProblems: [
      "Paket değişikliği event’i bazı kullanıcılarda geç işleniyor.",
      "Retry kuyruğu kimi kayıtları düzeltiyor, kimi kayıtlar eski state’te kalıyor.",
      "Duplicate event ihtimali aynı paket değişikliğini iki kez işletebiliyor.",
      "CRM ve mobil uygulama geçici süre farklı veri gösteriyor.",
      "Audit/log stratejisi kök nedeni kanıtlamak için yetersiz kalabiliyor.",
    ],
    taskFocus:
      "Adaydan event ordering, retry, idempotency, eventual consistency, audit/log ve production riski üzerinden kalıcı tasarım kararı beklenir.",
    expectedSignals: [
      "Aday event gecikmesi ve duplicate event riskini sistemik tutarlılık problemi olarak ele alabiliyor.",
      "Aday idempotency, event id, state transition ve audit trail ilişkisini açıklayabiliyor.",
      "Aday geçici operasyon davranışı ile kalıcı veri tutarlılığı tasarımını ayırabiliyor.",
      "Aday retry ve eventual consistency trade-off’unu gerekçelendirebiliyor.",
      "Aday production izleme ve geriye dönük kanıtlama ihtiyacını düşünüyor.",
    ],
    weakSignals: [
      "Aday problemi basit bir endpoint veya cache hatası gibi ele alıyor.",
      "Duplicate/geç event, retry ve idempotency risklerini tartışmıyor.",
      "Veri modeli ve audit/log stratejisini çözümün parçası yapmıyor.",
      "Trade-off açıklamadan tek bir teknik araç öneriyor.",
    ],
    followUps: [
      "Paket değişikliği event’i geç veya iki kez gelirse sistemi nasıl dayanıklı tasarlardın?",
      "Idempotency için hangi alanları veya event id yapısını kullanırdın?",
      "CRM ve mobil uygulama farklı veri gösterdiğinde kullanıcıya geçici olarak ne gösterilmeli?",
      "Bu problemi log, audit trail ve veri modeli üzerinden nasıl kanıtlardın?",
      "Retry mekanizmasının veri tutarlılığını bozmadığını nasıl test ederdin?",
    ],
    companyExplanationFocus:
      "daha güçlü adayların event tabanlı tutarlılık, idempotency ve production güvenilirliği kararlarını nasıl gerekçelendirdiğini ayrıştırır.",
  };
}

function gamingFrontendVariantContent(
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Oyuncu metriği kartında filtre sonrası eski veri kontrolü",
      problemContext:
        "Region filtresi değiştiğinde operasyon dashboard’ındaki bir oyuncu metriği kartı eski veriyi göstermeye devam ediyor.",
      reportedProblems: [
        "Region filtresi değişiyor ama aktif oyuncu metriği kartı eski değerde kalıyor.",
        "API parametresinin yeni filtreyle gidip gitmediği belirsiz.",
        "Loading veya boş state kısa süreli olarak görünmüyor.",
      ],
      taskFocus:
        "Öncelik, adayın filter state, API params ve temel loading/error davranışını nasıl kontrol edeceğini görmektir.",
      expectedSignals: [
        "Aday filtre state’i ile API parametresi arasındaki ilişkiyi kurabiliyor.",
        "Aday ilk kontrol adımlarını Network/state/loading üzerinden sıralayabiliyor.",
        "Aday pratik bir ilk çözüm önerisi sunabiliyor.",
      ],
      weakSignals: [
        "Aday sadece kart güncellenmiyor diyerek semptomu tekrar ediyor.",
        "Filtre değişimi ile API request parametresini ilişkilendirmiyor.",
        "Belirsiz bir sayfa yenileme veya yeniden fetch önerisiyle kalıyor.",
      ],
      followUps: [
        "Region filtresi değişince hangi state ve API parametresini kontrol ederdin?",
        "Loading state’in görünmemesi kullanıcıya ne anlatır?",
        "İlk pratik çözümün ne olurdu?",
      ],
      companyExplanationFocus:
        "adayın yüksek hacimli elemede dashboard filtresi, API parametresi ve temel UI state ilişkisini hızlıca okuyup okuyamadığını ölçer.",
    };
  }

  if (variant === "BALANCED") {
    return {
      title: "Oyun operasyon panelinde async dashboard veri tutarsızlığı",
      problemContext:
        "Region filtresi değiştiğinde crash rate kartı güncelleniyor, matchmaking tablosu gecikiyor ve oyuncu segmenti listesi bazen eski veriyi göstermeye devam ediyor.",
      reportedProblems: [
        "Crash rate kartı yeni filtreye göre güncelleniyor.",
        "Matchmaking latency tablosu daha geç geliyor.",
        "Oyuncu segmenti listesi kimi zaman eski response ile yeniden boyanıyor.",
        "Loading/error state farklı dashboard bölümlerinde tutarlı değil.",
      ],
      taskFocus:
        "Adaydan API request’lerini, dashboard state modelini, stale response ihtimalini ve sürdürülebilir UI state çözümünü açıklaması beklenir.",
      expectedSignals: [
        "Aday async API response sırası ile dashboard state güncellemesi arasındaki ilişkiyi kurabiliyor.",
        "Aday stale response, loading/error ve component state davranışlarını ayırabiliyor.",
        "Aday kalıcı state/request yönetimi çözümü önerebiliyor.",
        "Aday operasyon ekibi için veri tazeliği ve görünürlük etkisini açıklayabiliyor.",
      ],
      weakSignals: [
        "Aday kanıt toplamadan tüm kartları yeniden fetch etmeyi öneriyor.",
        "Async response sırası veya stale data ihtimalini görmüyor.",
        "Loading/error davranışını çözümün parçası yapmıyor.",
      ],
      followUps: [
        "Crash rate kartı güncellenirken matchmaking tablosu gecikiyorsa problemi nasıl ayrıştırırsın?",
        "Oyuncu segmenti listesi eski response ile boyanıyorsa hangi state/request akışını incelerdin?",
        "Bu senaryoda loading/error state’i nasıl tasarlardın?",
        "Dashboard bölümlerinin veri tazeliğini kullanıcıya nasıl anlatırdın?",
      ],
      companyExplanationFocus:
        "adayın gerçek operasyon paneli bağlamında async veri akışı, state yönetimi ve sürdürülebilir frontend çözümünü birlikte değerlendirmesini ölçer.",
    };
  }

  return {
    title: "Canlı oyuncu metriklerinde stale response ve cache/state trade-off’u",
    problemContext:
      "Canlıya yakın oyuncu metrikleri paneli birden fazla API response alıyor; crash rate hemen güncelleniyor, matchmaking latency geç geliyor, segment tablosu cache’ten besleniyor ve hızlı filtre değişiminde eski response yeni dashboard state’ini ezebiliyor.",
    reportedProblems: [
      "Hızlı region/segment değişiminde eski response yeni filtre sonucunun üzerine yazabiliyor.",
      "Bazı metrikler canlı response, bazı tablolar cache verisi gösteriyor.",
      "Matchmaking latency geç geldiğinde operasyon ekibi verinin güncelliğini ayırt edemiyor.",
      "Loading göstermek ile eski veriyi korumak arasında ürün kararı gerekiyor.",
      "Error/empty state davranışı metrik bazında farklı tasarlanmalı.",
    ],
    taskFocus:
      "Adaydan request cancellation veya request id guard, React Query/cache stratejisi, stale data davranışı, metric freshness ve ürün trade-off’unu gerekçelendirmesi beklenir.",
    expectedSignals: [
      "Aday stale response ve cache kaynaklı sistemik riski tespit edebiliyor.",
      "Aday React Query, AbortController veya request id guard seçeneklerini kıyaslayabiliyor.",
      "Aday eski veriyi koruma ile loading gösterme trade-off’unu ürün/operasyon etkisiyle tartışıyor.",
      "Aday metric freshness, error state ve production izleme ihtiyacını düşünüyor.",
      "Aday seçtiği state/request stratejisini nedenleriyle açıklayabiliyor.",
    ],
    weakSignals: [
      "Aday problemi basit bir UI render hatası olarak görüyor.",
      "Cache, stale response veya request yarışını tartışmıyor.",
      "Loading/error ve metric freshness kararlarını ürün bağlamından koparıyor.",
      "Alternatif yaklaşımları kıyaslamadan tek araç adı veriyor.",
    ],
    followUps: [
      "Canlı veride eski response yeni filtre sonucunu ezmesin diye hangi yaklaşımı seçerdin?",
      "React Query, AbortController veya request id guard arasında nasıl karar verirdin?",
      "Dashboard’da eski veriyi korumak mı, loading göstermek mi daha doğru olur? Neden?",
      "Crash rate güncellenirken matchmaking verisi gecikirse operasyon ekibine nasıl sinyal verirdin?",
      "Cache’ten gelen segment tablosunun güncelliğini kullanıcıya nasıl gösterirdin?",
    ],
    companyExplanationFocus:
      "daha güçlü adayların canlı veri, cache/state, stale response ve ürün trade-off’larını nasıl gerekçelendirdiğini ayrıştırır.",
  };
}

function frontendAsyncVariantContent(
  variant: ScenarioVariant,
  family: ScenarioFamily
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Filtre değişiminde eski veri ilk kontrolü",
      problemContext:
        "Bir liste veya dashboard ekranında filtre değiştiği halde bir bölüm eski API verisini göstermeye devam ediyor.",
      reportedProblems: [
        "Filtre değeri değişiyor ama liste veya kart eski sonuçları gösteriyor.",
        "API parametresinin yeni filtreyle gönderilip gönderilmediği belirsiz.",
        "Loading veya boş state kısa süreli olarak görünmüyor.",
      ],
      taskFocus:
        "Öncelik, adayın filter state, API params ve temel UI kontrol adımlarını sıralamasıdır.",
      expectedSignals: [
        "Aday ana state/API ilişkisinin farkına varıyor.",
        "Aday Network ve component state kontrolünü ilk adım olarak düşünebiliyor.",
        "Aday kısa ve uygulanabilir ilk çözüm önerebiliyor.",
      ],
      weakSignals: [
        "Aday sadece semptomu tekrar ediyor.",
        "Filtre değeri ile request parametresi arasında bağ kurmuyor.",
        "Belirsiz bir yeniden yükleme önerisiyle kalıyor.",
      ],
      followUps: [
        "Filtre değişince hangi state ve request parametresini kontrol ederdin?",
        "Loading state’in görünmemesi hangi ihtimalleri düşündürür?",
        "İlk pratik çözümün ne olurdu?",
      ],
      companyExplanationFocus:
        "adayın temel frontend veri akışı problemini hızlıca okuyup ilk kontrolleri doğru seçmesini ölçer.",
    };
  }

  if (variant === "BALANCED") {
    return {
      title: "Dashboard veri akışı ve state tutarsızlığı analizi",
      problemContext:
        "Dashboard kartları ve liste/tablo aynı filtreye bağlı olmasına rağmen farklı zamanlarda güncelleniyor; bazı bölümler eski response gösterebiliyor.",
      reportedProblems: [
        "Kartlar yeni filtreye geçerken tablo eski veriyi koruyor.",
        "API response sırası değiştiğinde ekrandaki state beklenmedik güncelleniyor.",
        "Loading/error state tüm bölümlerde tutarlı değil.",
        "Yetki veya görünürlük kuralı varsa hangi verinin gösterileceği daha da belirsizleşiyor.",
      ],
      taskFocus:
        "Adaydan request/response kanıtı, state modeli ve sürdürülebilir UI çözümünü birlikte açıklaması beklenir.",
      expectedSignals: [
        "Aday semptomları kök neden olasılıklarına bağlayabiliyor.",
        "Aday state, request/response ve loading/error davranışını birlikte düşünebiliyor.",
        "Aday sürdürülebilir çözüm ve doğrulama yaklaşımı önerebiliyor.",
        "Aday teknik kararını sade biçimde açıklayabiliyor.",
      ],
      weakSignals: [
        "Aday kanıt toplamadan doğrudan çözüm yazıyor.",
        "Async state veya stale response ihtimalini atlıyor.",
        "Test/doğrulama yaklaşımı belirtmiyor.",
      ],
      followUps: [
        "Liste ve kart farklı veri gösteriyorsa problemi nasıl ayrıştırırsın?",
        "Stale response ihtimalini hangi kanıtlarla doğrularsın?",
        "Loading/error state’i hangi sırayla güncellersin?",
        "Bu çözümün tekrar bozulmaması için neyi test ederdin?",
      ],
      companyExplanationFocus:
        "adayın gerçek dashboard bağlamında teknik akıl yürütme, debugging ve pratik çözüm kalitesini dengeli biçimde ölçer.",
    };
  }

  return {
    title: "Cache, yetki ve stale response trade-off’u",
    problemContext:
      "Dashboard verisi filtre, yetki ve cache davranışından etkileniyor; hızlı geçişlerde eski response yeni state’i ezebiliyor ve bazı bölümlerde eski veriyi korumak mı loading göstermek mi gerektiği belirsiz.",
    reportedProblems: [
      "Hızlı filtre değişiminde eski response yeni sonucu ezebiliyor.",
      "Cache’ten gelen veri ile canlı API response farklı tazelikte görünüyor.",
      "Yetki/görünürlük değişirse hangi verinin saklanacağı belirsizleşiyor.",
      "Loading, empty ve error state kararları ürün deneyimini doğrudan etkiliyor.",
    ],
    taskFocus:
      "Adaydan stale response önleme, cache invalidation, yetki etkisi, loading trade-off’u ve production riskini gerekçelendirmesi beklenir.",
    expectedSignals: [
      "Aday problemi basit UI bug yerine veri akışı/ürün kararı olarak ele alıyor.",
      "Aday stale response, cache ve permission etkisini birlikte tartışabiliyor.",
      "Aday alternatif çözümleri trade-off üzerinden kıyaslayabiliyor.",
      "Aday production failure mode ve test stratejisini açıklayabiliyor.",
    ],
    weakSignals: [
      "Aday problemi yalnızca yeniden render sorunu gibi ele alıyor.",
      "Cache, yetki veya stale response edge-case’lerini görmüyor.",
      "Trade-off açıklamadan tek bir kütüphane veya araç öneriyor.",
    ],
    followUps: [
      "Cache invalidation ile request cancellation arasında nasıl karar verirdin?",
      "Eski veriyi korumak mı loading göstermek mi daha doğru olur?",
      "Yetki değişirse ekrandaki eski veriyi nasıl ele alırsın?",
      "Bu hatanın production’da tekrarını nasıl izlerdin?",
      "Seçtiğin çözüm hangi durumda zayıf kalır?",
    ],
    companyExplanationFocus:
      "daha güçlü adayların frontend veri akışı, cache, yetki ve ürün trade-off’larını nasıl savunduğunu ayrıştırır.",
  };
}

function fullstackPermissionVariantContent(
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Rol değişimi sonrası görünür kalan UI alanı kontrolü",
      problemContext:
        "Bir kullanıcının rolü değiştiği halde panelde görmemesi gereken bir bölüm kısa süreli görünür kalıyor.",
      reportedProblems: [
        "Rol değişimi sonrası bir UI bölümü eski görünürlüğünü koruyor.",
        "Frontend state’in güncel yetkiyi alıp almadığı belirsiz.",
        "İlgili API response’un yeni rolü döndürüp döndürmediği kontrol edilmeli.",
      ],
      taskFocus:
        "Öncelik, adayın frontend state ve backend permission response ilişkisini ilk kontrolde kurmasıdır.",
      expectedSignals: [
        "Aday görünürlük problemini frontend/backend yetki ilişkisiyle açıklıyor.",
        "Aday ilk request/response ve state kontrollerini sıralıyor.",
        "Aday pratik bir güvenli ilk çözüm öneriyor.",
      ],
      weakSignals: [
        "Aday sadece UI koşulu eklemeyi öneriyor.",
        "Backend authorization kontrolünü atlıyor.",
        "Veri güvenliği etkisini görmüyor.",
      ],
      followUps: [
        "Rol değişince hangi API response’u kontrol ederdin?",
        "Frontend state güncel değilse ne olur?",
        "İlk güvenli düzeltme ne olmalı?",
      ],
      companyExplanationFocus:
        "adayın full-stack yetki problemini temel seviyede güvenli biçimde okuyup okuyamadığını ölçer.",
    };
  }
  if (variant === "BALANCED") {
    return {
      title: "Frontend ve backend permission response tutarsızlığı analizi",
      problemContext:
        "Operasyon panelinde rol/yetki değişimi sonrası dashboard görünürlüğü ile detay endpoint’i farklı veri kapsamı gösteriyor.",
      reportedProblems: [
        "Dashboard bazı kartları gizlerken detay endpoint’i eski kapsamla veri döndürüyor.",
        "Frontend state güncel role geçmiş olsa da backend response farklı davranıyor.",
        "Kullanıcının neyi görüp göremeyeceği ürün ve güvenlik açısından belirsiz.",
      ],
      taskFocus:
        "Adaydan frontend/backend sorumluluk sınırını, API authorization kanıtını ve sürdürülebilir çözümü açıklaması beklenir.",
      expectedSignals: [
        "Aday yetki kontrolünün backend tarafında kalıcı güvence gerektirdiğini açıklıyor.",
        "Aday frontend state, API response ve veri kapsamı ilişkisini kuruyor.",
        "Aday test/doğrulama yaklaşımı öneriyor.",
      ],
      weakSignals: [
        "Aday frontend gizlemeyi tek çözüm olarak görüyor.",
        "API authorization ve veri kapsamı etkisini tartışmıyor.",
        "Test veya audit ihtiyacını belirtmiyor.",
      ],
      followUps: [
        "Yetki değiştiğinde frontend ve backend hangi sırayla doğrulanmalı?",
        "Bu problemi uçtan uca nasıl reproduce ederdin?",
        "Hangi test bu hatanın tekrar etmesini engellerdi?",
        "Veri kapsamı yanlış dönerse kullanıcı etkisi ne olur?",
      ],
      companyExplanationFocus:
        "adayın full-stack veri görünürlüğü ve yetki tutarlılığı problemini kanıtla inceleyebilmesini ölçer.",
    };
  }
  return {
    title: "Cache invalidation, API authorization ve audit tasarımı",
    problemContext:
      "Rol/yetki değişimi event’i geç işleniyor; frontend cache eski görünürlüğü koruyabiliyor, backend bazı endpoint’lerde yeni yetkiyi uygularken bazı endpoint’lerde eski kapsamla veri döndürüyor.",
    reportedProblems: [
      "Permission cache invalidation tüm ekranlarda aynı anda çalışmıyor.",
      "Bazı endpoint’ler yeni rolü, bazıları eski rolü dikkate alıyor.",
      "Kısa süreli veri görünürlüğü güvenlik ve audit riski oluşturuyor.",
      "Frontend state, backend authorization ve audit log birlikte tasarlanmalı.",
    ],
    taskFocus:
      "Adaydan cache invalidation, API authorization, veri modeli, audit/logging ve production riski üzerinden kalıcı karar beklenir.",
    expectedSignals: [
      "Aday güvenlik sınırını frontend görünürlüğünden ayırabiliyor.",
      "Aday cache invalidation ve API authorization trade-off’unu tartışıyor.",
      "Aday audit/log stratejisi ve test kapsamı öneriyor.",
      "Aday production riskini kullanıcı/veri güvenliği açısından açıklıyor.",
    ],
    weakSignals: [
      "Aday sorunu sadece UI cache olarak görüyor.",
      "API authorization ve audit ihtiyacını ihmal ediyor.",
      "Trade-off veya edge-case tartışmıyor.",
    ],
    followUps: [
      "Permission cache invalidation gecikirse kullanıcıya ne gösterilmeli?",
      "Backend authorization’ı hangi endpoint seviyesinde garanti ederdin?",
      "Audit log hangi bilgileri tutmalı?",
      "Bu çözüm hangi production edge-case’te zayıf kalır?",
      "Frontend state ile backend permission arasındaki sınırı nasıl çizersin?",
    ],
    companyExplanationFocus:
      "daha güçlü adayların güvenlik, veri tutarlılığı, cache ve audit kararlarını nasıl dengelediğini ayrıştırır.",
  };
}

function genericBackendVariantContent(
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: "Endpoint response formatı ilk kontrolü",
      problemContext:
        "Bir endpoint bazı istemcilerde beklenen alanları eksik veya farklı formatta döndürüyor.",
      reportedProblems: [
        "Response bazı durumlarda beklenen alanı içermiyor.",
        "İstemci hatayı farklı biçimde yorumluyor.",
        "Validation davranışı net değil.",
      ],
      taskFocus:
        "Öncelik, adayın response formatı, validation ve temel log kontrolünü sıralamasıdır.",
      expectedSignals: [
        "Aday API kontratı ve response formatı ilişkisini kuruyor.",
        "Aday ilk log/validation kontrolünü düşünebiliyor.",
        "Aday pratik bir ilk düzeltme öneriyor.",
      ],
      weakSignals: [
        "Aday sadece endpoint bozuk diyerek kalıyor.",
        "Response kontratı veya validation ilişkisini kurmuyor.",
        "Belirsiz bir try/catch önerisiyle kalıyor.",
      ],
      followUps: [
        "Response formatını hangi testle doğrulardın?",
        "İlk hangi log kaydına bakardın?",
        "Validation hatası kullanıcıya nasıl dönmeli?",
      ],
      companyExplanationFocus:
        "adayın temel backend API hatasını hızlıca okuyup ilk kanıt kontrollerini seçmesini ölçer.",
    };
  }
  if (variant === "BALANCED") {
    return {
      title: "API response ve veri modeli tutarsızlığı analizi",
      problemContext:
        "API response formatı ile veri modeli arasındaki uyumsuzluk bazı istemcilerde hataya, bazı istemcilerde sessiz veri kaybına neden oluyor.",
      reportedProblems: [
        "Response alanları veri modeliyle birebir uyuşmuyor.",
        "Validation ve error handling davranışı istemcilere farklı yansıyor.",
        "Loglar entegrasyon veya veri dönüşümü kaynaklı bir uyumsuzluk gösteriyor.",
      ],
      taskFocus:
        "Adaydan API kontratı, veri modeli, validation, log ve sürdürülebilir düzeltme akışını açıklaması beklenir.",
      expectedSignals: [
        "Aday API kontratı, validation ve veri modeli ilişkisini kurabiliyor.",
        "Aday log/error handling üzerinden kök neden araştırabiliyor.",
        "Aday test edilebilir ve sürdürülebilir çözüm önerebiliyor.",
      ],
      weakSignals: [
        "Aday veri modeli ve kontrat ilişkisini tartışmıyor.",
        "Validation veya logging stratejisi önermiyor.",
        "Test/doğrulama adımı belirtmiyor.",
      ],
      followUps: [
        "API kontratını hangi test veya log ile doğrulardın?",
        "Veri modelinde hangi alanlar bu hatayı önlemek için kritik?",
        "Error handling davranışını nasıl standardize ederdin?",
        "Bu değişiklik eski istemcileri nasıl etkiler?",
      ],
      companyExplanationFocus:
        "adayın backend veri modeli, API kontratı ve hata yönetimi arasında sürdürülebilir çözüm kurmasını ölçer.",
    };
  }
  return {
    title: "Validation, retry ve geriye uyumluluk trade-off’u",
    problemContext:
      "API response sözleşmesi değişirken eski istemciler hâlâ eski formatı bekliyor; retry ve validation davranışı bazı entegrasyonlarda duplicate işlem veya veri kaybı riski doğuruyor.",
    reportedProblems: [
      "Yeni response formatı bazı eski istemcilerle uyumlu değil.",
      "Retry davranışı aynı işlemi iki kez işletebiliyor.",
      "Validation kuralları bazı edge-case’lerde sessiz veri kaybına neden oluyor.",
      "Migration ve geriye uyumluluk stratejisi net değil.",
    ],
    taskFocus:
      "Adaydan validation, idempotency, retry, logging, consistency ve migration/compatibility trade-off’unu gerekçelendirmesi beklenir.",
    expectedSignals: [
      "Aday response kontratı değişikliğini sistemik uyumluluk riski olarak ele alıyor.",
      "Aday idempotency, retry ve validation ilişkisini açıklıyor.",
      "Aday migration/compatibility trade-off’unu tartışıyor.",
      "Aday production izleme ve geri dönüş stratejisi öneriyor.",
    ],
    weakSignals: [
      "Aday problemi basit format düzeltmesi gibi ele alıyor.",
      "Retry, idempotency veya geriye uyumluluk risklerini tartışmıyor.",
      "Trade-off açıklamadan tek bir kod değişikliği öneriyor.",
    ],
    followUps: [
      "Eski istemcileri bozmadan response kontratını nasıl değiştirirdin?",
      "Retry duplicate işlem üretirse idempotency’yi nasıl kurardın?",
      "Validation hatalarını log ve observability tarafında nasıl izlerdin?",
      "Bu değişikliğin production riskini nasıl azaltırdın?",
      "Migration sırasında hangi rollback stratejisini kullanırdın?",
    ],
    companyExplanationFocus:
      "daha güçlü adayların backend güvenilirlik, geriye uyumluluk, idempotency ve production risklerini nasıl dengelediğini ayrıştırır.",
  };
}

function fallbackVariantContent(
  family: ScenarioFamily,
  variant: ScenarioVariant
): VariantScenarioContent {
  if (variant === "FAST") {
    return {
      title: `${family.titleSeed} için hızlı ilk kontrol`,
      problemContext: family.problemContext,
      reportedProblems: family.reportedProblems.slice(0, 3),
      taskFocus:
        "Öncelik, adayın ana semptomu ve ilk teknik kontrol adımlarını seçmesidir.",
      expectedSignals: family.expectedSignals.slice(0, 3),
      weakSignals: [
        "Aday sadece semptomu tekrar ediyor.",
        "Teknik kanıt akışını kurmuyor.",
        "Belirsiz veya uygulanamaz bir düzeltme öneriyor.",
      ],
      followUps: family.followUps.slice(0, 3),
      companyExplanationFocus:
        "adayın gerçek iş problemini hızlıca okuyup temel teknik sinyal verip vermediğini ölçer.",
    };
  }
  if (variant === "BALANCED") {
    return {
      title: `${family.titleSeed} analizi`,
      problemContext: family.problemContext,
      reportedProblems: family.reportedProblems,
      taskFocus:
        "Adaydan kanıt toplama, kök neden olasılıkları ve sürdürülebilir çözüm beklenir.",
      expectedSignals: family.expectedSignals,
      weakSignals: family.weakSignals,
      followUps: family.followUps.slice(0, 4),
      companyExplanationFocus:
        "adayın teknik akıl yürütme, debugging ve pratik çözüm kalitesini dengeli biçimde ölçer.",
    };
  }
  return {
    title: `${family.titleSeed} için edge-case ve trade-off değerlendirmesi`,
    problemContext: `${family.problemContext} Senaryo, ek olarak production riski, edge-case ve alternatif çözüm kıyaslaması gerektirir.`,
    reportedProblems: [
      ...family.reportedProblems,
      "Kısa vadeli düzeltme ile kalıcı çözüm arasında trade-off bulunuyor.",
      "Production ortamında edge-case tekrarlama riski var.",
    ],
    taskFocus:
      "Adaydan sistemik riski ayırması, alternatifleri kıyaslaması ve neden seçtiğini açıklaması beklenir.",
    expectedSignals: [
      ...family.expectedSignals,
      "Aday geçici fix ile kalıcı çözümü ayırabiliyor.",
      "Aday production failure mode ve trade-off açıklayabiliyor.",
    ],
    weakSignals: [
      ...family.weakSignals,
      "Aday edge-case veya production riskini tartışmıyor.",
      "Aday seçtiği yaklaşımı gerekçelendiremiyor.",
    ],
    followUps: [
      ...family.followUps,
      "Bu çözüm hangi production durumda zayıf kalır?",
      "Alternatif çözümü neden tercih etmezdin?",
    ].slice(0, 5),
    companyExplanationFocus:
      "daha güçlü adayların teknik karar, trade-off ve production risklerini nasıl gerekçelendirdiğini ayrıştırır.",
  };
}
function frontendAreas() {
  return [
    "Framework kullanımı",
    "API ve veri akışı",
    "Kod okuma ve debugging",
    "Teknik iletişim ve karar açıklama",
    "Test ve kalite farkındalığı",
  ];
}

function backendAreas() {
  return [
    "API ve veri akışı",
    "Veri tabanı / veri modelleme",
    "Kod kalitesi ve mimari ayrım",
    "Test ve kalite farkındalığı",
    "Kod okuma ve debugging",
  ];
}

function databaseOperationsAreas() {
  return [
    "Monitoring ve alarm triage",
    "Log / metric kanıt sırası",
    "Backup / recovery doğrulama",
    "Replication / HA farkındalığı",
    "Operasyonel risk ve eskalasyon",
  ];
}

function platformOperationsAreas() {
  return [
    "Incident triage",
    "Monitoring / alerting",
    "Deployment ve rollback kararı",
    "Runbook / eskalasyon",
    "Production reliability",
  ];
}

function fullstackAreas() {
  return [
    "API ve veri akışı",
    "Framework kullanımı",
    "Veri tabanı / veri modelleme",
    "Kod kalitesi ve mimari ayrım",
    "Kod okuma ve debugging",
  ];
}

function slug(value: string) {
  return value.toLocaleLowerCase("tr-TR").replace(/\+/g, "plus").replace(/\s+/g, "-");
}

function unique(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}
