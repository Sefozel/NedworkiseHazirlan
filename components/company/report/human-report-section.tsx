import type * as React from "react";
import { Brain, CheckCircle2, HelpCircle, MessageSquareText } from "lucide-react";
import { ReportSection } from "@/components/company/report/report-section";
import {
  actionConsistencyNote,
  formatHumanReportForCompanyDisplay,
} from "@/lib/neda-human-report/display";
import type { SafeAiNarrativeDebugInfo } from "@/lib/neda-human-report/ai-narrative/debug";
import type {
  InterviewAction,
  ListPriority,
  NedaHumanReportLayerOutput,
} from "@/lib/neda-human-report/types";

export function HumanReportSection({
  report,
  overallFit,
  context,
  aiNarrativeDebug,
}: {
  report: NedaHumanReportLayerOutput;
  overallFit: number;
  context?: {
    roleFamily?: string;
    sector?: string;
    seniority?: string;
  };
  aiNarrativeDebug?: SafeAiNarrativeDebugInfo | null;
}) {
  const displayReport = formatHumanReportForCompanyDisplay(report, context);

  return (
    <ReportSection
      num="HR"
      icon={Brain}
      iconTone="info"
      title="NEDA’nın İnsan Yorumu"
      description="Mevcut skor ve kanıtları değiştirmeden, firma için okunabilir aday yorumu."
    >
      <div className="grid gap-3 md:grid-cols-3">
        <MiniCard
          title="Teknik Senaryo Performansı"
          value={`${overallFit}/100`}
          description={actionConsistencyNote(displayReport)}
        />
        <MiniCard
          title="Liste Önceliği"
          value={listPriorityLabel(displayReport.finalRecommendation.listPriority)}
          description="Yazılı teknik kanıtlara göre öncelikli incelenebilir."
        />
        <MiniCard
          title="Görüşme Aksiyonu"
          value={interviewActionLabel(displayReport.finalRecommendation.interviewAction)}
          description={displayReport.finalRecommendation.suggestedNextAction}
        />
      </div>

      <div className="print-card mt-5 rounded-lg border border-border bg-muted/20 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          NEDA’nın Aday Yorumu
        </p>
        <p className="mt-2 text-sm leading-relaxed text-foreground/90">
          {displayReport.humanSummary}
        </p>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <DetailBlock
          icon={<MessageSquareText className="h-4 w-4 text-sky-600" />}
          title="Adayın Düşünme Biçimi"
          body={displayReport.thinkingStyle}
        />
        <DetailBlock
          icon={<HelpCircle className="h-4 w-4 text-amber-600" />}
          title="İlk Doğrulama Noktası"
          body={displayReport.firstVerificationPoint}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <ListBlock
          title={positiveSignalsSectionTitle(displayReport)}
          items={displayReport.positiveSignals}
          tone="success"
        />
        <ListBlock
          title="Açık Kalan / Görüşmede Doğrulanacak Noktalar"
          items={displayReport.mainRisks}
          tone="warning"
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <ReasoningBlock
          title="Neden Bu Segment?"
          summary={displayReport.segmentReasoning.summary}
          items={[
            ...displayReport.segmentReasoning.supportingEvidence,
            ...displayReport.segmentReasoning.limitingFactors,
          ]}
          footer={displayReport.segmentReasoning.interpretation}
        />
        <ReasoningBlock
          title="Neden Bu Aday Seçildi?"
          summary={displayReport.selectionReasoning.reason}
          items={[
            displayReport.selectionReasoning.comparedToCandidatePool,
            displayReport.selectionReasoning.whyWorthReviewing,
          ].filter((item): item is string => Boolean(item))}
          footer={displayReport.finalRecommendationReasoning}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <ListBlock
          title="Adaya Özel Doğrulama Soruları"
          description="Bu sorular adayın yazılı cevabındaki güçlü, eksik veya doğrulanması gereken teknik sinyallerden türetilir."
          items={displayReport.recommendedInterviewQuestions}
          tone="default"
        />
        <DetailBlock
          icon={<MessageSquareText className="h-4 w-4 text-sky-600" />}
          title="Verify Voice Doğrulama Bağlamı"
          body={displayReport.voiceInterviewContext}
        />
      </div>

      {aiNarrativeDebug && (
        <AiNarrativeDebugPanel debugInfo={aiNarrativeDebug} />
      )}
    </ReportSection>
  );
}

