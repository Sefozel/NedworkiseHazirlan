"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Info,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { NedaAiProcessingOverlay } from "@/components/ai/neda-ai-processing-overlay";
import { JobSectorCombobox } from "@/components/company/job-analysis/job-sector-combobox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  ANALYSIS_DEPTHS,
  CANDIDATE_TIME_LIMITS,
  EVALUATION_PRIORITIES,
  PRACTICAL_ON_CALL_EXPECTATIONS,
  PRACTICAL_SALARY_CURRENCIES,
  PRACTICAL_START_DATE_TYPES,
  PRACTICAL_WORK_MODELS,
  ROLE_FAMILIES,
  SCENARIO_PREFERENCES,
  SENIORITIES,
  SKILL_ATLAS_AREAS,
  normalizeWorkModel,
  sanitizeBusinessProblemBullets,
  type JobAnalysisOutput,
  type PracticalHiringInfo,
  type ScenarioBrief,
} from "@/lib/job-analysis";
import {
  ENGLISH_ROLE_FIT_USE_CASES,
  type EnglishAssessmentMode,
  type EnglishRoleFitIntensity,
  type EnglishScoreImpact,
  type VoiceInterviewLanguageMode,
} from "@/lib/english-role-fit";
import {
  JOB_ANALYSIS_TERM_POOL,
  type JobAnalysisTermKind,
} from "@/lib/job-analysis-term-pool";
import {
  SCENARIO_FORMAT_LABELS,
  deriveScenarioTaxonomy,
  type ScenarioFormatKey,
} from "@/lib/scenario-taxonomy";
import { canonicalizeImportedSector } from "@/lib/job-post-import/sector-canonicalization";
import {
  buildJobSectorSelectionFromCompanyProfile,
  type JobSectorSelection,
} from "@/lib/job-sector-selection";
import { SECTOR_CATALOG_LABELS } from "@/lib/sector-catalog";
import type {
  AiJobAnalysisDraft,
  AiJobPostImportAnalysis,
  ExtractedField,
  FieldConfidence,
} from "@/lib/ai-job-analysis/draft";
import {
  EVALUATION_APPROACH_CATALOG,
  EVALUATION_INTENT_LABELS,
  EVALUATION_PRIORITY_CATALOG,
  MEASUREMENT_AREA_CATALOG,
  approachById,
  measurementAreaById,
  priorityById,
} from "@/lib/evaluation-framework/catalog";
import {
  APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_FRAMEWORK_VERSION,
  type AiEvaluationPlanDraft,
  type ApprovedEvaluationPlan,
  type EvaluationDepth,
  type EvaluationIntent,
} from "@/lib/evaluation-framework/types";
import {
  EVALUATION_PLAN_STALE_CODE,
  EVALUATION_PLAN_STALE_MESSAGE,
} from "@/lib/evaluation-framework/stale-error";
import type {
  CompanyResearchLifecycleStatus,
  CompanyResearchResult,
  CurrentCompanyIdentity,
  FieldResolution,
  ReconciledJobContext,
} from "@/lib/company-research.shared";
import {
  ensureResearchCompatibility,
  isResearchCompatibleWithCurrentCompany,
  resolveCurrentCompanyIdentity,
} from "@/lib/company-research.shared";
import {
  emptyImportReviewAnswerState,
  formatSalaryRange,
  getImportFieldEditValue,
  getImportFieldVisibleActions,
  getImportFieldVisibleStatus,
  shouldShowMissingFieldEditor,
  listFromImportEditValue,
  parseImportFieldDraft,
  serializeImportFieldValue,
  stringFromImportEditValue,
  validateSalaryRange,
  type AvailabilityValue,
  type EnglishModuleReviewValue,
  type HaRequirementReviewValue,
  type ImportFieldEdit,
  type ImportFieldEdits,
  type ImportFieldEditorKind,
  type ImportFieldEditValue,
  type ImportFieldVisibleStatus,
  type ImportReviewAnswerState,
  type MissingFieldChoice,
  type OnCallValue,
  type PracticalFieldValues,
  type SeniorityReviewValue,
  type WorkModelValue,
} from "@/lib/job-post-import/review-state";

type FormState = {
  companyName: string;
  sector: string;
  sectorSelection: JobSectorSelection | null;
  sectorManuallySelected: boolean;
  sectorOriginalLabel: string;
  sectorMappingNote: string;
  productType: string;
  targetUsers: string;
  companyDescription: string;
  realBusinessProblems: string;
  jobTitle: string;
  roleFamily: (typeof ROLE_FAMILIES)[number];
  seniority: (typeof SENIORITIES)[number];
  jobPostText: string;
  firstMonthResponsibilities: string;
  successDefinition: string;
  techStackText: string;
  mustHaveSkillsText: string;
  niceToHaveSkillsText: string;
  criticalSkillAreas: string[];
  evaluationPriorities: string[];
  analysisDepth: (typeof ANALYSIS_DEPTHS)[number];
  candidateTimeLimit: (typeof CANDIDATE_TIME_LIMITS)[number];
  scenarioPreference: (typeof SCENARIO_PREFERENCES)[number];
  wantsCustomScenario: boolean;
  customScenarioText: string;
  customScenarioGoal: string;
  englishModuleEnabled: boolean;
  englishAssessmentMode: EnglishAssessmentMode;
  englishModuleUseCases: string[];
  englishModuleIntensity: EnglishRoleFitIntensity;
  englishScoreImpact: EnglishScoreImpact;
  voiceInterviewLanguageMode: VoiceInterviewLanguageMode;
  practicalLocation: string;
  practicalWorkModel: (typeof PRACTICAL_WORK_MODELS)[number];
  practicalSalaryMin: string;
  practicalSalaryMax: string;
  practicalSalaryCurrency: (typeof PRACTICAL_SALARY_CURRENCIES)[number];
  practicalCompensationNote: string;
  practicalStartDateType: (typeof PRACTICAL_START_DATE_TYPES)[number];
  practicalStartDate: string;
  practicalOnCallExpectation: (typeof PRACTICAL_ON_CALL_EXPECTATIONS)[number];
  importedContextCompanyName: string;
  importContextOverrideAllowed: boolean;
  useImportedContext: boolean;
  scenarioFocusNote: string;
  companyResearch: CompanyResearchResult | null;
  reconciledContext: ReconciledJobContext | null;
  aiJobAnalysisDraft: AiJobAnalysisDraft | null;
  aiJobAnalysisRunId: string;
  evaluationIntent: EvaluationIntent;
  aiEvaluationPlanDraft: AiEvaluationPlanDraft | null;
  selectedMeasurementAreaIds: string[];
  selectedPriorityIds: string[];
  selectedApproachId: string;
  customMeasurementAreas: Array<{
    id: string;
    label: string;
    description: string | null;
  }>;
  customEvaluationAreaLabel: string;
  customEvaluationAreaDescription: string;
  evaluationPlanCompanyNotes: string;
  approvedEvaluationPlan: ApprovedEvaluationPlan | null;
};

type AnalysisResponse = {
  ok: boolean;
  code?: string;
  analysisId?: string;
  createdAt?: string;
  analysis?: JobAnalysisOutput;
  scenarioBrief?: ScenarioBrief;
  error?: string;
  message?: string;
  retryable?: boolean;
  requiredAction?: string;
  details?: Array<{ path: string; message: string }>;
};

type ImportAnalysisResponse = {
  ok: boolean;
  analysis?: AiJobPostImportAnalysis;
  aiDraft?: AiJobAnalysisDraft;
  error?: string;
};

type ImportReviewAnswers = ImportReviewAnswerState;

type ImportEditableRow = {
  key: string;
  label: string;
  field: ExtractedField<string | string[] | boolean>;
  editor: ImportFieldEditorKind;
  options?: string[];
};

type CompanyResearchLifecycle = {
  status: CompanyResearchLifecycleStatus;
  companyName?: string;
  reason?: string;
  staleRejected?: boolean;
};

type InlineFieldSuggestion = {
  field: FieldResolution["field"];
  currentValue?: string;
  suggestedValue?: string;
  source: "job_text" | "company_research" | "reconciliation";
  confidence: "low" | "medium" | "high";
  reason: string;
  alternatives?: {
    jobText?: string;
    companyResearch?: string;
    reconciled?: string;
  };
  shouldAutoApply: boolean;
  requiresReview: boolean;
  sources?: CompanyResearchResult["sources"];
};

const LEGACY_ON_CALL_LABEL = "On-call / nöbet";
const ON_CALL_DISPLAY_LABEL = "Mesai dışı nöbet / alarm sorumluluğu";
const ON_CALL_DESCRIPTION =
  "Bu rolde mesai dışında sistem alarmı, incident veya kritik kesinti durumunda ilk kontrol/eskalasyon sorumluluğu var mı?";

const initialState: FormState = {
  companyName: "",
  sector: "",
  sectorSelection: null,
  sectorManuallySelected: false,
  sectorOriginalLabel: "",
  sectorMappingNote: "",
  productType: "",
  targetUsers: "",
  companyDescription: "",
  realBusinessProblems: "",
  jobTitle: "",
  roleFamily: "Frontend",
  seniority: "Junior",
  jobPostText: "",
  firstMonthResponsibilities: "",
  successDefinition: "",
  techStackText: "React, TypeScript, REST API",
  mustHaveSkillsText: "React, TypeScript, REST API, State",
  niceToHaveSkillsText: "",
  criticalSkillAreas: [],
  evaluationPriorities: [],
  analysisDepth: "Hızlı Analiz",
  candidateTimeLimit: "12 dakika",
  scenarioPreference: "Debugging senaryosu",
  wantsCustomScenario: false,
  customScenarioText: "",
  customScenarioGoal: "",
  englishModuleEnabled: false,
  englishAssessmentMode: "disabled",
  englishModuleUseCases: [],
  englishModuleIntensity: "SHORT",
  englishScoreImpact: "REPORT_ONLY",
  voiceInterviewLanguageMode: "TURKISH",
  practicalLocation: "",
  practicalWorkModel: "",
  practicalSalaryMin: "",
  practicalSalaryMax: "",
  practicalSalaryCurrency: "TRY",
  practicalCompensationNote: "",
  practicalStartDateType: "",
  practicalStartDate: "",
  practicalOnCallExpectation: "",
  importedContextCompanyName: "",
  importContextOverrideAllowed: false,
  useImportedContext: false,
  scenarioFocusNote: "",
  companyResearch: null,
  reconciledContext: null,
  aiJobAnalysisDraft: null,
  aiJobAnalysisRunId: "",
  evaluationIntent: "balanced_evidence",
  aiEvaluationPlanDraft: null,
  selectedMeasurementAreaIds: [],
  selectedPriorityIds: [],
  selectedApproachId: "",
  customMeasurementAreas: [],
  customEvaluationAreaLabel: "",
  customEvaluationAreaDescription: "",
  evaluationPlanCompanyNotes: "",
  approvedEvaluationPlan: null,
};

const steps = [
  "Temel bilgiler ve iş problemi",
  "İlan ve rol bilgisi",
  "Yetkinlikler ve ölçüm planı",
  "Değerlendirme ve önizleme",
] as const;

const SKILL_ATLAS_DESCRIPTIONS: Partial<
  Record<(typeof SKILL_ATLAS_AREAS)[number], string>
> = {
  "Kod okuma ve debugging":
    "Adayın mevcut kod/problem üzerinde hatayı nasıl bulduğunu ölçer.",
  "Problem çözme ve algoritmik düşünme":
    "Adayın belirsiz problemi parçalara ayırma ve çözüm sırası kurma becerisini ölçer.",
  "Framework kullanımı":
    "Adayın rolün kullandığı framework ile pratik çözüm kurmasını ölçer.",
  "API ve veri akışı":
    "Ekran, servis ve veri kaynağı arasındaki ilişkiyi nasıl kurduğunu ölçer.",
  "Veri tabanı / veri modelleme":
    "Veri yapısı, kayıt ilişkileri ve sorgu mantığını nasıl düşündüğünü ölçer.",
  "Kod kalitesi ve mimari ayrım":
    "Sorumluluk ayrımı, sürdürülebilirlik ve okunabilir çözüm kalitesini ölçer.",
  "Test ve kalite farkındalığı":
    "Çözümünü nasıl doğruladığını ve hata riskini nasıl azalttığını ölçer.",
  "Teknik iletişim ve karar açıklama":
    "Adayın kararını teknik olmayan kişilere de anlaşılır şekilde anlatmasını ölçer.",
};

const EVALUATION_PRIORITY_DESCRIPTIONS: Partial<
  Record<(typeof EVALUATION_PRIORITIES)[number], string>
> = {
  Hız: "Kısa sürede karar alma ve pratik çözüm üretme eğilimini öne çıkarır.",
  Kalite: "Temiz çözüm, doğrulama ve hata önleme davranışını öne çıkarır.",
  Test: "Adayın çözümünü nasıl kontrol ettiğini ve güvenceye aldığını öne çıkarır.",
  Mimari:
    "Sürdürülebilirlik, sorumluluk ayrımı ve teknik yapı kararlarını öne çıkarır.",
  "Ürün mantığı":
    "Teknik kararın kullanıcıya ve iş problemine etkisini öne çıkarır.",
  "Teknik iletişim":
    "Adayın kararlarını açık, gerekçeli ve anlaşılır anlatmasını öne çıkarır.",
  "Operasyonel güvenilirlik":
    "Canlı sistem riski, izleme, dayanıklılık ve hata sonrası davranışı öne çıkarır.",
};

export function JobAnalysisWizard({
  initialCompanyName,
  initialCompanySector,
}: {
  initialCompanyName?: string;
  initialCompanySector?: string | null;
}) {
  const [step, setStep] = React.useState(0);
  const [state, setState] = React.useState<FormState>(() => {
    const sectorSelection = buildJobSectorSelectionFromCompanyProfile(
      initialCompanySector
    );
    return {
      ...initialState,
      companyName: initialCompanyName ?? initialState.companyName,
      sector: sectorSelection?.label ?? "",
      sectorSelection,
    };
  });
  const [durationManuallyEdited, setDurationManuallyEdited] =
    React.useState(false);
  const [result, setResult] = React.useState<AnalysisResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [jobPostStartMode, setJobPostStartMode] = React.useState<
    "choice" | "import" | "manual"
  >("choice");
  const [importStep, setImportStep] = React.useState(0);
  const [rawJobPostText, setRawJobPostText] = React.useState("");
  const [importAnalysis, setImportAnalysis] =
    React.useState<AiJobPostImportAnalysis | null>(null);
  const [isImporting, setIsImporting] = React.useState(false);
  const [importError, setImportError] = React.useState<string | null>(null);
  const [importReviewAnswers, setImportReviewAnswers] =
    React.useState<ImportReviewAnswers>(emptyImportReviewAnswerState);
  const [importFieldEdits, setImportFieldEdits] =
    React.useState<ImportFieldEdits>({});
  const [companyResearchLifecycle, setCompanyResearchLifecycle] =
    React.useState<CompanyResearchLifecycle>({ status: "idle" });

  const updateRawJobPostText = React.useCallback((nextText: string) => {
    setRawJobPostText(nextText);
    setImportAnalysis(null);
    setImportReviewAnswers(emptyImportReviewAnswerState());
    setImportFieldEdits({});
    setImportError(null);
    setCompanyResearchLifecycle({ status: "idle" });
    setState((current) => ({
      ...current,
      companyResearch: null,
      reconciledContext: null,
    }));
  }, []);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setState((current) => {
      const resetPlan = shouldResetEvaluationPlan(key);
      const base = resetPlan
        ? {
            aiEvaluationPlanDraft: null,
            selectedMeasurementAreaIds: [],
            selectedPriorityIds: [],
            selectedApproachId: "",
            approvedEvaluationPlan: null,
          }
        : {};
      return { ...current, ...base, [key]: value };
    });
  };

  const setSectorSelection = (selection: JobSectorSelection) => {
    setState((current) => ({
      ...current,
      sector: selection.label,
      sectorSelection: selection,
      sectorManuallySelected: true,
      sectorOriginalLabel: "",
      sectorMappingNote: "",
      aiEvaluationPlanDraft: null,
      selectedMeasurementAreaIds: [],
      selectedPriorityIds: [],
      selectedApproachId: "",
      approvedEvaluationPlan: null,
    }));
  };

  const setAnalysisDepth = (analysisDepth: FormState["analysisDepth"]) => {
    setDurationManuallyEdited(false);
    const recommendedDuration = recommendedDurationForDepth(analysisDepth);
    setState((current) => ({
      ...current,
      analysisDepth,
      candidateTimeLimit:
        isSeniorSeniority(current.seniority) &&
        ["8 dakika", "12 dakika", "15 dakika"].includes(recommendedDuration)
          ? "40 dakika"
          : recommendedDuration,
    }));
  };

  const setCandidateTimeLimit = (
    candidateTimeLimit: FormState["candidateTimeLimit"]
  ) => {
    setDurationManuallyEdited(true);
    setField("candidateTimeLimit", candidateTimeLimit);
  };

  React.useEffect(() => {
    if (!isSeniorSeniority(state.seniority)) return;
    setState((current) => ({
      ...current,
      analysisDepth:
        current.analysisDepth === "Hızlı Analiz"
          ? "Dengeli Analiz"
          : current.analysisDepth,
      candidateTimeLimit:
        !durationManuallyEdited &&
        (current.candidateTimeLimit === "8 dakika" ||
          current.candidateTimeLimit === "12 dakika" ||
          current.candidateTimeLimit === "15 dakika")
          ? "40 dakika"
          : current.candidateTimeLimit,
      scenarioPreference: isSeniorScenarioPreference(current.scenarioPreference)
        ? current.scenarioPreference
        : "Senior review simülasyonu",
    }));
  }, [state.seniority, durationManuallyEdited]);

  const submit = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      if (!state.sectorSelection) {
        setError("Devam etmek için sektör seçin veya sektör adını yazın.");
        setStep(0);
        return;
      }
      const practicalSalaryError = validateSalaryRange(
        practicalValuesFromFormState(state)
      );
      if (practicalSalaryError) {
        setError(practicalSalaryError);
        return;
      }
      const payload = buildJobAnalysisSubmitPayload(state);

      const response = await fetch("/api/job-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await readJsonResponse<AnalysisResponse>(response);

      if (!json) {
        setError(
          response.ok
            ? "Analiz oluşturulurken beklenmeyen bir yanıt alındı. Lütfen tekrar deneyin."
            : `Analiz oluşturulamadı. Sunucu ${response.status} yanıtı döndü.`
        );
        return;
      }

      if (!response.ok || !json.ok) {
        setError(formatAnalysisError(json, response.status));
        return;
      }

      setResult(json);
    } catch {
      setError(
        "Analiz oluşturulurken beklenmeyen bir hata oluştu. Lütfen tekrar deneyin."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resolveCompanyIdentityForImport = React.useCallback(
    (
      analysis?: AiJobPostImportAnalysis | null,
      edits: ImportFieldEdits = importFieldEdits
    ): CurrentCompanyIdentity | null => {
      const editedCompanyName = stringFromImportEditValue(
        edits["company.name"]?.value
      );
      const userEditedCompanyName =
        editedCompanyName ||
        (state.companyName.trim() &&
        state.companyName.trim() !== (initialCompanyName ?? "").trim()
          ? state.companyName
          : undefined);
      return resolveCurrentCompanyIdentity({
        formCompanyName: userEditedCompanyName,
        companyProfileName: undefined,
        jobText: rawJobPostText,
        analysisCompanyName:
          analysis?.company.name.value ??
          analysis?.prefill.companyName ??
          analysis?.importContext.importedCompanyName,
        companyDescription: analysis?.company.companyDescription.value,
        sourceLines: [
          analysis?.company.name.sourceSnippet,
          analysis?.company.companyDescription.sourceSnippet,
          analysis?.company.productContext.sourceSnippet,
        ],
      });
    },
    [importFieldEdits, initialCompanyName, rawJobPostText, state.companyName]
  );

  const analyzeJobPostImport = async (options?: {
    companyIdentity?: CurrentCompanyIdentity | null;
    manualRetry?: boolean;
    retryAfterStale?: boolean;
  }) => {
    const requestedIdentity =
      options?.companyIdentity ?? resolveCompanyIdentityForImport(null);
    setIsImporting(true);
    setImportError(null);
    setImportAnalysis(null);
    setImportReviewAnswers(emptyImportReviewAnswerState());
    setImportFieldEdits({});
    setCompanyResearchLifecycle(
      requestedIdentity
        ? { status: "running", companyName: requestedIdentity.displayName }
        : { status: "running", reason: "company_identity_resolving" }
    );
    setState((current) => ({
      ...current,
      companyResearch: null,
      reconciledContext: null,
    }));

    try {
      const response = await fetch("/api/job-analysis/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawJobPostText,
          ...(requestedIdentity
            ? {
                currentCompanyName: requestedIdentity.displayName,
                normalizedCurrentCompanyName: requestedIdentity.normalizedName,
                companyIdentitySource: requestedIdentity.source,
              }
            : {}),
        }),
      });
      const json = await readJsonResponse<ImportAnalysisResponse>(response);

      if (!json) {
        setImportError(
          response.ok
            ? "Ön analiz sırasında beklenmeyen bir yanıt alındı."
            : `Ön analiz oluşturulamadı. Sunucu ${response.status} yanıtı döndü.`
        );
        return;
      }

      if (!response.ok || !json.ok || !json.analysis) {
        setImportError(json.error ?? "İlan metni ön analizi oluşturulamadı.");
        return;
      }

      const nextLifecycle = researchLifecycleFromAnalysis(json.analysis);
      if (
        nextLifecycle.status === "incompatible" &&
        !options?.retryAfterStale
      ) {
        setCompanyResearchLifecycle({
          status: "stale_rejected",
          reason:
            json.analysis.companyResearch?.compatibilityReason ??
            "company_identity_mismatch",
          staleRejected: true,
        });
        const currentIdentity = resolveCompanyIdentityForImport(json.analysis);
        if (!currentIdentity) {
          setImportAnalysis(json.analysis);
          setImportReviewAnswers(initialImportReviewAnswersForAnalysis(json.analysis));
          setImportFieldEdits({});
          setImportStep(1);
          setCompanyResearchLifecycle({
            status: "skipped",
            reason: "missing_company_identity",
            staleRejected: true,
          });
          return;
        }
        setCompanyResearchLifecycle({
          status: "running",
          companyName: currentIdentity.displayName,
          reason: "stale_rejected_refresh",
          staleRejected: true,
        });
        await analyzeJobPostImport({
          companyIdentity: currentIdentity,
          retryAfterStale: true,
        });
        return;
      }

      setImportAnalysis(json.analysis);
      setImportReviewAnswers(initialImportReviewAnswersForAnalysis(json.analysis));
      setImportFieldEdits({});
      setImportStep(1);
      setCompanyResearchLifecycle({
        ...nextLifecycle,
        companyName: requestedIdentity?.displayName ?? nextLifecycle.companyName,
        staleRejected: options?.retryAfterStale,
      });
    } catch {
      setImportError(
        "İlan metni ön analizi sırasında beklenmeyen bir hata oluştu."
      );
      setCompanyResearchLifecycle({
        status: "failed",
        reason: "provider_error",
        companyName: requestedIdentity?.displayName,
      });
    } finally {
      setIsImporting(false);
    }
  };

  const retryCompanyResearchForCurrentImport = async () => {
    const identity = resolveCompanyIdentityForImport(importAnalysis, importFieldEdits);
    if (!identity) {
      setCompanyResearchLifecycle({
        status: "skipped",
        reason: "missing_company_identity",
      });
      setImportError("Firma adı net değil. Firma alanını düzenleyip tekrar deneyin.");
      return;
    }
    await analyzeJobPostImport({ companyIdentity: identity, manualRetry: true });
  };

  const applyJobPostImport = () => {
    if (!importAnalysis) return;
    const prefill = importAnalysis.prefill;
    const edited = buildEditedImportValues(importAnalysis, importFieldEdits);
    const nextSeniority =
      normalizeSeniorityReview(importReviewAnswers.seniority) ??
      optionOrUndefined(SENIORITIES, edited.seniority) ??
      prefill.seniority;
    const nextEnglishEnabled = resolveEnglishModuleEnabled(
      importReviewAnswers.englishEnabled,
      edited.englishModuleEnabled,
      prefill.englishModuleEnabled
    );
    const nextEnglishAssessmentMode = resolveEnglishAssessmentModeFromReview(
      importReviewAnswers.englishEnabled,
      edited.englishModuleEnabled,
      prefill.englishModuleEnabled
    );
    const nextEnglishScoreImpact =
      importReviewAnswers.englishEnabled === "report_only"
        ? "REPORT_ONLY"
        : nextEnglishAssessmentMode === "active"
          ? "OVERALL_5"
          : prefill.englishScoreImpact;
    const nextSkills = adjustMustHaveSkillsForImportReview(
      edited.mustHaveSkillsText ?? prefill.mustHaveSkillsText,
      importReviewAnswers.haRequirement
    );
    const nextNiceToHave = adjustNiceToHaveSkillsForImportReview(
      edited.niceToHaveSkillsText ?? prefill.niceToHaveSkillsText,
      importReviewAnswers.haRequirement
    );
    const scenarioFocus = resolveScenarioFocus(importReviewAnswers);
    const practicalPrefill = buildPracticalFormPrefill(
      importAnalysis,
      importFieldEdits,
      importReviewAnswers
    );
    const researchedSector = reconciledSuggestion(importAnalysis, "sector");
    const researchedProductType = reconciledSuggestion(
      importAnalysis,
      "productType"
    );
    const researchedTargetUsers = reconciledSuggestion(
      importAnalysis,
      "targetUsers"
    );
    const researchedCompanyDescription = reconciledSuggestion(
      importAnalysis,
      "companyDescription"
    );
    const sectorMapping = canonicalizeImportedSector({
      importedSectorLabel:
        edited.sector ??
        researchedSector ??
        importAnalysis.company.sector.value ??
        importAnalysis.importContext.originalSectorLabel ??
        prefill.sector,
      productType: edited.productType ?? researchedProductType ?? prefill.productType,
      companyDescription:
        edited.companyDescription ??
        researchedCompanyDescription ??
        prefill.companyDescription,
      allowedSectorOptions: SECTOR_CATALOG_LABELS,
    });
    const canUseImportedContext =
      importAnalysis.importContext.canUseImportedContextOverride &&
      Boolean(importAnalysis.importContext.importedCompanyName?.trim()) &&
      Boolean(importAnalysis.importContext.companyNameMismatch);
    const nextCompanyName =
      canUseImportedContext
        ? textOrCurrent(
            edited.companyName ??
              importAnalysis.importContext.importedCompanyName ??
              prefill.companyName,
            state.companyName
          )
        : initialCompanyName ??
          textOrCurrent(edited.companyName ?? prefill.companyName, state.companyName);
    const scopedCompanyResearch = importAnalysis.companyResearch
      ? ensureResearchCompatibility(nextCompanyName, importAnalysis.companyResearch)
      : null;
    const canUseResearchInForm = Boolean(
      scopedCompanyResearch &&
        scopedCompanyResearch.compatibilityStatus !== "incompatible" &&
        isResearchCompatibleWithCurrentCompany(nextCompanyName, scopedCompanyResearch)
    );
    const scopedReconciledContext: ReconciledJobContext | null =
      canUseResearchInForm &&
      importAnalysis.reconciledContext &&
      importAnalysis.reconciledContext?.compatibilityStatus !== "incompatible" &&
      (!importAnalysis.companyResearch?.jobAnalysisId ||
        !importAnalysis.reconciledContext?.jobAnalysisId ||
        importAnalysis.companyResearch.jobAnalysisId ===
          importAnalysis.reconciledContext.jobAnalysisId)
        ? importAnalysis.reconciledContext
        : null;
    setDurationManuallyEdited(false);
    setState((current) => {
      const importedSectorSelection = current.sectorManuallySelected
        ? current.sectorSelection
        : sectorMapping.sectorSelection ?? current.sectorSelection;
      return {
      ...current,
      companyName: nextCompanyName,
      sector: importedSectorSelection?.label ?? "",
      sectorSelection: importedSectorSelection,
      sectorOriginalLabel:
        current.sectorManuallySelected || !sectorMapping.sectorSelection
          ? current.sectorOriginalLabel
          : sectorMapping.originalSectorLabel,
      sectorMappingNote:
        current.sectorManuallySelected || !sectorMapping.sectorSelection
          ? current.sectorMappingNote
          : sectorMapping.reason,
      productType: textOrEmpty(
        edited.productType ?? researchedProductType ?? prefill.productType
      ),
      targetUsers: textOrEmpty(researchedTargetUsers ?? prefill.targetUsers),
      companyDescription: textOrEmpty(
        edited.companyDescription ??
          researchedCompanyDescription ??
          prefill.companyDescription
      ),
      realBusinessProblems: textOrEmpty(
        appendScenarioFocusNote(
          importAnalysis.reconciledContext?.finalRealWorkProblem ??
            prefill.realBusinessProblems,
          scenarioFocus
        )
      ),
      jobTitle: textOrEmpty(edited.jobTitle ?? prefill.jobTitle),
      roleFamily: optionOrDefault(
        ROLE_FAMILIES,
        edited.roleFamily ?? prefill.roleFamily,
        "Other"
      ),
      seniority: optionOrDefault(
        SENIORITIES,
        nextSeniority,
        "Junior"
      ),
      jobPostText: textOrEmpty(
        appendRoleSpecializationNote(
          edited.jobPostText ?? prefill.jobPostText,
          edited.roleSpecialization
        )
      ),
      firstMonthResponsibilities: textOrEmpty(
        edited.firstMonthResponsibilities ??
          prefill.firstMonthResponsibilities
      ),
      successDefinition: textOrEmpty(
        edited.successDefinition ?? prefill.successDefinition
      ),
      techStackText: textOrEmpty(edited.techStackText ?? prefill.techStackText),
      mustHaveSkillsText: textOrEmpty(nextSkills),
      niceToHaveSkillsText: textOrEmpty(nextNiceToHave),
      criticalSkillAreas:
        edited.criticalSkillAreas?.filter(isSkillAtlasAreaValue) ??
        prefill.criticalSkillAreas?.filter(isSkillAtlasAreaValue) ??
        [],
      evaluationPriorities:
        prefill.evaluationPriorities?.filter(isEvaluationPriorityValue) ??
        [],
      analysisDepth: optionOrDefault(
        ANALYSIS_DEPTHS,
        prefill.analysisDepth,
        "Dengeli Analiz"
      ),
      candidateTimeLimit: optionOrDefault(
        CANDIDATE_TIME_LIMITS,
        prefill.candidateTimeLimit,
        "12 dakika"
      ),
      scenarioPreference: optionOrDefault(
        SCENARIO_PREFERENCES,
        prefill.scenarioPreference,
        "Debugging senaryosu"
      ),
      wantsCustomScenario: prefill.wantsCustomScenario === true,
      customScenarioText:
        prefill.wantsCustomScenario === true
          ? textOrEmpty(prefill.customScenarioText)
          : "",
      customScenarioGoal:
        prefill.wantsCustomScenario === true
          ? textOrEmpty(prefill.customScenarioGoal)
          : "",
      englishModuleEnabled: nextEnglishEnabled ?? false,
      englishAssessmentMode: nextEnglishAssessmentMode,
      englishModuleUseCases:
        nextEnglishEnabled
          ? edited.englishModuleUseCases?.filter(isEnglishUseCaseValue) ??
            prefill.englishModuleUseCases?.filter(isEnglishUseCaseValue) ??
            []
          : [],
      englishModuleIntensity: optionOrDefault(
        ["SHORT", "STANDARD", "STRONG"] as const,
        edited.englishModuleIntensity ?? prefill.englishModuleIntensity,
        "SHORT"
      ),
      englishScoreImpact: optionOrDefault(
        ["REPORT_ONLY", "OVERALL_5", "OVERALL_10"] as const,
        nextEnglishScoreImpact,
        "REPORT_ONLY"
      ),
      voiceInterviewLanguageMode: optionOrDefault(
        ["TURKISH", "TURKISH_PLUS_ONE_ENGLISH", "FULL_ENGLISH"] as const,
        nextEnglishAssessmentMode === "active"
          ? "TURKISH_PLUS_ONE_ENGLISH"
          : prefill.voiceInterviewLanguageMode,
        "TURKISH"
      ),
      practicalLocation:
        practicalPrefill.location ?? "",
      practicalWorkModel:
        practicalPrefill.workModel ?? "",
      practicalSalaryMin:
        practicalPrefill.salaryMin ?? "",
      practicalSalaryMax:
        practicalPrefill.salaryMax ?? "",
      practicalSalaryCurrency:
        practicalPrefill.salaryCurrency ?? "TRY",
      practicalCompensationNote:
        practicalPrefill.compensationNote ?? "",
      practicalStartDateType:
        practicalPrefill.startDateType ?? "",
      practicalStartDate:
        practicalPrefill.startDate ?? "",
      practicalOnCallExpectation:
        practicalPrefill.onCallExpectation ?? "",
      importedContextCompanyName:
        importAnalysis.importContext.importedCompanyName ?? "",
      importContextOverrideAllowed: canUseImportedContext,
      useImportedContext:
        canUseImportedContext &&
        (importReviewAnswers.useImportedContextOverride ??
          importAnalysis.importContext.useImportedContextByDefault),
      scenarioFocusNote: scenarioFocus ?? "",
      companyResearch: canUseResearchInForm ? scopedCompanyResearch : null,
      reconciledContext: scopedReconciledContext,
      aiJobAnalysisDraft: importAnalysis.aiDraft,
      aiJobAnalysisRunId: importAnalysis.aiDraft.analysisRunId,
      evaluationIntent: "balanced_evidence",
      aiEvaluationPlanDraft: null,
      selectedMeasurementAreaIds: [],
      selectedPriorityIds: [],
      selectedApproachId: "",
      customMeasurementAreas: [],
      customEvaluationAreaLabel: "",
      customEvaluationAreaDescription: "",
      evaluationPlanCompanyNotes: "",
      approvedEvaluationPlan: null,
    };
    });
    setStep(0);
    setError(null);
    setJobPostStartMode("manual");
  };

  return (
    <div className="space-y-6">
      <Card className="border-border/70">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle>NEDA İlan Analizi</CardTitle>
              <CardDescription>
                Bu analiz, senaryo motoruna verilecek rol ve firma bağlamını
                hazırlar.
              </CardDescription>
            </div>
            <Badge variant="outline">Hazırlık modülü · v1</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {jobPostStartMode === "choice" && (
            <JobPostStartChoice
              onStartImport={() => {
                setJobPostStartMode("import");
                setImportStep(0);
              }}
              onStartManual={() => setJobPostStartMode("manual")}
            />
          )}

          {jobPostStartMode === "import" && (
            <JobPostImportFlow
              step={importStep}
              onStepChange={setImportStep}
              rawJobPostText={rawJobPostText}
              onRawJobPostTextChange={updateRawJobPostText}
              analysis={importAnalysis}
              isImporting={isImporting}
              error={importError}
              reviewAnswers={importReviewAnswers}
              onReviewAnswersChange={setImportReviewAnswers}
              fieldEdits={importFieldEdits}
              onFieldEditsChange={setImportFieldEdits}
              onAnalyze={analyzeJobPostImport}
              companyResearchLifecycle={companyResearchLifecycle}
              onRetryCompanyResearch={retryCompanyResearchForCurrentImport}
              onApply={applyJobPostImport}
              onOpenManual={() => setJobPostStartMode("manual")}
            />
          )}

          {jobPostStartMode === "manual" && (
            <JobAnalysisFormSteps
              step={step}
              setStep={setStep}
              state={state}
              setField={setField}
              setSectorSelection={setSectorSelection}
              companyNameLocked={Boolean(initialCompanyName)}
              companyProfileSector={initialCompanySector}
              setAnalysisDepth={setAnalysisDepth}
              setCandidateTimeLimit={setCandidateTimeLimit}
              error={error}
              submit={submit}
              isSubmitting={isSubmitting}
            />
          )}
        </CardContent>
      </Card>

      {result?.analysis && (
        <AnalysisResult
          analysis={result.analysis}
          analysisId={result.analysisId}
          createdAt={result.createdAt}
        />
      )}
    </div>
  );
}

