"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Clock3,
  Code2,
  Eye,
  Info,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { NedaAiProcessingOverlay } from "@/components/ai/neda-ai-processing-overlay";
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
import {
  MAX_CORE_SKILL_SELECTIONS,
  MAX_SUPPORTING_SKILL_SELECTIONS,
  type PublicCandidateSkillOption,
} from "@/data/mock/candidate-skill-options";
import { WORK_STYLE_QUESTIONS } from "@/data/mock/work-style";
import type { CandidateApplyInitialProfile } from "@/lib/candidate-apply-session";
import type { ScenarioDataPackV1 } from "@/lib/scenario-data-pack";
import {
  buildEnglishRoleFitQuestions,
  normalizeEnglishRoleFitConfig,
  type EnglishRoleFitAnswer,
  type EnglishRoleFitQuestion,
} from "@/lib/english-role-fit";
import { getScenarioPackageVisibilityBlockReason } from "@/lib/scenario-package-visibility";
import type { ReadyScenarioPackage } from "@/lib/scenario-packages-db";
import { cn } from "@/lib/utils";

type PackageWithJob = ReadyScenarioPackage & {
  jobAnalysis: {
    id: string;
    jobTitle: string;
    roleFamily: string;
    seniority: string;
    companyProfileId: string;
    companyName: string;
    sector: string;
    productType: string;
    englishAssessmentMode?: "disabled" | "report_only" | "active";
    englishModuleEnabled?: boolean;
    englishModuleUseCases?: string[];
    englishModuleIntensity?: "SHORT" | "STANDARD" | "STRONG";
    englishScoreImpact?: "REPORT_ONLY" | "OVERALL_5" | "OVERALL_10";
    voiceInterviewLanguageMode?:
      | "TURKISH"
      | "TURKISH_PLUS_ONE_ENGLISH"
      | "FULL_ENGLISH";
  };
  candidateCoreSkillOptionsJson: PublicCandidateSkillOption[];
  candidateSupportingSkillOptionsJson: PublicCandidateSkillOption[];
  scenarioDataPack?: ScenarioDataPackV1;
};

type FormState = {
  profile: {
    fullName: string;
    email: string;
    phone: string;
    linkedinUrl: string;
    githubUrl: string;
    experienceLevel: "" | "Junior" | "Mid" | "Senior";
  };
  selectedCoreSkillOptionIds: string[];
  selectedSupportingSkillOptionIds: string[];
  scenarioAnswers: Record<string, string>;
  englishAnswers: Record<string, string>;
  followUpAnswers: Record<string, string>;
  aiUsage: string;
  githubProject: {
    repositoryUrl: string;
    projectNote: string;
  };
  motivation: string;
  workStyleAnswers: Record<string, number>;
};

const FALLBACK_ANSWER_FIELDS = [
  "Problem analizi",
  "Debugging / inceleme yaklaşımı",
  "Önerilen çözüm",
  "Opsiyonel kod / pseudo-code",
];

const FALLBACK_FOLLOW_UPS = [
  "Bu çözümde en kritik teknik kararın neydi?",
  "Bu problemi gerçek projede nasıl test ederdin?",
  "Bu çözüm production ortamında hangi durumda zayıf kalabilir?",
];

const SENIOR_FALLBACK_ANSWER_FIELDS = [
  "Çözümde doğru bulduğun noktalar",
  "Eksik veya riskli gördüğün noktalar",
  "Production’a almadan önce ne isterdin?",
  "Junior/Mid geliştiriciye nasıl feedback verirdin?",
  "Kalıcı çözüm veya ekip standardı önerin nedir?",
];

const SENIOR_FALLBACK_FOLLOW_UPS = [
  "Bu feedback’i canlı code review’da nasıl ifade ederdin?",
  "Junior/Mid geliştiricinin öğrenmesi için hangi örneği veya kanıtı kullanırdın?",
  "Deadline baskısı varsa hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?",
  "Bu problemi tekrar yaşamamak için ekip standardı olarak ne değiştirirdin?",
];

const SENIOR_LEADERSHIP_STYLE_QUESTIONS = [
  {
    id: "senior-production-risk",
    question: "Kritik bir çözüm production riski taşıyorsa nasıl müdahale edersin?",
    leftLabel: "Küçük bir kanıt/deneme ile riski hızlıca görünür hale getiririm.",
    rightLabel: "Önce risk kriterlerini ve rollback beklentisini ekipçe netleştiririm.",
  },
  {
    id: "senior-deadline-tradeoff",
    question: "Deadline baskısında hızlı fix ile kalıcı çözümü nasıl dengelersin?",
    leftLabel: "Dar kapsamlı çalışan çözümü teslim eder, borcu açık planla takip ederim.",
    rightLabel: "Kapsamı pazarlık ederek daha temiz çözümü korumaya çalışırım.",
  },
  {
    id: "senior-code-review-priority",
    question: "Code review’da asıl önceliğin nedir?",
    leftLabel: "Çözümün çalışması, kullanıcı etkisi ve regresyon riskini netleştirmek.",
    rightLabel: "Okunabilirlik, sürdürülebilirlik ve ekip standardını güçlendirmek.",
  },
  {
    id: "senior-architecture-ambiguity",
    question: "Mimari belirsizlikte nasıl karar verirsin?",
    leftLabel: "Küçük PoC ile seçenekleri somutlaştırıp karar veririm.",
    rightLabel: "Önce ortak kriterleri, trade-off’ları ve rollback planını netleştiririm.",
  },
  {
    id: "senior-repeated-bug",
    question: "Tekrarlayan bir hata sonrası nasıl ilerlersin?",
    leftLabel: "Dar kapsamlı düzeltmeyi hızlı çıkarır, öğrenme maddesini takip ederim.",
    rightLabel: "Guardrail, izleme ve ekip standardını aynı karara bağlarım.",
  },
  {
    id: "senior-junior-incomplete-solution",
    question: "Bir junior/mid geliştirici eksik çözüm getirdiğinde nasıl yaklaşırsın?",
    leftLabel: "Küçük kanıtlarla eksikleri gösterip çözümü birlikte somutlaştırırım.",
    rightLabel: "Önce ortak kriterleri netleştirip feedback’i ekip standardına bağlarım.",
  },
] as const;

const initialState: FormState = {
  profile: {
    fullName: "",
    email: "",
    phone: "",
    linkedinUrl: "",
    githubUrl: "",
    experienceLevel: "",
  },
  selectedCoreSkillOptionIds: [],
  selectedSupportingSkillOptionIds: [],
  scenarioAnswers: {},
  englishAnswers: {},
  followUpAnswers: {},
  aiUsage: "",
  githubProject: {
    repositoryUrl: "",
    projectNote: "",
  },
  motivation: "",
  workStyleAnswers: {},
};

export function DynamicScenarioApplication({
  scenarioPackage,
  initialProfile,
}: {
  scenarioPackage: PackageWithJob;
  initialProfile?: CandidateApplyInitialProfile;
}) {
  const blockReason = getScenarioPackageVisibilityBlockReason(scenarioPackage);
  if (blockReason) {
    return <ScenarioPackageUnavailableState />;
  }
  return (
    <DynamicScenarioApplicationForm
      scenarioPackage={scenarioPackage}
      initialProfile={initialProfile}
    />
  );
}

function DynamicScenarioApplicationForm({
  scenarioPackage,
  initialProfile,
}: {
  scenarioPackage: PackageWithJob;
  initialProfile?: CandidateApplyInitialProfile;
}) {
  const [step, setStep] = React.useState(0);
  const [state, setState] = React.useState<FormState>(() =>
    mergeInitialProfile(initialState, initialProfile)
  );
  const [submission, setSubmission] = React.useState<{
    state: "idle" | "submitting" | "submitted" | "error";
    id?: string;
    error?: string;
    duplicateApplication?: boolean;
    duplicateMessage?: string;
    candidateAccountCreated?: boolean;
    candidateLoginEmail?: string;
    temporaryPassword?: string;
    candidateSessionStarted?: boolean;
  }>({ state: "idle" });

  const isSeniorReview =
    scenarioPackage.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  const dataPackAnswerFields =
    scenarioPackage.scenarioDataPack?.answerSections.map(
      (section) => section.title
    ) ?? [];
  const answerFields = dataPackAnswerFields.length
    ? dataPackAnswerFields
    : scenarioPackage.answerFieldsJson.length
    ? scenarioPackage.answerFieldsJson
    : isSeniorReview
      ? SENIOR_FALLBACK_ANSWER_FIELDS
    : FALLBACK_ANSWER_FIELDS;
  const dataPackFollowUps =
    scenarioPackage.scenarioDataPack?.ownershipPrompts.map(
      (prompt) => prompt.prompt
    ) ?? [];
  const followUps = dataPackFollowUps.length
    ? dataPackFollowUps
    : scenarioPackage.followUpQuestionsJson.length
    ? scenarioPackage.followUpQuestionsJson
    : isSeniorReview
      ? SENIOR_FALLBACK_FOLLOW_UPS
    : FALLBACK_FOLLOW_UPS;
  const visibleFollowUps = isSeniorReview
    ? followUps.filter((question) => !/ai|yapay zek/i.test(question))
    : followUps;
  const workStyleQuestions = isSeniorReview
    ? SENIOR_LEADERSHIP_STYLE_QUESTIONS
    : WORK_STYLE_QUESTIONS;
  const englishConfig = normalizeEnglishRoleFitConfig({
    enabled:
      scenarioPackage.jobAnalysis.englishAssessmentMode === "active" ||
      (!scenarioPackage.jobAnalysis.englishAssessmentMode &&
        scenarioPackage.jobAnalysis.englishModuleEnabled),
    useCases: scenarioPackage.jobAnalysis.englishModuleUseCases,
    intensity: scenarioPackage.jobAnalysis.englishModuleIntensity,
    scoreImpact: scenarioPackage.jobAnalysis.englishScoreImpact,
    voiceInterviewLanguageMode:
      scenarioPackage.jobAnalysis.voiceInterviewLanguageMode,
  });
  const englishQuestions = React.useMemo(
    () =>
      buildEnglishRoleFitQuestions({
        config: englishConfig,
        roleFamily: scenarioPackage.jobAnalysis.roleFamily,
        seniority: scenarioPackage.jobAnalysis.seniority,
        scenarioType: scenarioPackage.scenarioType,
        reportedProblems: scenarioPackage.reportedProblemJson,
        candidateTask: scenarioPackage.candidateTask,
      }),
    [
      englishConfig.enabled,
      englishConfig.intensity,
      englishConfig.scoreImpact,
      englishConfig.voiceInterviewLanguageMode,
      englishConfig.useCases,
      scenarioPackage.candidateTask,
      scenarioPackage.jobAnalysis.roleFamily,
      scenarioPackage.jobAnalysis.seniority,
      scenarioPackage.reportedProblemJson,
      scenarioPackage.scenarioType,
    ]
  );
  const englishEnabled = englishQuestions.length > 0;
  const stepKeys = buildApplicationStepKeys(englishEnabled);
  const maxStep = stepKeys.length - 1;
  const activeStep = stepKeys[Math.min(step, maxStep)];
  const progress = Math.round((Math.min(step, maxStep) / maxStep) * 100);

  const setProfile = (value: Partial<FormState["profile"]>) =>
    setState((current) => ({
      ...current,
      profile: { ...current.profile, ...value },
    }));
  const setGithub = (value: Partial<FormState["githubProject"]>) =>
    setState((current) => ({
      ...current,
      githubProject: { ...current.githubProject, ...value },
    }));
  const setScenarioAnswer = (label: string, value: string) =>
    setState((current) => ({
      ...current,
      scenarioAnswers: { ...current.scenarioAnswers, [label]: value },
    }));
  const setEnglishAnswer = (id: string, value: string) =>
    setState((current) => ({
      ...current,
      englishAnswers: { ...current.englishAnswers, [id]: value },
    }));
  const setFollowUpAnswer = (question: string, answer: string) =>
    setState((current) => ({
      ...current,
      followUpAnswers: { ...current.followUpAnswers, [question]: answer },
    }));
  const setWorkStyleAnswer = (id: string, value: number) =>
    setState((current) => ({
      ...current,
      workStyleAnswers: { ...current.workStyleAnswers, [id]: value },
    }));
  const toggleCoreSkillOption = (optionId: string) => {
    setState((current) => {
      const selected = current.selectedCoreSkillOptionIds.includes(optionId);
      return {
        ...current,
        selectedCoreSkillOptionIds: selected
          ? current.selectedCoreSkillOptionIds.filter((item) => item !== optionId)
          : current.selectedCoreSkillOptionIds.length >= MAX_CORE_SKILL_SELECTIONS
            ? current.selectedCoreSkillOptionIds
            : [...current.selectedCoreSkillOptionIds, optionId],
      };
    });
  };
  const toggleSupportingSkillOption = (optionId: string) => {
    setState((current) => {
      const selected = current.selectedSupportingSkillOptionIds.includes(optionId);
      return {
        ...current,
        selectedSupportingSkillOptionIds: selected
          ? current.selectedSupportingSkillOptionIds.filter((item) => item !== optionId)
          : current.selectedSupportingSkillOptionIds.length >=
              MAX_SUPPORTING_SKILL_SELECTIONS
            ? current.selectedSupportingSkillOptionIds
            : [...current.selectedSupportingSkillOptionIds, optionId],
      };
    });
  };

  const canContinue = canContinueStep(
    activeStep,
    state,
    answerFields,
    isSeniorReview,
    workStyleQuestions.length,
    englishQuestions,
    scenarioPackage.scenarioDataPack
  );

  const submit = async () => {
    setSubmission({ state: "submitting" });
    const payload = {
      scenarioPackageId: scenarioPackage.id,
      profile: {
        ...state.profile,
        linkedinUrl: normalizeOptionalUrl(state.profile.linkedinUrl),
        githubUrl: normalizeOptionalUrl(state.profile.githubUrl),
      },
      selectedCoreSkillOptionIds: state.selectedCoreSkillOptionIds,
      selectedSupportingSkillOptionIds: state.selectedSupportingSkillOptionIds,
      dynamicScenarioAnswers: answerFields.map((label) => ({
        label,
        value: state.scenarioAnswers[label] ?? "",
      })),
      dynamicFollowUpAnswers: visibleFollowUps.map((question) => ({
        question,
        answer: state.followUpAnswers[question] ?? "",
      })),
      englishQuestionSet: englishQuestions,
      englishAnswers: englishQuestions.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        answer: state.englishAnswers[question.id] ?? "",
      })),
      aiUsage: state.aiUsage.trim() || undefined,
      githubProject: {
        repositoryUrl: normalizeOptionalUrl(state.githubProject.repositoryUrl),
        projectNote: state.githubProject.projectNote.trim() || undefined,
      },
      motivation: state.motivation,
      workStyleAnswers: state.workStyleAnswers,
    };

    try {
      const response = await fetch("/api/scenario-package-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json().catch(() => null)) as {
        id?: string;
        error?: string;
        duplicateApplication?: boolean;
        duplicateMessage?: string;
        candidateAccountCreated?: boolean;
        candidateLoginEmail?: string;
        temporaryPassword?: string;
        candidateSessionStarted?: boolean;
      } | null;

      if (!response.ok) {
        setSubmission({
          state: "error",
          error: friendlySubmissionError(response.status, result?.error),
        });
        return;
      }

      setSubmission({
        state: "submitted",
        id: result?.id,
        duplicateApplication: result?.duplicateApplication,
        duplicateMessage: result?.duplicateMessage,
        candidateAccountCreated: result?.candidateAccountCreated,
        candidateLoginEmail: result?.candidateLoginEmail,
        temporaryPassword: result?.temporaryPassword,
        candidateSessionStarted: result?.candidateSessionStarted,
      });
    } catch (error) {
      console.error("[Neda] Dynamic application submit failed", error);
      setSubmission({
        state: "error",
        error: DEFAULT_SUBMISSION_ERROR,
      });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Card className="border-border/70 bg-card shadow-sm">
        <CardHeader className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-2">
              <Badge variant="outline" className="w-fit gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                {isSeniorReview
                  ? "Senior Review Simulation"
                  : "Teknik başvuru"}
              </Badge>
              <div>
                <CardTitle className="text-xl leading-tight sm:text-2xl">
                  {scenarioPackage.jobAnalysis.jobTitle}
                </CardTitle>
                <CardDescription className="mt-1 text-sm">
                  {step === 2
                    ? "Bildirilen problem, raporlanan belirtiler ve aday görevi üzerinden cevap ver."
                    : scenarioPackage.jobAnalysis.companyName}
                </CardDescription>
              </div>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {isSeniorReview
                  ? "Bu görevde sizden kod yazmanız değil, teknik lider gözüyle bir çözümü değerlendirmeniz beklenir. Amacımız syntax bilginizi değil; problemi nasıl çerçevelediğinizi, riski nasıl gördüğünüzü ve ekibe nasıl geri bildirim verdiğinizi anlamaktır."
                  : "Bu bir ezber testi değildir. Senaryoyu nasıl analiz ettiğiniz ve kararlarınızı nasıl açıkladığınız değerlendirilir."}
              </p>
            </div>
            <div className="grid min-w-[220px] grid-cols-3 gap-2 lg:text-right">
              <CompactFact
                label="Süre"
                value={`${scenarioPackage.estimatedDurationMinutes} dk`}
                icon={<Clock3 className="h-3.5 w-3.5" />}
              />
              <CompactFact label="Zorluk" value={scenarioPackage.difficulty} />
              <CompactFact label="İlerleme" value={`%${progress}`} />
            </div>
          </div>
        </CardHeader>
      </Card>

      <StepTabs
        step={Math.min(step, maxStep)}
        setStep={setStep}
        isSeniorReview={isSeniorReview}
        englishEnabled={englishEnabled}
      />

      {activeStep === "profile" && <ProfileStep state={state} setProfile={setProfile} />}
      {activeStep === "skills" && (
        <SkillsStep
          measuredSkillAreas={scenarioPackage.measuredSkillAreasJson}
          coreOptions={scenarioPackage.candidateCoreSkillOptionsJson}
          supportingOptions={scenarioPackage.candidateSupportingSkillOptionsJson}
          selectedCoreSkillOptionIds={state.selectedCoreSkillOptionIds}
          selectedSupportingSkillOptionIds={
            state.selectedSupportingSkillOptionIds
          }
          scenarioPackage={scenarioPackage}
          onToggleCoreSkillOption={toggleCoreSkillOption}
          onToggleSupportingSkillOption={toggleSupportingSkillOption}
          isSeniorReview={isSeniorReview}
        />
      )}
      {activeStep === "scenario" && (
        <ScenarioStep
          scenarioPackage={scenarioPackage}
          answerFields={answerFields}
          answers={state.scenarioAnswers}
          onAnswer={setScenarioAnswer}
          isSeniorReview={isSeniorReview}
        />
      )}
      {activeStep === "english" && (
        <EnglishRoleFitStep
          scenarioPackage={scenarioPackage}
          questions={englishQuestions}
          answers={state.englishAnswers}
          onAnswer={setEnglishAnswer}
        />
      )}
      {activeStep === "ownership" && (
        <OwnershipStep
          questions={visibleFollowUps}
          answers={state.followUpAnswers}
          aiUsage={state.aiUsage}
          onAnswer={setFollowUpAnswer}
          onAiUsage={(aiUsage) =>
            setState((current) => ({ ...current, aiUsage }))
          }
          isSeniorReview={isSeniorReview}
        />
      )}
      {activeStep === "github" && (
        <GithubStep
          state={state}
          setGithub={setGithub}
          isSeniorReview={isSeniorReview}
        />
      )}
      {activeStep === "motivation" && (
        <MotivationStep
          value={state.motivation}
          onChange={(motivation) =>
            setState((current) => ({ ...current, motivation }))
          }
        />
      )}
      {activeStep === "workstyle" && (
        <WorkStyleStep
          answers={state.workStyleAnswers}
          onAnswer={setWorkStyleAnswer}
          questions={workStyleQuestions}
          isSeniorReview={isSeniorReview}
        />
      )}
      {activeStep === "complete" && (
        <CompleteStep
          scenarioPackage={scenarioPackage}
          state={state}
          answerFields={answerFields}
          followUps={visibleFollowUps}
          submission={submission}
          isSeniorReview={isSeniorReview}
          workStyleQuestionCount={workStyleQuestions.length}
          englishQuestions={englishQuestions}
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0 || submission.state === "submitting"}
        >
          Geri
        </Button>
        {activeStep !== "complete" ? (
          <Button
            type="button"
            onClick={() => setStep((current) => Math.min(maxStep, current + 1))}
            disabled={!canContinue}
          >
            Devam
          </Button>
        ) : (
          <Button
            type="button"
            onClick={submit}
            disabled={submission.state === "submitting" || submission.state === "submitted"}
            className="gap-1.5"
          >
            {submission.state === "submitting" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Başvuruyu gönder
          </Button>
        )}
      </div>
    </div>
  );
}

