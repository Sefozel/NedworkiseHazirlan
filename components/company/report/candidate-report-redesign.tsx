import {
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronDown,
  FileText,
  Fingerprint,
  Github,
  HelpCircle,
  Languages,
  Layers,
  Mail,
  MessageSquareText,
  Mic2,
  Phone,
  Radar,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import type * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ReportActions } from "@/components/company/report/report-actions";
import { cn } from "@/lib/utils";
import {
  toneSurface,
  toneText,
  segmentTone,
  categoryStyles,
  CATEGORY_SEQUENCE,
  scoreTier,
} from "@/components/company/report/report-theme";
import {
  listPriorityLabel,
  interviewActionLabel,
  priorityVariant,
  actionVariant,
  scoreTone,
  scoreLevelLabel,
  confidenceTone,
  confidenceBadge,
  scoreBarColor,
  clampScore,
} from "@/components/company/report/report-format";
import {
  dedupeByLabel,
  dedupeStrings,
  limitSentences,
  compactSummary,
  compactPublicText,
  publicCopy,
  compactInterviewQuestion,
  compactEvidenceList,
  compactEvidenceLabel,
  normalizeDisplayText,
} from "@/components/company/report/report-text";
import {
  PRIMARY_INTERVIEW_QUESTION_COUNT,
  TARGET_INTERVIEW_QUESTION_COUNT,
  MAX_DECISION_ROADMAP_STEPS,
} from "@/components/company/report/report-types";
import {
  QuestionSignalBadges,
  SimpleList,
  DetailText,
  CompactFact,
} from "@/components/company/report/report-ui";
import type {
  CandidateReportRedesignProps,
  CandidateReportViewMode,
  ScoreBar,
  ScoreStatus,
  ScoreMapItem,
  DecisionBadgeModel,
  ThirtySecondDecisionSummaryModel,
  DecisionIndicatorModel,
  ProfileFitSummaryModel,
  DecisionRoadmapStep,
  InterviewQuestionCategory,
  QuestionCardModel,
  QuestionContext,
  SkillAreaScoreRow,
} from "@/components/company/report/report-types";
export type {
  CandidateReportViewMode,
  DecisionBadgeModel,
  QuestionCardModel,
} from "@/components/company/report/report-types";
import {
  actionConsistencyNote,
  formatHumanReportForCompanyDisplay,
} from "@/lib/neda-human-report/display";
import {
  frontendSafeReplacement,
  isFrontendApiStateInterviewContext,
  sanitizeRoleSafeFirstVerificationPoint,
  sanitizeRoleSafeInterviewCards,
  sanitizeRoleSafeReportText,
  sanitizeRoleSafeReportTexts,
  type RoleSafeInterviewContext,
} from "@/lib/neda-human-report/role-safe-interview-pack";
import type { SafeAiNarrativeDebugInfo } from "@/lib/neda-human-report/ai-narrative/debug";
import type {
  InterviewAction,
  ListPriority,
  NedaHumanReportLayerOutput,
} from "@/lib/neda-human-report/types";
import {
  buildCandidateEvidenceProfileSummary,
  type CandidateReferenceDisclosure,
  type CandidateReferenceDisclosureAudience,
} from "@/lib/candidate-evidence-profile";
import {
  CONFIDENCE_LABEL,
  SEGMENT_DESCRIPTION,
  SEGMENT_LABEL,
} from "@/lib/segments";
import { buildReportId, formatInitials } from "@/lib/report";
import type {
  CandidateApplication,
  CandidateReferenceSharingConsent,
  Evaluation,
  EvaluationSegment,
  EvidenceConfidence,
  ScenarioTemplate,
  SkillAreaEvaluation,
} from "@/types";






export function CandidateReportRedesign({
  candidate,
  scenarioTemplate,
  humanReport,
  aiNarrativeDebug,
  viewMode = "summary",
  reportBaseHref,
  referenceDetailAudience = "company",
}: CandidateReportRedesignProps) {
  const context = reportContext(candidate);
  const displayReport = humanReport
    ? formatHumanReportForCompanyDisplay(humanReport, context)
    : null;
  const technicalScore = resolveTechnicalPerformance(candidate.evaluation);
  const scoreItems = resolveScoreItems(candidate);
  const questions = buildQuestionCards(displayReport, candidate);
  const decisionSentence = buildDecisionSentence(displayReport, candidate);
  const decisionContextNote = buildDecisionContextNote(
    displayReport,
    candidate,
    technicalScore
  );
  const badges = buildDecisionBadges(displayReport, candidate, technicalScore);
  const openPoint =
    displayReport?.mainRisks[0] ??
    displayReport?.firstVerificationPoint ??
    candidate.evaluation.risks[0] ??
    "Görüşmede teknik kararların kanıt sırası doğrulanmalı.";
  const firstVerificationPoint = formatFirstVerificationPoint(
    displayReport,
    candidate,
    openPoint
  );
  const activeView = viewMode === "technical" ? "technical" : "summary";
  const resolvedReportBaseHref =
    reportBaseHref ?? `/company/candidate/${candidate.id}`;

  return (
    <div className="print-report space-y-6">
      <ReportAudienceModeTabs
        reportBaseHref={resolvedReportBaseHref}
        activeView={activeView}
      />

      {activeView === "technical" ? (
        <TechnicalReviewView
          candidate={candidate}
          report={displayReport}
          scenarioTemplate={scenarioTemplate}
          questions={questions}
          scoreItems={scoreItems}
          technicalScore={technicalScore}
          firstVerificationPoint={firstVerificationPoint}
        />
      ) : (
        <>
          <DecisionHeader
            candidate={candidate}
            report={displayReport}
            decisionSentence={decisionSentence}
            decisionContextNote={decisionContextNote}
            technicalScore={technicalScore}
            badges={badges}
            questions={questions}
            firstVerificationPoint={firstVerificationPoint}
            referenceDetailAudience={referenceDetailAudience}
          />

          <InterviewPrepKit
            candidate={candidate}
            questions={questions}
            firstVerificationPoint={firstVerificationPoint}
          />

          <TechnicalScorecardSection
            scoreItems={scoreItems}
            candidate={candidate}
            report={displayReport}
          />

          <AdditionalRoleSignals candidate={candidate} />

          <DetailedEvidenceVault
            report={displayReport}
            candidate={candidate}
            scenarioTemplate={scenarioTemplate}
          />
        </>
      )}

      {aiNarrativeDebug && <AiNarrativeDebugPanel debugInfo={aiNarrativeDebug} />}
    </div>
  );
}

function ReportAudienceModeTabs({
  reportBaseHref,
  activeView,
}: {
  reportBaseHref: string;
  activeView: CandidateReportViewMode;
}) {
  const itemClass = (view: CandidateReportViewMode) =>
    `rounded-lg px-3 py-2 text-sm font-semibold transition ${
      activeView === view
        ? "bg-foreground text-background shadow-sm"
        : "text-muted-foreground hover:bg-muted hover:text-foreground"
    }`;

  return (
    <div className="no-print flex flex-col gap-2 rounded-xl border border-border bg-card p-2 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex rounded-lg bg-muted/30 p-1">
        <Link
          href={buildCandidateReportViewHref(reportBaseHref, "summary")}
          className={itemClass("summary")}
        >
          Özet
        </Link>
        <Link
          href={buildCandidateReportViewHref(reportBaseHref, "technical")}
          className={itemClass("technical")}
        >
          Teknik İnceleme
        </Link>
      </div>
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        Özet hızlı karar için, Teknik İnceleme teknik ekip değerlendirmesi için hazırlanır.
      </p>
    </div>
  );
}

export function buildCandidateReportViewHref(
  reportBaseHref: string,
  view: CandidateReportViewMode
) {
  if (view === "summary") {
    return reportBaseHref;
  }

  return `${reportBaseHref}?view=technical`;
}

function TechnicalReviewView({
  candidate,
  report,
  scenarioTemplate,
  questions,
  scoreItems,
  technicalScore,
  firstVerificationPoint,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  scenarioTemplate: ScenarioTemplate;
  questions: QuestionCardModel[];
  scoreItems: ScoreMapItem[];
  technicalScore: number;
  firstVerificationPoint: string;
}) {
  return (
    <div className="space-y-6">
      <TechnicalReviewHeader
        candidate={candidate}
        report={report}
        technicalScore={technicalScore}
      />
      <TechnicalDecisionSummary
        candidate={candidate}
        report={report}
        firstVerificationPoint={firstVerificationPoint}
      />
      <TechnicalInterviewPack candidate={candidate} questions={questions} />
      <RawTechnicalAnswersSection candidate={candidate} />
      <TechnicalFollowUpSection candidate={candidate} />
      <EnglishRoleFitReportSection candidate={candidate} />
      <TechnicalGithubSection candidate={candidate} />
      <TechnicalSkillAreaScoresSection candidate={candidate} />
      <TechnicalSkillEvidenceSection
        candidate={candidate}
        scoreItems={scoreItems}
        scenarioTemplate={scenarioTemplate}
      />
      <TechnicalSignalAnalysisSection candidate={candidate} report={report} />
      <TechnicalVerificationNotesSection
        candidate={candidate}
        report={report}
        firstVerificationPoint={firstVerificationPoint}
      />
    </div>
  );
}

function TechnicalReviewHeader({
  candidate,
  report,
  technicalScore,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  technicalScore: number;
}) {
  const role = reportContext(candidate);
  const action = report?.finalRecommendation.interviewAction;
  return (
    <section className="print-section rounded-xl border border-border/70 bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-foreground text-sm font-semibold text-background">
            {formatInitials(candidate.fullName)}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Teknik İnceleme
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
              {candidate.fullName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {role.jobTitle}
              {role.companyName ? ` · ${role.companyName}` : ""}
              {role.seniority ? ` · ${role.seniority}` : ""}
            </p>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-4 lg:min-w-[520px]">
          <CompactFact label="Teknik" value={`${technicalScore}/100`} />
          <CompactFact label="Uygunluk" value={`${candidate.evaluation.overallFit}/100`} />
          <CompactFact label="Segment" value={`Segment ${candidate.evaluation.segment}`} />
          <CompactFact
            label="Aksiyon"
            value={action ? interviewActionLabel(action) : "Görüşmede Doğrula"}
          />
        </div>
      </div>
    </section>
  );
}

function TechnicalDecisionSummary({
  candidate,
  report,
  firstVerificationPoint,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  firstVerificationPoint: string;
}) {
  const supporting = buildTechnicalStrongSignals(candidate, report).slice(0, 3);
  const limiting = buildTechnicalOpenPoints(candidate, report).slice(0, 3);
  const reading =
    report?.humanSummary ??
    candidate.evaluation.summary ??
    "Adayın teknik cevabı mevcut kanıtlar üzerinden okunmalıdır.";
  const safeReading = sanitizeRoleSafeReportText(
    reading,
    buildRoleSafeInterviewContext(candidate)
  );
  const verificationFocus = compactTechnicalVerificationFocus(
    firstVerificationPoint,
    candidate,
    report
  );

  return (
    <ReportDetailGroup
      eyebrow="Teknik Özet"
      accent="blue"
      icon={Brain}
      title="Teknik Karar Özeti"
      description="Teknik ekip için adayın yazılı cevabından okunan ana sinyaller."
    >
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-3 md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Teknik Okuma
          </p>
          <p className="mt-2 text-sm leading-relaxed text-foreground">
            {compactPublicText(limitSentences(safeReading, 2), 360)}
          </p>
        </div>
        <SimpleList title="Güçlü teknik sinyaller" items={supporting} />
        <SimpleList title="Açılacak teknik noktalar" items={limiting} />
        <div className="rounded-lg border border-border bg-card p-3 md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            İlk Doğrulama Odağı
          </p>
          <p className="mt-2 text-sm leading-relaxed text-foreground">
            {verificationFocus}
          </p>
        </div>
      </div>
    </ReportDetailGroup>
  );
}

function TechnicalInterviewPack({
  candidate,
  questions,
}: {
  candidate: CandidateApplication;
  questions: QuestionCardModel[];
}) {
  const allQuestions = questions.slice(0, TARGET_INTERVIEW_QUESTION_COUNT);
  const missingTechnicalEvidence = hasMissingTechnicalEvidence(candidate.evaluation);
  return (
    <ReportDetailGroup
      eyebrow="Görüşme Paketi"
      accent="indigo"
      icon={MessageSquareText}
      title="Teknik Görüşme Paketi"
      description="Bu sorular adayın yazılı cevabı, follow-up cevapları ve doğrulanacak sinyallerinden türetildi."
      headerActions={
        <Badge variant="info" shape="pill">
          {allQuestions.length || 0}/{TARGET_INTERVIEW_QUESTION_COUNT} soru
        </Badge>
      }
    >
      {missingTechnicalEvidence && <MissingTechnicalEvidenceCallout />}
      {allQuestions.length ? (
        <div className="grid auto-rows-auto gap-3 lg:grid-cols-2">
          {allQuestions.map((question, index) => (
            <QuestionCard
              key={`${question.text}-${index}-technical`}
              question={question}
              index={index}
              featured={index < 3}
            />
          ))}
        </div>
      ) : (
        <EmptyTechnicalState text="Bu aday için mülakat sorusu bulunamadı." />
      )}
    </ReportDetailGroup>
  );
}

function RawTechnicalAnswersSection({ candidate }: { candidate: CandidateApplication }) {
  const answers = technicalAnswerSections(candidate);
  return (
    <ReportDetailGroup
      eyebrow="Ham Cevaplar"
      accent="teal"
      icon={FileText}
      title="Adayın Yazılı Teknik Cevapları"
      description="Teknik ekip adayın çözümü nasıl kurduğunu buradan okuyabilir."
    >
      <div className="grid gap-3 lg:grid-cols-2">
        {answers.map((answer) => (
          <RawAnswerCard key={answer.label} label={answer.label} value={answer.value} />
        ))}
      </div>
    </ReportDetailGroup>
  );
}

function RawAnswerCard({ label, value }: { label: string; value?: string }) {
  const isCode = /kod|pseudo|code/i.test(label);
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      {value?.trim() ? (
        isCode ? (
          <pre className="mt-2 max-h-[520px] overflow-auto whitespace-pre-wrap break-words rounded-md bg-foreground p-3 text-xs leading-relaxed text-background">
            {value}
          </pre>
        ) : (
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/85">
            {value}
          </p>
        )
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Bu bölüm boş bırakılmış.</p>
      )}
    </div>
  );
}

function TechnicalFollowUpSection({ candidate }: { candidate: CandidateApplication }) {
  const followUps = followUpAnswerSections(candidate);
  const ownershipScore = candidate.evaluation.scoreBreakdown.ownershipScore;
  return (
    <ReportDetailGroup
      eyebrow="Sahiplenme"
      accent="amber"
      icon={HelpCircle}
      title="Follow-up ve Karar Sahiplenme"
      description="Adayın teknik kararını kendi cümleleriyle nasıl savunduğu burada okunur."
      headerActions={
        <Badge
          variant={isOwnershipMeasured(candidate.evaluation) ? "info" : "muted"}
          shape="pill"
        >
          {isOwnershipMeasured(candidate.evaluation) && typeof ownershipScore === "number"
            ? `${clampScore(ownershipScore)}/100`
            : "Ölçülmedi"}
        </Badge>
      }
    >
      <div className="space-y-3">
        {followUps.length ? (
          followUps.map((answer) => (
            <RawAnswerCard key={answer.label} label={answer.label} value={answer.value} />
          ))
        ) : (
          <EmptyTechnicalState text="Follow-up cevabı bulunamadı; görüşmede canlı doğrulama önerilir." />
        )}
        {candidate.evaluation.ownershipSummary && (
          <p className="rounded-lg border border-border bg-card p-3 text-sm leading-relaxed text-muted-foreground">
            {publicCopy(candidate.evaluation.ownershipSummary)}
          </p>
        )}
      </div>
    </ReportDetailGroup>
  );
}

function EnglishRoleFitReportSection({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const english = candidate.evaluation.englishEvaluation;
  if (!english?.enabled) return null;
  const voiceMode =
    candidate.scenarioPackage?.englishRoleFit?.voiceInterviewLanguageMode ??
    candidate.scenarioPackage?.jobAnalysis?.voiceInterviewLanguageMode ??
    "TURKISH";
  const useCases = english.useCases.length
    ? english.useCases
    : candidate.scenarioPackage?.englishRoleFit?.useCases ?? [];

  return (
    <ReportDetailGroup
      eyebrow="Ek Rol Sinyali"
      accent="violet"
      icon={Languages}
      title="İngilizce Rol Uyumu"
      description={publicCopy(english.summary)}
      headerActions={
        <div className="grid min-w-[200px] grid-cols-2 gap-2 text-sm">
          <ReportMiniMetric label="English Fit" value={`${english.score}/100`} />
          <ReportMiniMetric
            label="Kanıt güveni"
            value={CONFIDENCE_LABEL[english.evidenceConfidence]}
          />
        </div>
      }
    >
      <div className="grid gap-3 md:grid-cols-3">
        <ReportMiniMetric
          label="Kullanım amacı"
          value={useCases.length ? useCases.join(", ") : "Rol ihtiyacı"}
        />
        <ReportMiniMetric
          label="Yoğunluk"
          value={englishIntensityLabel(english.intensity)}
        />
        <ReportMiniMetric
          label="Overall etkisi"
          value={
            english.includedInOverall
              ? `${english.weightedContribution >= 0 ? "+" : ""}${english.weightedContribution} puan`
              : "Overall'a dahil edilmedi"
          }
        />
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <SignalListCard
          title="Güçlü sinyaller"
          items={english.strengths}
          empty="Güçlü İngilizce teknik iletişim sinyali sınırlı."
        />
        <SignalListCard
          title="Riskler / doğrulama"
          items={english.risks.length ? english.risks : [english.verificationNote]}
          empty={english.verificationNote}
        />
      </div>

      {(english.suggestedVoiceQuestion || voiceMode !== "TURKISH") && (
        <div className="mt-4 rounded-lg border border-border border-l-blue-300 bg-card p-3 text-sm leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">
            Sesli doğrulama önerisi:
          </span>{" "}
          {voiceMode === "FULL_ENGLISH"
            ? "Sesli mülakat dili tamamen İngilizce olarak ayarlanmış."
            : voiceMode === "TURKISH_PLUS_ONE_ENGLISH"
              ? "Türkçe akışa 1 kısa İngilizce doğrulama sorusu eklenmeli."
              : english.verificationNote}
          {english.suggestedVoiceQuestion && (
            <p className="mt-2 font-medium text-foreground">
              {english.suggestedVoiceQuestion}
            </p>
          )}
        </div>
      )}
    </ReportDetailGroup>
  );
}

function ReportMiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold leading-relaxed text-foreground">
        {value}
      </p>
    </div>
  );
}

