"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import {
  artifactIdentity,
  BRIEF_IDENTITY,
  RAISED_SURFACE,
  SUNKEN_SURFACE,
  stepTone,
  tone,
  type ToneKey,
} from "@/components/site/visual-language";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  ClipboardList,
  Clock3,
  FileText,
  Flame,
  Github,
  Languages,
  Lightbulb,
  ListChecks,
  Paperclip,
  PencilLine,
  Puzzle,
  ShieldCheck,
  UserRound,
  Users,
  Code2,
  Download,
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
import type { CandidateApplyInitialProfile } from "@/lib/candidate-apply-session";
import { resolveEffectiveAssessmentDuration } from "@/lib/assessment-duration";
import {
  candidateArtifactMaterialLabel,
} from "@/lib/candidate-artifact-download";
import {
  buildCandidateArtifactPresentationModel,
  candidateVisibleArtifacts,
  isCandidateVisibleMaterial,
  passiveSyntheticDataNotice,
  type CandidateArtifactApiPreview,
  type CandidateArtifactTablePreview,
} from "@/lib/candidate-artifact-presentation-model";
import {
  evaluateScenarioSubmissionReadiness,
  isScenarioAnswerSingleTextMode,
  resolveEffectiveRequiredSections,
  scenarioAnswerPartId,
  validateScenarioAnswerSection,
  type ScenarioAnswerSubmission,
  type ScenarioSubmissionReadiness,
} from "@/lib/scenario-answer-contract";
import type {
  CandidateScenarioPackageDto,
  CandidateScenarioWorkPackDto,
} from "@/lib/candidate-scenario-package.types";
import {
  type EnglishRoleFitAnswer,
  type EnglishRoleFitQuestion,
} from "@/lib/english-role-fit";
import {
  buildCandidatePackagePresentationModel,
  buildCandidateScenarioBrief,
  buildEnglishScenarioContext,
  type CandidateScenarioBriefPresentation,
} from "@/lib/candidate-package-presentation-model";
import { cn } from "@/lib/utils";

type PackageWithJob = CandidateScenarioPackageDto;
type ScenarioDataPackV1 = CandidateScenarioWorkPackDto;