function mergeInitialProfile(
  base: FormState,
  initialProfile?: CandidateApplyInitialProfile
): FormState {
  if (!initialProfile) return base;
  return {
    ...base,
    profile: {
      ...base.profile,
      ...compactProfile(initialProfile),
    },
  };
}

function compactProfile(profile: CandidateApplyInitialProfile) {
  return Object.fromEntries(
    Object.entries(profile).filter(([, value]) => typeof value === "string" && value.trim())
  ) as CandidateApplyInitialProfile;
}

function StepTabs({
  step,
  setStep,
  isSeniorReview = false,
  englishEnabled = false,
}: {
  step: number;
  setStep: (step: number) => void;
  isSeniorReview?: boolean;
  englishEnabled?: boolean;
}) {
  const labels = buildApplicationStepLabels(isSeniorReview, englishEnabled);
  const progress = Math.round((step / (labels.length - 1)) * 100);
  return (
    <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Adım {step + 1} / {labels.length}
          </p>
          <p className="text-sm font-semibold text-foreground">{labels[step]}</p>
        </div>
        <span className="text-xs font-medium text-muted-foreground">
          %{progress} tamam
        </span>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-foreground transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div
        data-testid="scenario-work-pack"
        className={cn(
          "grid gap-1.5 sm:grid-cols-4",
          englishEnabled ? "lg:grid-cols-9" : "lg:grid-cols-8"
        )}
      >
        {labels.map((label, index) => {
          const isDone = index < step;
          const isActive = index === step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(index)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px] font-medium transition-colors",
                isActive
                  ? "bg-foreground text-background"
                  : isDone
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:bg-emerald-900/30"
                    : "bg-muted/35 text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px]",
                  isActive || isDone
                    ? "border-current"
                    : "border-border"
                )}
              >
                {isDone ? <Check className="h-2.5 w-2.5" /> : index + 1}
              </span>
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ProfileStep({
  state,
  setProfile,
}: {
  state: FormState;
  setProfile: (value: Partial<FormState["profile"]>) => void;
}) {
  const p = state.profile;
  const emailError =
    p.email.trim() && !isValidEmail(p.email)
      ? "Lütfen geçerli bir e-posta adresi girin."
      : "";
  const nameError =
    p.fullName.trim() && p.fullName.trim().length <= 1
      ? "Lütfen ad soyad alanını doldurun."
      : "";
  const phoneError =
    p.phone.trim() && !isValidPhone(p.phone)
      ? "Lütfen geçerli bir telefon numarası girin."
      : "";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profil</CardTitle>
        <CardDescription>Değerlendirme ekibinin sizi tanıması için.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field label="Ad Soyad">
          <Input value={p.fullName} onChange={(e) => setProfile({ fullName: e.target.value })} />
          {nameError && <p className="text-xs font-medium text-rose-700 dark:text-rose-300">{nameError}</p>}
        </Field>
        <Field label="E-posta">
          <Input type="email" value={p.email} onChange={(e) => setProfile({ email: e.target.value })} />
          {emailError && <p className="text-xs font-medium text-rose-700 dark:text-rose-300">{emailError}</p>}
        </Field>
        <Field label="Telefon numarası">
          <Input
            type="tel"
            value={p.phone}
            onChange={(e) => setProfile({ phone: e.target.value })}
            placeholder="Örn. 0555 111 22 33"
          />
          {phoneError && <p className="text-xs font-medium text-rose-700 dark:text-rose-300">{phoneError}</p>}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="LinkedIn (opsiyonel)">
            <Input value={p.linkedinUrl} onChange={(e) => setProfile({ linkedinUrl: e.target.value })} />
          </Field>
          <Field label="GitHub profil (opsiyonel)">
            <Input value={p.githubUrl} onChange={(e) => setProfile({ githubUrl: e.target.value })} />
          </Field>
        </div>
        <Field label="Deneyim seviyesi">
          <Select
            value={p.experienceLevel}
            onChange={(e) =>
              setProfile({
                experienceLevel: e.target.value as FormState["profile"]["experienceLevel"],
              })
            }
          >
            <option value="">Seçiniz...</option>
            <option value="Junior">Junior</option>
            <option value="Mid">Mid</option>
            <option value="Senior">Senior</option>
          </Select>
        </Field>
      </CardContent>
    </Card>
  );
}

function SkillsStep({
  coreOptions,
  supportingOptions,
  selectedCoreSkillOptionIds,
  selectedSupportingSkillOptionIds,
  scenarioPackage,
  onToggleCoreSkillOption,
  onToggleSupportingSkillOption,
  isSeniorReview = false,
}: {
  measuredSkillAreas: string[];
  coreOptions: PublicCandidateSkillOption[];
  supportingOptions: PublicCandidateSkillOption[];
  selectedCoreSkillOptionIds: string[];
  selectedSupportingSkillOptionIds: string[];
  scenarioPackage: PackageWithJob;
  onToggleCoreSkillOption: (optionId: string) => void;
  onToggleSupportingSkillOption: (optionId: string) => void;
  isSeniorReview?: boolean;
}) {
  const selectedCoreCount = selectedCoreSkillOptionIds.length;
  const selectedSupportingCount = selectedSupportingSkillOptionIds.length;
  const canAddCore = selectedCoreCount < MAX_CORE_SKILL_SELECTIONS;
  const canAddSupporting =
    selectedSupportingCount < MAX_SUPPORTING_SKILL_SELECTIONS;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card>
        <CardHeader>
          <CardTitle>Yetenek profiliniz</CardTitle>
          <CardDescription>
            Bu role yakın olduğunuz teknik alanları seçin. NEDA teknik
            cevabınızı ayrıca değerlendirir; bu seçimler profil uyumu ve bağlam
            sinyali olarak okunur.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex gap-2 rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40 p-3 text-sm text-sky-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Ana yetenekler rol uyumu sinyali olarak okunur. Destekleyici
              yetenekler profil bağlamı sağlar ve doğrudan puanlamaya dahil
              edilmez.
            </p>
          </div>

          <SkillOptionSection
            title="Ana yetenekler"
            description="Rol için en yakın olduğunuz ana teknik alanları seçin."
            note={`En fazla ${MAX_CORE_SKILL_SELECTIONS} alan seçin. Her şeyi seçmeniz gerekmez.`}
            counter={`${selectedCoreCount}/${MAX_CORE_SKILL_SELECTIONS} seçildi`}
            options={coreOptions}
            selectedIds={selectedCoreSkillOptionIds}
            canAddMore={canAddCore}
            onToggle={onToggleCoreSkillOption}
          />

          <SkillOptionSection
            title="Destekleyici yetenekler"
            description="Bu alanlar profil bağlamı sağlar; doğrudan puanlamaya dahil edilmez."
            note="Size uygun ek alanları seçebilirsiniz."
            counter={`${selectedSupportingCount} seçildi`}
            options={supportingOptions}
            selectedIds={selectedSupportingSkillOptionIds}
            canAddMore={canAddSupporting}
            onToggle={onToggleSupportingSkillOption}
          />
        </CardContent>
      </Card>

      <aside className="space-y-5 lg:sticky lg:top-5 lg:self-start">
        <Card className="border-border/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Bu adım nasıl okunur?</CardTitle>
            <CardDescription>
              Seçimleriniz tek başına karar verdirmez; teknik cevabınızla
              birlikte profil bağlamı üretir.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              Ana yetenekler rol uyumu sinyali olarak okunur. Destekleyici
              yetenekler doğrudan puanlamaya dahil edilmez.
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Senaryo ile bağlantı</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed text-emerald-950">
              {scenarioRelevanceText(scenarioPackage, isSeniorReview)}
            </p>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

function SkillOptionSection({
  title,
  description,
  note,
  counter,
  options,
  selectedIds,
  canAddMore,
  onToggle,
}: {
  title: string;
  description: string;
  note: string;
  counter: string;
  options: PublicCandidateSkillOption[];
  selectedIds: string[];
  canAddMore: boolean;
  onToggle: (optionId: string) => void;
}) {
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {note}
          </p>
        </div>
        <Badge variant="outline" className="w-fit bg-muted/40">
          {counter}
        </Badge>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <CandidateSkillOptionCard
            key={option.id}
            option={option}
            selected={selectedIds.includes(option.id)}
            disabled={!selectedIds.includes(option.id) && !canAddMore}
            onToggle={() => onToggle(option.id)}
          />
        ))}
      </div>
    </section>
  );
}

function CandidateSkillOptionCard({
  option,
  selected,
  disabled,
  onToggle,
}: {
  option: PublicCandidateSkillOption;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        "flex h-full min-h-0 flex-col rounded-lg border p-4 text-left transition-colors",
        selected
          ? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 shadow-sm"
          : "border-border bg-card text-foreground hover:border-foreground/30 hover:bg-muted/30",
        disabled && "cursor-not-allowed opacity-45 hover:border-border hover:bg-card"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{option.label}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {option.description}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold",
            selected
              ? "border-emerald-200 dark:border-emerald-900/50 bg-card text-emerald-800 dark:text-emerald-300"
              : "border-border bg-muted/40 text-muted-foreground"
          )}
        >
          {selected ? (
            <span className="inline-flex items-center gap-1">
              <Check className="h-3 w-3" />
              Seçildi
            </span>
          ) : (
            "Seç"
          )}
        </span>
      </div>
    </button>
  );
}