function SignalListCard({
  title,
  items,
  empty,
}: {
  title: string;
  items: string[];
  empty: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {items.length ? (
        <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-muted-foreground">
          {items.map((item) => (
            <li key={item}>• {publicCopy(item)}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {empty}
        </p>
      )}
    </div>
  );
}

function englishIntensityLabel(value: "SHORT" | "STANDARD" | "STRONG") {
  if (value === "STANDARD") return "Standart";
  if (value === "STRONG") return "Güçlü";
  return "Kısa";
}

function TechnicalGithubSection({ candidate }: { candidate: CandidateApplication }) {
  const hasRepo = hasPublicRepo(candidate.githubProject.repoUrl);
  const githubScore = candidate.evaluation.scoreBreakdown.githubEvidenceScore;
  return (
    <ReportDetailGroup
      eyebrow="Proje Kanıtı"
      accent="green"
      icon={Github}
      title="GitHub ve Proje Kanıtı"
      description="Proje notu role bağlı sinyal verir; repo içeriği otomatik doğrulanmadıysa görüşmede katkı örneği istenmelidir."
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Proje / repo
          </p>
          {hasRepo ? (
            <a
              href={candidate.githubProject.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 break-all text-sm font-semibold text-accent hover:underline"
            >
              <Github className="h-4 w-4 shrink-0" />
              {candidate.githubProject.repoUrl}
            </a>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              GitHub/proje kanıtı paylaşılmadı veya public repo yok.
            </p>
          )}
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">
            {candidate.githubProject.note?.trim()
              ? publicCopy(candidate.githubProject.note)
              : "Proje notu paylaşılmadı."}
          </p>
        </div>
        <div className="rounded-lg border border-amber-100 bg-amber-50/60 dark:bg-amber-900/20 p-3 text-amber-900 dark:text-amber-200">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-75">
            Teknik not
          </p>
          <p className="mt-2 text-sm font-medium">
            GitHub otomatik analiz edilmedi; proje katkısı görüşmede doğrulanmalı.
          </p>
          {typeof githubScore === "number" && (
            <p className="mt-2 text-xs leading-relaxed opacity-80">
              Proje/GitHub sinyali: {clampScore(githubScore)}/100
            </p>
          )}
        </div>
      </div>
    </ReportDetailGroup>
  );
}

function TechnicalSkillAreaScoresSection({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const rows = buildSkillAreaScoreRows(candidate);

  return (
    <ReportDetailGroup
      eyebrow="Alan Skorları"
      accent="teal"
      icon={BarChart3}
      title="Yetenek Alanı Skorları"
      description="Bu skorlar canlı teknik görüşme değil, adayın yazılı senaryo cevabından okunan alan bazlı sinyallerdir."
      badge="Salt okunur"
    >
      {rows.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {rows.map((row) => (
            <div
              key={row.key}
              className="rounded-lg border border-border bg-card p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {row.label}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {row.evidenceNote || "Kanıt notu bulunmuyor."}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {row.unmeasured ? (
                    <Badge variant="muted" shape="pill">
                      Ölçülmedi
                    </Badge>
                  ) : (
                    <>
                      <Badge variant={confidenceBadge(row.confidence)} shape="pill">
                        {confidenceLongLabel(row.confidence)}
                      </Badge>
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {row.score}/100
                      </span>
                    </>
                  )}
                </div>
              </div>
              {row.unmeasured ? (
                <div className="mt-3 h-2 rounded-full bg-muted/60" />
              ) : (
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${scoreBarColor(row.score)}`}
                    style={{ width: `${clampScore(row.score)}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyTechnicalState text="Yetenek alanı skoru bulunamadı." />
      )}
    </ReportDetailGroup>
  );
}

function TechnicalSkillEvidenceSection({
  candidate,
  scoreItems,
  scenarioTemplate,
}: {
  candidate: CandidateApplication;
  scoreItems: ScoreMapItem[];
  scenarioTemplate: ScenarioTemplate;
}) {
  const profile = candidate.candidateSkillProfile ?? candidate.scenarioPackage?.candidateSkillProfile;
  const displayedCore = profile?.displayedCoreSkillOptions?.map((item) => item.label) ?? [];
  const displayedSupporting =
    profile?.displayedSupportingSkillOptions?.map((item) => item.label) ?? [];
  const testedSkills =
    profile?.testedSkills?.length
      ? profile.testedSkills
      : candidate.scenarioPackage?.testedSkills ?? candidate.selectedSkills;
  const mapped =
    profile?.selectedMappedTestedSkills ??
    profile?.selectedTestedSkills ??
    [];
  const supporting =
    profile?.selectedSupportingSkills ??
    candidate.supportingSkills ??
    [];

  return (
    <ReportDetailGroup
      eyebrow="Kanıt Haritası"
      accent="indigo"
      icon={Layers}
      title="Yetenek ve Teknik Kanıt Haritası"
      description="Test edilen teknik alanlar ile profil bağlamı ayrı okunur."
    >
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
        <TechnicalScoreBars items={scoreItems} />
        <div className="space-y-3">
          <EvidenceChipGroup
            title="Test edilen yetenekler"
            items={testedSkills}
            variant="secondary"
          />
          <EvidenceChipGroup
            title="Adayın eşleşen ana alanları"
            items={mapped.length ? mapped : displayedCore}
            variant="outline"
          />
          <EvidenceChipGroup
            title="Destekleyici profil alanları"
            items={supporting.length ? supporting : displayedSupporting}
            variant="outline"
          />
          <p className="rounded-md border border-border bg-card p-3 text-xs leading-relaxed text-muted-foreground">
            Destekleyici yetenekler profil bağlamıdır; doğrudan test edilmiş beceri kabul edilmez.
            Senaryo bağlamı: {candidate.scenarioPackage?.jobAnalysis?.sector ?? scenarioTemplate.stack}.
          </p>
        </div>
      </div>
    </ReportDetailGroup>
  );
}

function TechnicalSignalAnalysisSection({
  candidate,
  report,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
}) {
  const strong = buildTechnicalStrongSignals(candidate, report).slice(0, 6);
  const weak = buildTechnicalWeakSignals(candidate, report).slice(0, 5);
  const missing = buildTechnicalOpenPoints(candidate, report).slice(0, 6);

  return (
    <ReportDetailGroup
      eyebrow="Sinyaller"
      accent="violet"
      icon={Radar}
      title="Teknik Sinyal Analizi"
      description="Güçlü, zayıf ve doğrulanacak teknik sinyaller teknik ekip için ayrıştırılır."
    >
      <div className="grid gap-3 lg:grid-cols-3">
        <SimpleList title="Güçlü Teknik Sinyaller" items={strong} />
        <SimpleList title="Zayıf / Sınırlı Sinyaller" items={weak} />
        <SimpleList title="Görüşmede Açılacak Noktalar" items={missing} />
      </div>
    </ReportDetailGroup>
  );
}

function TechnicalVerificationNotesSection({
  candidate,
  report,
  firstVerificationPoint,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  firstVerificationPoint: string;
}) {
  const roleSafeContext = buildRoleSafeInterviewContext(candidate);
  const voiceTopic = sanitizeRoleSafeReportText(
    extractVoiceTopic(report?.voiceInterviewContext),
    roleSafeContext
  );
  return (
    <ReportDetailGroup
      eyebrow="Doğrulama"
      accent="green"
      icon={ShieldCheck}
      title="Kanıt Güveni ve Doğrulama Notları"
      description="Kanıt seviyesi ve ilk doğrulama konusu teknik görüşmede netleştirilmelidir."
    >
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Kanıt güveni
          </p>
          <Badge
            className="mt-2"
            variant={confidenceBadge(candidate.evaluation.evidenceConfidence)}
            shape="pill"
          >
            {CONFIDENCE_LABEL[candidate.evaluation.evidenceConfidence]}
          </Badge>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {candidate.evaluation.evidenceConfidence === "HIGH"
              ? "Kanıt güveni güçlü; teknik görüşmede adayın karar derinliği yine açılabilir."
              : "Kanıt güveni orta/düşük ise adayın yazılı teknik kararı görüşmede kendi cümleleriyle doğrulanmalı."}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            İlk doğrulama konusu
          </p>
          <p className="mt-2 text-sm font-medium leading-relaxed text-foreground">
            {safeFirstVerificationDisplay(firstVerificationPoint, report, candidate)}
          </p>
          {candidate.evaluation.miniVerificationRequired && (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {sanitizeRoleSafeReportText(
                publicCopy(candidate.evaluation.miniVerificationReason),
                roleSafeContext
              )}
            </p>
          )}
        </div>
        <div className="rounded-lg border border-border bg-card p-3 md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Verify Voice / canlı doğrulama
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {voiceTopic}
          </p>
        </div>
      </div>
    </ReportDetailGroup>
  );
}

function EmptyTechnicalState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function DecisionHeader({
  candidate,
  report,
  decisionSentence,
  decisionContextNote,
  technicalScore,
  badges,
  questions,
  firstVerificationPoint,
  referenceDetailAudience,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  decisionSentence: string;
  decisionContextNote?: string;
  technicalScore: number;
  badges: DecisionBadgeModel[];
  questions: QuestionCardModel[];
  firstVerificationPoint: string;
  referenceDetailAudience: CandidateReferenceDisclosureAudience;
}) {
  const role = reportContext(candidate);
  const reportId = buildReportId(candidate.id, candidate.appliedAt);
  const listPriority = report?.finalRecommendation.listPriority;
  const interviewAction = report?.finalRecommendation.interviewAction;
  const priorityLabel = listPriority
    ? listPriorityLabel(listPriority)
    : SEGMENT_LABEL[candidate.evaluation.segment];
  const actionLabel = interviewAction
    ? interviewActionLabel(interviewAction)
    : "Görüşmede Doğrula";
  const summary =
    report?.humanSummary ??
    candidate.evaluation.summary ??
    "Adayın teknik cevabı mevcut kanıtlar üzerinden değerlendirilmiştir.";
  const displayFirstVerificationPoint = formatFirstVerificationPoint(
    report,
    candidate,
    firstVerificationPoint
  );
  const safeFirstVerificationPoint = safeFirstVerificationDisplay(
    displayFirstVerificationPoint,
    report,
    candidate
  );
  const quickDecision = buildThirtySecondDecisionSummary({
    candidate,
    report,
    technicalScore,
    firstVerificationPoint: safeFirstVerificationPoint,
  });
  const decisionIndicators = buildDecisionIndicators({
    candidate,
    report,
    technicalScore,
  });
  const profileFitSummary = buildProfileFitSummary(
    candidate,
    referenceDetailAudience
  );

  return (
    <Card className="print-card overflow-hidden border-border bg-slate-50/70 dark:bg-slate-800/40 shadow-elevated">
      <div>
        {/* Verdict bandı — segment-renkli üst şerit */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-4 px-4 py-4 lg:px-5",
            toneSurface[segmentTone(candidate.evaluation.segment)]
          )}
        >
          <div
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-card text-2xl font-semibold shadow-sm",
              toneText[segmentTone(candidate.evaluation.segment)]
            )}
            title={SEGMENT_LABEL[candidate.evaluation.segment]}
          >
            {candidate.evaluation.segment}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Brain className="h-3.5 w-3.5" />
              Aday Karar Özeti
              <span>·</span>
              <span className="tabular-nums">{reportId}</span>
            </div>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {candidate.fullName}
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{role.jobTitle}</span>
              {role.companyName ? ` · ${role.companyName}` : ""}
              {role.seniority ? ` · ${role.seniority}` : ""}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {candidate.email}
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" />
                {candidate.phone ?? candidate.normalizedPhone ?? "Telefon bilgisi yok"}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Önerilen aksiyon
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={priorityVariant(listPriority)} shape="pill" dot>
                {priorityLabel}
              </Badge>
              <Badge variant={actionVariant(interviewAction)} shape="pill" dot>
                {actionLabel}
              </Badge>
            </div>
          </div>
        </div>

        {/* KPI ızgarası — karar göstergeleri (renk = anlam, üst şerit tone) */}
        <div className="grid grid-cols-2 gap-px border-y border-border bg-slate-200 dark:bg-slate-700 sm:grid-cols-3 lg:grid-cols-5">
          {decisionIndicators.map((indicator, index) => {
            const cat =
              categoryStyles[
                CATEGORY_SEQUENCE[index % CATEGORY_SEQUENCE.length]
              ];
            return (
              <div key={indicator.label} className={cn("px-4 py-3", cat.surface)}>
                <span
                  className={cn("mb-2 block h-[3px] w-8 rounded-full", cat.accent)}
                />
                <div
                  className={cn(
                    "text-[11px] font-semibold uppercase tracking-wide",
                    cat.text
                  )}
                >
                  {indicator.label}
                </div>
                <div className="mt-0.5 text-base font-semibold leading-tight text-foreground">
                  {indicator.value}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {indicator.detail}
                </div>
              </div>
            );
          })}
        </div>

        {/* Aday yorumu + 30 saniyelik karar */}
        <div className="px-4 py-4 lg:px-5">
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {compactSummary(summary, 2, 300)}
          </p>
          {decisionContextNote && (
            <p className="mt-2 max-w-3xl border-l-2 border-sky-300 pl-3 text-xs leading-relaxed text-sky-900 dark:text-sky-200">
              {decisionContextNote}
            </p>
          )}
          <ThirtySecondDecisionSummary summary={quickDecision} />
        </div>
        <div className="grid gap-3 bg-card px-4 pb-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:px-5">
          <ProfileFitSummaryCard summary={profileFitSummary} />
          <CandidateInsightCards
            badges={badges}
            candidate={candidate}
            report={report}
            questions={questions}
            technicalScore={technicalScore}
          />
        </div>

        <div className="flex flex-col gap-3 border-t border-border bg-slate-50/70 dark:bg-slate-800/40 px-5 py-3 lg:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">
                {SEGMENT_LABEL[candidate.evaluation.segment]}.
              </span>{" "}
              {compactPublicText(decisionSentence, 180)}
            </p>
            <ReportActions
              shareTitle={`NEDA Aday Raporu - ${candidate.fullName}`}
              printTitle={`NEDA Aday Raporu - ${candidate.fullName} - ${role.jobTitle}`}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}


function ThirtySecondDecisionSummary({
  summary,
}: {
  summary: ThirtySecondDecisionSummaryModel;
}) {
  const items: Array<{
    label: string;
    value: string;
    icon: typeof CheckCircle2;
    category: string;
  }> = [
    { label: summary.whyLabel, value: summary.why, icon: CheckCircle2, category: "green" },
    { label: "Netleşecek risk", value: summary.risk, icon: AlertTriangle, category: "amber" },
    {
      label: "İlk mülakat sorusu",
      value: summary.firstVerification,
      icon: HelpCircle,
      category: "blue",
    },
    { label: "Karar dayanağı", value: summary.evidence, icon: ShieldCheck, category: "violet" },
  ];

  return (
    <div className="print-card mt-4 max-w-3xl overflow-hidden rounded-xl border border-sky-200 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 bg-sky-100/70 dark:bg-sky-900/30 px-4 py-2.5">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-800 dark:text-sky-200">
          <Brain className="h-3.5 w-3.5" />
          Görüşme Kararı
        </p>
        <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:text-sky-200 shadow-xs">
          30 saniye özeti
        </span>
      </div>
      <div className="px-4 pt-3">
        <p className="text-xl font-semibold tracking-tight text-foreground">
          {summary.recommendation}
        </p>
      </div>
      <div className="mt-3 grid gap-px bg-slate-200 dark:bg-slate-700 sm:grid-cols-2">
        {items.map((item) => {
          const cat = categoryStyles[item.category];
          return (
            <div key={item.label} className={cn("px-4 py-3", cat.surface)}>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-card shadow-xs",
                    cat.text
                  )}
                >
                  <item.icon className="h-4 w-4" />
                </span>
                <span className={cn("text-[11px] font-semibold uppercase tracking-wide", cat.text)}>
                  {item.label}
                </span>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-foreground">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}


function ProfileFitSummaryCard({
  summary,
}: {
  summary: ProfileFitSummaryModel;
}) {
  const cat = categoryStyles.indigo;
  return (
    <section className={cn("rounded-xl border p-3.5", cat.surface, cat.border)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-card shadow-xs",
              cat.text
            )}
          >
            <Fingerprint className="h-4 w-4" />
          </span>
          <div>
            <p
              className={cn(
                "text-[10px] font-semibold uppercase tracking-wide",
                cat.text
              )}
            >
              Profil ve Uyum
            </p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">
              Profil kanıtları ve görüşmede netleşecekler
            </p>
          </div>
        </div>
        {summary.links.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1.5">
            {summary.links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-sky-100 bg-sky-50/70 dark:bg-sky-900/25 px-2 py-1 text-[11px] font-semibold text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:bg-sky-900/30"
              >
                <Github className="h-3 w-3" />
                {link.label}
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="mt-3 space-y-2 text-sm">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Profil kanıtları:
          </p>
          <ProfileFitChipList items={summary.evidenceItems} tone="evidence" />
        </div>
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Görüşmede netleşecekler:
          </p>
          {summary.openItems.length ? (
            <ProfileFitChipList items={summary.openItems} tone="open" />
          ) : (
            <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
              Temel profil bilgileri tamamlandı.
            </p>
          )}
        </div>
        {summary.referenceDisclosure.hasReferences && (
          <ReferenceDetailsDisclosure disclosure={summary.referenceDisclosure} />
        )}
      </div>
    </section>
  );
}

function ProfileFitChipList({
  items,
  tone,
}: {
  items: string[];
  tone: "evidence" | "open";
}) {
  const className =
    tone === "evidence"
      ? "border-border bg-card text-foreground"
      : "border-amber-100 bg-amber-50/55 dark:bg-amber-900/20 text-amber-900 dark:text-amber-200";
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span
          key={item}
          className={`inline-flex max-w-full items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-tight shadow-xs ${className}`}
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function ReferenceDetailsDisclosure({
  disclosure,
}: {
  disclosure: CandidateReferenceDisclosure;
}) {
  return (
    <details className="mt-2 rounded-lg border border-border bg-slate-50/45 dark:bg-slate-800/40">
      <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-foreground">
        Referans detayını görüntüle
      </summary>
      <div className="space-y-3 border-t border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={disclosure.visibleReferences.length ? "info" : "outline"} shape="pill">
            {disclosure.status}
          </Badge>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {disclosure.message}
          </p>
        </div>
        {disclosure.visibleReferences.length > 0 && (
          <div className="grid gap-2 md:grid-cols-2">
            {disclosure.visibleReferences.map((reference, index) => (
              <ReferenceDetailCard
                key={reference.id}
                reference={reference}
                index={index}
              />
            ))}
          </div>
        )}
      </div>
    </details>
  );
}

function ReferenceDetailCard({
  reference,
  index,
}: {
  reference: CandidateReferenceDisclosure["visibleReferences"][number];
  index: number;
}) {
  const fields = [
    { label: "Ad soyad", value: reference.fullName },
    { label: "Şirket", value: reference.company },
    { label: "Pozisyon", value: reference.title },
    { label: "İlişki", value: reference.relationship },
    { label: "Email", value: reference.email },
    { label: "Telefon", value: reference.phone },
    { label: "Not", value: reference.note },
  ].filter((field): field is { label: string; value: string } =>
    Boolean(field.value?.trim())
  );
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">
          Referans {index + 1}
        </p>
        <Badge variant="outline" size="sm">
          {referenceConsentDisplay(reference.sharingConsent)}
        </Badge>
      </div>
      <dl className="mt-2 space-y-1.5">
        {fields.map((field) => (
          <div key={field.label} className="grid gap-1 text-xs sm:grid-cols-[76px_minmax(0,1fr)]">
            <dt className="font-semibold text-muted-foreground">{field.label}</dt>
            <dd className="min-w-0 break-words text-foreground">{field.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function referenceConsentDisplay(value: CandidateReferenceSharingConsent) {
  if (value === "SHARE_WITH_APPLIED_COMPANIES") return "Paylaşım izni var";
  if (value === "ON_REQUEST") return "Talep edilebilir";
  return "Gizli";
}

function buildThirtySecondDecisionSummary({
  candidate,
  report,
  technicalScore,
  firstVerificationPoint,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  technicalScore: number;
  firstVerificationPoint: string;
}): ThirtySecondDecisionSummaryModel {
  return {
    recommendation: quickRecommendationLabel(candidate, report),
    whyLabel: quickDecisionWhyLabel(candidate, report),
    why: buildQuickDecisionWhy(candidate, report, technicalScore),
    risk: buildQuickDecisionRisk(candidate, report),
    firstVerification: compactFirmFriendlyText(firstVerificationPoint, 240),
    evidence: buildQuickEvidenceText(candidate),
  };
}

function buildDecisionIndicators({
  candidate,
  report,
  technicalScore,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  technicalScore: number;
}): DecisionIndicatorModel[] {
  const interviewAction = report?.finalRecommendation.interviewAction;
  return [
    {
      label: "Segment",
      value: `Segment ${candidate.evaluation.segment}`,
      detail: SEGMENT_LABEL[candidate.evaluation.segment],
      tone: segmentIndicatorTone(candidate.evaluation.segment),
    },
    {
      label: "Teknik sinyal",
      value: scoreLevelLabel(technicalScore),
      detail: `${clampScore(technicalScore)}/100`,
      tone: scoreTone(technicalScore),
    },
    {
      label: "Rol uyumu",
      value: roleFitDecisionLabel(candidate.evaluation.overallFit),
      detail: `${clampScore(candidate.evaluation.overallFit)}/100`,
      tone: scoreTone(candidate.evaluation.overallFit),
    },
    {
      label: "Görüşme önceliği",
      value: quickRecommendationLabel(candidate, report),
      detail: interviewAction
        ? interviewActionLabel(interviewAction)
        : "Görüşmede doğrula",
      tone: recommendationTone(candidate, report),
    },
    {
      label: "Kanıt durumu",
      value: evidenceDecisionLabel(candidate.evaluation.evidenceConfidence),
      detail: CONFIDENCE_LABEL[candidate.evaluation.evidenceConfidence],
      tone: confidenceTone(candidate.evaluation.evidenceConfidence),
    },
  ];
}

function buildProfileFitSummary(
  candidate: CandidateApplication,
  audience: CandidateReferenceDisclosureAudience
): ProfileFitSummaryModel {
  return buildCandidateEvidenceProfileSummary(candidate, audience, true);
}

function quickRecommendationLabel(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const action = report?.finalRecommendation.interviewAction;
  const priority = report?.finalRecommendation.listPriority;
  if (action === "interview_now" || priority === "very_strong_candidate") {
    return "Öncelikli görüş";
  }
  if (priority === "priority_candidate" || candidate.evaluation.segment === "B") {
    return "Görüşmeye değer";
  }
  if (action === "verify_in_interview" || action === "verify_voice_pending") {
    return "Görüşmede doğrula";
  }
  if (action === "hold" || priority === "reserve_pool") return "Beklet";
  if (priority === "low_priority" || candidate.evaluation.segment === "D") {
    return "Öncelik düşük";
  }
  return "Görüşmede doğrula";
}

function quickDecisionWhyLabel(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const recommendation = quickRecommendationLabel(candidate, report);
  if (recommendation === "Öncelikli görüş" || recommendation === "Görüşmeye değer") {
    return "Neden görüşmeye değer?";
  }
  if (recommendation === "Beklet") return "Neden bekletilmeli?";
  if (recommendation === "Öncelik düşük") return "Neden öncelik düşük?";
  if (candidate.evaluation.evidenceConfidence === "LOW") {
    return "Neden ek kanıt gerekli?";
  }
  return "Neden görüşmede doğrulanmalı?";
}

function recommendationTone(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
): DecisionIndicatorModel["tone"] {
  const action = report?.finalRecommendation.interviewAction;
  const priority = report?.finalRecommendation.listPriority;
  if (action === "interview_now" || priority === "very_strong_candidate") {
    return "success";
  }
  if (priority === "priority_candidate" || candidate.evaluation.segment === "B") {
    return "info";
  }
  if (candidate.evaluation.segment === "D") return "danger";
  if (candidate.evaluation.segment === "C") return "warning";
  return "muted";
}

function segmentIndicatorTone(
  segment: EvaluationSegment
): DecisionIndicatorModel["tone"] {
  if (segment === "A") return "success";
  if (segment === "B") return "info";
  if (segment === "C") return "warning";
  return "danger";
}

function roleFitDecisionLabel(score: number) {
  if (score >= 82) return "Güçlü uyum";
  if (score >= 68) return "İncelemeye değer";
  if (score >= 55) return "Görüşmede netleşmeli";
  return "Öncelik düşük";
}

function evidenceDecisionLabel(confidence: EvidenceConfidence) {
  if (confidence === "HIGH") return "Güçlü dayanak";
  if (confidence === "MEDIUM") return "Görüşmede desteklenmeli";
  return "Ek kanıt gerekli";
}

function buildQuickDecisionWhy(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null,
  technicalScore: number
) {
  const signals = buildTechnicalStrongSignals(candidate, report)
    .map((item) => firmFriendlySignal(item))
    .filter(Boolean)
    .slice(0, 2);
  if (signals.length) {
    return compactFirmFriendlyText(`Aday, ${joinSentenceParts(signals)}.`, 280);
  }
  const summary = report?.humanSummary ?? candidate.evaluation.summary;
  if (summary?.trim()) {
    return compactFirmFriendlyText(limitSentences(summary, 2), 280);
  }
  if (technicalScore >= 68) {
    return "Aday, yazılı teknik cevapta rol bağlamıyla ilgili anlamlı sinyaller veriyor.";
  }
  return "Adayın yazılı teknik cevabı sınırlı; karar için canlı görüşmede ek kanıt gerekir.";
}

function buildQuickDecisionRisk(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  return buildCandidateAnswerRisk(candidate, report);
}

function buildCandidateAnswerRisk(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const sourceRisks = [
    ...buildTechnicalWeakSignals(candidate, report),
    ...buildTechnicalOpenPoints(candidate, report),
  ]
    .map((item) => firmFriendlyRisk(item))
    .map((item) => candidateAnswerRiskReplacement(item))
    .filter((item): item is string => Boolean(item));
  const uniqueRisks = dedupeStrings(sourceRisks);
  if (uniqueRisks.length) {
    return compactFirmFriendlyText(uniqueRisks[0], 240);
  }
  return "Kök neden ayrımı, çözüm sürdürülebilirliği ve test stratejisi görüşmede netleştirilmeli.";
}

function candidateAnswerRiskReplacement(value: string) {
  const text = compactFirmFriendlyText(value, 260);
  const lower = text.toLocaleLowerCase("tr-TR");
  if (
    /github|repo|referans|proje katkısı|proje\/github|kanıt güveni|canlı doğrulama|canlı teknik doğrulama|sesli doğrulama|verify voice/.test(
      lower
    )
  ) {
    return null;
  }
  if (/kök neden|neden ayrımı|semptom/.test(lower)) {
    return "Kök neden ayrımı görüşmede netleştirilmeli.";
  }
  if (/sürdürülebilir|kalıcı|çözüm|trade[- ]?off|alternatif/.test(lower)) {
    return "Çözüm sürdürülebilirliği ve alternatif yaklaşım görüşmede netleştirilmeli.";
  }
  if (/test|regression|loading|error|hata/.test(lower)) {
    return "Test stratejisi ve hata durumları görüşmede netleştirilmeli.";
  }
  if (/kanıt sırası|response|state|render|request|cache|stale|eski data/.test(lower)) {
    return "Kanıt sırası ve API response/component state ilişkisi görüşmede netleştirilmeli.";
  }
  if (/netlik|anlatım|açıklama|iletişim/.test(lower)) {
    return "Anlatım netliği ve teknik karar gerekçesi görüşmede açılmalı.";
  }
  if (/eksik|sınırlı|zayıf|netleşmeli|sorulmalı|açılmalı/.test(lower)) {
    return text;
  }
  return null;
}

function buildQuickEvidenceText(candidate: CandidateApplication) {
  const label = CONFIDENCE_LABEL[candidate.evaluation.evidenceConfidence];
  if (candidate.evaluation.evidenceConfidence === "HIGH") {
    return `${label} — yazılı cevap ve teknik kanıtlar güçlü; görüşmede karar derinliği açılabilir.`;
  }
  if (candidate.evaluation.evidenceConfidence === "MEDIUM") {
    return `${label} — yazılı cevap anlamlı sinyal veriyor, proje/GitHub ve canlı teknik doğrulama ile desteklenmeli.`;
  }
  return `${label} — karar için ek teknik kanıt ve canlı doğrulama gerekli.`;
}

function firmFriendlySignal(value: string) {
  return compactFirmFriendlyText(value, 150)
    .replace(/^Aday,\s*/i, "")
    .replace(/^Aday\s+/i, "")
    .replace(/kanıtlarına değiniyor/gi, "ilişkisini açıklıyor")
    .replace(/riskini fark ediyor/gi, "riskini fark ediyor")
    .replace(/\.$/, "");
}

function firmFriendlyRisk(value: string) {
  return compactFirmFriendlyText(value, 220)
    .replace(/açtırılsın/gi, "görüşmede açılmalı")
    .replace(/istensin/gi, "görüşmede istenmeli")
    .replace(/netleştirilsin/gi, "görüşmede netleştirilmeli");
}

function compactFirmFriendlyText(value: string, maxLength: number) {
  return compactPublicText(value, maxLength)
    .replace(/teknik semptom/gi, "problem farkındalığı")
    .replace(/havuz bilgisi olmadan/gi, "diğer adaylarla kıyas yapmadan")
    .replace(/production ortam kararları/gi, "canlı ortam kararları")
    .replace(/production riski/gi, "canlı ortam riski")
    .replace(/semptom\/kök neden ayrımı/gi, "problem ve neden ayrımı")
    .replace(/teknik akıl yürütme sinyali/gi, "teknik karar sinyali")
    .replace(/browser network response/g, "browser network çıktısı")
    .replace(/\s+/g, " ")
    .trim();
}

function joinSentenceParts(items: string[]) {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ve ${items[items.length - 1]}`;
}



function CandidateInsightCards({
  badges,
  candidate,
  report,
  questions,
  technicalScore,
}: {
  badges: DecisionBadgeModel[];
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  questions: QuestionCardModel[];
  technicalScore: number;
}) {
  const steps = buildCandidateInsightSteps({
    candidate,
    report,
    questions,
    technicalScore,
  });
  if (steps.length === 0) return <DecisionSignalChips badges={badges.slice(0, 7)} />;

  const visible = buildCompactSignalSummary(
    steps.slice(0, MAX_DECISION_ROADMAP_STEPS)
  );

  const cat = categoryStyles.teal;
  return (
    <section className={cn("rounded-xl border p-3.5", cat.surface, cat.border)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-card shadow-xs",
              cat.text
            )}
          >
            <Radar className="h-4 w-4" />
          </span>
          <div>
            <p
              className={cn(
                "text-[10px] font-semibold uppercase tracking-wide",
                cat.text
              )}
            >
              Sinyal Özeti
            </p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">
              Görüşmede açılacak ana boyutlar
            </p>
          </div>
        </div>
        <Badge variant="outline" shape="pill">
          {visible.length} sinyal
        </Badge>
      </div>
      <dl className="mt-3 grid gap-x-5 gap-y-1 sm:grid-cols-2">
        {visible.map((step) => (
          <div
            key={step.key}
            title={`${step.title}: ${step.value}. ${step.note}`}
            aria-label={`${step.title}: ${step.value}. ${step.note}`}
            className="grid min-w-0 grid-cols-[132px_minmax(0,1fr)] gap-3 border-b border-border py-2"
          >
            <dt className="flex items-center gap-1.5 text-[11px] font-medium leading-tight text-muted-foreground">
              <DecisionBadgeIcon icon={step.icon} className="h-3.5 w-3.5 shrink-0" />
              {step.title}
            </dt>
            <dd className="min-w-0">
              <p className={`text-sm font-semibold leading-tight ${signalValueTextClass(step.variant)}`}>
                {step.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] leading-snug text-muted-foreground">
                {step.note}
              </p>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ReportDetailGroup({
  eyebrow,
  title,
  description,
  badge,
  headerActions,
  children,
  accent = "blue",
  icon: Icon,
}: {
  eyebrow: string;
  title: string;
  description: string;
  badge?: string;
  /** Sağ üstte özel içerik (renkli badge, mini metrik vb.); verilirse `badge` yerine geçer. */
  headerActions?: React.ReactNode;
  children: React.ReactNode;
  accent?: keyof typeof categoryStyles;
  icon?: typeof BarChart3;
}) {
  const cat = categoryStyles[accent] ?? categoryStyles.blue;
  return (
    <section className="print-section overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      {/* Kategori-renkli başlık şeridi → bölümler birbirinden ayrışır, taranır */}
      <div
        className={cn(
          "flex flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
          cat.surface,
          cat.border
        )}
      >
        <div className="flex items-start gap-3">
          {Icon && (
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-card shadow-xs",
                cat.text
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
          )}
          <div>
            <p
              className={cn(
                "text-[10px] font-semibold uppercase tracking-wide",
                cat.text
              )}
            >
              {eyebrow}
            </p>
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
        </div>
        {headerActions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {headerActions}
          </div>
        ) : (
          badge && (
            <Badge variant="outline" shape="pill" className="shrink-0">
              {badge}
            </Badge>
          )
        )}
      </div>
      <div className="bg-slate-50/60 dark:bg-slate-800/40 p-4">{children}</div>
    </section>
  );
}

function InterviewPrepKit({
  candidate,
  questions,
  firstVerificationPoint,
}: {
  candidate: CandidateApplication;
  questions: QuestionCardModel[];
  firstVerificationPoint: string;
}) {
  if (questions.length === 0) return null;
  return (
    <ReportDetailGroup
      eyebrow="Görüşme Hazırlık Kiti"
      accent="blue"
      icon={MessageSquareText}
      title="Adaya Özel Mülakat Rehberi"
      description="İlk üç soru görüşmecinin hızlı başlangıcı için öne alınır; kalan sorular teknik ekip için derinleştirme akışında kalır."
      badge={`${Math.min(questions.length, TARGET_INTERVIEW_QUESTION_COUNT)}/${TARGET_INTERVIEW_QUESTION_COUNT} soru`}
    >
      <CandidateInterviewQuestionCards
        candidate={candidate}
        questions={questions}
        firstVerificationPoint={firstVerificationPoint}
      />
    </ReportDetailGroup>
  );
}

function TechnicalScorecardSection({
  scoreItems,
  candidate,
  report,
}: {
  scoreItems: ScoreMapItem[];
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
}) {
  return (
    <ReportDetailGroup
      eyebrow="Kanıt ve Teknik Scorecard"
      accent="teal"
      icon={BarChart3}
      title="Teknik Yetkinlik Haritası"
      description="Teknik alanlar, kanıt güveni ve canlı doğrulama ihtiyacı aynı scorecard içinde okunur."
      badge="Scorecard"
    >
      <EvidenceSnapshot
        scoreItems={scoreItems}
        candidate={candidate}
        report={report}
      />
      <CompactTechnicalSignalRows candidate={candidate} report={report} />
    </ReportDetailGroup>
  );
}

function CompactTechnicalSignalRows({
  candidate,
  report,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
}) {
  const columns = [
    {
      title: "Güçlü sinyaller",
      items: buildTechnicalStrongSignals(candidate, report).slice(0, 3),
    },
    {
      title: "Sınırlı sinyaller",
      items: buildTechnicalWeakSignals(candidate, report).slice(0, 3),
    },
    {
      title: "Görüşmede açılacaklar",
      items: buildTechnicalOpenPoints(candidate, report).slice(0, 3),
    },
  ];

  return (
    <div className="mt-4 border-t border-border pt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Teknik sinyal satırları
      </p>
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {columns.map((column) => (
          <div key={column.title}>
            <p className="text-sm font-semibold text-foreground">{column.title}</p>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-muted-foreground">
              {column.items.length ? (
                column.items.map((item) => (
                  <li key={item}>- {compactPublicText(item, 140)}</li>
                ))
              ) : (
                <li>Bu alanda ayrı madde yok.</li>
              )}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdditionalRoleSignals({ candidate }: { candidate: CandidateApplication }) {
  const englishEnabled = Boolean(candidate.evaluation.englishEvaluation?.enabled);
  return (
    <ReportDetailGroup
      eyebrow="Ek Rol Sinyalleri"
      accent="violet"
      icon={Brain}
      title="Dil, Proje ve Destekleyici Kanıtlar"
      description="Kararı değiştirmeyen ama görüşmede desteklenmesi gereken ek rol sinyalleri."
      badge={englishEnabled ? "English + proje" : "Proje kanıtı"}
    >
      <div className="space-y-3">
        <EnglishRoleFitReportSection candidate={candidate} />
        <ProjectEvidenceSummary candidate={candidate} />
      </div>
    </ReportDetailGroup>
  );
}

function ProjectEvidenceSummary({ candidate }: { candidate: CandidateApplication }) {
  const repoUrl = safeExternalHref(candidate.githubProject.repoUrl);
  const profileUrl = safeExternalHref(candidate.githubUrl);
  const hasProjectNote = Boolean(candidate.githubProject.note?.trim());
  const hasRepo = Boolean(repoUrl) && hasPublicRepo(repoUrl ?? "");
  const status = hasRepo || hasProjectNote || profileUrl ? "Kanıt var" : "Görüşmede doğrula";
  const note = hasProjectNote
    ? compactPublicText(candidate.githubProject.note ?? "", 260)
    : hasRepo
      ? "Aday public repo linki paylaşmış; katkı kapsamı görüşmede kısa örnekle doğrulanmalı."
      : profileUrl
        ? "Aday GitHub profil linki paylaşmış; ilgili proje katkısı görüşmede sorulmalı."
        : "GitHub/proje kanıtı paylaşılmadı. Görüşmede kısa bir proje örneği ve adayın kendi katkısı istenmeli.";

  return (
    <div className="rounded-lg border border-border bg-slate-50/45 dark:bg-slate-800/40 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Github className="mt-0.5 h-4 w-4 text-sky-700 dark:text-sky-200" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              GitHub / Proje Kanıtı
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {note}
            </p>
          </div>
        </div>
        <Badge variant={hasRepo || hasProjectNote ? "info" : "warning"} shape="pill">
          {status}
        </Badge>
      </div>
      {(repoUrl || profileUrl) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {repoUrl && (
            <a
              href={repoUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-accent hover:underline"
            >
              Repo linki
            </a>
          )}
          {profileUrl && (
            <a
              href={profileUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-accent hover:underline"
            >
              GitHub profili
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function DetailedEvidenceVault({
  report,
  candidate,
  scenarioTemplate,
}: {
  report: NedaHumanReportLayerOutput | null;
  candidate: CandidateApplication;
  scenarioTemplate: ScenarioTemplate;
}) {
  return (
    <ReportDetailGroup
      eyebrow="Detaylı Kanıt Kasası"
      accent="amber"
      icon={ShieldCheck}
      title="Detaylı Kanıtlar ve Gerekçeler"
      description="Ana kararın arkasındaki açıklamalar, kaynaklar ve aday cevabı gerektiğinde açılır."
      badge="Accordion"
    >
      <DetailedEvidenceSection
        report={report}
        candidate={candidate}
        scenarioTemplate={scenarioTemplate}
      />
    </ReportDetailGroup>
  );
}

function buildCompactSignalSummary(
  steps: DecisionRoadmapStep[]
): DecisionRoadmapStep[] {
  return steps.map((step) => ({
    ...step,
    title: displaySignalTitle(step.title),
    value: displaySignalValue(step.value),
    note: displaySignalNote(step.note),
  }));
}

function displaySignalTitle(title: string) {
  const map: Record<string, string> = {
    "Düşünme Biçimi": "Problem Yaklaşımı",
    "Teknik Derinlik": "Teknik Sinyal",
    "Kanıt Disiplini": "Kanıt Netliği",
    "Karar Sahiplenme": "Karar Gerekçesi",
    "İletişim Stili": "Anlatım Netliği",
    Potansiyel: "Gelişim Potansiyeli",
  };
  return map[title] ?? title;
}

function displaySignalValue(value: string) {
  const map: Record<string, string> = {
    Dağınık: "Netlik geliştirilmeli",
    Gelişmeli: "Görüşmede netleşmeli",
    "Orta-güçlü": "Güçlü sinyal",
    "Görüşmede açılır": "Görüşmede açılmalı",
    Gelişebilir: "Derinleştirilebilir",
  };
  return map[value] ?? value;
}

function displaySignalNote(note: string) {
  return note
    .replace(/Akış kuruyor/gi, "Problem akışı kuruyor")
    .replace(/API\/veri ilişkisi/gi, "API/state ilişkisi")
    .replace(/Kanıt sırası sorulmalı/gi, "Teknik kanıtı netleştirilmeli")
    .replace(/Sıra sorulmalı/gi, "Teknik kanıtı netleştirilmeli")
    .replace(/Kanıt sırası var/gi, "Teknik kanıt net")
    .replace(/Cevabı savunuyor/gi, "Kararını gerekçelendiriyor")
    .replace(/Örnek iste/gi, "Somut örnek istenmeli")
    .replace(/Detay sor/gi, "Detay sorulmalı")
    .replace(/Daha net açıklama/gi, "Daha net açıklama gerekli")
    .replace(/Derinlik sorulmalı/gi, "Teknik derinlik sorulmalı")
    .replace(/Derinlik sor/gi, "Teknik derinlik sorulmalı")
    .replace(/Ek kanıt iste/gi, "Ek kanıt istenmeli")
    .replace(/Görüşmede aç$/gi, "Karar gerekçesi sorulmalı");
}

function DecisionSignalChips({ badges }: { badges: DecisionBadgeModel[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {badges.map((badge) => (
        <Badge
          key={badge.label}
          variant={badge.variant}
          shape="pill"
          size="sm"
          className="gap-1.5"
        >
          <DecisionBadgeIcon icon={badge.icon} />
          {badge.label}
        </Badge>
      ))}
    </div>
  );
}

function DecisionBadgeIcon({
  icon,
  className = "h-3.5 w-3.5",
}: {
  icon: DecisionBadgeModel["icon"];
  className?: string;
}) {
  if (icon === "technical") return <Brain className={className} />;
  if (icon === "confidence") return <ShieldCheck className={className} />;
  if (icon === "source") return <HelpCircle className={className} />;
  if (icon === "project") return <Github className={className} />;
  if (icon === "guardrail") return <CheckCircle2 className={className} />;
  if (icon === "voice") return <Mic2 className={className} />;
  if (icon === "skill") return <BarChart3 className={className} />;
  if (icon === "ai") return <MessageSquareText className={className} />;
  if (icon === "english") return <MessageSquareText className={className} />;
  return <AlertTriangle className={className} />;
}

function buildCandidateInsightSteps({
  candidate,
  report,
  questions,
  technicalScore,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
  questions: QuestionCardModel[];
  technicalScore: number;
}): DecisionRoadmapStep[] {
  if (hasInsufficientInsightEvidence(candidate, report)) {
    return insufficientEvidenceInsightSteps();
  }
  const corpus = candidateInsightCorpus(candidate, report, questions);
  const steps = [
    thinkingStyleInsight(corpus, technicalScore),
    technicalDepthInsight(technicalScore),
    evidenceDisciplineInsight(corpus),
    ownershipInsight(candidate),
    communicationInsight(candidate, corpus),
    potentialInsight(candidate, report, technicalScore, corpus),
  ];
  return steps.slice(0, MAX_DECISION_ROADMAP_STEPS);
}

function hasInsufficientInsightEvidence(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  if (report?.insufficientTechnicalEvidence) return true;
  const evaluation = candidate.evaluation;
  const technicalScore = evaluation.scoreBreakdown.technicalScenarioScore;
  const summaryText = publicCopy(
    [
      evaluation.summary,
      evaluation.miniVerificationReason,
      ...(evaluation.risks ?? []),
      ...(report?.mainRisks ?? []),
      report?.humanSummary,
      report?.thinkingStyle,
    ]
      .filter((item): item is string => Boolean(item?.trim()))
      .join(" ")
  );
  return (
    evaluation.evidenceConfidence === "LOW" &&
    typeof technicalScore === "number" &&
    technicalScore <= 10 &&
    /değerlendirilebilir kanıt içermiyor|boş, çok kısa veya anlamsız|teknik yaklaşım yazılı yanıtlardan doğrulanamadı/i.test(
      summaryText
    )
  );
}

function insufficientEvidenceInsightSteps(): DecisionRoadmapStep[] {
  return [
    roadmapStep(
      "thinking",
      "Düşünme Biçimi",
      "Ölçülemedi",
      "Kanıt yok",
      "source",
      "muted",
      1
    ),
    roadmapStep(
      "technical-depth",
      "Teknik Derinlik",
      "Değerlendirilemedi",
      "Teknik kanıt yok",
      "technical",
      "warning",
      2
    ),
    roadmapStep(
      "evidence-discipline",
      "Kanıt Disiplini",
      "Kanıt yok",
      "Doğrulama gerekli",
      "guardrail",
      "warning",
      3
    ),
    roadmapStep(
      "ownership",
      "Karar Sahiplenme",
      "Ölçülmedi",
      "Henüz ölçülmedi",
      "ownership",
      "muted",
      4
    ),
    roadmapStep(
      "communication",
      "İletişim Stili",
      "Yetersiz kanıt",
      "Değerlendirilemedi",
      "ai",
      "warning",
      5
    ),
    roadmapStep(
      "potential",
      "Potansiyel",
      "Belirsiz",
      "Ek kanıt iste",
      "skill",
      "warning",
      6
    ),
  ];
}

function roadmapStep(
  key: string,
  title: string,
  value: string,
  note: string,
  icon: DecisionBadgeModel["icon"],
  variant: DecisionBadgeModel["variant"],
  priority: number
): DecisionRoadmapStep {
  return {
    key,
    title,
    value,
    note,
    icon,
    variant,
    priority,
  };
}

function candidateInsightCorpus(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null,
  questions: QuestionCardModel[]
) {
  return publicCopy(
    [
      report?.humanSummary,
      report?.thinkingStyle,
      ...(report?.positiveSignals ?? []),
      ...(report?.mainRisks ?? []),
      ...(report?.recommendedInterviewQuestions ?? []),
      ...(questions.map((question) => question.text) ?? []),
      ...(questions.map((question) => question.reason) ?? []),
      ...(candidate.evaluation.strengths ?? []),
      ...(candidate.evaluation.risks ?? []),
      ...(candidate.evaluation.miniVerificationQuestions ?? []),
      candidate.evaluation.miniVerificationReason,
      candidate.evaluation.summary,
      candidate.evaluation.ownershipSummary,
      ...scenarioAnswerSummaries(candidate).map((answer) => answer.value),
    ]
      .filter((item): item is string => Boolean(item?.trim()))
      .join(" ")
  ).toLocaleLowerCase("tr-TR");
}

function thinkingStyleInsight(corpus: string, technicalScore: number) {
  if (
    /kök neden|neden|sıra|ayır|karşılaştır|kanıt|reconciliation|idempotency|debug|log|api|db|event/.test(
      corpus
    )
  ) {
    return roadmapStep(
      "thinking",
      "Düşünme Biçimi",
      "Sistematik",
      technicalScore >= 85 ? "Neden arıyor" : "Akış kuruyor",
      "source",
      "info",
      1
    );
  }
  if (technicalScore < 60 || /genel|yüzeysel|kanıt eksik|cevap zayıf/.test(corpus)) {
    return roadmapStep(
      "thinking",
      "Düşünme Biçimi",
      "Yüzeysel",
      "Derinleşmeli",
      "source",
      "warning",
      1
    );
  }
  return roadmapStep(
    "thinking",
    "Düşünme Biçimi",
    "Temel",
    "Akış kuruyor",
    "source",
    "muted",
    1
  );
}

function technicalDepthInsight(technicalScore: number) {
  if (technicalScore >= 90) {
    return roadmapStep(
      "technical-depth",
      "Teknik Derinlik",
      "Güçlü",
      "Senaryo cevabı",
      "technical",
      "success",
      2
    );
  }
  if (technicalScore >= 75) {
    return roadmapStep(
      "technical-depth",
      "Teknik Derinlik",
      "Orta-güçlü",
      "API/veri ilişkisi",
      "technical",
      "info",
      2
    );
  }
  if (technicalScore >= 60) {
    return roadmapStep(
      "technical-depth",
      "Teknik Derinlik",
      "Orta",
      "Temel sinyal",
      "technical",
      "muted",
      2
    );
  }
  return roadmapStep(
    "technical-depth",
    "Teknik Derinlik",
    "Sınırlı",
    "Teknik açık var",
    "technical",
    "warning",
    2
  );
}

function evidenceDisciplineInsight(corpus: string) {
  const hasEvidenceOrder =
    /kanıt sırası|ilk bakacağ|log\/api\/db|log, api|db kayd|api response|reproduce|karşılaştır/.test(
      corpus
    );
  const hasEvidenceGap =
    /sıra sorulmalı|kanıt eksik|kanıt sınırlı|netleşmeli|doğrulanmalı|eksik/.test(
      corpus
    );
  if (hasEvidenceOrder && !hasEvidenceGap) {
    return roadmapStep(
      "evidence-discipline",
      "Kanıt Disiplini",
      "Güçlü",
      "Kanıt sırası var",
      "guardrail",
      "success",
      3
    );
  }
  if (hasEvidenceOrder || hasEvidenceGap) {
    return roadmapStep(
      "evidence-discipline",
      "Kanıt Disiplini",
      "Gelişmeli",
      "Sıra sorulmalı",
      "guardrail",
      "warning",
      3
    );
  }
  return roadmapStep(
    "evidence-discipline",
    "Kanıt Disiplini",
    "Zayıf",
    "Kanıt eksik",
    "guardrail",
    "warning",
    3
  );
}

function ownershipInsight(candidate: CandidateApplication) {
  const score = candidate.evaluation.scoreBreakdown.ownershipScore;
  if (!isOwnershipMeasured(candidate.evaluation) || typeof score !== "number") {
    return roadmapStep(
      "ownership",
      "Karar Sahiplenme",
      "Ölçülmedi",
      "Henüz ölçülmedi",
      "ownership",
      "muted",
      4
    );
  }
  if (score >= 75) {
    return roadmapStep(
      "ownership",
      "Karar Sahiplenme",
      "Güçlü",
      "Cevabı savunuyor",
      "ownership",
      "success",
      4
    );
  }
  if (score >= 55) {
    return roadmapStep(
      "ownership",
      "Karar Sahiplenme",
      "Orta",
      "Görüşmede aç",
      "ownership",
      "info",
      4
    );
  }
  return roadmapStep(
    "ownership",
    "Karar Sahiplenme",
    "Sınırlı",
    "Sahiplenme zayıf",
    "ownership",
    "warning",
    4
  );
}

function communicationInsight(candidate: CandidateApplication, corpus: string) {
  const answerText = scenarioAnswerSummaries(candidate)
    .map((answer) => answer.value)
    .join(" ");
  const answerLength = answerText.trim().length;
  if (/uzun ama|dağınık|daginik|netlik/.test(corpus) && answerLength > 500) {
    return roadmapStep(
      "communication",
      "İletişim Stili",
      "Netlik geliştirilmeli",
      "Daha net açıklama",
      "ai",
      "warning",
      5
    );
  }
  if (/genel cevap|yüzeysel|somut örnek|örnek iste/.test(corpus)) {
    return roadmapStep(
      "communication",
      "İletişim Stili",
      "Genel",
      "Örnek iste",
      "ai",
      "warning",
      5
    );
  }
  if (answerLength > 0 && answerLength < 220) {
    return roadmapStep(
      "communication",
      "İletişim Stili",
      "Kısa",
      "Detay sor",
      "ai",
      "info",
      5
    );
  }
  return roadmapStep(
    "communication",
    "İletişim Stili",
    "Açık",
    "Okunabilir cevap",
    "ai",
    "muted",
    5
  );
}

function potentialInsight(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null,
  technicalScore: number,
  corpus: string
) {
  const hasOpenSignals =
    candidate.evaluation.evidenceConfidence !== "HIGH" ||
    candidate.evaluation.miniVerificationRequired ||
    (report?.mainRisks.length ?? 0) > 0 ||
    /eksik|doğrulanmalı|sorulmalı|netleşmeli/.test(corpus);

  if (technicalScore >= 90 && !hasOpenSignals) {
    return roadmapStep(
      "potential",
      "Potansiyel",
      "Yüksek",
      "Hızlı ilerlet",
      "skill",
      "success",
      6
    );
  }
  if (technicalScore >= 85) {
    return roadmapStep(
      "potential",
      "Potansiyel",
      "Görüşmede açılır",
      "Görüşmede aç",
      "skill",
      "info",
      6
    );
  }
  if (technicalScore >= 65 || candidate.evaluation.segment === "B") {
    return roadmapStep(
      "potential",
      "Potansiyel",
      "Gelişebilir",
      "Derinlik sor",
      "skill",
      "info",
      6
    );
  }
  return roadmapStep(
    "potential",
    "Potansiyel",
    "Sınırlı",
    "Ek kanıt iste",
    "skill",
    "warning",
    6
  );
}


function signalValueTextClass(variant: DecisionBadgeModel["variant"]) {
  const map: Record<DecisionBadgeModel["variant"], string> = {
    success: "text-emerald-800 dark:text-emerald-200",
    warning: "text-amber-800 dark:text-amber-200",
    danger: "text-rose-800 dark:text-rose-200",
    info: "text-sky-800 dark:text-sky-200",
    muted: "text-foreground",
    outline: "text-foreground",
  };
  return map[variant];
}

function safeExternalHref(value?: string) {
  const trimmed = value?.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}


function CandidateInterviewQuestionCards({
  candidate,
  questions,
  firstVerificationPoint,
}: {
  candidate: CandidateApplication;
  questions: QuestionCardModel[];
  firstVerificationPoint: string;
}) {
  if (questions.length === 0) return null;
  const visible = questions.slice(0, PRIMARY_INTERVIEW_QUESTION_COUNT);
  const deepDive = questions.slice(
    PRIMARY_INTERVIEW_QUESTION_COUNT,
    TARGET_INTERVIEW_QUESTION_COUNT
  );
  const checklist = buildInterviewChecklist(visible, firstVerificationPoint);
  const missingTechnicalEvidence = hasMissingTechnicalEvidence(candidate.evaluation);

  return (
    <div>
      {missingTechnicalEvidence && <MissingTechnicalEvidenceCallout />}

      <div className="grid auto-rows-auto grid-cols-1 items-start gap-3 lg:grid-cols-3">
        {visible.map((question, index) => (
          <QuestionCard
            key={`${question.text}-${index}`}
            question={question}
            index={index}
            featured={index === 0}
          />
        ))}
      </div>

      <div className="mt-3 border-y border-border py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Bu görüşmede doğrulanacaklar
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {checklist.map((item) => (
            <Badge key={item} variant="outline" shape="pill">
              {item}
            </Badge>
          ))}
        </div>
      </div>

      {deepDive.length > 0 && (
        <details className="mt-3 rounded-lg border border-border bg-card/70">
          <summary className="cursor-pointer px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Teknik ekip için derinleştirme soruları
          </summary>
          <div className="grid auto-rows-auto items-start gap-3 border-t border-border p-3 md:grid-cols-2">
            {deepDive.map((question, index) => (
              <QuestionCard
                key={`${question.text}-${index}-deep`}
                question={question}
                index={index + PRIMARY_INTERVIEW_QUESTION_COUNT}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function MissingTechnicalEvidenceCallout() {
  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/45 dark:bg-amber-900/20 p-3">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-200" />
        <div>
          <p className="text-sm font-semibold text-amber-950">
            Yazılı teknik kanıt eksik
          </p>
          <p className="mt-1 text-xs leading-relaxed text-amber-950/80">
            Adayın yazılı teknik yanıtları yeterli değerlendirilebilir kanıt
            içermiyor. Aşağıdaki sorular, adayın senaryoyu gerçekten anlayıp
            anlamadığını ve temel teknik doğrulama sırasını görüşmede
            netleştirmek için önerilir.
          </p>
        </div>
      </div>
    </div>
  );
}

function QuestionCard({
  question,
  index,
  featured = false,
}: {
  question: QuestionCardModel;
  index: number;
  featured?: boolean;
}) {
  return (
    <div
      className={`h-auto min-h-0 rounded-lg border p-3 shadow-xs ${
        featured
          ? "border-sky-200 bg-sky-50/60 dark:bg-sky-900/25"
          : "border-border bg-card"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background">
          {index + 1}
        </span>
        <Badge variant="outline" shape="pill">
          {question.category}
        </Badge>
        {featured && (
          <Badge variant="info" shape="pill" size="sm">
            İlk soru
          </Badge>
        )}
      </div>
      <p
        className={`mt-2 whitespace-normal break-words font-medium leading-relaxed text-foreground ${
          featured ? "text-[15px]" : "text-sm"
        }`}
      >
        {question.text}
      </p>
      <div className="mt-2 border-t border-border pt-2">
        <p className="text-xs leading-relaxed text-foreground/80">
          <span className="font-semibold text-foreground">Neden?</span>{" "}
          {question.reason}
        </p>
        <div className="mt-2">
          <QuestionSignalBadges values={question.signals} />
        </div>
      </div>
    </div>
  );
}

function EvidenceSnapshot({
  scoreItems,
  candidate,
  report,
}: {
  scoreItems: ScoreMapItem[];
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
}) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.12fr)_minmax(320px,0.88fr)]">
        <TechnicalScoreBars items={scoreItems} />
        <div className="space-y-3">
          <EvidenceConfidencePanel candidate={candidate} report={report} />
          <VerifyVoiceCompactCard report={report} />
        </div>
    </div>
  );
}

function TechnicalScoreBars({ items }: { items: ScoreMapItem[] }) {
  if (items.length === 0) return null;
  const technical = items.filter((item) => item.group === "technical");
  const supporting = items.filter((item) => item.group === "supporting");
  return (
    <div>
      <div className="flex items-start gap-2">
        <BarChart3 className="mt-0.5 h-4 w-4 text-sky-600" />
        <div>
          <p className="text-sm font-semibold">Teknik Alanlar</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Ölçülen alanlar ve destekleyici kanıtlar scorecard satırlarıdır.
          </p>
        </div>
      </div>
      <div className="mt-3 space-y-3">
        <ScoreGroup title="Teknik Yetkinlikler" items={technical} />
        <ScoreGroup title="Destekleyici Kanıtlar" items={supporting} />
      </div>
    </div>
  );
}

function ScoreGroup({ title, items }: { title: string; items: ScoreMapItem[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="space-y-2.5">
        {items.map((item) =>
          item.type === "score" ? (
            <ScoreBarRow key={item.label} bar={item} />
          ) : (
            <ScoreStatusRow key={item.label} item={item} />
          )
        )}
      </div>
    </div>
  );
}

function ScoreBarRow({ bar }: { bar: ScoreBar }) {
  const tier = scoreTier(bar.value);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-foreground">{bar.label}</span>
        <span className="flex items-center gap-1.5">
          <span className="tabular-nums font-semibold text-foreground">
            {clampScore(bar.value)}
            <span className="font-normal text-muted-foreground">/100</span>
          </span>
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
              toneSurface[tier.tone],
              toneText[tier.tone]
            )}
          >
            {tier.label}
          </span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${scoreBarColor(bar.value)}`}
          style={{ width: `${clampScore(bar.value)}%` }}
        />
      </div>
      {bar.note && (
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          {bar.note}
        </p>
      )}
    </div>
  );
}

function ScoreStatusRow({ item }: { item: ScoreStatus }) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{item.label}</span>
        <Badge variant="muted" shape="pill">
          {item.status}
        </Badge>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        {item.note}
      </p>
    </div>
  );
}

function EvidenceConfidencePanel({
  candidate,
  report,
}: {
  candidate: CandidateApplication;
  report: NedaHumanReportLayerOutput | null;
}) {
  const verified = buildVerifiedEvidence(candidate, report);
  const toVerify = buildEvidenceToVerify(candidate, report);

  return (
    <div className="rounded-lg border border-border bg-slate-50/45 dark:bg-slate-800/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <p className="text-sm font-semibold">Kanıt Güveni</p>
        </div>
        <Badge
          variant={confidenceBadge(candidate.evaluation.evidenceConfidence)}
          shape="pill"
        >
          {CONFIDENCE_LABEL[candidate.evaluation.evidenceConfidence]}
        </Badge>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <EvidenceList title="Doğrulanan" items={verified} />
        <EvidenceList title="Doğrulanacak" items={toVerify} />
      </div>
    </div>
  );
}

function EvidenceList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <ul className="mt-2 space-y-1.5 text-sm text-foreground/80">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DetailedEvidenceSection({
  report,
  candidate,
  scenarioTemplate,
}: {
  report: NedaHumanReportLayerOutput | null;
  candidate: CandidateApplication;
  scenarioTemplate: ScenarioTemplate;
}) {
  const isSenior =
    candidate.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  return (
    <div className="space-y-3">
      <HumanReportDetails report={report} candidate={candidate} />

      <DetailsPanel title="Kanıt Kaynakları">
        <CompactEvidenceSources candidate={candidate} />
      </DetailsPanel>

      <DetailsPanel
        title={isSenior ? "Senior Teknik Liderlik Analizi" : "Teknik Cevap Özeti"}
      >
        <CompactTechnicalAnswerCard
          candidate={candidate}
          scenarioTemplate={scenarioTemplate}
        />
      </DetailsPanel>

      <DetailsPanel title="Kararı Sahiplenme Sinyali">
        <OwnershipSignalCard candidate={candidate} />
      </DetailsPanel>
    </div>
  );
}

function HumanReportDetails({
  report,
  candidate,
}: {
  report: NedaHumanReportLayerOutput | null;
  candidate: CandidateApplication;
}) {
  if (!report) {
    return (
      <DetailsPanel title="NEDA Detaylı Değerlendirme">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Human Report çıktısı devre dışı veya mevcut değil. Aşağıdaki teknik kanıtlar ve mevcut değerlendirme alanları kullanılmalıdır.
        </p>
      </DetailsPanel>
    );
  }

  return (
    <div className="space-y-3">
      <DetailsPanel title="Neden Bu Segment?">
        <ReasoningContent
          summary={report.segmentReasoning.summary}
          supportingTitle="Bu segmenti destekleyenler"
          supporting={report.segmentReasoning.supportingEvidence}
          limitingTitle="Segmenti sınırlayanlar"
          limiting={report.segmentReasoning.limitingFactors}
          footer={report.segmentReasoning.interpretation}
        />
      </DetailsPanel>
      <DetailsPanel title="Neden Bu Aday Seçildi?">
        <p className="text-sm leading-relaxed text-foreground/85">
          {report.selectionReasoning.reason}
        </p>
        {report.selectionReasoning.whyWorthReviewing && (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {report.selectionReasoning.whyWorthReviewing}
          </p>
        )}
      </DetailsPanel>
      <DetailsPanel title="Neden Bu Görüşme Aksiyonu?">
        <p className="text-sm leading-relaxed text-foreground/85">
          {report.finalRecommendationReasoning}
        </p>
        <p className="mt-3 rounded-md border border-border bg-muted/20 p-3 text-sm leading-relaxed text-muted-foreground">
          {actionConsistencyNote(report)}
        </p>
      </DetailsPanel>
      <DetailsPanel title="Detaylı NEDA Yorumu">
        <div className="space-y-4">
          <DetailText title="Adayın Düşünme Biçimi" body={report.thinkingStyle} />
          <DetailText
            title={positiveSignalsTitle(report)}
            body={report.positiveSignals.join(" ")}
          />
          <DetailText
            title="Açık Kalan Noktalar"
            body={report.mainRisks.join(" ")}
          />
          <DetailText
            title="Mevcut değerlendirme özeti"
            body={candidate.evaluation.summary}
          />
        </div>
      </DetailsPanel>
    </div>
  );
}

function DetailsPanel({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details
      open={defaultOpen}
      className="print-card rounded-lg border border-border bg-card"
    >
      <summary className="flex cursor-pointer items-center justify-between gap-3 p-4">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </summary>
      <div className="border-t border-border p-4">{children}</div>
    </details>
  );
}

function ReasoningContent({
  summary,
  supportingTitle,
  supporting,
  limitingTitle,
  limiting,
  footer,
}: {
  summary: string;
  supportingTitle: string;
  supporting: string[];
  limitingTitle: string;
  limiting: string[];
  footer: string;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-foreground/85">
        {compactPublicText(summary, 300)}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <SimpleList title={supportingTitle} items={dedupeStrings(supporting).slice(0, 3)} />
        <SimpleList title={limitingTitle} items={dedupeStrings(limiting).slice(0, 3)} />
      </div>
      <p className="rounded-md border border-border bg-muted/20 p-3 text-sm leading-relaxed text-muted-foreground">
        {compactPublicText(footer, 260)}
      </p>
    </div>
  );
}

function VerifyVoiceCompactCard({
  report,
}: {
  report: NedaHumanReportLayerOutput | null;
}) {
  const voiceContext = report?.voiceInterviewContext;
  const voiceTopic = extractVoiceTopic(voiceContext);
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Mic2 className="h-4 w-4 text-sky-600" />
          <p className="text-sm font-semibold">Verify Voice</p>
        </div>
        <Badge variant={voiceContext ? "info" : "muted"} shape="pill">
          {voiceContext ? "Öneri hazır" : "Sonuç yok"}
        </Badge>
      </div>
      <p className="mt-3 text-sm font-medium leading-relaxed text-foreground">
        {compactPublicText(voiceTopic, 150)}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {voiceContext
          ? compactPublicText(limitSentences(voiceContext, 2), 190)
          : "Bu aday için Verify Voice sonucu bulunmuyor. Gerekirse görüşmede karar sahiplenme alanları doğrulanabilir."}
      </p>
      {voiceContext && (
        <details className="mt-3 rounded-md border border-border bg-muted/20">
          <summary className="cursor-pointer p-3 text-sm font-medium">
            Detayı aç
          </summary>
          <p className="border-t border-border p-3 text-sm leading-relaxed text-muted-foreground">
            {voiceContext}
          </p>
        </details>
      )}
    </div>
  );
}

function CompactEvidenceSources({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const hasRepo = hasPublicRepo(candidate.githubProject.repoUrl);
  return (
    <Card className="print-card border-border/70 bg-card">
      <CardContent className="p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <p className="text-sm font-semibold">Kanıt Kaynakları</p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CompactFact
            label="Test edilen yetenekler"
            value={`${candidate.selectedSkills.length} alan`}
          />
          <CompactFact
            label="Destekleyici yetenekler"
            value={`${candidate.supportingSkills.length} alan`}
          />
          <CompactFact
            label="Proje/GitHub"
            value={hasRepo ? "Public repo paylaşıldı" : "Görüşmede doğrula"}
          />
          <CompactFact
            label="Senaryo"
            value={scenarioModeLabel(candidate)}
          />
        </div>

        <details className="mt-3 rounded-md border border-border bg-muted/20">
          <summary className="cursor-pointer p-3 text-sm font-medium">
            Kanıt detaylarını aç
          </summary>
          <div className="space-y-4 border-t border-border p-3 text-sm">
            <EvidenceChipGroup
              title="Test edilen yetenekler"
              items={candidate.selectedSkills}
              variant="secondary"
            />
            <EvidenceChipGroup
              title="Destekleyici yetenekler"
              items={candidate.supportingSkills}
              variant="outline"
            />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Proje notu
              </p>
              {hasRepo ? (
                <a
                  href={candidate.githubProject.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 break-all text-sm font-medium text-accent hover:underline"
                >
                  <Github className="h-4 w-4 shrink-0" />
                  <span className="break-all">{candidate.githubProject.repoUrl}</span>
                </a>
              ) : (
                <p className="mt-1 text-sm text-foreground">
                  Public repo paylaşılmadı; proje katkısı görüşmede doğrulanmalı.
                </p>
              )}
              {candidate.githubProject.note && (
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                  {compactPublicText(candidate.githubProject.note, 260)}
                </p>
              )}
            </div>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function CompactTechnicalAnswerCard({
  candidate,
  scenarioTemplate,
}: {
  candidate: CandidateApplication;
  scenarioTemplate: ScenarioTemplate;
}) {
  const isSenior =
    candidate.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  const answers = scenarioAnswerSummaries(candidate);
  return (
    <Card className="print-card border-border/70 bg-card">
      <CardContent className="p-4">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-sky-600" />
          <p className="text-sm font-semibold">
            {isSenior ? "Senior Teknik Liderlik Analizi" : "Teknik Cevap Özeti"}
          </p>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {compactPublicText(candidate.evaluation.summary, 220)}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <CompactFact
            label="Teknik skor"
            value={`${resolveTechnicalPerformance(candidate.evaluation)}/100`}
          />
          <CompactFact
            label="Senaryo bağlamı"
            value={
              candidate.scenarioPackage?.jobAnalysis?.sector ??
              scenarioTemplate.stack
            }
          />
          <CompactFact
            label="Değerlendirme"
            value={isSenior ? "Teknik liderlik" : "Teknik senaryo"}
          />
        </div>

        <details className="mt-3 rounded-md border border-border bg-muted/20">
          <summary className="cursor-pointer p-3 text-sm font-medium">
            Teknik cevap ve senaryo detaylarını aç
          </summary>
          <div className="space-y-4 border-t border-border p-3 text-sm">
            {candidate.scenarioPackage?.problemContext && (
              <DetailText
                title="Senaryo bağlamı"
                body={candidate.scenarioPackage.problemContext}
              />
            )}
            {answers.map((answer) => (
              <DetailText
                key={answer.label}
                title={answer.label}
                body={answer.value || "Cevap girilmedi."}
              />
            ))}
            {candidate.dynamicFollowUpAnswers?.length ? (
              <DetailText
                title="Follow-up cevapları"
                body={candidate.dynamicFollowUpAnswers
                  .filter((answer) => !/ai|yapay/i.test(answer.question))
                  .map((answer) => `${answer.question}: ${answer.answer}`)
                  .join("\n\n")}
              />
            ) : null}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function OwnershipSignalCard({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const measured = isOwnershipMeasured(candidate.evaluation);
  const score = candidate.evaluation.scoreBreakdown.ownershipScore;
  return (
    <Card className="print-card border-border/70 bg-card">
      <CardContent className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold">Kararı Sahiplenme Sinyali</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {measured
                ? "Follow-up veya doğrulama cevabından okunan karar sahiplenme sinyali."
                : "Bu başvuruda karar sahiplenme doğrudan ölçülmedi; görüşmede veya Verify Voice ile doğrulanmalı."}
            </p>
          </div>
          <Badge variant={measured ? confidenceBadge(candidate.evaluation.ownershipConfidence!) : "muted"} shape="pill">
            {measured && typeof score === "number"
              ? `${clampScore(score)}/100`
              : "Ölçülmedi"}
          </Badge>
        </div>
        {candidate.evaluation.ownershipSummary && (
          <p className="mt-3 text-sm leading-relaxed text-foreground/80">
            {compactPublicText(candidate.evaluation.ownershipSummary, 220)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function EvidenceChipGroup({
  title,
  items,
  variant,
}: {
  title: string;
  items: string[];
  variant: "secondary" | "outline";
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      {items.length ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <Badge key={item} variant={variant} className="text-[11px]">
              {item}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">
          Bu alanda kayıt bulunmuyor.
        </p>
      )}
    </div>
  );
}

function AiNarrativeDebugPanel({
  debugInfo,
}: {
  debugInfo: SafeAiNarrativeDebugInfo;
}) {
  return (
    <details className="no-print mt-5 rounded-lg border border-border bg-muted/20">
      <summary className="cursor-pointer px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Dev debug — NEDA Human Report AI
      </summary>
      <dl className="grid gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
        <DebugRow label="AI Narrative Status" value={debugInfo.status} />
        <DebugRow label="Provider" value={debugInfo.provider ?? "-"} />
        <DebugRow label="Model" value={debugInfo.model ?? "-"} />
        <DebugRow label="Cache Provider" value={debugInfo.cacheProvider ?? "-"} />
        <DebugRow label="Cache Status" value={debugInfo.cacheStatus ?? "-"} />
        <DebugRow label="Cache Key Preview" value={debugInfo.cacheKeyPreview ?? "-"} />
        <DebugRow label="Generated At" value={debugInfo.generatedAt ?? "-"} />
        <DebugRow
          label="Validation Warnings"
          value={String(debugInfo.validationWarningCount ?? 0)}
        />
      </dl>
    </details>
  );
}

function DebugRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-semibold text-foreground/75">{label}</dt>
      <dd className="mt-0.5 break-words">{value}</dd>
    </div>
  );
}




export function buildQuestionCards(
  report: NedaHumanReportLayerOutput | null,
  candidate: CandidateApplication
): QuestionCardModel[] {
  const context = buildQuestionContext(report, candidate);
  const roleSafeContext = buildRoleSafeInterviewContext(candidate);
  if (hasMissingTechnicalEvidence(candidate.evaluation)) {
    const sourceQuestions = dedupeStrings(
      [
        ...(candidate.evaluation.miniVerificationQuestions ?? []),
        ...(candidate.evaluation.interviewQuestions ?? []),
        ...(report?.recommendedInterviewQuestions ?? []),
      ].filter((item): item is string => Boolean(item?.trim()))
    );
    const fallbackQuestions = insufficientEvidenceFallbackQuestions(context);
    return finalizeQuestionCards(
      dedupeQuestionCards(
        [...sourceQuestions, ...fallbackQuestions].map((text, index) =>
          missingEvidenceQuestionToCard(text, index)
        )
      ),
      roleSafeContext
    );
  }
  const candidateSpecificCards = [
    ...(report?.interviewQuestionSet?.primaryQuestions ?? []),
    ...(report?.interviewQuestionSet?.deepDiveQuestions ?? []),
  ].map((question) => ({
    text: compactInterviewQuestion(question.question),
    category: normalizeQuestionCategory(question.category),
    reason: compactPublicText(question.why, 185),
    signals: [question.signal].filter(Boolean),
  }));

  if (candidateSpecificCards.length > 0) {
    return finalizeQuestionCards(
      dedupeQuestionCards(candidateSpecificCards),
      roleSafeContext
    );
  }

  const sourceQuestions = dedupeStrings(
    [
      ...(report?.recommendedInterviewQuestions ?? []),
      ...(candidate.evaluation.miniVerificationQuestions ?? []),
      ...(candidate.evaluation.interviewQuestions ?? []),
    ].filter((item): item is string => Boolean(item?.trim()))
  );
  const sourceCards = sourceQuestions.map(questionToCard);
  const fallbackCards = buildFallbackQuestionCards(context).map(questionToCard);
  const byCategory = new Map<InterviewQuestionCategory, QuestionCardModel>();

  for (const card of [...sourceCards, ...fallbackCards]) {
    const current = byCategory.get(card.category);
    if (
      !current ||
      (!isUsableInterviewQuestion(current.text) && isUsableInterviewQuestion(card.text))
    ) {
      byCategory.set(card.category, card);
    }
  }

  const requiredCategories = requiredQuestionCategories(context);
  const selected: QuestionCardModel[] = [];
  for (const category of requiredCategories) {
    const card = byCategory.get(category);
    if (card) selected.push(card);
  }

  for (const card of [...sourceCards, ...fallbackCards]) {
    if (selected.length >= TARGET_INTERVIEW_QUESTION_COUNT) break;
    if (selected.some((item) => item.category === card.category)) continue;
    selected.push(card);
  }

  if (selected.length < TARGET_INTERVIEW_QUESTION_COUNT) {
    for (const card of fallbackCards) {
      if (selected.length >= TARGET_INTERVIEW_QUESTION_COUNT) break;
      const normalized = normalizeDisplayText(card.text);
      if (selected.some((item) => normalizeDisplayText(item.text) === normalized)) {
        continue;
      }
      selected.push(card);
    }
  }

  return finalizeQuestionCards(selected, roleSafeContext);
}

function finalizeQuestionCards(
  cards: QuestionCardModel[],
  roleSafeContext: RoleSafeInterviewContext,
  targetCount = TARGET_INTERVIEW_QUESTION_COUNT
) {
  const sanitized = sanitizeRoleSafeInterviewCards(cards, roleSafeContext);
  if (!isFrontendApiStateInterviewContext(roleSafeContext)) {
    return sanitized.slice(0, targetCount);
  }

  const result: QuestionCardModel[] = [];
  const seen = new Set<string>();
  const append = (card: QuestionCardModel) => {
    const key = normalizeQuestionCardKey(card);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    result.push(card);
    return true;
  };

  for (const card of sanitized) {
    if (result.length >= targetCount) break;
    append(card);
  }

  let fallbackIndex = 0;
  while (result.length < targetCount && fallbackIndex < targetCount * 4) {
    const replacement = frontendSafeReplacement(fallbackIndex);
    append({
      text: replacement.question,
      category: normalizeQuestionCategory(replacement.category),
      reason: replacement.why,
      signals: [replacement.signal],
    });
    fallbackIndex += 1;
  }

  return result.slice(0, targetCount);
}

function normalizeQuestionCardKey(card: QuestionCardModel) {
  return normalizeDisplayText(card.text)
    .replace(/\bhangi\b/g, "")
    .replace(/\bnas[ıi]l\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function missingEvidenceQuestionToCard(
  text: string,
  index: number
): QuestionCardModel {
  const categories: InterviewQuestionCategory[] = [
    "Temel doğrulama",
    "Teknik kanıt sırası",
    "Kanıt eksikliği",
    "Canlı doğrulama",
  ];
  return {
    text: compactInterviewQuestion(text),
    category: categories[index % categories.length],
    reason:
      "Bu soru, yazılı teknik kanıt eksikliği nedeniyle temel doğrulama amacıyla önerilir.",
    signals:
      index === 0
        ? ["Kanıt eksikliği", "Temel doğrulama"]
        : ["Teknik kanıt sırası", "Canlı doğrulama"],
  };
}

export function formatFirstVerificationPoint(
  report: NedaHumanReportLayerOutput | null,
  candidate: CandidateApplication,
  fallback?: string
) {
  const context = buildQuestionContext(report, candidate);
  const raw =
    report?.firstVerificationPoint ??
    fallback ??
    report?.recommendedInterviewQuestions[0] ??
    candidate.evaluation.miniVerificationQuestions[0] ??
    candidate.evaluation.interviewQuestions[0] ??
    candidate.evaluation.risks[0] ??
    "";

  const cleanedRaw = cleanVerificationCopy(raw);
  const roleSafeContext = buildRoleSafeInterviewContext(candidate);
  const roleSafeCleanedRaw = sanitizeRoleSafeFirstVerificationPoint(
    cleanedRaw,
    roleSafeContext
  );

  if (
    roleSafeCleanedRaw &&
    !isGenericVerificationPoint(roleSafeCleanedRaw) &&
    hasDomainContext(roleSafeCleanedRaw)
  ) {
    return compactPublicText(limitSentences(roleSafeCleanedRaw, 2), 330);
  }

  if (context.isPaymentState) {
    return sanitizeRoleSafeFirstVerificationPoint(
      contextualFirstVerificationPoint(context),
      roleSafeContext
    );
  }
  if (context.isPermissionState) {
    return sanitizeRoleSafeFirstVerificationPoint(
      contextualFirstVerificationPoint(context),
      roleSafeContext
    );
  }
  if (context.isTelecomState) {
    return sanitizeRoleSafeFirstVerificationPoint(
      contextualFirstVerificationPoint(context),
      roleSafeContext
    );
  }
  if (context.isInventoryState) {
    return sanitizeRoleSafeFirstVerificationPoint(
      contextualFirstVerificationPoint(context),
      roleSafeContext
    );
  }
  if (context.isStateConsistency) {
    return sanitizeRoleSafeFirstVerificationPoint(
      contextualFirstVerificationPoint(context),
      roleSafeContext
    );
  }

  if (cleanedRaw) {
    return compactPublicText(limitSentences(publicCopy(roleSafeCleanedRaw), 2), 330).replace(
      /^Bu problem(i)?\b/i,
      "Adayın teknik kararı"
    );
  }
  return "Görüşmede adayın teknik kararını hangi kanıtlarla verdiği netleştirilmeli.";
}

function safeFirstVerificationDisplay(
  value: string,
  report: NedaHumanReportLayerOutput | null,
  candidate: CandidateApplication
) {
  const cleaned = cleanVerificationCopy(value);
  const context = buildQuestionContext(report, candidate);
  const roleSafeContext = buildRoleSafeInterviewContext(candidate);
  const roleSafeCleaned = sanitizeRoleSafeFirstVerificationPoint(
    cleaned,
    roleSafeContext
  );
  if (roleSafeCleaned && !isGenericVerificationPoint(roleSafeCleaned)) {
    return roleSafeCleaned;
  }
  if (context.isStateConsistency) {
    return sanitizeRoleSafeFirstVerificationPoint(
      contextualFirstVerificationPoint(context),
      roleSafeContext
    );
  }
  return "Görüşmede adayın teknik kararını hangi kanıtlarla verdiği netleştirilmeli.";
}

function contextualFirstVerificationPoint(context: QuestionContext) {
  if (context.isPaymentState) {
    return "Ödeme başarılı ama abonelik/paket state’i eski kaldığında hangi kayıt doğru kaynak kabul edilecek? Adayın payment transaction, subscription state ve operasyon paneli response’u arasında nasıl karar verdiği görüşmede netleşmeli.";
  }
  if (context.isPermissionState) {
    return "Yetki durumu, feature flag ve billing plan çeliştiğinde hangi kayıt doğru kaynak kabul edilecek? Adayın erişim, plan ve kullanıcı etkisi arasında nasıl karar verdiği görüşmede netleşmeli.";
  }
  if (context.isTelecomState) {
    return "Servis veya abone state’i farklı sistemlerde çeliştiğinde hangi kayıt doğru kaynak kabul edilecek? Adayın API response, servis state’i ve operasyon logları arasında nasıl karar verdiği görüşmede netleşmeli.";
  }
  if (context.isInventoryState) {
    return "Sipariş, stok veya ödeme kayıtları çeliştiğinde hangi kayıt doğru kaynak kabul edilecek? Adayın operasyon kaydı, servis response’u ve event/log akışı arasında nasıl karar verdiği görüşmede netleşmeli.";
  }
  return "Servisler farklı state gösterdiğinde adayın ilk bakacağı iki kanıt netleşmeli. API response, DB kaydı veya event/log akışı arasında nasıl karar verdiği görüşmede açılmalı.";
}

function buildQuestionContext(
  report: NedaHumanReportLayerOutput | null,
  candidate: CandidateApplication
): QuestionContext {
  const scenario = candidate.scenarioPackage;
  const text = [
    scenario?.title,
    scenario?.variant,
    scenario?.scenarioType,
    scenario?.companyContext,
    scenario?.problemContext,
    ...(scenario?.reportedProblems ?? []),
    scenario?.candidateTask,
    ...(scenario?.expectedStrongSignals ?? []),
    ...(scenario?.weakSignals ?? []),
    scenario?.jobAnalysis?.companyName,
    scenario?.jobAnalysis?.jobTitle,
    scenario?.jobAnalysis?.roleFamily,
    scenario?.jobAnalysis?.sector,
    scenario?.jobAnalysis?.productType,
    report?.humanSummary,
    report?.firstVerificationPoint,
    ...(report?.recommendedInterviewQuestions ?? []),
    ...(report?.mainRisks ?? []),
    ...(candidate.evaluation.interviewQuestions ?? []),
    ...(candidate.evaluation.miniVerificationQuestions ?? []),
    ...(candidate.evaluation.risks ?? []),
    candidate.evaluation.summary,
    ...scenarioAnswerSummaries(candidate).map((answer) => answer.value),
  ]
    .filter((item): item is string => Boolean(item?.trim()))
    .join(" ");

  const lower = text.toLocaleLowerCase("tr-TR");
  const isPaymentState =
    /payment|ödeme|abonelik|subscription|paket|checkout/.test(lower);
  const isPermissionState =
    /permission|yetki|feature flag|billing plan|entitlement|erişim/.test(lower);
  const isTelecomState =
    /telecom|telco|servis state|service state|subscriber|abone|provision/.test(
      lower
    );
  const isInventoryState =
    /stok|inventory|sipariş|order state|refund|return/.test(lower);
  const isStateConsistency =
    isPaymentState ||
    isPermissionState ||
    isTelecomState ||
    isInventoryState ||
    /state|veri tutarl|data consist|api response|db kayd|event|log|servisler farklı/.test(
      lower
    );

  return {
    searchText: lower,
    isPaymentState,
    isPermissionState,
    isTelecomState,
    isInventoryState,
    isStateConsistency,
    needsProjectProof: !hasPublicRepo(candidate.githubProject.repoUrl),
  };
}

function buildRoleSafeInterviewContext(
  candidate: CandidateApplication
): RoleSafeInterviewContext {
  const scenario = candidate.scenarioPackage;
  const job = scenario?.jobAnalysis;
  return {
    jobTitle: job?.jobTitle,
    roleFamily: job?.roleFamily,
    seniority: job?.seniority ?? candidate.experienceLevel,
    sector: job?.sector,
    scenarioTitle: scenario?.title,
    scenarioType: scenario?.scenarioType,
    candidateTask: scenario?.candidateTask,
    testedSkills: scenario?.testedSkills,
    measuredSkillAreas: scenario?.measuredSkillAreas,
    candidateAnswers: scenarioAnswerSummaries(candidate).map((answer) => answer.value),
  };
}

function requiredQuestionCategories(
  context: QuestionContext
): InterviewQuestionCategory[] {
  if (context.isStateConsistency) {
    return ["Doğru kaynak", "Production risk", "Reconciliation"];
  }
  if (context.needsProjectProof) {
    return ["Teknik kanıt sırası", "Gerçek proje / GitHub", "Test / kalite"];
  }
  return ["Teknik kanıt sırası", "Production risk", "Trade-off"];
}

function buildFallbackQuestionCards(context: QuestionContext): string[] {
  if (context.isPaymentState) {
    return [
      "Ödeme başarılı görünüyor ama abonelik state’i eski kalıyorsa hangi kaydı doğru kaynak kabul edersin? Payment transaction, subscription state ve operasyon paneli response’u çeliştiğinde kararını nasıl verirsin?",
      "Bu çözümü canlıya almadan önce duplicate callback, retry veya cache kaynaklı state bozulmasını engellemek için hangi guardrail/test kontrolünü eklersin?",
      "Bu hatanın tekrar etmediğini nasıl kanıtlarsın? Hangi test, monitoring veya reconciliation kontrolünü kurarsın?",
    ];
  }
  if (context.isPermissionState) {
    return [
      "Yetki durumu, feature flag ve billing plan çeliştiğinde hangi kaydı doğru kaynak kabul edersin?",
      "Bu kararı canlıya almadan önce yanlış yetki veya plan gösterimini engellemek için hangi guardrail/test kontrolünü eklersin?",
      "Bu tutarsızlığın tekrar etmediğini nasıl kanıtlarsın? Hangi monitoring veya reconciliation kontrolünü kurarsın?",
    ];
  }
  if (context.isTelecomState) {
    return [
      "Servis state’i, API response ve veri modeli çeliştiğinde hangi kaydı doğru kaynak kabul edersin?",
      "Bu çözümü canlıya almadan önce retry, cache veya operasyon paneli kaynaklı state bozulmasını nasıl engellersin?",
      "Bu tutarsızlığın tekrar etmediğini hangi monitoring, alert veya reconciliation kontrolüyle kanıtlarsın?",
    ];
  }
  if (context.isStateConsistency) {
    return [
      "Servisler farklı state gösterdiğinde hangi kaydı doğru kaynak kabul edersin?",
      "Bu çözümü canlıya almadan önce hangi production riskini guardrail/test kontrolüyle kapatırsın?",
      "Bu hatanın tekrar etmediğini hangi test, monitoring veya reconciliation kontrolüyle kanıtlarsın?",
    ];
  }
  const questions = [
    "Bu sorunu doğrulamak için ilk iki teknik kanıtın ne olurdu?",
    "Çözümü canlıya almadan önce hangi test veya kalite kontrolünü eklersin?",
    "Hızlı düzeltme ile kalıcı çözüm arasında hangi kritere göre karar verirsin?",
  ];
  if (context.needsProjectProof) {
    questions[1] =
      "Benzer bir problemi gerçek proje veya GitHub katkısında nasıl çözdüğünü örnekle anlatır mısın?";
  }
  return questions;
}

function insufficientEvidenceFallbackQuestions(context: QuestionContext): string[] {
  return [
    "Bu senaryoda yaşanan problemi kendi cümlelerinle açıklar mısın?",
    context.isStateConsistency
      ? "Ekrandaki sonuç ile kaynak veri farklı çıkarsa ilk hangi temel teknik kanıtı kontrol ederdin?"
      : "İlk hangi temel teknik kanıtı kontrol ederdin ve neden?",
    "Bu kontrol sırasını görüşmede kısa bir örnek üzerinden adım adım anlatabilir misin?",
  ];
}

function isGenericVerificationPoint(value: string) {
  const lower = publicCopy(value).toLocaleLowerCase("tr-TR").trim();
  return (
    /^bu problemi\b/.test(lower) ||
    /^bu problem\b/.test(lower) ||
    /^liste önceliği\b/.test(lower) ||
    /^incelenmeye değer\b/.test(lower) ||
    /^sıradaki aksiyon\b/.test(lower) ||
    /hangi iki teknik kanıtın karar verici/.test(lower) ||
    /teknik kararların kanıt sırası doğrulanmalı/.test(lower)
  );
}

function cleanVerificationCopy(value: string) {
  const clean = publicCopy(value).replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .filter((sentence) => {
      const lower = sentence.toLocaleLowerCase("tr-TR");
      return !/liste önceliği|sıradaki aksiyon|öncelikli aday|incelenmeye değer|yedek havuz|düşük öncelik|segment [abcd]/.test(
        lower
      );
    });
  return sentences.join(" ");
}

function hasDomainContext(value: string) {
  return /ödeme|payment|abonelik|subscription|paket|yetki|feature flag|billing plan|servis|service|api|db|event|log|stok|inventory|sipariş|order|state|doğru kaynak|doğru kayıt/i.test(
    value
  );
}

function positiveSignalsTitle(report: NedaHumanReportLayerOutput) {
  const segment = report.segmentReasoning.segment;
  if (
    segment === "C" ||
    segment === "D" ||
    report.primaryNarrativeLens === "long_but_low_evidence" ||
    report.primaryNarrativeLens === "low_fit" ||
    report.primaryNarrativeLens === "general_awareness_limited_depth"
  ) {
    return "Görülen Sınırlı Sinyaller";
  }
  return "Olumlu Sinyaller";
}

function questionToCard(text: string): QuestionCardModel {
  const category = questionCategory(text);
  return {
    text: compactInterviewQuestion(text),
    category,
    reason: questionReason(category),
    signals: questionSignals(category),
  };
}

function normalizeQuestionCategory(category: string): InterviewQuestionCategory {
  const normalized = category.toLocaleLowerCase("tr-TR");
  if (/doğru kaynak|kay[ıi]t karar/.test(normalized)) {
    return "Doğru kaynak / kayıt kararı";
  }
  if (/production|guardrail|canlı|risk/.test(normalized)) {
    return "Production risk / guardrail";
  }
  if (/reconciliation|kalıcı/.test(normalized)) {
    return "Reconciliation / kalıcı doğrulama";
  }
  if (/github|proje/.test(normalized)) {
    return "Gerçek proje / GitHub doğrulama";
  }
  if (/trade/.test(normalized)) return "Trade-off / karar gerekçesi";
  if (/ownership|sahiplen/.test(normalized)) {
    return "Ownership / cevabı sahiplenme";
  }
  if (/test|kalite/.test(normalized)) return "Test / kalite kanıtı";
  if (/ai|yapay/.test(normalized)) return "AI kullanım sahiplenmesi";
  if (/skill|yetenek/.test(normalized)) return "Skill match doğrulama";
  return "Teknik kanıt sırası";
}

function dedupeQuestionCards(cards: QuestionCardModel[]) {
  const seen = new Set<string>();
  const result: QuestionCardModel[] = [];
  for (const card of cards) {
    const key = normalizeDisplayText(card.text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(card);
  }
  return result;
}

function isUsableInterviewQuestion(text: string) {
  const lower = text.toLocaleLowerCase("tr-TR");
  return (
    text.length >= 32 &&
    /hangi|nasıl|ne olur|ne olurdu|neden|anlat|açıkla|edersin|ederdin|kurarsın|kanıtlarsın|doğrularsın|eklersin/.test(
      lower
    )
  );
}

export function questionCategory(question: string): InterviewQuestionCategory {
  const lower = question.toLocaleLowerCase("tr-TR");
  if (
    /source of truth|doğru kabul|doğru kaynak|doğru kayıt|hangi kayıt|hangi kaydı|hangi servis|hangi veri doğru|state çeliş/.test(
      lower
    )
  ) {
    return "Doğru kaynak";
  }
  if (/github|repo|proje|gerçek örnek|katkı|incident/.test(lower)) {
    return "Gerçek proje / GitHub";
  }
  if (
    /tekrar etmediğini|reconciliation|tutarsız kayıt|düzeltme job|monitoring|alert|yakalamak|kalıcı doğrul/.test(
      lower
    )
  ) {
    return "Reconciliation";
  }
  if (
    /canlıya almadan|production|guardrail|risk|rollback|duplicate callback|retry|cache|üretim|rollout/.test(
      lower
    )
  ) {
    return "Production risk";
  }
  if (/test|kalite|regression|doğrulama planı/.test(lower)) {
    return "Test / kalite";
  }
  if (/geçici çözüm|kalıcı çözüm|trade-off|karar kriteri|hızlı çözüm/.test(lower)) {
    return "Trade-off";
  }
  if (/kendi cümle|nasıl savunursun|neden bu kararı|kararını açıkla|sahiplen/.test(lower)) {
    return "Ownership";
  }
  if (/log|api|db|kanıt|event|request|response|ilk bakacağın|doğrularsın/.test(lower)) {
    return "Teknik kanıt sırası";
  }
  return "Teknik kanıt sırası";
}

function questionReason(category: InterviewQuestionCategory) {
  const reasons: Record<InterviewQuestionCategory, string> = {
    "Doğru kaynak":
      "Aday veri tutarsızlığını fark ediyor; çelişki durumunda hangi kaydı karar verici kabul edeceği netleşmeli.",
    "Doğru kaynak / kayıt kararı":
      "Aday veri tutarsızlığını fark ediyor; çelişki durumunda hangi kaydı karar verici kabul edeceği netleşmeli.",
    "Trade-off":
      "Aday çözüm öneriyor; hızlı düzeltme ile kalıcı çözüm arasındaki karar kriteri netleşmeli.",
    "Trade-off / karar gerekçesi":
      "Aday çözüm öneriyor; hızlı düzeltme ile kalıcı çözüm arasındaki karar kriteri netleşmeli.",
    "Teknik kanıt sırası":
      "Aday teknik analiz yapıyor; ilk bakacağı log/API/DB kanıtlarını hangi sırayla kullanacağı somutlaşmalı.",
    "Production risk":
      "Aday çözüm öneriyor; canlıya almadan önce hangi riski nasıl kapatacağını açıklamalı.",
    "Production risk / guardrail":
      "Aday çözüm öneriyor; canlıya almadan önce hangi riski nasıl kapatacağını açıklamalı.",
    "Frontend state güvenliği":
      "Adayın component state, cache ve render koşullarını nasıl güvenceye aldığı netleşmeli.",
    "Request/state sırası":
      "Adayın eski request ve yeni response sırasını frontend state üzerinde nasıl yönettiği doğrulanmalı.",
    "UI veri tutarlılığı":
      "Adayın API response ile ekranda görünen liste arasındaki tutarlılığı nasıl doğruladığı netleşmeli.",
    "Loading/error state doğrulama":
      "Adayın loading, error ve başarılı response durumlarını hangi frontend testleriyle doğruladığı açılmalı.",
    Reconciliation:
      "Kalıcı çözüm yalnızca fix değildir; tekrar eden tutarsızlıkları yakalayacak kontrol akışı gerekir.",
    "Reconciliation / kalıcı doğrulama":
      "Kalıcı çözüm yalnızca fix değildir; tekrar eden tutarsızlıkları yakalayacak kontrol akışı gerekir.",
    "Gerçek proje / GitHub":
      "Yazılı cevap güçlü; benzer bir durumda gerçekten nasıl katkı verdiği görüşmede doğrulanmalı.",
    "Gerçek proje / GitHub doğrulama":
      "Yazılı cevap güçlü; benzer bir durumda gerçekten nasıl katkı verdiği görüşmede doğrulanmalı.",
    Ownership:
      "Aday cevabı sahipleniyor; teknik kararını kendi deneyimi ve kanıtlarıyla savunması beklenir.",
    "Ownership / cevabı sahiplenme":
      "Aday cevabı sahipleniyor; teknik kararını kendi deneyimi ve kanıtlarıyla savunması beklenir.",
    "Test / kalite":
      "Aday çözüm öneriyor; bunun gerçekten çalıştığını nasıl doğrulayacağını açıklamalı.",
    "Test / kalite kanıtı":
      "Aday çözüm öneriyor; bunun gerçekten çalıştığını nasıl doğrulayacağını açıklamalı.",
    "AI kullanım sahiplenmesi":
      "AI kullanımı beyanı varsa nihai teknik kararın aday tarafından kanıtla sahiplenildiği netleşmeli.",
    "Skill match doğrulama":
      "Ana yetenek beyanı rol uyumu sinyalidir; teknik cevapla nasıl desteklendiği doğrulanmalı.",
    "Temel doğrulama":
      "Yazılı teknik kanıt eksik olduğu için adayın senaryoyu kendi cümleleriyle anlayıp anlamadığı doğrulanmalı.",
    "Kanıt eksikliği":
      "Yazılı cevap karar destekleyici teknik kanıt üretmedi; temel kanıt sırası görüşmede netleşmeli.",
    "Canlı doğrulama":
      "Adayın teknik yaklaşımı yazılı yanıttan doğrulanamadığı için kısa canlı doğrulama gerekir.",
  };
  return compactPublicText(reasons[category], 175);
}

function questionSignals(category: InterviewQuestionCategory) {
  const signals: Record<InterviewQuestionCategory, string[]> = {
    "Doğru kaynak": ["Doğru kaynak kararı"],
    "Doğru kaynak / kayıt kararı": ["Doğru kaynak kararı"],
    "Teknik kanıt sırası": ["Teknik kanıt sırası"],
    "Production risk": ["Production risk sahiplenmesi"],
    "Production risk / guardrail": ["Production risk sahiplenmesi"],
    "Frontend state güvenliği": ["Frontend state güvenliği"],
    "Request/state sırası": ["Request/state sırası"],
    "UI veri tutarlılığı": ["UI veri tutarlılığı"],
    "Loading/error state doğrulama": ["Loading/error state doğrulama"],
    Reconciliation: ["Kalıcı doğrulama"],
    "Reconciliation / kalıcı doğrulama": ["Kalıcı doğrulama"],
    "Gerçek proje / GitHub": ["Gerçek proje kanıtı"],
    "Gerçek proje / GitHub doğrulama": ["Gerçek proje kanıtı"],
    "Trade-off": ["Trade-off kararı"],
    "Trade-off / karar gerekçesi": ["Trade-off kararı"],
    Ownership: ["Karar sahiplenme"],
    "Ownership / cevabı sahiplenme": ["Karar sahiplenme"],
    "Test / kalite": ["Test/kalite kanıtı"],
    "Test / kalite kanıtı": ["Test/kalite kanıtı"],
    "AI kullanım sahiplenmesi": ["AI kullanım sahiplenmesi"],
    "Skill match doğrulama": ["Skill match doğrulama"],
    "Temel doğrulama": ["Temel doğrulama"],
    "Kanıt eksikliği": ["Kanıt eksikliği"],
    "Canlı doğrulama": ["Canlı doğrulama"],
  };
  return signals[category];
}

function buildInterviewChecklist(
  questions: QuestionCardModel[],
  firstVerificationPoint: string
) {
  const items = [
    ...questions.flatMap((question) => question.signals),
    compactEvidenceLabel(firstVerificationPoint),
    "Karar sahiplenme",
  ];
  const compact = compactEvidenceList(items, 4);
  return compact.length
    ? compact
    : ["Teknik kanıt sırası", "Karar sahiplenme"];
}

function resolveTechnicalPerformance(evaluation: Evaluation) {
  return clampScore(
    evaluation.scoreBreakdown.technicalScenarioScore ??
      averageSkillScore(evaluation.skillAreaScores) ??
      evaluation.overallFit
  );
}

function resolveScoreItems(candidate: CandidateApplication): ScoreMapItem[] {
  const evaluation = candidate.evaluation;
  const breakdown = evaluation.scoreBreakdown;
  const items: ScoreMapItem[] = [];

  addScoreItem(items, "technical", "Teknik Senaryo", breakdown.technicalScenarioScore);
  addScoreItem(items, "technical", "Yetenek Tutarlılığı", breakdown.skillConsistencyScore);

  if (hasGithubOrProjectEvidence(candidate.githubProject)) {
    addScoreItem(
      items,
      "supporting",
      "GitHub / Proje Kanıtı",
      breakdown.githubEvidenceScore,
      hasPublicRepo(candidate.githubProject.repoUrl)
        ? undefined
        : "Otomatik doğrulanmadı; görüşmede kısa proje örneğiyle teyit edilmeli."
    );
  } else {
    items.push({
      type: "status",
      group: "supporting",
      label: "GitHub / Proje Kanıtı",
      status: "Sunulmadı",
      note:
        "GitHub/proje kanıtı sunulmadığı için bu alan değerlendirmeye dahil edilmedi.",
    });
  }
  addScoreItem(items, "supporting", "Motivasyon", breakdown.motivationScore);
  addScoreItem(items, "supporting", "Çalışma Tarzı", breakdown.workStyleScore);

  if (isOwnershipMeasured(evaluation)) {
    addScoreItem(
      items,
      "supporting",
      "Kararı Sahiplenme",
      breakdown.ownershipScore ?? undefined
    );
  } else {
    items.push({
      type: "status",
      group: "supporting",
      label: "Kararı Sahiplenme",
      status: "Ölçülmedi",
      note: "Görüşmede veya Verify Voice ile doğrulanacak.",
    });
  }

  if (items.some((item) => item.type === "score")) return items;

  return Object.entries(evaluation.skillAreaScores)
    .map(([key, raw]) => ({
      type: "score" as const,
      group: "technical" as const,
      label: skillAreaLabel(key),
      value: clampScore(
        typeof raw === "number" ? raw : (raw as SkillAreaEvaluation).score
      ),
    }))
    .filter((bar) => bar.value > 0)
    .slice(0, 8);
}

function addScoreItem(
  items: ScoreMapItem[],
  group: "technical" | "supporting",
  label: string,
  value: number | null | undefined,
  note?: string
) {
  if (typeof value !== "number") return;
  items.push({ type: "score", group, label, value: clampScore(value), note });
}


function buildSkillAreaScoreRows(candidate: CandidateApplication): SkillAreaScoreRow[] {
  const evaluation = candidate.evaluation;
  const isDataAnalyticsCandidate =
    /data|analytics|analyst|metric|metrik|dashboard|funnel|sql|event/i.test(
      [
        candidate.scenarioPackage?.jobAnalysis?.roleFamily,
        candidate.scenarioPackage?.jobAnalysis?.jobTitle,
        candidate.scenarioPackage?.scenarioType,
        candidate.scenarioPackage?.title,
      ]
        .filter(Boolean)
        .join(" ")
    );
  const blockedDataKeys = new Set([
    "ui_component",
    "state_interaction",
    "api_data_flow",
    "error_debugging",
    "typescript_safety",
    "code_quality",
    "testing",
  ]);
  return Object.entries(evaluation.skillAreaScores ?? {})
    .filter(([key]) => !isDataAnalyticsCandidate || !blockedDataKeys.has(key))
    .map(([key, raw]) => {
      const detail =
        typeof raw === "number"
          ? {
              score: raw,
              confidence: evaluation.evidenceConfidence,
              evidenceNote: "Bu alan için ayrı kanıt notu bulunmuyor.",
            }
          : {
              score: raw.score,
              confidence: raw.confidence,
              evidenceNote: raw.evidenceNote,
            };
      if (typeof detail.score !== "number") return null;
      const unmeasured = isSkillAreaUnmeasured(raw, detail);
      return {
        key,
        label: skillAreaLabel(key),
        score: clampScore(detail.score),
        confidence: detail.confidence,
        evidenceNote: detail.evidenceNote?.replace(/^Ölçülmedi:\s*/i, "") ?? "",
        unmeasured,
      };
    })
    .filter((row): row is SkillAreaScoreRow => Boolean(row));
}

function isSkillAreaUnmeasured(
  raw: SkillAreaEvaluation | number,
  detail: SkillAreaEvaluation
) {
  if (typeof raw !== "number") {
    const extended = raw as SkillAreaEvaluation & {
      measured?: boolean;
      isMeasured?: boolean;
      status?: string;
    };
    if (extended.measured === false || extended.isMeasured === false) return true;
    if (extended.status === "not_measured") return true;
  }

  const note = publicCopy(detail.evidenceNote ?? "").toLocaleLowerCase("tr-TR");
  const hasUnmeasuredNote =
    /^ölçülmedi:/i.test(detail.evidenceNote ?? "") ||
    /ölçülmedi|doğrudan ölçmez|doğrudan test etmez|bu senaryo .* ölçmez|kapsam dışı/i.test(
      note
    );
  return detail.score === 0 && detail.confidence === "LOW" && hasUnmeasuredNote;
}

function confidenceLongLabel(confidence: EvidenceConfidence) {
  const labels: Record<EvidenceConfidence, string> = {
    HIGH: "Yüksek güven",
    MEDIUM: "Orta güven",
    LOW: "Düşük güven",
  };
  return labels[confidence];
}

function averageSkillScore(scores: Evaluation["skillAreaScores"]) {
  const values = Object.values(scores)
    .map((value) =>
      typeof value === "number" ? value : (value as SkillAreaEvaluation).score
    )
    .filter((value) => typeof value === "number" && value > 0);
  if (!values.length) return undefined;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function skillAreaLabel(key: string) {
  const labels: Record<string, string> = {
    ui_component: "UI / Component",
    state_interaction: "State ve Etkileşim",
    api_data_flow: "API ve Veri Akışı",
    error_debugging: "Hata Yönetimi / Debugging",
    typescript_safety: "TypeScript / Kod Güvenliği",
    code_quality: "Kod Kalitesi",
    testing: "Test ve Kalite",
    communication: "Teknik İletişim",
    sql_querying: "SQL / Veri Sorgulama",
    event_tracking: "Event Tracking",
    metric_definition: "Metric Definition",
    data_validation: "Data Validation",
    funnel_retention: "Funnel / Retention Analysis",
    dashboard_consistency: "Dashboard Tutarlılığı",
    segment_cohort: "Segment / Cohort Analizi",
    product_analytics_reasoning: "Product Analytics Reasoning",
    architecture_standardization: "Mimari Standardizasyon",
    report_api_design: "Report API / Dashboard Tasarımı",
    metric_governance: "Metric Governance",
    data_validation_architecture: "Validation Mimarisi",
    production_readiness: "Production Readiness",
    fullstack_product: "Full-stack Ürün Geliştirme",
    technical_leadership: "Teknik Liderlik",
  };
  return labels[key] ?? key;
}

export function buildDecisionBadges(
  report: NedaHumanReportLayerOutput | null,
  candidate: CandidateApplication,
  technicalScore: number
): DecisionBadgeModel[] {
  const badges: DecisionBadgeModel[] = [];
  const corpus = [
    report?.firstVerificationPoint,
    ...(report?.recommendedInterviewQuestions ?? []),
    ...(report?.mainRisks ?? []),
    ...(candidate.evaluation.interviewQuestions ?? []),
    ...(candidate.evaluation.miniVerificationQuestions ?? []),
    candidate.evaluation.miniVerificationReason,
    candidate.evaluation.summary,
  ]
    .filter((item): item is string => Boolean(item?.trim()))
    .join(" ");

  if (technicalScore >= 85) {
    badges.push({
      label: "Teknik kanıt güçlü",
      variant: "success",
      icon: "technical",
    });
  } else if (technicalScore < 60) {
    badges.push({
      label: "Teknik sinyal sınırlı",
      variant: "warning",
      icon: "technical",
    });
  }
  if (candidate.evaluation.evidenceConfidence === "MEDIUM") {
    badges.push({ label: "Orta güven", variant: "info", icon: "confidence" });
  }
  if (candidate.evaluation.evidenceConfidence === "LOW") {
    badges.push({
      label: "Düşük kanıt güveni",
      variant: "warning",
      icon: "confidence",
    });
  }
  const englishBadge = englishRoleFitBadge(candidate.evaluation);
  if (englishBadge) {
    badges.push({
      label: englishBadge,
      variant:
        candidate.evaluation.englishEvaluation?.evidenceConfidence === "LOW"
          ? "muted"
          : "info",
      icon: "english",
    });
  }
  if (!hasGithubOrProjectEvidence(candidate.githubProject)) {
    badges.push({
      label: "Proje kanıtı sunulmadı",
      variant: "muted",
      icon: "project",
    });
  } else if (!hasPublicRepo(candidate.githubProject.repoUrl)) {
    badges.push({
      label: "Proje katkısı doğrulanmalı",
      variant: "warning",
      icon: "project",
    });
  }
  const hasSourceSignal = hasSourceDecisionSignal(corpus);
  const hasGuardrail = hasGuardrailSignal(corpus);
  if (hasSourceSignal) {
    badges.push({
      label: "Doğru kaynak sorulmalı",
      variant: "info",
      icon: "source",
    });
  }
  if (hasGuardrail) {
    badges.push({
      label: "Test/guardrail doğrulanmalı",
      variant: "info",
      icon: "guardrail",
    });
  }
  const skillRatio = coreSkillMatchRatio(candidate);
  if (typeof skillRatio === "number" && skillRatio >= 0.75) {
    badges.push({
      label: "Ana yetenek uyumu güçlü",
      variant: "success",
      icon: "skill",
    });
  }
  if (hasAiUsageDeclared(candidate)) {
    badges.push({ label: "AI kullanımı beyan edildi", variant: "muted", icon: "ai" });
  }
  if (
    report?.finalRecommendation.interviewAction === "verify_voice_pending" ||
    /verify voice|sesli doğrulama/i.test(report?.voiceInterviewContext ?? "")
  ) {
    badges.push({
      label: "Sesli doğrulama önerilir",
      variant: "info",
      icon: "voice",
    });
  }
  if (
    (report?.finalRecommendation.interviewAction === "verify_in_interview" ||
      candidate.evaluation.miniVerificationRequired) &&
    !hasSourceSignal &&
    !hasGuardrail
  ) {
    badges.push({ label: "Gözden geçir", variant: "info", icon: "source" });
  }
  if (hasSupportingSkillContext(candidate)) {
    badges.push({
      label: "Destekleyici yetenekler profil sinyali",
      variant: "muted",
      icon: "skill",
    });
  }
  if (isOwnershipMeasured(candidate.evaluation)) {
    const score = candidate.evaluation.scoreBreakdown.ownershipScore;
    if (typeof score === "number" && score >= 75) {
      badges.push({
        label: "Karar sahiplenme güçlü",
        variant: "success",
        icon: "ownership",
      });
    }
  } else {
    badges.push({
      label: "Karar sahiplenme doğrulanmalı",
      variant: "muted",
      icon: "ownership",
    });
  }
  if (/test|kalite|regression|guardrail/i.test(corpus)) {
    badges.push({
      label: "Test/kalite kanıtı sınırlı",
      variant: "warning",
      icon: "guardrail",
    });
  }
  return dedupeByLabel(badges).slice(0, 7);
}

function englishRoleFitBadge(evaluation: Evaluation) {
  const english = evaluation.englishEvaluation;
  if (!english?.enabled) return null;
  if (english.evidenceConfidence === "LOW" && english.score <= 10) {
    return "İngilizce Rol Uyumu: Kanıt yok";
  }
  if (english.score >= 80) return "İngilizce Rol Uyumu: Güçlü";
  if (english.score >= 55) return "İngilizce Rol Uyumu: Orta";
  return "İngilizce Rol Uyumu: Zayıf";
}

function hasMissingTechnicalEvidence(evaluation: Evaluation) {
  const technicalScore = evaluation.scoreBreakdown.technicalScenarioScore ?? 0;
  const text = [
    evaluation.summary,
    evaluation.nedaCandidateCommentShort,
    evaluation.nedaCandidateCommentDetailed,
    evaluation.miniVerificationReason,
    ...(evaluation.risks ?? []),
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  return (
    technicalScore <= 10 &&
    /yazılı teknik yanıtları değerlendirilebilir kanıt içermiyor|teknik kanıt eksik|değerlendirilebilir kanıt içermiyor|temel senaryo anlama/.test(
      text
    )
  );
}

function hasSourceDecisionSignal(value: string) {
  return /source of truth|doğru kaynak|doğru kayıt|doğru kabul|hangi kayıt|hangi kaydı|state çeliş|hangi veri doğru/i.test(
    publicCopy(value)
  );
}

function hasGuardrailSignal(value: string) {
  return /guardrail|test|kalite|reconciliation|monitoring|alert|production|canlıya almadan|retry|duplicate callback|cache|rollback/i.test(
    publicCopy(value)
  );
}

function coreSkillMatchRatio(candidate: CandidateApplication) {
  const profile =
    candidate.candidateSkillProfile ?? candidate.scenarioPackage?.candidateSkillProfile;
  const ratio = profile?.coreSkillMatchRatio ?? profile?.testedSkillMatchRatio;
  return typeof ratio === "number" ? ratio : null;
}

function hasSupportingSkillContext(candidate: CandidateApplication) {
  const profile =
    candidate.candidateSkillProfile ?? candidate.scenarioPackage?.candidateSkillProfile;
  if (!profile || profile.supportingSkillsScored !== false) return false;
  const selectedCount =
    profile.selectedSupportingSkills?.length ??
    profile.selectedSupportingSkillOptionIds?.length ??
    profile.supportingSkills?.length ??
    0;
  return selectedCount > 0;
}

function hasAiUsageDeclared(candidate: CandidateApplication) {
  const values = [
    candidate.evaluation.aiUsageDeclared,
    candidate.evaluation.aiUsageExplanation,
    candidate.technicalFollowUp.aiUsage,
  ]
    .filter((value): value is string => Boolean(value))
    .map((value) => String(value).toLocaleLowerCase("tr-TR"));

  if (!values.length) return false;
  if (values.some((value) => /hayır|kullanmadım|no\b/.test(value))) return false;
  return values.some((value) => /evet|kullandım|yapay zeka|chatgpt|\bai\b/.test(value));
}

function buildDecisionSentence(
  report: NedaHumanReportLayerOutput | null,
  candidate: CandidateApplication
) {
  if (report?.finalRecommendation.reason) {
    const reason = cleanDecisionReason(report.finalRecommendation.reason);
    if (reason) return compactPublicText(limitSentences(reason, 2), 260);
  }
  if (report?.humanSummary) return compactPublicText(limitSentences(report.humanSummary, 2), 260);
  return `${SEGMENT_LABEL[candidate.evaluation.segment]}. ${SEGMENT_DESCRIPTION[candidate.evaluation.segment]}`;
}

function cleanDecisionReason(value: string) {
  const clean = publicCopy(value).replace(/\s+/g, " ").trim();
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .filter((sentence) => {
      const lower = sentence.toLocaleLowerCase("tr-TR");
      return !/liste önceliği|sıradaki aksiyon/.test(lower);
    });
  return sentences.join(" ");
}

function buildDecisionContextNote(
  report: NedaHumanReportLayerOutput | null,
  candidate: CandidateApplication,
  technicalScore: number
) {
  const listPriority = report?.finalRecommendation.listPriority;
  const isPriorityB =
    candidate.evaluation.segment === "B" && listPriority === "priority_candidate";
  const technicalHigherThanFit = technicalScore - candidate.evaluation.overallFit >= 8;
  const mediumOrLowEvidence = candidate.evaluation.evidenceConfidence !== "HIGH";
  if (!isPriorityB && !technicalHigherThanFit && !mediumOrLowEvidence) {
    return undefined;
  }
  if (isPriorityB || technicalHigherThanFit) {
    return "Teknik performans güçlü olduğu için aday öncelikli incelenir; genel uygunluk proje kanıtı ve karar sahiplenme doğrulanana kadar temkinli kalır.";
  }
  if (mediumOrLowEvidence) {
    return "Bu karar mevcut yazılı kanıtlarla verilir; eksik kanıt alanları görüşmede netleştirilmelidir.";
  }
  return undefined;
}

function buildVerifiedEvidence(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const items = [
    "Teknik senaryo cevabı",
    candidate.evaluation.evidenceConfidence === "HIGH"
      ? "Teknik kanıt yoğunluğu"
      : undefined,
    report?.segmentReasoning.supportingEvidence[0],
    candidate.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION"
      ? "Senior teknik liderlik değerlendirmesi"
      : "Problem framing",
  ].filter((item): item is string => Boolean(item));
  return compactEvidenceList(items);
}

export function buildTechnicalStrongSignals(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const roleSafeContext = buildRoleSafeInterviewContext(candidate);
  const rawItems = [
    ...(report?.positiveSignals ?? []),
    ...candidate.evaluation.strengths,
  ].filter((item) => !isTechnicalSignalNoise(item));
  const compactItems = rawItems
    .map((item) => compactTechnicalSignalItem(item, "strong"))
    .filter((item): item is string => Boolean(item));
  const corpus = technicalReviewCorpus(candidate, report);
  const isFrontendStateScenario = isFrontendApiStateInterviewContext(
    roleSafeContext
  );
  const inferred = isFrontendStateScenario
    ? [
        /api|request|response|kanıt|debug|network|state/i.test(corpus)
          ? "API response, browser network ve component state kanıtlarına değiniyor."
          : undefined,
        /stale|eski data|previous data|request sırası|race|cache/i.test(corpus)
          ? "Stale data ve request sırası riskini fark ediyor."
          : undefined,
        /loading|error|empty state|test|kalite/i.test(corpus)
          ? "Loading/error state doğrulamasını düşünüyor."
          : undefined,
      ].filter((item): item is string => Boolean(item))
    : [
        /log|api|db|request|response|kanıt|debug/i.test(corpus)
          ? "Log/API/DB kanıtlarına değiniyor."
          : undefined,
        /reconciliation|monitoring|alert|kalıcı doğrulama/i.test(corpus)
          ? "Kalıcı doğrulama akışını düşünüyor."
          : undefined,
        /idempotency|retry|duplicate callback/i.test(corpus)
          ? "Retry/idempotency riskini fark ediyor."
          : undefined,
        /cache|endpoint|response/i.test(corpus)
          ? "Cache/API ayrımını fark ediyor."
          : undefined,
      ].filter((item): item is string => Boolean(item));

  return sanitizeRoleSafeReportTexts(
    dedupeSignals([...compactItems, ...inferred]),
    roleSafeContext
  ).slice(0, 6);
}

export function buildTechnicalWeakSignals(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const roleSafeContext = buildRoleSafeInterviewContext(candidate);
  const rawItems = [
    ...candidate.evaluation.risks,
    ...(report?.mainRisks ?? []),
  ].filter((item) => !isTechnicalSignalNoise(item));
  return sanitizeRoleSafeReportTexts(
    dedupeSignals(
      rawItems
        .map((item) => compactTechnicalSignalItem(item, "weak"))
        .filter((item): item is string => Boolean(item))
    ),
    roleSafeContext
  ).slice(0, 5);
}

export function buildTechnicalOpenPoints(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const corpus = technicalReviewCorpus(candidate, report);
  const roleSafeContext = buildRoleSafeInterviewContext(candidate);
  const isFrontendStateScenario = isFrontendApiStateInterviewContext(
    roleSafeContext
  );
  if (isFrontendStateScenario) {
    const frontendItems = [
      !hasPublicRepo(candidate.githubProject.repoUrl)
        ? "Gerçek projede benzer frontend state akışını nasıl çözdü?"
        : undefined,
      /api|request|response|state|veri tutarl|cache|render/i.test(corpus)
        ? "API response, component state ve UI render sırası netleştirilsin."
        : undefined,
      /stale|eski data|previous data|request sırası|race/i.test(corpus)
        ? "Eski request'in yeni liste state'ini ezmesi nasıl engelleniyor?"
        : undefined,
      /loading|error|test|kalite/i.test(corpus)
        ? "Loading/error state testleri istensin."
        : undefined,
      isOwnershipMeasured(candidate.evaluation)
        ? undefined
        : "Karar sahiplenme canlı sorulsun.",
    ].filter((item): item is string => Boolean(item));
    return dedupeSignals(frontendItems).slice(0, 6);
  }
  const items = [
    !hasPublicRepo(candidate.githubProject.repoUrl)
      ? "Gerçek projede hangi katkıyı yaptı?"
      : undefined,
    hasSourceDecisionSignal(corpus) || /state|veri tutarl|kayıt|response/i.test(corpus)
      ? "Doğru kaynak kararı netleştirilsin."
      : undefined,
    /log|api|db|request|response|kanıt|debug/i.test(corpus) ||
    candidate.evaluation.evidenceConfidence !== "HIGH"
      ? "Kanıt sırası açtırılsın."
      : undefined,
    hasGuardrailSignal(corpus)
      ? "Test/kalite örneği istensin."
      : undefined,
    /reconciliation|monitoring|alert|kalıcı|tekrar/i.test(corpus)
      ? "Kalıcı doğrulama akışı sorulsun."
      : undefined,
    /idempotency|retry|duplicate callback/i.test(corpus)
      ? "Retry/idempotency kontrolü açtırılsın."
      : undefined,
    isOwnershipMeasured(candidate.evaluation)
      ? undefined
      : "Karar sahiplenme canlı sorulsun.",
  ].filter((item): item is string => Boolean(item));

  return sanitizeRoleSafeReportTexts(dedupeSignals(items), roleSafeContext).slice(0, 6);
}

function compactTechnicalVerificationFocus(
  firstVerificationPoint: string,
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const focus = safeFirstVerificationDisplay(firstVerificationPoint, report, candidate);
  if (focus?.trim()) {
    return sanitizeRoleSafeReportText(
      compactPublicText(limitSentences(cleanVerificationCopy(focus), 2), 260),
      buildRoleSafeInterviewContext(candidate)
    );
  }
  return (
    buildTechnicalOpenPoints(candidate, report)[0] ??
    "Teknik karar kanıt sırası görüşmede netleştirilmeli."
  );
}

function technicalReviewCorpus(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  return publicCopy(
    [
      report?.humanSummary,
      report?.thinkingStyle,
      report?.firstVerificationPoint,
      ...(report?.positiveSignals ?? []),
      ...(report?.mainRisks ?? []),
      ...(candidate.evaluation.strengths ?? []),
      ...(candidate.evaluation.risks ?? []),
      candidate.evaluation.summary,
      candidate.evaluation.ownershipSummary,
      candidate.evaluation.miniVerificationReason,
      ...scenarioAnswerSummaries(candidate).map((answer) => answer.value),
    ]
      .filter((item): item is string => Boolean(item?.trim()))
      .join(" ")
  ).toLocaleLowerCase("tr-TR");
}

function compactTechnicalSignalItem(value: string, mode: "strong" | "weak") {
  if (isTechnicalSignalNoise(value)) return undefined;
  const text = publicCopy(value);
  const lower = text.toLocaleLowerCase("tr-TR");
  if (/github|proje katkısı|public repo/.test(lower)) {
    if (mode === "strong" && !/doğrulan|eksik|yok|bulunmad|otomatik/i.test(lower)) {
      return "Proje notu ek bağlam sağlıyor.";
    }
    return mode === "strong" ? undefined : "GitHub/proje katkısı doğrulanmadı.";
  }
  if (/source of truth|doğru kaynak|doğru kabul|hangi kayıt|hangi veri/.test(lower)) {
    return mode === "strong"
      ? "Doğru kaynak ilişkisini fark ediyor."
      : "Doğru kaynak kararı sınırlı.";
  }
  if (/reconciliation|monitoring|alert|kalıcı doğrulama/.test(lower)) {
    return mode === "strong"
      ? "Kalıcı doğrulama akışını düşünüyor."
      : "Kalıcı doğrulama detayı sınırlı.";
  }
  if (/idempotency|retry|duplicate callback|tekrar işleme/.test(lower)) {
    return mode === "strong"
      ? "Retry/idempotency riskini fark ediyor."
      : "Retry/idempotency kontrolü sınırlı.";
  }
  if (/test|kalite|regression|guardrail|canlı risk|production/.test(lower)) {
    return mode === "strong"
      ? "Canlı risk/test kontrolünü düşünüyor."
      : "Test/kalite kanıtı sınırlı.";
  }
  if (/log|api|db|request|response|kanıt|debug/.test(lower)) {
    return mode === "strong"
      ? "Log/API/DB kanıtlarına değiniyor."
      : "Kanıt sırası yeterince net değil.";
  }
  if (/cache|endpoint/.test(lower)) {
    return mode === "strong"
      ? "Cache/API ayrımını fark ediyor."
      : "Cache/API ayrımı sınırlı.";
  }
  return compactPublicText(text, 95);
}

function dedupeSignals(items: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of dedupeStrings(items)) {
    const key = normalizeSignalRoot(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function normalizeSignalRoot(value: string) {
  const text = normalizeDisplayText(value);
  if (/github|proje|repo/.test(text)) return "github-project";
  if (/dogru kaynak|kayit|hangi veri|state/.test(text)) return "source-decision";
  if (/test|kalite|guardrail|canli risk/.test(text)) return "test-quality";
  if (/kanit|log|api|db|request|response|debug/.test(text)) return "evidence-order";
  if (/reconciliation|monitoring|alert|kalici/.test(text)) return "reconciliation";
  if (/retry|idempotency|duplicate|tekrar/.test(text)) return "idempotency";
  if (/cache|endpoint/.test(text)) return "cache-endpoint";
  if (/sahiplenme|karar/.test(text)) return "ownership";
  return text;
}

function isTechnicalSignalNoise(value: string) {
  const text = publicCopy(value).toLocaleLowerCase("tr-TR").trim();
  if (!text) return true;
  return (
    /ilk\s*30|aday havuz|verify voice|sesli doğrulama|liste önceliği|segment [abcd]|overallfit|raw json|cache key/i.test(
      text
    ) ||
    (/[?？]$/.test(text) && text.length > 70)
  );
}

export function buildEvidenceToVerify(
  candidate: CandidateApplication,
  report: NedaHumanReportLayerOutput | null
) {
  const roleSafeContext = buildRoleSafeInterviewContext(candidate);
  const items = [
    !hasPublicRepo(candidate.githubProject.repoUrl)
      ? "Proje/GitHub katkısı"
      : undefined,
    isOwnershipMeasured(candidate.evaluation) ? undefined : "Karar sahiplenme",
    report?.firstVerificationPoint,
    report?.mainRisks[0],
    "Gerçek proje veya incident örneği",
  ].filter((item): item is string => Boolean(item));
  return sanitizeRoleSafeReportTexts(compactEvidenceList(items), roleSafeContext);
}


function isOwnershipMeasured(evaluation: Evaluation) {
  const score = evaluation.scoreBreakdown.ownershipScore;
  const summary = evaluation.ownershipSummary?.toLocaleLowerCase("tr-TR") ?? "";
  const looksLikeUnmeasuredZero =
    score === 0 &&
    !/zayıf|çeliş|sahiplenemedi|cevaplamadı|kaçamak|tutarsız/i.test(summary);
  return (
    typeof score === "number" &&
    !looksLikeUnmeasuredZero &&
    Boolean(evaluation.ownershipConfidence)
  );
}

function reportContext(candidate: CandidateApplication) {
  const scenario = candidate.scenarioPackage;
  return {
    jobTitle:
      scenario?.jobAnalysis?.jobTitle ??
      `${candidate.experienceLevel} Product Frontend Developer`,
    companyName: scenario?.jobAnalysis?.companyName,
    roleFamily: scenario?.jobAnalysis?.roleFamily,
    sector: scenario?.jobAnalysis?.sector,
    seniority:
      scenario?.jobAnalysis?.seniority ?? candidate.experienceLevel,
    scenarioTitle: scenario?.title,
    scenarioType: scenario?.scenarioType,
    candidateTask: scenario?.candidateTask,
    testedSkills: scenario?.testedSkills,
    measuredSkillAreas: scenario?.measuredSkillAreas,
    candidateAnswers: scenarioAnswerSummaries(candidate).map((answer) => answer.value),
  };
}


function hasPublicRepo(url: string) {
  return (
    /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/?$/i.test(url) &&
    !/internal-project-evidence|neda\/internal/i.test(url)
  );
}

function hasGithubOrProjectEvidence(project: CandidateApplication["githubProject"]) {
  return hasPublicRepo(project.repoUrl ?? "") || Boolean(project.note?.trim());
}


function extractVoiceTopic(value?: string) {
  if (!value) return "Sesli doğrulama sonucu henüz yok.";
  const lower = value.toLocaleLowerCase("tr-TR");
  if (/source of truth|doğru kabul|hangi kayıt|hangi kaydı/.test(lower)) {
    return "Sesli doğrulamada doğru kabul edilecek kayıt/kaynak kararı açılmalı.";
  }
  if (/production|canlı|rollback|reconciliation|guardrail/.test(lower)) {
    return "Sesli doğrulamada production risk ve geri dönüş kararı açılmalı.";
  }
  return "Sesli doğrulamada adayın yazılı teknik kararını kendi cümleleriyle açıklaması beklenir.";
}

function scenarioModeLabel(candidate: CandidateApplication) {
  if (candidate.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION") {
    return "Senior teknik liderlik";
  }
  return "Teknik senaryo";
}

function scenarioAnswerSummaries(candidate: CandidateApplication) {
  if (candidate.dynamicScenarioAnswers?.length) {
    return candidate.dynamicScenarioAnswers.slice(0, 4).map((answer) => ({
      label: answer.label,
      value: answer.value,
    }));
  }
  return [
    { label: "Problem analizi", value: candidate.scenario.problemAnalysis },
    { label: "Debugging yaklaşımı", value: candidate.scenario.debuggingApproach },
    { label: "Önerilen çözüm", value: candidate.scenario.proposedSolution },
  ];
}

function technicalAnswerSections(candidate: CandidateApplication) {
  if (candidate.dynamicScenarioAnswers?.length) {
    const dynamic = candidate.dynamicScenarioAnswers.slice(0, 8).map((answer) => ({
      label: answer.label,
      value: answer.value,
    }));
    const hasCode = dynamic.some((answer) => /kod|pseudo|code/i.test(answer.label));
    if (!hasCode) {
      dynamic.push({
        label: "Kod / Pseudo-code",
        value: candidate.scenario.codeSnippet ?? "",
      });
    }
    return dynamic;
  }
  return [
    { label: "Problem Analizi", value: candidate.scenario.problemAnalysis },
    {
      label: "Debugging / İnceleme Yaklaşımı",
      value: candidate.scenario.debuggingApproach,
    },
    { label: "Önerilen Çözüm", value: candidate.scenario.proposedSolution },
    { label: "Kod / Pseudo-code", value: candidate.scenario.codeSnippet ?? "" },
  ];
}

function followUpAnswerSections(candidate: CandidateApplication) {
  if (candidate.dynamicFollowUpAnswers?.length) {
    return candidate.dynamicFollowUpAnswers
      .filter((answer) => !/ai|yapay/i.test(answer.question))
      .map((answer) => ({
        label: answer.question,
        value: answer.answer,
      }));
  }
  return [
    {
      label: "Kritik teknik karar",
      value: candidate.technicalFollowUp.criticalDecision ?? "",
    },
    {
      label: "Trade-off seçimi",
      value: candidate.technicalFollowUp.tradeoffChoice ?? "",
    },
    {
      label: "Reproduction / test planı",
      value: candidate.technicalFollowUp.reproductionPlan ?? "",
    },
  ].filter((answer) => answer.value.trim());
}