function JobPostStartChoice({
  onStartImport,
  onStartManual,
}: {
  onStartImport: () => void;
  onStartManual: () => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <button
        type="button"
        onClick={onStartImport}
        className="group rounded-xl border border-accent/40 bg-accent/5 p-5 text-left transition hover:border-accent hover:bg-accent/10"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <ClipboardPaste className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-semibold text-foreground">
              İlan metniyle hızlı başla
            </div>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              LinkedIn, Kariyer.net veya kariyer sayfanızdaki ilanı yapıştırın;
              NEDA form-ready taslak çıkarsın.
            </p>
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={onStartManual}
        className="rounded-xl border border-border bg-card p-5 text-left transition hover:border-border hover:bg-muted"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-foreground">
            <Plus className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-semibold text-foreground">
              Manuel form doldur
            </div>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Mevcut 4 adımlı ilan analizi formunu import kullanmadan açın.
            </p>
          </div>
        </div>
      </button>
    </div>
  );
}

function JobPostImportFlow({
  step,
  onStepChange,
  rawJobPostText,
  onRawJobPostTextChange,
  analysis,
  isImporting,
  error,
  reviewAnswers,
  onReviewAnswersChange,
  fieldEdits,
  onFieldEditsChange,
  onAnalyze,
  companyResearchLifecycle,
  onRetryCompanyResearch,
  onApply,
  onOpenManual,
}: {
  step: number;
  onStepChange: (step: number) => void;
  rawJobPostText: string;
  onRawJobPostTextChange: (value: string) => void;
  analysis: AiJobPostImportAnalysis | null;
  isImporting: boolean;
  error: string | null;
  reviewAnswers: ImportReviewAnswers;
  onReviewAnswersChange: React.Dispatch<React.SetStateAction<ImportReviewAnswers>>;
  fieldEdits: ImportFieldEdits;
  onFieldEditsChange: React.Dispatch<React.SetStateAction<ImportFieldEdits>>;
  onAnalyze: () => void;
  companyResearchLifecycle: CompanyResearchLifecycle;
  onRetryCompanyResearch: () => void;
  onApply: () => void;
  onOpenManual: () => void;
}) {
  return (
    <div className="space-y-5">
      <ImportStepper step={step} />

      {step === 0 && (
        <div className="space-y-4 rounded-xl border border-border bg-muted/70 p-5">
          <div>
            <div className="flex items-center gap-2 text-base font-semibold text-foreground">
              <ClipboardPaste className="h-5 w-5 text-accent" />
              İlan metnini yapıştır
            </div>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              LinkedIn, Kariyer.net veya şirket kariyer sayfanızdaki ilan
              metnini buraya yapıştırın. NEDA alanları dolduracak, son kontrol
              sizde kalacak.
            </p>
          </div>
          <Field label="İlan metni">
            <Textarea
              value={rawJobPostText}
              onChange={(event) => onRawJobPostTextChange(event.target.value)}
              rows={12}
              placeholder="İlan metnini buraya yapıştırın..."
              className="min-h-[320px] bg-card"
              data-testid="job-analysis-textarea"
            />
          </Field>
          {error ? (
            <div className="rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-800 dark:text-red-300">
              {error}
            </div>
          ) : null}
          <NedaAiProcessingOverlay
            scope="job_analysis"
            active={isImporting}
            variant="page-center"
            context={{}}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onOpenManual}>
              Manuel formu aç
            </Button>
            <Button
              type="button"
              onClick={() => onAnalyze()}
              disabled={isImporting}
              className="gap-1.5"
            >
              {isImporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              NEDA ile analiz et
            </Button>
          </div>
        </div>
      )}

      {step === 1 && analysis && (
        <ImportAnalysisReview
          analysis={analysis}
          fieldEdits={fieldEdits}
          onFieldEditsChange={onFieldEditsChange}
          reviewAnswers={reviewAnswers}
          onReviewAnswersChange={onReviewAnswersChange}
          onBack={() => onStepChange(0)}
          onContinue={() => onStepChange(2)}
          onOpenManual={onOpenManual}
          companyResearchLifecycle={companyResearchLifecycle}
          onRetryCompanyResearch={onRetryCompanyResearch}
        />
      )}

      {step === 2 && analysis && (
        <ImportTransferReview
          analysis={analysis}
          fieldEdits={fieldEdits}
          reviewAnswers={reviewAnswers}
          onReviewAnswersChange={onReviewAnswersChange}
          onBack={() => onStepChange(1)}
          onApply={onApply}
          onOpenManual={onOpenManual}
          companyResearchLifecycle={companyResearchLifecycle}
          onRetryCompanyResearch={onRetryCompanyResearch}
        />
      )}
    </div>
  );
}

function ImportStepper({ step }: { step: number }) {
  const labels = [
    "İlan metnini yapıştır",
    "NEDA ön analizini incele",
    "Forma aktarım/onay",
  ];
  return (
    <div className="grid gap-2 md:grid-cols-3">
      {labels.map((label, index) => (
        <div
          key={label}
          className={cn(
            "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium",
            step === index
              ? "border-accent bg-accent/5 text-foreground"
              : index < step
                ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300"
                : "border-border bg-card text-muted-foreground"
          )}
        >
          <span
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold",
              step === index
                ? "bg-accent text-accent-foreground"
                : index < step
                  ? "bg-emerald-600 text-white"
                  : "bg-muted text-muted-foreground"
            )}
          >
            {index < step ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
          </span>
          {label}
        </div>
      ))}
    </div>
  );
}

function ImportAnalysisReview({
  analysis,
  fieldEdits,
  onFieldEditsChange,
  reviewAnswers,
  onReviewAnswersChange,
  onBack,
  onContinue,
  onOpenManual,
  companyResearchLifecycle,
  onRetryCompanyResearch,
}: {
  analysis: AiJobPostImportAnalysis;
  fieldEdits: ImportFieldEdits;
  onFieldEditsChange: React.Dispatch<React.SetStateAction<ImportFieldEdits>>;
  reviewAnswers: ImportReviewAnswers;
  onReviewAnswersChange: React.Dispatch<React.SetStateAction<ImportReviewAnswers>>;
  onBack: () => void;
  onContinue: () => void;
  onOpenManual: () => void;
  companyResearchLifecycle: CompanyResearchLifecycle;
  onRetryCompanyResearch: () => void;
}) {
  const updateFieldEdit = (key: string, edit: ImportFieldEdit) => {
    onFieldEditsChange((current) => ({ ...current, [key]: edit }));
  };
  const inlineSuggestions = React.useMemo(
    () => buildInlineFieldSuggestions(analysis, fieldEdits),
    [analysis, fieldEdits]
  );
  const applyAllCompanySuggestions = () => {
    for (const key of [
      "company.name",
      "company.sector",
      "company.productContext",
      "company.companyDescription",
    ]) {
      const suggestion = inlineSuggestions[key];
      if (!suggestion?.suggestedValue?.trim()) continue;
      updateFieldEdit(key, {
        status: "edited",
        value: suggestion.suggestedValue,
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-4">
        <CompanyResearchStatusBar
          analysis={analysis}
          lifecycle={companyResearchLifecycle}
          inlineSuggestionCount={Object.keys(inlineSuggestions).length}
          onRetry={onRetryCompanyResearch}
          onApplyAll={applyAllCompanySuggestions}
        />
        <ImportCategory
          title="Firma / ürün bağlamı"
          rows={[
            editableRow("company.name", "Firma", analysis.company.name, "text"),
            editableRow("company.sector", "Sektör", analysis.company.sector, "text"),
            editableRow(
              "company.productContext",
              "Ürün tipi",
              analysis.company.productContext,
              "text"
            ),
            editableRow(
              "company.companyDescription",
              "Firma açıklaması",
              analysis.company.companyDescription,
              "textarea"
            ),
            editableRow(
              "company.cultureSignals",
              "Kültür sinyalleri",
              analysis.company.cultureSignals,
              "list"
            ),
          ]}
          fieldEdits={fieldEdits}
          onFieldEditChange={updateFieldEdit}
          inlineSuggestions={inlineSuggestions}
        />
        <ImportCategory
          title="Rol bilgisi"
          rows={[
            editableRow("role.title", "Rol", analysis.role.title, "text"),
            editableRow("role.family", "Rol ailesi", analysis.role.family, "select", [
              ...ROLE_FAMILIES,
            ]),
            editableRow(
              "role.specialization",
              "Alt uzmanlık",
              analysis.role.specialization,
              "text"
            ),
            editableRow("role.seniority", "Kıdem", analysis.role.seniority, "select", [
              "Junior",
              "Junior+",
              "Mid'e yakın",
              "Mid",
              "Emin değilim",
            ]),
            editableRow("role.summary", "Rol özeti", analysis.role.summary, "textarea"),
            editableRow(
              "role.successExpectation",
              "Başarı beklentisi",
              analysis.role.successExpectation,
              "textarea"
            ),
          ]}
          fieldEdits={fieldEdits}
          onFieldEditChange={updateFieldEdit}
        />
        <ImportCategory
          title="Sorumluluklar ve yetkinlikler"
          rows={[
            editableRow(
              "responsibilities",
              "Sorumluluklar",
              analysis.responsibilities,
              "list"
            ),
            editableRow(
              "requiredQualifications",
              "Zorunlu yetkinlikler",
              analysis.requiredQualifications,
              "list"
            ),
            editableRow(
              "preferredQualifications",
              "Tercih edilen yetkinlikler",
              analysis.preferredQualifications,
              "list"
            ),
            editableRow("technologies", "Teknolojiler", analysis.technologies, "list"),
          ]}
          fieldEdits={fieldEdits}
          onFieldEditChange={updateFieldEdit}
        />
        <ImportCategory
          title="Dil / İngilizce"
          rows={[
            editableRow(
              "language.englishRequired",
              "İngilizce modülü",
              analysis.language.englishRequired,
              "select",
              [
                "Aç",
                "Sadece raporda öneri olarak göster",
                "Kapalı kalsın",
                "Formda karar vereceğim",
              ]
            ),
            editableRow(
              "language.englishUseCases",
              "İngilizce kullanım alanları",
              analysis.language.englishUseCases,
              "list"
            ),
            editableRow(
              "language.recommendedIntensity",
              "Önerilen yoğunluk",
              analysis.language.recommendedIntensity,
              "select",
              ["SHORT", "STANDARD", "STRONG"]
            ),
          ]}
          fieldEdits={fieldEdits}
          onFieldEditChange={updateFieldEdit}
        />
        <ImportPracticalHiringReview
          analysis={analysis}
          fieldEdits={fieldEdits}
          onFieldEditChange={updateFieldEdit}
          reviewAnswers={reviewAnswers}
          onReviewAnswersChange={onReviewAnswersChange}
        />
        <TransferApprovalQuestions
          analysis={analysis}
          reviewAnswers={reviewAnswers}
          onReviewAnswersChange={onReviewAnswersChange}
        />
        <EvaluationPlanInfoCard />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
        <Button type="button" variant="outline" onClick={onBack}>
          Geri dön ve metni düzenle
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" onClick={onOpenManual}>
            Manuel formu aç
          </Button>
          <Button type="button" onClick={onContinue}>
            Forma aktarım / onay
          </Button>
        </div>
      </div>
    </div>
  );
}

function ImportTransferReview({
  analysis,
  fieldEdits,
  reviewAnswers,
  onReviewAnswersChange,
  onBack,
  onApply,
  onOpenManual,
  companyResearchLifecycle,
  onRetryCompanyResearch,
}: {
  analysis: AiJobPostImportAnalysis;
  fieldEdits: ImportFieldEdits;
  reviewAnswers: ImportReviewAnswers;
  onReviewAnswersChange: React.Dispatch<React.SetStateAction<ImportReviewAnswers>>;
  onBack: () => void;
  onApply: () => void;
  onOpenManual: () => void;
  companyResearchLifecycle: CompanyResearchLifecycle;
  onRetryCompanyResearch: () => void;
}) {
  const edited = buildEditedImportValues(analysis, fieldEdits);
  const transferSummary = buildImportTransferSummary(
    analysis,
    fieldEdits,
    reviewAnswers
  );
  const rows: Array<[string, string | undefined]> = [
    ["Firma", edited.companyName ?? analysis.prefill.companyName],
    ["Sektör", transferSectorDisplay(analysis, edited)],
    ["Ürün tipi", edited.productType ?? analysis.prefill.productType],
    ["Rol", edited.jobTitle ?? analysis.prefill.jobTitle],
    ["Rol ailesi", edited.roleFamily ?? analysis.prefill.roleFamily],
    [
      "Alt uzmanlık",
      edited.roleSpecialization ?? analysis.role.specialization.value ?? undefined,
    ],
    ["Kıdem", edited.seniority ?? analysis.prefill.seniority],
    ["Teknolojiler", edited.techStackText ?? analysis.prefill.techStackText],
    [
      "Zorunlu yetkinlikler",
      edited.mustHaveSkillsText ?? analysis.prefill.mustHaveSkillsText,
    ],
    [
      "Tercih edilenler",
      edited.niceToHaveSkillsText ?? analysis.prefill.niceToHaveSkillsText,
    ],
  ];
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h3 className="text-base font-semibold text-foreground">
          Forma aktarım / onay
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Bu ekranda yeni bilgi girmiyorsunuz. Düzenlemek istediğiniz bir alan
          varsa NEDA ön analiz ekranına geri dönün. Bu bilgilerle devam
          ettiğinizde mevcut ilan hazırlama formu doldurulmuş şekilde açılır.
        </p>
      </div>
      {analysis.warnings.companyMismatchWarnings.length ? (
        <div className="rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-950 dark:text-amber-200">
          {analysis.warnings.companyMismatchWarnings[0]}
        </div>
      ) : null}
      <CompanyResearchStatusBar
        analysis={analysis}
        lifecycle={companyResearchLifecycle}
        inlineSuggestionCount={0}
        onRetry={onRetryCompanyResearch}
        onApplyAll={() => undefined}
      />
      <ImportContextOverridePanel
        analysis={analysis}
        reviewAnswers={reviewAnswers}
        onReviewAnswersChange={onReviewAnswersChange}
      />
      <div className="grid gap-2 md:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-md border border-border p-3">
            <div className="text-xs font-semibold text-muted-foreground">{label}</div>
            <div className="mt-1 text-sm font-medium text-foreground">
          {value?.trim() || "Eksik"}
            </div>
          </div>
        ))}
      </div>
      <ImportTransferSummary groups={transferSummary} />
      <ScenarioSuggestionPanel analysis={analysis} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onBack}>
          Geri dön ve düzenle
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" onClick={onOpenManual}>
            Manuel formu aç
          </Button>
          <Button type="button" onClick={onApply}>
            Bu bilgilerle forma geç
          </Button>
        </div>
      </div>
    </div>
  );
}

function ImportContextOverridePanel({
  analysis,
  reviewAnswers,
  onReviewAnswersChange,
}: {
  analysis: AiJobPostImportAnalysis;
  reviewAnswers: ImportReviewAnswers;
  onReviewAnswersChange: React.Dispatch<React.SetStateAction<ImportReviewAnswers>>;
}) {
  const context = analysis.importContext;
  if (
    !context.canUseImportedContextOverride ||
    !context.companyNameMismatch ||
    !context.importedCompanyName
  ) {
    return null;
  }

  const checked =
    reviewAnswers.useImportedContextOverride ??
    context.useImportedContextByDefault;

  return (
    <div className="rounded-md border border-blue-200 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/40 p-3 text-sm text-blue-950 dark:text-blue-200">
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) =>
            onReviewAnswersChange((current) => ({
              ...current,
              useImportedContextOverride: event.target.checked,
            }))
          }
          className="mt-1 h-4 w-4 shrink-0 accent-foreground"
        />
        <span>
          <span className="block font-semibold">
            İlan metnindeki firma bağlamını analiz ve senaryolarda kullan
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-blue-900 dark:text-blue-300/80">
            Hesap sahibi {context.accountCompanyName ?? "mevcut firma"} olarak
            kalır. Yalnızca bu ilan analizinin firma/sektör bağlamında{" "}
            {context.importedCompanyName} bilgileri kullanılır.
          </span>
        </span>
      </label>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded border border-blue-100 dark:border-blue-900/50 bg-card/70 p-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">
            Demo analiz bağlamı
          </p>
          <p className="mt-1 text-xs font-medium">
            {context.importedCompanyName} ·{" "}
            {context.originalSectorLabel || context.canonicalSector || "Sektör yok"}
          </p>
        </div>
        <div className="rounded border border-blue-100 dark:border-blue-900/50 bg-card/70 p-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">
            Hesap sahibi
          </p>
          <p className="mt-1 text-xs font-medium">
            {context.accountCompanyName ?? "Mevcut firma hesabı"}
          </p>
        </div>
      </div>
    </div>
  );
}