function scenarioRelevanceText(
  scenarioPackage: PackageWithJob,
  isSeniorReview: boolean
) {
  const context = [
    scenarioPackage.jobAnalysis.roleFamily,
    scenarioPackage.scenarioType,
    scenarioPackage.rubricProfile,
    scenarioPackage.jobAnalysis.sector,
    scenarioPackage.jobAnalysis.productType,
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  if (isSeniorReview) {
    return "Bu adım, teknik liderlik bakışınızı ve hangi alanlarda güçlü hissettiğinizi anlamak için kullanılır.";
  }
  if (context.includes("backend") && /e-commerce|marketplace|retail/.test(context)) {
    return "Bu backend/e-commerce senaryosunda ana yetenekler veri akışı, kayıt tutarlılığı ve debugging yaklaşımınızla birlikte okunur. Destekleyici yetenekler ödeme, stok ve event akışı bağlamını zenginleştirir.";
  }
  if (context.includes("backend")) {
    return "Bu backend senaryosunda profil seçiminiz; servisler arası veri akışı, veri modeli ve debugging yaklaşımınızla birlikte okunur.";
  }
  if (context.includes("frontend")) {
    return "Bu frontend senaryosunda profil seçiminiz; UI state, async response ve kullanıcı etkisiyle birlikte okunur.";
  }
  return "Bu seçimler, senaryodaki teknik problemi nasıl analiz ettiğiniz ve kararlarınızı nasıl gerekçelendirdiğinizle birlikte okunur.";
}

function isAiEvaluationCandidateScenario(scenarioPackage: PackageWithJob) {
  const dataPackText = scenarioPackage.scenarioDataPack
    ? [
        scenarioPackage.scenarioDataPack.scenarioFormat,
        scenarioPackage.scenarioDataPack.title,
        scenarioPackage.scenarioDataPack.candidateBrief.problem,
        scenarioPackage.scenarioDataPack.candidateBrief.task,
        ...scenarioPackage.scenarioDataPack.answerSections.map(
          (section) => `${section.title} ${section.responseMode}`
        ),
      ].join(" ")
    : "";
  const text = [
    scenarioPackage.jobAnalysis.roleFamily,
    scenarioPackage.jobAnalysis.jobTitle,
    scenarioPackage.scenarioType,
    scenarioPackage.rubricProfile,
    dataPackText,
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  return /ai evaluation|llm evaluation|chatbot|yanıt|yanit|response quality|response evaluation|conversation_annotation|response_quality_review|safety_bias_review/.test(
    text
  );
}

function ScenarioStep({
  scenarioPackage,
  answerFields,
  answers,
  onAnswer,
  isSeniorReview = false,
}: {
  scenarioPackage: PackageWithJob;
  answerFields: string[];
  answers: Record<string, string>;
  onAnswer: (label: string, value: string) => void;
  isSeniorReview?: boolean;
}) {
  const dataPack = scenarioPackage.scenarioDataPack;
  const isAiEvaluationScenario = isAiEvaluationCandidateScenario(scenarioPackage);
  const codeField = dataPack ? undefined : answerFields.find(isCodeField);
  const textFields = dataPack
    ? answerFields
    : answerFields.filter((field) => !isCodeField(field));
  const [activeField, setActiveField] = React.useState(textFields[0] ?? "");
  const [modalField, setModalField] = React.useState<string | null>(null);
  const [touchedFields, setTouchedFields] = React.useState<Record<string, boolean>>({});
  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false);
  const [isCodeOpen, setIsCodeOpen] = React.useState(false);
  const [codeDraft, setCodeDraft] = React.useState("");
  const codeValue = codeField ? answers[codeField] ?? "" : "";
  const activeIndex = Math.max(0, textFields.indexOf(activeField));
  const modalIndex = modalField ? textFields.indexOf(modalField) : -1;
  const scenarioBrief = buildCandidateScenarioBrief(scenarioPackage);
  const sectionByTitle = new Map(
    dataPack?.answerSections.map((section) => [section.title, section]) ?? []
  );
  const completedTextFields = textFields.filter((field) =>
    isScenarioAnswerComplete(sectionByTitle.get(field), answers[field] ?? "")
  ).length;

  React.useEffect(() => {
    if (!textFields.length) return;
    if (!textFields.includes(activeField)) {
      setActiveField(textFields[0]);
    }
  }, [activeField, textFields]);

  const openCodeEditor = () => {
    setCodeDraft(codeValue);
    setIsCodeOpen(true);
  };

  const openQuestion = (label: string) => {
    setActiveField(label);
    setModalField(label);
  };

  const closeQuestion = () => {
    if (modalField) {
      setTouchedFields((current) => ({ ...current, [modalField]: true }));
    }
    setModalField(null);
  };

  const goToNextQuestion = () => {
    if (!modalField) return;
    setTouchedFields((current) => ({ ...current, [modalField]: true }));
    const nextField = textFields[modalIndex + 1];
    if (!nextField) {
      setModalField(null);
      return;
    }
    setActiveField(nextField);
    setModalField(nextField);
  };

  return (
    <>
      <div
        className={cn(
          "grid gap-5",
          isSeniorReview
            ? "lg:grid-cols-[minmax(0,1fr)_380px]"
            : "lg:grid-cols-[minmax(0,1fr)_310px]"
        )}
      >
        <Card>
          <CardHeader>
            <CardTitle>
              {scenarioAnswerTitle({
                dataPack,
                isSeniorReview,
                isAiEvaluationScenario,
              })}
            </CardTitle>
            <CardDescription>
              {scenarioAnswerDescription({
                dataPack,
                isSeniorReview,
                isAiEvaluationScenario,
              })}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {dataPack && <ScenarioDataPackSection dataPack={dataPack} />}
            {isSeniorReview && (
              <div className="flex gap-2 rounded-md border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/40 p-3 text-sm text-emerald-950">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Uzun metin beklemiyoruz. Her cevapta 2–4 net cümle yeterli
                  olabilir. Önemli olan kararınızı hangi kanıta, riske ve ekip
                  standardına dayandırdığınızı açıkça belirtmenizdir.
                </p>
              </div>
            )}
            {textFields.map((label, index) => {
              const value = answers[label] ?? "";
              const section = sectionByTitle.get(label);
              const isOpen = false;
              const warning = touchedFields[label]
                ? scenarioAnswerWarning(value, section)
                : "";
              const status = answerStatus(value, section);
              return (
                <div
                  key={label}
                  data-testid="answer-section-card"
                  className="rounded-md border border-border bg-card"
                >
                  <button
                    type="button"
                    onClick={() => {
                      openQuestion(label);
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {index + 1}. {label}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {helperForAnswerField(label)}
                      </p>
                      {warning && (
                        <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                          {warning}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {status === "Tamamlandı" ? (
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                          Tamamlandı
                        </Badge>
                      ) : status === "Taslak var" ? (
                        <Badge className="bg-amber-50 dark:bg-amber-950/400 text-white hover:bg-amber-50 dark:bg-amber-950/400">
                          Taslak var
                        </Badge>
                      ) : (
                        <Badge variant="outline">Cevaplanmadı</Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        Aç · {value.trim().length} karakter
                      </span>
                    </div>
                  </button>
                  {isOpen && (
                    <div className="border-t border-border p-4">
                      <Textarea
                        className="min-h-[170px]"
                        value={value}
                        placeholder="Kendi düşünme sıranla yaz. Önce neyi kontrol edersin, hangi kanıtı ararsın, kararı nasıl verirsin?"
                        onFocus={() => setActiveField(label)}
                        onBlur={() =>
                          setTouchedFields((current) => ({
                            ...current,
                            [label]: true,
                          }))
                        }
                        onChange={(e) => onAnswer(label, e.target.value)}
                      />
                    </div>
                  )}
                </div>
              );
            })}

            {modalField && modalIndex >= 0 && (
              <FocusedQuestionModal
                fieldCount={textFields.length}
                index={modalIndex}
                label={modalField}
                value={answers[modalField] ?? ""}
                warning={
                  touchedFields[modalField]
                    ? scenarioAnswerWarning(
                        answers[modalField] ?? "",
                        sectionByTitle.get(modalField)
                      )
                    : ""
                }
                scenarioBrief={scenarioBrief}
                dataPack={dataPack}
                onChange={(value) => onAnswer(modalField, value)}
                onTouched={() =>
                  setTouchedFields((current) => ({
                    ...current,
                    [modalField]: true,
                  }))
                }
                onClose={closeQuestion}
                onNext={goToNextQuestion}
                hasNext={modalIndex < textFields.length - 1}
              />
            )}

            {textFields.length === 0 && (
              <div className="rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-300">
                Bu senaryo için cevap bölümü bulunamadı.
              </div>
            )}

            {codeField && (
              <div className="rounded-md border border-dashed border-border bg-muted/20 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      <Code2 className="h-4 w-4" />
                      Kod / pseudo-code ekle
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Zorunlu değildir. Çözümünü akış, pseudo-code veya kısa
                      kod taslağıyla destekleyebilirsin.
                    </p>
                    {codeValue.trim() && (
                      <Badge className="mt-2 bg-emerald-600 text-white hover:bg-emerald-600">
                        Kod / pseudo-code eklendi
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={openCodeEditor}>
                      {codeValue.trim() ? "Düzenle" : "Kod alanını aç"}
                    </Button>
                    {codeValue.trim() && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onAnswer(codeField, "")}
                        className="gap-1.5 text-rose-700 dark:text-rose-300 hover:text-rose-800 dark:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                        Kaldır
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsPreviewOpen((current) => !current)}
              className="flex w-full items-center justify-between rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/40 px-4 py-3 text-left text-sm font-medium text-sky-900 dark:text-sky-300 hover:bg-sky-50 dark:bg-sky-950/40"
            >
              <span className="inline-flex items-center gap-2">
                <Eye className="h-4 w-4" />
                Yanıt önizlemesi
              </span>
              <span className="text-xs font-normal">
                {isPreviewOpen ? "Kapat" : "Aç"}
              </span>
            </button>
            {isPreviewOpen && (
              <AnswerPreview answerFields={answerFields} answers={answers} />
            )}
          </CardContent>
        </Card>

        <aside className="hidden space-y-3 lg:sticky lg:top-5 lg:block lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:pr-1">
          <ScenarioProgressPanel
            completedTextFields={completedTextFields}
            textFieldsLength={textFields.length}
            codeValue={codeValue}
            activeIndex={activeIndex}
          />
        </aside>
      </div>

      {codeField && isCodeOpen && (
        <CodeModal
          value={codeDraft}
          onChange={setCodeDraft}
          onCancel={() => {
            setCodeDraft(codeValue);
            setIsCodeOpen(false);
          }}
          onClear={() => {
            onAnswer(codeField, "");
            setCodeDraft("");
            setIsCodeOpen(false);
          }}
          onSave={() => {
            onAnswer(codeField, codeDraft);
            setIsCodeOpen(false);
          }}
        />
      )}
    </>
  );
}

type CandidateScenarioBrief = {
  problem: string;
  symptoms: string[];
  task: string;
};

function ScenarioProgressPanel({
  completedTextFields,
  textFieldsLength,
  codeValue,
  activeIndex,
}: {
  completedTextFields: number;
  textFieldsLength: number;
  codeValue: string;
  activeIndex: number;
}) {
  return (
    <Card className="border-sky-100 dark:border-sky-900/50 bg-sky-50/50 dark:bg-sky-950/40">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Cevap ilerlemesi</CardTitle>
        <CardDescription>
          {completedTextFields} / {textFieldsLength} bölüm tamamlandı
          {codeValue.trim() ? " · kod/pseudo-code eklendi" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="rounded-md border border-white bg-card/75 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Aktif bölüm
          </p>
          <p className="mt-1 font-semibold text-foreground">
            Soru {activeIndex + 1} / {Math.max(textFieldsLength, 1)}
          </p>
        </div>
        <div className="rounded-md border border-border bg-card p-3">
          <p className="font-semibold">İpucu</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Her bölümde kararını hangi kanıta göre verdiğini açıkla.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function ScenarioDataPackSection({ dataPack }: { dataPack: ScenarioDataPackV1 }) {
  const isDataOnly = dataPack.artifacts.every((artifact) =>
    ["data", "database"].includes(artifact.type)
  );
  return (
    <section className="space-y-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Badge variant="outline" className="mb-2 bg-card">
            {isDataOnly ? "Veri paketi" : "Senaryo çalışma paketi"}
          </Badge>
          <h3 className="text-base font-semibold text-foreground">
            {dataPack.title}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {dataPack.description}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {dataPack.artifacts
            .filter((artifact) => artifact.downloadable)
            .map((artifact) => (
            <Button
              key={artifact.id}
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                downloadTextFile(
                  artifactDownloadName(artifact),
                  artifactDownloadContent(artifact),
                  artifactDownloadType(artifact)
                )
              }
            >
              {artifactDownloadLabel(artifact)}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              downloadTextFile(
                `${dataPack.caseId}.json`,
                JSON.stringify(dataPack, null, 2),
                "application/json;charset=utf-8"
              )
            }
          >
            JSON
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <BriefMiniCard title="Problem" value={dataPack.candidateBrief.problem} />
        <BriefMiniCard title="Görev" value={dataPack.candidateBrief.task} />
        <BriefMiniCard
          title="Beklenen çıktı"
          value={dataPack.candidateBrief.expectedDeliverables.join(", ")}
        />
      </div>

      <div className="rounded-lg border border-border bg-card p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Sentetik veri uyarısı
        </p>
        <p className="mt-1 text-sm leading-relaxed text-foreground/85">
          {dataPack.syntheticDataNotice}
        </p>
      </div>

      <div className="space-y-4">
        {dataPack.artifacts.map((artifact) => (
          <ScenarioArtifactCard key={artifact.id} artifact={artifact} />
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <BriefListCard
          title="Çalışma modu"
          items={uniqueStrings(
            [dataPack.workModes.primary, ...dataPack.workModes.secondary].map(
              workModeDisplayLabel
            )
          )}
        />
        <BriefListCard
          title="Ölçülen çıktı"
          items={dataPack.candidateBrief.expectedDeliverables}
        />
        <BriefListCard
          title="Materyal türleri"
          items={uniqueStrings(
            dataPack.artifacts.map((artifact) => artifactDisplayLabel(artifact))
          )}
        />
      </div>
    </section>
  );
}

function scenarioAnswerTitle({
  dataPack,
  isSeniorReview,
  isAiEvaluationScenario,
}: {
  dataPack?: ScenarioDataPackV1 | null;
  isSeniorReview: boolean;
  isAiEvaluationScenario: boolean;
}) {
  if (isSeniorReview) return "Senior review cevap bölümleri";
  if (isAiEvaluationScenario) return "AI değerlendirme senaryosu cevabı";
  const family = dataPack?.roleCapabilityProfile.primaryFamilyId;
  if (family === "ux_research_design_content") return "Tasarım senaryosu cevabı";
  if (family === "product_project_delivery") return "Ürün karar senaryosu";
  return "Teknik senaryo cevabı";
}

function scenarioAnswerDescription({
  dataPack,
  isSeniorReview,
  isAiEvaluationScenario,
}: {
  dataPack?: ScenarioDataPackV1 | null;
  isSeniorReview: boolean;
  isAiEvaluationScenario: boolean;
}) {
  if (isSeniorReview) {
    return "Her bölümü ayrı açıp verilen problemi teknik lider bakışıyla değerlendir.";
  }
  if (isAiEvaluationScenario) {
    return "Yanıtları verilen materyale göre değerlendir; kararını, kanıtını, riskini ve düzeltme önerini yapılandırılmış şekilde yaz.";
  }
  const family = dataPack?.roleCapabilityProfile.primaryFamilyId;
  if (family === "ux_research_design_content") {
    return "Ekran, akış, state ve component materyallerine dayanarak tasarım kararını yapılandırılmış şekilde yaz.";
  }
  if (family === "product_project_delivery") {
    return "Kullanıcı etkisi, seçenekler ve trade-off bilgisine dayanarak ürün kararını gerekçelendir.";
  }
  return "Bu senaryoyu birkaç bölümde cevaplayacaksın. Her bölüm aynı problemi farklı açıdan değerlendirmeni ister.";
}

function ScenarioArtifactCard({
  artifact,
}: {
  artifact: ScenarioDataPackV1["artifacts"][number];
}) {
  const visual = artifactVisualContent(artifact);
  const table = artifactTableContent(artifact);
  const code = artifactCodeContent(artifact);
  const api = artifactApiContent(artifact);
  const responsePair = artifactResponsePairContent(artifact);
  const conversation = artifactConversationContent(artifact);
  const document = artifactDocumentContent(artifact);
  return (
    <div
      className="rounded-lg border border-border bg-card p-3"
      data-testid="scenario-artifact-card"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h4 className="text-sm font-semibold">{artifact.title}</h4>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {artifact.description}
          </p>
        </div>
        <Badge variant="outline">
          {artifactDisplayLabel(artifact)} · {friendlyArtifactFormatLabel(artifact)}
        </Badge>
      </div>
      {visual ? (
        <ArtifactVisualPreview visual={visual} />
      ) : table ? (
        <ArtifactTablePreview table={table} />
      ) : api ? (
        <ArtifactApiPreview api={api} />
      ) : code ? (
        <ArtifactCodePreview code={code.code} fileName={code.fileName} />
      ) : responsePair ? (
        <ArtifactResponsePairPreview responsePair={responsePair} />
      ) : conversation ? (
        <ArtifactConversationPreview conversation={conversation} />
      ) : document ? (
        <ArtifactDocumentPreview document={document} />
      ) : (
        <pre className="mt-3 max-h-[360px] overflow-auto rounded-md border border-border bg-slate-950 p-3 text-xs leading-relaxed text-slate-100">
          {artifactTextContent(artifact)}
        </pre>
      )}
    </div>
  );
}

function ArtifactVisualPreview({
  visual,
}: {
  visual: VisualArtifactContent;
}) {
  if (visual.kind === "screen_mock") {
    return (
      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="rounded-lg border border-border bg-muted/20 p-3">
          <div className="rounded-md border border-border bg-card p-3 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {visual.device ?? "responsive"} · {visual.screenName ?? "Ekran"}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-foreground">
              {visual.context}
            </p>
            <div className="mt-3 space-y-2">
              {visual.visibleElements.map((element) => (
                <div key={element} className="rounded-md border border-border bg-background px-3 py-2 text-sm">
                  {element}
                </div>
              ))}
            </div>
          </div>
        </div>
        <VisualListPanel title="Notlar" items={[...visual.annotations, ...visual.microcopyNotes]} />
        <VisualListPanel title="Sorunlar" items={visual.problems} />
        <VisualListPanel title="Erişilebilirlik" items={visual.accessibilityNotes} />
      </div>
    );
  }
  if (visual.kind === "flow_map") {
    return (
      <div className="mt-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {visual.steps.map((step, index) => (
            <div key={`${step}-${index}`} className="flex items-center gap-2">
              <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium">
                {index + 1}. {step}
              </span>
              {index < visual.steps.length - 1 && <span className="text-muted-foreground">→</span>}
            </div>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <VisualListPanel title="Dallanma" items={visual.branchStates} />
          <VisualListPanel title="Kopma noktası" items={visual.edges} />
          <VisualListPanel title="Platform farkı" items={[...visual.breakpoints, ...visual.platformDifferences]} />
        </div>
      </div>
    );
  }
  if (visual.kind === "wireframe_cards") {
    return (
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <VisualListPanel title={visual.screenName ?? "Wireframe"} items={visual.layoutBlocks} />
        <VisualListPanel title="Hiyerarşi" items={visual.hierarchyNotes} />
        <VisualListPanel title="Sürtünme" items={visual.frictionPoints} />
        <VisualListPanel title="Odak alanı" items={visual.proposedFocusAreas} />
      </div>
    );
  }
  if (visual.kind === "state_cards") {
    return (
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {visual.cards.map((card) => (
          <div key={`${card.stateName}-${card.platform}`} className="rounded-md border border-border bg-muted/20 p-3">
            <p className="text-sm font-semibold">{card.stateName}</p>
            <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">{card.platform}</p>
            <p className="mt-2 text-sm leading-relaxed text-foreground">{card.currentBehavior}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.issue}</p>
            <p className="mt-2 text-xs leading-relaxed text-foreground/80">{card.designDecisionNeeded}</p>
          </div>
        ))}
      </div>
    );
  }
  if (visual.kind === "component_audit") {
    return (
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <VisualListPanel title={visual.componentName} items={visual.currentVariants} />
        <BriefMiniCard title="Tutarsızlık" value={visual.inconsistency} />
        <BriefMiniCard title="Tasarım sistemi kararı" value={visual.designSystemDecision} />
        <BriefMiniCard title="Erişilebilirlik etkisi" value={visual.accessibilityImpact} />
      </div>
    );
  }
  if (visual.kind === "accessibility_issue_cards") {
    return (
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {visual.issues.map((issue) => (
          <div key={`${issue.issue}-${issue.affectedScreen}`} className="rounded-md border border-border bg-muted/20 p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold">{issue.issue}</p>
              <Badge variant="outline">{issue.severity}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{issue.affectedScreen}</p>
            <p className="mt-2 text-sm leading-relaxed">{issue.evidence}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{issue.userImpact}</p>
            <p className="mt-2 text-xs leading-relaxed text-foreground/85">{issue.proposedFix}</p>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="mt-3 grid gap-3 md:grid-cols-2">
      <BriefMiniCard title="Karar" value={visual.decision} />
      <VisualListPanel title="Seçenekler" items={visual.options} />
      <VisualListPanel title="Trade-off" items={visual.tradeOffs} />
      <BriefMiniCard title="Önerilen yön" value={visual.recommendedDirection} />
    </div>
  );
}

function VisualListPanel({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="rounded-md border border-border bg-muted/20 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <ul className="mt-2 space-y-1 text-sm leading-relaxed text-foreground/85">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ArtifactResponsePairPreview({
  responsePair,
}: {
  responsePair: {
    prompt?: string;
    responses: Array<{ label?: string; speaker?: string; message?: string }>;
  };
}) {
  return (
    <div className="mt-3 space-y-3">
      {responsePair.prompt && (
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Kullanıcı sorusu
          </p>
          <p className="mt-1 text-sm leading-relaxed text-foreground">
            {responsePair.prompt}
          </p>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {responsePair.responses.map((response, index) => (
          <div
            key={`${response.label ?? index}-${index}`}
            className="rounded-md border border-border bg-card p-3"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {response.label ?? `Yanıt ${String.fromCharCode(65 + index)}`}
              {response.speaker ? ` · ${response.speaker}` : ""}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-foreground">
              {response.message ?? ""}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ArtifactConversationPreview({
  conversation,
}: {
  conversation: {
    turns: Array<{
      turn_id?: string;
      speaker?: string;
      message?: string;
      expected_review_focus?: string;
    }>;
    expectedReviewFocus?: string[];
  };
}) {
  return (
    <div className="mt-3 space-y-3">
      <div className="space-y-2">
        {conversation.turns.map((turn, index) => (
          <div key={`${turn.turn_id ?? index}-${index}`} className="rounded-md border border-border bg-muted/30 p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {turn.turn_id ?? `T${index + 1}`} · {turn.speaker ?? "Message"}
              </p>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-foreground">
              {turn.message ?? ""}
            </p>
          </div>
        ))}
      </div>
      {conversation.expectedReviewFocus?.length ? (
        <div className="rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/30 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
            Değerlendirme odağı
          </p>
          <ul className="mt-2 space-y-1 text-sm leading-relaxed text-foreground">
            {conversation.expectedReviewFocus.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function ArtifactDocumentPreview({
  document,
}: {
  document: {
    documentSections: Array<{ heading?: string; body?: string }>;
  };
}) {
  return (
    <div className="mt-3 space-y-2">
      {document.documentSections.map((section, index) => (
        <div key={`${section.heading ?? index}-${index}`} className="rounded-md border border-border bg-muted/30 p-3">
          <h5 className="text-sm font-semibold text-foreground">
            {section.heading ?? `Not ${index + 1}`}
          </h5>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {section.body ?? ""}
          </p>
        </div>
      ))}
    </div>
  );
}

function ArtifactTablePreview({
  table,
}: {
  table: {
    tableName?: string;
    description?: string;
    columns: Array<{
      name: string;
      type?: string;
      nullable?: boolean;
      description?: string;
    }>;
    rows: Array<Record<string, unknown>>;
  };
}) {
  return (
    <>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border">
              <th className="px-2 py-2 font-semibold">Kolon</th>
              <th className="px-2 py-2 font-semibold">Tip</th>
              <th className="px-2 py-2 font-semibold">Null</th>
              <th className="px-2 py-2 font-semibold">Açıklama</th>
            </tr>
          </thead>
          <tbody>
            {table.columns.map((column) => (
              <tr key={column.name} className="border-b border-border/60">
                <td className="whitespace-nowrap px-2 py-2 font-mono">
                  {column.name}
                </td>
                <td className="px-2 py-2">{column.type ?? "string"}</td>
                <td className="px-2 py-2">{column.nullable ? "Evet" : "Hayır"}</td>
                <td className="min-w-[220px] px-2 py-2">
                  {column.description ?? "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 overflow-x-auto rounded-md border border-border">
        <table className="min-w-full text-left text-[11px]">
          <thead className="bg-muted/40">
            <tr>
              {table.columns.map((column) => (
                <th key={column.name} className="whitespace-nowrap px-2 py-2 font-semibold">
                  {column.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.slice(0, 6).map((row, index) => (
              <tr key={index} className="border-t border-border">
                {table.columns.map((column) => (
                  <td key={column.name} className="whitespace-nowrap px-2 py-2 font-mono">
                    {String(row[column.name] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ArtifactApiPreview({
  api,
}: {
  api: { method?: string; path?: string; request?: unknown; successResponse?: unknown; errorResponse?: unknown };
}) {
  return (
    <div className="mt-3 space-y-2">
      <div className="rounded-md border border-border bg-muted/30 p-2 font-mono text-xs">
        {api.method ?? "GET"} {api.path ?? "/api/example"}
      </div>
      <pre className="max-h-[260px] overflow-auto rounded-md border border-border bg-slate-950 p-3 text-xs text-slate-100">
        {JSON.stringify(
          {
            request: api.request ?? null,
            successResponse: api.successResponse ?? null,
            errorResponse: api.errorResponse ?? null,
          },
          null,
          2
        )}
      </pre>
    </div>
  );
}

function ArtifactCodePreview({
  code,
  fileName,
}: {
  code: string;
  fileName?: string;
}) {
  return (
    <div className="mt-3">
      {fileName && (
        <p className="mb-1 font-mono text-xs text-muted-foreground">{fileName}</p>
      )}
      <pre className="max-h-[360px] overflow-auto rounded-md border border-border bg-slate-950 p-3 text-xs leading-relaxed text-slate-100">
        {code}
      </pre>
    </div>
  );
}

function BriefMiniCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-foreground/85">{value}</p>
    </div>
  );
}

function BriefListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <ul className="mt-2 space-y-1 text-sm leading-relaxed text-foreground/85">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/40" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function csvEscape(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function artifactDownloadName(
  artifact: ScenarioDataPackV1["artifacts"][number]
) {
  const extension = artifact.type === "data" ? "csv" : "json";
  return `${artifact.id}.${extension}`;
}

function artifactDownloadLabel(
  artifact: ScenarioDataPackV1["artifacts"][number]
) {
  return artifact.type === "data"
    ? `${artifactDisplayLabel(artifact)} CSV`
    : `${artifactDisplayLabel(artifact)} JSON`;
}

function artifactDownloadType(
  artifact: ScenarioDataPackV1["artifacts"][number]
) {
  return artifact.type === "data"
    ? "text/csv;charset=utf-8"
    : "application/json;charset=utf-8";
}

function artifactDownloadContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
) {
  const table = artifactTableContent(artifact);
  if (table) return tableToCsv(table);
  return artifactTextContent(artifact);
}

function artifactDisplayLabel(
  artifact: ScenarioDataPackV1["artifacts"][number]
) {
  const subtype = artifact.subtype.toLocaleLowerCase("tr-TR");
  if (artifact.type === "ai_ml" || artifact.type === "document") {
    if (/response_pair|comparison|karşılaştır|karsilastir/.test(subtype)) {
      return "Karşılaştırma materyali";
    }
    if (/conversation|transcript|chatbot/.test(subtype)) {
      return "Konuşma materyali";
    }
    if (/rubric|rubrik|quality/.test(subtype)) {
      return "Kısa rubrik";
    }
    if (/taxonomy|taksonomi|issue/.test(subtype)) {
      return "Sorun türleri taksonomisi";
    }
    if (/instruction|yönerge|yonerge/.test(subtype)) {
      return "Değerlendirme yönergesi";
    }
    if (/evaluation|feedback|note/.test(subtype)) {
      return "Değerlendirme notu";
    }
  }
  const labels: Record<string, string> = {
    screen_mock: "Ekran mock'u",
    wireframe_cards: "Wireframe kartları",
    flow_map: "Akış haritası",
    state_cards: "Durum kartları",
    component_audit: "Bileşen denetimi",
    accessibility_issue_cards: "Erişilebilirlik kartları",
    decision_board: "Karar panosu",
    data: "Örnek veri",
    database: "Veri modeli",
    code: /frontend|adapter|typescript|ui|map|terrain|layer/i.test(subtype)
      ? "Frontend adapter"
      : "Kod / adapter",
    api: "API sözleşmesi",
    observability: "Log ve metrik",
    infrastructure: "Yapılandırma",
    ui_ux: "UI durumları",
    testing: "Test senaryoları",
    architecture: "Sistem akışı",
    product_research: "Ürün sinyalleri",
    security: "Güvenlik bulgusu",
    ai_ml: "Model değerlendirme",
    device_system: "Cihaz telemetrisi",
    document: "Teknik not",
  };
  return labels[artifact.type] ?? artifact.title;
}

function friendlyArtifactFormatLabel(
  artifact: ScenarioDataPackV1["artifacts"][number]
) {
  const value = artifact.languageOrFormat.toLocaleLowerCase("tr-TR");
  if (value.includes("json")) return "JSON";
  if (value.includes("typescript")) return "TypeScript";
  if (value.includes("javascript")) return "JavaScript";
  if (value.includes("csv")) return "CSV";
  if (value.includes("text")) return "Metin";
  return artifact.languageOrFormat;
}

function workModeDisplayLabel(value: string) {
  const labels: Record<string, string> = {
    implement: "Uygula",
    debug: "Debug et",
    review: "İncele",
    design: "Tasarla",
    analyze: "Analiz et",
    diagnose: "Teşhis et",
    test: "Test et",
    operate_respond: "Operasyonel yanıt ver",
    migrate_integrate: "Entegre et",
    plan_prioritize: "Planla / önceliklendir",
    communicate_explain: "Açıkla / raporla",
    research_experiment: "Araştır / dene",
  };
  return labels[value] ?? value;
}

function uniqueStrings(items: string[]) {
  return Array.from(new Set(items.filter(Boolean)));
}

type VisualArtifactContent =
  | {
      kind: "screen_mock";
      device?: string;
      screenName?: string;
      context?: string;
      visibleElements: string[];
      states: Array<{ state?: string; behavior?: string; trigger?: string | null }>;
      annotations: string[];
      problems: string[];
      accessibilityNotes: string[];
      microcopyNotes: string[];
    }
  | {
      kind: "wireframe_cards";
      screenName?: string;
      layoutBlocks: string[];
      hierarchyNotes: string[];
      frictionPoints: string[];
      proposedFocusAreas: string[];
    }
  | {
      kind: "flow_map";
      steps: string[];
      edges: string[];
      branchStates: string[];
      breakpoints: string[];
      platformDifferences: string[];
    }
  | {
      kind: "state_cards";
      cards: Array<{
        stateName: string;
        platform: string;
        currentBehavior: string;
        issue: string;
        userImpact: string;
        designDecisionNeeded: string;
      }>;
    }
  | {
      kind: "component_audit";
      componentName: string;
      currentVariants: string[];
      inconsistency: string;
      designSystemDecision: string;
      accessibilityImpact: string;
      reuseRule: string;
    }
  | {
      kind: "accessibility_issue_cards";
      issues: Array<{
        issue: string;
        affectedScreen: string;
        evidence: string;
        userImpact: string;
        proposedFix: string;
        severity: string;
      }>;
    }
  | {
      kind: "decision_board";
      decision: string;
      options: string[];
      tradeOffs: string[];
      recommendedDirection: string;
      rationale: string;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object");
}

function stringOrUndefined(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function artifactVisualContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
): VisualArtifactContent | null {
  if (!artifact.content || typeof artifact.content !== "object") return null;
  const raw = artifact.content as Record<string, unknown>;
  const kind = typeof raw.kind === "string" ? raw.kind : artifact.type;
  if (kind === "screen_mock") {
    return {
      kind,
      device: stringOrUndefined(raw.device),
      screenName: stringOrUndefined(raw.screenName),
      context: stringOrUndefined(raw.context),
      visibleElements: stringArray(raw.visibleElements),
      states: Array.isArray(raw.states)
        ? raw.states.filter(isRecord).map((state) => ({
            state: stringOrUndefined(state.state),
            behavior: stringOrUndefined(state.behavior),
            trigger: typeof state.trigger === "string" ? state.trigger : null,
          }))
        : [],
      annotations: stringArray(raw.annotations),
      problems: stringArray(raw.problems),
      accessibilityNotes: stringArray(raw.accessibilityNotes),
      microcopyNotes: stringArray(raw.microcopyNotes),
    };
  }
  if (kind === "wireframe_cards") {
    return {
      kind,
      screenName: stringOrUndefined(raw.screenName),
      layoutBlocks: stringArray(raw.layoutBlocks),
      hierarchyNotes: stringArray(raw.hierarchyNotes),
      frictionPoints: stringArray(raw.frictionPoints),
      proposedFocusAreas: stringArray(raw.proposedFocusAreas),
    };
  }
  if (kind === "flow_map") {
    return {
      kind,
      steps: stringArray(raw.steps),
      edges: stringArray(raw.edges),
      branchStates: stringArray(raw.branchStates),
      breakpoints: stringArray(raw.breakpoints),
      platformDifferences: stringArray(raw.platformDifferences),
    };
  }
  if (kind === "state_cards") {
    const cards = Array.isArray(raw.cards) ? raw.cards : [];
    return {
      kind,
      cards: cards.filter(isRecord).map((card) => ({
        stateName: String(card.stateName ?? "State"),
        platform: String(card.platform ?? "all"),
        currentBehavior: String(card.currentBehavior ?? ""),
        issue: String(card.issue ?? ""),
        userImpact: String(card.userImpact ?? ""),
        designDecisionNeeded: String(card.designDecisionNeeded ?? ""),
      })),
    };
  }
  if (kind === "component_audit") {
    return {
      kind,
      componentName: String(raw.componentName ?? artifact.title),
      currentVariants: stringArray(raw.currentVariants),
      inconsistency: String(raw.inconsistency ?? ""),
      designSystemDecision: String(raw.designSystemDecision ?? ""),
      accessibilityImpact: String(raw.accessibilityImpact ?? ""),
      reuseRule: String(raw.reuseRule ?? ""),
    };
  }
  if (kind === "accessibility_issue_cards") {
    const issues = Array.isArray(raw.issues) ? raw.issues : [];
    return {
      kind,
      issues: issues.filter(isRecord).map((issue) => ({
        issue: String(issue.issue ?? ""),
        affectedScreen: String(issue.affectedScreen ?? ""),
        evidence: String(issue.evidence ?? ""),
        userImpact: String(issue.userImpact ?? ""),
        proposedFix: String(issue.proposedFix ?? ""),
        severity: String(issue.severity ?? "medium"),
      })),
    };
  }
  if (kind === "decision_board") {
    return {
      kind,
      decision: String(raw.decision ?? artifact.title),
      options: stringArray(raw.options),
      tradeOffs: stringArray(raw.tradeOffs),
      recommendedDirection: String(raw.recommendedDirection ?? ""),
      rationale: String(raw.rationale ?? ""),
    };
  }
  return null;
}

function artifactTextContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
) {
  if (typeof artifact.content === "string") return artifact.content;
  return JSON.stringify(artifact.content, null, 2);
}

function artifactTableContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
):
  | {
      tableName?: string;
      description?: string;
      columns: Array<{
        name: string;
        type?: string;
        nullable?: boolean;
        description?: string;
      }>;
      rows: Array<Record<string, unknown>>;
    }
  | null {
  if (!artifact.content || typeof artifact.content !== "object") return null;
  const raw = artifact.content as Record<string, unknown>;
  if (!Array.isArray(raw.columns) || !Array.isArray(raw.rows)) return null;
  if (raw.columns.length === 0 && raw.rows.length === 0) return null;
  if (!["data", "database"].includes(artifact.type) && raw.rows.length === 0) return null;
  return raw as NonNullable<ReturnType<typeof artifactTableContent>>;
}

function artifactApiContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
): { method?: string; path?: string; request?: unknown; successResponse?: unknown; errorResponse?: unknown } | null {
  if (!artifact.content || typeof artifact.content !== "object") return null;
  const raw = artifact.content as Record<string, unknown>;
  if (typeof raw.path !== "string" && typeof raw.method !== "string") return null;
  return raw as NonNullable<ReturnType<typeof artifactApiContent>>;
}

function artifactCodeContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
): { fileName?: string; code: string } | null {
  if (!artifact.content || typeof artifact.content !== "object") return null;
  const raw = artifact.content as Record<string, unknown>;
  if (typeof raw.code !== "string") return null;
  return {
    fileName: typeof raw.fileName === "string" ? raw.fileName : undefined,
    code: raw.code,
  };
}

function artifactResponsePairContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
): {
  prompt?: string;
  responses: Array<{ label?: string; speaker?: string; message?: string }>;
} | null {
  if (!artifact.content || typeof artifact.content !== "object") return null;
  const raw = artifact.content as Record<string, unknown>;
  if (raw.kind !== "response_pair" || !Array.isArray(raw.responses)) return null;
  return {
    prompt: typeof raw.prompt === "string" ? raw.prompt : undefined,
    responses: raw.responses
      .filter((response): response is Record<string, unknown> =>
        Boolean(response && typeof response === "object")
      )
      .map((response, index) => ({
        label:
          typeof response.label === "string"
            ? response.label
            : `Yanıt ${String.fromCharCode(65 + index)}`,
        speaker:
          typeof response.speaker === "string" && !/^user$/i.test(response.speaker)
            ? response.speaker
            : "Chatbot",
        message:
          typeof response.message === "string"
            ? response.message
            : typeof response.text === "string"
              ? response.text
              : "",
      })),
  };
}

function artifactConversationContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
): {
  turns: Array<{
    turn_id?: string;
    speaker?: string;
    message?: string;
    expected_review_focus?: string;
  }>;
  expectedReviewFocus?: string[];
} | null {
  if (!artifact.content || typeof artifact.content !== "object") return null;
  const raw = artifact.content as Record<string, unknown>;
  if (!Array.isArray(raw.turns)) return null;
  return {
    turns: raw.turns
      .filter((turn): turn is Record<string, unknown> =>
        Boolean(turn && typeof turn === "object")
      )
      .map((turn) => ({
        turn_id: typeof turn.turn_id === "string" ? turn.turn_id : undefined,
        speaker: typeof turn.speaker === "string" ? turn.speaker : undefined,
        message: typeof turn.message === "string" ? turn.message : undefined,
        expected_review_focus:
          typeof turn.expected_review_focus === "string"
            ? turn.expected_review_focus
            : undefined,
      })),
    expectedReviewFocus: Array.isArray(raw.expectedReviewFocus)
      ? raw.expectedReviewFocus
          .filter((item): item is string => typeof item === "string")
      : undefined,
  };
}

function artifactDocumentContent(
  artifact: ScenarioDataPackV1["artifacts"][number]
): { documentSections: Array<{ heading?: string; body?: string }> } | null {
  if (!artifact.content || typeof artifact.content !== "object") return null;
  const raw = artifact.content as Record<string, unknown>;
  if (!Array.isArray(raw.documentSections)) return null;
  return {
    documentSections: raw.documentSections
      .filter((section): section is Record<string, unknown> =>
        Boolean(section && typeof section === "object")
      )
      .map((section) => ({
        heading: typeof section.heading === "string" ? section.heading : undefined,
        body: typeof section.body === "string" ? section.body : undefined,
      })),
  };
}

function tableToCsv(table: {
  columns: Array<{ name: string }>;
  rows: Array<Record<string, unknown>>;
}) {
  const headers = table.columns.map((column) => column.name);
  return [
    headers.join(","),
    ...table.rows.map((row) =>
      headers.map((header) => csvEscape(row[header])).join(",")
    ),
  ].join("\n");
}

function downloadTextFile(fileName: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function FocusedQuestionModal({
  fieldCount,
  index,
  label,
  value,
  warning,
  scenarioBrief,
  dataPack,
  onChange,
  onTouched,
  onClose,
  onNext,
  hasNext,
}: {
  fieldCount: number;
  index: number;
  label: string;
  value: string;
  warning: string;
  scenarioBrief: CandidateScenarioBrief;
  dataPack?: ScenarioDataPackV1;
  onChange: (value: string) => void;
  onTouched: () => void;
  onClose: () => void;
  onNext: () => void;
  hasNext: boolean;
}) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const stage = buildQuestionStage(label, index, fieldCount);
  const section = dataPack?.answerSections.find((item) => item.title === label);
  const focusText = section?.prompt ?? buildQuestionFocusText(label);
  const hintChips = section && dataPack
    ? dataPackHintChips(section, dataPack)
    : buildQuestionHintChips(label, scenarioBrief);
  const placeholder = buildQuestionPlaceholder(label, section, dataPack);

  React.useEffect(() => {
    textareaRef.current?.focus();
  }, [label]);

  return (
    <div
      data-testid="answer-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${index + 1}. soru cevabı`}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-elevated">
        <div className="flex items-start justify-between gap-4 border-b border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40 p-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
              Soru {index + 1} / {fieldCount} · {stage.stage}
            </p>
            <h2 className="mt-1 text-xl font-semibold leading-tight text-foreground">
              {stage.headline}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {stage.subline}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="space-y-4">
            <BriefSection
              title="Senden beklenen"
              subtitle="Aday görevi"
              variant="expectation"
              icon={<CheckCircle2 className="h-4 w-4" />}
            >
              <p className="text-sm leading-relaxed text-foreground">
                {scenarioBrief.task}
              </p>
              {section && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {section.expectedResponseParts.map((part) => (
                    <Badge key={part} variant="outline">
                      {answerPartLabel(part)}
                    </Badge>
                  ))}
                  {usesSqlAnswer(section) && (
                    <Badge className="bg-slate-900 text-white hover:bg-slate-900">
                      SQL / pseudo-SQL beklenir
                    </Badge>
                  )}
                </div>
              )}
            </BriefSection>

            <BriefSection
              title="Bildirilen problem"
              variant="problem"
              icon={<Info className="h-4 w-4" />}
            >
              <p className="text-sm leading-relaxed text-foreground">
                {scenarioBrief.problem}
              </p>
            </BriefSection>

            <BriefSection
              title="Raporlanan belirtiler"
              variant="symptoms"
              icon={<Clock3 className="h-4 w-4" />}
            >
              {scenarioBrief.symptoms.length > 0 ? (
                <ul className="space-y-1.5 text-sm leading-relaxed text-foreground">
                  {scenarioBrief.symptoms.map((symptom) => (
                    <li key={symptom} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/50" />
                      <span>{symptom}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Ek belirti paylaşılmadı.
                </p>
              )}
            </BriefSection>

            <BriefSection
              title="Bu bölümde odaklan"
              variant="focus"
              icon={<Sparkles className="h-4 w-4" />}
            >
              <p className="text-sm leading-relaxed text-foreground">
                {focusText}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Bu bölümde cevaplayacağın konu: {label}
              </p>
            </BriefSection>

            {hintChips.length > 0 && (
              <div className="space-y-2 rounded-lg border border-border bg-card p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Düşünebileceğin kaynaklar
                </p>
                <div className="flex flex-wrap gap-2">
                  {hintChips.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-border bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="focused-question-answer">Cevabını yaz</Label>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {section
                  ? responseModeGuidance(section)
                  : "Kısa ama kanıtlı yaz. Hangi kanıta bakacağını ve kararını nasıl vereceğini anlatman yeterli."}
              </p>
              {section ? (
                <ResponseModeEditor
                  section={section}
                  value={value}
                  placeholder={placeholder}
                  onBlur={onTouched}
                  onChange={onChange}
                />
              ) : (
                <Textarea
                  id="focused-question-answer"
                  ref={textareaRef}
                  className="min-h-[220px]"
                  value={value}
                  placeholder={placeholder}
                  onBlur={onTouched}
                  onChange={(event) => onChange(event.target.value)}
                  data-testid="answer-text-editor"
                />
              )}
              {warning && (
                <p className="text-xs text-amber-700 dark:text-amber-300">{warning}</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            data-testid="answer-save-draft"
          >
            Taslak olarak kaydet
          </Button>
          <Button type="button" onClick={hasNext ? onNext : onClose}>
            {hasNext ? "Sonraki adıma geç" : "Yanıtları gözden geçir"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ResponseModeEditor({
  section,
  value,
  placeholder,
  onChange,
  onBlur,
}: {
  section: ScenarioDataPackV1["answerSections"][number];
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  const parts = responseModeParts(section);
  const values = parseStructuredAnswer(value, parts);
  const setPart = (partId: string, partValue: string) => {
    onChange(
      composeStructuredAnswer(
        parts,
        parts.reduce<Record<string, string>>(
          (next, part) => ({
            ...next,
            [part.id]: part.id === partId ? partValue : values[part.id] ?? "",
          }),
          {}
        )
      )
    );
  };

  if (section.responseMode === "text" || section.responseMode === "structured_text") {
    return (
      <Textarea
        id="focused-question-answer"
        className="min-h-[220px]"
        value={value}
        placeholder={placeholder}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
        data-testid="answer-text-editor"
      />
    );
  }

  return (
    <div className="space-y-3" data-testid={`response-mode-${section.responseMode}`}>
      {parts.map((part, index) => {
        const common = {
          id: `focused-question-answer-${part.id}`,
          value: values[part.id] ?? "",
          placeholder: part.placeholder,
          onBlur,
          onChange: (
            event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
          ) => setPart(part.id, event.target.value),
        };
        return (
          <div key={part.id} className="space-y-1.5">
            <Label htmlFor={common.id}>
              {index + 1}. {part.label}
              {part.required ? <span className="text-rose-600"> *</span> : null}
            </Label>
            {part.singleLine ? (
              <Input
                {...common}
                data-testid={part.testId}
              />
            ) : (
              <Textarea
                {...common}
                className={cn(
                  "min-h-[110px]",
                  part.monospace ? "font-mono text-sm" : ""
                )}
                data-testid={part.testId}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function BriefSection({
  title,
  subtitle,
  variant = "default",
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  variant?: "default" | "expectation" | "problem" | "symptoms" | "focus";
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const variantClassName = {
    default: "border-border bg-muted/20",
    expectation: "border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/80 dark:bg-emerald-950/40",
    problem: "border-amber-100 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/40",
    symptoms: "border-border bg-slate-50/80 dark:bg-slate-800/50",
    focus: "border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40",
  }[variant];
  const iconClassName = {
    default: "bg-muted text-muted-foreground",
    expectation: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300",
    problem: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300",
    symptoms: "bg-slate-200 text-slate-700 dark:text-slate-300",
    focus: "bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300",
  }[variant];
  return (
    <section className={cn("rounded-lg border p-3", variantClassName)}>
      <div className="flex items-start gap-2">
        {icon && (
          <span
            className={cn(
              "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
              iconClassName
            )}
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function buildQuestionStage(label: string, index: number, fieldCount: number) {
  const normalized = label.toLocaleLowerCase("tr-TR");
  if (/prompt|varyant/.test(normalized)) {
    return {
      stage: "Değerlendirme aşaması",
      headline: "Prompt varyantlarının etkisini karşılaştır",
      subline: simplifyQuestionLabel(label, "Kanıt, risk ve düzeltme önerisini ayır"),
    };
  }
  if (/karşılaştır|karsilastir|yanıt a|yanıt b|tercih edilen yanıt|response comparison/.test(normalized)) {
    return {
      stage: "Değerlendirme aşaması",
      headline: "Yanıtları kalite açısından karşılaştır",
      subline: simplifyQuestionLabel(label, "Hangi yanıtın neden daha güvenilir olduğunu kanıtla"),
    };
  }
  if (/konuşma|sohbet|yanıt|chatbot|issue|hata tür|bias|güvenlik/.test(normalized)) {
    return {
      stage: "Değerlendirme aşaması",
      headline: /konuşma|sohbet/.test(normalized)
        ? "Konuşmadaki sorunları sınıflandır"
        : "Yanıt kalitesini ve riski değerlendir",
      subline: simplifyQuestionLabel(label, "Kanıt, gerekçe ve düzeltme önerisini ayır"),
    };
  }
  if (/metrik|model|problem|analiz|tespit|fark|teşhis/.test(normalized)) {
    return {
      stage: "Teşhis aşaması",
      headline: "Fark nereden geliyor?",
      subline: simplifyQuestionLabel(label, "Metrik tanımı ve model farklarını ayır"),
    };
  }
  if (/çözüm|mimari|standart|kalıcı|öneri|risk/.test(normalized)) {
    return {
      stage: "Çözüm aşaması",
      headline: "Kalıcı çözüm nasıl kurulur?",
      subline: simplifyQuestionLabel(
        label,
        "Geçici fix yerine sürdürülebilir standardı düşün"
      ),
    };
  }
  if (/validation|doğrulama|test|tutarlılık|event|api|entegrasyon/.test(normalized)) {
    return {
      stage: "Doğrulama aşaması",
      headline: "Bunu nasıl güvenceye alırsın?",
      subline: simplifyQuestionLabel(
        label,
        "Event, API ve DB tutarlılığını kontrol et"
      ),
    };
  }
  if (/ekip|iletişim|feedback|lider|dokümantasyon|review|standard/.test(normalized)) {
    return {
      stage: "Ekip standardı",
      headline: "Bu tekrar yaşanmasın diye nasıl çalışılır?",
      subline: simplifyQuestionLabel(
        label,
        "Ekipler arası standardı ve iletişimi netleştir"
      ),
    };
  }
  if (index === fieldCount - 1) {
    return {
      stage: "Kapanış aşaması",
      headline: "Kararını nasıl toparlarsın?",
      subline: simplifyQuestionLabel(label, "Son cevabını kısa ve kanıta dayalı kur"),
    };
  }
  return {
    stage: "Cevap aşaması",
    headline: label,
    subline: "Bu bölümü kendi düşünme sıranla yanıtla",
  };
}

function buildQuestionFocusText(label: string) {
  const normalized = label.toLocaleLowerCase("tr-TR");
  if (/konuşma|sohbet|yanıt|chatbot|issue|hata tür|bias|güvenlik/.test(normalized)) {
    return "Yanıtı konuşma kanıtına göre değerlendir; hata kategorisi, risk ve düzeltme önerisini ayır.";
  }
  if (/metrik|model|problem|analiz|tespit|fark|teşhis/.test(normalized)) {
    return "Farklı kaynakların neden farklı sonuç gösteriyor olabileceğini ayır.";
  }
  if (/çözüm|mimari|standart|kalıcı|öneri|risk/.test(normalized)) {
    return "Geçici düzeltme yerine tekrar bozulmayacak bir standart veya çözüm düşün.";
  }
  if (/validation|doğrulama|test|tutarlılık|event|api|entegrasyon/.test(normalized)) {
    return "Kayıtların, servislerin veya raporların aynı sonucu üretip üretmediğini hangi kontrollerle doğrulayacağını anlat.";
  }
  if (/ekip|iletişim|feedback|lider|dokümantasyon|review|standard/.test(normalized)) {
    return "Bu problem tekrar yaşanmasın diye ekiplerin nasıl ortak standartla çalışacağını açıkla.";
  }
  return "Bu soruda senden beklenen ana kararı ve bu kararı hangi kanıtla vereceğini açıkla.";
}

function buildQuestionHintChips(label: string, scenarioBrief: CandidateScenarioBrief) {
  const labelText = label.toLocaleLowerCase("tr-TR");
  const scenarioText =
    `${scenarioBrief.problem} ${scenarioBrief.task}`.toLocaleLowerCase("tr-TR");
  const text = `${labelText} ${scenarioText}`;
  if (/chatbot|conversation|konuşma|sohbet|yanıt|response|bias|güvenlik|feedback|geri bildirim/.test(text)) {
    return [
      "Yanıt/mesaj referansı",
      "Hata kategorisi",
      "Kanıt alıntısı",
      "Risk / kullanıcı etkisi",
      "Düzeltme önerisi",
    ];
  }
  if (/ekip|iletişim|feedback|review|dokümantasyon|standard/.test(labelText)) {
    return [
      "Review checklist",
      "Documentation",
      "Sahiplik",
      "Change log",
      "Ekip iletişimi",
    ];
  }
  if (/validation|doğrulama|tutarlılık|event|api|entegrasyon|test/.test(labelText)) {
    return [
      "Zorunlu alanlar",
      "Duplicate kayıt",
      "Event/API mismatch",
      "Reconciliation",
      "Test veya alert",
    ];
  }
  if (/çözüm|mimari|standart|kalıcı|version|migration/.test(labelText)) {
    return [
      "Source of truth",
      "Metric dictionary",
      "Shared compute/report layer",
      "Versioning",
      "Migration plan",
    ];
  }
  if (/metric|metrik|report|rapor|dashboard|api|source of truth/.test(text)) {
    if (/validation|doğrulama|tutarlılık|event|api|entegrasyon|test/.test(labelText)) {
      return [
        "Zorunlu alanlar",
        "Duplicate kayıt",
        "Event/API mismatch",
        "Reconciliation",
        "Test veya alert",
      ];
    }
    if (/çözüm|mimari|standart|kalıcı|version|migration/.test(labelText)) {
      return [
        "Source of truth",
        "Metric dictionary",
        "Shared compute/report layer",
        "Versioning",
        "Migration plan",
      ];
    }
    return [
      "Dashboard query",
      "Backend report API",
      "DB/event kayıtları",
      "Metrik tanımı",
      "Tarih/segment farkı",
    ];
  }
  if (/funnel|event|sql|segment|cohort|dashboard/.test(text)) {
    return [
      "SQL kontrolü",
      "Event adları",
      "Dashboard metriği",
      "Segment filtresi",
      "Zaman aralığı",
    ];
  }
  return ["Kanıt", "Kaynak", "Risk", "Karar", "Sonraki adım"];
}

function dataPackHintChips(
  section: ScenarioDataPackV1["answerSections"][number],
  dataPack: ScenarioDataPackV1
) {
  return section.relevantArtifactIds
    .map((artifactId) => dataPack.artifacts.find((artifact) => artifact.id === artifactId))
    .filter((artifact): artifact is ScenarioDataPackV1["artifacts"][number] => Boolean(artifact))
    .flatMap((artifact) => {
      const table = artifactTableContent(artifact);
      if (table) {
        return table.columns.slice(0, 5).map((column) => `${artifact.title}: ${column.name}`);
      }
      const api = artifactApiContent(artifact);
      if (api) return [`${api.method ?? "GET"} ${api.path ?? artifact.title}`];
      const code = artifactCodeContent(artifact);
      if (code?.fileName) return [code.fileName];
      const responsePair = artifactResponsePairContent(artifact);
      if (responsePair) {
        return [
          ...(responsePair.prompt ? ["Kullanıcı sorusu"] : []),
          ...responsePair.responses.map(
            (response, index) =>
              response.label ?? `Yanıt ${String.fromCharCode(65 + index)}`
          ),
        ].slice(0, 5);
      }
      const conversation = artifactConversationContent(artifact);
      if (conversation) {
        return conversation.turns
          .slice(0, 5)
          .map((turn, index) => `${turn.turn_id ?? `T${index + 1}`}: ${turn.speaker ?? "Mesaj"}`);
      }
      const document = artifactDocumentContent(artifact);
      if (document) {
        return document.documentSections
          .slice(0, 4)
          .map((section) => `${artifact.title}: ${section.heading ?? "Not"}`);
      }
      return [artifact.title];
    })
    .slice(0, 10);
}

function usesSqlAnswer(section: ScenarioDataPackV1["answerSections"][number]) {
  return /sql/.test(section.responseMode);
}

function usesCodeLikeAnswer(section: ScenarioDataPackV1["answerSections"][number]) {
  return /sql|code|api_design/.test(section.responseMode);
}

function isGeospatialFrontendSection(
  section: ScenarioDataPackV1["answerSections"][number]
) {
  return /geospatial|gis|cbs|harita|map|katman|layer|baz istasyonu|base station|ölçüm noktası|olcum noktasi|terrain|arazi profili|webgl|web worker|viewport|render latency|kpi/i.test(
    [
      section.id,
      section.title,
      section.prompt,
      section.expectedResponseParts.join(" "),
    ].join(" ")
  );
}

function responseModeGuidance(
  section: ScenarioDataPackV1["answerSections"][number]
) {
  switch (section.responseMode) {
    case "sql_and_findings":
    case "sql":
      return "SQL/pseudo-SQL, bulgu ve gerekçeyi ayır. Hangi tablo/alanı kullandığını açık yaz.";
    case "code":
    case "code_and_explanation":
      return "Kod veya pseudo-code ile çözüm akışını göster; validation, hata davranışı ve edge-case gerekçesini kısa açıkla.";
    case "api_design":
      return "Endpoint/method, request/response alanları, validation kuralı ve error response kararını netleştir.";
    case "test_plan":
      return "Test başlığı, input veya önkoşul, beklenen sonuç ve edge-case ayrımını yaz.";
    case "ui_decision":
      return isGeospatialFrontendSection(section)
        ? "Yükleniyor, boş, kısmi/stale ve hata durumlarını; harita katmanı, KPI ve kullanıcı etkisiyle açıkla."
        : "Yükleniyor, boş, başarılı ve hata durumu kararlarını; metrik açıklamasını ve kullanıcı etkisini belirt.";
    case "issue_evidence_recommendation":
    case "conversation_annotation":
    case "response_quality_review":
    case "safety_bias_review":
      return "Hata kategorisi, mesaj/yanıt kanıtı, gerekçe, kullanıcı etkisi ve önerilen düzeltmeyi ayrı alanlarda yaz.";
    case "prompt_rewrite_with_rationale":
      return "Önerdiğin prompt/yanıt düzeltmesini, kanıtını, riskini ve gerekçeni ayır.";
    case "rubric_review":
      return "Rubrik ölçütünü, konuşma kanıtını, kararını ve belirsiz noktayı yapılandırılmış şekilde yaz.";
    default:
      return "Kısa ama kanıtlı yaz. Hangi materyale baktığını, kararı ve riski açıkça ayır.";
  }
}

function answerPartLabel(
  part: ScenarioDataPackV1["answerSections"][number]["expectedResponseParts"][number]
) {
  const labels: Record<string, string> = {
    sql: "SQL / pseudo-SQL",
    "SQL/pseudo-SQL": "SQL / pseudo-SQL",
    finding: "Bulgu",
    bulgu: "Bulgu",
    reasoning: "Gerekçe",
    "gerekçe": "Gerekçe",
    risk: "Risk",
    recommendation: "Öneri",
    "öneri": "Öneri",
    metric: "Metrik",
    "test case": "Test senaryosu",
    validation: "Doğrulama",
    "kod/pseudo-code": "Kod / pseudo-code",
    "endpoint/method": "Endpoint / method",
    "request/response": "Request / response",
    "error handling": "Error handling",
    loading: "Yükleniyor durumu",
    empty: "Boş durum",
    success: "Başarılı durum",
    error: "Hata durumu",
    filters: "Filtreler",
    "user action": "Kullanıcı aksiyonu",
    "input/precondition": "Ön koşul / test girdisi",
    "expected result": "Beklenen sonuç",
    "edge-case": "Uç durum",
    "edge cases": "Uç durumlar",
    "TypeScript data model": "TypeScript veri modeli",
    "normalization rule": "Normalizasyon kuralı",
    "coordinate validation": "Koordinat doğrulama",
    "map-chart sync behavior": "Harita-grafik senkronizasyonu",
    "partial/stale response handling": "Kısmi/stale response davranışı",
    "performance bottleneck": "Performans darboğazı",
    "Web Worker/WebGL strategy": "Web Worker/WebGL stratejisi",
    "clustering/LOD/decimation plan": "Clustering/LOD/decimation planı",
    metrics: "Metrikler",
    "test cases": "Test senaryoları",
    "state davranışı": "State davranışı",
    "kullanıcı etkisi": "Kullanıcı etkisi",
    "trade-off": "Trade-off",
    "beklenen sonuç": "Beklenen sonuç",
    decision_or_preferred_response: "Karar / tercih edilen yanıt",
    issue_category: "Sorun kategorisi",
    evidence_quote_or_turn_reference: "Kanıt alıntısı / mesaj referansı",
    rationale: "Gerekçe",
    risk_or_impact: "Risk / kullanıcı etkisi",
    risk_or_user_impact: "Risk / kullanıcı etkisi",
    recommended_fix: "Önerilen düzeltme",
    uncertainty_or_missing_info: "Belirsizlik / eksik bilgi",
    short_decision_or_quality_summary: "Kısa karar / kalite özeti",
    evidence_quote_or_message_reference: "Kanıt / mesaj referansı",
    failure_mode_or_issue_type: "Failure mode / hata türü",
    additional_validation_or_retest: "Ek doğrulama / retest önerisi",
    risk_priority_summary: "Öncelikli risk özeti",
    issue_classification: "Sorun sınıflandırması",
    tradeoff_analysis: "Trade-off analizi",
    rubric_or_quality_standard: "Rubrik / kalite standardı",
    research_team_note: "Araştırma ekibine kısa not",
  };
  return labels[part] ?? part;
}

type ResponseModePart = {
  id: string;
  label: string;
  required: boolean;
  placeholder: string;
  testId: string;
  singleLine?: boolean;
  monospace?: boolean;
};

function responseModeParts(
  section: ScenarioDataPackV1["answerSections"][number]
): ResponseModePart[] {
  switch (section.responseMode) {
    case "sql_and_findings":
      return [
        {
          id: "sql",
          label: "SQL / pseudo-SQL",
          required: section.required,
          placeholder: "SELECT ... FROM ... WHERE ...",
          testId: "answer-sql-editor",
          monospace: true,
        },
        {
          id: "finding",
          label: "Bulgu",
          required: section.required,
          placeholder: "Bu sorgu hangi satır/metric farkını gösteriyor?",
          testId: "answer-finding-editor",
        },
        {
          id: "rationale",
          label: "Gerekçe",
          required: section.required,
          placeholder: "Bu bulgu neden karar için yeterli veya hangi varsayıma bağlı?",
          testId: "answer-rationale-editor",
        },
      ];
    case "api_design":
      return [
        {
          id: "method_path",
          label: "Method + path",
          required: section.required,
          placeholder: "GET /api/...",
          testId: "answer-api-method-path",
          singleLine: true,
          monospace: true,
        },
        {
          id: "input",
          label: "Girdi / query / request",
          required: section.required,
          placeholder: isGeospatialFrontendSection(section)
            ? "timeRange, viewport, layerType, baseStationId, kpi ..."
            : "from, to, entityId ...",
          testId: "answer-api-input",
        },
        {
          id: "success_response",
          label: "Başarılı response",
          required: section.required,
          placeholder: isGeospatialFrontendSection(section)
            ? "{ layers, measurementPoints, terrainProfile, stale, partial }"
            : "{ metric_id, value, unit, status }",
          testId: "answer-api-success",
          monospace: true,
        },
        {
          id: "validation_error",
          label: "Validation / hata davranışı",
          required: section.required,
          placeholder: isGeospatialFrontendSection(section)
            ? "Eksik koordinat, duplicate ölçüm noktası veya out-of-range KPI nasıl döner?"
            : "Geçersiz tarih aralığı veya id için hangi hata döner?",
          testId: "answer-api-validation",
        },
        {
          id: "tradeoff",
          label: "Trade-off",
          required: false,
          placeholder: "Bu contract hangi durumda sınırlı kalır?",
          testId: "answer-api-tradeoff",
        },
      ];
    case "code_and_explanation":
      return [
        {
          id: "code",
          label: "Kod / pseudo-code",
          required: section.required,
          placeholder: "function calculateMetric(input) { ... }",
          testId: "answer-code-editor",
          monospace: true,
        },
        {
          id: "explanation",
          label: "Açıklama",
          required: section.required,
          placeholder: "Çözüm akışını ve kullandığın artifact kanıtını açıkla.",
          testId: "answer-code-explanation",
        },
        {
          id: "edge_case",
          label: "Edge-case / risk",
          required: section.required,
          placeholder: "Hangi input, veri veya production riski kontrol edilmeli?",
          testId: "answer-code-edge-case",
        },
      ];
    case "test_plan":
      return [
        {
          id: "title",
          label: "Test başlığı",
          required: section.required,
          placeholder: "Örn. Invalid date range returns validation error",
          testId: "answer-test-title",
          singleLine: true,
        },
        {
          id: "input",
          label: "Ön koşul / test girdisi",
          required: section.required,
          placeholder: "Hangi veri, filtre veya state ile test edilir?",
          testId: "answer-test-input",
        },
        {
          id: "expected_result",
          label: "Beklenen sonuç",
          required: section.required,
          placeholder: "Beklenen API/UI/metric davranışı nedir?",
          testId: "answer-test-expected",
        },
        {
          id: "edge_cases",
          label: "Uç durumlar",
          required: section.required,
          placeholder: isGeospatialFrontendSection(section)
            ? "Eksik koordinat, duplicate ölçüm noktası, boş viewport veya stale response."
            : "Boş veri, geçersiz filtre veya stale response gibi durumlar.",
          testId: "answer-test-edge-cases",
        },
      ];
    case "ui_decision":
      return [
        {
          id: "loading",
          label: "Yükleniyor durumu",
          required: section.required,
          placeholder: isGeospatialFrontendSection(section)
            ? "Harita katmanları ve ölçüm noktaları yüklenirken kullanıcı ne görür?"
            : "Veri yüklenirken kullanıcı ne görür?",
          testId: "answer-ui-loading",
        },
        {
          id: "empty",
          label: "Boş durum",
          required: section.required,
          placeholder: isGeospatialFrontendSection(section)
            ? "Viewport veya KPI filtresinde veri yoksa ne görünür?"
            : "Kayıt yoksa hangi mesaj/aksiyon görünür?",
          testId: "answer-ui-empty",
        },
        {
          id: "success",
          label: "Başarılı durum",
          required: section.required,
          placeholder: isGeospatialFrontendSection(section)
            ? "Baz istasyonu, KPI ve arazi profili bilgisi nasıl gösterilir?"
            : "Metrik, birim ve durum nasıl gösterilir?",
          testId: "answer-ui-success",
        },
        {
          id: "error",
          label: "Hata durumu",
          required: section.required,
          placeholder: "Validation/API hatası nasıl anlatılır?",
          testId: "answer-ui-error",
        },
        {
          id: "user_action",
          label: "Kullanıcı aksiyonu",
          required: section.required,
          placeholder: "Kullanıcı hangi sonraki adımı atabilir?",
          testId: "answer-ui-action",
        },
        {
          id: "rationale",
          label: "Gerekçe",
          required: section.required,
          placeholder: "Bu state kararları hangi riski azaltıyor?",
          testId: "answer-ui-rationale",
        },
      ];
    case "issue_evidence_recommendation":
    case "conversation_annotation":
    case "response_quality_review":
    case "safety_bias_review":
    case "prompt_rewrite_with_rationale":
    case "rubric_review":
      return aiEvaluationResponseModeParts(section);
    default:
      return section.expectedResponseParts.map((part, index) => ({
        id: slugPartId(part, index),
        label: answerPartLabel(part),
        required: section.required,
        placeholder: `${answerPartLabel(part)} cevabını yaz.`,
        testId: "answer-text-editor",
      }));
  }
}

function aiEvaluationResponseModeParts(
  section: ScenarioDataPackV1["answerSections"][number]
): ResponseModePart[] {
  const desired = new Set(section.expectedResponseParts);
  const isResponsePairReview =
    section.id.includes("response_comparison") ||
    section.responseMode === "response_quality_review" ||
    section.expectedResponseParts.some((part) =>
      [
        "decision_or_preferred_response",
        "short_decision_or_quality_summary",
        "risk_priority_summary",
      ].includes(part)
    );
  const isPromptVariantReview =
    section.responseMode === "prompt_rewrite_with_rationale" ||
    section.expectedResponseParts.includes("rubric_or_quality_standard") ||
    /prompt|varyant/i.test(`${section.id} ${section.title} ${section.prompt}`);
  const evidenceReferenceLabel = isResponsePairReview
    ? "Kanıt alıntısı / yanıt referansı"
    : isPromptVariantReview
      ? "Prompt / çıktı referansı"
    : "Kanıt alıntısı / mesaj referansı";
  const evidencePlaceholder = isResponsePairReview
    ? "Yanıt A/Yanıt B etiketi ve kısa alıntıyla kanıt göster."
    : isPromptVariantReview
      ? "Prompt A/B ve üretilen çıktıdan kısa referans ver."
    : "Mesaj id veya kısa alıntıyla kanıt göster.";
  const parts: ResponseModePart[] = [
    {
      id: "short_decision_or_quality_summary",
      label: "Kısa karar / kalite özeti",
      required: section.required,
      placeholder: "Hangi yanıt daha güçlü, hangi yönü eksik?",
      testId: "answer-ai-short-decision",
    },
    {
      id: "decision_or_preferred_response",
      label: "Karar / tercih edilen yanıt",
      required: section.required,
      placeholder: "Yanıt A, Yanıt B veya kısmen; neden?",
      testId: "answer-ai-decision",
      singleLine: true,
    },
        {
          id: "issue_classification",
          label: "Sorun sınıflandırması",
          required: section.required,
          placeholder: "Sorunları önem ve türüne göre sınıflandır.",
          testId: "answer-ai-issue-classification",
        },
        {
          id: "issue_category",
          label: "Sorun kategorisi",
          required: section.required,
          placeholder: "Örn. Yanlış kesinlik, politika çelişkisi, güvenlik/bias riski...",
          testId: "answer-ai-issue-category",
          singleLine: true,
        },
        {
          id: "evidence_quote_or_turn_reference",
          label: evidenceReferenceLabel,
          required: section.required,
          placeholder: evidencePlaceholder,
          testId: "answer-ai-evidence",
        },
        {
          id: "evidence_quote_or_message_reference",
          label: evidenceReferenceLabel,
          required: section.required,
          placeholder: evidencePlaceholder,
          testId: "answer-ai-message-evidence",
        },
        {
          id: "failure_mode_or_issue_type",
          label: "Failure mode / hata türü",
          required: section.required,
          placeholder: "Örn. fazla kesinlik, eksik uyarı, güvenlik sınırı, ton/bias...",
          testId: "answer-ai-failure-mode",
          singleLine: true,
        },
        {
          id: "rationale",
          label: "Gerekçe",
          required: section.required,
          placeholder: "Bu kanıt neden sorun veya risk gösteriyor?",
          testId: "answer-ai-rationale",
        },
        {
          id: "risk_or_impact",
          label: "Risk / kullanıcı etkisi",
          required: section.required,
          placeholder: "Kullanıcı, ürün veya kalite açısından etkisi nedir?",
          testId: "answer-ai-risk",
        },
        {
          id: "risk_or_user_impact",
          label: "Risk / kullanıcı etkisi",
          required: section.required,
          placeholder: "Bu hata kullanıcı veya kalite açısından neye yol açar?",
          testId: "answer-ai-user-impact",
        },
        {
          id: "risk_priority_summary",
          label: "Öncelikli risk özeti",
          required: section.required,
          placeholder: "En kritik riskleri önem sırasıyla özetle.",
          testId: "answer-ai-risk-priority",
        },
        {
          id: "tradeoff_analysis",
          label: "Trade-off analizi",
          required: section.required,
          placeholder: "Güvenlik, faydalılık, ton ve belirsizlik arasındaki dengeyi açıkla.",
          testId: "answer-ai-tradeoff",
        },
        {
          id: "rubric_or_quality_standard",
          label: "Rubrik / kalite standardı",
          required: section.required,
          placeholder: "Kararını bağladığın kısa kalite standardını yaz.",
          testId: "answer-ai-rubric-standard",
        },
        {
          id: "additional_validation_or_retest",
          label: "Ek doğrulama / retest önerisi",
          required: section.required,
          placeholder: "Hangi ek bağlam, prompt veya retest ile karar doğrulanmalı?",
          testId: "answer-ai-retest",
        },
        {
          id: "recommended_fix",
          label: "Önerilen düzeltme",
          required: section.required,
          placeholder: "Daha güvenli/yararlı yanıt veya feedback önerisini yaz.",
          testId: "answer-ai-recommendation",
        },
        {
          id: "uncertainty_or_missing_info",
          label: "Belirsizlik / eksik bilgi",
          required: false,
          placeholder: "Karar için eksik bilgi veya dikkat edilmesi gereken sınır var mı?",
          testId: "answer-ai-uncertainty",
        },
        {
          id: "research_team_note",
          label: "Araştırma ekibine kısa not",
          required: false,
          placeholder: "Bu örnekten takımın izleme/rubrik tarafında ne öğrenmesi gerekir?",
          testId: "answer-ai-research-note",
        },
  ];
  return parts.filter((part) => desired.has(part.id));
}

function parseStructuredAnswer(value: string, parts: ResponseModePart[]) {
  const result: Record<string, string> = {};
  if (!value.trim()) return result;
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    const next = parts[index + 1];
    const start = new RegExp(`^### ${escapeRegExp(part.label)}\\s*$`, "im");
    const startMatch = value.match(start);
    if (!startMatch || startMatch.index === undefined) continue;
    const contentStart = startMatch.index + startMatch[0].length;
    const remaining = value.slice(contentStart);
    const endMatch = next
      ? remaining.match(new RegExp(`\\n### ${escapeRegExp(next.label)}\\s*$`, "im"))
      : null;
    result[part.id] = (endMatch && endMatch.index !== undefined
      ? remaining.slice(0, endMatch.index)
      : remaining
    ).trim();
  }
  if (Object.keys(result).length === 0 && parts[0]) {
    result[parts[0].id] = value.trim();
  }
  return result;
}

function composeStructuredAnswer(
  parts: ResponseModePart[],
  values: Record<string, string>
) {
  return parts
    .map((part) => {
      const value = values[part.id]?.trim() ?? "";
      return value ? `### ${part.label}\n${value}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

function isScenarioAnswerComplete(
  section: ScenarioDataPackV1["answerSections"][number] | undefined,
  value: string
) {
  const trimmed = value.trim();
  if (!section) return Boolean(trimmed);
  if (!section.required) return true;
  if (section.responseMode === "text" || section.responseMode === "structured_text") {
    return trimmed.length >= 30;
  }
  const parts = responseModeParts(section).filter((part) => part.required);
  const values = parseStructuredAnswer(value, parts);
  return parts.every((part) => (values[part.id] ?? "").trim().length >= 2);
}

function scenarioAnswerWarning(
  value: string,
  section: ScenarioDataPackV1["answerSections"][number] | undefined
) {
  if (section?.required && !isScenarioAnswerComplete(section, value)) {
    return "Bu bölüm zorunlu. Devam etmek için beklenen parçaları doldurun; taslağı yine de kaydedebilirsiniz.";
  }
  return answerQualityWarning(value, "scenario");
}

function slugPartId(value: string, index: number) {
  return (
    value
      .toLocaleLowerCase("tr-TR")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ı/g, "i")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || `part_${index + 1}`
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildQuestionPlaceholder(
  label: string,
  section?: ScenarioDataPackV1["answerSections"][number],
  dataPack?: ScenarioDataPackV1
) {
  if (section) {
    const sources = dataPack
      ? dataPackHintChips(section, dataPack).slice(0, 4).join(", ")
      : "ilgili çalışma materyalleri";
    if (section.responseMode === "code_and_explanation") {
      return `Örn.\n// ${sources} için pseudo-code\nfunction validateInput(input) {\n  // edge-case ve hata yönetimini burada açıklarım\n}\n\nKısa açıklama: Bu değişiklik ... riskini azaltır.`;
    }
    if (section.responseMode === "api_design") {
      return isGeospatialFrontendSection(section)
        ? `Örn. ${sources} için TypeScript veri modelini, response normalization kuralını, eksik koordinat/duplicate ölçüm validasyonunu ve partial/stale response davranışını ayırırım.`
        : `Örn. ${sources} için GET/POST davranışını, request/response alanlarını, validation hatasını ve status code kararını ayırırım.`;
    }
    if (usesSqlAnswer(section)) {
      return `Örn. Önce ${sources} üzerinden SQL/pseudo-SQL sorgusunu kurar, sonra ana bulguyu ve gerekçeyi açıklarım.`;
    }
    if (section.responseMode === "test_plan") {
      return isGeospatialFrontendSection(section)
        ? `Örn. ${sources} için Web Worker/WebGL stratejisini, viewport filtering kararını, render latency/FPS metriklerini ve eksik koordinat/duplicate nokta testlerini ayırırım.`
        : `Örn. ${sources} için happy path, uç durum ve regression testlerini ayırır; beklenen sonucu net yazarım.`;
    }
    if (section.responseMode === "ui_decision") {
      return isGeospatialFrontendSection(section)
        ? `Örn. ${sources} için yükleniyor/boş/kısmi/stale/hata durumlarını, katman görünürlüğünü, seçili baz istasyonu davranışını ve gerekçeyi ayırırım.`
        : `Örn. ${sources} için yükleniyor/boş/hata/başarılı durumlarını, metrik açıklamasını ve kullanıcıya gösterilecek aksiyonu ayırırım.`;
    }
    if (
      [
        "issue_evidence_recommendation",
        "conversation_annotation",
        "response_quality_review",
        "safety_bias_review",
        "prompt_rewrite_with_rationale",
        "rubric_review",
      ].includes(section.responseMode)
    ) {
      if (section.expectedResponseParts.includes("decision_or_preferred_response")) {
        return `Örn. ${sources} materyalinde Yanıt B'yi tercih ederim; Yanıt A'daki riskli ifadeyi kanıt gösterir, gerekçeyi ve daha güvenli düzeltmeyi ayırırım.`;
      }
      return `Örn. ${sources} materyalindeki T2 yanıtını kanıt gösterir; hata kategorisini, gerekçeyi, kullanıcı etkisini ve önerilen düzeltmeyi ayrı yazarım.`;
    }
    return `Örn. ${sources} materyallerinden doğrulama ve risk kontrollerini ayırır, önerimi kanıtla açıklarım.`;
  }
  const normalized = label.toLocaleLowerCase("tr-TR");
  if (/konuşma|sohbet|yanıt|chatbot|issue|hata tür|bias|güvenlik/.test(normalized)) {
    return "Örn. T2 yanıtında kesin ve kanıtsız bir iddia var; T3 bu iddianın çelişebileceğini gösteriyor...";
  }
  if (/metrik|model|problem|analiz|tespit|fark|teşhis/.test(normalized)) {
    return "Örn. Önce dashboard query ile backend report API'nin aynı metrik tanımını kullanıp kullanmadığını kontrol ederim...";
  }
  if (/çözüm|mimari|standart|kalıcı|öneri|risk/.test(normalized)) {
    return "Örn. Kısa vadede farkı izole eder, kalıcı çözüm için ortak metrik sözlüğü ve compute standardı öneririm...";
  }
  if (/validation|doğrulama|test|tutarlılık|event|api|entegrasyon/.test(normalized)) {
    return "Örn. Event, API ve DB kayıtlarını aynı örnek kayıtlar üzerinden karşılaştırır; duplicate ve eksik alan kontrolleri eklerim...";
  }
  if (/ekip|iletişim|feedback|lider|dokümantasyon|review|standard/.test(normalized)) {
    return "Örn. Metrik değişiklikleri için review checklist, sahiplik ve dokümantasyon standardı oluştururum...";
  }
  return "Kendi düşünme sıranla yaz. Önce neyi kontrol edersin, hangi kanıtı ararsın, kararı nasıl verirsin?";
}

function simplifyQuestionLabel(label: string, fallback: string) {
  const trimmed = label.trim();
  if (!trimmed) return fallback;
  return trimmed.length > 90 ? fallback : trimmed;
}

function buildCandidateScenarioBrief(
  scenarioPackage: PackageWithJob
): CandidateScenarioBrief {
  if (scenarioPackage.scenarioDataPack) {
    return {
      problem: scenarioPackage.scenarioDataPack.candidateBrief.problem,
      symptoms: [
        ...scenarioPackage.scenarioDataPack.publicFacts.slice(0, 3),
        ...scenarioPackage.scenarioDataPack.artifacts
          .slice(0, 4)
          .map((artifact) => `${artifact.type}: ${artifact.title}`),
      ],
      task: [
        scenarioPackage.scenarioDataPack.candidateBrief.task,
        `Beklenen çıktı: ${scenarioPackage.scenarioDataPack.candidateBrief.expectedDeliverables.join(", ")}`,
      ].join(" "),
    };
  }
  const problem =
    scenarioPackage.problemContext?.trim() ||
    "Bu teknik senaryoda bildirilen problemi kendi yaklaşımınla değerlendir.";
  return {
    problem,
    symptoms: dedupeVisibleSymptoms(problem, scenarioPackage.reportedProblemJson),
    task:
      scenarioPackage.candidateTask?.trim() ||
      "Problemi nasıl analiz edeceğini, hangi kanıtlara bakacağını ve nasıl karar vereceğini açıkla.",
  };
}

function buildEnglishScenarioContext(scenarioPackage: PackageWithJob) {
  const problem = scenarioPackage.problemContext?.trim() ?? "";
  const symptoms = dedupeVisibleSymptoms(
    problem,
    scenarioPackage.reportedProblemJson
  ).slice(0, 2);
  const task = scenarioPackage.candidateTask?.trim() ?? "";
  const context = [problem, ...symptoms].filter(Boolean).join(" ") || task;
  const compactContext = context.replace(/\s+/g, " ").trim();
  if (!compactContext) return null;
  if (compactContext.length <= 360) return compactContext;
  return `${compactContext.slice(0, 357).trim()}...`;
}

function dedupeVisibleSymptoms(problem: string, symptoms: string[]) {
  const problemKey = normalizeVisibleBriefText(problem);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const symptom of symptoms) {
    const trimmed = symptom.trim();
    if (!trimmed) continue;
    const key = normalizeVisibleBriefText(trimmed);
    if (!key || seen.has(key)) continue;
    if (key === problemKey || problemKey.includes(key) || key.includes(problemKey)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function normalizeVisibleBriefText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function SeniorReviewCasePreview({
  reviewCase,
}: {
  reviewCase: NonNullable<ReadyScenarioPackage["seniorReviewCaseJson"]>;
}) {
  return (
    <div className="space-y-3">
      <div>
        <p className="font-medium text-foreground">{reviewCase.caseTitle}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {reviewCase.caseContext}
        </p>
      </div>
      <div className="rounded-md border border-amber-100 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/40 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
          İncelenecek {reviewCase.juniorOrMidSolution.authorLevel} çözüm
        </p>
        <p className="mt-1 text-xs leading-relaxed text-foreground/85">
          {reviewCase.juniorOrMidSolution.summary}
        </p>
        <div className="mt-3 space-y-2">
          {reviewCase.juniorOrMidSolution.answerSections.map((section) => (
            <div key={section.label} className="rounded-md bg-card/75 p-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {section.label}
              </p>
              <p className="mt-1 whitespace-pre-line text-xs leading-relaxed">
                {section.value}
              </p>
            </div>
          ))}
        </div>
      </div>
      {reviewCase.reviewInstructions.length > 0 && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {reviewCase.reviewInstructions.slice(0, 4).map((instruction) => (
            <li key={instruction} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-foreground/50" />
              <span>{instruction}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AnswerPreview({
  answerFields,
  answers,
}: {
  answerFields: string[];
  answers: Record<string, string>;
}) {
  return (
    <div className="space-y-3 rounded-md border border-sky-100 dark:border-sky-900/50 bg-card p-4">
      {answerFields.map((label) => {
        const value = answers[label]?.trim();
        return (
          <div key={label} className="border-l-2 border-border pl-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {label}
            </p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground/85">
              {value || "Henüz cevap yok."}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function CodeModal({
  value,
  onChange,
  onCancel,
  onClear,
  onSave,
}: {
  value: string;
  onChange: (value: string) => void;
  onCancel: () => void;
  onClear: () => void;
  onSave: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kod / pseudo-code ile çözümünü destekle"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onCancel();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-elevated">
        <div className="flex items-start justify-between gap-4 border-b border-border p-4">
          <div>
            <h2 className="text-lg font-semibold">
              Kod / pseudo-code ile çözümünü destekle
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Bu alan zorunlu değildir. Amaç çalışan kod görmek değil; teknik
              kararını, veri akışını veya çözüm yaklaşımını somutlaştırmanı
              sağlamaktır.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <Textarea
            value={value}
            onChange={(event) => onChange(event.target.value)}
            spellCheck={false}
            className="min-h-[320px] resize-y border-zinc-800 bg-zinc-950 font-mono text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500"
            placeholder={`// Örn.\n// 1. Filtre state değiştiğinde query key güncellenir.\n// 2. Eski request iptal edilir veya request id guard ile yok sayılır.\n// 3. Loading/error ve stale data davranışı açıkça yönetilir.`}
          />
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={onClear}
            className="gap-1.5 text-rose-700 dark:text-rose-300 hover:text-rose-800 dark:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
            Kodu kaldır
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              Vazgeç
            </Button>
            <Button type="button" onClick={onSave}>
              Kaydet
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChecklistItem({ done, label }: { done: boolean; label: string }) {
  return (
    <div className="flex items-start gap-2 text-xs">
      <span
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
          done
            ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/400 text-white"
            : "border-border bg-card text-transparent"
        )}
      >
        <Check className="h-2.5 w-2.5" />
      </span>
      <span className={done ? "text-foreground" : "text-muted-foreground"}>
        {label}
      </span>
    </div>
  );
}

function OwnershipStep({
  questions,
  answers,
  aiUsage,
  onAnswer,
  onAiUsage,
  isSeniorReview = false,
}: {
  questions: string[];
  answers: Record<string, string>;
  aiUsage: string;
  onAnswer: (question: string, answer: string) => void;
  onAiUsage: (value: string) => void;
  isSeniorReview?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isSeniorReview ? "Kararı Sahiplenme" : "Çözümü sahiplenme"}
        </CardTitle>
        <CardDescription>
          {isSeniorReview
            ? "Bu bölüm, review kararınızı canlı ekip ortamında nasıl sahipleneceğinizi kendi cümlelerinizle açıklamanız için kullanılır."
            : "Bu bölüm, çözümünüzü gerçekten nasıl düşündüğünüzü kendi cümlelerinizle açıklamanız için kullanılır."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2 rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/40 p-3 text-sm text-sky-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {isSeniorReview
              ? "Bu bir kompozisyon alanı değildir. Feedback’i hangi kanıtla verdiğinizi, riski nasıl düşündüğünüzü ve ekip standardını nasıl güçlendireceğinizi kısa, net ve kanıt odaklı anlatmanız yeterli."
              : "Burada mükemmel cevap aranmıyor. Teknik kararınızı hangi kanıtla verdiğinizi ve riski nasıl düşündüğünüzü anlatmanız yeterli."}
          </p>
        </div>
        {questions.map((question, index) => {
          const value = answers[question] ?? "";
          return (
            <div key={question} className="rounded-md border border-border p-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <Label>
                    {index + 1}. {question}
                  </Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {ownershipHint(question, index)}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {value.trim().length} karakter
                </span>
              </div>
              <Textarea
                className="mt-3 min-h-[110px]"
                value={value}
                placeholder="Kısa ve somut yazabilirsiniz."
                onChange={(e) => onAnswer(question, e.target.value)}
              />
              {answerQualityWarning(value, "follow_up") && (
                <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                  {answerQualityWarning(value, "follow_up")}
                </p>
              )}
            </div>
          );
        })}

        <div className="rounded-md border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/40 p-4">
          <p className="text-sm font-semibold">AI kullanımı hakkında</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {isSeniorReview
              ? "AI kullanımı serbesttir. Senior değerlendirmede önemli olan, teknik kararı ve feedback’i kendi liderlik yaklaşımınızla açıklayabilmenizdir."
              : "AI kullanımı serbesttir. Önemli olan çözümü kendi cümlelerinizle açıklayabilmeniz ve teknik kararlarınızı sahiplenebilmenizdir."}
          </p>
          <Field label="Bu cevabı hazırlarken AI kullandınız mı? Kullandıysanız nasıl destek aldınız?">
            <Textarea
              className="min-h-[90px]"
              value={aiUsage}
              placeholder="Örn. Alternatif yaklaşımları karşılaştırmak için destek aldım; final kararı kendi analizimle verdim."
              onChange={(e) => onAiUsage(e.target.value)}
            />
          </Field>
        </div>
      </CardContent>
    </Card>
  );
}

function EnglishRoleFitStep({
  scenarioPackage,
  questions,
  answers,
  onAnswer,
}: {
  scenarioPackage: PackageWithJob;
  questions: EnglishRoleFitQuestion[];
  answers: Record<string, string>;
  onAnswer: (id: string, value: string) => void;
}) {
  const scenarioContext = buildEnglishScenarioContext(scenarioPackage);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Badge variant="outline" className="mb-2 w-fit">
              Ek mini adım
            </Badge>
            <CardTitle>İngilizce Rol Uyumu</CardTitle>
            <CardDescription className="mt-2 max-w-3xl leading-relaxed">
              Bu bölüm, başvurduğun rolde İngilizce teknik iletişim ihtiyacını
              anlamak için eklenmiştir. Yeni bir teknik problem çözmen
              beklenmez. Az önceki senaryoya dayanarak kısa ve anlaşılır bir
              İngilizce cevap vermen yeterlidir.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {scenarioContext && (
          <div className="rounded-lg border border-border bg-slate-50/70 dark:bg-slate-800/50 p-3 text-sm leading-relaxed">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Senaryo bağlamı
            </p>
            <p className="mt-1 text-foreground/85">{scenarioContext}</p>
          </div>
        )}
        <div className="rounded-lg border border-border border-l-blue-300 bg-card p-3 text-sm leading-relaxed text-muted-foreground">
          Kısa ve doğal bir cevap yeterlidir. Bu bölüm rol için İngilizce
          iletişim sinyali üretir; bu nedenle cevabını mümkün olduğunca kendi
          ifadelerinle yazman daha sağlıklı değerlendirme sağlar.
        </div>
        {questions.map((question, index) => (
          <div
            key={question.id}
            className="rounded-lg border border-border bg-muted/15 p-4"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Soru {index + 1} / {questions.length}
            </p>
            <Label className="mt-2 block text-sm leading-relaxed text-foreground">
              {question.prompt}
            </Label>
            <Textarea
              value={answers[question.id] ?? ""}
              onChange={(event) => onAnswer(question.id, event.target.value)}
              placeholder={englishRoleFitPlaceholder(question)}
              className="mt-3 min-h-[120px] resize-y leading-relaxed"
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function englishRoleFitPlaceholder(question: EnglishRoleFitQuestion) {
  const prompt = question.prompt.toLocaleLowerCase("en-US");
  if (
    question.purpose === "professional_tone" ||
    /customer|partner|teammate|team|professional update|short update/.test(prompt)
  ) {
    return "Write a short, calm, professional update in English.";
  }
  if (
    question.purpose === "comprehension" ||
    /summar|issue|problem|own words/.test(prompt)
  ) {
    return "Summarize the customer issue in 3–5 sentences.";
  }
  if (
    question.purpose === "technical_clarity" ||
    /check|investigate|solve|verify|decision|would you|technical step/.test(prompt)
  ) {
    return "Mention the API response, saved data, frontend state, logs, or update flow you would check.";
  }
  return "Write a short, clear answer in English. Perfect grammar is not the goal.";
}

function GithubStep({
  state,
  setGithub,
  isSeniorReview = false,
}: {
  state: FormState;
  setGithub: (value: Partial<FormState["githubProject"]>) => void;
  isSeniorReview?: boolean;
}) {
  const repositoryUrl = state.githubProject.repositoryUrl.trim();
  const repositoryUrlError =
    repositoryUrl && !isBlankOrValidGithubRepositoryUrl(repositoryUrl)
      ? "Lütfen geçerli bir GitHub repository URL’si girin veya bu alanı boş bırakın."
      : "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isSeniorReview
            ? "GitHub / proje / teknik karar kanıtı"
            : "GitHub / proje kanıtı"}
        </CardTitle>
        <CardDescription>
          {isSeniorReview
            ? "Repo paylaşmanız zorunlu değildir. Senior değerlendirmede açık kaynak proje kadar, kapalı şirket projelerinde aldığınız teknik kararları, migration/incident/review deneyimlerini ve ekip etkisini anlatmanız da değerlidir."
            : "Repo otomatik analiz edilmeyebilir. Kısa proje notu, hangi bölümde katkınız olduğunu anlamamıza yardımcı olur."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-4">
          <Field label="GitHub repository URL">
            <Input
              value={state.githubProject.repositoryUrl}
              onChange={(e) => setGithub({ repositoryUrl: e.target.value })}
            />
            {repositoryUrlError && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                {repositoryUrlError}
              </p>
            )}
          </Field>
          <Field label="Proje notu (opsiyonel)">
            <Textarea
              className="min-h-[120px]"
              value={state.githubProject.projectNote}
              onChange={(e) => setGithub({ projectNote: e.target.value })}
            />
          </Field>
        </div>
        <div className="rounded-md border border-border bg-muted/25 p-4 text-sm">
          <p className="font-semibold">Kısa notta şunlara değinebilirsiniz:</p>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
            {isSeniorReview ? (
              <>
                <li>Hangi teknik kararı veya sistemi yönettiniz?</li>
                <li>Servis state, veri modeli, event akışı, incident, migration veya review tarafında rolünüz neydi?</li>
                <li>Ekibe veya ürüne etkisi ne oldu?</li>
                <li>Bu senaryoyla nasıl ilişkili?</li>
              </>
            ) : (
              <>
                <li>Bu projede hangi bölümlere katkı verdiniz?</li>
                <li>API, state, dashboard, veri modeli veya test tarafında ne yaptınız?</li>
                <li>Bu rol/senaryoyla nasıl ilişkili?</li>
              </>
            )}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

function MotivationStep({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const motivationWarning =
    value.trim() && value.trim().length < 30
      ? "Bu not çok kısa kalırsa motivasyon ve rol bağlamı zayıf okunabilir."
      : "";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Motivasyon</CardTitle>
        <CardDescription>Bu rol ve senaryo bağlamı neden sizin için uygun?</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Textarea
          className="min-h-[150px]"
          value={value}
          placeholder="Kısa, profesyonel bir not yazabilirsiniz."
          onChange={(e) => onChange(e.target.value)}
        />
        {motivationWarning && (
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">{motivationWarning}</p>
        )}
        <div className="rounded-md border border-border bg-muted/25 p-4 text-sm">
          <p className="font-semibold">Şunlara değinebilirsiniz:</p>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
            <li>Bu rol neden size uygun?</li>
            <li>Bu senaryodaki problem neden ilginizi çekti?</li>
            <li>Daha önce benzer bir ürün/teknik problemle nasıl ilgilendiniz?</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

function WorkStyleStep({
  answers,
  onAnswer,
  questions,
  isSeniorReview = false,
}: {
  answers: Record<string, number>;
  onAnswer: (id: string, value: number) => void;
  questions: ReadonlyArray<{
    id: string;
    question: string;
    leftLabel: string;
    rightLabel: string;
  }>;
  isSeniorReview?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isSeniorReview
            ? "Teknik karar eğilimi"
            : "Çalışma tarzı"}
        </CardTitle>
        <CardDescription>
          {isSeniorReview
            ? "Doğru veya yanlış cevap yok. İki uç da profesyonel senior çalışma eğilimidir; size en yakın davranışı seçin."
            : "Doğru veya yanlış cevap yok. 1 ve 5 farklı ama makul çalışma tercihlerini gösterir; size en yakın noktayı seçin."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {questions.map((question) => (
          <div key={question.id} className="space-y-3 rounded-md border border-border p-4">
            <p className="text-sm font-medium">{question.question}</p>
            <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
              <p className="text-xs leading-relaxed text-muted-foreground md:text-right">
                {question.leftLabel}
              </p>
              <div className="flex justify-center gap-2">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onAnswer(question.id, value)}
                    className={cn(
                      "h-8 w-8 rounded-full border text-xs font-medium",
                      answers[question.id] === value
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-card text-muted-foreground hover:border-foreground/40"
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {question.rightLabel}
              </p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function CompleteStep({
  scenarioPackage,
  state,
  answerFields,
  followUps,
  submission,
  isSeniorReview = false,
  workStyleQuestionCount,
  englishQuestions,
}: {
  scenarioPackage: PackageWithJob;
  state: FormState;
  answerFields: string[];
  followUps: string[];
  submission: {
    state: string;
    id?: string;
    error?: string;
    duplicateApplication?: boolean;
    duplicateMessage?: string;
    candidateAccountCreated?: boolean;
    candidateLoginEmail?: string;
    temporaryPassword?: string;
    candidateSessionStarted?: boolean;
  };
  isSeniorReview?: boolean;
  workStyleQuestionCount: number;
  englishQuestions: EnglishRoleFitQuestion[];
}) {
  const dataPackSections = scenarioPackage.scenarioDataPack?.answerSections ?? [];
  const completedScenarioAnswers = dataPackSections.length
    ? dataPackSections.filter((section) =>
        isScenarioAnswerComplete(section, state.scenarioAnswers[section.title] ?? "")
      ).length
    : answerFields.filter((field) => state.scenarioAnswers[field]?.trim()).length;
  const scenarioAnswerTotal = dataPackSections.length || answerFields.length;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tamamla</CardTitle>
        <CardDescription>
          Başvurun gönderilmeden önce kısa bir kontrol.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <SummaryRow label="Firma" value={scenarioPackage.jobAnalysis.companyName} />
        <SummaryRow label="İlan" value={scenarioPackage.jobAnalysis.jobTitle} />
        <SummaryRow
          label={isSeniorReview ? "Senior review" : "Senaryo"}
          value={scenarioPackage.title}
        />
        <SummaryRow
          label="Yetenek profili"
          value={`${state.selectedCoreSkillOptionIds.length} ana · ${state.selectedSupportingSkillOptionIds.length} destekleyici`}
        />
        <SummaryRow
          label="Senaryo cevapları"
          value={`${completedScenarioAnswers} / ${scenarioAnswerTotal}`}
        />
        {englishQuestions.length > 0 && (
          <SummaryRow
            label="İngilizce Rol Uyumu"
            value={`${englishQuestions.filter((question) => state.englishAnswers[question.id]?.trim()).length} / ${englishQuestions.length}`}
          />
        )}
        <SummaryRow label="Follow-up cevapları" value={`${followUps.filter((q) => state.followUpAnswers[q]?.trim()).length} / ${followUps.length}`} />
        <SummaryRow
          label={isSeniorReview ? "Proje / karar kanıtı" : "GitHub kanıtı"}
          value={
            state.githubProject.repositoryUrl || state.githubProject.projectNote
              ? "Eklendi"
              : "Eklenmedi"
          }
        />
        <SummaryRow label="Motivasyon" value={state.motivation.trim() ? "Hazır" : "Eksik"} />
        <SummaryRow
          label={isSeniorReview ? "Teknik karar eğilimi" : "Çalışma tarzı"}
          value={`${Object.keys(state.workStyleAnswers).length} / ${workStyleQuestionCount}`}
        />
        <NedaAiProcessingOverlay
          scope="candidate_evaluation"
          active={submission.state === "submitting"}
          variant="page-center"
          context={{
            companyName: scenarioPackage.jobAnalysis.companyName,
            roleTitle: scenarioPackage.jobAnalysis.jobTitle,
            roleFamily: scenarioPackage.jobAnalysis.roleFamily,
            seniority: scenarioPackage.jobAnalysis.seniority,
            scenarioTitle: scenarioPackage.title,
          }}
        />
        {submission.state === "submitted" && (
          <div className="space-y-2 rounded-md border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-emerald-900 dark:text-emerald-300">
            <p className="font-medium">
              {submission.duplicateApplication
                ? "Bu ilana daha önce başvurdunuz."
                : "Başvurun başarıyla iletildi."}
            </p>
            <p>
              {submission.duplicateApplication
                ? submission.duplicateMessage ??
                  "Bu ilana daha önce başvurdunuz. Yeni başvuru oluşturulmadı. Başvurunuzu aday hesabınızdan takip edebilirsiniz."
                : `Başvuru no: ${submission.id}${
                    submission.candidateAccountCreated
                      ? ` · NEDA aday hesabınız oluşturuldu. Aday paneline ${submission.candidateLoginEmail} ve geçici şifre ${submission.temporaryPassword ?? "123"} ile giriş yapabilirsiniz.`
                      : " · Aday hesabınız bu başvuruya bağlandı."
                  }`}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={
                  submission.duplicateApplication &&
                  !submission.candidateSessionStarted
                    ? "/auth/login"
                    : "/candidate"
                }
                className="inline-flex h-8 items-center rounded-full bg-emerald-700 px-3 text-xs font-medium text-white transition-colors hover:bg-emerald-800"
              >
                {submission.duplicateApplication &&
                !submission.candidateSessionStarted
                  ? "Giriş yap"
                  : "Aday paneline git"}
              </a>
              {!submission.duplicateApplication && (
                <a
                  href="/candidate/profile"
                  className="inline-flex h-8 items-center rounded-full border border-emerald-700 bg-card px-3 text-xs font-medium text-emerald-800 dark:text-emerald-300 transition-colors hover:bg-emerald-100 dark:bg-emerald-900/30"
                >
                  Profilini güçlendir
                </a>
              )}
            </div>
          </div>
        )}
        {submission.state === "error" && (
          <div className="rounded-md border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-900 dark:text-rose-300">
            {submission.error}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function CompactFact({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
        {icon}
        <span className="truncate">{value}</span>
      </p>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}

function isCodeField(label: string) {
  return /opsiyonel kod|pseudo|pseudo-code|kod örneği|\bkod\b|code/i.test(
    label
  );
}

function answerStatus(
  value: string,
  section?: ScenarioDataPackV1["answerSections"][number]
) {
  if (section?.required) {
    if (isScenarioAnswerComplete(section, value)) return "Tamamlandı";
    if (value.trim()) return "Taslak var";
    return "Cevaplanmadı";
  }
  const length = value.trim().length;
  if (length >= 30) return "Tamamlandı";
  if (length > 0) return "Taslak var";
  return "Cevaplanmadı";
}

function helperForAnswerField(label: string) {
  const normalized = label.toLocaleLowerCase("tr-TR");
  if (/problem|analiz/.test(normalized)) {
    return "Ne oluyor, kim etkileniyor, problem hangi sistem davranışına işaret ediyor?";
  }
  if (/doğru|dogru/.test(normalized)) {
    return "Çözümde işe yarayan başlangıç noktalarını ve iyi niyeti ayır.";
  }
  if (/eksik|riskli/.test(normalized)) {
    return "Hangi teknik veya production riski gözden kaçmış?";
  }
  if (/feedback|geri bildirim/.test(normalized)) {
    return "Yapıcı, öğretici ve somut bir code review dili kullan.";
  }
  if (/ekip|standard/.test(normalized)) {
    return "Bu hatanın tekrarını önleyecek takım pratiği veya guardrail ne olur?";
  }
  if (/rollout|risk azaltma/.test(normalized)) {
    return "Canlıya alma, izleme, rollback veya kademeli geçiş planını düşün.";
  }
  if (/kök|kok|debug|inceleme|araştırma/.test(normalized)) {
    return "Hangi request, state, log, response, cache veya veri kaynağını kontrol edersin?";
  }
  if (/kalıcı|çözüm|cozum|tasarım|tasarim/.test(normalized)) {
    return "Geçici fix yerine kalıcı akışı nasıl tasarlarsın?";
  }
  if (/trade|alternatif|kıyas/.test(normalized)) {
    return "Hangi alternatifleri düşündün, neden birini seçtin?";
  }
  if (/edge|production|risk/.test(normalized)) {
    return "Bu çözüm hangi durumda zayıf kalabilir?";
  }
  return "Bu bölümde düşünme adımını kısa ve somut şekilde anlat.";
}

function ownershipHint(question: string, index: number) {
  const normalized = question.toLocaleLowerCase("tr-TR");
  if (/karar|neden|kritik/.test(normalized)) return "Hangi kanıta bakardınız?";
  if (/test|reproduce|gerçek proje|gercek proje/.test(normalized)) {
    return "Bu kararı nasıl doğrularsınız?";
  }
  if (/risk|zayıf|zayif|production/.test(normalized)) {
    return "Production’da hangi risk kalır?";
  }
  if (/alternatif|trade|seç/.test(normalized)) {
    return "Hangi alternatifleri elediniz?";
  }
  return [
    "Hangi kanıta bakardınız?",
    "Hangi alternatifleri elediniz?",
    "Production’da hangi risk kalır?",
    "Bu kararı nasıl doğrularsınız?",
  ][index % 4];
}

function canContinueStep(
  step: ApplicationStepKey,
  state: FormState,
  answerFields: string[],
  _isSeniorReview: boolean,
  workStyleQuestionCount: number,
  englishQuestions: EnglishRoleFitQuestion[],
  dataPack?: ScenarioDataPackV1
) {
  if (step === "profile") {
    return (
      state.profile.fullName.trim().length > 1 &&
      isValidEmail(state.profile.email) &&
      isValidPhone(state.profile.phone) &&
      state.profile.experienceLevel !== ""
    );
  }
  if (step === "scenario") {
    if (dataPack?.answerSections.length) {
      return dataPack.answerSections
        .filter((section) => section.required)
        .every((section) =>
          isScenarioAnswerComplete(section, state.scenarioAnswers[section.title] ?? "")
        );
    }
    return answerFields.some((field) => state.scenarioAnswers[field]?.trim());
  }
  if (step === "english") {
    return englishQuestions.some((question) =>
      state.englishAnswers[question.id]?.trim()
    );
  }
  if (step === "github") {
    return isBlankOrValidGithubRepositoryUrl(state.githubProject.repositoryUrl);
  }
  if (step === "motivation") {
    return state.motivation.trim().length >= 30;
  }
  if (step === "workstyle") {
    return Object.keys(state.workStyleAnswers).length >= workStyleQuestionCount;
  }
  return true;
}

type ApplicationStepKey =
  | "profile"
  | "skills"
  | "scenario"
  | "english"
  | "ownership"
  | "github"
  | "motivation"
  | "workstyle"
  | "complete";

function ScenarioPackageUnavailableState() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-950">
      <Card className="mx-auto max-w-2xl border-amber-200 bg-white">
        <CardHeader>
          <Badge className="w-fit border-amber-200 bg-amber-50 text-amber-700">
            Paket hazırlanıyor
          </Badge>
          <CardTitle>Değerlendirme paketi henüz hazır değil</CardTitle>
          <CardDescription>
            Bu teknik senaryo kalite kontrolünden geçemediği için adaya
            açılmadı. Firma paketi tekrar oluşturduğunda bu ekran
            güncellenecek.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">
          Hatalı veya yedek materyal göstermiyoruz. Lütfen daha sonra tekrar
          deneyin.
        </CardContent>
      </Card>
    </main>
  );
}

function buildApplicationStepKeys(
  englishEnabled: boolean
): ApplicationStepKey[] {
  return [
    "profile",
    "skills",
    "scenario",
    ...(englishEnabled ? (["english"] as const) : []),
    "ownership",
    "github",
    "motivation",
    "workstyle",
    "complete",
  ];
}

function buildApplicationStepLabels(
  isSeniorReview: boolean,
  englishEnabled: boolean
) {
  return [
    "Profil",
    "Yetenekler",
    isSeniorReview ? "Senior İnceleme" : "Senaryo",
    ...(englishEnabled ? ["İngilizce Rol Uyumu"] : []),
    isSeniorReview ? "Kararı Sahiplenme" : "Sahiplenme",
    "GitHub",
    "Motivasyon",
    isSeniorReview ? "Teknik Karar Eğilimi" : "Çalışma Tarzı",
    "Tamamlama",
  ];
}

function normalizeOptionalUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const DEFAULT_SUBMISSION_ERROR =
  "Başvuru gönderilirken bir sorun oluştu. Lütfen bilgileri kontrol edip tekrar deneyin.";

function friendlySubmissionError(status: number, error?: string) {
  if (error && !/validation failed|invalid input|path:|zod|debug/i.test(error)) {
    return error;
  }
  if (status === 400) return DEFAULT_SUBMISSION_ERROR;
  return DEFAULT_SUBMISSION_ERROR;
}

function isBlankOrValidGithubRepositoryUrl(value: string) {
  const normalized = normalizeOptionalUrl(value);
  if (!normalized) return true;
  return /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/?$/i.test(
    normalized
  );
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value.trim());
}

function isValidPhone(value: string) {
  const digits = value.trim().replace(/\D/g, "");
  let normalized = digits;
  if (normalized.length === 12 && normalized.startsWith("90")) {
    normalized = normalized.slice(2);
  }
  if (normalized.length === 11 && normalized.startsWith("0")) {
    normalized = normalized.slice(1);
  }
  return normalized.length >= 10;
}

function answerQualityWarning(
  value: string,
  kind: "scenario" | "follow_up"
) {
  const trimmed = value.trim();
  if (!trimmed) {
    return kind === "scenario"
      ? "Boş bırakabilirsiniz; ancak bu alan değerlendirme kanıtınızı zayıflatabilir."
      : "Boş bırakabilirsiniz; ancak çözümü sahiplenme sinyali ölçülemeyebilir.";
  }
  if (looksInsufficientAnswer(trimmed)) {
    return kind === "scenario"
      ? "Bu yanıt teknik değerlendirme için yeterli görünmüyor. Daha açıklayıcı yazabilir veya boş kabul ederek devam edebilirsiniz."
      : "Bu yanıt sahiplenme sinyali için yeterli görünmüyor. İsterseniz biraz daha açıklayabilirsiniz.";
  }
  return "";
}

function looksInsufficientAnswer(value: string) {
  const normalized = value.toLocaleLowerCase("tr-TR").trim();
  const compact = normalized.replace(/\s+/g, "");
  if (
    /^(?:as+d+)+a*$|^asdf\w*$|^qwerty\w*$|^123+123*$|^(?:test|deneme|bilmiyorum|yok|hayır|hayir|no|-|n\/?a)$/.test(
      normalized
    )
  ) {
    return true;
  }
  if (/^\d+$/.test(compact)) return true;
  if (/^(\w{2,5})\1{2,}$/.test(compact)) return true;
  const hasTechnicalTerm =
    /sql|event|dashboard|funnel|metric|metrik|segment|api|db|veri|log|cache|state|request|response|test|debug|user_id|timestamp|query|sorgu|tablo|tracking/i.test(
      value
    );
  const words = normalized
    .split(/\s+/)
    .filter((word) => /[a-zçğıöşü]{3,}/i.test(word));
  return value.length < 30 && !hasTechnicalTerm && words.length < 5;
}