function MiniCard({
  title,
  value,
  description,
}: {
  title: string;
  value: string;
  description: string;
}) {
  return (
    <div className="print-card rounded-lg border border-border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <p className="mt-2 text-sm font-semibold text-foreground">{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

function DetailBlock({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="print-card rounded-lg border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        {icon}
        <p className="text-sm font-semibold">{title}</p>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}

function ListBlock({
  title,
  description,
  items,
  tone,
}: {
  title: string;
  description?: string;
  items: string[];
  tone: "default" | "success" | "warning";
}) {
  const iconClass =
    tone === "success"
      ? "text-emerald-600"
      : tone === "warning"
        ? "text-amber-600"
        : "text-muted-foreground";

  return (
    <div className="print-card rounded-lg border border-border bg-card p-4">
      <p className="text-sm font-semibold">{title}</p>
      {description ? (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
      <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReasoningBlock({
  title,
  summary,
  items,
  footer,
}: {
  title: string;
  summary: string;
  items: string[];
  footer: string;
}) {
  return (
    <div className="print-card rounded-lg border border-border bg-card p-4">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-2 text-sm leading-relaxed text-foreground/90">{summary}</p>
      {items.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
          {items.map((item) => (
            <li key={item}>- {item}</li>
          ))}
        </ul>
      )}
      <p className="mt-3 border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">
        {footer}
      </p>
    </div>
  );
}

function AiNarrativeDebugPanel({
  debugInfo,
}: {
  debugInfo: SafeAiNarrativeDebugInfo;
}) {
  return (
    <div className="no-print mt-5 rounded-lg border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/40">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
        Dev Debug — NEDA Human Report AI
      </p>
      <dl className="mt-3 grid gap-2 text-xs text-amber-950 sm:grid-cols-2 dark:text-amber-200">
        <DebugRow label="AI Narrative Status" value={debugInfo.status} />
        <DebugRow label="Provider" value={debugInfo.provider ?? "-"} />
        <DebugRow label="Model" value={debugInfo.model ?? "-"} />
        <DebugRow label="Cache Status" value={debugInfo.cacheStatus ?? "-"} />
        <DebugRow label="Cache Provider" value={debugInfo.cacheProvider ?? "-"} />
        <DebugRow label="Cache Key Preview" value={debugInfo.cacheKeyPreview ?? "-"} />
        <DebugRow label="Cached At" value={debugInfo.cachedAt ?? "-"} />
        <DebugRow label="Fallback Reason" value={debugInfo.fallbackReason ?? "-"} />
        <DebugRow
          label="Validation Warnings"
          value={String(debugInfo.validationWarningCount ?? 0)}
        />
        <DebugRow label="Generated At" value={debugInfo.generatedAt ?? "-"} />
        <DebugRow
          label="Force Regenerated"
          value={debugInfo.forceRegenerated ? "true" : "false"}
        />
      </dl>
      {debugInfo.validationWarnings?.length ? (
        <ul className="mt-3 space-y-1 text-xs text-amber-950 dark:text-amber-200">
          {debugInfo.validationWarnings.map((warning) => (
            <li key={warning}>- {warning}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function DebugRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-semibold text-amber-900 dark:text-amber-200">{label}</dt>
      <dd className="mt-0.5 break-words">{value}</dd>
    </div>
  );
}

export function positiveSignalsSectionTitle(
  report: NedaHumanReportLayerOutput
) {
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

function listPriorityLabel(value: ListPriority) {
  const labels: Record<ListPriority, string> = {
    very_strong_candidate: "Çok Güçlü Aday",
    priority_candidate: "Öncelikli Aday",
    worth_reviewing: "İncelenmeye Değer",
    reserve_pool: "Yedek Havuz",
    low_priority: "Düşük Öncelik",
  };
  return labels[value];
}

function interviewActionLabel(value: InterviewAction) {
  const labels: Record<InterviewAction, string> = {
    interview_now: "Hemen Görüş",
    verify_in_interview: "Görüşmede Doğrula",
    verify_voice_pending: "Verify Voice Bekleniyor",
    request_more_evidence: "Ek Kanıt İste",
    hold: "Beklet",
  };
  return labels[value];
}