function CompanyResearchStatusBar({
  analysis,
  lifecycle,
  inlineSuggestionCount,
  onRetry,
  onApplyAll,
}: {
  analysis: AiJobPostImportAnalysis;
  lifecycle: CompanyResearchLifecycle;
  inlineSuggestionCount: number;
  onRetry: () => void;
  onApplyAll: () => void;
}) {
  const research = analysis.companyResearch;
  const derived = researchLifecycleFromAnalysis(analysis);
  const effectiveLifecycle =
    lifecycle.status === "idle" ? derived : lifecycle;
  if (
    effectiveLifecycle.status === "idle" &&
    !research &&
    inlineSuggestionCount === 0
  ) {
    return null;
  }

  const statusMeta = companyResearchStatusMeta(effectiveLifecycle, research);
  const canApplyAll =
    effectiveLifecycle.status === "success" && inlineSuggestionCount > 0;
  const canRetry = ["failed", "skipped", "incompatible"].includes(
    effectiveLifecycle.status
  );

  return (
    <div
      className={cn(
        "rounded-xl border p-3 text-sm",
        statusMeta.tone === "green"
          ? "border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-100"
          : statusMeta.tone === "amber"
            ? "border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
            : "border-blue-200 bg-blue-50/70 text-blue-950 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-100"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {effectiveLifecycle.status === "running" ||
          effectiveLifecycle.status === "queued" ? (
            <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
          ) : effectiveLifecycle.status === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : effectiveLifecycle.status === "failed" ||
            effectiveLifecycle.status === "incompatible" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-semibold">{statusMeta.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed opacity-85">
              {statusMeta.description}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canApplyAll ? (
            <Button type="button" size="sm" variant="outline" onClick={onApplyAll}>
              Tüm firma önerilerini uygula
            </Button>
          ) : null}
          {canRetry ? (
            <Button type="button" size="sm" variant="outline" onClick={onRetry}>
              Firma araştırmasını yeniden yap
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CompanyResearchSummaryCard({
  analysis,
  compact = false,
  fieldEdits,
  onFieldEditChange,
}: {
  analysis: AiJobPostImportAnalysis;
  compact?: boolean;
  fieldEdits?: ImportFieldEdits;
  onFieldEditChange?: (key: string, edit: ImportFieldEdit) => void;
}) {
  void compact;
  void fieldEdits;
  void onFieldEditChange;
  const lifecycle = researchLifecycleFromAnalysis(analysis);
  return (
    <CompanyResearchStatusBar
      analysis={analysis}
      lifecycle={lifecycle}
      inlineSuggestionCount={0}
      onRetry={() => undefined}
      onApplyAll={() => undefined}
    />
  );
}

function DeprecatedCompanyResearchSummaryCard({
  analysis,
  compact = false,
  fieldEdits,
  onFieldEditChange,
}: {
  analysis: AiJobPostImportAnalysis;
  compact?: boolean;
  fieldEdits?: ImportFieldEdits;
  onFieldEditChange?: (key: string, edit: ImportFieldEdit) => void;
}) {
  const currentAnalysisId = analysis.aiDraft?.analysisRunId;
  const currentCompanyName =
    (fieldEdits?.["company.name"]
      ? stringFromImportEditValue(fieldEdits["company.name"].value)
      : "") ||
    analysis.company.name.value ||
    analysis.prefill.companyName ||
    analysis.importContext.importedCompanyName ||
    "";
  const rawResearch = analysis.companyResearch;
  const analysisIdMatches =
    !rawResearch?.jobAnalysisId ||
    !currentAnalysisId ||
    rawResearch.jobAnalysisId === currentAnalysisId;
  const compatibleResearch =
    rawResearch && analysisIdMatches
      ? ensureResearchCompatibility(currentCompanyName, rawResearch)
      : null;
  const isCompatibleResearch =
    compatibleResearch &&
    compatibleResearch.compatibilityStatus !== "incompatible" &&
    isResearchCompatibleWithCurrentCompany(currentCompanyName, compatibleResearch);
  const research = isCompatibleResearch ? compatibleResearch : null;
  const reconciled =
    isCompatibleResearch &&
    (!analysis.reconciledContext?.jobAnalysisId ||
      !currentAnalysisId ||
      analysis.reconciledContext.jobAnalysisId === currentAnalysisId) &&
    analysis.reconciledContext?.compatibilityStatus !== "incompatible"
      ? analysis.reconciledContext
      : null;
  const [showSources, setShowSources] = React.useState(false);
  const [expandedField, setExpandedField] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" &&
      rawResearch &&
      (!analysisIdMatches || !isCompatibleResearch)
    ) {
      console.warn(
        "Skipped incompatible company research",
        `current=${currentCompanyName || "unknown"}`,
        `research=${rawResearch.companyNameCanonical || rawResearch.companyNameInput || "unknown"}`
      );
    }
  }, [analysisIdMatches, currentCompanyName, isCompatibleResearch, rawResearch]);
  if (rawResearch && !research) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-amber-700 dark:text-amber-300" />
          <p className="font-semibold">Firma araştırması yapılmadı</p>
        </div>
        <p className="mt-2 text-sm leading-relaxed">
          Önceki firma araştırması bu analizle eşleşmediği için yok sayıldı.
          Güncel firma kimliği bulunursa yeni araştırma başlatılır; bulunamazsa
          durum nedeni ayrıca gösterilir.
        </p>
      </div>
    );
  }
  if (!research && !reconciled) return null;

  const statusLabel =
    research?.status === "success"
      ? "Araştırma tamamlandı"
      : research?.status === "failed"
        ? "Araştırma tamamlanamadı"
        : "Araştırma atlandı";
  const statusIcon =
    research?.status === "success" ? (
      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
    ) : research?.status === "failed" ? (
      <AlertTriangle className="h-4 w-4 text-amber-600" />
    ) : (
      <Info className="h-4 w-4 text-blue-600" />
    );
  const suggestions =
    reconciled?.fieldSuggestions.filter((item) => item.suggestedValue?.trim()) ??
    [];
  const guardrails = reconciled?.scenarioGuardrails ?? [];
  const resolutions = reconciled?.fieldResolutions ?? [];
  const companyResolutions = resolutions.filter((item) =>
    [
      "companyName",
      "sector",
      "productType",
      "targetUsers",
      "companyDescription",
      "realWorkProblem",
    ].includes(item.field)
  );
  const canApplyRecommended = Boolean(onFieldEditChange && companyResolutions.length);

  const applyResolution = (
    resolution: FieldResolution,
    optionLabel: FieldResolution["recommendedOption"]
  ) => {
    const option = resolution.options.find((item) => item.label === optionLabel);
    if (!option || !onFieldEditChange) return;
    const key = importFieldKeyForResolution(resolution.field);
    if (!key) return;
    onFieldEditChange(key, {
      status: "edited",
      value: option.value,
    });
  };

  const applyRecommendedCompanyContext = () => {
    if (!onFieldEditChange) return;
    for (const resolution of companyResolutions) {
      if (resolution.field === "realWorkProblem") continue;
      applyResolution(resolution, resolution.recommendedOption);
    }
  };

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {statusIcon}
          <div>
            <p className="font-semibold">Şirket araştırması ve bağlam uzlaştırma</p>
            <p className="mt-0.5 text-xs text-blue-800 dark:text-blue-200/80">
              {statusLabel}
              {research?.confidence ? ` · Güven: ${confidenceLabelTr(research.confidence)}` : ""}
              {reconciled?.roleContextType
                ? ` · Rol bağlamı: ${roleContextTypeLabel(reconciled.roleContextType)}`
                : ""}
            </p>
          </div>
        </div>
        {research?.employerType ? (
          <Badge variant="outline" className="bg-card/70">
            {employerTypeLabel(research.employerType)}
          </Badge>
        ) : null}
      </div>

      {research?.companySummary ? (
        <p className="mt-3 text-sm leading-relaxed">
          {research.companySummary}
        </p>
      ) : research?.uncertaintyNotes.length ? (
        <p className="mt-3 text-sm leading-relaxed">
          {research.uncertaintyNotes[0]}
        </p>
      ) : null}

      {!compact && companyResolutions.length ? (
        <div className="mt-4 rounded-lg border border-blue-100 bg-card/75 p-3 dark:border-blue-900/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Alan içi araştırma önerileri
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Şirket alanları için araştırma, teknik rol alanları için ilan metni
                kaynak kabul edilir.
              </p>
            </div>
            {canApplyRecommended ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={applyRecommendedCompanyContext}
              >
                Önerilen firma bağlamını uygula
              </Button>
            ) : null}
          </div>
          <div className="mt-3 grid gap-2">
            {companyResolutions.map((resolution) => (
              <FieldResolutionCard
                key={resolution.field}
                resolution={resolution}
                edit={fieldEdits?.[importFieldKeyForResolution(resolution.field) ?? ""]}
                canApply={Boolean(importFieldKeyForResolution(resolution.field))}
                expanded={expandedField === resolution.field}
                onToggleExpanded={() =>
                  setExpandedField((current) =>
                    current === resolution.field ? null : resolution.field
                  )
                }
                onUseOption={(optionLabel) => applyResolution(resolution, optionLabel)}
              />
            ))}
          </div>
        </div>
      ) : null}

      {!compact && suggestions.length ? (
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {suggestions.slice(0, 4).map((item) => (
            <div
              key={`${item.field}-${item.suggestedValue}`}
              className="rounded-md border border-blue-100 bg-card/80 p-2 dark:border-blue-900/50"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">
                {fieldSuggestionLabel(item.field)}
              </div>
              <div className="mt-1 text-xs font-medium">
                {item.suggestedValue}
              </div>
              <div className="mt-1 text-[11px] text-blue-700 dark:text-blue-300/80">
                {item.shouldAutoApply
                  ? "Boş alanlarda öneri olarak kullanılabilir."
                  : "Kullanıcı onayı olmadan mevcut değeri ezmez."}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {!compact && guardrails.length ? (
        <div className="mt-3 rounded-md border border-blue-100 bg-card/70 p-2 dark:border-blue-900/50">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">
            Senaryo güvenlik sınırları
          </div>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed">
            {guardrails.slice(0, 3).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {!compact && research?.sources.length ? (
        <div className="mt-3 rounded-md border border-blue-100 bg-card/70 p-2 dark:border-blue-900/50">
          <button
            type="button"
            className="text-xs font-semibold text-blue-800 underline-offset-2 hover:underline dark:text-blue-300"
            onClick={() => setShowSources((current) => !current)}
          >
            {showSources ? "Kaynakları gizle" : "Kaynakları göster"}
          </button>
          {showSources ? (
            <div className="mt-2 grid gap-2">
              {research.sources.slice(0, 5).map((source) => (
                <div
                  key={source.url}
                  className="rounded border border-blue-100 bg-card p-2 text-xs dark:border-blue-900/50"
                >
                  <div className="font-semibold text-foreground">
                    {source.title || source.domain}
                  </div>
                  <div className="mt-0.5 text-muted-foreground">
                    {source.domain} · {sourceTypeLabel(source.sourceType)} · Güven:{" "}
                    {confidenceLabelTr(source.confidence)}
                  </div>
                  {source.evidenceFor.length ? (
                    <div className="mt-1 text-blue-800 dark:text-blue-300">
                      Desteklediği alanlar: {source.evidenceFor.join(", ")}
                    </div>
                  ) : null}
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-blue-700 underline-offset-2 hover:underline dark:text-blue-300"
                  >
                    Kaynağı aç
                  </a>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function confidenceLabelTr(confidence: CompanyResearchResult["confidence"]) {
  if (confidence === "high") return "yüksek";
  if (confidence === "medium") return "orta";
  return "düşük";
}

function FieldResolutionCard({
  resolution,
  edit,
  canApply,
  expanded,
  onToggleExpanded,
  onUseOption,
}: {
  resolution: FieldResolution;
  edit?: ImportFieldEdit;
  canApply: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onUseOption: (option: FieldResolution["recommendedOption"]) => void;
}) {
  const recommended = resolution.options.find(
    (option) => option.label === resolution.recommendedOption
  );
  const currentValue = edit
    ? stringFromImportEditValue(edit.value)
    : resolution.currentValue ?? "";
  const showExpanded =
    expanded ||
    resolution.conflictSeverity !== "none" ||
    resolution.recommendedOption === "manual";

  return (
    <div className="rounded-md border border-blue-100 bg-card p-3 dark:border-blue-900/50">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              {fieldResolutionLabel(resolution.field)}
            </span>
            {resolution.conflictSeverity !== "none" ? (
              <Badge variant="outline" className="bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                Onay gerekli
              </Badge>
            ) : null}
            {recommended ? (
              <Badge variant="outline">
                NEDA önerisi: {shortSourceLabel(recommended.label)}
              </Badge>
            ) : null}
          </div>
          <div className="mt-1 text-sm">
            <span className="font-semibold text-foreground">
              Mevcut:
            </span>{" "}
            {currentValue || "Eksik"}
          </div>
          {recommended ? (
            <div className="mt-1 text-sm">
              <span className="font-semibold text-foreground">
                Önerilen:
              </span>{" "}
              {recommended.value}
            </div>
          ) : null}
          <div className="mt-1 text-[11px] text-muted-foreground">
            Kaynak: {recommended?.displayLabel ?? "Belirsiz"} · Güven:{" "}
            {recommended ? confidenceLabelTr(recommended.confidence) : "düşük"}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {recommended && canApply ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onUseOption(recommended.label)}
            >
              Onayla
            </Button>
          ) : null}
          <Button type="button" size="sm" variant="ghost" onClick={onToggleExpanded}>
            Alternatifleri gör
          </Button>
        </div>
      </div>

      {showExpanded ? (
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {resolution.options.map((option) => (
            <div
              key={`${resolution.field}-${option.label}`}
              className="rounded border border-border bg-muted p-2 text-b4"
            >
              <div className="font-semibold text-foreground">
                {option.label === "job_text"
                  ? "A) İlan metninden"
                  : option.label === "company_research"
                    ? "B) Firma araştırmasından"
                    : option.label === "reconciled"
                      ? "B) NEDA uzlaştırması"
                      : "C) Kendim yazacağım"}
              </div>
              <div className="mt-1 leading-relaxed">{option.value}</div>
              {option.sourceSummary ? (
                <div className="mt-1 text-muted-foreground">
                  Kaynak: {option.sourceSummary}
                </div>
              ) : null}
              {canApply ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="mt-2 h-7 px-2"
                  onClick={() => onUseOption(option.label)}
                >
                  {option.label === "job_text"
                    ? "A’yı kullan"
                    : option.label === "company_research"
                      ? "B’yi kullan"
                      : option.label === "reconciled"
                        ? "NEDA önerisini kullan"
                        : "Kendim yazacağım"}
                </Button>
              ) : null}
            </div>
          ))}
          <div className="rounded border border-border bg-muted p-2 text-b4">
            <div className="font-semibold text-foreground">
              C) Kendim yazacağım
            </div>
            <div className="mt-1 text-muted-foreground">
              Bu alanı aşağıdaki form satırındaki “Düzenle” ile elle
              değiştirebilirsin.
            </div>
          </div>
          <div className="md:col-span-3 rounded border border-blue-100 bg-blue-50/70 p-2 text-xs text-blue-950 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-100">
            <span className="font-semibold">NEDA nedeni:</span>{" "}
            {resolution.recommendationReason}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function importFieldKeyForResolution(field: FieldResolution["field"]) {
  const map: Partial<Record<FieldResolution["field"], string>> = {
    companyName: "company.name",
    sector: "company.sector",
    productType: "company.productContext",
    companyDescription: "company.companyDescription",
  };
  return map[field];
}

function fieldResolutionLabel(field: FieldResolution["field"]) {
  const labels: Record<FieldResolution["field"], string> = {
    companyName: "Firma",
    sector: "Sektör",
    productType: "Ürün tipi",
    targetUsers: "Hedef kullanıcılar",
    companyDescription: "Firma açıklaması",
    realWorkProblem: "Gerçek iş problemi",
    role: "Rol",
    roleFamily: "Rol ailesi",
    subSpecialization: "Alt uzmanlık",
    seniority: "Kıdem",
    roleSummary: "Rol özeti",
    successExpectation: "Başarı beklentisi",
    responsibilities: "Sorumluluklar",
    requiredSkills: "Zorunlu yetkinlikler",
    preferredSkills: "Tercih edilenler",
    technologies: "Teknolojiler",
  };
  return labels[field];
}

function shortSourceLabel(label: FieldResolution["recommendedOption"]) {
  if (label === "job_text") return "A";
  if (label === "company_research") return "B";
  if (label === "reconciled") return "Uzlaştırma";
  return "Manuel";
}

function employerTypeLabel(type: CompanyResearchResult["employerType"]) {
  const labels: Record<CompanyResearchResult["employerType"], string> = {
    direct_employer: "Doğrudan işveren",
    staffing_recruiting: "Staffing / recruiting",
    job_board_or_marketplace: "İş platformu / marketplace",
    agency_or_consultancy: "Ajans / danışmanlık",
    unknown: "Belirsiz",
  };
  return labels[type];
}

function roleContextTypeLabel(type: ReconciledJobContext["roleContextType"]) {
  const labels: Record<ReconciledJobContext["roleContextType"], string> = {
    own_company_product: "kendi ürünü",
    client_role: "müşteri/client rolü",
    staffing_or_marketplace_role: "platform/staffing ayrımı gerekli",
    domain_unknown: "domain belirsiz",
  };
  return labels[type];
}

function fieldSuggestionLabel(
  field: ReconciledJobContext["fieldSuggestions"][number]["field"]
) {
  const labels: Record<
    ReconciledJobContext["fieldSuggestions"][number]["field"],
    string
  > = {
    sector: "Sektör",
    productType: "Ürün tipi",
    targetUsers: "Hedef kullanıcılar",
    companyDescription: "Firma açıklaması",
    realWorkProblem: "Gerçek iş problemi",
    roleSummary: "Rol özeti",
  };
  return labels[field];
}

function sourceTypeLabel(sourceType: CompanyResearchResult["sources"][number]["sourceType"]) {
  const labels: Record<CompanyResearchResult["sources"][number]["sourceType"], string> = {
    official_website: "Resmi web sitesi",
    linkedin: "LinkedIn",
    company_profile: "Şirket profili",
    news: "Haber",
    job_board: "İş ilanı platformu",
    other: "Diğer",
  };
  return labels[sourceType];
}

function researchLifecycleFromAnalysis(
  analysis: AiJobPostImportAnalysis | null
): CompanyResearchLifecycle {
  const research = analysis?.companyResearch;
  if (!analysis || !research) return { status: "idle" };
  if (research.compatibilityStatus === "incompatible") {
    return {
      status: "incompatible",
      companyName: research.companyNameInput,
      reason: research.compatibilityReason ?? "company_identity_mismatch",
    };
  }
  if (research.status === "success") {
    return {
      status: "success",
      companyName: research.companyNameCanonical ?? research.companyNameInput,
    };
  }
  if (research.status === "failed") {
    return {
      status: "failed",
      companyName: research.companyNameInput,
      reason: research.errorMessage ?? "provider_error",
    };
  }
  return {
    status: "skipped",
    companyName: research.companyNameInput,
    reason: research.uncertaintyNotes[0] ?? "no_reliable_sources",
  };
}

function companyResearchStatusMeta(
  lifecycle: CompanyResearchLifecycle,
  research?: CompanyResearchResult
) {
  if (lifecycle.status === "running" || lifecycle.status === "queued") {
    return {
      tone: "blue" as const,
      title:
        lifecycle.staleRejected || lifecycle.reason === "stale_rejected_refresh"
          ? "Önceki firma araştırması yok sayıldı"
          : "Firma araştırılıyor",
      description: lifecycle.companyName
        ? lifecycle.staleRejected || lifecycle.reason === "stale_rejected_refresh"
          ? `${lifecycle.companyName} için yeni firma araştırması yapılıyor.`
          : `Firma araştırılıyor: ${lifecycle.companyName}`
        : "Firma kimliği çözülüyor ve araştırma hazırlanıyor.",
    };
  }
  if (lifecycle.status === "success") {
    return {
      tone: "green" as const,
      title: "Firma araştırması tamamlandı",
      description: [
        research?.confidence ? `Güven: ${confidenceLabelTr(research.confidence)}` : null,
        "Öneriler ilgili alanların içinde gösteriliyor.",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  }
  if (lifecycle.status === "stale_rejected") {
    return {
      tone: "amber" as const,
      title: "Önceki firma araştırması bu analizle eşleşmedi",
      description:
        "Stale araştırma gizlendi. Güncel firma kimliği bulunursa yeni araştırma başlatılacak.",
    };
  }
  if (lifecycle.status === "skipped") {
    return {
      tone: "amber" as const,
      title: "Firma araştırması yapılamadı",
      description: companyResearchReasonLabel(lifecycle.reason),
    };
  }
  if (lifecycle.status === "failed") {
    return {
      tone: "amber" as const,
      title: "Firma araştırması tamamlanamadı",
      description: companyResearchReasonLabel(lifecycle.reason),
    };
  }
  if (lifecycle.status === "incompatible") {
    return {
      tone: "amber" as const,
      title: "Firma araştırması uyumsuz bulundu",
      description:
        "Önceki araştırma bu analizle eşleşmediği için alanlarda gösterilmiyor.",
    };
  }
  return {
    tone: "blue" as const,
    title: "Firma araştırması bekliyor",
    description: "İlan analizi tamamlanınca firma araştırması durumu burada görünür.",
  };
}

function companyResearchReasonLabel(reason?: string) {
  if (!reason) return "Güvenilir firma araştırması üretilemedi.";
  if (/missing_company_identity|identity is missing|too generic/i.test(reason)) {
    return "Firma adı net değil. Firma alanını düzenleyip tekrar deneyin.";
  }
  if (/api key|not configured|research_not_configured/i.test(reason)) {
    return "Firma araştırması yapılandırılmamış. API ayarlarını kontrol edin.";
  }
  if (/timeout/i.test(reason)) return "Firma araştırması zaman aşımına uğradı.";
  if (/mismatch|incompatible/i.test(reason)) {
    return "Araştırma sonucu güncel firma kimliğiyle eşleşmedi.";
  }
  return reason;
}

function buildInlineFieldSuggestions(
  analysis: AiJobPostImportAnalysis,
  fieldEdits: ImportFieldEdits
): Record<string, InlineFieldSuggestion> {
  const currentCompanyName =
    stringFromImportEditValue(fieldEdits["company.name"]?.value) ||
    analysis.company.name.value ||
    analysis.prefill.companyName ||
    analysis.importContext.importedCompanyName ||
    "";
  const rawResearch = analysis.companyResearch;
  const currentAnalysisId = analysis.aiDraft?.analysisRunId;
  const research =
    rawResearch &&
    (!rawResearch.jobAnalysisId ||
      !currentAnalysisId ||
      rawResearch.jobAnalysisId === currentAnalysisId)
      ? ensureResearchCompatibility(currentCompanyName, rawResearch)
      : null;
  const canUseResearch =
    research &&
    research.compatibilityStatus !== "incompatible" &&
    isResearchCompatibleWithCurrentCompany(currentCompanyName, research);
  if (!canUseResearch) return {};

  const reconciled =
    analysis.reconciledContext &&
    (!analysis.reconciledContext.jobAnalysisId ||
      !currentAnalysisId ||
      analysis.reconciledContext.jobAnalysisId === currentAnalysisId) &&
    analysis.reconciledContext.compatibilityStatus !== "incompatible"
      ? analysis.reconciledContext
      : null;
  const suggestions: Record<string, InlineFieldSuggestion> = {};

  for (const resolution of reconciled?.fieldResolutions ?? []) {
    const key = importFieldKeyForResolution(resolution.field);
    if (!key) continue;
    const recommended = resolution.options.find(
      (option) => option.label === resolution.recommendedOption
    );
    if (!recommended || recommended.label === "manual" || !recommended.value.trim()) {
      continue;
    }
    suggestions[key] = {
      field: resolution.field,
      currentValue:
        stringFromImportEditValue(fieldEdits[key]?.value) ||
        resolution.currentValue,
      suggestedValue: recommended.value,
      source:
        recommended.label === "company_research"
          ? "company_research"
          : recommended.label === "reconciled"
            ? "reconciliation"
            : "job_text",
      confidence: recommended.confidence,
      reason: resolution.recommendationReason,
      alternatives: alternativesForResolution(resolution),
      shouldAutoApply: resolution.shouldAutoApply,
      requiresReview:
        !resolution.shouldAutoApply || resolution.conflictSeverity !== "none",
      sources: sourcesForInlineSuggestion(research, resolution.field),
    };
  }

  for (const suggestion of reconciled?.fieldSuggestions ?? []) {
    const key = importFieldKeyForReconciledSuggestion(suggestion.field);
    if (!key || suggestions[key] || !suggestion.suggestedValue?.trim()) continue;
    suggestions[key] = {
      field: fieldResolutionForReconciledSuggestion(suggestion.field),
      currentValue: stringFromImportEditValue(fieldEdits[key]?.value),
      suggestedValue: suggestion.suggestedValue,
      source: suggestion.source,
      confidence: suggestion.confidence,
      reason: suggestion.reason,
      alternatives: {
        companyResearch:
          suggestion.source === "company_research"
            ? suggestion.suggestedValue
            : undefined,
        reconciled:
          suggestion.source === "reconciliation"
            ? suggestion.suggestedValue
            : undefined,
        jobText:
          suggestion.source === "job_text" ? suggestion.suggestedValue : undefined,
      },
      shouldAutoApply: suggestion.shouldAutoApply,
      requiresReview: !suggestion.shouldAutoApply,
      sources: sourcesForInlineSuggestion(
        research,
        fieldResolutionForReconciledSuggestion(suggestion.field)
      ),
    };
  }

  return suggestions;
}

function alternativesForResolution(
  resolution: FieldResolution
): InlineFieldSuggestion["alternatives"] {
  const alternatives: InlineFieldSuggestion["alternatives"] = {};
  for (const option of resolution.options) {
    if (option.label === "job_text") alternatives.jobText = option.value;
    if (option.label === "company_research") {
      alternatives.companyResearch = option.value;
    }
    if (option.label === "reconciled") alternatives.reconciled = option.value;
  }
  return alternatives;
}

function sourcesForInlineSuggestion(
  research: CompanyResearchResult,
  field: FieldResolution["field"]
) {
  const evidenceKeys = new Set([
    field,
    field === "productType" ? "productType" : "",
    field === "companyDescription" ? "companySummary" : "",
    field === "sector" ? "sector" : "",
    field === "targetUsers" ? "targetUsers" : "",
  ].filter(Boolean));
  const fieldSources = research.sources.filter((source) =>
    source.evidenceFor.some((item) => evidenceKeys.has(item))
  );
  return fieldSources;
}

function importFieldKeyForReconciledSuggestion(
  field: ReconciledJobContext["fieldSuggestions"][number]["field"]
) {
  const map: Partial<
    Record<ReconciledJobContext["fieldSuggestions"][number]["field"], string>
  > = {
    sector: "company.sector",
    productType: "company.productContext",
    companyDescription: "company.companyDescription",
  };
  return map[field];
}

function fieldResolutionForReconciledSuggestion(
  field: ReconciledJobContext["fieldSuggestions"][number]["field"]
): FieldResolution["field"] {
  if (field === "productType") return "productType";
  if (field === "companyDescription") return "companyDescription";
  if (field === "targetUsers") return "targetUsers";
  if (field === "realWorkProblem") return "realWorkProblem";
  if (field === "roleSummary") return "roleSummary";
  return "sector";
}

function inlineSuggestionSourceLabel(source: InlineFieldSuggestion["source"]) {
  if (source === "company_research") return "Firma araştırması";
  if (source === "reconciliation") return "NEDA uzlaştırması";
  return "İlan metni";
}

function ImportPracticalHiringReview({
  analysis,
  fieldEdits,
  onFieldEditChange,
  reviewAnswers,
  onReviewAnswersChange,
}: {
  analysis: AiJobPostImportAnalysis;
  fieldEdits: ImportFieldEdits;
  onFieldEditChange: (key: string, edit: ImportFieldEdit) => void;
  reviewAnswers: ImportReviewAnswers;
  onReviewAnswersChange: React.Dispatch<React.SetStateAction<ImportReviewAnswers>>;
}) {
  const salaryError = validateSalaryRange(reviewAnswers.practicalValues);
  const rows: Array<
    ImportEditableRow & {
      missingKey: string;
      description: string;
    }
  > = [
    {
      ...editableRow("practical.location", "Lokasyon", analysis.practical.location, "text"),
      missingKey: "Lokasyon",
      description: "İlan metninde lokasyon açıkça belirtilmemiş.",
    },
    {
      ...editableRow(
        "practical.workModel",
        "Çalışma modeli",
        analysis.practical.workModel,
        "select",
        [...PRACTICAL_WORK_MODELS.filter(Boolean)]
      ),
      missingKey: "Çalışma modeli",
      description: "İlan metninde çalışma modeli açıkça belirtilmemiş.",
    },
    {
      ...editableRow(
        "practical.salaryRange",
        "Maaş aralığı",
        analysis.practical.salaryRange,
        "text"
      ),
      missingKey: "Maaş aralığı",
      description: "İlan metninde maaş aralığı belirtilmemiş.",
    },
    {
      ...editableRow(
        "practical.startDate",
        "Başlama tarihi",
        analysis.practical.startDate,
        "select",
        [...PRACTICAL_START_DATE_TYPES.filter(Boolean)]
      ),
      missingKey: "Başlama tarihi",
      description: "İlan metninde başlama tarihi belirtilmemiş.",
    },
    ...(shouldShowOnCallFieldForAnalysis(analysis)
      ? [
          {
            ...editableRow(
              "practical.onCallOrShift",
              ON_CALL_DISPLAY_LABEL,
              analysis.practical.onCallOrShift,
              "select",
              [...PRACTICAL_ON_CALL_EXPECTATIONS.filter(Boolean)]
            ),
            missingKey: LEGACY_ON_CALL_LABEL,
            description: ON_CALL_DESCRIPTION,
          },
        ]
      : []),
  ];

  const setChoice = (field: string, choice: MissingFieldChoice) => {
    onReviewAnswersChange((current) => ({
      ...current,
      missingChoices: { ...current.missingChoices, [field]: choice },
    }));
  };
  const setPracticalValue = <K extends keyof PracticalFieldValues>(
    key: K,
    value: PracticalFieldValues[K]
  ) => {
    onReviewAnswersChange((current) => ({
      ...current,
      practicalValues: { ...current.practicalValues, [key]: value },
    }));
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          Pratik işe alım bilgileri
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          İlan metninde bulunmayan pratik bilgileri burada doldurabilir veya
          şimdilik boş bırakabilirsiniz. Bu alanlar zorunlu değildir.
        </p>
      </div>
      <div className="mt-3 grid gap-2">
        {rows.map((row) =>
          row.field.confidence === "MISSING" ? (
            <PracticalMissingFieldRow
              key={row.key}
              row={row}
              reviewAnswers={reviewAnswers}
              salaryError={salaryError}
              onChoiceChange={setChoice}
              onValueChange={setPracticalValue}
            />
          ) : (
            <EditableImportFieldRow
              key={row.key}
              row={row}
              edit={fieldEdits[row.key]}
              onEditChange={(edit) => onFieldEditChange(row.key, edit)}
            />
          )
        )}
      </div>
    </div>
  );
}

function ImportTransferSummary({
  groups,
}: {
  groups: Array<{ title: string; items: string[]; tone?: "blue" | "green" | "amber" }>;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted p-4">
      <h3 className="text-sm font-semibold text-foreground">Aktarım özeti</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {groups.map((group) => (
          <div key={group.title} className="rounded-md border border-border bg-card p-3">
            <div className="text-xs font-semibold text-muted-foreground">
              {group.title}
            </div>
            {group.items.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <span
                    key={item}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium",
                      group.tone === "green"
                        ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300"
                        : group.tone === "amber"
                          ? "border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300"
                          : group.tone === "blue"
                            ? "border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300"
                            : "border-border bg-muted text-foreground"
                    )}
                  >
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                Bu grupta alan yok.
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function PracticalMissingFieldRow({
  row,
  reviewAnswers,
  salaryError,
  onChoiceChange,
  onValueChange,
}: {
  row: ImportEditableRow & { missingKey: string; description: string };
  reviewAnswers: ImportReviewAnswers;
  salaryError: string | null;
  onChoiceChange: (field: string, choice: MissingFieldChoice) => void;
  onValueChange: <K extends keyof PracticalFieldValues>(
    key: K,
    value: PracticalFieldValues[K]
  ) => void;
}) {
  const choice = reviewAnswers.missingChoices[row.missingKey];
  const status = getMissingPracticalStatus(row.missingKey, reviewAnswers);

  return (
    <div className="rounded-md border border-border bg-card p-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-muted-foreground">
            {row.label}
          </div>
          <p className="mt-1 text-sm text-foreground">{row.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <MissingPracticalStatusBadge status={status} />
          <Button
            type="button"
            size="sm"
            variant={choice === "leave" ? "outline" : "ghost"}
            onClick={() => onChoiceChange(row.missingKey, "leave")}
          >
            Şimdilik boş bırak
          </Button>
          <Button
            type="button"
            size="sm"
            variant={choice === "fill" ? "outline" : "ghost"}
            onClick={() => onChoiceChange(row.missingKey, "fill")}
          >
            Hemen doldur
          </Button>
        </div>
      </div>
      {choice === "leave" ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Bu alan forma boş aktarılacak; manuel formda daha sonra
          doldurabilirsiniz.
        </p>
      ) : null}
      {shouldShowMissingFieldEditor(reviewAnswers, row.missingKey) ? (
        <MissingFieldEditor
          field={row.missingKey}
          values={reviewAnswers.practicalValues}
          salaryError={salaryError}
          onChange={onValueChange}
        />
      ) : null}
    </div>
  );
}

function MissingPracticalStatusBadge({
  status,
}: {
  status: "missing" | "left_empty" | "filled";
}) {
  const meta =
    status === "filled"
      ? {
          label: "Firma doldurdu",
          className: "border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
        }
      : status === "left_empty"
        ? {
            label: "Şimdilik boş bırakıldı",
            className: "border-border bg-muted text-foreground",
          }
        : {
            label: "Eksik",
            className: "border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300",
          };

  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

function TransferApprovalQuestions({
  analysis,
  reviewAnswers,
  onReviewAnswersChange,
}: {
  analysis: AiJobPostImportAnalysis;
  reviewAnswers: ImportReviewAnswers;
  onReviewAnswersChange: React.Dispatch<React.SetStateAction<ImportReviewAnswers>>;
}) {
  const scenarioOptions = analysis.nedaSuggestions.scenarioDomains.value ?? [];
  const customScenarioOption = "Kendi odak notumu yazacağım";
  const askSeniority = analysis.role.seniority.needsHumanReview;
  const askHaRequirement = shouldAskHaRequirement(analysis);
  const scenarioQuestion = scenarioFocusQuestionCopy(analysis);
  const setAnswer = <K extends keyof ImportReviewAnswers>(
    key: K,
    value: ImportReviewAnswers[K]
  ) => {
    onReviewAnswersChange((current) => ({ ...current, [key]: value }));
  };

  return (
    <section className="rounded-lg border border-border bg-muted p-4">
      <h3 className="text-sm font-semibold text-foreground">
        Onay isteyen bilgiler
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Bu cevaplar form taslağına yardımcı olur; final senaryo kararı yine
        mevcut formda firmaya aittir.
      </p>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {askSeniority ? (
          <ApprovalQuestion
            title="Kıdem seviyesi nasıl yorumlansın?"
            options={[
              ["Junior", "Junior"],
              ["Junior+", "Junior+"],
              ["Mid'e yakın", "Mid'e yakın"],
              [
                "Emin değilim / formda netleştireceğim",
                "Emin değilim / formda netleştireceğim",
              ],
            ]}
            value={reviewAnswers.seniority}
            onChange={(value) =>
              setAnswer("seniority", value as SeniorityReviewValue)
            }
          />
        ) : null}
        {askHaRequirement ? (
          <ApprovalQuestion
            title="Patroni/HA zorunlu mu, öğrenilebilir mi?"
            options={[
              ["required", "Zorunlu"],
              ["learnable", "Öğrenilebilir / temel farkındalık yeterli"],
              ["nice_to_have", "Avantaj sağlar"],
              ["unsure", "Emin değilim"],
            ]}
            value={reviewAnswers.haRequirement}
            onChange={(value) =>
              setAnswer("haRequirement", value as HaRequirementReviewValue)
            }
          />
        ) : null}
        <div className="rounded-md border border-border bg-card p-3">
          <div className="text-xs font-semibold text-muted-foreground">
            {scenarioQuestion.title}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {scenarioQuestion.description}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[...scenarioOptions, customScenarioOption].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setAnswer("scenarioFocus", item)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                  reviewAnswers.scenarioFocus === item
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-muted text-foreground hover:border-border"
                )}
              >
                {item}
              </button>
            ))}
          </div>
          {reviewAnswers.scenarioFocus === customScenarioOption ? (
            <Textarea
              value={reviewAnswers.scenarioFocusCustomNote ?? ""}
              onChange={(event) =>
                setAnswer("scenarioFocusCustomNote", event.target.value)
              }
              rows={3}
              placeholder={scenarioQuestion.placeholder}
              className="mt-3 bg-card"
            />
          ) : null}
        </div>
        <ApprovalQuestion
          title="İngilizce modülü açılsın mı?"
          options={[
            ["enable", "Aç"],
            ["report_only", "Sadece raporda öneri olarak göster"],
            ["disable", "Kapalı kalsın"],
            ["decide_later", "Formda karar vereceğim"],
          ]}
          value={reviewAnswers.englishEnabled}
          onChange={(value) =>
            setAnswer("englishEnabled", value as EnglishModuleReviewValue)
          }
        />
      </div>
    </section>
  );
}

function shouldAskHaRequirement(analysis: AiJobPostImportAnalysis) {
  const text = [
    analysis.role.family.value,
    analysis.role.specialization.value,
    ...(analysis.technologyGroups.primaryTechnologies.value ?? []),
    ...(analysis.technologyGroups.supportingTools.value ?? []),
    ...(analysis.technologyGroups.preferredTechnologies.value ?? []),
    ...(analysis.nedaSuggestions.scenarioDomains.value ?? []),
    ...(analysis.warnings.reviewFields ?? []),
  ].join(" ");
  return /Patroni|HA\b|replication|PgBouncer|HAProxy|Database Administration|DBA/i.test(
    text
  );
}

function scenarioFocusQuestionCopy(analysis: AiJobPostImportAnalysis) {
  const text = [
    analysis.role.family.value,
    analysis.role.specialization.value,
    analysis.role.title.value,
    ...(analysis.technologyGroups.primaryTechnologies.value ?? []),
    ...(analysis.nedaSuggestions.scenarioDomains.value ?? []),
  ].join(" ");

  if (/Game Development|Unity|C#|gameplay|mobile game|profiling/i.test(text)) {
    return {
      title: "Bu rolde hangi oyun geliştirme problemini ölçmek istiyorsunuz?",
      description:
        "NEDA ilan metnindeki Unity/C#, gameplay ve performans sinyallerinden teknik odaklar önerdi. Final senaryo seçimi sonraki form adımında firmaya kalır.",
      placeholder:
        "Örn. Adayın Unity gameplay bug’ını mı, mobil performans profiling yaklaşımını mı daha çok göstermesini istiyoruz?",
    };
  }

  if (/Database Administration|DBA|Patroni|replication|backup|recovery|PostgreSQL/i.test(text)) {
    return {
      title: "Bu rolde hangi veritabanı operasyon problemini ölçmek istiyorsunuz?",
      description:
        "NEDA ilan metnindeki veritabanı operasyon sinyallerinden teknik vaka alanları önerdi. Final senaryo seçimi sonraki form adımında firmaya kalır.",
      placeholder:
        "Örn. Adayın replication lag mi, backup doğrulama mı, monitoring alarmı mı incelemesini istiyoruz?",
    };
  }

  if (/Backend|Java|Spring|REST API|JPA|SQL|NoSQL/i.test(text)) {
    return {
      title: "Bu rolde hangi backend teknik problemini ölçmek istiyorsunuz?",
      description:
        "NEDA ilan metnindeki API, veri erişimi ve test sinyallerinden teknik odaklar önerdi. Final senaryo seçimi sonraki form adımında firmaya kalır.",
      placeholder:
        "Örn. Adayın REST API davranışı, veri erişimi veya exception handling yaklaşımını görmek istiyoruz.",
    };
  }

  if (/Frontend|React|component|responsive|UI|state/i.test(text)) {
    return {
      title: "Bu rolde hangi frontend teknik problemini ölçmek istiyorsunuz?",
      description:
        "NEDA ilan metnindeki UI, veri akışı ve state sinyallerinden teknik odaklar önerdi. Final senaryo seçimi sonraki form adımında firmaya kalır.",
      placeholder:
        "Örn. Adayın API response ve UI state tutarlılığını nasıl ayıracağını görmek istiyoruz.",
    };
  }

  return {
    title: "Bu rolde hangi teknik problemi ölçmek istiyorsunuz?",
    description:
      "NEDA ilan metnindeki mevcut role ve teknoloji sinyallerinden teknik odaklar önerdi. Final senaryo seçimi sonraki form adımında firmaya kalır.",
    placeholder:
      "Örn. Adayın role özgü teknik problemi hangi kanıtlarla ayrıştıracağını görmek istiyoruz.",
  };
}

function MissingFieldEditor({
  field,
  values,
  salaryError,
  onChange,
}: {
  field: string;
  values: PracticalFieldValues;
  salaryError: string | null;
  onChange: <K extends keyof PracticalFieldValues>(
    key: K,
    value: PracticalFieldValues[K]
  ) => void;
}) {
  if (field === "Lokasyon") {
    return (
      <div className="mt-3">
        <Input
          value={values.location ?? ""}
          onChange={(event) => onChange("location", event.target.value)}
          placeholder="Örn. İstanbul, Türkiye"
          className="bg-card"
        />
        <PracticalValueSummary value={values.location} />
      </div>
    );
  }

  if (field === "Çalışma modeli") {
    return (
      <div className="mt-3">
        <Select
          value={values.workModel ?? ""}
          onChange={(event) =>
            onChange("workModel", event.target.value as WorkModelValue)
          }
          className="bg-card"
        >
          <option value="">Seçin</option>
          <option value="onsite">Ofisten / On-site</option>
          <option value="hybrid">Hibrit</option>
          <option value="remote">Uzaktan / Remote</option>
          <option value="unknown">Belirsiz / görüşmede netleşsin</option>
        </Select>
        <PracticalValueSummary value={values.workModel} />
      </div>
    );
  }

  if (field === "Maaş aralığı") {
    const summary = formatSalaryRange(values);
    return (
      <div className="mt-3 space-y-2">
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_120px]">
          <Input
            inputMode="numeric"
            value={values.salaryMin ?? ""}
            onChange={(event) => onChange("salaryMin", event.target.value)}
            placeholder="Minimum"
            className="bg-card"
          />
          <Input
            inputMode="numeric"
            value={values.salaryMax ?? ""}
            onChange={(event) => onChange("salaryMax", event.target.value)}
            placeholder="Maksimum"
            className="bg-card"
          />
          <Select
            value={values.salaryCurrency ?? "TRY"}
            onChange={(event) =>
              onChange(
                "salaryCurrency",
                event.target.value as PracticalFieldValues["salaryCurrency"]
              )
            }
            className="bg-card"
          >
            <option value="TRY">TRY</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="Diğer">Diğer</option>
          </Select>
        </div>
        {salaryError ? (
          <p className="text-xs font-medium text-red-700 dark:text-red-300">{salaryError}</p>
        ) : (
          <PracticalValueSummary
            value={summary ? `Maaş aralığı: ${summary}` : undefined}
          />
        )}
      </div>
    );
  }

  if (field === "Başlama tarihi") {
    return (
      <div className="mt-3 space-y-2">
        <Select
          value={values.availability ?? ""}
          onChange={(event) =>
            onChange("availability", event.target.value as AvailabilityValue)
          }
          className="bg-card"
        >
          <option value="">Seçin</option>
          <option value="Hemen">Hemen</option>
          <option value="2 hafta içinde">2 hafta içinde</option>
          <option value="1 ay içinde">1 ay içinde</option>
          <option value="Tarih seç">Tarih seç</option>
          <option value="Görüşmede netleşsin">Görüşmede netleşsin</option>
        </Select>
        {values.availability === "Tarih seç" ? (
          <Input
            type="date"
            value={values.availabilityDate ?? ""}
            onChange={(event) =>
              onChange("availabilityDate", event.target.value)
            }
            className="bg-card"
          />
        ) : null}
        <PracticalValueSummary
          value={
            values.availability === "Tarih seç"
              ? values.availabilityDate
              : values.availability
          }
        />
      </div>
    );
  }

  if (isOnCallField(field)) {
    return (
      <div className="mt-3">
        <p className="mb-2 text-[11px] leading-relaxed text-amber-900 dark:text-amber-300">
          {ON_CALL_DESCRIPTION}
        </p>
        <Select
          value={values.onCallOrShift ?? ""}
          onChange={(event) =>
            onChange("onCallOrShift", event.target.value as OnCallValue)
          }
          className="bg-card"
        >
          <option value="">Seçin</option>
          <option value="Yok">Yok</option>
          <option value="Var">Var</option>
          <option value="Belirsiz">Belirsiz</option>
          <option value="Görüşmede netleşsin">Görüşmede netleşsin</option>
        </Select>
        <PracticalValueSummary value={values.onCallOrShift} />
      </div>
    );
  }

  return null;
}

function PracticalValueSummary({ value }: { value?: string }) {
  const text = value?.trim();
  if (!text) return null;
  return (
    <p className="mt-1.5 text-[11px] font-medium text-amber-900 dark:text-amber-300">
      Aktarılacak değer: {workModelOptionLabel(text)}
    </p>
  );
}

function ApprovalQuestion({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: Array<[string, string]>;
  value?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="rounded-md border border-border bg-card p-3">
      <div className="text-xs font-semibold text-muted-foreground">{title}</div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map(([optionValue, label]) => (
          <button
            key={optionValue}
            type="button"
            onClick={() => onChange(optionValue)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
              value === optionValue
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-muted text-foreground hover:border-border"
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ImportCategory({
  title,
  rows,
  fieldEdits,
  onFieldEditChange,
  inlineSuggestions = {},
}: {
  title: string;
  rows: ImportEditableRow[];
  fieldEdits: ImportFieldEdits;
  onFieldEditChange: (key: string, edit: ImportFieldEdit) => void;
  inlineSuggestions?: Record<string, InlineFieldSuggestion>;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <div className="mt-3 grid gap-2">
        {rows.map((row) => (
          <EditableImportFieldRow
            key={row.key}
            row={row}
            edit={fieldEdits[row.key]}
            onEditChange={(edit) => onFieldEditChange(row.key, edit)}
            inlineSuggestion={inlineSuggestions[row.key]}
          />
        ))}
      </div>
    </div>
  );
}

function editableRow(
  key: string,
  label: string,
  field: ExtractedField<string | string[] | boolean>,
  editor: ImportFieldEditorKind,
  options?: string[]
): ImportEditableRow {
  return { key, label, field, editor, options };
}

function ImportFieldStatusBadge({
  status,
}: {
  status: ImportFieldVisibleStatus;
}) {
  const meta =
    status === "edited"
      ? {
          label: "Firma düzenledi",
          className: "border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
        }
      : status === "confirmed"
        ? {
            label: "Firma onayladı",
            className: "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
          }
        : status === "review_required"
          ? {
              label: "Onay gerekli",
              className: "border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300",
            }
          : status === "missing"
            ? {
                label: "Eksik",
                className: "border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300",
              }
            : {
                label: "Yüksek güven",
                className: "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
              };

  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

function EditableImportFieldRow({
  row,
  edit,
  onEditChange,
  inlineSuggestion,
}: {
  row: ImportEditableRow;
  edit?: ImportFieldEdit;
  onEditChange: (edit: ImportFieldEdit) => void;
  inlineSuggestion?: InlineFieldSuggestion;
}) {
  const effectiveValue = getImportFieldEditValue(
    edit ? { [row.key]: edit } : {},
    row.key,
    row.field.value
  );
  const status = getImportFieldVisibleStatus(row.field, edit);
  const actions = getImportFieldVisibleActions(row.field, edit);
  const [isEditing, setIsEditing] = React.useState(false);
  const [showAlternatives, setShowAlternatives] = React.useState(false);
  const [showSources, setShowSources] = React.useState(false);
  const [draft, setDraft] = React.useState("");

  const openEditor = () => {
    setDraft(serializeImportFieldValue(effectiveValue));
    setIsEditing(true);
  };
  const saveEdit = () => {
    onEditChange({
      status: "edited",
      value: parseImportFieldDraft(draft, row.editor),
    });
    setIsEditing(false);
  };
  const confirmField = () => {
    onEditChange({ status: "confirmed", value: effectiveValue });
  };
  const applyInlineSuggestion = () => {
    if (!inlineSuggestion?.suggestedValue?.trim()) return;
    onEditChange({
      status: "edited",
      value: parseImportFieldDraft(inlineSuggestion.suggestedValue, row.editor),
    });
  };

  return (
    <div className="rounded-md border border-border bg-card p-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-xs font-semibold text-muted-foreground">
              {row.label}
            </div>
          </div>
          <div className="mt-1 text-sm font-medium text-foreground">
            {formatExtractedValue(effectiveValue)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <ImportFieldStatusBadge status={status} />
          {actions.showConfirm ? (
            <Button type="button" size="sm" variant="outline" onClick={confirmField}>
              Onayla
            </Button>
          ) : null}
          {actions.showEdit ? (
            <Button type="button" size="sm" variant="ghost" onClick={openEditor}>
              Düzenle
            </Button>
          ) : null}
        </div>
      </div>

      {isEditing ? (
        <div className="mt-3 rounded-md border border-border bg-muted p-3">
          <ImportFieldEditor row={row} draft={draft} onDraftChange={setDraft} />
          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setIsEditing(false)}
            >
              Vazgeç
            </Button>
            <Button type="button" size="sm" onClick={saveEdit}>
              Kaydet
            </Button>
          </div>
        </div>
      ) : null}

      {inlineSuggestion?.suggestedValue?.trim() ? (
        <div className="mt-3 rounded-md border border-blue-100 bg-blue-50/70 p-3 text-sm text-blue-950 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-100">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                {inlineSuggestion.source === "company_research"
                  ? "Firma araştırması önerisi"
                  : inlineSuggestion.source === "reconciliation"
                    ? "NEDA uzlaştırma önerisi"
                    : "İlan metni önerisi"}
              </div>
              <div className="mt-1 font-medium text-foreground">
                {inlineSuggestion.suggestedValue}
              </div>
              <div className="mt-1 text-[11px] leading-relaxed text-blue-800 dark:text-blue-300/90">
                Kaynak: {inlineSuggestionSourceLabel(inlineSuggestion.source)} · Güven:{" "}
                {confidenceLabelTr(inlineSuggestion.confidence)}
              </div>
              <div className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {inlineSuggestion.reason}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={applyInlineSuggestion}
              >
                Öneriyi uygula
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowAlternatives((current) => !current)}
              >
                Alternatifleri gör
              </Button>
            </div>
          </div>

          {showAlternatives ? (
            <div className="mt-3 grid gap-2 md:grid-cols-3">
              <InlineAlternativeCard
                label="A) İlan metninden"
                value={inlineSuggestion.alternatives?.jobText}
                onUse={() => {
                  const value = inlineSuggestion.alternatives?.jobText;
                  if (value?.trim()) {
                    onEditChange({
                      status: "edited",
                      value: parseImportFieldDraft(value, row.editor),
                    });
                  }
                }}
              />
              <InlineAlternativeCard
                label="B) Firma araştırmasından"
                value={inlineSuggestion.alternatives?.companyResearch}
                onUse={() => {
                  const value = inlineSuggestion.alternatives?.companyResearch;
                  if (value?.trim()) {
                    onEditChange({
                      status: "edited",
                      value: parseImportFieldDraft(value, row.editor),
                    });
                  }
                }}
              />
              <InlineAlternativeCard
                label="C) Kendim yazacağım"
                value="Bu alanı Düzenle ile elle değiştirebilirsiniz."
                onUse={openEditor}
              />
              {inlineSuggestion.sources?.length ? (
                <div className="md:col-span-3 rounded border border-blue-100 bg-card/80 p-2 text-xs dark:border-blue-900/50">
                  <button
                    type="button"
                    className="font-semibold text-blue-800 underline-offset-2 hover:underline dark:text-blue-300"
                    onClick={() => setShowSources((current) => !current)}
                  >
                    {showSources ? "Kaynakları gizle" : "Kaynakları göster"}
                  </button>
                  {showSources ? (
                    <div className="mt-2 grid gap-2">
                      {inlineSuggestion.sources.slice(0, 4).map((source) => (
                        <div
                          key={`${row.key}-${source.url}`}
                          className="rounded border border-border bg-muted p-2"
                        >
                          <div className="font-semibold text-foreground">
                            {source.title || source.domain}
                          </div>
                          <div className="mt-0.5 text-muted-foreground">
                            {source.domain} · {sourceTypeLabel(source.sourceType)} · Güven:{" "}
                            {confidenceLabelTr(source.confidence)}
                          </div>
                          {source.evidenceFor.length ? (
                            <div className="mt-1 text-blue-800 dark:text-blue-300">
                              Desteklediği alanlar: {source.evidenceFor.join(", ")}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {row.field.sourceSnippet ? (
        <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
          Kaynak: {row.field.sourceSnippet}
        </p>
      ) : row.field.reason ? (
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          {row.field.reason}
        </p>
      ) : null}
    </div>
  );
}

function InlineAlternativeCard({
  label,
  value,
  onUse,
}: {
  label: string;
  value?: string;
  onUse: () => void;
}) {
  return (
    <div className="rounded border border-border bg-muted p-2 text-b4">
      <div className="font-semibold text-foreground">{label}</div>
      <div className="mt-1 leading-relaxed text-muted-foreground">
        {value?.trim() || "Bu kaynakta net değer yok."}
      </div>
      {value?.trim() ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="mt-2 h-7 px-2"
          onClick={onUse}
        >
          Kullan
        </Button>
      ) : null}
    </div>
  );
}

function ImportFieldEditor({
  row,
  draft,
  onDraftChange,
}: {
  row: ImportEditableRow;
  draft: string;
  onDraftChange: (value: string) => void;
}) {
  if (row.editor === "textarea" || row.editor === "list") {
    return (
      <div className="space-y-1.5">
        <Textarea
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          rows={row.editor === "list" ? 4 : 5}
          className="bg-card"
        />
        {row.editor === "list" ? (
          <p className="text-[11px] text-muted-foreground">
            Virgül veya satır sonu ile ayırın; kaydedince liste/chip olarak
            aktarılır.
          </p>
        ) : null}
      </div>
    );
  }

  if (row.editor === "select") {
    return (
      <Select
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        className="bg-card"
      >
        <option value="">Seçin</option>
        {(row.options ?? []).map((option) => (
          <option key={option} value={option}>
            {row.key === "practical.workModel"
              ? workModelOptionLabel(option)
              : option}
          </option>
        ))}
      </Select>
    );
  }

  if (row.editor === "boolean") {
    return (
      <Select
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        className="bg-card"
      >
        <option value="">Seçin</option>
        <option value="Evet">Evet</option>
        <option value="Hayır">Hayır</option>
      </Select>
    );
  }

  return (
    <Input
      value={draft}
      onChange={(event) => onDraftChange(event.target.value)}
      className="bg-card"
    />
  );
}

function ImportAnalysisPreview({
  analysis,
  onApply,
}: {
  analysis: AiJobPostImportAnalysis;
  onApply: () => void;
}) {
  const rows: Array<{
    label: string;
    field: ExtractedField<string | string[] | boolean>;
  }> = [
    { label: "Firma", field: analysis.company.name },
    { label: "Sektör / ürün", field: analysis.company.productContext },
    { label: "Rol", field: analysis.role.title },
    { label: "Rol ailesi", field: analysis.role.family },
    { label: "Kıdem", field: analysis.role.seniority },
    { label: "Teknolojiler", field: analysis.technologies },
    { label: "İngilizce", field: analysis.language.englishRequired },
    { label: "Çalışma modeli", field: analysis.practical.workModel },
    { label: "Maaş aralığı", field: analysis.practical.salaryRange },
  ];

  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-foreground">
            NEDA Ön Analiz
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Alanlar mevcut forma uygulanmadan önce son kontrol sizde kalır.
          </p>
        </div>
        <Button type="button" size="sm" onClick={onApply}>
          Formu bu bilgilerle doldur
        </Button>
      </div>

      <div className="mt-4 space-y-2">
        {rows.map((row) => (
          <ImportFieldRow key={row.label} label={row.label} field={row.field} />
        ))}
      </div>

      <MissingReviewPanel analysis={analysis} />

      <EvaluationPlanInfoCard compact />
    </div>
  );
}

function EvaluationPlanInfoCard({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-lg border border-sky-200 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/30 p-3">
      <div className="text-xs font-semibold text-sky-900 dark:text-sky-200">
        Role özel değerlendirme planı
      </div>
      <p className={cn("mt-1 text-xs leading-relaxed text-sky-900/80 dark:text-sky-200/80", compact ? "max-w-3xl" : "")}>
        Değerlendirme planı, form onaylandıktan sonra rol ve yetkinliklere göre
        ayrı adımda üretilecek. Bu yüzden import ön analizinde eski ölçüm
        önerileri için “Eksik” durumu gösterilmiyor.
      </p>
    </div>
  );
}

function ImportFieldRow({
  label,
  field,
}: {
  label: string;
  field: ExtractedField<string | string[] | boolean>;
}) {
  return (
    <div className="rounded-md border border-border bg-card p-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-muted-foreground">{label}</div>
          <div className="mt-1 text-sm font-medium text-foreground">
            {formatExtractedValue(field.value)}
          </div>
        </div>
        <ConfidenceBadge confidence={field.confidence} />
      </div>
      {field.sourceSnippet ? (
        <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
          Kaynak: {field.sourceSnippet}
        </p>
      ) : field.reason ? (
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          {field.reason}
        </p>
      ) : null}
    </div>
  );
}

function MissingReviewPanel({
  analysis,
  compact = false,
}: {
  analysis: AiJobPostImportAnalysis;
  compact?: boolean;
}) {
  const missing = analysis.warnings.missingFields;
  const review = analysis.warnings.reviewFields;
  const warnings = [
    ...analysis.warnings.companyMismatchWarnings,
    ...analysis.warnings.seniorityWarnings,
    ...analysis.warnings.roleComplexityWarnings,
    ...analysis.warnings.scenarioWarnings,
  ];

  if (!missing.length && !review.length && !warnings.length) return null;

  return (
    <div className="mt-4 rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/40 p-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-amber-950 dark:text-amber-200">
        <AlertTriangle className="h-4 w-4" />
        Netleştirilmesi gerekenler
      </div>
      <div className={cn("mt-3 grid gap-3", compact ? "sm:grid-cols-1" : "sm:grid-cols-3")}>
        <ImportWarningGroup title="Eksik bilgiler" items={missing} showActions />
        <ImportWarningGroup title="Onay isteyen bilgiler" items={review} />
        <ImportWarningGroup title="NEDA uyarıları" items={warnings} />
      </div>
    </div>
  );
}

function ImportWarningGroup({
  title,
  items,
  showActions,
}: {
  title: string;
  items: string[];
  showActions?: boolean;
}) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-900 dark:text-amber-300">
        {title}
      </div>
      {items.length ? (
        <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-amber-950 dark:text-amber-200">
          {items.map((item) => (
            <li key={item} className="rounded-md bg-card/60 p-2">
              <div>- {displayImportFieldLabel(item)}</div>
              {isOnCallField(item) ? (
                <div className="mt-1 text-[10px] leading-relaxed text-amber-900 dark:text-amber-300">
                  {ON_CALL_DESCRIPTION}
                </div>
              ) : null}
              {showActions ? (
                <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-semibold text-amber-900 dark:text-amber-300">
                  <span>Formda doldur</span>
                  <span>·</span>
                  <span>Şimdilik boş bırak</span>
                  <span>·</span>
                  <span>Uygun değil / yok</span>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-xs text-amber-900 dark:text-amber-300/70">Kritik not yok.</p>
      )}
    </div>
  );
}

function ScenarioSuggestionPanel({
  analysis,
}: {
  analysis: AiJobPostImportAnalysis;
}) {
  const domains = analysis.nedaSuggestions.scenarioDomains.value ?? [];
  if (!domains.length) return <EvaluationPlanInfoCard compact />;
  const domainEvidence = new Map(
    analysis.nedaSuggestionEvidence.scenarioDomains.map((item) => [
      item.label,
      item,
    ])
  );
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="text-xs font-semibold text-foreground">
        Önerilen senaryo alanları
      </div>
      <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {domains.map((item) => (
          <div
            key={item}
            className="rounded-md border border-border bg-muted px-2.5 py-2 text-[11px] text-foreground"
          >
            <div className="font-semibold">{item}</div>
            <div className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-muted-foreground">
              {domainEvidence.get(item)?.sourceSnippet ??
                domainEvidence.get(item)?.reason ??
                "İlan metninden türetildi."}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        Bu öneriler otomatik seçilmez; final senaryo tipi, süre ve İngilizce
        yoğunluğu mevcut formda firma tarafından belirlenir.
      </p>
    </div>
  );
}

function JobAnalysisFormSteps({
  step,
  setStep,
  state,
  setField,
  setSectorSelection,
  companyNameLocked,
  companyProfileSector,
  setAnalysisDepth,
  setCandidateTimeLimit,
  error,
  submit,
  isSubmitting,
}: {
  step: number;
  setStep: React.Dispatch<React.SetStateAction<number>>;
  state: FormState;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  setSectorSelection: (selection: JobSectorSelection) => void;
  companyNameLocked?: boolean;
  companyProfileSector?: string | null;
  setAnalysisDepth: (analysisDepth: FormState["analysisDepth"]) => void;
  setCandidateTimeLimit: (
    candidateTimeLimit: FormState["candidateTimeLimit"]
  ) => void;
  error: string | null;
  submit: () => Promise<void>;
  isSubmitting: boolean;
}) {
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-4">
        {steps.map((label, index) => {
          const isActive = step === index;
          const isDone = index < step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(index)}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-all ${
                isActive
                  ? "border-accent bg-accent/5 text-foreground shadow-xs"
                  : isDone
                    ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/40 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-border hover:text-foreground"
              }`}
              aria-current={isActive ? "step" : undefined}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : isDone
                      ? "bg-emerald-600 text-white"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span className="leading-tight">{label}</span>
            </button>
          );
        })}
      </div>

      {step === 0 && (
        <CompanyContextStep
          state={state}
          setField={setField}
          setSectorSelection={setSectorSelection}
          companyNameLocked={companyNameLocked}
          companyProfileSector={companyProfileSector}
        />
      )}
      {step === 1 && <RoleStep state={state} setField={setField} />}
      {step === 2 && <TechnicalStep state={state} setField={setField} />}
      {step === 3 && (
        <PreferenceStep
          state={state}
          setField={setField}
          onBackToPlan={() => setStep(2)}
        />
      )}

      {error && (
        <div className="whitespace-pre-line rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      <NedaAiProcessingOverlay
        scope="job_analysis"
        active={isSubmitting}
        variant="page-center"
        context={{
          companyName: state.companyName,
          sector: state.sector,
          productType: state.productType,
          targetUsers: state.targetUsers,
          roleTitle: state.jobTitle,
          roleFamily: state.roleFamily,
          seniority: state.seniority,
          workModel: state.practicalWorkModel,
          technologies: splitTags(state.techStackText),
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0}
        >
          Geri
        </Button>
        <div className="flex items-center gap-2">
          {step < steps.length - 1 ? (
            <Button
              type="button"
              onClick={() =>
                setStep((current) => Math.min(steps.length - 1, current + 1))
              }
              disabled={
                (step === 0 && !state.sectorSelection) ||
                (step === 2 && !state.approvedEvaluationPlan)
              }
            >
              Devam
            </Button>
          ) : (
            <Button
              type="button"
              onClick={submit}
              disabled={isSubmitting}
              className="gap-1.5"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Analizi oluştur
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

function ConfidenceBadge({ confidence }: { confidence: FieldConfidence }) {
  const label =
    confidence === "HIGH"
      ? "Yüksek güven"
      : confidence === "MEDIUM"
        ? "Onay gerekli"
        : confidence === "LOW"
          ? "Düşük güven"
          : "Eksik";
  const className =
    confidence === "HIGH"
      ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
      : confidence === "MEDIUM"
        ? "border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
        : confidence === "LOW"
          ? "border-border bg-muted text-foreground"
          : "border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300";

  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        className
      )}
    >
      {label}
    </span>
  );
}

function CompanyContextStep({
  state,
  setField,
  setSectorSelection,
  companyNameLocked,
  companyProfileSector,
}: {
  state: FormState;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  setSectorSelection: (selection: JobSectorSelection) => void;
  companyNameLocked?: boolean;
  companyProfileSector?: string | null;
}) {
  const examples = sectorExamples(state.sector);

  return (
    <Section
      title="Temel bilgiler ve iş problemi"
      description="Kısa yazmanız yeterli. Bu bilgiler NEDA'nın senaryoyu ürün bağlamına oturtmasına yardımcı olur."
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <FormGroup
            title="Şirket / ürün bilgisi"
            description="İlanın hangi ürün ve kullanıcı bağlamında değerlendirileceğini belirtin."
          >
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
              <Field label="Firma adı">
                <Input
                  value={state.companyName}
                  readOnly={companyNameLocked}
                  onChange={(event) =>
                    setField("companyName", event.target.value)
                  }
                  placeholder="Örn. LearnSphere"
                  className={companyNameLocked ? "bg-muted text-foreground" : undefined}
                />
                {companyNameLocked ? (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Firma adı giriş yapan şirket hesabından alınır.
                  </p>
                ) : null}
              </Field>
              <Field label="Sektör">
                <JobSectorCombobox
                  value={state.sectorSelection}
                  companyProfileSector={companyProfileSector}
                  onChange={setSectorSelection}
                />
                {state.sectorOriginalLabel ? (
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {state.sectorMappingNote ||
                      `NEDA ilan metninden “${state.sectorOriginalLabel}” bağlamını çıkardı ve mevcut sektör seçeneklerinde ${state.sector} ile eşleştirdi.`}
                  </p>
                ) : null}
              </Field>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Field label="Ürün tipi">
                <Input
                  value={state.productType}
                  onChange={(event) =>
                    setField("productType", event.target.value)
                  }
                  placeholder={examples.productType}
                />
              </Field>
              <Field label="Hedef kullanıcılar">
                <Input
                  value={state.targetUsers}
                  onChange={(event) =>
                    setField("targetUsers", event.target.value)
                  }
                  placeholder={examples.targetUsers}
                />
              </Field>
            </div>
            <LongTextareaField
              label="Firma açıklaması"
              helper="2–4 cümle yeterli."
              value={state.companyDescription}
              onChange={(value) => setField("companyDescription", value)}
              placeholder={examples.companyDescription}
            />
          </FormGroup>

          <PracticalHiringInfoForm state={state} setField={setField} />

          <FormGroup
            title="NEDA için gerçek iş problemi"
            description="Adayın gerçekten karşılaşacağı ürün veya teknik problemi somutlaştırın."
            tone="accent"
          >
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
              <LongTextareaField
                label="Bu roldeki kişi ürününüzde hangi gerçek problemlerle uğraşacak?"
                helper="Kısa ve somut yazmanız yeterli. Bu alan senaryo üretimini etkiler."
                value={state.realBusinessProblems}
                onChange={(value) => setField("realBusinessProblems", value)}
                placeholder={examples.realBusinessProblems}
              />
              <div className="rounded-md border border-border border-l-emerald-300 bg-card p-3 text-xs leading-relaxed text-foreground shadow-xs">
                <div className="mb-2 flex items-center gap-2 font-semibold">
                  <Target className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                  İyi problem nasıl yazılır?
                </div>
                <ul className="space-y-1.5 text-muted-foreground">
                  <li>Somut bir durum içerir.</li>
                  <li>Adayın çözebileceği bir problem anlatır.</li>
                  <li>Ürün veya operasyon etkisi anlaşılır.</li>
                </ul>
              </div>
            </div>
          </FormGroup>
        </div>

        <GuideRail>
          <GuideCard title="Bu ekran NEDA'ya ne anlatır?">
            NEDA bu bilgilerle firmanızın ürününü, kullanıcılarını ve adayın
            karşılaşacağı gerçek problemi anlamaya çalışır.
          </GuideCard>
          <GuideCard title="İyi firma açıklaması örneği">
            {examples.companyDescription.replace(/^Örn\.\s*/, "")}
          </GuideCard>
          <GuideCard title="İyi gerçek problem örneği" tone="accent">
            <p>
              <span className="font-semibold">Zayıf:</span> Dashboard bozuk.
            </p>
            <p className="mt-2">
              <span className="font-semibold">Güçlü:</span>{" "}
              {realProblemGuideExample(state.sector)}
            </p>
          </GuideCard>
          <GuideCard title="Kısa yazmak yeterli" tone="sky">
            NEDA uzun şirket tanıtımı aramaz. Ürün, kullanıcı ve gerçek problem
            netse senaryo daha iyi oluşur.
          </GuideCard>
        </GuideRail>
      </div>
    </Section>
  );
}

function RoleStep({
  state,
  setField,
}: {
  state: FormState;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
}) {
  const copy = roleStepCopy(state);
  return (
    <Section
      title="İlan ve rol bilgisi"
      description="Bu adım normal bir ilan hazırlığı gibi çalışır: rol başlığı, seviye, kısa özet ve başarı beklentisi."
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <FormGroup
            title="Rol bilgisi"
            description="Adayın başvuracağı pozisyonu ve beklenen seviyeyi seçin."
            tone="sky"
          >
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_180px_160px]">
              <Field label="İlan başlığı">
                <Input
                  value={state.jobTitle}
                  onChange={(event) => setField("jobTitle", event.target.value)}
                  placeholder="Örn. Junior Frontend Developer"
                />
              </Field>
              <Field label="Rol ailesi">
                <Select
                  value={state.roleFamily}
                  onChange={(event) =>
                    setField(
                      "roleFamily",
                      event.target.value as FormState["roleFamily"]
                    )
                  }
                >
                  {ROLE_FAMILIES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Kıdem">
                <Select
                  value={state.seniority}
                  onChange={(event) =>
                    setField(
                      "seniority",
                      event.target.value as FormState["seniority"]
                    )
                  }
                >
                  {SENIORITIES.map((seniority) => (
                    <option key={seniority} value={seniority}>
                      {seniority}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </FormGroup>

          <FormGroup
            title="İlan özeti"
            description="Firma tarafında adaylara gösterilecek kısa pozisyon açıklamasını yazın. Uzun ilan metni gerekmez; rolün amacı, çalışma alanı ve temel beklenti yeterlidir."
            tone="violet"
          >
            <LongTextareaField
              label="Pozisyon / ilan özeti"
              helper="2–4 cümle yeterli. Adayın bu rolün ne yaptığını hızlıca anlamasını sağlayın."
              value={state.jobPostText}
              onChange={(value) => setField("jobPostText", value)}
              placeholder={copy.summaryPlaceholder}
            />
          </FormGroup>

          <FormGroup
            title="Başarı beklentisi"
            description="Bu alanlar NEDA'nın başarılı aday sinyalini ve beklenen kıdem seviyesini anlamasına yardımcı olur."
            tone="teal"
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <LongTextareaField
                label="İlk 1 ayda yapacağı işler"
                helper="Somut görevler yazın; 3–5 madde veya kısa paragraf yeterli."
                value={state.firstMonthResponsibilities}
                onChange={(value) =>
                  setField("firstMonthResponsibilities", value)
                }
                placeholder={copy.firstMonthPlaceholder}
              />
              <LongTextareaField
                label="Bu rolde başarılı aday nasıl görünür?"
                helper="Kısa ve davranış odaklı yazın."
                value={state.successDefinition}
                onChange={(value) => setField("successDefinition", value)}
                placeholder={copy.successPlaceholder}
              />
            </div>
          </FormGroup>
        </div>

        <GuideRail>
          <GuideCard title="Bu ekran neyi etkiler?" tone="sky">
            Bu bilgiler NEDA'nın rol seviyesini, senaryo zorluğunu ve başarılı
            aday sinyallerini anlamasına yardımcı olur.
          </GuideCard>
          <GuideCard title="İyi ilan özeti örneği" tone="violet">
            {copy.summaryExample}
          </GuideCard>
          <GuideCard title="Başarılı aday örneği" tone="teal">
            {copy.successExample}
          </GuideCard>
          <GuideCard title="Rol seviyesi ipucu" tone="amber">
            {copy.seniorityTip}
          </GuideCard>
        </GuideRail>
      </div>
    </Section>
  );
}

function PracticalHiringInfoForm({
  state,
  setField,
}: {
  state: FormState;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
}) {
  const salaryError = validateSalaryRange(practicalValuesFromFormState(state));

  return (
    <FormGroup
      title="Pratik işe alım bilgileri"
      description="Bu bilgiler adaylara gösterilecek ilan bağlamını ve firma değerlendirme sürecini netleştirir. Zorunlu değildir; eksik bırakılabilir."
      tone="teal"
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Lokasyon">
          <Input
            value={state.practicalLocation}
            onChange={(event) =>
              setField("practicalLocation", event.target.value)
            }
            placeholder="Örn. İstanbul, Türkiye"
          />
        </Field>
        <Field label="Çalışma modeli">
          <Select
            value={state.practicalWorkModel}
            onChange={(event) =>
              setField(
                "practicalWorkModel",
                event.target.value as FormState["practicalWorkModel"]
              )
            }
          >
            <option value="">Seçin</option>
            {PRACTICAL_WORK_MODELS.filter(Boolean).map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_140px]">
        <Field label="Minimum maaş">
          <Input
            inputMode="numeric"
            value={state.practicalSalaryMin}
            onChange={(event) =>
              setField("practicalSalaryMin", event.target.value)
            }
            placeholder="Örn. 100000"
          />
        </Field>
        <Field label="Maksimum maaş">
          <Input
            inputMode="numeric"
            value={state.practicalSalaryMax}
            onChange={(event) =>
              setField("practicalSalaryMax", event.target.value)
            }
            placeholder="Örn. 150000"
          />
        </Field>
        <Field label="Para birimi">
          <Select
            value={state.practicalSalaryCurrency}
            onChange={(event) =>
              setField(
                "practicalSalaryCurrency",
                event.target.value as FormState["practicalSalaryCurrency"]
              )
            }
          >
            {PRACTICAL_SALARY_CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {salaryError ? (
        <p className="-mt-2 text-xs font-medium text-red-700 dark:text-red-300">{salaryError}</p>
      ) : formatSalaryRange(practicalValuesFromFormState(state)) ? (
        <p className="-mt-2 text-xs text-muted-foreground">
          Maaş aralığı: {formatSalaryRange(practicalValuesFromFormState(state))}
        </p>
      ) : null}
      {state.practicalCompensationNote ? (
        <p className="-mt-3 text-xs text-muted-foreground">
          Ücret/kontrat notu: {state.practicalCompensationNote}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Başlama tarihi">
          <Select
            value={state.practicalStartDateType}
            onChange={(event) =>
              setField(
                "practicalStartDateType",
                event.target.value as FormState["practicalStartDateType"]
              )
            }
          >
            <option value="">Seçin</option>
            {PRACTICAL_START_DATE_TYPES.filter(Boolean).map((startDate) => (
              <option key={startDate} value={startDate}>
                {startDate}
              </option>
            ))}
          </Select>
        </Field>
        {state.practicalStartDateType === "Tarih seç" ? (
          <Field label="Tarih">
            <Input
              type="date"
              value={state.practicalStartDate}
              onChange={(event) =>
                setField("practicalStartDate", event.target.value)
              }
            />
          </Field>
        ) : null}
      </div>

      {shouldShowOnCallFieldForState(state) ? (
        <Field label={ON_CALL_DISPLAY_LABEL}>
          <Select
            value={state.practicalOnCallExpectation}
            onChange={(event) =>
              setField(
                "practicalOnCallExpectation",
                event.target.value as FormState["practicalOnCallExpectation"]
              )
            }
          >
            <option value="">Seçin</option>
            {PRACTICAL_ON_CALL_EXPECTATIONS.filter(Boolean).map((expectation) => (
              <option key={expectation} value={expectation}>
                {expectation}
              </option>
            ))}
          </Select>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {ON_CALL_DESCRIPTION}
          </p>
        </Field>
      ) : null}
    </FormGroup>
  );
}

function TechnicalStep({
  state,
  setField,
}: {
  state: FormState;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
}) {
  const [isGeneratingPlan, setIsGeneratingPlan] = React.useState(false);
  const [planError, setPlanError] = React.useState<string | null>(null);
  const setCommaSeparatedField = (
    key: "techStackText" | "mustHaveSkillsText" | "niceToHaveSkillsText",
    values: string[]
  ) => {
    setField(key, values.join(", "));
  };
  const technologies = splitTags(state.techStackText);
  const requiredSkills = splitTags(state.mustHaveSkillsText);
  const preferredSkills = splitTags(state.niceToHaveSkillsText);
  const selectedApproach = state.selectedApproachId
    ? approachById(state.selectedApproachId)
    : undefined;

  const generatePlan = async (manual: boolean) => {
    setIsGeneratingPlan(true);
    setPlanError(null);
    try {
      const response = await fetch("/api/evaluation-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manual,
          ...evaluationPlanRequestFromState(
            state,
            requiredSkills,
            preferredSkills
          ),
        }),
      });
      const json = await readJsonResponse<{
        ok: boolean;
        draft?: AiEvaluationPlanDraft;
        error?: string;
      }>(response);
      if (!json?.ok || !json.draft) {
        setPlanError(
          json?.error ??
            "Değerlendirme önerileri oluşturulamadı. Tekrar deneyin veya katalogdan manuel plan oluşturun."
        );
        return;
      }
      applyEvaluationPlanDraft(json.draft, setField);
    } catch {
      setPlanError(
        "Değerlendirme önerileri oluşturulamadı. Tekrar deneyin veya katalogdan manuel plan oluşturun."
      );
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const approvePlan = () => {
    if (!state.aiEvaluationPlanDraft || !state.selectedApproachId) return;
    const plan: ApprovedEvaluationPlan = {
      schemaVersion: APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
      catalogVersion: EVALUATION_FRAMEWORK_VERSION,
      approvedJobAnalysisId: "pending-job-analysis",
      evaluationIntent: state.aiEvaluationPlanDraft.evaluationIntent,
      measurementAreaIds: state.selectedMeasurementAreaIds,
      customMeasurementAreas: state.customMeasurementAreas,
      priorityIds: state.selectedPriorityIds,
      approachId: state.selectedApproachId,
      customApproach: null,
      durationMinutes: state.aiEvaluationPlanDraft.suggestedDurationMinutes,
      depth: state.aiEvaluationPlanDraft.suggestedDepth,
      companyNotes: state.evaluationPlanCompanyNotes.trim() || null,
      approvedBy: "company_user",
      approvedAt: new Date().toISOString(),
      sourceAiPlanRunId: state.aiEvaluationPlanDraft.planRunId,
      planInputHash: state.aiEvaluationPlanDraft.inputHash,
    };
    setField("approvedEvaluationPlan", plan);
  };

  const addCustomMeasurementArea = () => {
    const label = state.customEvaluationAreaLabel.trim();
    if (!label) return;
    const id = `custom_${Date.now()}`;
    setField("customMeasurementAreas", [
      ...state.customMeasurementAreas,
      {
        id,
        label,
        description: state.customEvaluationAreaDescription.trim() || null,
      },
    ]);
    setField("customEvaluationAreaLabel", "");
    setField("customEvaluationAreaDescription", "");
    setField("approvedEvaluationPlan", null);
  };

  return (
    <Section
      title="Yetkinlikler ve ölçüm planı"
      description="İlan gereksinimlerini seçin, sonra NEDA'nın aday cevabında hangi teknik alanları ve davranışları okuyacağını belirleyin."
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <DecisionBlock
            index={1}
            title="Rol gereksinimleri"
            helper="İş ilanındaki teknoloji, zorunlu beceri ve avantaj sağlayan ek yetkinlikleri seçin."
            tone="sky"
          >
            <div className="grid gap-4 xl:grid-cols-3">
              <SearchableChipInput
                label="Kullanılan teknolojiler"
                helper="Bu rolde adayın karşılaşacağı dil, framework, araç ve altyapıları seçin."
                placeholder="React, TypeScript, Node.js..."
                selected={technologies}
                preferredKinds={["technology"]}
                onChange={(values) =>
                  setCommaSeparatedField("techStackText", values)
                }
              />
              <SearchableChipInput
                label="Zorunlu yetkinlikler"
                helper="Adayda mutlaka görmek istediğiniz teknik becerileri seçin."
                placeholder="Debugging, State management..."
                selected={requiredSkills}
                preferredKinds={["skill"]}
                onChange={(values) =>
                  setCommaSeparatedField("mustHaveSkillsText", values)
                }
              />
              <SearchableChipInput
                label="Tercih edilen ek yetkinlikler"
                helper="Olursa avantaj sağlayacak ama zorunlu olmayan becerileri seçin."
                placeholder="Accessibility, Monitoring..."
                selected={preferredSkills}
                preferredKinds={["supporting", "skill", "technology"]}
                onChange={(values) =>
                  setCommaSeparatedField("niceToHaveSkillsText", values)
                }
                />
            </div>
            <InlineTip tone="sky" title="Teknoloji ≠ Yetkinlik">
              React bir teknoloji; state yönetimi veya API response handling
              bir yetkinliktir. NEDA ikisini farklı okur.
            </InlineTip>
          </DecisionBlock>

          <DecisionBlock
            index={2}
            title="Role-aware değerlendirme planı"
            helper="Firma amacını seçin; NEDA bu rol, sektör, kıdem ve amaç için katalogdan sınırlı bir öneri seti oluştursun."
            tone="emerald"
          >
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
              <Field label="Değerlendirme amacı">
                <Select
                  value={state.evaluationIntent}
                  onChange={(event) =>
                    setField(
                      "evaluationIntent",
                      event.target.value as EvaluationIntent
                    )
                  }
                >
                  {Object.entries(EVALUATION_INTENT_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {evaluationIntentDisplayLabel(state, id as EvaluationIntent, label)}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() => generatePlan(false)}
                  disabled={isGeneratingPlan}
                  className="gap-1.5"
                  data-testid="ai-plan-generate-button"
                >
                  {isGeneratingPlan ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  AI plan oluştur
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => generatePlan(true)}
                  disabled={isGeneratingPlan}
                >
                  Katalogdan manuel plan oluştur
                </Button>
              </div>
            </div>
            {planError ? (
              <div className="mt-3 rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-300">
                <span className="font-semibold">Plan oluşturulamadı.</span>{" "}
                {planError}
              </div>
            ) : null}
            <NedaAiProcessingOverlay
              scope="evaluation_plan"
              active={isGeneratingPlan}
              variant="page-center"
              context={{
                companyName: state.companyName,
                sector: state.sector,
                roleTitle: state.jobTitle,
                roleFamily: state.roleFamily,
                seniority: state.seniority,
                workModel: state.practicalWorkModel,
                technologies,
              }}
            />
            {state.aiEvaluationPlanDraft ? (
              <EvaluationPlanDraftEditor
                state={state}
                setField={setField}
                onAddCustomMeasurementArea={addCustomMeasurementArea}
                onApprove={approvePlan}
              />
            ) : (
              <InlineTip tone="emerald" title="Plan source of truth">
                Senaryo üretimi artık eski checkbox veya template listelerini
                okumaz; burada onaylanan planı bekler.
              </InlineTip>
            )}
          </DecisionBlock>
        </div>

        <EvaluationPlanSummaryPanel
          state={state}
          technologies={technologies}
          requiredSkills={requiredSkills}
          preferredSkills={preferredSkills}
          selectedApproachLabel={selectedApproach?.labels.tr}
        />
      </div>
    </Section>
  );
}

function DecisionBlock({
  index,
  title,
  helper,
  children,
  tone = "default",
}: {
  index: number;
  title: string;
  helper: string;
  children: React.ReactNode;
  tone?: "default" | "sky" | "emerald" | "amber";
}) {
  const toneClass =
    tone === "sky"
      ? "border-border border-t-blue-300 bg-card"
      : tone === "emerald"
        ? "border-border border-t-emerald-300 bg-card"
        : tone === "amber"
          ? "border-border border-t-amber-300 bg-card"
          : "border-border bg-card";
  const badgeClass =
    tone === "sky"
      ? "bg-sky-100 dark:bg-sky-900/30 text-sky-800 dark:text-sky-300"
      : tone === "emerald"
        ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300"
        : tone === "amber"
          ? "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300"
          : "bg-accent/10 text-accent";

  return (
    <section className={cn("rounded-lg border p-4 shadow-xs", toneClass)}>
      <div className="mb-4 flex gap-3">
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
            badgeClass
          )}
        >
          {index}
        </span>
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {helper}
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}

function EvaluationPlanDraftEditor({
  state,
  setField,
  onAddCustomMeasurementArea,
  onApprove,
}: {
  state: FormState;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onAddCustomMeasurementArea: () => void;
  onApprove: () => void;
}) {
  const draft = state.aiEvaluationPlanDraft;
  if (!draft) return null;

  const toggleMeasurement = (id: string) => {
    setField(
      "selectedMeasurementAreaIds",
      state.selectedMeasurementAreaIds.includes(id)
        ? state.selectedMeasurementAreaIds.filter((item) => item !== id)
        : [...state.selectedMeasurementAreaIds, id]
    );
    setField("approvedEvaluationPlan", null);
  };
  const togglePriority = (id: string) => {
    setField(
      "selectedPriorityIds",
      state.selectedPriorityIds.includes(id)
        ? state.selectedPriorityIds.filter((item) => item !== id)
        : [...state.selectedPriorityIds, id]
    );
    setField("approvedEvaluationPlan", null);
  };
  const canApprove =
    state.selectedMeasurementAreaIds.length >= 3 &&
    state.selectedPriorityIds.length >= 3 &&
    Boolean(state.selectedApproachId);

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-md border border-border bg-muted/70 p-3 text-xs leading-relaxed text-muted-foreground">
        <span className="font-semibold text-foreground">
          Plan önerisi hazır
        </span>{" "}
        {draft.roleFamilyUsed} · {draft.seniorityUsed} ·{" "}
        {draft.industryOverlayUsed}
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-foreground">
          NEDA'nın önerdiği ölçüm alanları
        </p>
        <div className="grid gap-2 md:grid-cols-2">
          {draft.measurementAreaCandidates.map((candidate) => {
            const item = measurementAreaById(candidate.id);
            const selected = state.selectedMeasurementAreaIds.includes(candidate.id);
            return (
              <button
                key={candidate.id}
                type="button"
                onClick={() => toggleMeasurement(candidate.id)}
                className={cn(
                  "rounded-md border p-3 text-left transition",
                  selected
                    ? "border-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/30"
                    : "border-border bg-card hover:border-emerald-200"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {item?.labels.tr ?? candidate.id}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {candidate.reason}
                    </p>
                  </div>
                  {selected ? <Badge variant="success">Seçili</Badge> : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-md border border-dashed border-border bg-card p-3">
        <p className="text-xs font-semibold text-foreground">
          Kendi ölçüm alanımı ekle
        </p>
        <div className="mt-2 grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Input
            value={state.customEvaluationAreaLabel}
            onChange={(event) =>
              setField("customEvaluationAreaLabel", event.target.value)
            }
            placeholder="Örn. Domain-specific debugging"
          />
          <Input
            value={state.customEvaluationAreaDescription}
            onChange={(event) =>
              setField("customEvaluationAreaDescription", event.target.value)
            }
            placeholder="Kısa açıklama"
          />
          <Button type="button" variant="outline" onClick={onAddCustomMeasurementArea}>
            Ekle
          </Button>
        </div>
        {state.customMeasurementAreas.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {state.customMeasurementAreas.map((item) => (
              <Badge key={item.id} variant="outline">
                {item.label}
              </Badge>
            ))}
          </div>
        ) : null}
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-foreground">
          Değerlendirme öncelikleri
        </p>
        <div className="grid gap-2 md:grid-cols-2">
          {draft.priorityCandidates.map((candidate) => {
            const item = priorityById(candidate.id);
            const selected = state.selectedPriorityIds.includes(candidate.id);
            return (
              <button
                key={candidate.id}
                type="button"
                onClick={() => togglePriority(candidate.id)}
                className={cn(
                  "rounded-md border p-3 text-left transition",
                  selected
                    ? "border-amber-300 bg-amber-50/60 dark:bg-amber-950/30"
                    : "border-border bg-card hover:border-amber-200"
                )}
              >
                <p className="text-sm font-semibold text-foreground">
                  {item?.labels.tr ?? candidate.id}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {candidate.reason}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-foreground">
          Değerlendirme yaklaşımı
        </p>
        <div className="grid gap-2 md:grid-cols-3">
          {draft.approachCandidates.map((candidate) => {
            const item = approachById(candidate.id);
            const selected = state.selectedApproachId === candidate.id;
            return (
              <button
                key={candidate.id}
                type="button"
                onClick={() => {
                  setField("selectedApproachId", candidate.id);
                  setField("approvedEvaluationPlan", null);
                }}
                className={cn(
                  "rounded-md border p-3 text-left transition",
                  selected
                    ? "border-blue-300 bg-blue-50/60 dark:bg-blue-950/30"
                    : "border-border bg-card hover:border-blue-200"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {item?.labels.tr ?? candidate.id}
                  </p>
                  {candidate.recommended ? <Badge variant="info">Öneri</Badge> : null}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {candidate.reason}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <Field label="Firma notu" helper="Senaryo üretimine kısa plan notu olarak aktarılır.">
        <Textarea
          value={state.evaluationPlanCompanyNotes}
          onChange={(event) => {
            setField("evaluationPlanCompanyNotes", event.target.value);
            setField("approvedEvaluationPlan", null);
          }}
          placeholder="Örn. AI/RAG kısmı sadece opsiyonel entegrasyon sorusu olarak kalsın."
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-3">
        <div className="text-xs leading-relaxed text-muted-foreground">
          {state.approvedEvaluationPlan ? (
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              Plan onaylandı. Senaryo üretimi bu planı kullanacak.
            </span>
          ) : (
            <span>
              Planı onaylamadan analiz oluşturulamaz. En az 3 ölçüm alanı, 3
              öncelik ve 1 yaklaşım seçin.
            </span>
          )}
        </div>
        <Button
          type="button"
          onClick={onApprove}
          disabled={!canApprove}
          data-testid="approve-plan-button"
        >
          Planı onayla
        </Button>
      </div>
    </div>
  );
}

function EvaluationPlanSummaryPanel({
  state,
  technologies,
  requiredSkills,
  preferredSkills,
  selectedApproachLabel,
}: {
  state: FormState;
  technologies: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  selectedApproachLabel?: string;
}) {
  return (
    <GuideRail>
      <GuideCard title="Plan özeti" tone={state.approvedEvaluationPlan ? "emerald" : "amber"}>
        <div className="space-y-2">
          <p>
            Amaç:{" "}
            <span className="font-semibold text-foreground">
              {evaluationIntentDisplayLabel(state, state.evaluationIntent)}
            </span>
          </p>
          <p>
            Ölçüm alanı:{" "}
            <span className="font-semibold text-foreground">
              {state.selectedMeasurementAreaIds.length +
                state.customMeasurementAreas.length || 0}
            </span>
          </p>
          <p>
            Öncelik:{" "}
            <span className="font-semibold text-foreground">
              {state.selectedPriorityIds.length || 0}
            </span>
          </p>
          <p>
            Yaklaşım:{" "}
            <span className="font-semibold text-foreground">
              {selectedApproachLabel ?? "Seçilmedi"}
            </span>
          </p>
          <p>
            Süre/derinlik:{" "}
            <span className="font-semibold text-foreground">
              {state.aiEvaluationPlanDraft
                ? `${state.aiEvaluationPlanDraft.suggestedDurationMinutes} dk · ${state.aiEvaluationPlanDraft.suggestedDepth}`
                : "Plan bekleniyor"}
            </span>
          </p>
        </div>
      </GuideCard>
      <GuideCard title="Rol girdileri" tone="sky">
        <TagPreview label="Teknolojiler" items={technologies} />
        <TagPreview label="Core skill" items={requiredSkills} />
        <TagPreview label="Preferred" items={preferredSkills} />
      </GuideCard>
      {state.aiEvaluationPlanDraft?.clarificationWarnings.length ? (
        <GuideCard title="Netleştirme uyarıları" tone="amber">
          <ul className="space-y-1">
            {state.aiEvaluationPlanDraft.clarificationWarnings.map((warning) => (
              <li key={warning}>- {warning}</li>
            ))}
          </ul>
        </GuideCard>
      ) : null}
    </GuideRail>
  );
}

function roleStepCopy(state: Pick<FormState, "roleFamily" | "jobTitle">) {
  const isAiEvaluation = /AI Evaluation|LLM Evaluation|Content Quality/i.test(
    [state.roleFamily, state.jobTitle].join(" ")
  );
  if (isAiEvaluation) {
    return {
      summaryPlaceholder:
        "Örn. AI chatbot yanıtlarını doğruluk, faydalılık, ton, güvenlik ve bias açısından değerlendirecek; zorlayıcı promptlar hazırlayıp yapılandırılmış feedback sunacak bir ekip arkadaşı arıyoruz.",
      firstMonthPlaceholder:
        "Örn. Farklı konuşma senaryoları yürütmek, yanıt kalitesini değerlendirmek, riskli veya hatalı ifadeleri işaretlemek ve gerekçeli feedback yazmak.",
      successPlaceholder:
        "Örn. Sadece beğendiğini söylemez; hangi yanıtın neden hatalı, eksik, riskli veya daha faydalı olduğunu kanıt ve gerekçeyle açıklar.",
      summaryExample:
        "AI chatbot yanıtlarını doğruluk, faydalılık, ton, güvenlik ve bias açısından değerlendirecek; zorlayıcı promptlar hazırlayıp yapılandırılmış feedback sunacak bir ekip arkadaşı arıyoruz.",
      successExample:
        "Sadece beğendiğini söylemez; hangi yanıtın neden hatalı, eksik, riskli veya daha faydalı olduğunu kanıt ve gerekçeyle açıklar.",
      seniorityTip:
        "Junior seviyede temel beklenti tutarlı değerlendirme, dikkatli okuma ve açık yazılı geri bildirimdir; model geliştirme veya sistem mimarisi beklenmez.",
    };
  }
  return {
    summaryPlaceholder:
      "Örn. React ve TypeScript ile kullanıcı arayüzleri geliştirecek, API’den gelen verileri güvenilir şekilde ekranda gösterecek ve mevcut frontend akışlarını iyileştirecek bir ekip arkadaşı arıyoruz.",
    firstMonthPlaceholder:
      "Örn. Mevcut ekranlardaki bugları incelemek, küçük component geliştirmeleri yapmak, API response ve loading/error state davranışlarını düzeltmek.",
    successPlaceholder:
      "Örn. Sadece kod yazmakla kalmaz; problemi kendi cümleleriyle açıklar, hangi kanıta baktığını söyler ve çözümünü test etmeyi düşünür.",
    summaryExample:
      "React ve TypeScript ile kullanıcı arayüzleri geliştirecek, API'den gelen verileri güvenilir şekilde ekranda gösterecek bir ekip arkadaşı arıyoruz.",
    successExample:
      "Sadece kod yazmaz; problemi kendi cümleleriyle açıklar, hangi kanıta baktığını söyler ve çözümünü test etmeyi düşünür.",
    seniorityTip:
      "Junior için temel akıl yürütme ve öğrenme hızı; senior için karar kalitesi, risk görme ve standart kurma davranışı daha çok aranır.",
  };
}

function TagPreview({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="mt-2">
      <p className="font-semibold text-foreground">{label}</p>
      <p>{items.slice(0, 6).join(", ") || "Yok"}</p>
    </div>
  );
}

function CompactCheckboxGroup({
  values,
  selected,
  onChange,
  descriptions,
  detailTitle,
  emptyDetail,
  compact = false,
  selectedTone = "blue",
}: {
  values: readonly string[];
  selected: string[];
  onChange: (values: string[]) => void;
  descriptions: Partial<Record<string, string>>;
  detailTitle: string;
  emptyDetail: string;
  compact?: boolean;
  selectedTone?: "blue" | "mint" | "amber";
}) {
  const [activeValue, setActiveValue] = React.useState<string>(
    selected[0] ?? values[0] ?? ""
  );
  const toggle = (value: string) => {
    setActiveValue(value);
    onChange(
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value]
    );
  };
  const activeDescription = activeValue ? descriptions[activeValue] : undefined;

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "grid gap-2",
          compact ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"
        )}
      >
        {values.map((value) => {
          const isSelected = selected.includes(value);
          const selectedClass =
            selectedTone === "mint"
              ? "border-emerald-300 bg-emerald-50/45 dark:bg-emerald-950/40 text-foreground shadow-xs"
              : selectedTone === "amber"
                ? "border-amber-300 bg-amber-50/40 dark:bg-amber-950/40 text-foreground shadow-xs"
                : "border-blue-300 bg-blue-50/40 dark:bg-blue-950/40 text-foreground shadow-xs";
          return (
            <label
              key={value}
              className={cn(
                "group flex cursor-pointer items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm transition-colors",
                isSelected
                  ? selectedClass
                  : "border-border text-muted-foreground hover:border-border/80 hover:bg-muted/40"
              )}
              onFocus={() => setActiveValue(value)}
              onMouseEnter={() => setActiveValue(value)}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggle(value)}
                className="h-4 w-4 shrink-0 accent-foreground"
              />
              <span className="min-w-0 flex-1 truncate font-medium">{value}</span>
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  setActiveValue(value);
                }}
                className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-card hover:text-foreground"
                aria-label={`${value} açıklamasını göster`}
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </label>
          );
        })}
      </div>
      <div className="rounded-md border border-border bg-muted/30 p-3">
        <p className="text-xs font-semibold text-foreground">{detailTitle}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {activeDescription ?? emptyDetail}
        </p>
      </div>
    </div>
  );
}

function MeasurementSummary({
  state,
  technologies,
  requiredSkills,
  preferredSkills,
}: {
  state: FormState;
  technologies: string[];
  requiredSkills: string[];
  preferredSkills: string[];
}) {
  const hasAnySelection =
    technologies.length > 0 ||
    requiredSkills.length > 0 ||
    preferredSkills.length > 0 ||
    state.criticalSkillAreas.length > 0 ||
    state.evaluationPriorities.length > 0;

  return (
    <aside className="rounded-lg border border-border border-t-blue-300 bg-card p-4 shadow-xs xl:sticky xl:top-4 xl:self-start">
      <div>
        <p className="text-sm font-semibold text-foreground">
          NEDA ölçüm özeti
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {state.roleFamily} · {state.seniority}
        </p>
      </div>
      {hasAnySelection ? (
        <div className="mt-4 space-y-3">
          <SummaryChipList title="Teknolojiler" items={technologies} />
          <SummaryChipList
            title="Zorunlu yetkinlikler"
            items={requiredSkills}
          />
          <SummaryChipList
            title="Ek yetkinlikler"
            items={preferredSkills}
            emptyText="İsteğe bağlı"
          />
          <SummaryChipList
            title="Ölçülecek teknik alanlar"
            items={state.criticalSkillAreas}
          />
          <SummaryChipList
            title="Değerlendirme öncelikleri"
            items={state.evaluationPriorities}
          />
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Henüz seçim yapılmadı.
        </p>
      )}
    </aside>
  );
}

function SummaryChipList({
  title,
  items,
  emptyText = "Henüz seçim yok",
}: {
  title: string;
  items: string[];
  emptyText?: string;
}) {
  return (
    <div>
      <p className="text-xs font-semibold text-foreground">{title}</p>
      {items.length ? (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {items.slice(0, 6).map((item) => (
            <span
              key={item}
              className="rounded-full border border-border bg-card px-2 py-1 text-[11px] font-medium text-foreground"
            >
              {item}
            </span>
          ))}
          {items.length > 6 && (
            <span className="rounded-full border border-border bg-muted/30 px-2 py-1 text-[11px] text-muted-foreground">
              +{items.length - 6}
            </span>
          )}
        </div>
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">{emptyText}</p>
      )}
    </div>
  );
}

type ScenarioApproachOption = {
  formatKey: ScenarioFormatKey;
  formatLabel: string;
  internalPreference: FormState["scenarioPreference"];
  domainLabel: string;
  domainTags: string[];
  description: string;
  reason: string;
  outcome: string;
};

function ScenarioApproachRecommendationCard({
  recommendation,
  selectedApproach,
  alternatives,
  showAlternatives,
  focusSourceLabel,
  onUseRecommendation,
  onToggleAlternatives,
  onSelectAlternative,
}: {
  recommendation: ScenarioApproachOption;
  selectedApproach: ScenarioApproachOption;
  alternatives: ScenarioApproachOption[];
  showAlternatives: boolean;
  focusSourceLabel?: string;
  onUseRecommendation: () => void;
  onToggleAlternatives: () => void;
  onSelectAlternative: (option: ScenarioApproachOption) => void;
}) {
  return (
    <section className="rounded-lg border border-blue-200 dark:border-blue-900/50 border-t-blue-400 bg-card p-4 shadow-xs">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-foreground">
            NEDA’nın önerdiği değerlendirme yaklaşımı
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Burada belirli vaka seçilmez. NEDA bu yaklaşıma göre üç farklı
            senaryo önerisi oluşturur; final vaka sonraki ekranda firma
            tarafından seçilir.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button type="button" size="sm" onClick={onUseRecommendation}>
            Öneriyi kullan
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleAlternatives}
          >
            Değiştir
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="rounded-md border border-border bg-blue-50/40 dark:bg-blue-950/40 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-900 dark:text-blue-300">
            Önerilen format
          </p>
          <p className="mt-1 text-lg font-semibold leading-snug text-foreground">
            {recommendation.formatLabel}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-foreground/80">
            {recommendation.description}
          </p>
        </div>
        <div className="rounded-md border border-border bg-muted/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {focusSourceLabel ?? "Teknik odaklar"}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {recommendation.domainTags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-border bg-card px-2 py-1 text-xs font-medium text-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <GuideCard title="Neden bu yaklaşım?" tone="sky">
          {recommendation.reason}
        </GuideCard>
        <GuideCard title="Firma bu değerlendirmede neyi görecek?" tone="emerald">
          {recommendation.outcome}
        </GuideCard>
      </div>

      {showAlternatives && (
        <div className="mt-4 rounded-md border border-border bg-muted/60 p-3">
          <div className="mb-3">
            <p className="text-sm font-semibold text-foreground">
              Değerlendirme yaklaşımını değiştir
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Bunlar format seçenekleridir. Monitoring, backup veya HA gibi
              alanlar format değil, senaryo domain/odak bilgisidir.
            </p>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {alternatives.map((option) => {
              const isSelected =
                selectedApproach.internalPreference === option.internalPreference;
              return (
                <button
                  key={`${option.formatKey}-${option.internalPreference}`}
                  type="button"
                  onClick={() => onSelectAlternative(option)}
                  className={cn(
                    "rounded-md border bg-card p-3 text-left transition-colors",
                    isSelected
                      ? "border-blue-300 bg-blue-50/45 dark:bg-blue-950/40"
                      : "border-border hover:border-blue-200 dark:border-blue-900/50 hover:bg-blue-50/25 dark:bg-blue-950/40"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {option.formatLabel}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {option.description}
                      </p>
                    </div>
                    {isSelected && <Badge variant="info">Seçili</Badge>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function PreferenceStep({
  state,
  setField,
  onBackToPlan,
}: {
  state: FormState;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onBackToPlan: () => void;
}) {
  const plan = state.approvedEvaluationPlan;
  const approach = plan ? approachById(plan.approachId) : undefined;
  const measurementLabels =
    plan?.measurementAreaIds.map((id) => measurementAreaById(id)?.labels.tr ?? id) ??
    [];
  const priorityLabels =
    plan?.priorityIds.map((id) => priorityById(id)?.labels.tr ?? id) ?? [];
  const hasPlanSuggestion = Boolean(state.aiEvaluationPlanDraft);

  return (
    <Section
      title="Değerlendirme ve önizleme"
      description="Onaylı değerlendirme planını ve ek modülleri son kez gözden geçirin."
    >
      {!plan ? (
        <div className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="font-semibold">
              {hasPlanSuggestion ? "Plan önerisi onay bekliyor." : "Değerlendirme planı henüz hazırlanmadı."}
            </span>{" "}
            {hasPlanSuggestion
              ? "Senaryo üretimine geçmek için 3. adımda Planı onayla butonuna basın."
              : "Senaryo üretimi için önce 3. adımda AI plan oluşturup planı onaylayın."}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBackToPlan}
          >
            3. adıma dön ve planı onayla
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          <GuidanceCard title={evaluationIntentDisplayLabel(state, plan.evaluationIntent)} tone="emerald">
            {measurementLabels.join(", ")}
          </GuidanceCard>
          <GuidanceCard title={approach?.labels.tr ?? plan.approachId} tone="navy">
            {plan.durationMinutes} dakika · {plan.depth} ·{" "}
            {priorityLabels.join(", ")}
          </GuidanceCard>
        </div>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        <GuideCard title="Son kontrol">
          Analizi oluşturmadan önce rol, onaylı değerlendirme planı ve pratik
          bilgilerin doğru olduğundan emin olun.
        </GuideCard>
        <GuideCard title="NEDA ne yapacak?" tone="navy">
          Bu bilgilerle yalnızca onaylı plana bağlı senaryo paketi ve aday
          değerlendirme çerçevesi oluşturulur.
        </GuideCard>
      </div>
      <EnglishRoleFitSettings state={state} setField={setField} />
      <label className="flex items-start gap-3 rounded-lg border border-border bg-muted/60 p-3 text-sm">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground">
          <Info className="h-4 w-4" />
        </span>
        <input
          type="checkbox"
          checked={state.wantsCustomScenario}
          onChange={(event) =>
            setField("wantsCustomScenario", event.target.checked)
          }
          className="mt-1 h-4 w-4 shrink-0 accent-foreground"
        />
        <span>
          <span className="block font-medium text-foreground">
            Firma kendi senaryosunu da eklemek istiyor
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
            Elinizde gerçek bir vaka varsa NEDA bunu senaryo bağlamına dahil
            edebilir.
          </span>
        </span>
      </label>
      {state.wantsCustomScenario && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Özel senaryo metni">
            <Textarea
              value={state.customScenarioText}
              onChange={(event) =>
                setField("customScenarioText", event.target.value)
              }
              placeholder="Örn. Adaya son sprintte yaşadığımız raporlama tutarsızlığına benzer kısa bir problem vermek istiyoruz."
            />
          </Field>
          <Field label="Özel senaryo amacı">
            <Textarea
              value={state.customScenarioGoal}
              onChange={(event) =>
                setField("customScenarioGoal", event.target.value)
              }
              placeholder="Örn. Adayın debugging sırası, veri doğrulama yaklaşımı ve iletişim netliğini ölçmek."
            />
          </Field>
        </div>
      )}
      <FinalAnalysisSummary state={state} />
    </Section>
  );
}

function EnglishRoleFitSettings({
  state,
  setField,
}: {
  state: FormState;
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
}) {
  const toggleUseCase = (useCase: string) => {
    setField(
      "englishModuleUseCases",
      state.englishModuleUseCases.includes(useCase)
        ? state.englishModuleUseCases.filter((item) => item !== useCase)
        : [...state.englishModuleUseCases, useCase]
    );
  };

  return (
    <section className="rounded-lg border border-border border-t-blue-300 bg-card p-4 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-foreground">
            Ek değerlendirme modülü
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            İngilizce Rol Uyumu, adayın bu rol için gereken İngilizce teknik
            okuma/yazma veya iletişim sinyalini ölçer. Klasik dil sınavı
            değildir; senaryo bağlamında kısa cevaplar üzerinden değerlendirme
            yapar.
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-border bg-muted px-3 py-2 text-xs font-semibold text-foreground">
          <input
            type="checkbox"
            checked={state.englishModuleEnabled}
            onChange={(event) => {
              const enabled = event.target.checked;
              setField("englishModuleEnabled", enabled);
              setField("englishAssessmentMode", enabled ? "active" : "disabled");
              if (enabled && state.englishScoreImpact === "REPORT_ONLY") {
                setField("englishScoreImpact", "OVERALL_5");
              }
              if (enabled && state.voiceInterviewLanguageMode === "TURKISH") {
                setField("voiceInterviewLanguageMode", "TURKISH_PLUS_ONE_ENGLISH");
              }
            }}
            className="h-4 w-4 accent-foreground"
          />
          İngilizce Rol Uyumu
        </label>
      </div>

      {state.englishModuleEnabled && (
        <div className="mt-4 grid gap-4">
          <Field label="İngilizce kullanım amacı">
            <div className="grid gap-2 md:grid-cols-2">
              {ENGLISH_ROLE_FIT_USE_CASES.map((useCase) => (
                <label
                  key={useCase}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-md border p-3 text-xs leading-relaxed transition-colors",
                    state.englishModuleUseCases.includes(useCase)
                      ? "border-blue-300 bg-blue-50/35 dark:bg-blue-950/40 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-border hover:text-foreground"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={state.englishModuleUseCases.includes(useCase)}
                    onChange={() => toggleUseCase(useCase)}
                    className="mt-0.5 h-4 w-4 accent-foreground"
                  />
                  {useCase}
                </label>
              ))}
            </div>
          </Field>

          <div className="grid gap-4 lg:grid-cols-3">
            <Field label="Yoğunluk">
              <Select
                value={state.englishModuleIntensity}
                onChange={(event) =>
                  setField(
                    "englishModuleIntensity",
                    event.target.value as EnglishRoleFitIntensity
                  )
                }
              >
                <option value="SHORT">Kısa · 1 soru</option>
                <option value="STANDARD">Standart · 2 soru</option>
                <option value="STRONG">Güçlü · 2–3 soru</option>
              </Select>
            </Field>
            <Field label="Puan etkisi">
              <Select
                value={state.englishScoreImpact}
                onChange={(event) => {
                  const value = event.target.value as EnglishScoreImpact;
                  setField("englishScoreImpact", value);
                  setField(
                    "englishAssessmentMode",
                    value === "REPORT_ONLY" ? "report_only" : "active"
                  );
                }}
              >
                <option value="REPORT_ONLY">Sadece raporda göster</option>
                <option value="OVERALL_5">Overall’a %5 etki etsin</option>
                <option value="OVERALL_10">Overall’a %10 etki etsin</option>
              </Select>
            </Field>
            <Field label="Sesli mülakat dili">
              <Select
                value={state.voiceInterviewLanguageMode}
                onChange={(event) =>
                  setField(
                    "voiceInterviewLanguageMode",
                    event.target.value as VoiceInterviewLanguageMode
                  )
                }
              >
                <option value="TURKISH">Türkçe</option>
                <option value="TURKISH_PLUS_ONE_ENGLISH">
                  Türkçe + 1 kısa İngilizce doğrulama sorusu
                </option>
                <option value="FULL_ENGLISH">Tamamen İngilizce</option>
              </Select>
            </Field>
          </div>

          <div className="rounded-md border border-border border-l-emerald-300 bg-card p-3 text-xs leading-relaxed text-muted-foreground shadow-xs">
            Aday tarafında ayrı ve kısa bir mini adım görünür. Teknik senaryo
            skoru değişmez; overall etkisi yalnızca burada seçerseniz bounded
            şekilde uygulanır.
          </div>
        </div>
      )}
    </section>
  );
}

function SearchableChipInput({
  label,
  helper,
  placeholder,
  selected,
  preferredKinds,
  onChange,
}: {
  label: string;
  helper: string;
  placeholder: string;
  selected: string[];
  preferredKinds: JobAnalysisTermKind[];
  onChange: (values: string[]) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [isOpen, setIsOpen] = React.useState(false);
  const normalizedQuery = normalizeTerm(query);
  const selectedSet = new Set(selected.map(normalizeTerm));
  const suggestions = React.useMemo(
    () =>
      termSuggestions({
        query,
        selected,
        preferredKinds,
      }),
    [preferredKinds, query, selected]
  );
  const hasExactTerm = JOB_ANALYSIS_TERM_POOL.some(
    (term) => normalizeTerm(term.label) === normalizedQuery
  );
  const canCreate =
    query.trim().length > 1 && normalizedQuery && !selectedSet.has(normalizedQuery);

  const addValues = (value: string) => {
    const parsed = splitTags(value);
    if (!parsed.length) return;
    const next = [...selected];
    const nextSet = new Set(selectedSet);
    for (const item of parsed) {
      const normalized = normalizeTerm(item);
      if (!normalized || nextSet.has(normalized)) continue;
      next.push(item);
      nextSet.add(normalized);
    }
    if (next.length === selected.length) return;
    onChange(next);
    setQuery("");
    setIsOpen(true);
  };

  const addValue = (value: string) => {
    addValues(value);
  };

  const removeValue = (value: string) => {
    const normalizedValue = normalizeTerm(value);
    onChange(selected.filter((item) => normalizeTerm(item) !== normalizedValue));
  };

  return (
    <div className="space-y-2">
      <div>
        <Label>{label}</Label>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {helper}
        </p>
      </div>
      <div className="relative">
        <div className="rounded-md border border-input bg-card p-2 shadow-sm focus-within:ring-2 focus-within:ring-ring">
          <div className="mb-2 flex min-h-7 flex-wrap gap-1.5">
            {selected.length ? (
              selected.map((value) => (
                <span
                  key={value}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-1 text-xs font-medium text-foreground"
                >
                  {value}
                  <button
                    type="button"
                    onClick={() => removeValue(value)}
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-card hover:text-foreground"
                    aria-label={`${value} kaldır`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))
            ) : (
              <span className="py-1 text-xs text-muted-foreground">
                Henüz seçim yok.
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setIsOpen(true);
              }}
              onFocus={() => setIsOpen(true)}
              onBlur={() => window.setTimeout(() => setIsOpen(false), 120)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (canCreate || splitTags(query).length > 1)) {
                  event.preventDefault();
                  addValues(query);
                }
              }}
              onPaste={(event) => {
                const pasted = event.clipboardData.getData("text");
                const parsed = splitTags(pasted);
                if (parsed.length <= 1) return;
                event.preventDefault();
                addValues(pasted);
              }}
              placeholder={placeholder}
              className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>
        {isOpen && (suggestions.length > 0 || canCreate) && (
          <div className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-card p-1 shadow-lg">
            {suggestions.map((term) => (
              <button
                key={`${term.category}-${term.label}`}
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault();
                  addValue(term.label);
                }}
                className="flex w-full items-center justify-between gap-3 rounded px-2 py-2 text-left text-sm hover:bg-muted"
              >
                <span className="font-medium text-foreground">{term.label}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {term.category}
                </span>
              </button>
            ))}
            {canCreate && !hasExactTerm && (
              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault();
                  addValue(query);
                }}
                className="mt-1 flex w-full items-center gap-2 rounded border border-dashed border-border px-2 py-2 text-left text-sm font-medium text-foreground hover:bg-muted"
              >
                <Plus className="h-4 w-4" />
                “{query.trim()}” terimini ekle
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

type SoftTone =
  | "default"
  | "accent"
  | "sky"
  | "navy"
  | "violet"
  | "teal"
  | "emerald"
  | "amber";

function GuidanceCard({
  title,
  children,
  icon,
  tone = "default",
}: {
  title: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  tone?: SoftTone;
}) {
  return (
    <div
      className={cn(
        "rounded-md border p-3 text-sm leading-relaxed",
        softToneClass(tone)
      )}
    >
      <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {icon}
        <span>{title}</span>
      </div>
      <p>{children}</p>
    </div>
  );
}

function GuideRail({ children }: { children: React.ReactNode }) {
  return (
    <aside className="space-y-3 xl:sticky xl:top-4 xl:self-start">
      {children}
    </aside>
  );
}

function GuideCard({
  title,
  children,
  tone = "default",
}: {
  title: string;
  children: React.ReactNode;
  tone?: SoftTone;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-3 text-xs leading-relaxed shadow-xs",
        softToneClass(tone)
      )}
    >
      <p className="mb-1.5 font-semibold text-foreground">{title}</p>
      <div className="text-muted-foreground">{children}</div>
    </div>
  );
}

function InlineTip({
  title,
  children,
  tone = "default",
}: {
  title: string;
  children: React.ReactNode;
  tone?: SoftTone;
}) {
  return (
    <div
      className={cn(
        "mt-4 rounded-md border px-3 py-2 text-xs leading-relaxed",
        softToneClass(tone)
      )}
    >
      <span className="font-semibold text-foreground">{title}</span>
      <span className="text-muted-foreground"> · {children}</span>
    </div>
  );
}

function PreferenceSelectCard({
  label,
  helper,
  children,
}: {
  label: string;
  helper: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border border-t-blue-300 bg-card p-3 shadow-xs">
      <Field label={label} helper={helper}>
        {children}
      </Field>
    </div>
  );
}

function FinalAnalysisSummary({
  state,
}: {
  state: FormState;
}) {
  const practicalItems = practicalPreviewItems(state);
  const plan = state.approvedEvaluationPlan;
  const approach = plan ? approachById(plan.approachId) : undefined;
  const measurementLabels =
    plan?.measurementAreaIds.map((id) => measurementAreaById(id)?.labels.tr ?? id) ??
    [];
  const priorityLabels =
    plan?.priorityIds.map((id) => priorityById(id)?.labels.tr ?? id) ?? [];
  return (
    <div className="rounded-lg border border-border bg-muted/60 p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">
            Analiz önizlemesi
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Analizi oluşturmadan önce kurulum özetini hızlıca kontrol edin.
          </p>
        </div>
        <Badge variant="outline">Kurulum özeti</Badge>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <PreviewMetric
          label="Firma / sektör"
          value={`${state.companyName || "Firma adı yok"} · ${state.sector}`}
        />
        <PreviewMetric
          label="Rol / kıdem"
          value={`${state.roleFamily} · ${state.seniority}`}
        />
        <PreviewMetric
          label="Değerlendirme"
          value={
            plan
              ? `${plan.durationMinutes} dk · ${plan.depth}`
              : "Plan onayı bekleniyor"
          }
        />
        <PreviewMetric
          label="Değerlendirme yaklaşımı"
          value={approach?.labels.tr ?? "Plan onayı bekleniyor"}
        />
        <PreviewMetric
          label="Önerilen teknik odak"
          value={measurementLabels.slice(0, 3).join(" · ") || "Plan onayı bekleniyor"}
        />
        <PreviewMetric
          label="Ölçülecek alanlar"
          value={
            measurementLabels.length
              ? measurementLabels.join(", ")
              : "Henüz alan seçilmedi"
          }
        />
        <PreviewMetric
          label="Öncelikler"
          value={
            priorityLabels.length
              ? priorityLabels.join(", ")
              : "Henüz öncelik seçilmedi"
          }
        />
        <PreviewMetric
          label="İngilizce Rol Uyumu"
          value={
            state.englishModuleEnabled
              ? `${englishIntensityLabel(state.englishModuleIntensity)} · ${englishImpactLabel(state.englishScoreImpact)}`
              : "Kapalı"
          }
        />
        {practicalItems.length ? (
          <PreviewMetric
            label="Pratik bilgiler"
            value={practicalItems.join(" · ")}
          />
        ) : null}
      </div>
    </div>
  );
}

function practicalPreviewItems(state: FormState) {
  const salary = formatSalaryRange(practicalValuesFromFormState(state));
  return [
    state.practicalLocation ? `Lokasyon: ${state.practicalLocation}` : null,
    state.practicalWorkModel ? `Çalışma: ${state.practicalWorkModel}` : null,
    salary ? `Maaş: ${salary}` : null,
    state.practicalCompensationNote
      ? `Ücret/kontrat: ${state.practicalCompensationNote}`
      : null,
    state.practicalStartDateType
      ? `Başlama: ${
          state.practicalStartDateType === "Tarih seç"
            ? state.practicalStartDate
            : state.practicalStartDateType
        }`
      : null,
    state.practicalOnCallExpectation
      ? `${ON_CALL_DISPLAY_LABEL}: ${state.practicalOnCallExpectation}`
      : null,
  ].filter(Boolean) as string[];
}

function PreviewMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-border bg-card p-3 shadow-xs">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 line-clamp-2 text-xs font-medium leading-relaxed text-foreground">
        {value}
      </p>
    </div>
  );
}

function englishIntensityLabel(value: EnglishRoleFitIntensity) {
  if (value === "STANDARD") return "Standart";
  if (value === "STRONG") return "Güçlü";
  return "Kısa";
}

function englishImpactLabel(value: EnglishScoreImpact) {
  if (value === "OVERALL_5") return "%5 overall";
  if (value === "OVERALL_10") return "%10 overall";
  return "Sadece rapor";
}

function scenarioDisplayFromAnalysisOutput(analysis: JobAnalysisOutput) {
  return deriveScenarioTaxonomy({
    roleFamily: analysis.roleFamily,
    scenarioType: analysis.recommendedScenarioType,
    problemContext: analysis.scenarioBriefText,
    testedSkills: analysis.testedSkillRecommendations,
    measuredSkillAreas: analysis.criticalSkillAtlasAreas,
    supportingSkills: analysis.supportingSkillRecommendations,
  });
}

function buildScenarioApproachRecommendation(
  state: FormState
): ScenarioApproachOption {
  const taxonomy = deriveScenarioTaxonomy(scenarioTaxonomyInputFromState(state));
  return scenarioApproachOptionForFormat(state, taxonomy.formatKey, {
    domainLabel: taxonomy.domainLabel,
    domainTags: taxonomy.domainTags,
  });
}

function roleAwareScenarioApproachOptions(
  state: FormState
): ScenarioApproachOption[] {
  const recommendation = buildScenarioApproachRecommendation(state);
  const roleIdentityText = [state.roleFamily, state.jobTitle]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  const isDataRole =
    state.roleFamily === "Data/Analytics" ||
    /\b(data analyst|product analyst|analytics|analitik|bi)\b/i.test(
      roleIdentityText
    );
  const isSupportRole =
    /\b(support engineer|technical support|customer support|implementation consultant|customer implementation|client onboarding|ticket|sla|destek uzman|teknik destek|müşteri destek|musteri destek)\b/i.test(roleIdentityText);
  const isBackendRole =
    state.roleFamily === "Backend" || /\bbackend\b/i.test(roleIdentityText);
  const formats: ScenarioFormatKey[] = isDataRole
    ? ["DATA_METRIC_ANALYSIS", "TEST_VALIDATION", "SYSTEM_DESIGN_DECISION"]
    : isSupportRole
      ? ["CUSTOMER_SUPPORT_TRIAGE", "PROCESS_DOCUMENTATION", "TEST_VALIDATION"]
      : recommendation.formatKey === "OPERATIONAL_INCIDENT_REVIEW"
        ? [
            "OPERATIONAL_INCIDENT_REVIEW",
            "TEST_VALIDATION",
            "SYSTEM_DESIGN_DECISION",
            "PROCESS_DOCUMENTATION",
          ]
        : isBackendRole
          ? ["FEATURE_IMPLEMENTATION", "CODE_DEBUGGING", "SYSTEM_DESIGN_DECISION", "TEST_VALIDATION"]
          : [
              "INTERNAL_TOOL_IMPLEMENTATION",
              "FEATURE_IMPLEMENTATION",
              "CODE_DEBUGGING",
              "TEST_VALIDATION",
              "PROCESS_DOCUMENTATION",
              "DATA_METRIC_ANALYSIS",
            ];

  return uniqueFormats([recommendation.formatKey, ...formats]).map((format) =>
    scenarioApproachOptionForFormat(state, format, {
      domainLabel: recommendation.domainLabel,
      domainTags: recommendation.domainTags,
    })
  );
}

function evaluationIntentDisplayLabel(
  state: Pick<FormState, "roleFamily" | "jobTitle">,
  intent: EvaluationIntent,
  fallback = EVALUATION_INTENT_LABELS[intent]
) {
  if (
    intent === "balanced_evidence" &&
    /AI Evaluation|LLM Evaluation|Content Quality|QA/i.test(
      [state.roleFamily, state.jobTitle].join(" ")
    )
  ) {
    return "Dengeli değerlendirme kanıtı";
  }
  return fallback;
}

function scenarioApproachOptionForFormat(
  state: FormState,
  formatKey: ScenarioFormatKey,
  domain: Pick<ScenarioApproachOption, "domainLabel" | "domainTags">
): ScenarioApproachOption {
  return {
    formatKey,
    formatLabel: SCENARIO_FORMAT_LABELS[formatKey],
    internalPreference: internalScenarioPreferenceForFormat(formatKey, state),
    domainLabel: domain.domainLabel,
    domainTags: domain.domainTags,
    description: scenarioApproachDescription(formatKey),
    reason: scenarioApproachReason(formatKey, state),
    outcome: scenarioApproachOutcome(formatKey),
  };
}

function internalScenarioPreferenceForFormat(
  formatKey: ScenarioFormatKey,
  state: FormState
): FormState["scenarioPreference"] {
  const isSenior = isSeniorSeniority(state.seniority);
  if (formatKey === "TEST_VALIDATION") return "Test/kalite senaryosu";
  if (formatKey === "INTERNAL_TOOL_IMPLEMENTATION") return "Ürün/veri akışı senaryosu";
  if (formatKey === "FEATURE_IMPLEMENTATION") return "Kod okuma senaryosu";
  if (formatKey === "SYSTEM_DESIGN_DECISION") {
    return isSenior ? "Mimari karar review’u" : "Mimari karar senaryosu";
  }
  if (formatKey === "DATA_METRIC_ANALYSIS") return "Ürün/veri akışı senaryosu";
  if (formatKey === "PROCESS_DOCUMENTATION") return "Kod okuma senaryosu";
  if (formatKey === "OPERATIONAL_INCIDENT_REVIEW") {
    return isSenior ? "Incident / production readiness review’u" : "Debugging senaryosu";
  }
  if (formatKey === "CUSTOMER_SUPPORT_TRIAGE") return "Debugging senaryosu";
  return "Debugging senaryosu";
}

function scenarioTaxonomyInputFromState(state: FormState) {
  return {
    roleFamily: state.roleFamily,
    jobTitle: state.jobTitle,
    scenarioType: state.scenarioPreference,
    title: state.jobTitle,
    problemContext: [
      state.scenarioFocusNote
        ? `Firma tarafından seçilen odak: ${state.scenarioFocusNote}`
        : "",
      state.jobPostText,
      state.realBusinessProblems,
      state.firstMonthResponsibilities,
      state.successDefinition,
    ].join(" "),
    candidateTask: [
      state.analysisDepth,
      state.candidateTimeLimit,
      state.customScenarioText,
      state.customScenarioGoal,
    ].join(" "),
    testedSkills: [
      ...splitTags(state.techStackText),
      ...splitTags(state.mustHaveSkillsText),
      ...state.criticalSkillAreas,
    ],
    measuredSkillAreas: state.criticalSkillAreas,
    supportingSkills: splitTags(state.niceToHaveSkillsText),
  };
}

function uniqueFormats(values: ScenarioFormatKey[]) {
  return Array.from(new Set(values));
}

function scenarioApproachDescription(formatKey: ScenarioFormatKey) {
  const descriptions: Record<ScenarioFormatKey, string> = {
    CODE_DEBUGGING:
      "Kod, API response, state veya teknik davranıştaki hatayı kanıtla ayrıştırma yaklaşımını ölçer.",
    FEATURE_IMPLEMENTATION:
      "Seçilen özelliğin API, UI, veri modeli, validation ve hata davranışını uçtan uca tasarlama yaklaşımını ölçer.",
    INTERNAL_TOOL_IMPLEMENTATION:
      "İç operasyon paneli veya admin aracında API + UI flow, veri doğrulama ve uygulama seviyesi kararları ölçer.",
    OPERATIONAL_INCIDENT_REVIEW:
      "Canlı sistem alarmı, log/metrik inceleme, risk ayrımı ve eskalasyon yaklaşımını ölçer.",
    DATA_METRIC_ANALYSIS:
      "Dashboard, raw data, SQL doğrulama ve metrik farkı yorumlama yaklaşımını ölçer.",
    TEST_VALIDATION:
      "Backup, restore, veri bütünlüğü, API contract veya operasyonun gerçekten başarılı olup olmadığını doğrulama yaklaşımını ölçer.",
    AI_RESPONSE_EVALUATION:
      "AI/chatbot yanıtlarını doğruluk, faydalılık, ton, güvenlik ve bias riski açısından kanıta dayalı değerlendirme yaklaşımını ölçer.",
    SYSTEM_DESIGN_DECISION:
      "Alternatif çözümler, operasyonel riskler ve teknik trade-off kararlarını ölçer.",
    CUSTOMER_SUPPORT_TRIAGE:
      "Müşteri vakasında ticket triage, log/API kanıtı, konfigürasyon kontrolü ve eskalasyon iletişimini ölçer.",
    PROCESS_DOCUMENTATION:
      "Runbook, operasyon adımları, ekip iletişimi ve eskalasyon disiplinini ölçer.",
  };
  return descriptions[formatKey];
}

function scenarioApproachReason(formatKey: ScenarioFormatKey, state: FormState) {
  if (formatKey === "OPERATIONAL_INCIDENT_REVIEW") {
    return "Bu rol operasyon, monitoring, backup/recovery veya yüksek erişilebilirlik sorumlulukları içeriyor. Bu nedenle adayın kod yazmasından çok ilk inceleme, kanıt sırası, risk ayrımı ve doğru eskalasyon davranışının ölçülmesi önerilir.";
  }
  if (formatKey === "DATA_METRIC_ANALYSIS") {
    return "Bu rol metrik, dashboard, SQL veya veri kalitesi kararlarıyla ilişkili görünüyor. Bu nedenle adayın veri kaynağı, metrik tanımı ve iş etkisi arasındaki bağlantıyı kurması önerilir.";
  }
  if (formatKey === "CUSTOMER_SUPPORT_TRIAGE") {
    return "Bu rol müşteri problemi, teknik kanıt toplama ve doğru eskalasyon davranışı gerektiriyor. Bu nedenle adayın iletişim ile teknik doğrulamayı birlikte yürütmesi önerilir.";
  }
  if (formatKey === "INTERNAL_TOOL_IMPLEMENTATION") {
    return "Bu rol iç operasyon, panel, dashboard, API/UI veya veri modeli geliştirme bağlamı içeriyor. Bu nedenle adayın müşteri destek triage’ı değil, iç araç/feature akışını uçtan uca nasıl kurduğunun ölçülmesi önerilir.";
  }
  if (formatKey === "FEATURE_IMPLEMENTATION") {
    return "Bu rol feature geliştirme, API/UI akışı, validation veya data model kararlarıyla ilişkili görünüyor. Adayın teknik kapsamı, edge-case’leri ve uygulama kararını açıklaması önerilir.";
  }
  if (formatKey === "TEST_VALIDATION") {
    return "Bu rolde doğrulama kalitesi önemli görünüyor. Adayın operasyonun veya teknik düzeltmenin gerçekten başarılı olduğunu hangi kanıtlarla göstereceği ölçülür.";
  }
  if (formatKey === "AI_RESPONSE_EVALUATION") {
    return "Bu rol AI/chatbot yanıtlarını değerlendirme, kanıtlı karar verme ve structured feedback üretme beklentisi içeriyor. Bu nedenle adayın teknik implementation değil, yanıt kalitesi ve risk ayrımını nasıl yaptığı ölçülür.";
  }
  if (formatKey === "SYSTEM_DESIGN_DECISION") {
    return "Bu rol teknik karar ve trade-off açıklaması gerektiriyor. Adayın alternatifleri, riskleri ve sürdürülebilir çözümü nasıl tarttığı ölçülür.";
  }
  if (state.roleFamily === "Frontend") {
    return "Bu rol API response, component state, loading/error ve UI render davranışlarıyla ilişkili görünüyor. Adayın problemi kanıtla ayrıştırması önerilir.";
  }
  return "NEDA bu rolün teknik iş bağlamına göre adayın problem inceleme, kanıt sırası ve çözüm gerekçesini ölçen bir format önerir.";
}

function scenarioApproachOutcome(formatKey: ScenarioFormatKey) {
  const outcomes: Record<ScenarioFormatKey, string> = {
    CODE_DEBUGGING:
      "Adayın teknik problemi hangi kanıtlarla ayrıştırdığı, semptom/kök neden ilişkisini nasıl kurduğu ve çözüm kararını nasıl gerekçelendirdiği görülecek.",
    FEATURE_IMPLEMENTATION:
      "Adayın feature davranışını, API/UI/veri akışını, validation ve edge-case kararlarını nasıl bağladığı görülecek.",
    INTERNAL_TOOL_IMPLEMENTATION:
      "Adayın iç operasyon paneli veya admin aracında API, UI, veri modeli ve doğrulama kararlarını nasıl uçtan uca kurduğu görülecek.",
    OPERATIONAL_INCIDENT_REVIEW:
      "Adayın canlı sisteme benzer bir problemde hangi log ve metriklere baktığı, teknik riski nasıl ayırdığı ve ne zaman eskalasyon yaptığı görülecek.",
    DATA_METRIC_ANALYSIS:
      "Adayın dashboard sonucunu raw data veya SQL ile nasıl doğruladığı ve metrik farkının iş kararına etkisini nasıl yorumladığı görülecek.",
    TEST_VALIDATION:
      "Adayın başarı sinyalini hangi test, log, çıktı veya veri doğrulamasıyla kanıtladığı görülecek.",
    AI_RESPONSE_EVALUATION:
      "Adayın hangi yanıtı seçtiği, kararını metin içi kanıtla nasıl desteklediği ve güvenli/faydalı düzeltmeyi nasıl önerdiği görülecek.",
    SYSTEM_DESIGN_DECISION:
      "Adayın teknik seçenekleri, trade-off’ları, riskleri ve sürdürülebilirlik kararını nasıl anlattığı görülecek.",
    CUSTOMER_SUPPORT_TRIAGE:
      "Adayın müşteri etkisini, log/API kanıtını, konfigürasyon kontrolünü ve eskalasyon mesajını nasıl yapılandırdığı görülecek.",
    PROCESS_DOCUMENTATION:
      "Adayın runbook, operasyon sırası, ekip devri ve eskalasyon notunu ne kadar net kurduğu görülecek.",
  };
  return outcomes[formatKey];
}

function recommendedDurationForDepth(
  depth: FormState["analysisDepth"]
): FormState["candidateTimeLimit"] {
  if (depth === "Hızlı Analiz") return "12 dakika";
  if (depth === "Dengeli Analiz" || depth === "Orta Seviye Analiz") {
    return "20 dakika";
  }
  if (depth === "İleri Seviye Analiz") return "40 dakika";
  return "55 dakika";
}

function analysisDepthDescription(depth: FormState["analysisDepth"]) {
  const descriptions: Record<FormState["analysisDepth"], string> = {
    "Hızlı Analiz":
      "Kısa sürede temel teknik sinyal almak için uygundur. Junior roller ve ilk eleme için önerilir.",
    "Dengeli Analiz":
      "Teknik derinlik ve aday süresi arasında dengeli bir değerlendirme sağlar.",
    "Orta Seviye Analiz":
      "Biraz daha fazla bağlam ve karar gerekçesi görmek istediğiniz roller için uygundur.",
    "İleri Seviye Analiz":
      "Daha kapsamlı senaryolar ve daha ayrıntılı teknik karar sinyalleri için uygundur.",
    "Derin Analiz":
      "Kıdemli veya kritik roller için daha uzun düşünme, doğrulama ve trade-off alanı açar.",
  };
  return descriptions[depth];
}

export function AnalysisResult({
  analysis,
  analysisId,
  createdAt,
}: {
  analysis: JobAnalysisOutput;
  analysisId?: string;
  createdAt?: string;
}) {
  const businessProblems = sanitizeBusinessProblemBullets(
    analysis.businessProblems
  );
  const scenarioDisplay = scenarioDisplayFromAnalysisOutput(analysis);

  return (
    <Card className="border-border/70">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
              NEDA İlan Analizi
            </CardTitle>
            <CardDescription>
              NEDA bu ilan için ölçülmesi gereken alanları önerdi.
            </CardDescription>
          </div>
          {analysisId && (
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="font-mono">
                {analysisId.slice(0, 10)}
              </Badge>
              <Link
                href="/company/job-analyses"
                className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-muted"
              >
                Analizler listesine dön
              </Link>
              <Link
                href="/company/job-analysis"
                className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-muted"
              >
                Yeni analiz oluştur
              </Link>
              <Link
                href={`/company/job-analysis/${analysisId}`}
                className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                Kaydı aç
              </Link>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <ResultBlock title="Firma bağlamı özeti">
          <p>{analysis.companyContextSummary}</p>
        </ResultBlock>

        <div className="grid gap-4 md:grid-cols-3">
          <Metric label="Rol ailesi" value={analysis.roleFamily} />
          <Metric label="Tahmini seviye" value={analysis.seniority} />
          <Metric label="Önerilen süre" value={analysis.recommendedDuration} />
        </div>

        <ResultBlock title="Öne çıkan iş problemleri">
          <BulletList items={businessProblems} />
        </ResultBlock>

        <div className="grid gap-4 lg:grid-cols-3">
          <ResultBlock title="Kritik Skill Atlas alanları">
            <ChipList items={analysis.criticalSkillAtlasAreas} />
          </ResultBlock>
          <ResultBlock title="Test edilecek yetenek önerisi">
            <ChipList items={analysis.testedSkillRecommendations} />
          </ResultBlock>
          <ResultBlock title="Destekleyici yetenek önerisi">
            <ChipList items={analysis.supportingSkillRecommendations} tone="info" />
            <p className="mt-2 text-xs text-muted-foreground">
              Destekleyici yetenekler profil bağlamıdır; doğrudan test edilmiş
              kabul edilmez.
            </p>
          </ResultBlock>
        </div>

        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <Metric
            label="Senaryo formatı"
            value={scenarioDisplay.formatLabel}
          />
          <ResultBlock title="Senaryo motoru brief’i">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {scenarioDisplay.domainTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-border bg-muted/30 px-2 py-1 text-xs font-medium text-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
            <p>{analysis.scenarioBriefText}</p>
          </ResultBlock>
        </div>

        {analysis.customScenarioIncluded && (
          <ResultBlock title="Firma senaryosu eklendi">
            <p>
              {analysis.customScenarioNote ??
                "NEDA ileride bu senaryonun hangi becerileri ölçtüğünü ayrıca analiz edecek."}
            </p>
          </ResultBlock>
        )}

        {createdAt && (
          <p className="text-xs text-muted-foreground">
            Kayıt tarihi: {new Date(createdAt).toLocaleString("tr-TR")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-lg border border-border bg-muted/20 p-4">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

function FormGroup({
  title,
  description,
  children,
  tone = "default",
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  tone?: SoftTone;
}) {
  return (
    <section
      className={cn(
        "space-y-4 rounded-lg border p-4",
        softToneClass(tone)
      )}
    >
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
    </section>
  );
}

function softToneClass(tone: SoftTone) {
  if (tone === "accent" || tone === "teal" || tone === "emerald") {
    return "border-border border-l-emerald-300 bg-card text-foreground shadow-xs";
  }
  if (tone === "sky") {
    return "border-border border-l-blue-300 bg-card text-foreground shadow-xs";
  }
  if (tone === "navy") {
    return "border-border border-t-blue-300 bg-card text-foreground shadow-xs";
  }
  if (tone === "violet") {
    return "border-border border-l-blue-300 bg-card text-foreground shadow-xs";
  }
  if (tone === "amber") {
    return "border-border border-l-amber-300 bg-card text-foreground shadow-xs";
  }
  return "border-border bg-card text-foreground shadow-xs";
}

function Field({
  label,
  children,
  helper,
}: {
  label: string;
  children: React.ReactNode;
  helper?: string;
}) {
  return (
    <div className="space-y-2">
      <div>
        <Label>{label}</Label>
        {helper && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {helper}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

function LongTextareaField({
  label,
  helper,
  value,
  onChange,
  placeholder,
  minHeight = "default",
}: {
  label: string;
  helper: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  minHeight?: "default" | "large";
}) {
  return (
    <div className="max-w-3xl">
      <Field label={label} helper={helper}>
        <Textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={cn(
            "resize-y leading-relaxed",
            minHeight === "large" ? "min-h-[128px]" : "min-h-[96px]"
          )}
        />
      </Field>
    </div>
  );
}

function ResultBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-border bg-card p-4 text-sm leading-relaxed text-foreground/85">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/60" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function ChipList({
  items,
  tone = "default",
}: {
  items: string[];
  tone?: "default" | "info";
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.length ? (
        items.map((item) => (
          <span
            key={item}
            className={`rounded-full border px-2 py-1 text-xs font-medium ${
              tone === "info"
                ? "border-sky-100 dark:border-sky-900/50 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300"
                : "border-border bg-muted/40 text-foreground"
            }`}
          >
            {item}
          </span>
        ))
      ) : (
        <span className="text-xs text-muted-foreground">Belirtilmedi</span>
      )}
    </div>
  );
}

function termSuggestions({
  query,
  selected,
  preferredKinds,
}: {
  query: string;
  selected: string[];
  preferredKinds: JobAnalysisTermKind[];
}) {
  const selectedSet = new Set(selected.map(normalizeTerm));
  const normalizedQuery = normalizeTerm(query);
  const matches = JOB_ANALYSIS_TERM_POOL.filter((term) => {
    if (selectedSet.has(normalizeTerm(term.label))) return false;
    if (!normalizedQuery) return preferredKinds.includes(term.kind);
    return (
      normalizeTerm(term.label).includes(normalizedQuery) ||
      normalizeTerm(term.category).includes(normalizedQuery)
    );
  });

  return matches
    .sort((a, b) => {
      const aPreferred = preferredKinds.includes(a.kind) ? 0 : 1;
      const bPreferred = preferredKinds.includes(b.kind) ? 0 : 1;
      if (aPreferred !== bPreferred) return aPreferred - bPreferred;
      return a.label.localeCompare(b.label, "tr");
    })
    .slice(0, 8);
}

function normalizeTerm(value: string) {
  return value.trim().toLocaleLowerCase("tr-TR");
}

function sectorExamples(sector: FormState["sector"]) {
  if (sector === "SaaS") {
    return {
      productType:
        "Örn. B2B SaaS paneli, müşteri yönetim platformu, abonelik tabanlı dashboard",
      targetUsers:
        "Örn. operasyon ekipleri, müşteri temsilcileri, müşteri başarı ekipleri",
      companyDescription:
        "Örn. Şirketlerin müşteri süreçlerini, görevlerini ve raporlarını tek panelden takip ettiği bir SaaS platformu geliştiriyoruz.",
      realBusinessProblems:
        "Örn. Dashboard verileri tutarsız geliyor, kullanıcı yetkileri yanlış uygulanıyor veya müşteri işlemleri manuel düzeltilmek zorunda kalıyor.",
    };
  }
  if (sector === "Logistics") {
    return {
      productType:
        "Örn. filo takip paneli, rota planlama sistemi, operasyon yönetim platformu",
      targetUsers:
        "Örn. saha ekipleri, operasyon yöneticileri, şoförler, müşteri operasyon ekipleri",
      companyDescription:
        "Örn. Araç, rota, görev ve operasyon süreçlerini takip eden bir lojistik yönetim platformu geliştiriyoruz.",
      realBusinessProblems:
        "Örn. Araç konumu geç güncelleniyor, rota verileri tutarsız geliyor veya operasyon ekibi bazı takipleri manuel yapmak zorunda kalıyor.",
    };
  }
  if (sector === "EdTech") {
    return {
      productType:
        "Örn. online eğitim platformu, öğrenme analitiği paneli, kurs takip sistemi",
      targetUsers:
        "Örn. öğrenciler, eğitmenler, mezunlar, kariyer ekipleri, eğitim operasyon ekipleri",
      companyDescription:
        "Örn. Öğrenci ilerlemesi, kurs tamamlama, değerlendirme ve kariyer çıktılarının takip edildiği bir EdTech platformu geliştiriyoruz.",
      realBusinessProblems:
        "Örn. Kurs tamamlama verileri farklı ekranlarda farklı görünüyor, öğrenci aktivitesi doğru ölçülmüyor veya raporlar ekipler arasında tutarsız yorumlanıyor.",
    };
  }

  return {
    productType:
      "Örn. B2B SaaS paneli, mobil uygulama, iç operasyon platformu",
    targetUsers:
      "Örn. operasyon ekipleri, öğrenciler, saha ekipleri, müşteri temsilcileri",
    companyDescription:
      "Örn. Kullanıcıların görevlerini, işlemlerini ve raporlarını takip ettiği bir dijital ürün geliştiriyoruz.",
    realBusinessProblems:
      "Örn. Kullanıcılar kritik işlemi tamamladıktan sonra yanlış durum görüyor, veriler tutarsız geliyor veya ekip bazı kayıtları manuel düzeltmek zorunda kalıyor.",
  };
}

function realProblemGuideExample(sector: FormState["sector"]) {
  return sectorExamples(sector).realBusinessProblems.replace(/^Örn\.\s*/, "");
}

function splitTags(value: string) {
  return parseAtomicSkillTags(value);
}

const PROTECTED_SLASH_TERMS = [
  "CI/CD",
  "UI/UX",
  "A/B",
  "TCP/IP",
  "HTTP/HTTPS",
  "I/O",
] as const;

export function parseAtomicSkillTags(value: string) {
  const placeholders = new Map<string, string>();
  let normalized = String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[–—]/g, "-");

  PROTECTED_SLASH_TERMS.forEach((term, index) => {
    const placeholder = `__NEDA_SLASH_TERM_${index}__`;
    placeholders.set(placeholder, term);
    normalized = normalized.replace(
      new RegExp(escapeRegExp(term), "gi"),
      placeholder
    );
  });

  normalized = normalized
    .replace(/^\s*(?:[-•*]|\d+[.)])\s+/gm, "")
    .replace(/[•]/g, "\n")
    .replace(/[;,]/g, "\n")
    .replace(/\s+\/\s+/g, "\n");

  const seen = new Set<string>();
  return normalized
    .split(/\n+/)
    .map((item) =>
      Array.from(placeholders.entries()).reduce(
        (text, [placeholder, original]) =>
          text.replace(new RegExp(escapeRegExp(placeholder), "g"), original),
        item
      )
    )
    .map((item) =>
      item
        .replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter((item) => item.length > 0)
    .filter((item) => {
      const normalizedItem = normalizeTerm(item);
      if (!normalizedItem || seen.has(normalizedItem)) return false;
      seen.add(normalizedItem);
      return true;
    });
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function adjustMustHaveSkillsForImportReview(
  value: string | undefined,
  haRequirement?: ImportReviewAnswers["haRequirement"]
) {
  if (haRequirement !== "learnable" && haRequirement !== "nice_to_have") {
    return value;
  }
  return splitTags(value ?? "")
    .filter((item) => !/Patroni|HA|cluster/i.test(item))
    .join(", ");
}

function adjustNiceToHaveSkillsForImportReview(
  value: string | undefined,
  haRequirement?: ImportReviewAnswers["haRequirement"]
) {
  const items = splitTags(value ?? "");
  if (haRequirement === "learnable" || haRequirement === "nice_to_have") {
    items.push("Patroni/HA farkındalığı");
  }
  return Array.from(new Set(items)).join(", ");
}

type EditedImportValues = {
  companyName?: string;
  sector?: string;
  productType?: string;
  companyDescription?: string;
  jobTitle?: string;
  roleFamily?: string;
  roleSpecialization?: string;
  seniority?: string;
  jobPostText?: string;
  firstMonthResponsibilities?: string;
  successDefinition?: string;
  techStackText?: string;
  mustHaveSkillsText?: string;
  niceToHaveSkillsText?: string;
  criticalSkillAreas?: string[];
  englishModuleEnabled?: boolean;
  englishModuleUseCases?: string[];
  englishModuleIntensity?: string;
};

function buildEditedImportValues(
  analysis: AiJobPostImportAnalysis,
  edits: ImportFieldEdits
): EditedImportValues {
  const listToText = (items?: string[]) => items?.join(", ");
  return {
    companyName: editedString(edits, "company.name", analysis.company.name.value),
    sector: editedString(edits, "company.sector", analysis.company.sector.value),
    productType: editedString(
      edits,
      "company.productContext",
      analysis.company.productContext.value
    ),
    companyDescription: editedString(
      edits,
      "company.companyDescription",
      analysis.company.companyDescription.value
    ),
    jobTitle: editedString(edits, "role.title", analysis.role.title.value),
    roleFamily: editedString(edits, "role.family", analysis.role.family.value),
    roleSpecialization: editedString(
      edits,
      "role.specialization",
      analysis.role.specialization.value
    ),
    seniority: editedString(edits, "role.seniority", analysis.role.seniority.value),
    jobPostText: editedString(edits, "role.summary", analysis.role.summary.value),
    firstMonthResponsibilities: listToText(
      editedList(edits, "responsibilities", analysis.responsibilities.value)
    ),
    successDefinition: editedString(
      edits,
      "role.successExpectation",
      analysis.role.successExpectation.value
    ),
    techStackText: listToText(
      editedList(edits, "technologies", analysis.technologies.value)
    ),
    mustHaveSkillsText: listToText(
      editedList(
        edits,
        "requiredQualifications",
        analysis.requiredQualifications.value
      )
    ),
    niceToHaveSkillsText: listToText(
      editedList(
        edits,
        "preferredQualifications",
        analysis.preferredQualifications.value
      )
    ),
    criticalSkillAreas: editedList(
      edits,
      "nedaSuggestions.measuredAreas",
      analysis.nedaSuggestions.measuredAreas.value
    ),
    englishModuleEnabled: editedEnglishEnabled(
      edits,
      "language.englishRequired",
      analysis.language.englishRequired.value
    ),
    englishModuleUseCases: editedList(
      edits,
      "language.englishUseCases",
      analysis.language.englishUseCases.value
    ),
    englishModuleIntensity: editedString(
      edits,
      "language.recommendedIntensity",
      analysis.language.recommendedIntensity.value
    ),
  };
}

function reconciledSuggestion(
  analysis: AiJobPostImportAnalysis,
  field: ReconciledJobContext["fieldSuggestions"][number]["field"]
) {
  const suggestion = analysis.reconciledContext?.fieldSuggestions.find(
    (item) =>
      item.field === field &&
      item.suggestedValue?.trim() &&
      item.confidence !== "low"
  );
  return suggestion?.suggestedValue?.trim();
}

function initialImportReviewAnswersForAnalysis(
  analysis: AiJobPostImportAnalysis
): ImportReviewAnswers {
  const answers = emptyImportReviewAnswerState();
  const englishValue = stringFromImportEditValue(
    analysis.language.englishRequired.value
  );
  if (/^Aç$/i.test(englishValue)) {
    answers.englishEnabled = "enable";
  } else if (/Sadece raporda|öneri/i.test(englishValue)) {
    answers.englishEnabled = "report_only";
  } else if (/Kapalı|Hayır/i.test(englishValue)) {
    answers.englishEnabled = "disable";
  } else if (analysis.language.englishRequired.needsHumanReview) {
    answers.englishEnabled = "decide_later";
  }
  return answers;
}

function transferSectorDisplay(
  analysis: AiJobPostImportAnalysis,
  edited: EditedImportValues
) {
  const mapping = canonicalizeImportedSector({
    importedSectorLabel:
      edited.sector ??
      analysis.company.sector.value ??
      analysis.importContext.originalSectorLabel ??
      analysis.prefill.sector,
    productType: edited.productType ?? analysis.prefill.productType,
    companyDescription:
      edited.companyDescription ?? analysis.prefill.companyDescription,
    allowedSectorOptions: SECTOR_CATALOG_LABELS,
  });
  return mapping.originalSectorLabel
    ? `${mapping.canonicalSector} · ${mapping.originalSectorLabel}`
    : mapping.canonicalSector;
}

function buildPracticalFormPrefill(
  analysis: AiJobPostImportAnalysis,
  edits: ImportFieldEdits,
  answers: ImportReviewAnswers
) {
  const values = answers.practicalValues;
  const editedLocation = editedString(
    edits,
    "practical.location",
    analysis.practical.location.value
  );
  const editedWorkModel = editedString(
    edits,
    "practical.workModel",
    analysis.practical.workModel.value
  );
  const editedStartDate = editedString(
    edits,
    "practical.startDate",
    analysis.practical.startDate.value
  );
  const editedOnCall = editedString(
    edits,
    "practical.onCallOrShift",
    analysis.practical.onCallOrShift.value
  );
  const extractedSalary = parseImportedSalaryRange(
    editedString(edits, "practical.salaryRange", analysis.practical.salaryRange.value) ??
      nonMissingFieldValue(analysis.practical.salaryRange)
  );
  const hasManualSalary = Boolean(values.salaryMin?.trim() || values.salaryMax?.trim());

  return {
    location:
      values.location?.trim() ||
      editedLocation ||
      nonMissingFieldValue(analysis.practical.location),
    workModel:
      values.workModel ??
      (normalizeWorkModel(editedWorkModel) ||
        normalizeWorkModel(nonMissingFieldValue(analysis.practical.workModel))),
    salaryMin: values.salaryMin || extractedSalary.salaryMin,
    salaryMax: values.salaryMax || extractedSalary.salaryMax,
    salaryCurrency:
      hasManualSalary || values.salaryCurrency !== "TRY"
        ? values.salaryCurrency
        : extractedSalary.salaryCurrency ?? values.salaryCurrency,
    compensationNote: buildImportedCompensationNote(analysis),
    startDateType:
      values.availability ??
      optionOrUndefined(PRACTICAL_START_DATE_TYPES, editedStartDate) ??
      optionOrUndefined(
        PRACTICAL_START_DATE_TYPES,
        nonMissingFieldValue(analysis.practical.startDate)
      ),
    startDate: values.availabilityDate,
    onCallExpectation: shouldShowOnCallFieldForAnalysis(analysis)
      ? values.onCallOrShift ??
        optionOrUndefined(PRACTICAL_ON_CALL_EXPECTATIONS, editedOnCall) ??
        optionOrUndefined(
          PRACTICAL_ON_CALL_EXPECTATIONS,
          nonMissingFieldValue(analysis.practical.onCallOrShift)
        )
      : undefined,
  };
}

function buildImportedCompensationNote(analysis: AiJobPostImportAnalysis) {
  return uniqueTextParts([
    nonMissingFieldValue(analysis.practical.employmentType),
    nonMissingFieldValue(analysis.practical.contractType),
    /hour|hr|saat/i.test(analysis.practical.salaryRange.value ?? "")
      ? nonMissingFieldValue(analysis.practical.salaryRange)
      : null,
  ]).join(" · ");
}

function shouldShowOnCallFieldForAnalysis(analysis: AiJobPostImportAnalysis) {
  return shouldShowOnCallForText([
    analysis.role.title.value,
    analysis.role.family.value,
    analysis.role.specialization.value,
    analysis.role.summary.value,
    ...(analysis.responsibilities.value ?? []),
    ...(analysis.requiredQualifications.value ?? []),
    ...(analysis.preferredQualifications.value ?? []),
    ...(analysis.technologyGroups.primaryTechnologies.value ?? []),
    ...(analysis.technologyGroups.supportingTools.value ?? []),
  ]);
}

function shouldShowOnCallFieldForState(state: FormState) {
  return shouldShowOnCallForText([
    state.jobTitle,
    state.roleFamily,
    state.jobPostText,
    state.firstMonthResponsibilities,
    state.successDefinition,
    state.techStackText,
    state.mustHaveSkillsText,
    state.niceToHaveSkillsText,
  ]);
}

function shouldShowOnCallForText(values: Array<string | string[] | null | undefined>) {
  const text = values.flat().filter(Boolean).join(" ").toLocaleLowerCase("en-US");
  if (
    /\b(devops|sre|site reliability|cloud infrastructure|platform|production ownership|support|implementation|operations|cybersecurity|soc|incident response|on-call|on call|nöbet|alarm|alerting|monitoring|pager|escalation|eskalasyon)\b/i.test(
      text
    )
  ) {
    return true;
  }
  if (/\bbackend\b/i.test(text) && /\b(production|incident|monitoring|alert|on-call|on call)\b/i.test(text)) {
    return true;
  }
  return false;
}

function parseImportedSalaryRange(value: string | undefined): {
  salaryMin: string;
  salaryMax: string;
  salaryCurrency?: FormState["practicalSalaryCurrency"];
} {
  const amounts = (value?.match(/\d[\d.,]*/g) ?? [])
    .map((item) => item.replace(/[^\d]/g, ""))
    .filter(Boolean);
  const currencyMatch = value?.match(/\b(TRY|TL|USD|EUR)\b/i);
  const currency = currencyMatch?.[1]?.toUpperCase();
  const normalizedCurrency = currency === "TL" ? "TRY" : currency;
  const salaryCurrency: FormState["practicalSalaryCurrency"] | undefined =
    normalizedCurrency === "TRY" ||
    normalizedCurrency === "USD" ||
    normalizedCurrency === "EUR"
      ? normalizedCurrency
      : undefined;
  return {
    salaryMin: amounts[0] ?? "",
    salaryMax: amounts[1] ?? amounts[0] ?? "",
    salaryCurrency,
  };
}

function practicalValuesFromFormState(state: FormState): PracticalFieldValues {
  return {
    location: state.practicalLocation,
    workModel: state.practicalWorkModel || undefined,
    salaryMin: state.practicalSalaryMin,
    salaryMax: state.practicalSalaryMax,
    salaryCurrency: state.practicalSalaryCurrency,
    availability: state.practicalStartDateType || undefined,
    availabilityDate: state.practicalStartDate,
    onCallOrShift: shouldShowOnCallFieldForState(state)
      ? state.practicalOnCallExpectation || undefined
      : undefined,
  };
}

function evaluationPlanRequestFromState(
  state: FormState,
  requiredSkills: string[],
  preferredSkills: string[]
) {
  return {
    approvedJobAnalysisId: "pending-job-analysis",
    jobTitle: state.jobTitle,
    roleFamily: state.roleFamily,
    specialization: state.aiJobAnalysisDraft?.role.specialization.value ?? null,
    seniority: state.seniority,
    sector: state.sector,
    sectorCatalogId: state.sectorSelection?.catalogId ?? null,
    sectorSelection: state.sectorSelection,
    productType: state.productType,
    targetUsers: state.targetUsers,
    realJobProblem: state.realBusinessProblems,
    responsibilities: state.firstMonthResponsibilities,
    coreSkills: requiredSkills,
    supportingSkills: splitTags(state.techStackText).filter(
      (item) => !requiredSkills.includes(item)
    ),
    preferredSkills,
    evaluationIntent: state.evaluationIntent,
  };
}

function applyEvaluationPlanDraft(
  draft: AiEvaluationPlanDraft,
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void
) {
  setField("aiEvaluationPlanDraft", draft);
  setField(
    "selectedMeasurementAreaIds",
    draft.measurementAreaCandidates
      .filter((item) => item.selectedByDefault)
      .map((item) => item.id)
  );
  setField(
    "selectedPriorityIds",
    draft.priorityCandidates
      .filter((item) => item.selectedByDefault)
      .map((item) => item.id)
  );
  setField(
    "selectedApproachId",
    draft.approachCandidates.find((item) => item.recommended)?.id ??
      draft.approachCandidates[0]?.id ??
      ""
  );
  setField("approvedEvaluationPlan", null);
}

function shouldResetEvaluationPlan(key: keyof FormState) {
  return [
    "jobTitle",
    "roleFamily",
    "seniority",
    "sector",
    "productType",
    "realBusinessProblems",
    "firstMonthResponsibilities",
    "mustHaveSkillsText",
    "niceToHaveSkillsText",
    "evaluationIntent",
  ].includes(key);
}

function buildJobAnalysisSubmitPayload(state: FormState) {
  return {
    companyName: state.companyName,
    sector: state.sector,
    sectorSelection: state.sectorSelection,
    productType: state.productType,
    targetUsers: state.targetUsers,
    companyDescription: state.companyDescription,
    realBusinessProblems: state.realBusinessProblems,
    jobTitle: state.jobTitle,
    roleFamily: state.roleFamily,
    seniority: state.seniority,
    jobPostText: state.jobPostText,
    firstMonthResponsibilities: state.firstMonthResponsibilities,
    successDefinition: state.successDefinition,
    techStack: splitTags(state.techStackText),
    mustHaveSkills: splitTags(state.mustHaveSkillsText),
    niceToHaveSkills: splitTags(state.niceToHaveSkillsText),
    criticalSkillAreas: state.criticalSkillAreas,
    evaluationPriorities: state.evaluationPriorities,
    analysisDepth: state.analysisDepth,
    candidateTimeLimit: state.candidateTimeLimit,
    scenarioPreference: state.scenarioPreference,
    wantsCustomScenario: state.wantsCustomScenario,
    customScenarioText: state.customScenarioText,
    customScenarioGoal: state.customScenarioGoal,
    englishModuleEnabled: state.englishModuleEnabled,
    englishAssessmentMode: state.englishAssessmentMode,
    englishModuleUseCases: state.englishModuleUseCases,
    englishModuleIntensity: state.englishModuleIntensity,
    englishScoreImpact: state.englishScoreImpact,
    voiceInterviewLanguageMode: state.voiceInterviewLanguageMode,
    practicalHiringInfo: buildPracticalHiringInfoFromState(state),
    aiJobAnalysisDraft: state.aiJobAnalysisDraft ?? undefined,
    aiJobAnalysisRunId: state.aiJobAnalysisRunId || undefined,
    companyResearch: state.companyResearch ?? undefined,
    reconciledContext: state.reconciledContext ?? undefined,
    evaluationIntent: state.evaluationIntent,
    aiEvaluationPlanDraft: state.aiEvaluationPlanDraft ?? undefined,
    approvedEvaluationPlan: state.approvedEvaluationPlan ?? undefined,
    importContext: {
      importedCompanyName: state.importedContextCompanyName,
      originalSectorLabel: state.sectorOriginalLabel,
      canonicalSector: state.sector,
      sectorMappingReason: state.sectorMappingNote,
      scenarioFocus: state.scenarioFocusNote,
      useImportedCompanyContext:
        state.importContextOverrideAllowed && state.useImportedContext,
    },
  };
}

function buildPracticalHiringInfoFromState(
  state: FormState
): PracticalHiringInfo {
  return {
    location: state.practicalLocation.trim(),
    workModel: normalizeWorkModel(state.practicalWorkModel),
    salaryMin: parsePracticalSalaryAmount(state.practicalSalaryMin),
    salaryMax: parsePracticalSalaryAmount(state.practicalSalaryMax),
    salaryCurrency: state.practicalSalaryCurrency,
    compensationNote: state.practicalCompensationNote.trim(),
    startDateType: state.practicalStartDateType,
    startDate:
      state.practicalStartDateType === "Tarih seç"
        ? state.practicalStartDate.trim()
        : "",
    onCallExpectation: shouldShowOnCallFieldForState(state)
      ? state.practicalOnCallExpectation
      : "",
  };
}

function parsePracticalSalaryAmount(value: string) {
  const normalized = value.replace(/[^\d]/g, "");
  if (!normalized) return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function nonMissingFieldValue(field: ExtractedField<string>) {
  return field.confidence === "MISSING" ? undefined : field.value ?? undefined;
}

function uniqueTextParts(values: Array<string | null | undefined>) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const cleaned = humanizePracticalNote(value);
    if (!cleaned) continue;
    const key = cleaned.toLocaleLowerCase("tr-TR");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

function humanizePracticalNote(value: string | null | undefined) {
  const cleaned = value?.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  if (/^hourly contract$/i.test(cleaned)) return "Hourly contract";
  if (/^contract$/i.test(cleaned)) return "Contract";
  return cleaned;
}

function getMissingPracticalStatus(
  field: string,
  answers: ImportReviewAnswers
): "missing" | "left_empty" | "filled" {
  if (answers.missingChoices[field] === "leave") return "left_empty";
  return hasPracticalValueForField(field, answers.practicalValues)
    ? "filled"
    : "missing";
}

function hasPracticalValueForField(
  field: string,
  values: PracticalFieldValues
) {
  if (field === "Lokasyon") return Boolean(values.location?.trim());
  if (field === "Çalışma modeli") return Boolean(values.workModel);
  if (field === "Maaş aralığı") return Boolean(formatSalaryRange(values));
  if (field === "Başlama tarihi") {
    if (!values.availability) return false;
    return values.availability !== "Tarih seç" || Boolean(values.availabilityDate);
  }
  if (isOnCallField(field)) return Boolean(values.onCallOrShift);
  return false;
}

function buildImportTransferSummary(
  analysis: AiJobPostImportAnalysis,
  edits: ImportFieldEdits,
  answers: ImportReviewAnswers
) {
  const editableLabels = editableTransferLabelMap();
  const nedaItems = Object.entries(editableLabels)
    .filter(([key]) => !edits[key] && !isMissingPracticalKey(key, analysis))
    .map(([, label]) => label)
    .slice(0, 10);
  const confirmed = Object.entries(edits)
    .filter(([, edit]) => edit.status === "confirmed")
    .map(([key]) => editableLabels[key] ?? key);
  const edited = Object.entries(edits)
    .filter(([, edit]) => edit.status === "edited")
    .map(([key]) => editableLabels[key] ?? key);
  const filled = analysis.warnings.missingFields
    .filter((field) => getMissingPracticalStatus(field, answers) === "filled")
    .map(displayImportFieldLabel);
  const leftEmpty = analysis.warnings.missingFields
    .filter((field) => getMissingPracticalStatus(field, answers) === "left_empty")
    .map(displayImportFieldLabel);
  const warnings = [
    ...analysis.warnings.companyMismatchWarnings,
    ...analysis.warnings.seniorityWarnings,
    ...analysis.warnings.roleComplexityWarnings,
    ...analysis.warnings.scenarioWarnings,
  ];

  return [
    { title: "NEDA'dan alınanlar", items: nedaItems },
    { title: "Firma onayladı", items: confirmed, tone: "green" as const },
    { title: "Firma düzenledi", items: edited, tone: "blue" as const },
    { title: "Firma doldurdu", items: filled, tone: "blue" as const },
    { title: "Şimdilik boş bırakılanlar", items: leftEmpty, tone: "amber" as const },
    { title: "Devam etmeden önce dikkat", items: warnings, tone: "amber" as const },
  ];
}

function editableTransferLabelMap(): Record<string, string> {
  return {
    "company.name": "Firma",
    "company.sector": "Sektör",
    "company.productContext": "Ürün tipi",
    "company.companyDescription": "Firma açıklaması",
    "company.cultureSignals": "Kültür sinyalleri",
    "role.title": "Rol",
    "role.family": "Rol ailesi",
    "role.specialization": "Alt uzmanlık",
    "role.seniority": "Kıdem",
    "role.summary": "Rol özeti",
    "role.successExpectation": "Başarı beklentisi",
    responsibilities: "Sorumluluklar",
    requiredQualifications: "Zorunlu yetkinlikler",
    preferredQualifications: "Tercih edilen yetkinlikler",
    technologies: "Teknolojiler",
    "language.englishRequired": "İngilizce modülü",
    "language.englishUseCases": "İngilizce kullanım alanları",
    "language.recommendedIntensity": "Önerilen yoğunluk",
    "practical.location": "Lokasyon",
    "practical.workModel": "Çalışma modeli",
    "practical.salaryRange": "Maaş aralığı",
    "practical.startDate": "Başlama tarihi",
    "practical.onCallOrShift": ON_CALL_DISPLAY_LABEL,
  };
}

function isMissingPracticalKey(key: string, analysis: AiJobPostImportAnalysis) {
  if (key === "practical.location") {
    return analysis.practical.location.confidence === "MISSING";
  }
  if (key === "practical.workModel") {
    return analysis.practical.workModel.confidence === "MISSING";
  }
  if (key === "practical.salaryRange") {
    return analysis.practical.salaryRange.confidence === "MISSING";
  }
  if (key === "practical.startDate") {
    return analysis.practical.startDate.confidence === "MISSING";
  }
  if (key === "practical.onCallOrShift") {
    return analysis.practical.onCallOrShift.confidence === "MISSING";
  }
  return false;
}

function editedString(
  edits: ImportFieldEdits,
  key: string,
  fallback: ImportFieldEditValue
) {
  if (!Object.prototype.hasOwnProperty.call(edits, key)) return undefined;
  const value = getImportFieldEditValue(edits, key, fallback);
  return stringFromImportEditValue(value) || undefined;
}

function editedList(
  edits: ImportFieldEdits,
  key: string,
  fallback: ImportFieldEditValue
) {
  if (!Object.prototype.hasOwnProperty.call(edits, key)) return undefined;
  return listFromImportEditValue(getImportFieldEditValue(edits, key, fallback));
}

function editedEnglishEnabled(
  edits: ImportFieldEdits,
  key: string,
  fallback: ImportFieldEditValue
) {
  if (!Object.prototype.hasOwnProperty.call(edits, key)) return undefined;
  const value = stringFromImportEditValue(
    getImportFieldEditValue(edits, key, fallback)
  );
  if (/^Aç$/i.test(value)) return true;
  if (/^Kapalı kalsın$/i.test(value)) return false;
  if (/^Evet$/i.test(value)) return true;
  if (/^Hayır$/i.test(value)) return false;
  return undefined;
}

function normalizeSeniorityReview(value?: SeniorityReviewValue) {
  if (value === "Junior" || value === "Junior+") return value;
  if (value === "Mid'e yakın") return "Mid";
  return undefined;
}

function resolveEnglishModuleEnabled(
  reviewValue: EnglishModuleReviewValue | undefined,
  editedValue: boolean | undefined,
  fallback: boolean | undefined
) {
  if (reviewValue === "enable" || reviewValue === "report_only") return true;
  if (reviewValue === "disable") return false;
  if (reviewValue === "decide_later") return fallback;
  return editedValue ?? fallback;
}

function resolveEnglishAssessmentModeFromReview(
  reviewValue: EnglishModuleReviewValue | undefined,
  editedValue: boolean | undefined,
  fallback: boolean | undefined
): EnglishAssessmentMode {
  if (reviewValue === "enable") return "active";
  if (reviewValue === "report_only") return "report_only";
  if (reviewValue === "disable") return "disabled";
  const enabled = editedValue ?? fallback ?? false;
  return enabled ? "report_only" : "disabled";
}

function resolveScenarioFocus(answers: ImportReviewAnswers) {
  if (answers.scenarioFocus === "Kendi odak notumu yazacağım") {
    return answers.scenarioFocusCustomNote?.trim();
  }
  return answers.scenarioFocus?.trim();
}

function workModelOptionLabel(value?: string) {
  const model = normalizeWorkModel(value);
  if (model === "onsite") return "Ofisten / On-site";
  if (model === "hybrid") return "Hibrit";
  if (model === "remote") return "Uzaktan / Remote";
  if (model === "unknown") return "Belirsiz / görüşmede netleşsin";
  return value?.trim() ?? "";
}

function appendRoleSpecializationNote(
  baseText: string | undefined,
  roleSpecialization?: string
) {
  const base = baseText?.trim() ?? "";
  const specialization = roleSpecialization?.trim();
  if (!specialization) return base;
  if (base.includes(specialization)) return base;
  return `${base}\n\nAlt uzmanlık: ${specialization}`.trim();
}

function appendScenarioFocusNote(baseText: string | undefined, scenarioFocus?: string) {
  const base = baseText?.trim() ?? "";
  const focus = scenarioFocus?.trim();
  if (!focus) return base;
  if (base.includes(focus)) return base;
  return `${base}\n\nNEDA senaryo odak notu: ${focus}`.trim();
}

function textOrCurrent(next: string | undefined, current: string) {
  const trimmed = next?.trim();
  return trimmed ? trimmed : current;
}

function textOrEmpty(next: string | undefined) {
  return next?.trim() ?? "";
}

function optionOrCurrent<const T extends readonly string[]>(
  options: T,
  next: string | undefined,
  current: T[number]
) {
  return options.includes(next as T[number]) ? (next as T[number]) : current;
}

function optionOrDefault<const T extends readonly string[]>(
  options: T,
  next: string | undefined,
  fallback: T[number]
) {
  return options.includes(next as T[number]) ? (next as T[number]) : fallback;
}

function optionOrUndefined<const T extends readonly string[]>(
  options: T,
  next: string | undefined
) {
  return options.includes(next as T[number]) ? (next as T[number]) : undefined;
}

function displayImportFieldLabel(label: string) {
  return isOnCallField(label) ? ON_CALL_DISPLAY_LABEL : label;
}

function isOnCallField(label: string) {
  return label === LEGACY_ON_CALL_LABEL || label === ON_CALL_DISPLAY_LABEL;
}

function isSkillAtlasAreaValue(
  value: string
): value is (typeof SKILL_ATLAS_AREAS)[number] {
  return SKILL_ATLAS_AREAS.includes(value as (typeof SKILL_ATLAS_AREAS)[number]);
}

function isEvaluationPriorityValue(
  value: string
): value is (typeof EVALUATION_PRIORITIES)[number] {
  return EVALUATION_PRIORITIES.includes(
    value as (typeof EVALUATION_PRIORITIES)[number]
  );
}

function isEnglishUseCaseValue(
  value: string
): value is (typeof ENGLISH_ROLE_FIT_USE_CASES)[number] {
  return ENGLISH_ROLE_FIT_USE_CASES.includes(
    value as (typeof ENGLISH_ROLE_FIT_USE_CASES)[number]
  );
}

function formatExtractedValue(value: string | string[] | boolean | null) {
  if (Array.isArray(value)) return value.length ? value.join(", ") : "Eksik";
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  return value?.trim() || "Eksik";
}

async function readJsonResponse<T>(response: Response): Promise<T | null> {
  const text = await response.text().catch(() => "");
  if (!text.trim()) return null;

  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function formatAnalysisError(json: AnalysisResponse, status: number) {
  if (json.code === EVALUATION_PLAN_STALE_CODE) {
    return EVALUATION_PLAN_STALE_MESSAGE;
  }
  const details = json.details
    ?.map((detail) => `${detail.path}: ${detail.message}`)
    .join("\n");

  if (details) return details;
  if (json.error) return json.error;
  if (status) return `Analiz oluşturulamadı. Sunucu ${status} yanıtı döndü.`;
  return "İlan analizi oluşturulamadı.";
}

function isSeniorSeniority(value: string) {
  return /senior|tech lead|staff|principal/i.test(value);
}

function isSeniorScenarioPreference(value: string) {
  return /senior|liderlik|review|incident|production readiness|ekip standardı|code review/i.test(
    value
  );
}