type ScenarioAnswerSection = ScenarioDataPackV1["answerSections"][number];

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
  scenarioPackage: CandidateScenarioPackageDto;
  initialProfile?: CandidateApplyInitialProfile;
}) {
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
  const assessmentDurationMinutes = resolveEffectiveAssessmentDuration({
    workPack: scenarioPackage.assessment,
    candidateTimeLimitMinutes: scenarioPackage.assessmentDurationMinutes,
  }).durationMinutes;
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

  const candidatePresentation = React.useMemo(
    () =>
      buildCandidatePackagePresentationModel(scenarioPackage, {
        includeArtifacts: false,
      }),
    [scenarioPackage]
  );
  const isSeniorReview = candidatePresentation.runtime.isSeniorReview;
  const answerFields = candidatePresentation.outputs.answerFields.map(
    (field) => field.label
  );
  const scenarioAnswerSections =
    scenarioPackage.assessment?.answerSections ?? [];
  const scenarioAnswerSubmissions = buildCandidateScenarioAnswerSubmissions(
    scenarioAnswerSections,
    state.scenarioAnswers
  );
  const scenarioSubmissionReadiness = evaluateScenarioSubmissionReadiness(
    scenarioAnswerSections,
    scenarioAnswerSubmissions
  );
  const scenarioSubmissionBlockMessage = scenarioAnswerSubmissionBlockMessage(
    scenarioSubmissionReadiness
  );
  const visibleFollowUps = candidatePresentation.questions.ownership.map(
    (question) => question.prompt
  );
  const workStyleQuestions = candidatePresentation.questions.workStyle;
  const englishQuestions = candidatePresentation.questions.english;
  const englishEnabled = englishQuestions.length > 0;
  const stepKeys = buildApplicationStepKeys(englishEnabled);
  const maxStep = stepKeys.length - 1;
  const activeStep = stepKeys[Math.min(step, maxStep)];
  const progress = Math.round((Math.min(step, maxStep) / maxStep) * 100);
  /** Alt çubukta "Sıradaki: …" için — aday nereye gideceğini önceden görsün. */
  const nextStepLabel = buildApplicationStepMeta(isSeniorReview, englishEnabled)[
    Math.min(step, maxStep) + 1
  ]?.label;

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
    scenarioPackage.assessment
  );

  const submit = async () => {
    if (!scenarioSubmissionReadiness.ready) {
      setSubmission({
        state: "error",
        error: scenarioSubmissionBlockMessage,
      });
      return;
    }
    setSubmission({ state: "submitting" });
    const payload = {
      scenarioPackageId: scenarioPackage.scenarioPackageId,
      profile: {
        ...state.profile,
        linkedinUrl: normalizeOptionalUrl(state.profile.linkedinUrl),
        githubUrl: normalizeOptionalUrl(state.profile.githubUrl),
      },
      selectedCoreSkillOptionIds: state.selectedCoreSkillOptionIds,
      selectedSupportingSkillOptionIds: state.selectedSupportingSkillOptionIds,
      dynamicScenarioAnswers: scenarioAnswerSubmissions,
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
    /*
     * Düzen: solda yapışkan adım rayı, sağda çalışma sütunu.
     *
     * Eskiden her şey `max-w-5xl` içinde ekranın ortasına sıkışıyordu; 1440'lık
     * bir ekranda sağ ve sol üçte biri boş kalıyor, aday senaryo metnini dar bir
     * şeritte okuyordu. Artık genişlik 1560'a kadar kullanılıyor ve kazanılan
     * yer gezinmeye (sol ray) ve bağlam paneline (senaryo adımında sağ ray)
     * gidiyor — metin sütunu okunur genişlikte kalıyor.
     */
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <StepRail
        step={Math.min(step, maxStep)}
        setStep={setStep}
        isSeniorReview={isSeniorReview}
        englishEnabled={englishEnabled}
      />

      <div className="min-w-0 space-y-5">
      <Card className="rounded-card border-border/80 bg-card shadow-card">
        <CardHeader className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-2.5">
              <Badge variant="outline" shape="pill" className="w-fit gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                {isSeniorReview ? "Senior Review Simulation" : "Teknik başvuru"}
              </Badge>
              <div>
                <CardTitle className="font-display text-h5 leading-tight">
                  {scenarioPackage.job.title}
                </CardTitle>
                <CardDescription className="mt-1 text-b3">
                  {step === 2
                    ? "Bildirilen problem, aday görevi ve çalışma materyalleri üzerinden cevap ver."
                    : scenarioPackage.job.companyName}
                </CardDescription>
              </div>
              <p className="max-w-2xl text-b3 text-muted-foreground">
                {isSeniorReview
                  ? "Bu görevde sizden kod yazmanız değil, teknik lider gözüyle bir çözümü değerlendirmeniz beklenir. Amacımız syntax bilginizi değil; problemi nasıl çerçevelediğinizi, riski nasıl gördüğünüzü ve ekibe nasıl geri bildirim verdiğinizi anlamaktır."
                  : "Bu bir ezber testi değildir. Senaryoyu nasıl analiz ettiğiniz ve kararlarınızı nasıl açıkladığınız değerlendirilir."}
              </p>
            </div>
            <div className="grid min-w-[220px] shrink-0 grid-cols-3 gap-2 lg:text-right">
              {assessmentDurationMinutes ? (
                <CompactFact
                  label="Süre"
                  value={`${assessmentDurationMinutes} dk`}
                  icon={<Clock3 className="h-3.5 w-3.5" />}
                />
              ) : null}
              <CompactFact label="Zorluk" value={scenarioPackage.difficulty} />
              <CompactFact label="İlerleme" value={`%${progress}`} />
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Dar ekranda ray yerine kompakt yatay şerit. */}
      <div className="lg:hidden">
        <StepTabs
          step={Math.min(step, maxStep)}
          setStep={setStep}
          isSeniorReview={isSeniorReview}
          englishEnabled={englishEnabled}
        />
      </div>

      {activeStep === "profile" && <ProfileStep state={state} setProfile={setProfile} />}
      {activeStep === "skills" && (
        <SkillsStep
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
          submissionReadiness={scenarioSubmissionReadiness}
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
          scenarioSubmissionReadiness={scenarioSubmissionReadiness}
          isSeniorReview={isSeniorReview}
          workStyleQuestionCount={workStyleQuestions.length}
          englishQuestions={englishQuestions}
        />
      )}

      {/*
       * Yüzen eylem dock'u.
       *
       * Önceki hâli kenardan kenara gri bir şeritti — "sayfanın dibine
       * yapıştırılmış iki buton" gibi duruyordu (kullanıcı iki kez reddetti).
       * Yeni biçim içerikten AYRI duran, yuvarlatılmış, gölgeli bir dock:
       *  - Ortada adım noktaları: geçilenler dolu, aktif olan uzun hap,
       *    gelecekler soluk. Aday yolculuğun neresinde olduğunu buradan da
       *    görüyor; altında "Sıradaki: …" mikro metni.
       *  - "Devam" marka renginde + renkli gölge (glow) — tek ana eylem.
       *    "Geri" outline, görünür ama yarışmıyor.
       *  - Tamamlama adımında gönderim hazır değilse noktaların yerini amber
       *    uyarı alır (aria-describedby kimliği burada yaşar).
       */}
      <div className="sticky bottom-4 z-30 flex items-center justify-between gap-3 rounded-2xl border border-border bg-card/90 p-2.5 shadow-elevated backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <Button
          type="button"
          variant="outline"
          className="shrink-0 gap-1.5 rounded-xl"
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0 || submission.state === "submitting"}
        >
          <ArrowLeft className="h-4 w-4" />
          Geri
        </Button>

        {activeStep === "complete" && !scenarioSubmissionReadiness.ready ? (
          <p
            id="scenario-submit-readiness-message"
            className="min-w-0 flex-1 text-center text-b4-medium text-amber-700 dark:text-amber-300"
          >
            {scenarioSubmissionBlockMessage}
          </p>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <div className="flex items-center gap-1.5" aria-hidden>
              {stepKeys.map((key, index) => (
                <span
                  key={key}
                  className={cn(
                    "h-1.5 rounded-full transition-all duration-300 ease-brand",
                    index < Math.min(step, maxStep)
                      ? "w-1.5 bg-primary/50"
                      : index === Math.min(step, maxStep)
                        ? "w-6 bg-primary"
                        : "w-1.5 bg-border"
                  )}
                />
              ))}
            </div>
            {activeStep !== "complete" && nextStepLabel ? (
              <p className="hidden truncate text-tiny text-muted-foreground sm:block">
                Sıradaki:{" "}
                <span className="text-tiny-medium text-foreground">
                  {nextStepLabel}
                </span>
              </p>
            ) : null}
          </div>
        )}

        {activeStep !== "complete" ? (
          <Button
            type="button"
            size="lg"
            className="shrink-0 gap-2 rounded-xl px-7 shadow-md shadow-primary/25 transition-shadow hover:shadow-lg hover:shadow-primary/30"
            onClick={() => setStep((current) => Math.min(maxStep, current + 1))}
            disabled={!canContinue}
          >
            Devam
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={submit}
            disabled={
              !scenarioSubmissionReadiness.ready ||
              submission.state === "submitting" ||
              submission.state === "submitted"
            }
            aria-describedby={
              scenarioSubmissionReadiness.ready
                ? undefined
                : "scenario-submit-readiness-message"
            }
            size="lg"
            className="shrink-0 gap-2 rounded-xl px-7 shadow-md shadow-primary/25 transition-shadow hover:shadow-lg hover:shadow-primary/30"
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

/**
 * Geniş ekranda solda duran DİKEY adım rayı.
 *
 * Yatay sekme şeridi dokuz adımda 11px'lik etiketlere düşüyordu ve aday hangi
 * adımda olduğunu ancak renkten çıkarabiliyordu. Dikey rayda her adımın ikonu,
 * adı ve tek cümlelik açıklaması var; aktif adım sol kenardan çıkan bir çubukla
 * işaretleniyor (renk tek kanal değil, konum ikinci kanal).
 *
 * Ray `sticky`: senaryo adımı ekranlar boyu sürüyor, aday nerede olduğunu
 * kaydırdıkça kaybetmemeli.
 */
function StepRail({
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
  const items = buildApplicationStepMeta(isSeniorReview, englishEnabled);
  const keys = buildApplicationStepKeys(englishEnabled);
  const progress = Math.round((step / (items.length - 1)) * 100);
  const reduce = useReducedMotion();

  return (
    <nav
      aria-label="Başvuru adımları"
      className="sticky top-24 hidden self-start lg:block"
    >
      <div className="rounded-card border border-border bg-card p-4 shadow-card">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-tiny-semibold uppercase tracking-wide text-muted-foreground">
            Başvuru
          </p>
          <span className="text-b4-medium tabular-nums text-muted-foreground">
            %{progress}
          </span>
        </div>
        <div
          aria-hidden
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={
              reduce ? { duration: 0 } : { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
            }
          />
        </div>

        <ol className="mt-4 space-y-0.5">
          {items.map((item, index) => {
            const isDone = index < step;
            const isActive = index === step;
            const Icon = item.icon;
            return (
              <li key={item.label}>
                <button
                  type="button"
                  onClick={() => setStep(index)}
                  aria-current={isActive ? "step" : undefined}
                  className={cn(
                    "group relative flex w-full items-start gap-3 rounded-lg py-2.5 pl-4 pr-2 text-left transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "bg-primary/10"
                      : "hover:bg-muted/70"
                  )}
                >
                  {/* Aktif işaretçi: renk körlüğünde renk tek başına yetmez,
                      konum ikinci kanalı verir. */}
                  <motion.span
                    aria-hidden
                    layout
                    className={cn(
                      "absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full",
                      isActive ? "bg-primary" : "bg-transparent"
                    )}
                    transition={reduce ? { duration: 0 } : { duration: 0.3 }}
                  />
                  {/* Aktif adımın ikonu O ADIMIN rengini alır — içerik
                      başlığındaki renkle aynı. Renk ikisinde de aynı şeyi
                      söylemezse süsleme olur, sinyal olmaz. */}
                  <span
                    className={cn(
                      "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors",
                      isActive
                        ? stepTone(keys[index] ?? "").chip
                        : isDone
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground"
                    )}
                  >
                    {isDone ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Icon className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block truncate text-b3-medium transition-colors",
                        isActive
                          ? "text-foreground"
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      {item.label}
                    </span>
                    <span className="mt-0.5 block truncate text-b4 text-muted-foreground">
                      {item.hint}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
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
    <div className="rounded-card border border-border bg-card p-4 shadow-card">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <div>
          <p className="text-tiny-semibold uppercase tracking-wide text-muted-foreground">
            Adım {step + 1} / {labels.length}
          </p>
          <p className="text-b3-semibold text-foreground">{labels[step]}</p>
        </div>
        <span className="text-b4-medium tabular-nums text-muted-foreground">
          %{progress} tamam
        </span>
      </div>

      {/* Bar SÜS: yanındaki "Adım 3 / 8" metni aynı bilgiyi zaten veriyor, o
          yüzden `aria-hidden`. İkisi birden duyurulursa ekran okuyucu her adım
          değişiminde aynı şeyi iki kez okur. */}
      <div
        aria-hidden
        className="mb-3.5 h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-all duration-500 ease-brand"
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
              aria-current={isActive ? "step" : undefined}
              title={label}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-2 text-left text-tiny-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : isDone
                    ? // ⚠ Eskiden `hover:bg-emerald-100 dark:bg-emerald-900/30`
                      // yazıyordu: ikinci `dark:bg-*` ilkini eziyordu ve
                      // hover'ın koyu tema karşılığı hiç yoktu. Her durumun
                      // kendi açık/koyu çifti artık ayrı ayrı yazılı.
                      "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/40"
                    : "bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-tiny",
                  isActive || isDone ? "border-current" : "border-border"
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

/**
 * Adım paneli — her adımın kimlikli başlığı.
 *
 * Dokuz adım da aynı beyaz kartla açılıyordu; aday bölümün değiştiğini ancak
 * başlığı okuyarak fark ediyordu. Artık başlık şeridi adımın rengini taşıyor
 * (sol rayda o adımın ikonu da aynı renkte) ve büyük bir ikon kutusu var.
 *
 * `intro` isteğe bağlı: adayı rahatlatan cümle ("burada mükemmel cevap
 * aranmıyor") başlığın hemen altında, gövdeden ayrı bir katmanda durur.
 */
function StepPanel({
  stepKey,
  icon: Icon,
  title,
  description,
  intro,
  children,
}: {
  stepKey: string;
  icon: LucideIcon;
  title: string;
  description?: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = stepTone(stepKey);
  const reduce = useReducedMotion();

  return (
    <motion.section
      key={stepKey}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      /* Panel = seviye 1. Nötr kart yüzeyi + NÖTR kenarlık. Kenarlık da aksan
         rengi olsaydı içindeki aksanlı kartlarla yarışırdı; adımın rengini
         yalnız başlık şeridi taşıyor. */
      className="overflow-hidden rounded-card border border-border bg-card shadow-card"
    >
      {/* Başlık şeridi — aksan yıkamasının kullanıldığı TEK katman. */}
      <header
        className={cn(
          "relative border-b border-border px-5 py-4 sm:px-6",
          t.wash
        )}
      >
        <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", t.bar)} />
        <div className="flex items-start gap-3.5">
          <span
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              t.chip
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-h7 text-foreground">{title}</h2>
            {description ? (
              <p className="mt-1 text-b3 text-muted-foreground">{description}</p>
            ) : null}
          </div>
        </div>
      </header>

      {intro ? (
        <div className="border-b border-border px-5 py-3.5 sm:px-6">{intro}</div>
      ) : null}

      <div className="space-y-4 p-5 sm:p-6">{children}</div>
    </motion.section>
  );
}

/**
 * Numaralı soru bloğu.
 *
 * Sorular düz kalın metindi; aday sekiz soruyu tek bir gri duvar olarak
 * görüyordu. Artık her sorunun numara rozeti, yazarken dolan karakter sayacı
 * ve ipucu satırı var. Yanıt yazıldıkça sol kenar çubuğu renk değiştiriyor —
 * "bunu cevapladım" bilgisi metin okumadan geliyor.
 */
function QuestionBlock({
  index,
  question,
  hint,
  value,
  warning,
  children,
}: {
  index: number;
  question: string;
  hint?: string;
  value: string;
  warning?: string;
  children: React.ReactNode;
}) {
  const filled = value.trim().length > 0;

  return (
    /* Seviye 2 (panelin içi) → nötr `raised` yüzey. Durum bilgisi kenarlıkta
       değil sol çubukta ve numara rozetinde; kenarlık eklemek panelin
       kenarlığıyla üst üste binen ikinci bir çerçeve olurdu. */
    <div
      className={cn(
        "relative overflow-hidden rounded-xl p-4 pl-5 transition-colors duration-300 sm:p-5 sm:pl-6",
        RAISED_SURFACE
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 w-1 transition-colors duration-500",
          filled ? "bg-emerald-500" : "bg-border"
        )}
      />
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <span
            className={cn(
              "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-tiny-semibold tabular-nums transition-colors duration-300",
              filled
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-muted text-muted-foreground"
            )}
          >
            {filled ? <Check className="h-3.5 w-3.5" /> : index + 1}
          </span>
          <div className="min-w-0">
            <p className="text-b2-medium text-foreground">{question}</p>
            {hint ? (
              <p className="mt-1 text-b4 text-muted-foreground">{hint}</p>
            ) : null}
          </div>
        </div>
        <span className="shrink-0 text-right text-b4 tabular-nums text-muted-foreground">
          {value.trim().length}
          <span className="block text-tiny">karakter</span>
        </span>
      </div>

      <div className="mt-3.5">{children}</div>

      {warning ? (
        <p className="mt-2 text-b4-medium text-amber-700 dark:text-amber-300">
          {warning}
        </p>
      ) : null}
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
          <div className="flex gap-2 rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40 p-3 text-sm text-sky-950 dark:text-sky-200">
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
            title="Ek yetenekler"
            description="Bu alanlar sizi daha iyi tanımamıza yardımcı olur; teknik cevabınız ayrıca değerlendirilir."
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
            <p className="text-sm leading-relaxed text-emerald-950 dark:text-emerald-200">
              {scenarioPackage.presentation.scenarioRelevanceText}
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
          ? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 shadow-sm dark:text-emerald-200"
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

function ScenarioStep({
  scenarioPackage,
  answerFields,
  answers,
  onAnswer,
  submissionReadiness,
  isSeniorReview = false,
}: {
  scenarioPackage: PackageWithJob;
  answerFields: string[];
  answers: Record<string, string>;
  onAnswer: (label: string, value: string) => void;
  submissionReadiness: ScenarioSubmissionReadiness;
  isSeniorReview?: boolean;
}) {
  const dataPack = scenarioPackage.assessment;
  const codeField = dataPack ? undefined : answerFields.find(isCodeField);
  const textFields = dataPack
    ? answerFields
    : answerFields.filter((field) => !isCodeField(field));
  const reduce = useReducedMotion();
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
  const progressHint = scenarioProgressHint();
  const sectionByTitle = new Map(
    dataPack?.answerSections.map((section) => [section.title, section]) ?? []
  );
  const effectivePolicy = resolveEffectiveRequiredSections(
    dataPack?.answerSections ?? []
  );
  const effectivePolicyBySectionId = new Map(
    effectivePolicy.sections.map((policy) => [policy.sectionId, policy])
  );
  const modalSection = modalField ? sectionByTitle.get(modalField) : undefined;
  const modalSectionEffectiveRequired = modalSection
    ? effectivePolicyBySectionId.get(modalSection.id)?.effectiveRequired ?? false
    : false;
  const completedTextFields = dataPack
    ? submissionReadiness.completedRequiredSectionCount
    : textFields.filter((field) =>
        isScenarioAnswerComplete(undefined, answers[field] ?? "")
      ).length;
  const progressTextFieldsLength = dataPack
    ? submissionReadiness.requiredSectionCount
    : textFields.length;

  /**
   * "Sıradaki" bölüm: henüz tamamlanmamış İLK bölüm. Kart üzerinde halka ile
   * işaretleniyor — aday sekiz kutuya bakıp "şimdi hangisi?" diye düşünmesin.
   * Hepsi tamamlandıysa hiçbiri vurgulanmaz (`undefined`).
   */
  const nextUnansweredField = textFields.find(
    (field) =>
      scenarioAnswerStatus(answers[field] ?? "", sectionByTitle.get(field)) !==
      "Tamamlandı"
  );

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
            ? "xl:grid-cols-[minmax(0,1fr)_360px]"
            : "xl:grid-cols-[minmax(0,1fr)_340px]"
        )}
      >
        <StepPanel
          stepKey="scenario"
          icon={Puzzle}
          title={scenarioPackage.presentation.answerHeading}
          description={scenarioPackage.presentation.answerDescription}
        >
          <div className="space-y-4">
            {dataPack && <ScenarioDataPackSection dataPack={dataPack} />}
            {isSeniorReview && (
              <div className="flex gap-2 rounded-md border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/40 p-3 text-sm text-emerald-950 dark:text-emerald-200">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Uzun metin beklemiyoruz. Her cevapta 2–4 net cümle yeterli
                  olabilir. Önemli olan kararınızı hangi kanıta, riske ve ekip
                  standardına dayandırdığınızı açıkça belirtmenizdir.
                </p>
              </div>
            )}
            {/*
             * Cevap bölümü kartları.
             *
             * Eskiden hepsi aynı `rounded-md border border-border` kutusuydu:
             * sekiz bölüm alt alta dizildiğinde aday hangisini yaptığını,
             * hangisinin sırada olduğunu ayırt edemiyordu — tek fark sağdaki
             * küçük rozetti. Şimdi durum ÜÇ kanaldan birden okunuyor:
             *   1. sol kenardaki renkli çubuk (konum + renk),
             *   2. numaranın yerini alan durum ikonu (biçim),
             *   3. rozet metni (kelime).
             * Renk körlüğünde bile ikon ve konum ayrımı taşır.
             *
             * "Sıradaki" kart ayrıca halka + hafif yükselti alıyor: adayın
             * gözünün ilk düşeceği yer, yapması gereken iş olmalı.
             */}
            {textFields.map((label, index) => {
              const value = answers[label] ?? "";
              const section = sectionByTitle.get(label);
              const effectiveRequired = section
                ? effectivePolicyBySectionId.get(section.id)?.effectiveRequired ?? false
                : false;
              const warning = touchedFields[label]
                ? scenarioAnswerWarning(value, section, effectiveRequired)
                : "";
              const status = scenarioAnswerStatus(value, section);
              const isNext = label === nextUnansweredField;
              const cardTone =
                status === "Tamamlandı"
                  ? "done"
                  : status === "Taslak var"
                    ? "draft"
                    : "empty";

              return (
                <motion.div
                  key={label}
                  data-testid="answer-section-card"
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: reduce ? 0 : Math.min(index, 6) * 0.04,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={cn(
                    "group relative overflow-hidden rounded-xl transition-all duration-300",
                    RAISED_SURFACE,
                    "motion-safe:hover:-translate-y-0.5 hover:shadow-elevated",
                    // Sıradaki kart tek vurgulu öğe: halka. Kenarlık rengiyle
                    // durum anlatmak yerine sol çubuk + ikon + rozet kullanılıyor,
                    // böylece panelin kenarlığıyla yarışan ikinci çerçeve olmuyor.
                    isNext &&
                      "ring-2 ring-primary/40 ring-offset-2 ring-offset-card"
                  )}
                >
                  {/* Sol durum çubuğu */}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-y-0 left-0 w-1 transition-colors duration-300",
                      cardTone === "done"
                        ? "bg-emerald-500"
                        : cardTone === "draft"
                          ? "bg-amber-500"
                          : isNext
                            ? "bg-primary"
                            : "bg-border"
                    )}
                  />

                  <button
                    type="button"
                    onClick={() => openQuestion(label)}
                    className="flex w-full items-start justify-between gap-4 py-4 pl-5 pr-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <div className="flex min-w-0 gap-3">
                      <span
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-300",
                          cardTone === "done"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : cardTone === "draft"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                              : isNext
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground"
                        )}
                      >
                        {cardTone === "done" ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : cardTone === "draft" ? (
                          <PencilLine className="h-4 w-4" />
                        ) : (
                          <CircleDashed className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-b2-semibold text-foreground">
                          <span className="text-muted-foreground">
                            {index + 1}.
                          </span>{" "}
                          {label}
                        </p>
                        <p className="mt-1 text-b4 text-muted-foreground">
                          {helperForAnswerField(section)}
                        </p>
                        {warning && (
                          <p className="mt-1.5 text-b4-medium text-amber-700 dark:text-amber-300">
                            {warning}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      {cardTone === "done" ? (
                        <Badge variant="success" size="sm" shape="pill" dot>
                          Tamamlandı
                        </Badge>
                      ) : cardTone === "draft" ? (
                        <Badge variant="warning" size="sm" shape="pill" dot>
                          Taslak var
                        </Badge>
                      ) : isNext ? (
                        <Badge size="sm" shape="pill">
                          Sıradaki
                        </Badge>
                      ) : (
                        <Badge variant="outline" size="sm" shape="pill">
                          Cevaplanmadı
                        </Badge>
                      )}
                      <span className="inline-flex items-center gap-1 text-b4 text-muted-foreground">
                        {value.trim().length > 0
                          ? `${value.trim().length} karakter`
                          : "Aç"}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 ease-brand group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                </motion.div>
              );
            })}

            {/* AnimatePresence ÇIKIŞ animasyonu için şart: koşullu render'da
                öğe DOM'dan anında silinir, `exit` hiç çalışmaz. */}
            <AnimatePresence>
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
                        modalSection,
                        modalSectionEffectiveRequired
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
            </AnimatePresence>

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

            {/* ⚠ Eskiden sınıf dizgisinin sonunda ikinci bir `dark:bg-sky-950/40`
                vardı ve hover'ın koyu tema karşılığı hiç yoktu. Her durumun
                kendi açık/koyu çifti artık ayrı yazılı. */}
            <button
              type="button"
              onClick={() => setIsPreviewOpen((current) => !current)}
              aria-expanded={isPreviewOpen}
              className="flex w-full items-center justify-between rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3.5 text-left text-b3-medium text-sky-900 transition-colors hover:bg-sky-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200 dark:hover:bg-sky-900/40"
            >
              <span className="inline-flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
                  <Eye className="h-4 w-4" />
                </span>
                Yanıt önizlemesi
                <span className="text-b4 font-normal text-sky-700/80 dark:text-sky-300/80">
                  Firmanın göreceği hâli
                </span>
              </span>
              <ChevronRight
                aria-hidden
                className={cn(
                  "h-4 w-4 transition-transform duration-300 ease-brand",
                  isPreviewOpen && "rotate-90"
                )}
              />
            </button>
            <AnimatePresence initial={false}>
              {isPreviewOpen && (
                <motion.div
                  key="answer-preview"
                  initial={reduce ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={reduce ? undefined : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <AnswerPreview answerFields={answerFields} answers={answers} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </StepPanel>

        {/* Bağlam paneli dar ekranda GİZLENMİYOR, başa alınıyor: ilerleme
            halkası ve "sekmeyi açık tut" uyarısı telefonda da görünmeli —
            eskiden `hidden lg:block` idi ve mobil aday o uyarıyı hiç
            görmüyordu. */}
        <aside className="order-first xl:order-none xl:sticky xl:top-24 xl:max-h-[calc(100vh-8rem)] xl:self-start xl:overflow-y-auto xl:pr-1">
          <ScenarioProgressPanel
            completedTextFields={completedTextFields}
            textFieldsLength={progressTextFieldsLength}
            questionCount={textFields.length}
            codeValue={codeValue}
            activeIndex={activeIndex}
            hint={progressHint}
          />
        </aside>
      </div>

      {codeField && (
        <AnimatePresence>
        {isCodeOpen && (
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
        </AnimatePresence>
      )}
    </>
  );
}

export type CandidateScenarioBrief = CandidateScenarioBriefPresentation;

function ScenarioProgressPanel({
  completedTextFields,
  textFieldsLength,
  questionCount,
  codeValue,
  activeIndex,
  hint,
}: {
  completedTextFields: number;
  textFieldsLength: number;
  questionCount: number;
  codeValue: string;
  activeIndex: number;
  hint: string;
}) {
  const total = Math.max(textFieldsLength, 1);
  const ratio = Math.min(1, completedTextFields / total);
  const remaining = Math.max(0, textFieldsLength - completedTextFields);

  return (
    <div className="space-y-3">
      {/*
       * İlerleme halkası: sayı tek başına "ne kadar kaldı" hissi vermiyordu.
       * Halka dolarken renk de yeşile dönüyor — ilerleme iki kanaldan okunuyor.
       */}
      <Card className="rounded-card border-sky-200 bg-sky-50/60 dark:border-sky-900/60 dark:bg-sky-950/40">
        <CardContent className="flex items-center gap-4 p-5">
          <ProgressRing ratio={ratio} />
          <div className="min-w-0">
            <p className="text-b2-semibold text-foreground">
              {remaining === 0
                ? "Tüm bölümler tamam"
                : `${remaining} bölüm kaldı`}
            </p>
            <p className="mt-0.5 text-b4 text-muted-foreground">
              {completedTextFields} / {textFieldsLength} tamamlandı
              {codeValue.trim() ? " · kod eklendi" : ""}
            </p>
            <p className="mt-1.5 text-b4 text-muted-foreground">
              Soru {activeIndex + 1} / {Math.max(questionCount, 1)} üzerindesin
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-card border-border/80">
        <CardContent className="p-5">
          <p className="flex items-center gap-2 text-b3-semibold text-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            İpucu
          </p>
          <p className="mt-2 text-b4 text-muted-foreground">{hint}</p>
        </CardContent>
      </Card>

      {/*
       * Dürüst uyarı: form durumu yalnız bellekte (`useState`), hiçbir yere
       * yazılmıyor. Adayın 45 dakikalık emeğini bir yenileme silebilir; bunu
       * söylememek adayın aleyhine.
       */}
      <div className="flex gap-2.5 rounded-card border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/40">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
        <p className="text-b4 text-amber-900 dark:text-amber-200">
          Bu sekmeyi açık tut. Cevapların gönderilene kadar yalnız bu sayfada
          duruyor; sayfayı yenilersen yazdıkların kaybolur.
        </p>
      </div>
    </div>
  );
}

/** Dolan ilerleme halkası. `stroke-dashoffset` animasyonu ile. */
function ProgressRing({ ratio }: { ratio: number }) {
  const reduce = useReducedMotion();
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const complete = ratio >= 1;

  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden>
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="6"
          className="stroke-sky-200 dark:stroke-sky-900"
        />
        <motion.circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          className={cn(
            "transition-colors duration-500",
            complete
              ? "stroke-emerald-500"
              : "stroke-sky-600 dark:stroke-sky-400"
          )}
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: circumference * (1 - ratio) }}
          transition={
            reduce ? { duration: 0 } : { duration: 0.6, ease: [0.16, 1, 0.3, 1] }
          }
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-b3-semibold tabular-nums text-foreground">
        {complete ? <Check className="h-5 w-5 text-emerald-600" /> : `%${Math.round(ratio * 100)}`}
      </span>
    </div>
  );
}

const SECTION_PROMPT_FALLBACK =
  "Bu bölüm için yönerge eksik. Lütfen verilen materyallere dayanarak kısa ve kanıtlı bir yanıt yazın.";

const SECTION_HELPER_FALLBACK =
  "Yanıtını çalışma paketindeki materyallere dayandır.";

function scenarioProgressHint() {
  return "Her bölümde çalışma paketindeki materyallere dayanarak kısa ve kanıtlı yanıt ver.";
}

function sourceOfTruthSectionTitle(
  label: string,
  section?: ScenarioAnswerSection
) {
  const title = section?.title?.trim();
  return title || label || "Cevap bölümü";
}

function sourceOfTruthSectionPrompt(section?: ScenarioAnswerSection) {
  return section?.prompt?.trim() || SECTION_PROMPT_FALLBACK;
}

function compactCandidateInstruction(value: string, maxLength = 150) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trim()}…`;
}

function expectedResponsePartLabels(section: ScenarioAnswerSection) {
  return uniqueStrings(
    section.expectedResponseParts.map((part) => String(part).trim())
  );
}

export function ScenarioDataPackSection({
  dataPack,
}: {
  dataPack: ScenarioDataPackV1;
}) {
  const visibleArtifacts = candidateVisibleArtifacts(dataPack);
  const coreArtifacts = visibleArtifacts.filter(
    (artifact) => artifact.evidenceTier !== "supporting"
  );
  const supportingArtifacts = visibleArtifacts.filter(
    (artifact) => artifact.evidenceTier === "supporting"
  );
  const isDataOnly = visibleArtifacts.length > 0 && visibleArtifacts.every((artifact) =>
    ["data", "database"].includes(artifact.type)
  );
  return (
    /*
     * Çalışma paketi.
     *
     * ⚠ FERAH KURALI: bu bölüm `StepPanel`in İÇİNDE yaşıyor — kendi kartını
     * bir daha çizmez. Eski hâli `border + bg-card + shadow` taşıyordu ve
     * panel→paket→brief üç çerçeve üst üste biniyordu (kullanıcı saydı).
     * Şimdi tek güçlü çapa var: koyu marka bandı. Gerisi düz akış + boşluk.
     */
    <section className="space-y-5">
      <header className="relative isolate overflow-hidden rounded-xl bg-neda-950 px-5 py-4">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(420px_160px_at_10%_0%,#3b2fd9_0%,transparent_70%)] opacity-80"
        />
        <Badge
          shape="pill"
          size="sm"
          className="border-neda-400/30 bg-neda-50/10 text-neda-100"
        >
          <ClipboardList className="h-3 w-3" />
          {isDataOnly ? "Veri paketi" : "Senaryo çalışma paketi"}
        </Badge>
        <h3 className="mt-2.5 font-display text-h7 text-neda-50">
          {dataPack.title}
        </h3>
        <p className="mt-1 text-b4 text-neda-200">{dataPack.description}</p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
          <BriefMiniCard
            title="Problem"
            value={dataPack.candidateBrief.problem}
            identity={BRIEF_IDENTITY.problem}
          />
          <BriefMiniCard
            title="Görev"
            value={dataPack.candidateBrief.task}
            identity={BRIEF_IDENTITY.task}
          />
          {/* Beklenen çıktı bir DİZİ; eskiden virgülle birleştirilip tek uzun
              satır yapılıyordu ve okunmuyordu. Madde madde basılıyor. */}
          <BriefMiniCard
            title="Beklenen çıktı"
            items={dataPack.candidateBrief.expectedDeliverables}
            identity={BRIEF_IDENTITY.outcome}
          />
        </div>

        {visibleArtifacts.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
              <p className="text-tiny-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Çalışma materyalleri
              </p>
              <span className="h-px flex-1 bg-border" />
              <span className="text-b4 tabular-nums text-muted-foreground">
                {visibleArtifacts.length}
              </span>
            </div>

            {coreArtifacts.map((artifact) => (
              <ScenarioArtifactCard key={artifact.id} artifact={artifact} />
            ))}

            {supportingArtifacts.length > 0 && (
              <details className="group rounded-xl border border-dashed border-border bg-muted/20 p-4">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-b3-medium text-foreground">
                  <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform duration-300 ease-brand group-open:rotate-90" />
                  Ek destekleyici materyal ({supportingArtifacts.length})
                </summary>
                <div className="mt-4 space-y-3">
                  {supportingArtifacts.map((artifact) => (
                    <ScenarioArtifactCard key={artifact.id} artifact={artifact} />
                  ))}
                </div>
              </details>
            )}
          </div>
        )}

        <p className="flex gap-2 text-b4 text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{passiveSyntheticDataNotice(dataPack.syntheticDataNotice)}</span>
        </p>
    </section>
  );
}

export function ScenarioArtifactCard({
  artifact,
}: {
  artifact: ScenarioDataPackV1["artifacts"][number];
}) {
  if (!isCandidateVisibleMaterial(artifact)) return null;
  const model = buildCandidateArtifactPresentationModel(artifact);
  const descriptor = model.download;
  const preview = model.preview;
  const identity = artifactIdentity(artifact.type);
  const t = tone(identity.toneKey);
  const Icon = identity.icon;

  return (
    /*
     * Materyal kartı. Kullanıcının en sert eleştirisi buradaydı: üç materyal
     * (gözlem JSON'u, CSV, API sözleşmesi) tıpatıp aynı görünüyordu.
     *
     * Artık tür kimliği kartın her katmanında: sol renk çubuğu, ikon kutusu,
     * aksan renkli tür rozeti ve dosya adının yanındaki noktalı işaret. Aday
     * ikinci materyalde rengin ne anlama geldiğini öğreniyor.
     */
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl transition-shadow duration-300",
        RAISED_SURFACE,
        "hover:shadow-card dark:hover:shadow-none"
      )}
      data-testid="scenario-artifact-card"
    >
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", t.bar)} />

      <div className="px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <span
              className={cn(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                t.chip
              )}
            >
              {/* ⚠ `h-4.5` Tailwind ölçeğinde YOK — hiç CSS üretmiyordu ve
                  ikon lucide varsayılanına (24px) düşüyordu. */}
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h4 className="text-b2-semibold text-foreground">
                {model.display.title}
              </h4>
              {model.display.description.trim() ? (
                <p className="mt-1 text-b4 text-muted-foreground">
                  {model.display.description}
                </p>
              ) : null}
            </div>
          </div>
          <span
            className={cn(
              "shrink-0 self-start rounded-full px-2.5 py-1 text-tiny-semibold uppercase tracking-wide",
              t.chip
            )}
          >
            {model.display.typeLabel}
          </span>
        </div>
      </div>

      {/* Dosya satırı bir KUYU: kartın içinde ama ondan aşağıda. Kenarlık
          yerine ton basamağı — kart zaten `raised`, bu `sunken`. */}
      {descriptor && (
        <div
          className={cn(
            "flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between",
            SUNKEN_SURFACE
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className={cn("h-2 w-2 shrink-0 rounded-full", t.bar)}
            />
            <div className="min-w-0">
              <p className="truncate font-mono text-b4-medium text-foreground">
                {descriptor.fileName}
              </p>
              <p className="mt-0.5 text-b4 text-muted-foreground">
                {[descriptor.formatLabel, descriptor.recordSummary]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5"
            aria-label={`${descriptor.fileName} dosyasını indir`}
            onClick={() =>
              downloadTextFile(
                descriptor.fileName,
                descriptor.content,
                descriptor.mimeType
              )
            }
          >
            <Download className="h-4 w-4" />
            İndir
          </Button>
        </div>
      )}
      {preview.state === "rendered" &&
      preview.renderer === "repro_observation" ? (
        <ArtifactReproObservationPreview
          observations={preview.data as ReproObservationPreviewRecord[]}
        />
      ) : preview.state === "rendered" && preview.renderer === "visual" ? (
        <ArtifactVisualPreview visual={preview.data as VisualArtifactContent} />
      ) : preview.state === "rendered" && preview.renderer === "table" ? (
        <ArtifactTablePreview
          table={preview.data as CandidateArtifactTablePreview}
        />
      ) : preview.state === "rendered" && preview.renderer === "api" ? (
        <ArtifactApiPreview
          api={preview.data as CandidateArtifactApiPreview}
        />
      ) : preview.state === "rendered" && preview.renderer === "code" ? (
        <ArtifactCodePreview
          code={(preview.data as { code: string }).code}
          fileName={(preview.data as { fileName?: string }).fileName}
        />
      ) : preview.state === "rendered" &&
        preview.renderer === "response_pair" ? (
        <ArtifactResponsePairPreview
          responsePair={
            preview.data as {
              prompt?: string;
              responses: Array<{
                label?: string;
                speaker?: string;
                message?: string;
              }>;
            }
          }
        />
      ) : preview.state === "rendered" &&
        preview.renderer === "conversation" ? (
        <ArtifactConversationPreview
          conversation={
            preview.data as {
              turns: Array<{
                turn_id?: string;
                speaker?: string;
                message?: string;
                expected_review_focus?: string;
              }>;
              expectedReviewFocus?: string[];
            }
          }
        />
      ) : preview.state === "rendered" && preview.renderer === "document" ? (
        <ArtifactDocumentPreview
          document={
            preview.data as {
              documentSections: Array<{ heading?: string; body?: string }>;
            }
          }
        />
      ) : preview.state === "rendered" && preview.renderer === "note" ? (
        <ArtifactNotePreview note={preview.data as NoteArtifactContent} />
      ) : preview.state === "empty" ? (
        <ArtifactEmptyState />
      ) : null}
    </div>
  );
}

type ReproObservationPreviewRecord = {
  observationId: string;
  input: string | null;
  steps: string[];
  observedBehavior: string;
  environment: string | null;
  expectedBehavior: string | null;
  sourceRef: string | null;
  notes: string | null;
};

function ArtifactReproObservationPreview({
  observations,
}: {
  observations: ReproObservationPreviewRecord[];
}) {
  return (
    <div className="mt-3 space-y-3">
      {observations.map((observation) => (
        <div
          key={observation.observationId}
          className="rounded-md border border-border bg-muted/20 p-3"
        >
          <p className="text-xs font-semibold text-foreground">
            {observation.observationId}
          </p>
          {observation.input && (
            <p className="mt-2 text-xs text-foreground/85">
              Girdi: {observation.input}
            </p>
          )}
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-foreground/85">
            {observation.steps.map((step, index) => (
              <li key={`${observation.observationId}-${index}`}>{step}</li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-foreground/85">
            Gözlenen davranış: {observation.observedBehavior}
          </p>
          {observation.environment && (
            <p className="mt-1 text-xs text-muted-foreground">
              Ortam: {observation.environment}
            </p>
          )}
          {observation.expectedBehavior && (
            <p className="mt-1 text-xs text-muted-foreground">
              Genel beklenen davranış: {observation.expectedBehavior}
            </p>
          )}
          {observation.notes && (
            <p className="mt-1 text-xs text-muted-foreground">
              Not: {observation.notes}
            </p>
          )}
        </div>
      ))}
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
              {index < visual.steps.length - 1 && (
                <ChevronRight
                  aria-hidden
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                />
              )}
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
          <div
            key={`${card.stateName}-${card.platform}`}
            className="rounded-md border border-border bg-muted/20 p-3"
            data-testid="candidate-state-card"
          >
            <p className="text-sm font-semibold">{card.stateName}</p>
            {card.platform && (
              <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">{card.platform}</p>
            )}
            <p className="mt-2 text-sm leading-relaxed text-foreground">{card.currentBehavior}</p>
            {card.issue && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.issue}</p>}
            {card.userImpact && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.userImpact}</p>}
            {card.designDecisionNeeded && <p className="mt-2 text-xs leading-relaxed text-foreground/80">{card.designDecisionNeeded}</p>}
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
        <BriefMiniCard title="Yeniden kullanım kuralı" value={visual.reuseRule} />
      </div>
    );
  }
  if (visual.kind === "accessibility_issue_cards") {
    return (
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {visual.issues.map((issue) => (
          <div key={`${issue.issue}-${issue.affectedScreen}`} className="rounded-md border border-border bg-muted/20 p-3">
            <div className="flex items-start justify-between gap-3">
              {issue.issue && <p className="text-sm font-semibold">{issue.issue}</p>}
              {issue.severity && <Badge variant="outline">{issue.severity}</Badge>}
            </div>
            {issue.affectedScreen && <p className="mt-1 text-xs text-muted-foreground">{issue.affectedScreen}</p>}
            {issue.evidence && <p className="mt-2 text-sm leading-relaxed">{issue.evidence}</p>}
            {issue.userImpact && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{issue.userImpact}</p>}
            {issue.proposedFix && <p className="mt-2 text-xs leading-relaxed text-foreground/85">{issue.proposedFix}</p>}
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
      <BriefMiniCard title="Gerekçe" value={visual.rationale} />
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
        {responsePair.responses.filter((response) => response.message?.trim()).map((response, index) => (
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
        {conversation.turns.filter((turn) => turn.message?.trim()).map((turn, index) => (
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
      {document.documentSections.filter((section) => section.body?.trim()).map((section, index) => (
        <div key={`${section.heading ?? index}-${index}`} className="rounded-md border border-border bg-muted/30 p-3">
          <h5 className="text-sm font-semibold text-foreground">
            {section.heading ?? `Not ${index + 1}`}
          </h5>
          <div className="mt-1">
            <SimpleMarkdownText text={section.body ?? ""} />
          </div>
        </div>
      ))}
    </div>
  );
}

type NoteArtifactContent = {
  markdown?: string;
  sections: Array<{ heading?: string; body: string }>;
  rows: Array<{ label: string; value: string }>;
};

function ArtifactNotePreview({ note }: { note: NoteArtifactContent }) {
  return (
    <div className="mt-3 space-y-3">
      {note.markdown && (
        <div className="rounded-md border border-border bg-muted/20 p-3">
          <SimpleMarkdownText text={note.markdown} />
        </div>
      )}
      {note.sections.map((section, index) => (
        <div
          key={`${section.heading ?? "section"}-${index}`}
          className="rounded-md border border-border bg-muted/20 p-3"
        >
          {section.heading && (
            <h5 className="text-sm font-semibold text-foreground">
              {section.heading}
            </h5>
          )}
          <div className={cn(section.heading ? "mt-1" : "")}>
            <SimpleMarkdownText text={section.body} />
          </div>
        </div>
      ))}
      {note.rows.length > 0 && (
        <div className="rounded-md border border-border bg-muted/20 p-3">
          <dl className="space-y-2 text-sm leading-relaxed">
            {note.rows.map((row, index) => (
              <div key={`${row.label}-${index}`} className="grid gap-1 sm:grid-cols-[150px_minmax(0,1fr)]">
                <dt className="font-medium text-muted-foreground">{row.label}</dt>
                <dd className="break-words text-foreground">
                  <SimpleMarkdownText text={row.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

function SimpleMarkdownText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-foreground">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
        if (heading) {
          const sizeClass =
            heading[1].length === 1
              ? "text-base"
              : heading[1].length === 2
                ? "text-sm"
                : "text-xs";
          return (
            <h5 key={`${trimmed}-${index}`} className={cn("font-semibold text-foreground", sizeClass)}>
              {heading[2]}
            </h5>
          );
        }
        const bullet = trimmed.match(/^[-*]\s+(.+)$/);
        if (bullet) {
          return (
            <p key={`${trimmed}-${index}`} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/50" />
              <span>{bullet[1]}</span>
            </p>
          );
        }
        const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);
        if (numbered) {
          return (
            <p key={`${trimmed}-${index}`} className="flex gap-2">
              <span className="font-medium text-muted-foreground">{trimmed.split(/[.)]/)[0]}.</span>
              <span>{numbered[1]}</span>
            </p>
          );
        }
        return <p key={`${trimmed}-${index}`}>{trimmed}</p>;
      })}
    </div>
  );
}

function ArtifactEmptyState() {
  return (
    <div className="mt-3 rounded-md border border-dashed border-border bg-muted/20 p-3">
      <p className="text-sm leading-relaxed text-muted-foreground">
        Bu materyal için gösterilecek içerik bulunamadı.
      </p>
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
  const [showSchema, setShowSchema] = React.useState(false);
  return (
    <>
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
      {table.columns.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowSchema((current) => !current)}
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {showSchema ? "Veri açıklamasını gizle" : "Veri açıklamasını göster"}
          </button>
          {showSchema && (
            <div className="mt-2 overflow-x-auto rounded-md border border-border bg-card">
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
                      <td className="px-2 py-2">
                        {column.nullable ? "Evet" : "Hayır"}
                      </td>
                      <td className="min-w-[220px] px-2 py-2">
                        {column.description ?? "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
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
      <div className="grid gap-2 md:grid-cols-3">
        <CandidateObjectSummary title="İstek" value={api.request} />
        <CandidateObjectSummary title="Başarılı yanıt" value={api.successResponse} />
        <CandidateObjectSummary title="Hata yanıtı" value={api.errorResponse} />
      </div>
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

/**
 * Brief kutusu (problem / görev / beklenen çıktı).
 *
 * Üçü eskiden birbirinin AYNISIYDI: aynı kenarlık, aynı gri etiket, aynı
 * gövde. Aday hangisinin "bozuk olan", hangisinin "senden istenen" olduğunu
 * ancak başlığı okuyarak anlıyordu. Artık her birinin sabit bir kimliği var:
 * üstte aksan rengiyle çizgi, ikon ve etiket. Renk + ikon + kelime = üç kanal.
 */
function BriefMiniCard({
  title,
  value,
  items,
  identity,
}: {
  title: string;
  value?: string;
  /** Verilirse madde listesi olarak basılır (virgülle birleştirilmiş uzun
   *  satır yerine — "beklenen çıktı" tam olarak böyle okunmaz hâldeydi). */
  items?: string[];
  /** Brief üçlüsü dışındaki kullanımlar (görsel önizleme panelleri) kimlik
   *  vermez; onlar nötr kalır — renk kimliği yalnız brief'te anlam taşısın. */
  identity?: { toneKey: ToneKey; icon: LucideIcon };
}) {
  const list = items?.filter((item) => item.trim());
  if (!value?.trim() && !list?.length) return null;
  const t = tone(identity?.toneKey ?? "neutral");
  const Icon = identity?.icon ?? FileText;

  return (
    /*
     * Brief kutusu.
     *
     * Derinlik NÖTR yüzey basamağıyla (`RAISED_SURFACE`), anlam AKSANLA
     * (üst çubuk + ikon + etiket). Önceki denemede kartın zemini de aksan
     * rengiyle yıkanıyordu; kabuk da tonluydu ve iki yarı saydam renk üst
     * üste binince ortaya çamur çıkıyordu. Artık üç kardeş kart birbirinden
     * ÇUBUK ve İKON rengiyle ayrılıyor, panelden ise TON basamağıyla.
     */
    <div
      className={cn(
        "relative overflow-hidden rounded-xl p-4 pt-5",
        RAISED_SURFACE
      )}
    >
      <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1", t.bar)} />
      <div className="flex items-center gap-2 pt-1">
        <span
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-md",
            t.chip
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <p
          className={cn(
            "text-tiny-semibold uppercase tracking-[0.1em]",
            t.label
          )}
        >
          {title}
        </p>
      </div>

      {list?.length ? (
        <ul className="mt-3 space-y-1.5">
          {list.map((item) => (
            <li key={item} className="flex gap-2 text-b3 text-foreground">
              <span
                aria-hidden
                className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", t.bar)}
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-b3 text-foreground">{value}</p>
      )}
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
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/50" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function cleanCandidateTextContent(value: string) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  if (/^(null|undefined|n\/a|na|empty|unavailable|candidate_hidden)$/i.test(trimmed)) {
    return "";
  }
  if (/^\{[\s\S]*\}$/.test(trimmed) || /^\[[\s\S]*\]$/.test(trimmed)) {
    return "";
  }
  return trimmed;
}

function CandidateObjectSummary({
  title,
  value,
}: {
  title: string;
  value: unknown;
}) {
  const rows = objectSummaryRows(value);
  if (!rows.length) return null;
  return (
    <div className="rounded-md border border-border bg-muted/20 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <dl className="mt-2 space-y-1 text-xs leading-relaxed">
        {rows.slice(0, 6).map(([key, rowValue]) => (
          <div key={key} className="grid grid-cols-[90px_minmax(0,1fr)] gap-2">
            <dt className="truncate font-medium text-muted-foreground">{key}</dt>
            <dd className="break-words text-foreground/85">{rowValue}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function objectSummaryRows(value: unknown): Array<[string, string]> {
  if (!value) return [];
  if (typeof value === "string") {
    const cleaned = cleanCandidateTextContent(value);
    return cleaned ? [["Değer", cleaned]] : [];
  }
  if (typeof value !== "object") return [["Değer", String(value)]];
  return Object.entries(value as Record<string, unknown>)
    .map(([key, item]) => [key, compactObjectValue(item)] as [string, string])
    .filter(([, item]) => Boolean(item.trim()));
}

function compactObjectValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return value
      .map(compactObjectValue)
      .filter(Boolean)
      .slice(0, 4)
      .join(", ");
  }
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .slice(0, 4)
      .map(([key, item]) => `${key}: ${compactObjectValue(item)}`)
      .join("; ");
  }
  return String(value);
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
        platform?: string;
        currentBehavior: string;
        issue?: string;
        userImpact?: string;
        designDecisionNeeded?: string;
      }>;
    }
  | {
      kind: "component_audit";
      componentName: string;
      currentVariants: string[];
      inconsistency?: string;
      designSystemDecision?: string;
      accessibilityImpact?: string;
      reuseRule?: string;
    }
  | {
      kind: "accessibility_issue_cards";
      issues: Array<{
        issue?: string;
        affectedScreen?: string;
        evidence?: string;
        userImpact?: string;
        proposedFix?: string;
        severity?: string;
      }>;
    }
  | {
      kind: "decision_board";
      decision?: string;
      options: string[];
      tradeOffs: string[];
      recommendedDirection?: string;
      rationale?: string;
    };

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

export function FocusedQuestionModal({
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
  const stage = buildQuestionStage(index, fieldCount);
  const section = dataPack?.answerSections.find((item) => item.title === label);
  const effectivePolicy = resolveEffectiveRequiredSections(
    dataPack?.answerSections ?? []
  );
  const effectiveSection = section
    ? {
        ...section,
        required:
          effectivePolicy.sections.find(
            (policy) => policy.sectionId === section.id
          )?.effectiveRequired ?? false,
      }
    : undefined;
  const sectionTitle = sourceOfTruthSectionTitle(label, section);
  const focusText = sourceOfTruthSectionPrompt(section);
  const materialResolution =
    section && dataPack
      ? resolveCandidateQuestionMaterials(section, dataPack)
      : { artifacts: [], missingArtifactCount: 0 };
  const placeholder = buildQuestionPlaceholder();
  const reduce = useReducedMotion();

  React.useEffect(() => {
    textareaRef.current?.focus();
  }, [label]);

  React.useEffect(() => {
    if (!section) return;
    reportMissingCandidateQuestionMaterials(
      section.id,
      materialResolution.missingArtifactCount
    );
  }, [materialResolution.missingArtifactCount, section]);

  return (
    /*
     * Odak penceresi. Aday burada tek bir soruya cevap yazıyor — açılış
     * hareketi bilinçli olarak "yerinden büyüyen" değil "aşağıdan yükselen":
     * odak bir üst katmana taşındığı hissini veriyor ve kartın altında kalan
     * listeyi kaybetmiyor.
     */
    <motion.div
      data-testid="answer-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${index + 1}. soru cevabı`}
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduce ? undefined : { opacity: 0 }}
      transition={{ duration: 0.2 }}
      onKeyDown={(event) => {
        if (!shouldHandleCandidateModalShortcut(event.key, event.target)) return;
        if (event.key === "Escape") onClose();
      }}
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <motion.div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-card border border-border bg-surface-overlay shadow-elevated"
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? undefined : { opacity: 0, y: 16, scale: 0.985 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-sky-100 bg-sky-50/70 p-5 dark:border-sky-900/50 dark:bg-sky-950/40">
          <div className="min-w-0">
            <p className="text-b4-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
              Soru {index + 1} / {fieldCount} · {stage.stage}
            </p>
            <h2 className="mt-1 font-display text-h6 leading-tight text-foreground">
              {sectionTitle}
            </h2>
            <p className="mt-1 text-b3 text-muted-foreground">
              {stage.subline}
            </p>
            {/* Soru içi ilerleme: pencerede kaybolmasın, kaçıncı sorudayız
                başlıkta yazıyor ama çubuk onu bir bakışta veriyor. */}
            <div
              aria-hidden
              className="mt-3 h-1 w-40 overflow-hidden rounded-full bg-sky-200/70 dark:bg-sky-900/60"
            >
              <motion.div
                className="h-full rounded-full bg-sky-600 dark:bg-sky-400"
                initial={false}
                animate={{ width: `${((index + 1) / fieldCount) * 100}%` }}
                transition={
                  reduce ? { duration: 0 } : { duration: 0.4, ease: [0.16, 1, 0.3, 1] }
                }
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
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
                      {part}
                    </Badge>
                  ))}
                  {usesSqlAnswer(section) && (
                    <Badge className="bg-foreground text-background hover:bg-foreground">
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
              title="Bu bölümde odaklan"
              variant="focus"
              icon={<Sparkles className="h-4 w-4" />}
            >
              <p className="text-sm leading-relaxed text-foreground">
                {focusText}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Bu bölümde cevaplayacağın konu: {sectionTitle}
              </p>
            </BriefSection>

            <div className="space-y-2">
              <Label htmlFor="focused-question-answer">Cevabını yaz</Label>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {section
                  ? responseModeGuidance(section)
                  : "Kısa ama kanıtlı yaz. Hangi kanıta bakacağını ve kararını nasıl vereceğini anlatman yeterli."}
              </p>
              {effectiveSection ? (
                <ResponseModeEditor
                  section={effectiveSection}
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

        <div className="flex flex-col-reverse gap-2 border-t border-border bg-card/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            data-testid="answer-close"
          >
            Kapat
          </Button>
          <Button
            type="button"
            className="gap-1.5"
            onClick={hasNext ? onNext : onClose}
          >
            {hasNext ? "Sonraki adıma geç" : "Yanıtları gözden geçir"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </motion.div>
    </motion.div>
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

  if (isScenarioAnswerSingleTextMode(section.responseMode)) {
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
    symptoms: "border-border bg-muted/70",
    focus: "border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40",
  }[variant];
  const iconClassName = {
    default: "bg-muted text-muted-foreground",
    expectation: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300",
    problem: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300",
    symptoms: "bg-muted text-foreground",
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

function buildQuestionStage(index: number, fieldCount: number) {
  return {
    stage: index === fieldCount - 1 ? "Kapanış" : "Cevap bölümü",
    subline: "Yanıtını çalışma paketindeki materyallere dayandır.",
  };
}

export function dataPackMaterialReferences(
  section: ScenarioDataPackV1["answerSections"][number],
  dataPack: ScenarioDataPackV1
) {
  return resolveCandidateQuestionMaterials(section, dataPack).artifacts.map(
    candidateArtifactMaterialLabel
  );
}

export function resolveCandidateQuestionMaterials(
  section: ScenarioDataPackV1["answerSections"][number],
  dataPack: ScenarioDataPackV1
) {
  const visibleArtifactsById = new Map(
    candidateVisibleArtifacts(dataPack).map((artifact) => [artifact.id, artifact])
  );
  const artifacts: ScenarioDataPackV1["artifacts"] = [];
  let missingArtifactCount = 0;

  for (const artifactId of section.relevantArtifactIds) {
    const artifact = visibleArtifactsById.get(artifactId);
    if (artifact) {
      artifacts.push(artifact);
    } else {
      missingArtifactCount += 1;
    }
  }

  return { artifacts, missingArtifactCount };
}

export function reportMissingCandidateQuestionMaterials(
  answerSectionId: string,
  missingArtifactCount: number,
  warn: (message: string, context: Record<string, unknown>) => void = console.warn
) {
  if (process.env.NODE_ENV === "production" || missingArtifactCount < 1) return;
  warn("Some question materials are unavailable in the candidate package.", {
    answerSectionId,
    missingArtifactCount,
  });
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

function responseModeGuidance(section: ScenarioAnswerSection) {
  const parts = expectedResponsePartLabels(section).slice(0, 6);
  if (parts.length > 0) {
    return `Yanıtını beklenen parçalara göre yapılandır: ${parts.join(", ")}.`;
  }
  return "Yanıtını verilen materyale ve bölüm yönergesine göre yapılandır.";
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

export function responseModeParts(
  section: ScenarioDataPackV1["answerSections"][number]
): ResponseModePart[] {
  const expectedParts = responsePartsFromExpectedParts(section);
  if (expectedParts.length) return withoutResponseModePlaceholders(expectedParts);

  const modeParts = responseModeSpecificParts(section);
  if (modeParts.length) return withoutResponseModePlaceholders(modeParts);

  return withoutResponseModePlaceholders([genericAnswerPart(section)]);
}

function withoutResponseModePlaceholders(parts: ResponseModePart[]) {
  return parts.map((part) => ({ ...part, placeholder: "" }));
}

function responseModeSpecificParts(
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
            : "Materyaldeki ilgili input, query veya request alanlarını yaz.",
          testId: "answer-api-input",
        },
        {
          id: "success_response",
          label: "Başarılı response",
          required: section.required,
          placeholder: isGeospatialFrontendSection(section)
            ? "{ layers, measurementPoints, terrainProfile, stale, partial }"
            : "{ materyaldeki başarı response alanları }",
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
          placeholder: "Örn. Materyaldeki risk için beklenen davranışı doğrula",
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
          placeholder: "Beklenen davranışı verilen materyale göre yaz.",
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
      return [];
  }
}

function genericAnswerPart(
  section: ScenarioDataPackV1["answerSections"][number]
): ResponseModePart {
  return {
    id: "answer",
    label: "Yanıtın",
    required: section.required,
    placeholder: "Yanıtını verilen materyal ve bölüm yönergesine göre yaz.",
    testId: "answer-text-editor",
  };
}

function isAiEvaluationResponseMode(
  responseMode: ScenarioDataPackV1["answerSections"][number]["responseMode"]
) {
  return [
    "issue_evidence_recommendation",
    "conversation_annotation",
    "response_quality_review",
    "safety_bias_review",
    "prompt_rewrite_with_rationale",
    "rubric_review",
  ].includes(responseMode);
}

function responsePartsFromExpectedParts(
  section: ScenarioDataPackV1["answerSections"][number]
): ResponseModePart[] {
  const seen = new Set<string>();
  return section.expectedResponseParts
    .map((part) => String(part).trim())
    .filter((part) => {
      const key = part.toLocaleLowerCase("tr-TR");
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((part, index) => {
      return {
        id: answerPartFieldId(part, index),
        label: part,
        required: section.required,
        placeholder: "",
        testId: "answer-text-editor",
        monospace: isCodeLikeExpectedPart(part),
      };
    });
}

function answerPartFieldId(part: string, index: number) {
  return scenarioAnswerPartId(part, index);
}

function isCodeLikeExpectedPart(part: string) {
  return /sql|code|kod|pseudo|json|schema|api|endpoint|typescript|javascript/i.test(part);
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

export function parseStructuredAnswer(value: string, parts: ResponseModePart[]) {
  const result: Record<string, string> = {};
  if (!value.trim()) return result;
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    const next = parts[index + 1];
    const start = new RegExp(
      `^### ${escapeRegExp(part.label)}[^\\S\\r\\n]*$`,
      "im"
    );
    const startMatch = value.match(start);
    if (!startMatch || startMatch.index === undefined) continue;
    const contentStart = startMatch.index + startMatch[0].length;
    const remaining = value.slice(contentStart);
    const endMatch = next
      ? remaining.match(
          new RegExp(
            `\\n### ${escapeRegExp(next.label)}[^\\S\\r\\n]*$`,
            "im"
          )
        )
      : null;
    let content = endMatch && endMatch.index !== undefined
      ? remaining.slice(0, endMatch.index)
      : remaining;
    if (content.startsWith("\n")) content = content.slice(1);
    if (endMatch && content.endsWith("\n")) content = content.slice(0, -1);
    result[part.id] = content;
  }
  if (Object.keys(result).length === 0 && parts[0]) {
    result[parts[0].id] = value;
  }
  return result;
}

export function composeStructuredAnswer(
  parts: ResponseModePart[],
  values: Record<string, string>
) {
  return parts
    .map((part) => {
      const value = values[part.id] ?? "";
      return value ? `### ${part.label}\n${value}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

const EDITABLE_KEYBOARD_TARGET_SELECTOR = [
  "input",
  "textarea",
  "select",
  '[contenteditable]:not([contenteditable="false"])',
  '[role="textbox"]',
  '[role="combobox"]',
  '[data-keyboard-editable="true"]',
  "[data-code-editor]",
  ".monaco-editor",
  ".CodeMirror",
].join(",");

export function isEditableKeyboardTarget(target: EventTarget | null) {
  if (!target) return false;
  const candidate = target as EventTarget & {
    closest?: (selector: string) => Element | null;
    parentElement?: { closest?: (selector: string) => Element | null } | null;
  };
  const element =
    typeof candidate.closest === "function" ? candidate : candidate.parentElement;
  if (!element || typeof element.closest !== "function") return false;
  return Boolean(element.closest(EDITABLE_KEYBOARD_TARGET_SELECTOR));
}

export function shouldHandleCandidateModalShortcut(
  key: string,
  target: EventTarget | null
) {
  if (key === "Escape") return true;
  return !isEditableKeyboardTarget(target);
}

export function buildCandidateScenarioAnswerSubmissions(
  sections: ReadonlyArray<ScenarioAnswerSection>,
  answers: Readonly<Record<string, string>>
): ScenarioAnswerSubmission[] {
  return sections.map((section) =>
    candidateScenarioAnswerSubmission(section, answers[section.title] ?? "")
  );
}

function candidateScenarioAnswerSubmission(
  section: ScenarioAnswerSection,
  value: string
): ScenarioAnswerSubmission {
  if (isScenarioAnswerSingleTextMode(section.responseMode)) {
    return {
      answerSectionId: section.id,
      label: section.title,
      value,
      parts: {},
    };
  }

  const partDefinitions = responseModeParts(section);
  const parsedParts = parseStructuredAnswer(value, partDefinitions);
  return {
    answerSectionId: section.id,
    label: section.title,
    value,
    parts: Object.fromEntries(
      partDefinitions.map((part) => [part.id, parsedParts[part.id] ?? ""])
    ),
  };
}

function isScenarioAnswerComplete(
  section: ScenarioAnswerSection | undefined,
  value: string
) {
  if (!section) return value.trim().length > 0;
  return validateScenarioAnswerSection(
    section,
    candidateScenarioAnswerSubmission(section, value)
  ).complete;
}

function scenarioAnswerWarning(
  value: string,
  section: ScenarioDataPackV1["answerSections"][number] | undefined,
  effectiveRequired = section?.required === true
) {
  if (section) {
    const validation = validateScenarioAnswerSection(
      section,
      candidateScenarioAnswerSubmission(section, value),
      { effectiveRequired }
    );
    if (effectiveRequired && !validation.complete) {
      return "Bu bölüm zorunlu. Başvuruyu göndermeden önce beklenen parçaları doldurun; taslağı yine de kaydedebilirsiniz.";
    }
  }
  return answerQualityWarning(value, "scenario");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildQuestionPlaceholder() {
  return "";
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
  const reduce = useReducedMotion();

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kod / pseudo-code ile çözümünü destekle"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduce ? undefined : { opacity: 0 }}
      transition={{ duration: 0.2 }}
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onCancel();
      }}
    >
      <motion.div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-card border border-border bg-surface-overlay shadow-elevated"
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? undefined : { opacity: 0, y: 16, scale: 0.985 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border p-4">
          <div>
            <h2 className="font-display text-h7">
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
            className="gap-1.5 text-destructive hover:text-destructive"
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
      </motion.div>
    </motion.div>
  );
}

function ChecklistItem({ done, label }: { done: boolean; label: string }) {
  return (
    <div className="flex items-start gap-2 text-xs">
      <span
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
          done
            ? "border-emerald-600 bg-emerald-600 text-white"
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
    <StepPanel
      stepKey="ownership"
      icon={ShieldCheck}
      title={isSeniorReview ? "Kararı sahiplenme" : "Çözümü sahiplenme"}
      description={
        isSeniorReview
          ? "Review kararınızı canlı ekip ortamında nasıl sahipleneceğinizi kendi cümlelerinizle anlatın."
          : "Çözümünüzü gerçekten nasıl düşündüğünüzü kendi cümlelerinizle anlatın."
      }
      intro={
        <div className="flex gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <p className="text-b3 text-foreground">
            {isSeniorReview
              ? "Bu bir kompozisyon alanı değildir. Feedback’i hangi kanıtla verdiğinizi, riski nasıl düşündüğünüzü ve ekip standardını nasıl güçlendireceğinizi kısa, net ve kanıt odaklı anlatmanız yeterli."
              : "Burada mükemmel cevap aranmıyor. Teknik kararınızı hangi kanıtla verdiğinizi ve riski nasıl düşündüğünüzü anlatmanız yeterli."}
          </p>
        </div>
      }
    >
      {questions.map((question, index) => {
        const value = answers[question] ?? "";
        return (
          <QuestionBlock
            key={question}
            index={index}
            question={question}
            hint={ownershipHint(question, index)}
            value={value}
            warning={answerQualityWarning(value, "follow_up") || undefined}
          >
            <Textarea
              className="min-h-[120px]"
              value={value}
              placeholder="Kısa ve somut yazabilirsiniz."
              onChange={(e) => onAnswer(question, e.target.value)}
            />
          </QuestionBlock>
        );
      })}

      {/* AI kullanımı ayrı bir katman: soru değil, beyan. Kimliği de ayrı —
          soruların yeşil/gri ritmine karışmasın. */}
      <div className="rounded-xl border border-fuchsia-200 bg-fuchsia-50/40 p-4 dark:border-fuchsia-900/60 dark:bg-fuchsia-950/25 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-300">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-b2-semibold text-foreground">
              Yapay zekâ kullanımı
            </p>
            <p className="mt-1 text-b4 text-muted-foreground">
              {isSeniorReview
                ? "Serbesttir. Önemli olan, teknik kararı ve feedback’i kendi liderlik yaklaşımınızla açıklayabilmeniz."
                : "Serbesttir. Önemli olan çözümü kendi cümlelerinizle açıklayabilmeniz ve teknik kararlarınızı sahiplenebilmeniz."}
            </p>
          </div>
        </div>
        <div className="mt-4">
          <Field label="Bu cevabı hazırlarken yapay zekâ kullandınız mı? Kullandıysanız nasıl destek aldınız?">
            <Textarea
              className="min-h-[90px]"
              value={aiUsage}
              placeholder="Örn. Alternatif yaklaşımları karşılaştırmak için destek aldım; final kararı kendi analizimle verdim."
              onChange={(e) => onAiUsage(e.target.value)}
            />
          </Field>
        </div>
      </div>
    </StepPanel>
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
          <div className="rounded-lg border border-border bg-muted/60 p-3 text-sm leading-relaxed">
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
    <StepPanel
      stepKey="github"
      icon={Github}
      title={
        isSeniorReview
          ? "GitHub / proje / teknik karar kanıtı"
          : "GitHub / proje kanıtı"
      }
      description={
        isSeniorReview
          ? "Repo paylaşmanız zorunlu değildir. Senior değerlendirmede açık kaynak proje kadar, kapalı şirket projelerinde aldığınız teknik kararları da anlatmanız değerlidir."
          : "Repo otomatik analiz edilmeyebilir. Kısa proje notu, hangi bölümde katkınız olduğunu anlamamıza yardımcı olur."
      }
      intro={
        <p className="flex items-center gap-2 text-b4 text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0" />
          Bu adım tamamen opsiyoneldir; boş bırakıp devam edebilirsiniz.
        </p>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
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
        <HintPanel
          title="Kısa notta şunlara değinebilirsiniz"
          items={
            isSeniorReview
              ? [
                  "Hangi teknik kararı veya sistemi yönettiniz?",
                  "Servis state, veri modeli, event akışı, incident, migration veya review tarafında rolünüz neydi?",
                  "Ekibe veya ürüne etkisi ne oldu?",
                  "Bu senaryoyla nasıl ilişkili?",
                ]
              : [
                  "Bu projede hangi bölümlere katkı verdiniz?",
                  "API, state, dashboard, veri modeli veya test tarafında ne yaptınız?",
                  "Bu rol/senaryoyla nasıl ilişkili?",
                ]
          }
        />
      </div>
    </StepPanel>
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
    <StepPanel
      stepKey="motivation"
      icon={Flame}
      title="Motivasyon"
      description="Bu rol ve senaryo bağlamı neden sizin için uygun?"
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-2">
          <Textarea
            className="min-h-[170px]"
            value={value}
            placeholder="Kısa, profesyonel bir not yazabilirsiniz."
            onChange={(e) => onChange(e.target.value)}
          />
          <div className="flex items-center justify-between gap-3">
            {motivationWarning ? (
              <p className="text-b4-medium text-amber-700 dark:text-amber-300">
                {motivationWarning}
              </p>
            ) : (
              <span />
            )}
            <span className="shrink-0 text-b4 tabular-nums text-muted-foreground">
              {value.trim().length} karakter
            </span>
          </div>
        </div>

        <HintPanel
          title="Şunlara değinebilirsiniz"
          items={[
            "Bu rol neden size uygun?",
            "Bu senaryodaki problem neden ilginizi çekti?",
            "Daha önce benzer bir ürün/teknik problemle nasıl ilgilendiniz?",
          ]}
        />
      </div>
    </StepPanel>
  );
}

/**
 * Yardımcı ipucu paneli. Eskiden her adımda ayrı ayrı yazılmış gri bir kutuydu
 * (`bg-muted/25` + `font-semibold` + `<ul>`); üçü de birbirinden hafifçe
 * farklıydı. Tek bileşene alındı ve kimliği verildi: aday "bu bir soru değil,
 * yardım" ayrımını renkten yapıyor.
 */
function HintPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <aside className="h-fit rounded-xl border border-sky-200 bg-sky-50/50 p-4 dark:border-sky-900/60 dark:bg-sky-950/30">
      <p className="flex items-center gap-2 text-b3-semibold text-sky-900 dark:text-sky-200">
        <Lightbulb className="h-4 w-4" />
        {title}
      </p>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-b4 text-foreground">
            <span
              aria-hidden
              className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-500"
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </aside>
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
    <StepPanel
      stepKey="workstyle"
      icon={Users}
      title={isSeniorReview ? "Teknik karar eğilimi" : "Çalışma tarzı"}
      description={
        isSeniorReview
          ? "Doğru veya yanlış cevap yok. İki uç da profesyonel senior çalışma eğilimidir; size en yakın davranışı seçin."
          : "Doğru veya yanlış cevap yok. 1 ve 5 farklı ama makul çalışma tercihlerini gösterir; size en yakın noktayı seçin."
      }
    >
      {questions.map((question, index) => {
        const selected = answers[question.id];
        return (
          <div
            key={question.id}
            className={cn(
              "relative overflow-hidden rounded-xl border p-4 transition-colors duration-300 sm:p-5",
              selected
                ? "border-orange-200 bg-orange-50/30 dark:border-orange-900/60 dark:bg-orange-950/20"
                : "border-border"
            )}
          >
            <span
              aria-hidden
              className={cn(
                "absolute inset-y-0 left-0 w-1 transition-colors duration-500",
                selected ? "bg-orange-500" : "bg-border"
              )}
            />
            <div className="flex items-start gap-3 pl-1">
              <span
                className={cn(
                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-tiny-semibold tabular-nums transition-colors duration-300",
                  selected
                    ? "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {selected ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <p className="text-b2-medium text-foreground">
                {question.question}
              </p>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
              <p className="text-b4 text-muted-foreground md:text-right">
                {question.leftLabel}
              </p>
              <div
                role="radiogroup"
                aria-label={question.question}
                className="flex justify-center gap-2"
              >
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected === value}
                    onClick={() => onAnswer(question.id, value)}
                    className={cn(
                      "h-10 w-10 rounded-full border text-b3-medium tabular-nums transition-all duration-200",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      selected === value
                        ? "scale-110 border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground motion-safe:hover:scale-105"
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <p className="text-b4 text-muted-foreground">
                {question.rightLabel}
              </p>
            </div>
          </div>
        );
      })}
    </StepPanel>
  );
}

function CompleteStep({
  scenarioPackage,
  state,
  answerFields,
  followUps,
  submission,
  scenarioSubmissionReadiness,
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
  scenarioSubmissionReadiness: ScenarioSubmissionReadiness;
  isSeniorReview?: boolean;
  workStyleQuestionCount: number;
  englishQuestions: EnglishRoleFitQuestion[];
}) {
  const completedScenarioAnswers = scenarioPackage.assessment
    ? scenarioSubmissionReadiness.completedRequiredSectionCount
    : answerFields.filter((field) => state.scenarioAnswers[field]?.trim()).length;
  const scenarioAnswerTotal = scenarioPackage.assessment
    ? scenarioSubmissionReadiness.requiredSectionCount
    : answerFields.length;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tamamla</CardTitle>
        <CardDescription>
          Başvurun gönderilmeden önce kısa bir kontrol.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <SummaryRow label="Firma" value={scenarioPackage.job.companyName} />
        <SummaryRow label="İlan" value={scenarioPackage.job.title} />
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
            companyName: scenarioPackage.job.companyName,
            roleTitle: scenarioPackage.job.title,
            roleFamily: scenarioPackage.job.roleFamily,
            seniority: scenarioPackage.job.seniority,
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
                  className="inline-flex h-8 items-center rounded-full border border-emerald-600 bg-card px-3 text-b4-medium text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-emerald-700 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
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

export function scenarioAnswerStatus(
  value: string,
  section?: ScenarioDataPackV1["answerSections"][number]
) {
  if (section) {
    const validation = validateScenarioAnswerSection(
      section,
      candidateScenarioAnswerSubmission(section, value)
    );
    if (validation.complete) return "Tamamlandı";
    if (validation.hasContent) return "Taslak var";
    return "Cevaplanmadı";
  }
  const length = value.trim().length;
  if (length >= 30) return "Tamamlandı";
  if (length > 0) return "Taslak var";
  return "Cevaplanmadı";
}

function helperForAnswerField(section?: ScenarioAnswerSection) {
  const prompt = section?.prompt?.trim();
  if (prompt) return compactCandidateInstruction(prompt);

  if (section) {
    const parts = expectedResponsePartLabels(section).slice(0, 4);
    if (parts.length > 0) {
      return `Beklenen parçalar: ${parts.join(", ")}.`;
    }
  }
  return SECTION_HELPER_FALLBACK;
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
    if (dataPack) {
      return dataPack.answerSections.length > 0;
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

export function ScenarioPackageUnavailableState() {
  return (
    <main className="app-canvas min-h-screen px-4 py-10 text-foreground">
      <Card className="mx-auto max-w-2xl border-amber-200 bg-card dark:border-amber-900/50">
        <CardHeader>
          <Badge className="w-fit border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
            Paket hazırlanıyor
          </Badge>
          <CardTitle>Değerlendirme paketi henüz hazır değil</CardTitle>
          <CardDescription>
            Bu teknik senaryo kalite kontrolünden geçemediği için adaya
            açılmadı. Firma paketi tekrar oluşturduğunda bu ekran
            güncellenecek.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-b3 text-muted-foreground">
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
  return buildApplicationStepMeta(isSeniorReview, englishEnabled).map(
    (item) => item.label
  );
}

/**
 * Adımların etiketi + ikonu + tek cümlelik açıklaması.
 *
 * İkon burada, etiketin yanında duruyor çünkü adayın "neredeyim" sorusuna en
 * hızlı cevabı veren şey metin değil biçim: dokuz adımlık bir listede göz
 * önce simgeyi yakalar. Açıklama satırı da aynı işi yapıyor — adım adı
 * ("Sahiplenme") tek başına ne yapılacağını söylemiyor.
 */
function buildApplicationStepMeta(
  isSeniorReview: boolean,
  englishEnabled: boolean
): Array<{ label: string; icon: LucideIcon; hint: string }> {
  return [
    { label: "Profil", icon: UserRound, hint: "Sana nasıl ulaşacağız" },
    {
      label: "Yetenekler",
      icon: ListChecks,
      hint: "Hangi alanlarda güçlüsün",
    },
    {
      label: isSeniorReview ? "Senior İnceleme" : "Senaryo",
      icon: Puzzle,
      hint: "Asıl iş burada",
    },
    ...(englishEnabled
      ? [
          {
            label: "İngilizce Rol Uyumu",
            icon: Languages,
            hint: "Kısa teknik İngilizce",
          },
        ]
      : []),
    {
      label: isSeniorReview ? "Kararı Sahiplenme" : "Sahiplenme",
      icon: ShieldCheck,
      hint: "Kararının arkasında durman",
    },
    { label: "GitHub", icon: Github, hint: "Varsa kod örneklerin" },
    { label: "Motivasyon", icon: Flame, hint: "Neden bu rol" },
    {
      label: isSeniorReview ? "Teknik Karar Eğilimi" : "Çalışma Tarzı",
      icon: Users,
      hint: "Ekiple nasıl çalışırsın",
    },
    { label: "Tamamlama", icon: CheckCircle2, hint: "Gözden geçir ve gönder" },
  ];
}

function normalizeOptionalUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const DEFAULT_SUBMISSION_ERROR =
  "Başvuru gönderilirken bir sorun oluştu. Lütfen bilgileri kontrol edip tekrar deneyin.";

export function scenarioAnswerSubmissionBlockMessage(
  readiness: ScenarioSubmissionReadiness
) {
  if (!readiness.contractValid || readiness.requiredSectionCount === 0) {
    return "Değerlendirme cevap bölümleri yüklenemedi. Lütfen sayfayı yenileyip tekrar deneyin.";
  }
  const remainingRequiredSections = Math.max(
    0,
    readiness.requiredSectionCount - readiness.completedRequiredSectionCount
  );
  if (remainingRequiredSections > 0) {
    return `Değerlendirmeyi göndermek için ${remainingRequiredSections} zorunlu bölüm daha tamamlanmalı.`;
  }
  return "Değerlendirme cevapları doğrulanamadı. Lütfen cevaplarını kontrol edip tekrar deneyin.";
}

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
